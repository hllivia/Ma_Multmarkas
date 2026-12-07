import { Router } from 'express';
import { ErroHttp } from '../../middlewares/erros.js';
import { buscarProdutoPorId, listarCategorias, listarProdutos } from './repositorio.js';

export const rotasCatalogo = Router();

const texto = (valor) => (typeof valor === 'string' ? valor : undefined);

export function inteiroPositivo(valor, nome, padrao) {
  if (valor === undefined) return padrao;
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 1) {
    throw new ErroHttp(400, 'PARAMETRO_INVALIDO', `O parâmetro "${nome}" deve ser um número inteiro positivo.`);
  }
  return numero;
}

rotasCatalogo.get('/produtos', (req, res) => {
  const { oferta, destaque, maisVendidos } = req.query;
  const page = inteiroPositivo(req.query.page, 'page', 1);
  const limit = Math.min(inteiroPositivo(req.query.limit, 'limit', 20), 50);

  const { itens, total } = listarProdutos({
    q: texto(req.query.q),
    categoria: texto(req.query.categoria),
    oferta: oferta === 'true',
    destaque: destaque === 'true',
    maisVendidos: maisVendidos === 'true',
    page,
    limit,
  });

  res.json({ itens, total, page });
});

rotasCatalogo.get('/produtos/:id', (req, res) => {
  const id = inteiroPositivo(req.params.id, 'id');
  const produto = buscarProdutoPorId(id);

  if (!produto) {
    throw new ErroHttp(404, 'PRODUTO_NAO_ENCONTRADO', `Produto ${id} não encontrado.`);
  }

  res.json(produto);
});

rotasCatalogo.get('/categorias', (req, res) => {
  const itens = listarCategorias();
  res.json({ itens, total: itens.length });
});