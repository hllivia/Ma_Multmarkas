import { Router } from 'express';
import { autenticar, exigirAdmin } from '../../middlewares/auth.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { inteiroPositivo } from '../catalogo/rotas.js';
import { alterarStatusPedido, buscarPedidoAdmin, listarPedidosAdmin } from './repositorio.js';
import { STATUS_PEDIDO } from './schema.js';
import { idDoPedido } from './validacao.js';

export const rotasAdminPedidos = Router();

rotasAdminPedidos.use('/admin/pedidos', autenticar, exigirAdmin);

rotasAdminPedidos.get('/admin/pedidos', (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !STATUS_PEDIDO.includes(status)) {
    throw new ErroHttp(400, 'PARAMETRO_INVALIDO', `O parâmetro "status" deve ser: ${STATUS_PEDIDO.join(', ')}.`);
  }

  const page = inteiroPositivo(req.query.page, 'page', 1);
  const limit = Math.min(inteiroPositivo(req.query.limit, 'limit', 20), 100);
  res.json(listarPedidosAdmin({ status, page, limit }));
});

rotasAdminPedidos.get('/admin/pedidos/:id', (req, res) => {
  res.json(buscarPedidoAdmin(idDoPedido(req.params.id)));
});

rotasAdminPedidos.patch('/admin/pedidos/:id', (req, res) => {
  const status = req.body?.status;
  if (!STATUS_PEDIDO.includes(status)) {
    throw new ErroHttp(400, 'DADOS_INVALIDOS', `O status deve ser: ${STATUS_PEDIDO.join(', ')}.`);
  }
  res.json(alterarStatusPedido(idDoPedido(req.params.id), status));
});
