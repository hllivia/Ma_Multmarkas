import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { caixaDeSaida } = await import('../backend/src/modules/auth/email.js');

criarTabelasUsuarios();

const cadastro = {
  nome: 'Maria Silva',
  email: 'maria@exemplo.com',
  telefone: '87981720047',
  cpf: '52998224725',
  senha: 'senhaSegura1',
};

const pedirLink = (email) => request(app).post('/api/auth/esqueci-senha').send({ email });
const redefinir = (token, novaSenha) =>
  request(app).post('/api/auth/redefinir-senha').send({ token, novaSenha });

const tokenDoUltimoEmail = () => caixaDeSaida.at(-1).texto.match(/token=([0-9a-f]{64})/)[1];
const aguardarEmail = () => new Promise((resolver) => setTimeout(resolver, 20));

let sessao;

beforeEach(async () => {
  db.exec('DELETE FROM redefinicoes_senha; DELETE FROM refresh_tokens; DELETE FROM usuarios;');
  caixaDeSaida.length = 0;
  sessao = (await request(app).post('/api/auth/cadastro').send(cadastro)).body;
});

afterAll(() => db.close());

describe('POST /api/auth/esqueci-senha', () => {
  test('envia o link por e-mail para uma conta existente', async () => {
    const res = await pedirLink('Maria@Exemplo.com');
    await aguardarEmail();

    expect(res.status).toBe(200);
    expect(caixaDeSaida).toHaveLength(1);
    expect(caixaDeSaida[0].para).toBe('maria@exemplo.com');
    expect(caixaDeSaida[0].texto).toContain('/pages/redefinir-senha.html?token=');
  });

  test('responde igual e não envia nada para e-mail inexistente', async () => {
    const existente = await pedirLink('maria@exemplo.com');
    const inexistente = await pedirLink('ninguem@exemplo.com');
    await aguardarEmail();

    expect(inexistente.status).toBe(existente.status);
    expect(inexistente.body).toEqual(existente.body);
    expect(caixaDeSaida).toHaveLength(1);
  });

  test('recusa e-mail inválido', async () => {
    const res = await pedirLink('isto-nao-e-email');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
  });

  test('guarda apenas o hash do token', async () => {
    await pedirLink('maria@exemplo.com');
    await aguardarEmail();

    const { token_hash } = db.prepare('SELECT token_hash FROM redefinicoes_senha').get();
    expect(token_hash).not.toBe(tokenDoUltimoEmail());
    expect(token_hash).toHaveLength(64);
  });

  test('um novo pedido invalida o link anterior', async () => {
    await pedirLink('maria@exemplo.com');
    await aguardarEmail();
    const antigo = tokenDoUltimoEmail();

    await pedirLink('maria@exemplo.com');
    await aguardarEmail();

    expect((await redefinir(antigo, 'novaSenha123')).status).toBe(400);
    expect((await redefinir(tokenDoUltimoEmail(), 'novaSenha123')).status).toBe(200);
  });
});

describe('POST /api/auth/redefinir-senha', () => {
  async function linkValido() {
    await pedirLink('maria@exemplo.com');
    await aguardarEmail();
    return tokenDoUltimoEmail();
  }

  test('troca a senha, permite login com a nova e recusa a antiga', async () => {
    const res = await redefinir(await linkValido(), 'novaSenha123');
    expect(res.status).toBe(200);

    const nova = await request(app).post('/api/auth/login').send({ email: cadastro.email, senha: 'novaSenha123' });
    const antiga = await request(app).post('/api/auth/login').send({ email: cadastro.email, senha: cadastro.senha });
    expect(nova.status).toBe(200);
    expect(antiga.status).toBe(401);
  });

  test('o link só pode ser usado uma vez', async () => {
    const token = await linkValido();
    expect((await redefinir(token, 'novaSenha123')).status).toBe(200);

    const segunda = await redefinir(token, 'outraSenha456');
    expect(segunda.status).toBe(400);
    expect(segunda.body.erro.codigo).toBe('TOKEN_REDEFINICAO_INVALIDO');
  });

  test('recusa link expirado', async () => {
    const token = await linkValido();
    db.exec("UPDATE redefinicoes_senha SET expira_em = datetime('now', '-1 minutes')");

    const res = await redefinir(token, 'novaSenha123');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('TOKEN_REDEFINICAO_INVALIDO');
  });

  test('recusa token desconhecido ou malformado', async () => {
    const desconhecido = await redefinir('a'.repeat(64), 'novaSenha123');
    const malformado = await redefinir('abc', 'novaSenha123');

    expect(desconhecido.body.erro.codigo).toBe('TOKEN_REDEFINICAO_INVALIDO');
    expect(malformado.status).toBe(400);
    expect(malformado.body.erro.campos.token).toBeDefined();
  });

  test('valida a nova senha', async () => {
    const res = await redefinir(await linkValido(), 'curta');
    expect(res.status).toBe(400);
    expect(res.body.erro.campos.novaSenha).toBeDefined();
  });

  test('encerra as sessões abertas', async () => {
    await redefinir(await linkValido(), 'novaSenha123');

    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: sessao.refreshToken });
    expect(res.status).toBe(401);
  });
});
