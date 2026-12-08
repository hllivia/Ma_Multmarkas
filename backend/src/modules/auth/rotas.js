import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { autenticar } from '../../middlewares/auth.js';
import { ErroHttp } from '../../middlewares/erros.js';
import {
  buscarUsuarioPorCpf,
  buscarUsuarioPorEmail,
  buscarUsuarioPorId,
  conferirSenha,
  criarUsuario,
  gerarHashSenha,
  usuarioPublico,
} from '../usuarios/repositorio.js';
import { criarSessao, encerrarSessao, renovarSessao } from './sessoes.js';
import { validarCadastro, validarLogin, validarRefreshToken } from './validacao.js';

export const rotasAuth = Router();

const HASH_FALSO = await gerarHashSenha(randomUUID());

rotasAuth.post('/auth/cadastro', async (req, res) => {
  const dados = validarCadastro(req.body);

  if (buscarUsuarioPorEmail(dados.email)) {
    throw new ErroHttp(409, 'EMAIL_EM_USO', 'Já existe uma conta com este e-mail.');
  }
  if (buscarUsuarioPorCpf(dados.cpf)) {
    throw new ErroHttp(409, 'CPF_EM_USO', 'Já existe uma conta com este CPF.');
  }

  let usuario;
  try {
    usuario = await criarUsuario(dados);
  } catch (erro) {
    if (/UNIQUE constraint failed: usuarios\.email/.test(erro.message)) {
      throw new ErroHttp(409, 'EMAIL_EM_USO', 'Já existe uma conta com este e-mail.');
    }
    if (/UNIQUE constraint failed: usuarios\.cpf/.test(erro.message)) {
      throw new ErroHttp(409, 'CPF_EM_USO', 'Já existe uma conta com este CPF.');
    }
    throw erro;
  }
  res.status(201).json({ usuario, ...criarSessao(usuario) });
});

rotasAuth.post('/auth/login', async (req, res) => {
  const { email, senha, lembrar } = validarLogin(req.body);

  const usuario = buscarUsuarioPorEmail(email);
  const senhaConfere = await conferirSenha(senha, usuario?.senha_hash ?? HASH_FALSO);

  if (!usuario || !senhaConfere) {
    throw new ErroHttp(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.');
  }

  res.json({ usuario: usuarioPublico(usuario), ...criarSessao(usuario, lembrar) });
});

rotasAuth.post('/auth/refresh', (req, res) => {
  res.json(renovarSessao(validarRefreshToken(req.body)));
});

rotasAuth.post('/auth/logout', (req, res) => {
  encerrarSessao(validarRefreshToken(req.body));
  res.status(204).end();
});

rotasAuth.get('/auth/me', autenticar, (req, res) => {
  res.json(usuarioPublico(buscarUsuarioPorId(req.usuario.id)));
});
