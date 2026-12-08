import { randomBytes } from 'node:crypto';

function segredoJwt() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  console.warn(
    'Aviso: JWT_SECRET não definido no .env. Usando um segredo temporário; ' +
      'as sessões serão perdidas a cada reinício do servidor.',
  );
  return randomBytes(32).toString('hex');
}

const porta = Number(process.env.PORT ?? 3000);

export const env = {
  porta,
  urlBase: `http://localhost:${porta}`,

  jwtSegredo: segredoJwt(),
  jwtExpiracaoAcesso: '15m',
  refreshDiasPadrao: 1,
  refreshDiasLembrar: 30,
  redefinicaoMinutos: 60,

  limiteLoginTentativas: Number(process.env.LIMITE_LOGIN_TENTATIVAS ?? 10),
  limiteLoginJanelaMinutos: 15,

  smtpHost: process.env.SMTP_HOST ?? '',
  smtpPorta: Number(process.env.SMTP_PORTA ?? 587),
  smtpUsuario: process.env.SMTP_USUARIO ?? '',
  smtpSenha: process.env.SMTP_SENHA ?? '',
  emailRemetente: process.env.EMAIL_REMETENTE ?? 'MA MultMarkas <nao-responda@multmarkas.local>',

  adminEmail: process.env.ADMIN_EMAIL ?? '',
  adminSenha: process.env.ADMIN_SENHA ?? '',
};
