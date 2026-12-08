import { api } from './api.js';

export const consultarCarrinhoServidor = () => api.get('/carrinho');

export const adicionarItemServidor = (variacaoId, quantidade) =>
  api.post('/carrinho/itens', { variacaoId, quantidade });

export const alterarItemServidor = (itemId, quantidade) =>
  api.patch(`/carrinho/itens/${itemId}`, { quantidade });

export const removerItemServidor = (itemId) => api.delete(`/carrinho/itens/${itemId}`);

export const mesclarCarrinhoServidor = (itens) => api.post('/carrinho/mesclar', { itens });

export async function prepararItensMesclagem(carrinhoVisitante, buscarDetalheProduto) {
  const itens = [];

  for (const item of carrinhoVisitante) {
    const produto = await buscarDetalheProduto(item.produtoId);

    if (!produto || !Array.isArray(produto.variacoes)) {
      throw new Error('Variações do produto não encontradas.');
    }

    const encontradas = produto.variacoes.filter((variacao) => (variacao.tamanho || '') === item.tamanho);

    if (encontradas.length !== 1) {
      throw new Error(
        `Não foi possível identificar a variação de ${produto.nome}. Selecione o produto novamente.`,
      );
    }

    const variacao = encontradas[0];

    if (!Number.isSafeInteger(variacao.id) || variacao.id <= 0) {
      throw new Error('Identificador de variação inválido.');
    }

    itens.push({ variacaoId: variacao.id, quantidade: item.quantidade });
  }

  return itens;
}
