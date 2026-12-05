import { api } from './api.js';
import { renderizarCards } from './components/productCard.js';

const q = (new URLSearchParams(location.search).get('q') || '').trim();
const lista = document.getElementById('resultados');
const titulo = document.getElementById('titulo-busca');
const aviso = document.getElementById('aviso-busca');

async function buscar() {
  // mantém o texto digitado dentro da caixa de busca do cabeçalho
  document.querySelectorAll('.search input').forEach((i) => (i.value = q));

  if (!q) {
    aviso.textContent = 'Digite o nome de um produto na busca.';
    return;
  }

  titulo.textContent = `Resultados para "${q}"`; // textContent, não innerHTML (evita XSS)

  try {
    const { itens: produtos, total } = await api.get('/produtos?q=' + encodeURIComponent(q));

    aviso.textContent = produtos.length
      ? `${produtos.length} produto(s) encontrado(s).`
      : 'Nenhum produto encontrado. Tente outra palavra.';
      renderizarCards(lista, produtos);
  } catch (erro) {
  aviso.textContent = erro.message;
  }
}

buscar();