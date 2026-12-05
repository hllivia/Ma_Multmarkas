import { Router } from 'express';
import { listarProdutos } from './repositorio.js';

export const rotasCatalogo = Router();

rotasCatalogo.get('/produtos', (req, res) => {
  const itens = listarProdutos({ q: req.query.q });
  res.json({ itens, total: itens.length });
});