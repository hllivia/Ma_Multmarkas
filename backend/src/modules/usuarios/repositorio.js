import bcrypt from 'bcryptjs';
import { db } from '../../config/banco.js';

const CUSTO_BCRYPT = 10;

export const normalizarEmail = (email) => String(email).trim().toLowerCase();

export function usuarioPublico(linha) {
  if (!linha) return null;
  return {
    id: linha.id,
    nome: linha.nome,
    email: linha.email,
    telefone: linha.telefone,
    cpf: linha.cpf,
    perfil: linha.perfil,
    criadoEm: linha.criado_em,
  };
}

export function buscarUsuarioPorId(id) {
  return db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
}

export function buscarUsuarioPorEmail(email) {
  return db.prepare('SELECT * FROM usuarios WHERE email = ?').get(normalizarEmail(email));
}

export function buscarUsuarioPorCpf(cpf) {
  return db.prepare('SELECT * FROM usuarios WHERE cpf = ?').get(cpf);
}

export async function gerarHashSenha(senha) {
  return bcrypt.hash(senha, CUSTO_BCRYPT);
}

export async function conferirSenha(senha, hash) {
  return bcrypt.compare(senha, hash);
}

export async function criarUsuario({ nome, email, senha, telefone = null, cpf = null, perfil = 'cliente' }) {
  const senhaHash = await gerarHashSenha(senha);
  const { lastInsertRowid } = db
    .prepare(`
      INSERT INTO usuarios (nome, email, senha_hash, telefone, cpf, perfil)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(nome.trim(), normalizarEmail(email), senhaHash, telefone, cpf, perfil);

  return usuarioPublico(buscarUsuarioPorId(Number(lastInsertRowid)));
}

export function atualizarDadosPessoais(id, { nome, telefone }) {
  db.prepare('UPDATE usuarios SET nome = ?, telefone = ? WHERE id = ?').run(nome, telefone, id);
  return usuarioPublico(buscarUsuarioPorId(id));
}

export async function atualizarSenha(id, novaSenha) {
  const senhaHash = await gerarHashSenha(novaSenha);
  db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(senhaHash, id);
}
