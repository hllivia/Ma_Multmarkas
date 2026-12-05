import { api } from './api.js';
import { renderizarCards } from './components/productCard.js';

const pedidos = new Map();

function buscarCategoria(slug) {
  if (!pedidos.has(slug)) {
    pedidos.set(slug, api.get(`/produtos?categoria=${encodeURIComponent(slug)}&limit=50`));
  }
  return pedidos.get(slug);
}

async function preencher(grid) {
  const { categoria, tipos } = grid.dataset;

  try {
    const { itens } = await buscarCategoria(categoria);
    const doGrupo = tipos
      ? itens.filter((produto) => tipos.split(',').includes(produto.tipo))
      : itens;
    renderizarCards(grid, doGrupo);
  } catch (erro) {
    const aviso = document.createElement('li');
    aviso.textContent = erro.message;
    grid.replaceChildren(aviso);
  }
}

document.querySelectorAll('.product-grid[data-categoria]').forEach(preencher);