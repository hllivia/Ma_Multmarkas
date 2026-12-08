import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';

process.env.DB_ARQUIVO = ':memory:';
process.env.JWT_SECRET = 'segredo-de-teste';

const { app } = await import('../backend/src/app.js');
const { db } = await import('../backend/src/config/banco.js');
const { criarTabelasContato } = await import('../backend/src/modules/contato/schema.js');
const { caixaDeSaida } = await import('../backend/src/modules/auth/email.js');

criarTabelasContato();

const mensagemValida = () => ({
  nome: 'Maria Silva',
  email: 'Maria@Exemplo.com',
  mensagem: 'Gostaria de saber o prazo de entrega.',
});

const enviar = (corpo = mensagemValida()) => request(app).post('/api/contato').send(corpo);

beforeEach(() => {
  db.exec('DELETE FROM mensagens_contato');
  caixaDeSaida.length = 0;
});

afterAll(() => db.close());

describe('POST /api/contato', () => {
  test('grava a mensagem e envia uma cópia por e-mail', async () => {
    const res = await enviar();
    await new Promise((resolver) => setTimeout(resolver, 20));

    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe('number');

    const gravada = db.prepare('SELECT * FROM mensagens_contato').get();
    expect(gravada).toMatchObject({
      nome: 'Maria Silva',
      email: 'maria@exemplo.com',
      mensagem: 'Gostaria de saber o prazo de entrega.',
    });

    expect(caixaDeSaida).toHaveLength(1);
    expect(caixaDeSaida[0].texto).toContain('Gostaria de saber o prazo de entrega.');
  });

  test('não precisa de login', async () => {
    const res = await enviar();
    expect(res.status).toBe(201);
  });

  test('recusa dados inválidos informando os campos', async () => {
    const res = await enviar({ nome: 'A', email: 'invalido', mensagem: 'oi' });

    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    expect(Object.keys(res.body.erro.campos).sort()).toEqual(['email', 'mensagem', 'nome']);
    expect(db.prepare('SELECT COUNT(*) AS total FROM mensagens_contato').get().total).toBe(0);
  });

  test('recusa mensagem acima do limite', async () => {
    const res = await enviar({ ...mensagemValida(), mensagem: 'x'.repeat(1001) });
    expect(res.status).toBe(400);
    expect(res.body.erro.campos.mensagem).toBeDefined();
  });

  test('recusa corpo que não é texto', async () => {
    const res = await enviar({ nome: { a: 1 }, email: 5, mensagem: [] });
    expect(res.status).toBe(400);
  });
});
