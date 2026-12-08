import { api } from './api.js';
import { adicionarItemServidor } from './carrinho-api.js';
import { adicionarAoCarrinho } from './carrinho-service.js';
import { lerSessao } from './sessao.js';
import { escapar, moeda } from './components/productCard.js';

const LIMITE_POR_COMPRA = 10;

const area = document.getElementById('produto-detalhe');
const breadcrumb = document.getElementById('produto-breadcrumb');

function lerId() {
  return new URLSearchParams(window.location.search).get('id');
}

function mostrarErro(mensagem) {
  const aviso = document.createElement('p');
  aviso.textContent = mensagem;
  area.replaceChildren(aviso);
}

function htmlPreco(produto) {
  if (produto.precoPromoCentavos !== null) {
    return `<del>${moeda(produto.precoCentavos)}</del> <strong>${moeda(produto.precoPromoCentavos)}</strong>`;
  }
  return `<strong>${moeda(produto.precoCentavos)}</strong>`;
}

function htmlGaleria(produto) {
  const imagens = produto.imagens.length > 0 ? produto.imagens : [{ url: produto.imagem }];

  const miniaturas = imagens.length > 1
    ? `<div class="product-gallery-thumbs">
        ${imagens.map((imagem, i) => `
          <button type="button" data-url="${escapar(imagem.url)}" aria-label="Ver imagem ${i + 1}" aria-current="${i === 0}">
            <img src="${escapar(imagem.url)}" alt="">
          </button>`).join('')}
      </div>`
    : '';

  return `
    <div class="product-gallery">
      <div class="product-gallery-main">
        <img id="imagem-principal" src="${escapar(imagens[0].url)}" alt="${escapar(produto.nome)}">
      </div>
      ${miniaturas}
    </div>`;
}

function htmlTamanhos(variacoes) {
  const primeiraDisponivel = variacoes.find((v) => v.estoque > 0);

  return variacoes.map((v) => {
    const esgotada = v.estoque === 0;
    const marcada = v === primeiraDisponivel ? 'checked' : '';

    return `
      <label class="${esgotada ? 'is-soldout' : ''}">
        <input type="radio" name="variacao" value="${v.id}" ${marcada} ${esgotada ? 'disabled' : ''}>
        ${escapar(v.tamanho)}
      </label>`;
  }).join('');
}

function htmlFormulario(produto) {
  const disponivel = produto.variacoes.some((v) => v.estoque > 0);

  if (!disponivel) {
    return '<p class="stock-note is-low">Produto esgotado no momento.</p>';
  }

  return `
    <form class="product-form" id="form-produto">
      <fieldset>
        <legend>Tamanho</legend>
        <div class="sizes">${htmlTamanhos(produto.variacoes)}</div>
        <p class="stock-note" id="aviso-estoque"></p>
      </fieldset>
      <div class="field field-qty">
        <label class="field-label" for="quantidade">Quantidade</label>
        <input type="number" id="quantidade" name="quantidade" value="1" min="1" max="${LIMITE_POR_COMPRA}">
      </div>
      <button class="btn" type="submit">Adicionar ao carrinho</button>
      <p class="form-status" id="status-form" role="status"></p>
    </form>`;
}

function textoEstoque(estoque) {
  if (estoque === 1) return 'Última unidade';
  if (estoque <= 3) return `Últimas ${estoque} unidades`;
  return 'Em estoque';
}

function ativarGaleria() {
  const principal = document.getElementById('imagem-principal');
  const botoes = area.querySelectorAll('.product-gallery-thumbs button');

  botoes.forEach((botao) => {
    botao.addEventListener('click', () => {
      principal.src = botao.dataset.url;
      botoes.forEach((b) => b.setAttribute('aria-current', String(b === botao)));
    });
  });
}

function ativarFormulario(produto) {
  const form = document.getElementById('form-produto');
  if (!form) return;

  const quantidade = document.getElementById('quantidade');
  const aviso = document.getElementById('aviso-estoque');
  const status = document.getElementById('status-form');

  function variacaoEscolhida() {
    const id = Number(form.elements.variacao.value);
    return produto.variacoes.find((v) => v.id === id);
  }

  function atualizarEstoque() {
    const variacao = variacaoEscolhida();
    const maximo = Math.min(variacao.estoque, LIMITE_POR_COMPRA);

    quantidade.max = maximo;
    if (Number(quantidade.value) > maximo) quantidade.value = maximo;

    aviso.textContent = textoEstoque(variacao.estoque);
    aviso.classList.toggle('is-low', variacao.estoque <= 3);
  }

  form.addEventListener('change', atualizarEstoque);

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const variacao = variacaoEscolhida();
    const unidades = Number(quantidade.value);

    try {
      if (lerSessao()) {
        const carrinho = await adicionarItemServidor(variacao.id, unidades);
        window.dispatchEvent(new CustomEvent('carrinhoAtualizado', { detail: carrinho }));
      } else {
        adicionarAoCarrinho(produto.id, variacao.tamanho, unidades);
      }
    } catch (erro) {
      status.textContent = erro.message;
      return;
    }

    const link = document.createElement('a');
    link.href = '/pages/carrinho.html';
    link.textContent = 'Ver carrinho';

    status.replaceChildren(
      document.createTextNode(`${produto.nome} (${variacao.tamanho}) adicionado ao carrinho. `),
      link,
    );
  });

  atualizarEstoque();
}

function desenhar(produto) {
  document.title = `${produto.nome} | MA MultMarkas`;

  breadcrumb.innerHTML = `
    <li><a href="../index.html">Início</a></li>
    <li><a href="/pages/${escapar(produto.categoria.slug)}.html">${escapar(produto.categoria.nome)}</a></li>
    <li aria-current="page">${escapar(produto.nome)}</li>`;

  area.innerHTML = `
    ${htmlGaleria(produto)}
    <div class="product-info">
      <p class="product-card-type">${escapar(produto.tipo)}</p>
      <h1>${escapar(produto.nome)}</h1>
      <p class="price">${htmlPreco(produto)}</p>
      <p class="product-description">${escapar(produto.descricao)}</p>
      ${htmlFormulario(produto)}
    </div>`;

  ativarGaleria();
  ativarFormulario(produto);
}

async function carregar() {
  const id = lerId();

  if (!id) {
    mostrarErro('Nenhum produto foi informado.');
    return;
  }

  try {
    const produto = await api.get(`/produtos/${encodeURIComponent(id)}`);
    desenhar(produto);
  } catch (erro) {
    mostrarErro(erro.message);
  }
}

carregar();