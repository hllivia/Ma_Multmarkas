import { db } from '../../config/banco.js';

export function criarTabelasContato() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS mensagens_contato (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      email TEXT NOT NULL,
      mensagem TEXT NOT NULL,
      criado_em TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
