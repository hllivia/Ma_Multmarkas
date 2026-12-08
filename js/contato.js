import { api } from './api.js';
import { usuarioLogado } from './sessao.js';
import { enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { erroEmail, erroNome } from './validacao.js';

const formulario = document.getElementById('form-contato');
const status = document.getElementById('status-contato');
const botao = formulario.querySelector('button[type="submit"]');

const usuario = usuarioLogado();
if (usuario) {
  formulario.elements.nome.value = usuario.nome;
  formulario.elements.email.value = usuario.email;
}

function validar(dados) {
  const erros = {};
  const erroDoNome = erroNome(dados.nome);
  const erroDoEmail = erroEmail(dados.email);
  if (erroDoNome) erros.nome = erroDoNome;
  if (erroDoEmail) erros.email = erroDoEmail;
  if (dados.mensagem.trim().length < 5) erros.mensagem = 'Escreva uma mensagem com pelo menos 5 caracteres.';
  return erros;
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(status, '');

  const campos = formulario.elements;
  const dados = { nome: campos.nome.value, email: campos.email.value, mensagem: campos.mensagem.value };

  const erros = validar(dados);
  marcarCampos(formulario, erros);
  if (Object.keys(erros).length > 0) {
    campos[Object.keys(erros)[0]].focus();
    return;
  }

  const destino = new URL(formulario.action);
  destino.searchParams.set('text', `${dados.nome}: ${dados.mensagem.trim()}`);
  window.open(destino, '_blank', 'noopener');

  try {
    await enviando(botao, () => api.post('/contato', dados));
    mostrarStatus(status, 'Mensagem registrada. Continue a conversa pelo WhatsApp.', 'sucesso');
    campos.mensagem.value = '';
  } catch (erro) {
    marcarCampos(formulario, erro.campos);
    mostrarStatus(status, 'Não foi possível registrar a mensagem, mas você pode continuar pelo WhatsApp.');
  }
});
