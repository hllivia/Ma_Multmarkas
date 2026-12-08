import { createHash, randomBytes } from 'node:crypto';
import { db } from '../../config/banco.js';
import { env } from '../../config/env.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { buscarUsuarioPorId } from '../usuarios/repositorio.js';
import { gerarTokenAcesso } from './tokens.js';

const hashDoToken = (token) => createHash('sha256').update(token).digest('hex');

function salvarRefreshToken(usuarioId, lembrar) {
  const token = randomBytes(32).toString('hex');
  const dias = lembrar ? env.refreshDiasLembrar : env.refreshDiasPadrao;

  db.prepare(`
    INSERT INTO refresh_tokens (usuario_id, token_hash, lembrar, expira_em)
    VALUES (?, ?, ?, datetime('now', ?))
  `).run(usuarioId, hashDoToken(token), lembrar ? 1 : 0, `+${dias} days`);

  return token;
}

export function criarSessao(usuario, lembrar = false) {
  db.prepare(
    "DELETE FROM refresh_tokens WHERE usuario_id = ? AND expira_em <= datetime('now')",
  ).run(usuario.id);

  return {
    tokenAcesso: gerarTokenAcesso(usuario),
    refreshToken: salvarRefreshToken(usuario.id, lembrar),
  };
}

export function renovarSessao(refreshToken) {
  const registro = db
    .prepare(`
      SELECT id, usuario_id, lembrar FROM refresh_tokens
      WHERE token_hash = ? AND expira_em > datetime('now')
    `)
    .get(hashDoToken(refreshToken));

  const usuario = registro && buscarUsuarioPorId(registro.usuario_id);
  if (!usuario) {
    throw new ErroHttp(401, 'REFRESH_INVALIDO', 'Sua sessão expirou. Faça login novamente.');
  }

  db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(registro.id);
  return criarSessao(usuario, registro.lembrar === 1);
}

export function encerrarSessao(refreshToken) {
  db.prepare('DELETE FROM refresh_tokens WHERE token_hash = ?').run(hashDoToken(refreshToken));
}

export function encerrarTodasSessoes(usuarioId) {
  db.prepare('DELETE FROM refresh_tokens WHERE usuario_id = ?').run(usuarioId);
}
