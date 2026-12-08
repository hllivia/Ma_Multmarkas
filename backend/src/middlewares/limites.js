import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ErroHttp } from './erros.js';

export const limitarLogin = rateLimit({
  windowMs: env.limiteLoginJanelaMinutos * 60 * 1000,
  limit: env.limiteLoginTentativas,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new ErroHttp(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.')),
});
