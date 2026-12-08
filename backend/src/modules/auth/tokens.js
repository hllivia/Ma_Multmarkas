import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

export function gerarTokenAcesso(usuario) {
  return jwt.sign({ perfil: usuario.perfil }, env.jwtSegredo, {
    subject: String(usuario.id),
    expiresIn: env.jwtExpiracaoAcesso,
  });
}

export function verificarTokenAcesso(token) {
  return jwt.verify(token, env.jwtSegredo);
}
