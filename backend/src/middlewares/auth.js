import { ErroHttp } from './erros.js';
import { verificarTokenAcesso } from '../modules/auth/tokens.js';
import { buscarUsuarioPorId } from '../modules/usuarios/repositorio.js';

function lerTokenBearer(req) {
  const [tipo, token] = (req.get('authorization') ?? '').split(' ');
  return tipo === 'Bearer' && token ? token : null;
}

export function autenticar(req, res, next) {
  const token = lerTokenBearer(req);
  if (!token) {
    throw new ErroHttp(401, 'NAO_AUTENTICADO', 'Faça login para continuar.');
  }

  let payload;
  try {
    payload = verificarTokenAcesso(token);
  } catch (erro) {
    if (erro.name === 'TokenExpiredError') {
      throw new ErroHttp(401, 'TOKEN_EXPIRADO', 'Sua sessão expirou. Faça login novamente.');
    }
    throw new ErroHttp(401, 'TOKEN_INVALIDO', 'Sessão inválida. Faça login novamente.');
  }

  const usuario = buscarUsuarioPorId(Number(payload.sub));
  if (!usuario) {
    throw new ErroHttp(401, 'TOKEN_INVALIDO', 'Sessão inválida. Faça login novamente.');
  }

  req.usuario = { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil };
  next();
}

export function exigirAdmin(req, res, next) {
  if (req.usuario?.perfil !== 'admin') {
    throw new ErroHttp(403, 'ACESSO_NEGADO', 'Acesso restrito ao administrador.');
  }
  next();
}
