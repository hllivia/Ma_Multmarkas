import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { criarTabelasCarrinho } = await import('../backend/src/modules/carrinho/schema.js');
const { inicializarCatalogo } = await import('../backend/src/modules/catalogo/seed.js');
const { prepararItensMesclagem } = await import('../js/carrinho-api.js');

criarTabelasUsuarios();
inicializarCatalogo();
criarTabelasCarrinho();

const variacaoDe = (produtoId, tamanho) =>
  db.prepare('SELECT id FROM variacoes WHERE produto_id = ? AND tamanho = ?').get(produtoId, tamanho).id;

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
    delete: (url) => autorizar(request(app).delete(url)),
  };
}

beforeEach(async () => {
  db.exec('DELETE FROM itens_carrinho; DELETE FROM carrinhos; DELETE FROM refresh_tokens; DELETE FROM usuarios;');
  db.exec('UPDATE variacoes SET estoque = 10');
  db.exec("UPDATE produtos SET ativo = 1");
  camiseta = variacaoDe(1, 'M');
  macacao = variacaoDe(7, 'M');
  maria = await criarConta('maria@exemplo.com', '52998224725');
  joao = await criarConta('joao@exemplo.com', '11144477735');
});

afterAll(() => db.close());

const adicionar = (cliente, variacaoId, quantidade) =>
  cliente.post('/api/carrinho/itens', { variacaoId, quantidade });

describe('autenticação', () => {
  test('o carrinho exige login', async () => {
    const res = await request(app).get('/api/carrinho');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });
});

describe('GET /api/carrinho', () => {
  test('devolve um carrinho vazio', async () => {
    const res = await maria.get('/api/carrinho');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ itens: [], quantidadeTotal: 0, subtotalCentavos: 0 });
  });
});

describe('POST /api/carrinho/itens', () => {
  test('adiciona e calcula o subtotal em centavos', async () => {
    const res = await adicionar(maria, camiseta, 2);

    expect(res.status).toBe(200);
    expect(res.body.itens).toHaveLength(1);
    expect(res.body.itens[0]).toMatchObject({
      variacaoId: camiseta,
      produtoId: 1,
      tamanho: 'M',
      quantidade: 2,
      precoUnitarioCentavos: 6000,
      subtotalCentavos: 12000,
      disponivel: true,
    });
    expect(res.body.quantidadeTotal).toBe(2);
    expect(res.body.subtotalCentavos).toBe(12000);
  });

  test('soma a mesma variação em vez de duplicar o item', async () => {
    await adicionar(maria, camiseta, 2);
    const res = await adicionar(maria, camiseta, 1);

    expect(res.body.itens).toHaveLength(1);
    expect(res.body.quantidadeTotal).toBe(3);
  });

  test('usa o preço promocional quando existe', async () => {
    const res = await adicionar(maria, macacao, 2);
    expect(res.body.subtotalCentavos).toBe(15980);
  });

  test('recusa quantidade acima do estoque', async () => {
    db.prepare('UPDATE variacoes SET estoque = 3 WHERE id = ?').run(camiseta);
    const res = await adicionar(maria, camiseta, 4);

    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
  });

  test('recusa passar do limite por item somando adições', async () => {
    await adicionar(maria, camiseta, 6);
    const res = await adicionar(maria, camiseta, 5);

    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('LIMITE_POR_ITEM');
  });

  test('recusa quantidade inválida', async () => {
    for (const quantidade of [-1, 0, 1.5, '2', null]) {
      const res = await adicionar(maria, camiseta, quantidade);
      expect(res.status).toBe(400);
      expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    }
  });

  test('recusa variação inexistente ou de produto inativo', async () => {
    const inexistente = await adicionar(maria, 99999, 1);
    expect(inexistente.status).toBe(404);

    db.prepare('UPDATE produtos SET ativo = 0 WHERE id = 1').run();
    const inativo = await adicionar(maria, camiseta, 1);
    expect(inativo.status).toBe(404);
    expect(inativo.body.erro.codigo).toBe('VARIACAO_INDISPONIVEL');
  });
});

describe('PATCH e DELETE /api/carrinho/itens/:id', () => {
  test('altera a quantidade', async () => {
    const inicial = await adicionar(maria, camiseta, 2);
    const res = await maria.patch(`/api/carrinho/itens/${inicial.body.itens[0].id}`, { quantidade: 3 });

    expect(res.status).toBe(200);
    expect(res.body.quantidadeTotal).toBe(3);
    expect(res.body.subtotalCentavos).toBe(18000);
  });

  test('valida estoque e quantidade ao alterar', async () => {
    const inicial = await adicionar(maria, camiseta, 2);
    const url = `/api/carrinho/itens/${inicial.body.itens[0].id}`;
    db.prepare('UPDATE variacoes SET estoque = 4 WHERE id = ?').run(camiseta);

    expect((await maria.patch(url, { quantidade: 5 })).body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect((await maria.patch(url, { quantidade: 0 })).body.erro.codigo).toBe('QUANTIDADE_INVALIDA');
  });

  test('remove um item', async () => {
    const inicial = await adicionar(maria, camiseta, 2);
    const res = await maria.delete(`/api/carrinho/itens/${inicial.body.itens[0].id}`);

    expect(res.status).toBe(200);
    expect(res.body.itens).toHaveLength(0);
  });

  test('um cliente não altera nem remove itens de outro', async () => {
    const inicial = await adicionar(maria, camiseta, 2);
    const url = `/api/carrinho/itens/${inicial.body.itens[0].id}`;

    expect((await joao.delete(url)).status).toBe(404);
    expect((await joao.patch(url, { quantidade: 1 })).status).toBe(404);
    expect((await maria.get('/api/carrinho')).body.quantidadeTotal).toBe(2);
  });
});

describe('disponibilidade', () => {
  test('item acima do estoque atual fica indisponível e fora do subtotal', async () => {
    await adicionar(maria, camiseta, 5);
    db.prepare('UPDATE variacoes SET estoque = 2 WHERE id = ?').run(camiseta);

    const res = await maria.get('/api/carrinho');
    expect(res.body.itens[0].disponivel).toBe(false);
    expect(res.body.subtotalCentavos).toBe(0);
    expect(res.body.quantidadeTotal).toBe(5);
  });
});

describe('POST /api/carrinho/mesclar', () => {
  test('soma o carrinho de visitante ao do servidor', async () => {
    await adicionar(maria, camiseta, 2);

    const res = await maria.post('/api/carrinho/mesclar', {
      itens: [
        { variacaoId: camiseta, quantidade: 1 },
        { variacaoId: macacao, quantidade: 1 },
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.quantidadeTotal).toBe(4);
    expect(res.body.subtotalCentavos).toBe(6000 * 3 + 7990);
  });

  test('desfaz tudo quando um item é inválido', async () => {
    await adicionar(maria, camiseta, 2);

    const res = await maria.post('/api/carrinho/mesclar', {
      itens: [
        { variacaoId: camiseta, quantidade: 1 },
        { variacaoId: macacao, quantidade: 11 },
      ],
    });

    expect(res.status).toBe(409);
    const consulta = await maria.get('/api/carrinho');
    expect(consulta.body.quantidadeTotal).toBe(2);
    expect(consulta.body.itens).toHaveLength(1);
  });

  test('recusa lista inválida', async () => {
    expect((await maria.post('/api/carrinho/mesclar', { itens: 'x' })).status).toBe(400);
    expect((await maria.post('/api/carrinho/mesclar', { itens: [null] })).status).toBe(400);
    expect((await maria.post('/api/carrinho/mesclar', {})).status).toBe(400);
  });
});

describe('prepararItensMesclagem (front)', () => {
  const visitante = [{ produtoId: 1, tamanho: 'M', quantidade: 2 }];

  test('converte produto e tamanho em variacaoId', async () => {
    const detalhe = async (id) => ({
      id,
      nome: 'Camiseta',
      variacoes: [
        { id: 101, tamanho: 'P' },
        { id: 102, tamanho: 'M' },
      ],
    });

    expect(await prepararItensMesclagem(visitante, detalhe)).toEqual([{ variacaoId: 102, quantidade: 2 }]);
  });

  test('recusa variação ambígua', async () => {
    const detalhe = async (id) => ({
      id,
      nome: 'Camiseta',
      variacoes: [
        { id: 102, tamanho: 'M', cor: 'Branca' },
        { id: 103, tamanho: 'M', cor: 'Preta' },
      ],
    });

    await expect(prepararItensMesclagem(visitante, detalhe)).rejects.toThrow(
      'Não foi possível identificar a variação',
    );
  });
});
