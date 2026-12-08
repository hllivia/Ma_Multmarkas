import { api } from './api.js';
import { enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { erroEmail } from './validacao.js';

const formulario = document.getElementById('form-esqueci');
const status = document.getElementById('status-esqueci');
const botao = formulario.querySelector('button[type="submit"]');

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(status, '');

  const email = formulario.elements.email.value;
  const erro = erroEmail(email);
  marcarCampos(formulario, erro ? { email: erro } : {});
  if (erro) {
    formulario.elements.email.focus();
    return;
  }

  try {
    const resposta = await enviando(botao, () => api.post('/auth/esqueci-senha', { email }));
    formulario.reset();
    mostrarStatus(status, resposta.mensagem, 'sucesso');
  } catch (falha) {
    mostrarStatus(status, falha.message);
  }
});
