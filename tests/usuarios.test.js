import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasUsuarios } = await import('../backend/src/modules/usuarios/schema.js');

criarTabelasUsuarios();

const enderecoValido = () => ({
  cep: '56000-000',
  rua: 'Rua Deolinda Silvestre',
  numero: '70A',
  complemento: '',
  bairro: 'Centro',
  cidade: 'Salgueiro',
  uf: 'pe',
});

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
  const { tokenAcesso, refreshToken } = res.body;
  const comToken = (req) => req.set('Authorization', `Bearer ${tokenAcesso}`);
  return {
    refreshToken,
    get: (url) => comToken(request(app).get(url)),
    post: (url, corpo) => comToken(request(app).post(url)).send(corpo),
    put: (url, corpo) => comToken(request(app).put(url)).send(corpo),
    delete: (url) => comToken(request(app).delete(url)),
  };
}

beforeEach(async () => {
  db.exec('DELETE FROM enderecos; DELETE FROM refresh_tokens; DELETE FROM usuarios;');
  maria = await criarConta('maria@exemplo.com', '52998224725');
  joao = await criarConta('joao@exemplo.com', '11144477735');
});

afterAll(() => db.close());

describe('dados pessoais', () => {
  test('rotas de /api/usuarios/me exigem login', async () => {
    const res = await request(app).get('/api/usuarios/me/enderecos');
    expect(res.status).toBe(401);
  });

  test('GET /api/usuarios/me devolve o usuário sem a senha', async () => {
    const res = await maria.get('/api/usuarios/me');
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('maria@exemplo.com');
    expect(res.body).not.toHaveProperty('senha_hash');
  });

  test('PUT /api/usuarios/me altera nome e telefone, mas não e-mail nem CPF', async () => {
    const res = await maria.put('/api/usuarios/me', {
      nome: '  Maria   Souza ',
      telefone: '(87) 3333-4444',
      email: 'outro@exemplo.com',
      cpf: '11144477735',
      perfil: 'admin',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      nome: 'Maria Souza',
      telefone: '8733334444',
      email: 'maria@exemplo.com',
      cpf: '52998224725',
      perfil: 'cliente',
    });
  });

  test('PUT /api/usuarios/me valida os campos', async () => {
    const res = await maria.put('/api/usuarios/me', { nome: 'A', telefone: '123' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.erro.campos).sort()).toEqual(['nome', 'telefone']);
  });
});

describe('troca de senha', () => {
  test('troca a senha, encerra as outras sessões e devolve uma nova', async () => {
    const res = await maria.put('/api/usuarios/me/senha', {
      senhaAtual: 'senhaSegura1',
      novaSenha: 'novaSenha123',
    });

    expect(res.status).toBe(200);
    expect(res.body.tokenAcesso).toEqual(expect.any(String));

    const sessaoAntiga = await request(app).post('/api/auth/refresh').send({ refreshToken: maria.refreshToken });
    expect(sessaoAntiga.status).toBe(401);

    const sessaoNova = await request(app).post('/api/auth/refresh').send({ refreshToken: res.body.refreshToken });
    expect(sessaoNova.status).toBe(200);

    const loginAntigo = await request(app).post('/api/auth/login').send({ email: 'maria@exemplo.com', senha: 'senhaSegura1' });
    const loginNovo = await request(app).post('/api/auth/login').send({ email: 'maria@exemplo.com', senha: 'novaSenha123' });
    expect(loginAntigo.status).toBe(401);
    expect(loginNovo.status).toBe(200);
  });

  test('recusa senha atual errada', async () => {
    const res = await maria.put('/api/usuarios/me/senha', { senhaAtual: 'errada123', novaSenha: 'novaSenha123' });
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('SENHA_INCORRETA');
    expect(res.body.erro.campos).toHaveProperty('senhaAtual');
  });

  test('recusa nova senha curta ou igual à atual', async () => {
    const curta = await maria.put('/api/usuarios/me/senha', { senhaAtual: 'senhaSegura1', novaSenha: '123' });
    const igual = await maria.put('/api/usuarios/me/senha', { senhaAtual: 'senhaSegura1', novaSenha: 'senhaSegura1' });

    expect(curta.body.erro.campos.novaSenha).toBe('A senha deve ter pelo menos 8 caracteres.');
    expect(igual.body.erro.campos.novaSenha).toBe('A nova senha deve ser diferente da atual.');
  });
});

describe('endereços', () => {
  test('cria endereço normalizando os dados; o primeiro vira principal', async () => {
    const res = await maria.post('/api/usuarios/me/enderecos', enderecoValido());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      cep: '56000000',
      uf: 'PE',
      complemento: null,
      principal: true,
    });
  });

  test('valida os campos do endereço', async () => {
    const res = await maria.post('/api/usuarios/me/enderecos', { cep: '123', uf: 'XX' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.erro.campos).sort()).toEqual(['bairro', 'cep', 'cidade', 'numero', 'rua', 'uf']);
  });

  test('marcar outro como principal desmarca o anterior', async () => {
    const primeiro = (await maria.post('/api/usuarios/me/enderecos', enderecoValido())).body;
    const segundo = (await maria.post('/api/usuarios/me/enderecos', { ...enderecoValido(), numero: '10', principal: true })).body;

    const { itens } = (await maria.get('/api/usuarios/me/enderecos')).body;
    expect(itens.map((e) => [e.id, e.principal])).toEqual([[segundo.id, true], [primeiro.id, false]]);
  });

  test('edita o endereço sem perder a marcação de principal', async () => {
    const criado = (await maria.post('/api/usuarios/me/enderecos', enderecoValido())).body;
    const res = await maria.put(`/api/usuarios/me/enderecos/${criado.id}`, { ...enderecoValido(), numero: 'S/N' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ numero: 'S/N', principal: true });
  });

  test('remover o principal promove o mais recente', async () => {
    const primeiro = (await maria.post('/api/usuarios/me/enderecos', enderecoValido())).body;
    const segundo = (await maria.post('/api/usuarios/me/enderecos', { ...enderecoValido(), numero: '2' })).body;

    expect((await maria.delete(`/api/usuarios/me/enderecos/${primeiro.id}`)).status).toBe(204);

    const { itens } = (await maria.get('/api/usuarios/me/enderecos')).body;
    expect(itens).toEqual([expect.objectContaining({ id: segundo.id, principal: true })]);
  });

  test('um cliente não vê nem altera endereços de outro', async () => {
    const daMaria = (await maria.post('/api/usuarios/me/enderecos', enderecoValido())).body;
    const url = `/api/usuarios/me/enderecos/${daMaria.id}`;

    expect((await joao.get(url)).status).toBe(404);
    expect((await joao.put(url, enderecoValido())).status).toBe(404);
    expect((await joao.delete(url)).status).toBe(404);
    expect((await joao.get('/api/usuarios/me/enderecos')).body.total).toBe(0);
    expect((await maria.get(url)).status).toBe(200);
  });

  test('limita a 10 endereços por cliente', async () => {
    for (let i = 0; i < 10; i++) {
      await maria.post('/api/usuarios/me/enderecos', { ...enderecoValido(), numero: String(i) });
    }
    const res = await maria.post('/api/usuarios/me/enderecos', enderecoValido());
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('LIMITE_ENDERECOS');
  });

  test('id inválido responde 400', async () => {
    const res = await maria.get('/api/usuarios/me/enderecos/abc');
    expect(res.status).toBe(400);
  });
});
