import { api } from './api.js';
import { renderizarCards } from './components/productCard.js';

async function carregar() {
  const grid = document.getElementById('grid-ofertas');

  try {
    const { itens } = await api.get('/produtos?oferta=true&limit=50');
    renderizarCards(grid, itens);
  } catch (erro) {
    const aviso = document.createElement('li');
    aviso.textContent = erro.message;
    grid.replaceChildren(aviso);
  }
}

carregar();