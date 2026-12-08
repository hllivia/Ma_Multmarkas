import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { criarTabelasCarrinho } = await import('../backend/src/modules/carrinho/schema.js');
const { criarTabelasPedidos } = await import('../backend/src/modules/pedidos/schema.js');
const { inicializarCatalogo } = await import('../backend/src/modules/catalogo/seed.js');
const { criarUsuario } = await import('../backend/src/modules/usuarios/repositorio.js');

criarTabelasUsuarios();
inicializarCatalogo();
criarTabelasCarrinho();
criarTabelasPedidos();

const variacaoDe = (produtoId, tamanho) =>
  db.prepare('SELECT id FROM variacoes WHERE produto_id = ? AND tamanho = ?').get(produtoId, tamanho).id;
const estoqueDe = (variacaoId) => db.prepare('SELECT estoque FROM variacoes WHERE id = ?').get(variacaoId).estoque;

const endereco = {
  cep: '56000-000',
  rua: 'Rua Deolinda Silvestre',
  numero: '70A',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Salgueiro',
  uf: 'PE',
};

let camiseta;
let admin;
let cliente;

function comToken(token) {
  const autorizar = (req) => req.set('Authorization', `Bearer ${token}`);
  return {
    get: (url) => autorizar(request(app).get(url)),
    post: (url, corpo) => autorizar(request(app).post(url)).send(corpo),
    patch: (url, corpo) => autorizar(request(app).patch(url)).send(corpo),
  };
}

async function entrar(email, senha) {
  const res = await request(app).post('/api/auth/login').send({ email, senha });
  return comToken(res.body.tokenAcesso);
}

async function criarPedido({ pagar }) {
  await cliente.post('/api/carrinho/itens', { variacaoId: camiseta, quantidade: 2 });
  const { body: enderecoCriado } = await cliente.post('/api/usuarios/me/enderecos', endereco);
  const pedido = (await cliente.post('/api/pedidos', { enderecoId: enderecoCriado.id, formaPagamento: 'cartao' })).body;
  if (pagar) await cliente.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Maria Silva', ultimos4: '4242' });
  return pedido.id;
}

beforeEach(async () => {
  db.exec(`
    DELETE FROM pagamentos; DELETE FROM itens_pedido; DELETE FROM pedidos;
    DELETE FROM itens_carrinho; DELETE FROM carrinhos;
    DELETE FROM enderecos; DELETE FROM refresh_tokens; DELETE FROM usuarios;
    UPDATE variacoes SET estoque = 10;
  `);
  camiseta = variacaoDe(1, 'M');

  await criarUsuario({ nome: 'Administrador', email: 'admin@exemplo.com', senha: 'senhaAdmin123', perfil: 'admin' });
  admin = await entrar('admin@exemplo.com', 'senhaAdmin123');

  const cadastro = await request(app).post('/api/auth/cadastro').send({
    nome: 'Maria Silva',
    email: 'maria@exemplo.com',
    telefone: '87981720047',
    cpf: '52998224725',
    senha: 'senhaSegura1',
  });
  cliente = comToken(cadastro.body.tokenAcesso);
});

afterAll(() => db.close());

describe('acesso', () => {
  test('exige login e perfil de administrador', async () => {
    expect((await request(app).get('/api/admin/pedidos')).status).toBe(401);
    expect((await cliente.get('/api/admin/pedidos')).status).toBe(403);
    expect((await cliente.patch('/api/admin/pedidos/1', { status: 'enviado' })).status).toBe(403);
    expect((await admin.get('/api/admin/pedidos')).status).toBe(200);
  });
});

describe('GET /api/admin/pedidos', () => {
  test('lista todos os pedidos com o cliente e filtra por status', async () => {
    const pago = await criarPedido({ pagar: true });
    const aguardando = await criarPedido({ pagar: false });

    const todos = await admin.get('/api/admin/pedidos');
    expect(todos.body.total).toBe(2);
    expect(todos.body.itens.map((p) => p.id)).toEqual([aguardando, pago]);
    expect(todos.body.itens[0].cliente).toMatchObject({ nome: 'Maria Silva', email: 'maria@exemplo.com' });
    expect(todos.body.itens[0].usuarioId).toBeUndefined();

    const filtrados = await admin.get('/api/admin/pedidos?status=pago');
    expect(filtrados.body.itens.map((p) => p.id)).toEqual([pago]);
  });

  test('valida o filtro de status e devolve o detalhe', async () => {
    const id = await criarPedido({ pagar: true });

    expect((await admin.get('/api/admin/pedidos?status=qualquer')).status).toBe(400);
    expect((await admin.get(`/api/admin/pedidos/${id}`)).body.itens).toHaveLength(1);
    expect((await admin.get('/api/admin/pedidos/9999')).status).toBe(404);
  });
});

describe('PATCH /api/admin/pedidos/:id', () => {
  test('percorre pago, enviado e entregue', async () => {
    const id = await criarPedido({ pagar: true });

    expect((await admin.patch(`/api/admin/pedidos/${id}`, { status: 'enviado' })).body.status).toBe('enviado');
    expect((await admin.patch(`/api/admin/pedidos/${id}`, { status: 'entregue' })).body.status).toBe('entregue');
    expect((await cliente.get(`/api/pedidos/${id}`)).body.status).toBe('entregue');
  });

  test('recusa transições inválidas', async () => {
    const id = await criarPedido({ pagar: false });

    const pular = await admin.patch(`/api/admin/pedidos/${id}`, { status: 'enviado' });
    expect(pular.status).toBe(409);
    expect(pular.body.erro.codigo).toBe('TRANSICAO_INVALIDA');

    const voltar = await admin.patch(`/api/admin/pedidos/${id}`, { status: 'aguardando_pagamento' });
    expect(voltar.status).toBe(409);
  });

  test('recusa status desconhecido', async () => {
    const id = await criarPedido({ pagar: true });
    expect((await admin.patch(`/api/admin/pedidos/${id}`, { status: 'sumiu' })).status).toBe(400);
    expect((await admin.patch(`/api/admin/pedidos/${id}`, {})).status).toBe(400);
  });

  test('cancelar pedido pago devolve o estoque', async () => {
    const id = await criarPedido({ pagar: true });
    expect(estoqueDe(camiseta)).toBe(8);

    const res = await admin.patch(`/api/admin/pedidos/${id}`, { status: 'cancelado' });
    expect(res.body.status).toBe('cancelado');
    expect(estoqueDe(camiseta)).toBe(10);
  });

  test('cancelar pedido não pago não mexe no estoque e pedido final não muda mais', async () => {
    const id = await criarPedido({ pagar: false });
    await admin.patch(`/api/admin/pedidos/${id}`, { status: 'cancelado' });
    expect(estoqueDe(camiseta)).toBe(10);

    const res = await admin.patch(`/api/admin/pedidos/${id}`, { status: 'cancelado' });
    expect(res.status).toBe(409);
  });
});
