import { randomBytes } from 'node:crypto';

function segredoJwt() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  console.warn(
    'Aviso: JWT_SECRET não definido no .env. Usando um segredo temporário; ' +
      'as sessões serão perdidas a cada reinício do servidor.',
  );
  return randomBytes(32).toString('hex');
}

export const env = {
  porta: Number(process.env.PORT ?? 3000),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',

  jwtSegredo: segredoJwt(),
  jwtExpiracaoAcesso: process.env.JWT_EXPIRACAO_ACESSO ?? '15m',
  refreshDiasPadrao: Number(process.env.REFRESH_DIAS_PADRAO ?? 1),
  refreshDiasLembrar: Number(process.env.REFRESH_DIAS_LEMBRAR ?? 30),

  urlBase: process.env.URL_BASE ?? 'http://localhost:3000',
  redefinicaoMinutos: Number(process.env.REDEFINICAO_MINUTOS ?? 60),

  contatoEmail: process.env.CONTATO_EMAIL ?? 'loja@multmarkas.local',

  smtpHost: process.env.SMTP_HOST ?? '',
  smtpPorta: Number(process.env.SMTP_PORTA ?? 587),
  smtpUsuario: process.env.SMTP_USUARIO ?? '',
  smtpSenha: process.env.SMTP_SENHA ?? '',
  emailRemetente: process.env.EMAIL_REMETENTE ?? 'MA MultMarkas <nao-responda@multmarkas.local>',

  limiteLoginTentativas: Number(process.env.LIMITE_LOGIN_TENTATIVAS ?? 10),
  limiteLoginJanelaMinutos: Number(process.env.LIMITE_LOGIN_JANELA_MINUTOS ?? 15),
  limiteCadastrosPorHora: Number(process.env.LIMITE_CADASTROS_POR_HORA ?? 20),
  limiteRecuperacaoPorHora: Number(process.env.LIMITE_RECUPERACAO_POR_HORA ?? 10),
  limiteContatoPorHora: Number(process.env.LIMITE_CONTATO_POR_HORA ?? 10),

  adminEmail: process.env.ADMIN_EMAIL ?? '',
  adminSenha: process.env.ADMIN_SENHA ?? '',
};
