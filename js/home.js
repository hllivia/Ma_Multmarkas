import { api } from './api.js';
import { renderizarCards } from './components/productCard.js';

const secoes = [
  { gridId: 'grid-destaques', filtro: 'destaque=true' },
  { gridId: 'grid-ofertas', filtro: 'oferta=true' },
  { gridId: 'grid-vendidos', filtro: 'maisVendidos=true' },
];

async function carregarSecao({ gridId, filtro }) {
  const grid = document.getElementById(gridId);

  try {
    const { itens } = await api.get(`/produtos?${filtro}&limit=6`);
    renderizarCards(grid, itens);
  } catch (erro) {
    const aviso = document.createElement('li');
    aviso.textContent = erro.message;
    grid.replaceChildren(aviso);
  }
}

secoes.forEach(carregarSecao);