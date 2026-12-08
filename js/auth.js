import { api } from './api.js';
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

async function carregarModulosCarrinho() {
  try {
    return await Promise.all([import('/js/carrinho-service.js'), import('/js/carrinho-api.js')]);
  } catch {
    return null;
  }
}

export async function mesclarCarrinhoVisitante() {
  const modulos = await carregarModulosCarrinho();
  if (!modulos) return;

  const [carrinho, carrinhoApi] = modulos;
  const itensVisitante = carrinho.obterCarrinho();
  if (itensVisitante.length === 0) return;

  const itens = await carrinhoApi.prepararItensMesclagem(itensVisitante, (id) => api.get(`/produtos/${id}`));
  await carrinhoApi.mesclarCarrinhoServidor(lerSessao().tokenAcesso, itens);
  carrinho.limparCarrinho();
}

export async function concluirEntrada(sessao, lembrar = false) {
  salvarSessao(sessao, lembrar);
  await mesclarCarrinhoVisitante().catch(() => {});
  location.assign(destinoAposLogin());
}
