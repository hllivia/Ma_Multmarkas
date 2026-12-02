const path = require('path');
const Database = require('better-sqlite3');

const db = new Database(path.join(__dirname, 'loja.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS produtos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    tipo TEXT NOT NULL,
    categoria TEXT NOT NULL,
    preco REAL NOT NULL,
    preco_promocional REAL,
    imagem TEXT NOT NULL,
    pagina TEXT NOT NULL,
    busca TEXT NOT NULL
  )
`);

// minúsculas e sem acento: "Macacão" vira "macacao"
function normalizar(texto) {
  return String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

module.exports = { db, normalizar };