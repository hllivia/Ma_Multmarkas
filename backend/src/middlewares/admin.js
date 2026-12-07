import { env } from '../config/env.js';
import { ErroHttp } from './erros.js';

// PROVISÓRIO (só desenvolvimento): trocar pelo autenticar + exigirAdmin do Dev 2.
export function protegerAdmin(req, res, next) {
  const token = req.get('x-admin-token');

  if (!env.adminTokenDev || token !== env.adminTokenDev) {
    throw new ErroHttp(401, 'NAO_AUTORIZADO', 'Acesso restrito ao administrador.');
  }

  next();
}