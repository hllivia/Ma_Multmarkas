const q = (new URLSearchParams(location.search).get('q') || '').trim();
const lista = document.getElementById('resultados');
const titulo = document.getElementById('titulo-busca');
const aviso = document.getElementById('aviso-busca');

const moeda = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function criarCard(p) {
  const emOferta = p.preco_promocional !== null;
  const preco = emOferta
    ? `<del>${moeda(p.preco)}</del> <strong>${moeda(p.preco_promocional)}</strong>`
    : `<strong>${moeda(p.preco)}</strong>`;

  return `
    <li class="product-card">
      <a href="${p.pagina}">
        ${emOferta ? '<span class="badge badge-sale">Oferta</span>' : ''}
        <figure><img src="${p.imagem}" alt="${p.nome}" loading="lazy"></figure>
        <div class="product-card-info">
          <h3>${p.nome}</h3>
          <p class="product-card-type">${p.tipo}</p>
          <p class="price">${preco}</p>
        </div>
      </a>
    </li>`;
}

async function buscar() {
  // mantém o texto digitado dentro da caixa de busca do cabeçalho
  document.querySelectorAll('.search input').forEach((i) => (i.value = q));

  if (!q) {
    aviso.textContent = 'Digite o nome de um produto na busca.';
    return;
  }

  titulo.textContent = `Resultados para "${q}"`; // textContent, não innerHTML (evita XSS)

  try {
    const resp = await fetch('/api/busca?q=' + encodeURIComponent(q));
    if (!resp.ok) throw new Error('Falha na busca');
    const produtos = await resp.json();

    aviso.textContent = produtos.length
      ? `${produtos.length} produto(s) encontrado(s).`
      : 'Nenhum produto encontrado. Tente outra palavra.';
    lista.innerHTML = produtos.map(criarCard).join('');
  } catch {
    aviso.textContent = 'Erro ao buscar. Tente novamente.';
  }
}

buscar();