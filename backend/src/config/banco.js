import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const db = new DatabaseSync(
  process.env.DB_ARQUIVO ?? join(import.meta.dirname, '..', '..', 'loja.db'),
);

db.exec('PRAGMA foreign_keys = ON');

export function normalizar(texto) {
  return String(texto).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

export function emTransacao(acao) {
  db.exec('BEGIN');
  try {
    const resultado = acao();
    db.exec('COMMIT');
    return resultado;
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}
