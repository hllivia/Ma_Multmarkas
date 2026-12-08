import { api } from './api.js';
import { irParaLogin, sair } from './auth.js';
import { enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { criarCartaoPedido } from './pedidos.js';
import { atualizarSessao, lerSessao, sessaoLembrada } from './sessao.js';
import {
  UFS,
  erroNome,
  erroSenha,
  erroTelefone,
  formatarCep,
  formatarCpf,
  formatarTelefone,
  juntarErros,
  somenteDigitos,
} from './validacao.js';

const statusConta = document.getElementById('status-conta');
const conteudo = document.getElementById('conteudo-conta');
const linkAdmin = document.getElementById('link-admin');
const botaoSair = document.getElementById('botao-sair');

const formDados = document.getElementById('form-dados');
const statusDados = document.getElementById('status-dados');

const formSenha = document.getElementById('form-senha');
const statusSenha = document.getElementById('status-senha');

const listaEnderecos = document.getElementById('lista-enderecos');
const statusEnderecos = document.getElementById('status-enderecos');
const formEndereco = document.getElementById('form-endereco');
const tituloFormEndereco = document.getElementById('titulo-form-endereco');
const statusEndereco = document.getElementById('status-endereco');
const botaoNovoEndereco = document.getElementById('botao-novo-endereco');

const listaPedidos = document.getElementById('lista-pedidos');
const statusPedidos = document.getElementById('status-pedidos');
const botaoMaisPedidos = document.getElementById('mais-pedidos');
const PEDIDOS_POR_PAGINA = 5;

let enderecos = [];
let enderecoEmEdicao = null;

const botaoDe = (formulario) => formulario.querySelector('button[type="submit"]');

function tratarErro(erro, formulario, status) {
  if (erro.status === 401) return irParaLogin();
  if (formulario) marcarCampos(formulario, erro.campos);
  mostrarStatus(status, erro.message);
}

function preencherDados(usuario) {
  const campos = formDados.elements;
  campos.nome.value = usuario.nome;
  campos.email.value = usuario.email;
  campos.cpf.value = formatarCpf(usuario.cpf) || '—';
  campos.telefone.value = formatarTelefone(usuario.telefone);
}

formDados.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(statusDados, '');
  const campos = formDados.elements;
  const dados = { nome: campos.nome.value, telefone: campos.telefone.value };

  const erros = juntarErros({ nome: erroNome(dados.nome), telefone: erroTelefone(dados.telefone) });
  marcarCampos(formDados, erros);
  if (Object.keys(erros).length > 0) return;

  try {
    const usuario = await enviando(botaoDe(formDados), () => api.put('/usuarios/me', dados));
    preencherDados(usuario);
    atualizarSessao({ usuario });
    mostrarStatus(statusDados, 'Dados salvos.', 'ok');
  } catch (erro) {
    tratarErro(erro, formDados, statusDados);
  }
});

formSenha.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(statusSenha, '');
  const campos = formSenha.elements;

  const erroDaSenha = erroSenha(campos.novaSenha.value);
  const erros = juntarErros({
    senhaAtual: campos.senhaAtual.value === '' ? 'Informe a senha atual.' : null,
    novaSenha: erroDaSenha,
    confirmacao:
      !erroDaSenha && campos.novaSenha.value !== campos.confirmacao.value ? 'As senhas não conferem.' : null,
  });
  marcarCampos(formSenha, erros);
  if (Object.keys(erros).length > 0) return;

  try {
    const tokens = await enviando(botaoDe(formSenha), () =>
      api.put('/usuarios/me/senha', {
        senhaAtual: campos.senhaAtual.value,
        novaSenha: campos.novaSenha.value,
        lembrar: sessaoLembrada(),
      }),
    );
    atualizarSessao(tokens);
    formSenha.reset();
    mostrarStatus(statusSenha, 'Senha alterada. Outros aparelhos precisarão entrar de novo.', 'ok');
  } catch (erro) {
    tratarErro(erro, formSenha, statusSenha);
  }
});

function descreverEndereco(endereco) {
  const complemento = endereco.complemento ? `, ${endereco.complemento}` : '';
  return [
    `${endereco.rua}, ${endereco.numero}${complemento}`,
    `${endereco.bairro} · ${endereco.cidade}/${endereco.uf}`,
    `CEP ${formatarCep(endereco.cep)}`,
  ];
}

function criarBotao(texto, acao, id) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'link-button';
  botao.textContent = texto;
  botao.dataset.acao = acao;
  botao.dataset.id = id;
  return botao;
}

function desenharEnderecos() {
  const itens = enderecos.map((endereco) => {
    const item = document.createElement('li');
    item.className = 'address-item';

    const texto = document.createElement('div');
    for (const linha of descreverEndereco(endereco)) {
      const p = document.createElement('p');
      p.textContent = linha;
      texto.append(p);
    }
    if (endereco.principal) {
      const selo = document.createElement('span');
      selo.className = 'address-badge';
      selo.textContent = 'Principal';
      texto.prepend(selo);
    }

    const acoes = document.createElement('div');
    acoes.className = 'address-actions';
    acoes.append(criarBotao('Editar', 'editar', endereco.id));
    if (!endereco.principal) acoes.append(criarBotao('Tornar principal', 'principal', endereco.id));
    acoes.append(criarBotao('Excluir', 'excluir', endereco.id));

    item.append(texto, acoes);
    return item;
  });

  listaEnderecos.replaceChildren(...itens);
  if (enderecos.length === 0) {
    mostrarStatus(statusEnderecos, 'Você ainda não cadastrou endereços.', 'ok');
  }
}

async function carregarEnderecos() {
  try {
    ({ itens: enderecos } = await api.get('/usuarios/me/enderecos'));
    mostrarStatus(statusEnderecos, '');
    desenharEnderecos();
  } catch (erro) {
    tratarErro(erro, null, statusEnderecos);
  }
}

function abrirFormEndereco(endereco = null) {
  enderecoEmEdicao = endereco;
  formEndereco.reset();
  marcarCampos(formEndereco, {});
  mostrarStatus(statusEndereco, '');
  tituloFormEndereco.textContent = endereco ? 'Editar endereço' : 'Novo endereço';

  const campos = formEndereco.elements;
  if (endereco) {
    for (const nome of ['rua', 'numero', 'complemento', 'bairro', 'cidade', 'uf']) {
      campos[nome].value = endereco[nome] ?? '';
    }
    campos.cep.value = formatarCep(endereco.cep);
    campos.principal.checked = endereco.principal;
    campos.principal.disabled = endereco.principal;
  } else {
    campos.principal.disabled = false;
  }

  formEndereco.hidden = false;
  campos.cep.focus();
}

function fecharFormEndereco() {
  formEndereco.hidden = true;
  enderecoEmEdicao = null;
}

function lerFormEndereco() {
  const campos = formEndereco.elements;
  return {
    cep: campos.cep.value,
    rua: campos.rua.value,
    numero: campos.numero.value,
    complemento: campos.complemento.value,
    bairro: campos.bairro.value,
    cidade: campos.cidade.value,
    uf: campos.uf.value,
    principal: campos.principal.checked,
  };
}

function validarEndereco(dados) {
  const obrigatorio = (valor, mensagem) => (valor.trim() === '' ? mensagem : null);
  return juntarErros({
    cep: /^\d{8}$/.test(somenteDigitos(dados.cep)) ? null : 'Informe um CEP com 8 dígitos.',
    rua: obrigatorio(dados.rua, 'Informe a rua.'),
    numero: obrigatorio(dados.numero, 'Informe o número (ou S/N).'),
    bairro: obrigatorio(dados.bairro, 'Informe o bairro.'),
    cidade: obrigatorio(dados.cidade, 'Informe a cidade.'),
    uf: dados.uf ? null : 'Informe uma UF válida.',
  });
}

formEndereco.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  mostrarStatus(statusEndereco, '');
  const dados = lerFormEndereco();

  const erros = validarEndereco(dados);
  marcarCampos(formEndereco, erros);
  if (Object.keys(erros).length > 0) return;

  try {
    await enviando(botaoDe(formEndereco), () =>
      enderecoEmEdicao
        ? api.put(`/usuarios/me/enderecos/${enderecoEmEdicao.id}`, dados)
        : api.post('/usuarios/me/enderecos', dados),
    );
    fecharFormEndereco();
    await carregarEnderecos();
    await carregarPedidos().catch((erro) => mostrarStatus(statusPedidos, erro.message));
  } catch (erro) {
    tratarErro(erro, formEndereco, statusEndereco);
  }
});

listaEnderecos.addEventListener('click', async (evento) => {
  const botao = evento.target.closest('button[data-acao]');
  if (!botao) return;
  const endereco = enderecos.find((e) => e.id === Number(botao.dataset.id));
  if (!endereco) return;

  if (botao.dataset.acao === 'editar') return abrirFormEndereco(endereco);
  if (botao.dataset.acao === 'excluir' && !confirm('Excluir este endereço?')) return;

  botao.disabled = true;
  try {
    if (botao.dataset.acao === 'excluir') {
      await api.delete(`/usuarios/me/enderecos/${endereco.id}`);
      if (enderecoEmEdicao?.id === endereco.id) fecharFormEndereco();
    } else {
      await api.put(`/usuarios/me/enderecos/${endereco.id}`, { ...endereco, principal: true });
    }
    await carregarEnderecos();
  } catch (erro) {
    botao.disabled = false;
    tratarErro(erro, null, statusEnderecos);
  }
});

botaoNovoEndereco.addEventListener('click', () => abrirFormEndereco());
document.getElementById('botao-cancelar-endereco').addEventListener('click', fecharFormEndereco);

formEndereco.elements.cep.addEventListener('input', (evento) => {
  const digitos = somenteDigitos(evento.target.value).slice(0, 8);
  evento.target.value = digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
});

formEndereco.elements.uf.replaceChildren(
  new Option('Selecione', ''),
  ...UFS.map((uf) => new Option(uf, uf)),
);

botaoSair.addEventListener('click', () => {
  botaoSair.disabled = true;
  sair();
});

let paginaPedidos = 0;

function criarAcoesPedido(pedido) {
  if (pedido.status !== 'aguardando_pagamento' || pedido.formaPagamento !== 'pix') return [];

  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'btn btn-outline';
  botao.textContent = `Simular pagamento Pix (${pedido.pagamento.codigoPix})`;
  botao.addEventListener('click', async () => {
    try {
      await enviando(botao, () => api.post(`/pedidos/${pedido.id}/simular-pix`));
      await recarregarPedidos();
    } catch (erro) {
      mostrarStatus(statusPedidos, erro.message);
    }
  });
  return [botao];
}

async function carregarPedidos() {
  paginaPedidos += 1;
  const { itens, total } = await api.get(`/pedidos?page=${paginaPedidos}&limit=${PEDIDOS_POR_PAGINA}`);

  if (paginaPedidos === 1 && itens.length === 0) {
    mostrarStatus(statusPedidos, 'Você ainda não fez nenhum pedido.', 'info');
  }

  listaPedidos.append(...itens.map((pedido) => criarCartaoPedido(pedido, criarAcoesPedido(pedido))));
  botaoMaisPedidos.hidden = paginaPedidos * PEDIDOS_POR_PAGINA >= total;
}

async function recarregarPedidos() {
  paginaPedidos = 0;
  listaPedidos.replaceChildren();
  mostrarStatus(statusPedidos, '');
  await carregarPedidos();
}

botaoMaisPedidos.addEventListener('click', () => {
  carregarPedidos().catch((erro) => mostrarStatus(statusPedidos, erro.message));
});

async function carregar() {
  if (!lerSessao()) return irParaLogin();

  try {
    const usuario = await api.get('/usuarios/me');
    preencherDados(usuario);
    linkAdmin.hidden = usuario.perfil !== 'admin';
    conteudo.hidden = false;
    mostrarStatus(statusConta, '');
    await carregarEnderecos();
  } catch (erro) {
    tratarErro(erro, null, statusConta);
  }
}

carregar();
