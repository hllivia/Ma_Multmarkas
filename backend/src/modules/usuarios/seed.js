import { env } from '../../config/env.js';
import { buscarUsuarioPorEmail, criarUsuario } from './repositorio.js';
import { criarTabelasUsuarios } from './schema.js';

export async function inicializarUsuarios() {
  criarTabelasUsuarios();

  if (!env.adminEmail || !env.adminSenha) {
    console.warn('Aviso: ADMIN_EMAIL/ADMIN_SENHA não definidos no .env; nenhum administrador foi criado.');
    return;
  }

  if (buscarUsuarioPorEmail(env.adminEmail)) return;

  await criarUsuario({
    nome: 'Administrador',
    email: env.adminEmail,
    senha: env.adminSenha,
    perfil: 'admin',
  });
  console.log(`Administrador criado: ${env.adminEmail}`);
}
