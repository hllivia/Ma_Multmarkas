import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';
process.env.LIMITE_LOGIN_TENTATIVAS = '3';
process.env.LIMITE_CADASTROS_POR_HORA = '2';
process.env.LIMITE_RECUPERACAO_POR_HORA = '2';
process.env.LIMITE_CONTATO_POR_HORA = '2';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { criarTabelasContato } = await import('../backend/src/modules/contato/schema.js');
const { criarUsuario } = await import('../backend/src/modules/usuarios/repositorio.js');

criarTabelasUsuarios();
criarTabelasContato();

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
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('recusa corpo JSON acima do limite', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@a.com', senha: 'x'.repeat(200 * 1024) });

    expect(res.status).toBe(413);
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

describe('limites por hora', () => {
  test('cadastro', async () => {
    const cadastrar = (n) =>
      request(app).post('/api/auth/cadastro').send({
        nome: 'Pessoa Teste',
        email: `pessoa${n}@exemplo.com`,
        telefone: '87981720047',
        cpf: n === 1 ? '52998224725' : '11144477735',
        senha: 'senhaSegura1',
      });

    expect((await cadastrar(1)).status).toBe(201);
    expect((await cadastrar(2)).status).toBe(201);
    expect((await cadastrar(3)).status).toBe(429);
  });

  test('recuperação de senha', async () => {
    const pedir = () => request(app).post('/api/auth/esqueci-senha').send({ email: 'x@exemplo.com' });

    expect((await pedir()).status).toBe(200);
    expect((await pedir()).status).toBe(200);
    expect((await pedir()).status).toBe(429);
  });

  test('contato', async () => {
    const enviar = () =>
      request(app).post('/api/contato').send({ nome: 'Maria Silva', email: 'm@exemplo.com', mensagem: 'Olá, tudo bem?' });

    expect((await enviar()).status).toBe(201);
    expect((await enviar()).status).toBe(201);
    expect((await enviar()).status).toBe(429);
  });
});
