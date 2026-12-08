import { Router } from 'express';
import { autenticar } from '../../middlewares/auth.js';
import {
  calcularFreteDoUsuario,
  criarPedido,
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

rotasPedidos.post('/pedidos', (req, res) => {
  res.status(201).json(criarPedido(req.usuario.id, validarNovoPedido(req.body)));
});

rotasPedidos.post('/pedidos/:id/pagar', (req, res) => {
  res.json(pagarComCartao(req.usuario.id, idDoPedido(req.params.id), validarCartao(req.body)));
});

rotasPedidos.post('/pedidos/:id/simular-pix', (req, res) => {
  res.json(simularPix(req.usuario.id, idDoPedido(req.params.id)));
});
