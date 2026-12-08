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
const { calcularFrete } = await import('../backend/src/modules/pedidos/frete.js');

criarTabelasUsuarios();
inicializarCatalogo();
criarTabelasCarrinho();
criarTabelasPedidos();

const variacaoDe = (produtoId, tamanho) =>
  db.prepare('SELECT id FROM variacoes WHERE produto_id = ? AND tamanho = ?').get(produtoId, tamanho).id;
const estoqueDe = (variacaoId) => db.prepare('SELECT estoque FROM variacoes WHERE id = ?').get(variacaoId).estoque;

const enderecoLocal = {
  cep: '56000-000',
  rua: 'Rua Deolinda Silvestre',
  numero: '70A',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Salgueiro',
  uf: 'PE',
};
const enderecoDistante = { ...enderecoLocal, cep: '01001-000', cidade: 'São Paulo', uf: 'SP' };

let camiseta;
let macacao;
let maria;
let joao;

async function criarConta(email, cpf) {
  const res = await request(app).post('/api/auth/cadastro').send({
    nome: 'Cliente Teste',
    email,
    telefone: '87981720047',
    cpf,
    senha: 'senhaSegura1',
  });
  const autorizar = (req) => req.set('Authorization', `Bearer ${res.body.tokenAcesso}`);
  return {
    get: (url) => autorizar(request(app).get(url)),
    post: (url, corpo) => autorizar(request(app).post(url)).send(corpo),
    patch: (url, corpo) => autorizar(request(app).patch(url)).send(corpo),
  };
}

beforeEach(async () => {
  db.exec(`
    DELETE FROM pagamentos; DELETE FROM itens_pedido; DELETE FROM pedidos;
    DELETE FROM itens_carrinho; DELETE FROM carrinhos;
    DELETE FROM enderecos; DELETE FROM refresh_tokens; DELETE FROM usuarios;
    UPDATE variacoes SET estoque = 10;
  `);
  camiseta = variacaoDe(1, 'M');
  macacao = variacaoDe(7, 'M');
  maria = await criarConta('maria@exemplo.com', '52998224725');
  joao = await criarConta('joao@exemplo.com', '11144477735');
});

afterAll(() => db.close());

async function prepararCompra(cliente, endereco = enderecoLocal) {
  await cliente.post('/api/carrinho/itens', { variacaoId: camiseta, quantidade: 2 });
  await cliente.post('/api/carrinho/itens', { variacaoId: macacao, quantidade: 1 });
  const { body } = await cliente.post('/api/usuarios/me/enderecos', endereco);
  return body.id;
}

const novoPedido = (cliente, enderecoId, extra = {}) =>
  cliente.post('/api/pedidos', { enderecoId, formaPagamento: 'cartao', ...extra });

describe('regra de frete', () => {
  test('entrega local é grátis e as demais seguem a tabela por região', () => {
    expect(calcularFrete(enderecoLocal)).toMatchObject({ freteCentavos: 0, gratis: true });
    expect(calcularFrete({ ...enderecoLocal, cidade: 'SALGUEIRO ' }).gratis).toBe(true);
    expect(calcularFrete({ ...enderecoLocal, cidade: 'Recife' }).freteCentavos).toBe(1500);
    expect(calcularFrete({ ...enderecoLocal, cidade: 'Fortaleza', uf: 'CE' }).freteCentavos).toBe(2500);
    expect(calcularFrete(enderecoDistante).freteCentavos).toBe(3500);
  });

  test('POST /api/frete/calcular usa o endereço do cliente', async () => {
    const enderecoId = await prepararCompra(maria, enderecoDistante);
    const res = await maria.post('/api/frete/calcular', { enderecoId });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ freteCentavos: 3500, gratis: false });
  });

  test('não calcula frete com endereço de outro cliente', async () => {
    const enderecoId = await prepararCompra(maria);
    const res = await joao.post('/api/frete/calcular', { enderecoId });
    expect(res.status).toBe(404);
  });

  test('exige login e endereço', async () => {
    expect((await request(app).post('/api/frete/calcular').send({})).status).toBe(401);
    expect((await maria.post('/api/frete/calcular', {})).status).toBe(400);
  });
});

describe('POST /api/pedidos', () => {
  test('cria o pedido com preços congelados, frete e esvazia o carrinho', async () => {
    const enderecoId = await prepararCompra(maria, enderecoDistante);
    const res = await novoPedido(maria, enderecoId, { parcelas: 3 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'aguardando_pagamento',
      subtotalCentavos: 6000 * 2 + 7990,
      freteCentavos: 3500,
      totalCentavos: 6000 * 2 + 7990 + 3500,
      formaPagamento: 'cartao',
      parcelas: 3,
      pagamento: null,
    });
    expect(res.body.valorParcelaCentavos).toBe(Math.ceil(res.body.totalCentavos / 3));
    expect(res.body.itens).toHaveLength(2);
    expect(res.body.endereco).toMatchObject({ cidade: 'São Paulo', uf: 'SP' });

    expect((await maria.get('/api/carrinho')).body.itens).toHaveLength(0);
    expect(estoqueDe(camiseta)).toBe(10);
  });

  test('o preço do pedido não muda se o produto mudar depois', async () => {
    const enderecoId = await prepararCompra(maria);
    const { body } = await novoPedido(maria, enderecoId);

    db.prepare('UPDATE produtos SET preco_centavos = 99999 WHERE id = 1').run();
    const item = db.prepare('SELECT preco_unitario_centavos FROM itens_pedido WHERE pedido_id = ? AND produto_id = 1').get(body.id);
    expect(item.preco_unitario_centavos).toBe(6000);
    db.prepare('UPDATE produtos SET preco_centavos = 6000 WHERE id = 1').run();
  });

  test('o frete local não é cobrado', async () => {
    const enderecoId = await prepararCompra(maria);
    const res = await novoPedido(maria, enderecoId);
    expect(res.body.freteCentavos).toBe(0);
    expect(res.body.totalCentavos).toBe(res.body.subtotalCentavos);
  });

  test('pix gera código fictício pendente e ignora parcelas', async () => {
    const enderecoId = await prepararCompra(maria);
    const res = await maria.post('/api/pedidos', { enderecoId, formaPagamento: 'pix', parcelas: 5 });

    expect(res.status).toBe(201);
    expect(res.body.parcelas).toBe(1);
    expect(res.body.pagamento).toMatchObject({ metodo: 'pix', status: 'pendente' });
    expect(res.body.pagamento.codigoPix).toMatch(/^PIX-FAKE-/);
  });

  test('recusa carrinho vazio', async () => {
    const { body } = await maria.post('/api/usuarios/me/enderecos', enderecoLocal);
    const res = await novoPedido(maria, body.id);
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('CARRINHO_VAZIO');
  });

  test('recusa item sem estoque suficiente', async () => {
    const enderecoId = await prepararCompra(maria);
    db.prepare('UPDATE variacoes SET estoque = 1 WHERE id = ?').run(camiseta);

    const res = await novoPedido(maria, enderecoId);
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ITENS_INDISPONIVEIS');
    expect(db.prepare('SELECT COUNT(*) AS n FROM pedidos').get().n).toBe(0);
  });

  test('valida endereço, forma de pagamento e parcelas', async () => {
    const enderecoId = await prepararCompra(maria);

    expect((await maria.post('/api/pedidos', { formaPagamento: 'pix' })).status).toBe(400);
    expect((await maria.post('/api/pedidos', { enderecoId, formaPagamento: 'boleto' })).status).toBe(400);
    expect((await novoPedido(maria, enderecoId, { parcelas: 7 })).status).toBe(400);
    expect((await novoPedido(maria, enderecoId, { parcelas: 0 })).status).toBe(400);
  });

  test('não usa endereço de outro cliente e exige login', async () => {
    const enderecoId = await prepararCompra(maria);
    await joao.post('/api/carrinho/itens', { variacaoId: camiseta, quantidade: 1 });

    expect((await novoPedido(joao, enderecoId)).status).toBe(404);
    expect((await request(app).post('/api/pedidos').send({})).status).toBe(401);
  });
});

describe('POST /api/pedidos/:id/pagar (cartão simulado)', () => {
  async function pedidoDeCartao(cliente = maria) {
    const enderecoId = await prepararCompra(cliente);
    return (await novoPedido(cliente, enderecoId)).body;
  }

  test('aprova, marca como pago e baixa o estoque', async () => {
    const pedido = await pedidoDeCartao();
    const res = await maria.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Maria Silva', ultimos4: '4242' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('pago');
    expect(res.body.pagamento).toMatchObject({ metodo: 'cartao', status: 'aprovado', ultimos4: '4242' });
    expect(estoqueDe(camiseta)).toBe(8);
    expect(estoqueDe(macacao)).toBe(9);
  });

  test('cartão terminado em 0000 é recusado e o pedido continua pagável', async () => {
    const pedido = await pedidoDeCartao();
    const recusado = await maria.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Maria Silva', ultimos4: '0000' });

    expect(recusado.status).toBe(402);
    expect(recusado.body.erro.codigo).toBe('PAGAMENTO_RECUSADO');
    expect(recusado.body.erro.pedido.status).toBe('aguardando_pagamento');
    expect(estoqueDe(camiseta)).toBe(10);

    const nova = await maria.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Maria Silva', ultimos4: '1111' });
    expect(nova.status).toBe(200);
    expect(nova.body.status).toBe('pago');
    expect(db.prepare('SELECT COUNT(*) AS n FROM pagamentos WHERE pedido_id = ?').get(pedido.id).n).toBe(2);
  });

  test('não paga duas vezes nem baixa o estoque em dobro', async () => {
    const pedido = await pedidoDeCartao();
    const dados = { titular: 'Maria Silva', ultimos4: '4242' };
    await maria.post(`/api/pedidos/${pedido.id}/pagar`, dados);

    const segunda = await maria.post(`/api/pedidos/${pedido.id}/pagar`, dados);
    expect(segunda.status).toBe(409);
    expect(segunda.body.erro.codigo).toBe('PEDIDO_NAO_PAGAVEL');
    expect(estoqueDe(camiseta)).toBe(8);
  });

  test('não aprova se o estoque acabou antes do pagamento', async () => {
    const pedido = await pedidoDeCartao();
    db.prepare('UPDATE variacoes SET estoque = 1 WHERE id = ?').run(camiseta);

    const res = await maria.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Maria Silva', ultimos4: '4242' });
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(estoqueDe(macacao)).toBe(10);

    const consulta = db.prepare('SELECT status FROM pedidos WHERE id = ?').get(pedido.id);
    expect(consulta.status).toBe('aguardando_pagamento');
    expect(db.prepare('SELECT COUNT(*) AS n FROM pagamentos').get().n).toBe(0);
  });

  test('valida os dados do cartão e só aceita 4 dígitos', async () => {
    const pedido = await pedidoDeCartao();
    const res = await maria.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'M', ultimos4: '12345' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.erro.campos).sort()).toEqual(['titular', 'ultimos4']);
  });

  test('só o dono paga o pedido, e pedido de pix não paga com cartão', async () => {
    const pedido = await pedidoDeCartao();
    const dados = { titular: 'João', ultimos4: '4242' };
    expect((await joao.post(`/api/pedidos/${pedido.id}/pagar`, dados)).status).toBe(404);

    const enderecoId = await prepararCompra(joao);
    const pix = (await joao.post('/api/pedidos', { enderecoId, formaPagamento: 'pix' })).body;
    const res = await joao.post(`/api/pedidos/${pix.id}/pagar`, dados);
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('FORMA_PAGAMENTO_INCORRETA');
  });
});

describe('POST /api/pedidos/:id/simular-pix', () => {
  test('confirma o pagamento e baixa o estoque', async () => {
    const enderecoId = await prepararCompra(maria);
    const pedido = (await maria.post('/api/pedidos', { enderecoId, formaPagamento: 'pix' })).body;

    const res = await maria.post(`/api/pedidos/${pedido.id}/simular-pix`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('pago');
    expect(res.body.pagamento.status).toBe('aprovado');
    expect(estoqueDe(camiseta)).toBe(8);

    expect((await maria.post(`/api/pedidos/${pedido.id}/simular-pix`)).status).toBe(409);
  });

  test('não confirma pedido de cartão nem de outro cliente', async () => {
    const enderecoId = await prepararCompra(maria);
    const cartao = (await novoPedido(maria, enderecoId)).body;
    expect((await maria.post(`/api/pedidos/${cartao.id}/simular-pix`)).status).toBe(409);

    const enderecoDoJoao = await prepararCompra(joao);
    const pix = (await joao.post('/api/pedidos', { enderecoId: enderecoDoJoao, formaPagamento: 'pix' })).body;
    expect((await maria.post(`/api/pedidos/${pix.id}/simular-pix`)).status).toBe(404);
  });
});

describe('GET /api/pedidos e /api/pedidos/:id (acompanhamento)', () => {
  async function criarPedidoPago(cliente, ultimos4 = '4242') {
    const enderecoId = await prepararCompra(cliente);
    const pedido = (await novoPedido(cliente, enderecoId)).body;
    await cliente.post(`/api/pedidos/${pedido.id}/pagar`, { titular: 'Cliente Teste', ultimos4 });
    return pedido.id;
  }

  test('lista só os pedidos do cliente, do mais novo para o mais antigo', async () => {
    const primeiro = await criarPedidoPago(maria);
    const segundo = await criarPedidoPago(maria);
    await criarPedidoPago(joao);

    const res = await maria.get('/api/pedidos');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.page).toBe(1);
    expect(res.body.itens.map((p) => p.id)).toEqual([segundo, primeiro]);
    expect(res.body.itens[0]).toMatchObject({ status: 'pago', formaPagamento: 'cartao' });
  });

  test('pagina a lista', async () => {
    await criarPedidoPago(maria);
    await criarPedidoPago(maria);

    const res = await maria.get('/api/pedidos?page=2&limit=1');
    expect(res.body.itens).toHaveLength(1);
    expect(res.body.total).toBe(2);
    expect((await maria.get('/api/pedidos?limit=abc')).status).toBe(400);
  });

  test('devolve o detalhe com itens, endereço e pagamento', async () => {
    const id = await criarPedidoPago(maria);
    const res = await maria.get(`/api/pedidos/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.itens).toHaveLength(2);
    expect(res.body.endereco.cidade).toBe('Salgueiro');
    expect(res.body.pagamento).toMatchObject({ status: 'aprovado', ultimos4: '4242' });
  });

  test('não mostra pedido de outro cliente e exige login', async () => {
    const id = await criarPedidoPago(maria);

    expect((await joao.get(`/api/pedidos/${id}`)).status).toBe(404);
    expect((await joao.get('/api/pedidos')).body.total).toBe(0);
    expect((await request(app).get('/api/pedidos')).status).toBe(401);
    expect((await maria.get('/api/pedidos/abc')).status).toBe(400);
    expect((await maria.get('/api/pedidos/9999')).status).toBe(404);
  });
});
