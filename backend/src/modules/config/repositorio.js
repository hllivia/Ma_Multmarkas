import { db } from '../../config/banco.js';
import { configPadrao } from './padroes.js';

export function inicializarConfig() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS configuracoes (
      chave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    )
  `);

  const inserir = db.prepare(
    'INSERT OR IGNORE INTO configuracoes (chave, valor) VALUES (?, ?)',
  );
  for (const [chave, valor] of Object.entries(configPadrao)) {
    inserir.run(chave, JSON.stringify(valor));
  }
}

export function obterConfig() {
  const linhas = db.prepare('SELECT chave, valor FROM configuracoes').all();
  const config = {};
  for (const { chave, valor } of linhas) {
    config[chave] = JSON.parse(valor);
  }
  return config;
}