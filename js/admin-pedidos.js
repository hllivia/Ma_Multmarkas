import { api } from './api.js';
import { irParaLogin, sair } from './auth.js';
import { moeda } from './components/productCard.js';
import { ROTULOS_STATUS, criarDetalhePedido, formatarData } from './pedidos.js';
import { usuarioLogado } from './sessao.js';

const POR_PAGINA = 20;

const TRANSICOES = {
  aguardando_pagamento: ['cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: ['entregue', 'cancelado'],
  entregue: [],
  cancelado: [],
};

const corpoTabela = document.getElementById('lista-pedidos');
const mensagem = document.getElementById('mensagem');
const filtro = document.getElementById('filtro-status');
const botaoMais = document.getElementById('mais-pedidos');
const botaoSair = document.getElementById('botao-sair');
const rotuloUsuario = document.getElementById('admin-usuario');

let pagina = 0;

function avisar(texto, ehErro = false) {
  mensagem.textContent = texto;
  mensagem.classList.toggle('is-error', ehErro);
}

function celula(texto) {
  const td = document.createElement('td');
  td.textContent = texto;
  return td;
}

function descreverPagamento(pedido) {
  const metodo = pedido.formaPagamento === 'pix' ? 'Pix' : `Cartão ${pedido.parcelas}x`;
  return `${metodo} (${pedido.pagamento?.status ?? 'sem tentativa'})`;
}

function criarControleStatus(pedido) {
  const td = document.createElement('td');
  const opcoes = TRANSICOES[pedido.status];

  if (opcoes.length === 0) {
    td.textContent = '-';
    return td;
  }

  const seletor = document.createElement('select');
  seletor.setAttribute('aria-label', `Alterar status do pedido ${pedido.id}`);
  seletor.append(new Option('Escolha...', ''), ...opcoes.map((status) => new Option(ROTULOS_STATUS[status], status)));

  seletor.addEventListener('change', async () => {
    if (!seletor.value) return;
    const novoStatus = seletor.value;
    if (novoStatus === 'cancelado' && !confirm(`Cancelar o pedido #${pedido.id}?`)) {
      seletor.value = '';
      return;
    }

    seletor.disabled = true;
    try {
      await api.patch(`/admin/pedidos/${pedido.id}`, { status: novoStatus });
      avisar(`Pedido #${pedido.id} agora está "${ROTULOS_STATUS[novoStatus]}".`);
      await recarregar();
    } catch (erro) {
      avisar(erro.message, true);
      seletor.disabled = false;
      seletor.value = '';
    }
  });

  td.append(seletor);
  return td;
}

function criarLinha(pedido) {
  const tr = document.createElement('tr');

  const detalhes = document.createElement('details');
  const resumo = document.createElement('summary');
  resumo.textContent = `#${pedido.id} · ${formatarData(pedido.criadoEm)}`;
  detalhes.append(resumo, criarDetalhePedido(pedido));
  const primeira = document.createElement('td');
  primeira.append(detalhes);

  tr.append(
    primeira,
    celula(`${pedido.cliente.nome} (${pedido.cliente.email})`),
    celula(String(pedido.itens.reduce((soma, item) => soma + item.quantidade, 0))),
    celula(moeda(pedido.totalCentavos)),
    celula(descreverPagamento(pedido)),
    celula(ROTULOS_STATUS[pedido.status]),
    criarControleStatus(pedido),
  );
  return tr;
}

async function carregarPagina() {
  pagina += 1;
  const consulta = new URLSearchParams({ page: pagina, limit: POR_PAGINA });
  if (filtro.value) consulta.set('status', filtro.value);

  const { itens, total } = await api.get(`/admin/pedidos?${consulta}`);
  corpoTabela.append(...itens.map(criarLinha));
  botaoMais.hidden = pagina * POR_PAGINA >= total;
  return total;
}

async function recarregar() {
  pagina = 0;
  corpoTabela.replaceChildren();
  const total = await carregarPagina();
  if (!mensagem.textContent || mensagem.classList.contains('is-error')) avisar(`${total} pedido(s).`);
}

async function iniciar() {
  const usuario = usuarioLogado();
  if (!usuario) return irParaLogin();
  rotuloUsuario.textContent = usuario.nome;

  if (usuario.perfil !== 'admin') {
    avisar('Sua conta não tem acesso ao painel administrativo.', true);
    return;
  }

  try {
    await recarregar();
  } catch (erro) {
    if (erro.status === 401) return irParaLogin();
    avisar(erro.message, true);
  }
}

filtro.addEventListener('change', () => {
  avisar('');
  recarregar().catch((erro) => avisar(erro.message, true));
});

botaoMais.addEventListener('click', () => {
  carregarPagina().catch((erro) => avisar(erro.message, true));
});

botaoSair.addEventListener('click', () => {
  botaoSair.disabled = true;
  sair('/pages/login.html');
});

iniciar();
