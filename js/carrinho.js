import { api } from './api.js';
import {
  alterarItemServidor,
  consultarCarrinhoServidor,
  removerItemServidor,
} from './carrinho-api.js';
import { alterarQuantidade, obterCarrinho, removerItem } from './carrinho-service.js';
import { moeda } from './components/productCard.js';
import { lerSessao } from './sessao.js';

const LIMITE_POR_ITEM = 10;

const lista = document.getElementById('lista-carrinho');
const vazio = document.getElementById('carrinho-vazio');
const cheio = document.getElementById('carrinho-cheio');
const subtotal = document.getElementById('subtotal');
const quantidadeTotal = document.getElementById('quantidade-total');
const aviso = document.getElementById('aviso-carrinho');
const finalizar = document.getElementById('finalizar-compra');

const logado = () => lerSessao() !== null;

function criar(tag, texto = '', classe = '') {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function criarBotao(texto, acao, rotulo) {
  const botao = criar('button', texto);
  botao.type = 'button';
  if (rotulo) botao.setAttribute('aria-label', rotulo);
  botao.addEventListener('click', async () => {
    try {
      await acao();
    } catch (erro) {
      aviso.textContent = erro.message;
    }
  });
  return botao;
}

async function carregarDoServidor() {
  const carrinho = await consultarCarrinhoServidor();
  return {
    itens: carrinho.itens.map((item) => ({
      ...item,
      alterar: async (quantidade) => alterarItemServidor(item.id, quantidade),
      remover: async () => removerItemServidor(item.id),
    })),
  };
}

async function carregarDoVisitante() {
  const itensSalvos = obterCarrinho();
  const detalhes = new Map();

  await Promise.all(
    [...new Set(itensSalvos.map((item) => item.produtoId))].map(async (id) => {
      detalhes.set(id, await api.get(`/produtos/${id}`).catch(() => null));
    }),
  );

  const itens = itensSalvos.map((item) => {
    const produto = detalhes.get(item.produtoId);
    const variacao = produto?.variacoes.find((v) => v.tamanho === item.tamanho);
    const base = {
      produtoId: item.produtoId,
      tamanho: item.tamanho,
      quantidade: item.quantidade,
      alterar: async (quantidade) => alterarQuantidade(item.produtoId, item.tamanho, quantidade),
      remover: async () => removerItem(item.produtoId, item.tamanho),
    };

    if (!produto || !variacao) {
      return { ...base, nome: 'Produto indisponível', imagem: null, estoque: 0, precoUnitarioCentavos: 0, disponivel: false };
    }

    const precoUnitarioCentavos = produto.precoPromoCentavos ?? produto.precoCentavos;
    return {
      ...base,
      nome: produto.nome,
      imagem: produto.imagem,
      estoque: variacao.estoque,
      precoUnitarioCentavos,
      subtotalCentavos: precoUnitarioCentavos * item.quantidade,
      disponivel: item.quantidade <= variacao.estoque,
    };
  });

  return { itens };
}

function criarLinha(item) {
  const li = criar('li', '', 'cart-item');

  if (!item.disponivel) li.classList.add('is-unavailable');

  if (item.imagem) {
    const imagem = criar('img');
    imagem.src = item.imagem;
    imagem.alt = item.nome;
    li.append(imagem);
  }

  const info = criar('div', '', 'cart-item-info');
  info.append(criar('h3', item.nome));
  if (item.tamanho) info.append(criar('p', `Tamanho: ${item.tamanho}`));
  info.append(criar('p', `${moeda(item.precoUnitarioCentavos)} / unidade`));
  if (!item.disponivel) {
    info.append(criar('p', item.estoque > 0 ? `Estoque disponível: ${item.estoque}` : 'Indisponível no momento.'));
  }
  li.append(info);

  const controles = criar('div', '', 'cart-quantity');
  const diminuir = criarBotao('-', async () => {
    await item.alterar(item.quantidade - 1);
    await desenhar();
  }, 'Diminuir quantidade');
  diminuir.disabled = item.quantidade <= 1;

  const aumentar = criarBotao('+', async () => {
    await item.alterar(item.quantidade + 1);
    await desenhar();
  }, 'Aumentar quantidade');
  aumentar.disabled = item.quantidade >= LIMITE_POR_ITEM || item.quantidade >= item.estoque;

  controles.append(diminuir, criar('span', String(item.quantidade)), aumentar);
  li.append(controles);

  li.append(criar('strong', moeda(item.precoUnitarioCentavos * item.quantidade), 'cart-item-total'));

  const remover = criarBotao('Remover', async () => {
    await item.remover();
    await desenhar();
  });
  remover.className = 'remover-item';
  li.append(remover);

  return li;
}

function ajustarFinalizacao(itens) {
  const bloqueado = itens.some((item) => !item.disponivel);
  finalizar.toggleAttribute('aria-disabled', bloqueado);
  finalizar.classList.toggle('is-disabled', bloqueado);

  finalizar.href = logado()
    ? '/pages/checkout.html'
    : `/pages/login.html?voltar=${encodeURIComponent('/pages/checkout.html')}`;
  finalizar.onclick = (evento) => {
    if (bloqueado) evento.preventDefault();
  };
}

async function desenhar() {
  const { itens } = await (logado() ? carregarDoServidor() : carregarDoVisitante());
  const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
  const valor = itens.reduce(
    (soma, item) => soma + (item.disponivel ? item.precoUnitarioCentavos * item.quantidade : 0),
    0,
  );

  aviso.textContent = '';
  lista.replaceChildren(...itens.map(criarLinha));
  vazio.hidden = itens.length > 0;
  cheio.hidden = itens.length === 0;
  subtotal.textContent = moeda(valor);
  quantidadeTotal.textContent = String(total);

  if (itens.some((item) => !item.disponivel)) {
    aviso.textContent = 'Há itens indisponíveis ou acima do estoque. Ajuste ou remova para finalizar a compra.';
  }

  ajustarFinalizacao(itens);
  window.dispatchEvent(new CustomEvent('carrinhoAtualizado', { detail: { quantidadeTotal: total } }));
}

async function iniciar() {
  aviso.textContent = 'Carregando carrinho...';
  try {
    await desenhar();
  } catch (erro) {
    aviso.textContent = erro.message || 'Não foi possível carregar o carrinho.';
  }
}

iniciar();
