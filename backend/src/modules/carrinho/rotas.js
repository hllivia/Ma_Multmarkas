import { Router } from 'express';
import { autenticar } from '../../middlewares/auth.js';
import {
  adicionarItem,
  atualizarItem,
  consultarCarrinho,
  mesclarCarrinho,
  removerItem,
} from './repositorio.js';

export const rotasCarrinho = Router();

rotasCarrinho.use('/carrinho', autenticar);

rotasCarrinho.get('/carrinho', (req, res) => {
  res.json(consultarCarrinho(req.usuario.id));
});

rotasCarrinho.post('/carrinho/itens', (req, res) => {
  const { variacaoId, quantidade } = req.body ?? {};
  res.json(adicionarItem(req.usuario.id, variacaoId, quantidade));
});

rotasCarrinho.patch('/carrinho/itens/:id', (req, res) => {
  res.json(atualizarItem(req.usuario.id, Number(req.params.id), req.body?.quantidade));
});

rotasCarrinho.delete('/carrinho/itens/:id', (req, res) => {
  res.json(removerItem(req.usuario.id, Number(req.params.id)));
});

rotasCarrinho.post('/carrinho/mesclar', (req, res) => {
  res.json(mesclarCarrinho(req.usuario.id, req.body?.itens));
});
