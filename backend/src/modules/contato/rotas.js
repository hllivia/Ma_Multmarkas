import { Router } from 'express';
import { db } from '../../config/banco.js';
import { env } from '../../config/env.js';
import { limitarContato } from '../../middlewares/limites.js';
import { enviarEmail } from '../auth/email.js';
import { validarContato } from './validacao.js';

export const rotasContato = Router();

rotasContato.post('/contato', limitarContato, (req, res) => {
  const { nome, email, mensagem } = validarContato(req.body);

  const { lastInsertRowid } = db
    .prepare('INSERT INTO mensagens_contato (nome, email, mensagem) VALUES (?, ?, ?)')
    .run(nome, email, mensagem);

  enviarEmail({
    para: env.contatoEmail,
    assunto: `Nova mensagem de contato - ${nome}`,
    texto: `De: ${nome} <${email}>\n\n${mensagem}`,
  }).catch((erro) => {
    console.error('Falha ao enviar a cópia da mensagem de contato:', erro.message);
  });

  res.status(201).json({ id: Number(lastInsertRowid) });
});
