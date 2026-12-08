import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');
const { criarUsuario } = await import('../backend/src/modules/usuarios/repositorio.js');
const { cpfValido } = await import('../backend/src/modules/auth/validacao.js');
const { inicializarCatalogo } = await import('../backend/src/modules/catalogo/seed.js');

criarTabelasUsuarios();
inicializarCatalogo();

const cadastroValido = () => ({
  nome: 'Maria Silva',
  email: 'Maria@Exemplo.com',
  telefone: '(87) 98172-0047',
  cpf: '529.982.247-25',
  senha: 'senhaSegura1',
});

const cadastrar = (dados = cadastroValido()) => request(app).post('/api/auth/cadastro').send(dados);
const logar = (corpo) => request(app).post('/api/auth/login').send(corpo);

beforeEach(() => {
  db.exec('DELETE FROM refresh_tokens; DELETE FROM usuarios;');
});

afterAll(() => db.close());

describe('validação de CPF', () => {
  test('aceita CPF válido e recusa inválidos', () => {
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('52998224724')).toBe(false);
    expect(cpfValido('11111111111')).toBe(false);
    expect(cpfValido('123')).toBe(false);
  });
});

describe('POST /api/auth/cadastro', () => {
  test('cria o cliente, normaliza os dados e já devolve a sessão', async () => {
    const res = await cadastrar();

    expect(res.status).toBe(201);
    expect(res.body.usuario).toMatchObject({
      nome: 'Maria Silva',
      email: 'maria@exemplo.com',
      telefone: '87981720047',
      cpf: '52998224725',
      perfil: 'cliente',
    });
    expect(res.body.usuario).not.toHaveProperty('senha_hash');
    expect(res.body.tokenAcesso).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
  });

  test('guarda a senha com hash bcrypt', async () => {
    await cadastrar();
    const { senha_hash } = db.prepare('SELECT senha_hash FROM usuarios').get();
    expect(senha_hash).toMatch(/^\$2[aby]\$10\$/);
  });

  test('ignora perfil enviado pelo cliente', async () => {
    const res = await cadastrar({ ...cadastroValido(), perfil: 'admin' });
    expect(res.body.usuario.perfil).toBe('cliente');
  });

  test('recusa dados inválidos informando os campos', async () => {
    const res = await cadastrar({ nome: 'A', email: 'x', telefone: '12', cpf: '111', senha: '123' });

    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    expect(Object.keys(res.body.erro.campos).sort()).toEqual(['cpf', 'email', 'nome', 'senha', 'telefone']);
  });

  test('exige 8 caracteres e limita a senha a 72 bytes', async () => {
    const noLimite = await cadastrar({ ...cadastroValido(), senha: 'é'.repeat(36) });
    expect(noLimite.status).toBe(201);

    db.exec('DELETE FROM refresh_tokens; DELETE FROM usuarios;');
    const acima = await cadastrar({ ...cadastroValido(), senha: `${'é'.repeat(36)}a` });
    expect(acima.status).toBe(400);
    expect(acima.body.erro.campos.senha).toBe('A senha é longa demais. Use uma senha mais curta.');

    const curta = await cadastrar({ ...cadastroValido(), senha: '1234567' });
    expect(curta.body.erro.campos.senha).toBe('A senha deve ter pelo menos 8 caracteres.');
  });

  test('recusa e-mail já cadastrado, mesmo com maiúsculas', async () => {
    await cadastrar();
    const res = await cadastrar({ ...cadastroValido(), email: 'MARIA@exemplo.com', cpf: '111.444.777-35' });

    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('EMAIL_EM_USO');
  });

  test('recusa CPF já cadastrado', async () => {
    await cadastrar();
    const res = await cadastrar({ ...cadastroValido(), email: 'outra@exemplo.com', cpf: '52998224725' });

    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('CPF_EM_USO');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => cadastrar());

  test('entra com e-mail e senha corretos', async () => {
    const res = await logar({ email: ' MARIA@exemplo.com ', senha: 'senhaSegura1' });

    expect(res.status).toBe(200);
    expect(res.body.usuario.email).toBe('maria@exemplo.com');
    expect(res.body.tokenAcesso).toEqual(expect.any(String));
    expect(res.body.refreshToken).toEqual(expect.any(String));
  });

  test('recusa senha errada e e-mail inexistente com o mesmo erro', async () => {
    const senhaErrada = await logar({ email: 'maria@exemplo.com', senha: 'errada123' });
    const semConta = await logar({ email: 'ninguem@exemplo.com', senha: 'senhaSegura1' });

    for (const res of [senhaErrada, semConta]) {
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
    }
  });

  test('recusa corpo incompleto', async () => {
    const res = await logar({ email: 'maria@exemplo.com' });
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
  });

  test('"Lembrar de mim" estende a duração do refresh token', async () => {
    await logar({ email: 'maria@exemplo.com', senha: 'senhaSegura1', lembrar: false });
    await logar({ email: 'maria@exemplo.com', senha: 'senhaSegura1', lembrar: true });

    const dias = db
      .prepare(`
        SELECT lembrar, CAST(round(julianday(expira_em) - julianday(criado_em)) AS INTEGER) AS dias
        FROM refresh_tokens ORDER BY lembrar
      `)
      .all();

    expect(dias.map((t) => t.dias)).toEqual([1, 1, 30]);
  });
});

describe('sessão: /me, refresh e logout', () => {
  let sessao;

  beforeEach(async () => {
    await cadastrar();
    sessao = (await logar({ email: 'maria@exemplo.com', senha: 'senhaSegura1' })).body;
  });

  test('GET /api/auth/me devolve o usuário logado', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${sessao.tokenAcesso}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: 'maria@exemplo.com', perfil: 'cliente' });
  });

  test('GET /api/auth/me sem token responde 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });

  test('refresh troca o token e invalida o anterior', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: sessao.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.refreshToken).not.toBe(sessao.refreshToken);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.tokenAcesso}`);
    expect(me.status).toBe(200);

    const reuso = await request(app).post('/api/auth/refresh').send({ refreshToken: sessao.refreshToken });
    expect(reuso.status).toBe(401);
    expect(reuso.body.erro.codigo).toBe('REFRESH_INVALIDO');
  });

  test('refresh mantém a opção "Lembrar de mim"', async () => {
    const lembrado = (await logar({ email: 'maria@exemplo.com', senha: 'senhaSegura1', lembrar: true })).body;
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: lembrado.refreshToken });

    const { lembrar } = db
      .prepare('SELECT lembrar FROM refresh_tokens ORDER BY id DESC LIMIT 1')
      .get();
    expect(res.status).toBe(200);
    expect(lembrar).toBe(1);
  });

  test('refresh token expirado é recusado', async () => {
    db.exec("UPDATE refresh_tokens SET expira_em = datetime('now', '-1 minute')");
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: sessao.refreshToken });
    expect(res.status).toBe(401);
  });

  test('logout invalida o refresh token', async () => {
    const res = await request(app).post('/api/auth/logout').send({ refreshToken: sessao.refreshToken });
    expect(res.status).toBe(204);

    const depois = await request(app).post('/api/auth/refresh').send({ refreshToken: sessao.refreshToken });
    expect(depois.status).toBe(401);
  });
});

describe('admin', () => {
  test('login de admin devolve perfil admin', async () => {
    await criarUsuario({ nome: 'Admin', email: 'admin@loja.com', senha: 'senhaAdmin1', perfil: 'admin' });
    const res = await logar({ email: 'admin@loja.com', senha: 'senhaAdmin1' });

    expect(res.status).toBe(200);
    expect(res.body.usuario.perfil).toBe('admin');
  });

  test('rotas /api/admin exigem login de administrador', async () => {
    await criarUsuario({ nome: 'Admin', email: 'admin@loja.com', senha: 'senhaAdmin1', perfil: 'admin' });
    await cadastrar();
    const tokenAdmin = (await logar({ email: 'admin@loja.com', senha: 'senhaAdmin1' })).body.tokenAcesso;
    const tokenCliente = (await logar({ email: 'maria@exemplo.com', senha: 'senhaSegura1' })).body.tokenAcesso;
    const listar = (token) => {
      const req = request(app).get('/api/admin/produtos');
      return token ? req.set('Authorization', `Bearer ${token}`) : req;
    };

    expect((await listar()).status).toBe(401);
    expect((await request(app).get('/api/admin/produtos').set('x-admin-token', 'qualquer')).status).toBe(401);
    expect((await listar(tokenCliente)).status).toBe(403);

    const comoAdmin = await listar(tokenAdmin);
    expect(comoAdmin.status).toBe(200);
    expect(comoAdmin.body.total).toBe(18);
  });
});
