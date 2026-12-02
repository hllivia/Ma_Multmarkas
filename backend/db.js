const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(path.join(__dirname, 'loja.db'));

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

const normalizar = (texto) =>
  String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

module.exports = { db, normalizar };
