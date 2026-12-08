import { ehTexto, falhar, lerNome } from '../auth/validacao.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MENSAGEM_MIN = 5;
const MENSAGEM_MAX = 1000;

export function validarContato(corpo = {}) {
  const erros = {};

  const nome = lerNome(corpo.nome, erros);

  const email = ehTexto(corpo.email) ? corpo.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 254) erros.email = 'Informe um e-mail válido.';

  const mensagem = ehTexto(corpo.mensagem) ? corpo.mensagem.trim() : '';
  if (mensagem.length < MENSAGEM_MIN || mensagem.length > MENSAGEM_MAX) {
    erros.mensagem = `A mensagem deve ter de ${MENSAGEM_MIN} a ${MENSAGEM_MAX} caracteres.`;
  }

  falhar(erros);
  return { nome, email, mensagem };
}
