import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';
process.env.LIMITE_LOGIN_TENTATIVAS = '3';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { criarUsuario } = await import('../backend/src/modules/usuarios/repositorio.js');

criarTabelasUsuarios();

afterAll(() => db.close());

beforeEach(() => {
  db.exec('DELETE FROM refresh_tokens; DELETE FROM usuarios;');
});

describe('cabeçalhos de segurança', () => {
  test('envia os cabeçalhos do helmet e esconde o X-Powered-By', async () => {
    const res = await request(app).get('/api/rota-que-nao-existe');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
  });
});

describe('limite de tentativas de login', () => {
  test('bloqueia com 429 depois de falhas seguidas', async () => {
    await criarUsuario({ nome: 'Maria Silva', email: 'maria@exemplo.com', senha: 'senhaSegura1' });
    const tentar = (senha) => request(app).post('/api/auth/login').send({ email: 'maria@exemplo.com', senha });

    for (let i = 0; i < 3; i++) expect((await tentar('errada123')).status).toBe(401);

    const bloqueada = await tentar('errada123');
    expect(bloqueada.status).toBe(429);
    expect(bloqueada.body.erro.codigo).toBe('MUITAS_TENTATIVAS');

    const mesmoComSenhaCerta = await tentar('senhaSegura1');
    expect(mesmoComSenhaCerta.status).toBe(429);
  });
});
