import { api } from './api.js';
import { destinoAposLogin, enviando, mostrarStatus } from './formulario.js';
import { salvarSessao, usuarioLogado } from './sessao.js';

const formulario = document.getElementById('form-login');
const status = document.getElementById('status-login');
const botao = formulario.querySelector('button[type="submit"]');

const linkCadastro = document.getElementById('link-cadastro');
linkCadastro.search = location.search;

if (usuarioLogado()) location.replace(destinoAposLogin());

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(status, '');

  const lembrar = formulario.elements.lembrar.checked;
  const credenciais = {
    email: formulario.elements.email.value,
    senha: formulario.elements.senha.value,
    lembrar,
  };

  try {
    const sessao = await enviando(botao, () => api.post('/auth/login', credenciais));
    salvarSessao(sessao, lembrar);
    location.assign(destinoAposLogin());
  } catch (erro) {
    mostrarStatus(status, erro.message);
    formulario.elements.senha.value = '';
    formulario.elements.senha.focus();
  }
});
