import { api } from './api.js';
import { mesclarCarrinhoServidor, prepararItensMesclagem } from './carrinho-api.js';
import { limparCarrinho, obterCarrinho } from './carrinho-service.js';
import { destinoAposLogin } from './formulario.js';
import { lerSessao, limparSessao, salvarSessao } from './sessao.js';

export function irParaLogin() {
  location.replace(`/pages/login.html?voltar=${encodeURIComponent(location.pathname)}`);
}

export async function sair(destino = '/') {
  const refreshToken = lerSessao()?.refreshToken;
  if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => {});
  limparSessao();
  location.assign(destino);
}

export async function mesclarCarrinhoVisitante() {
  const itensVisitante = obterCarrinho();
  if (itensVisitante.length === 0) return;

  const itens = await prepararItensMesclagem(itensVisitante, (id) => api.get(`/produtos/${id}`));
  await mesclarCarrinhoServidor(itens);
  limparCarrinho();
}

export async function concluirEntrada(sessao, lembrar = false) {
  salvarSessao(sessao, lembrar);
  await mesclarCarrinhoVisitante().catch(() => {});
  location.assign(destinoAposLogin());
}
