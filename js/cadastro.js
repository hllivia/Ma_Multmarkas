import { api } from './api.js';
import { destinoAposLogin, enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { salvarSessao, usuarioLogado } from './sessao.js';

const formulario = document.getElementById('form-cadastro');
const status = document.getElementById('status-cadastro');
const botao = formulario.querySelector('button[type="submit"]');

const linkLogin = document.getElementById('link-login');
linkLogin.search = location.search;

if (usuarioLogado()) location.replace(destinoAposLogin());

const somenteDigitos = (valor) => valor.replace(/\D/g, '');

function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digito = (tamanho) => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

function validar(dados, confirmacao) {
  const erros = {};
  if (dados.nome.trim().length < 3) erros.nome = 'Informe seu nome completo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dados.email.trim())) erros.email = 'Informe um e-mail válido.';
  if (!/^\d{10,11}$/.test(somenteDigitos(dados.telefone))) erros.telefone = 'Informe um telefone com DDD.';
  if (!cpfValido(somenteDigitos(dados.cpf))) erros.cpf = 'Informe um CPF válido.';
  if (dados.senha.length < 8) erros.senha = 'A senha deve ter pelo menos 8 caracteres.';
  else if (new TextEncoder().encode(dados.senha).length > 72) erros.senha = 'A senha é longa demais. Use uma senha mais curta.';
  else if (dados.senha !== confirmacao) erros.confirmacao = 'As senhas não conferem.';
  return erros;
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(status, '');

  const campos = formulario.elements;
  const dados = {
    nome: campos.nome.value,
    email: campos.email.value,
    telefone: campos.telefone.value,
    cpf: campos.cpf.value,
    senha: campos.senha.value,
  };

  const erros = validar(dados, campos.confirmacao.value);
  marcarCampos(formulario, erros);
  if (Object.keys(erros).length > 0) {
    campos[Object.keys(erros)[0]].focus();
    return;
  }

  try {
    const sessao = await enviando(botao, () => api.post('/auth/cadastro', dados));
    salvarSessao(sessao);
    location.assign(destinoAposLogin());
  } catch (erro) {
    const camposDoErro = erro.campos ?? {
      EMAIL_EM_USO: { email: erro.message },
      CPF_EM_USO: { cpf: erro.message },
    }[erro.codigo];

    marcarCampos(formulario, camposDoErro);
    mostrarStatus(status, erro.message);
  }
});
