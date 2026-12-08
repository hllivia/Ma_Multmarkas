import { api } from './api.js';
import { concluirEntrada } from './auth.js';
import { destinoAposLogin, enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { usuarioLogado } from './sessao.js';
import { erroCpf, erroEmail, erroNome, erroSenha, erroTelefone, juntarErros } from './validacao.js';

const formulario = document.getElementById('form-cadastro');
const status = document.getElementById('status-cadastro');
const botao = formulario.querySelector('button[type="submit"]');

const linkLogin = document.getElementById('link-login');
linkLogin.search = location.search;

if (usuarioLogado()) location.replace(destinoAposLogin());

function validar(dados, confirmacao) {
  const erroDaSenha = erroSenha(dados.senha);
  return juntarErros({
    nome: erroNome(dados.nome),
    email: erroEmail(dados.email),
    telefone: erroTelefone(dados.telefone),
    cpf: erroCpf(dados.cpf),
    senha: erroDaSenha,
    confirmacao: !erroDaSenha && dados.senha !== confirmacao ? 'As senhas não conferem.' : null,
  });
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
    await enviando(botao, async () => concluirEntrada(await api.post('/auth/cadastro', dados)));
  } catch (erro) {
    const camposDoErro = erro.campos ?? {
      EMAIL_EM_USO: { email: erro.message },
      CPF_EM_USO: { cpf: erro.message },
    }[erro.codigo];

    marcarCampos(formulario, camposDoErro);
    mostrarStatus(status, erro.message);
  }
});
