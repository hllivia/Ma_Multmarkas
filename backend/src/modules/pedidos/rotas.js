import { Router } from 'express';
import { autenticar } from '../../middlewares/auth.js';
import { inteiroPositivo } from '../catalogo/rotas.js';
import {
  buscarPedidoDoUsuario,
  calcularFreteDoUsuario,
  criarPedido,
  listarPedidosDoUsuario,
  pagarComCartao,
  simularPix,
} from './repositorio.js';
import { idDoPedido, validarCartao, validarFrete, validarNovoPedido } from './validacao.js';

export const rotasPedidos = Router();

rotasPedidos.use(['/pedidos', '/frete'], autenticar);

rotasPedidos.post('/frete/calcular', (req, res) => {
  const { enderecoId } = validarFrete(req.body);
  res.json(calcularFreteDoUsuario(req.usuario.id, enderecoId));
});

rotasPedidos.get('/pedidos', (req, res) => {
  const page = inteiroPositivo(req.query.page, 'page', 1);
  const limit = Math.min(inteiroPositivo(req.query.limit, 'limit', 10), 50);
  res.json(listarPedidosDoUsuario(req.usuario.id, { page, limit }));
});

rotasPedidos.get('/pedidos/:id', (req, res) => {
  res.json(buscarPedidoDoUsuario(req.usuario.id, idDoPedido(req.params.id)));
});

rotasPedidos.post('/pedidos', (req, res) => {
  res.status(201).json(criarPedido(req.usuario.id, validarNovoPedido(req.body)));
});

rotasPedidos.post('/pedidos/:id/pagar', (req, res) => {
  res.json(pagarComCartao(req.usuario.id, idDoPedido(req.params.id), validarCartao(req.body)));
});

rotasPedidos.post('/pedidos/:id/simular-pix', (req, res) => {
  res.json(simularPix(req.usuario.id, idDoPedido(req.params.id)));
});
