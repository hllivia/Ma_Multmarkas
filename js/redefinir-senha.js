import { api } from './api.js';
import { enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { erroSenha } from './validacao.js';

const formulario = document.getElementById('form-redefinir');
const status = document.getElementById('status-redefinir');
const botao = formulario.querySelector('button[type="submit"]');
const token = new URLSearchParams(location.search).get('token');

if (!token) {
  mostrarStatus(status, 'Este link é inválido. Peça um novo link de redefinição.');
  botao.disabled = true;
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(status, '');

  const { novaSenha, confirmacao } = formulario.elements;
  const erroDaSenha = erroSenha(novaSenha.value);
  const erros = {};
  if (erroDaSenha) erros.novaSenha = erroDaSenha;
  else if (novaSenha.value !== confirmacao.value) erros.confirmacao = 'As senhas não conferem.';

  marcarCampos(formulario, erros);
  if (Object.keys(erros).length > 0) {
    formulario.elements[Object.keys(erros)[0]].focus();
    return;
  }

  try {
    await enviando(botao, () => api.post('/auth/redefinir-senha', { token, novaSenha: novaSenha.value }));
    formulario.reset();
    botao.disabled = true;
    mostrarStatus(status, 'Senha redefinida! Redirecionando para o login...', 'sucesso');
    setTimeout(() => location.assign('/pages/login.html'), 2000);
  } catch (falha) {
    marcarCampos(formulario, falha.campos);
    mostrarStatus(status, falha.message);
  }
});
