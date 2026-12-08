import { createHash, randomBytes } from 'node:crypto';
import { db } from '../../config/banco.js';
import { env } from '../../config/env.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { atualizarSenha } from '../usuarios/repositorio.js';
import { enviarEmail } from './email.js';
import { encerrarTodasSessoes } from './sessoes.js';

const hashDoToken = (token) => createHash('sha256').update(token).digest('hex');

export function gerarTokenRedefinicao(usuarioId) {
  const token = randomBytes(32).toString('hex');

  db.prepare('DELETE FROM redefinicoes_senha WHERE usuario_id = ?').run(usuarioId);
  db.prepare(`
    INSERT INTO redefinicoes_senha (usuario_id, token_hash, expira_em)
    VALUES (?, ?, datetime('now', ?))
  `).run(usuarioId, hashDoToken(token), `+${env.redefinicaoMinutos} minutes`);

  return token;
}

export async function enviarLinkDeRedefinicao(usuario) {
  const token = gerarTokenRedefinicao(usuario.id);
  const link = `${env.urlBase}/pages/redefinir-senha.html?token=${token}`;

  await enviarEmail({
    para: usuario.email,
    assunto: 'Redefinição de senha - MA MultMarkas',
    texto: [
      `Olá, ${usuario.nome.split(' ')[0]}!`,
      '',
      'Recebemos um pedido para redefinir a senha da sua conta. Use o link abaixo para criar uma nova senha:',
      link,
      '',
      `O link vale por ${env.redefinicaoMinutos} minutos e só pode ser usado uma vez.`,
      'Se você não fez esse pedido, ignore este e-mail: sua senha continua a mesma.',
    ].join('\n'),
  });
}

export async function redefinirSenha(token, novaSenha) {
  const registro = db
    .prepare(`
      SELECT id, usuario_id FROM redefinicoes_senha
      WHERE token_hash = ? AND expira_em > datetime('now')
    `)
    .get(hashDoToken(token));

  if (!registro) {
    throw new ErroHttp(400, 'TOKEN_REDEFINICAO_INVALIDO', 'Este link é inválido ou expirou. Peça um novo link.');
  }

  const consumido = db.prepare('DELETE FROM redefinicoes_senha WHERE id = ?').run(registro.id);
  if (consumido.changes === 0) {
    throw new ErroHttp(400, 'TOKEN_REDEFINICAO_INVALIDO', 'Este link é inválido ou expirou. Peça um novo link.');
  }

  await atualizarSenha(registro.usuario_id, novaSenha);
  encerrarTodasSessoes(registro.usuario_id);
}
