const moeda = (centavos) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function escapar(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function criarCard(produto) {
  const emOferta = produto.precoPromoCentavos !== null;
  const preco = emOferta
    ? `<del>${moeda(produto.precoCentavos)}</del> <strong>${moeda(produto.precoPromoCentavos)}</strong>`
    : `<strong>${moeda(produto.precoCentavos)}</strong>`;
  const link = `/pages/${produto.categoria.slug}.html#produto-${produto.id}`;

  return `
    <li class="product-card">
      <a href="${escapar(link)}">
        ${emOferta ? '<span class="badge badge-sale">Oferta</span>' : ''}
        <figure><img src="${escapar(produto.imagem)}" alt="${escapar(produto.nome)}" loading="lazy"></figure>
        <div class="product-card-info">
          <h3>${escapar(produto.nome)}</h3>
          <p class="product-card-type">${escapar(produto.tipo)}</p>
          <p class="price">${preco}</p>
        </div>
      </a>
    </li>`;
}

export function renderizarCards(lista, produtos) {
  lista.innerHTML = produtos.map(criarCard).join('');
}