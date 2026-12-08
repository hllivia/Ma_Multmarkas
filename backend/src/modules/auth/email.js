import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

export const caixaDeSaida = [];

const transporte = env.smtpHost
  ? nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPorta,
      secure: env.smtpPorta === 465,
      auth: env.smtpUsuario ? { user: env.smtpUsuario, pass: env.smtpSenha } : undefined,
    })
  : null;

export async function enviarEmail({ para, assunto, texto }) {
  if (!transporte) {
    caixaDeSaida.push({ para, assunto, texto });
    if (caixaDeSaida.length > 50) caixaDeSaida.shift();
    console.log(`\n[e-mail simulado] Para: ${para}\nAssunto: ${assunto}\n${texto}\n`);
    return;
  }

  await transporte.sendMail({ from: env.emailRemetente, to: para, subject: assunto, text: texto });
}
