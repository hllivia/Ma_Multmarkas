import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ErroHttp } from './erros.js';

function criarLimitador({ janelaMinutos, maximo, mensagem, apenasFalhas = false }) {
  return rateLimit({
    windowMs: janelaMinutos * 60 * 1000,
    limit: maximo,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: apenasFalhas,
    handler: (req, res, next) => next(new ErroHttp(429, 'MUITAS_TENTATIVAS', mensagem)),
  });
}

export const limitarLogin = criarLimitador({
  janelaMinutos: env.limiteLoginJanelaMinutos,
  maximo: env.limiteLoginTentativas,
  apenasFalhas: true,
  mensagem: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
});

export const limitarCadastro = criarLimitador({
  janelaMinutos: 60,
  maximo: env.limiteCadastrosPorHora,
  mensagem: 'Muitos cadastros a partir desta conexão. Tente novamente mais tarde.',
});

export const limitarRecuperacao = criarLimitador({
  janelaMinutos: 60,
  maximo: env.limiteRecuperacaoPorHora,
  mensagem: 'Muitos pedidos de redefinição de senha. Tente novamente mais tarde.',
});

export const limitarContato = criarLimitador({
  janelaMinutos: 60,
  maximo: env.limiteContatoPorHora,
  mensagem: 'Muitas mensagens enviadas. Tente novamente mais tarde.',
});
