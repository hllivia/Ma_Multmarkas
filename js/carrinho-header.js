import { consultarCarrinhoServidor } from './carrinho-api.js';
import { contarItens } from './carrinho-service.js';
import { lerSessao } from './sessao.js';

function contarVisitante() {
  try {
    return contarItens();
  } catch {
    return 0;
  }
}

async function contarItensDoCarrinho() {
  if (!lerSessao()) return contarVisitante();

  try {
    return (await consultarCarrinhoServidor()).quantidadeTotal;
  } catch {
    return 0;
  }
}

function mostrarContador(total) {
  for (const link of document.querySelectorAll('a[aria-label="Carrinho"]')) {
    const texto = link.querySelector('span');
    if (texto) texto.textContent = `Carrinho (${total})`;
  }
}

async function atualizarContador(evento) {
  const informado = evento?.detail?.quantidadeTotal;
  mostrarContador(Number.isInteger(informado) ? informado : await contarItensDoCarrinho());
}

window.addEventListener('carrinhoAtualizado', atualizarContador);
window.addEventListener('sessao:alterada', () => atualizarContador());
window.addEventListener('storage', () => atualizarContador());

atualizarContador();
