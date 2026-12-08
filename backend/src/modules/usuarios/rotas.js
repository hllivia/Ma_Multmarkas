import { Router } from 'express';
import { autenticar } from '../../middlewares/auth.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { criarSessao, encerrarTodasSessoes } from '../auth/sessoes.js';
import { inteiroPositivo } from '../catalogo/rotas.js';
import {
  atualizarEndereco,
  buscarEnderecoDoUsuario,
  criarEndereco,
  listarEnderecos,
  removerEndereco,
} from './enderecos.js';
import {
  atualizarDadosPessoais,
  atualizarSenha,
  buscarUsuarioPorId,
  conferirSenha,
  usuarioPublico,
} from './repositorio.js';
import { validarDadosPessoais, validarEndereco, validarTrocaSenha } from './validacao.js';

export const rotasUsuarios = Router();

rotasUsuarios.use('/usuarios/me', autenticar);

const idDoEndereco = (req) => inteiroPositivo(req.params.id, 'id');

rotasUsuarios.get('/usuarios/me', (req, res) => {
  res.json(usuarioPublico(buscarUsuarioPorId(req.usuario.id)));
});

rotasUsuarios.put('/usuarios/me', (req, res) => {
  res.json(atualizarDadosPessoais(req.usuario.id, validarDadosPessoais(req.body)));
});

rotasUsuarios.put('/usuarios/me/senha', async (req, res) => {
  const { senhaAtual, novaSenha } = validarTrocaSenha(req.body);
  const usuario = buscarUsuarioPorId(req.usuario.id);

  if (!(await conferirSenha(senhaAtual, usuario.senha_hash))) {
    const erro = new ErroHttp(400, 'SENHA_INCORRETA', 'A senha atual está incorreta.');
    erro.campos = { senhaAtual: erro.message };
    throw erro;
  }

  await atualizarSenha(usuario.id, novaSenha);
  encerrarTodasSessoes(usuario.id);
  res.json(criarSessao(usuario, req.body.lembrar === true));
});

rotasUsuarios.get('/usuarios/me/enderecos', (req, res) => {
  const itens = listarEnderecos(req.usuario.id);
  res.json({ itens, total: itens.length });
});

rotasUsuarios.get('/usuarios/me/enderecos/:id', (req, res) => {
  res.json(buscarEnderecoDoUsuario(req.usuario.id, idDoEndereco(req)));
});

rotasUsuarios.post('/usuarios/me/enderecos', (req, res) => {
  res.status(201).json(criarEndereco(req.usuario.id, validarEndereco(req.body)));
});

rotasUsuarios.put('/usuarios/me/enderecos/:id', (req, res) => {
  res.json(atualizarEndereco(req.usuario.id, idDoEndereco(req), validarEndereco(req.body)));
});

rotasUsuarios.delete('/usuarios/me/enderecos/:id', (req, res) => {
  removerEndereco(req.usuario.id, idDoEndereco(req));
  res.status(204).end();
});
