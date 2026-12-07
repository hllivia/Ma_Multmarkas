import { Router } from 'express';
import { protegerAdmin } from '../../middlewares/admin.js';
import { atualizarProduto, criarProduto, desativarProduto } from './admin.repositorio.js';
import { inteiroPositivo } from './rotas.js';

export const rotasAdminCatalogo = Router();

rotasAdminCatalogo.use('/admin', protegerAdmin);

rotasAdminCatalogo.post('/admin/produtos', (req, res) => {
  res.status(201).json(criarProduto(req.body));
});

rotasAdminCatalogo.put('/admin/produtos/:id', (req, res) => {
  const id = inteiroPositivo(req.params.id, 'id');
  res.json(atualizarProduto(id, req.body));
});

rotasAdminCatalogo.delete('/admin/produtos/:id', (req, res) => {
  desativarProduto(inteiroPositivo(req.params.id, 'id'));
  res.status(204).end();
});