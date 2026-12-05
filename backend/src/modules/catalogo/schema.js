import { db } from '../../config/banco.js';

export function criarTabelas() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categorias (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS produtos (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      descricao TEXT NOT NULL DEFAULT '',
      tipo TEXT NOT NULL,
      categoria_id INTEGER NOT NULL REFERENCES categorias(id),
      preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
      preco_promo_centavos INTEGER,
      imagem TEXT NOT NULL,
      destaque INTEGER NOT NULL DEFAULT 0,
      mais_vendido INTEGER NOT NULL DEFAULT 0,
      ativo INTEGER NOT NULL DEFAULT 1,
      busca TEXT NOT NULL,
      CHECK (preco_promo_centavos IS NULL OR preco_promo_centavos < preco_centavos)
    );
  `);
}

export function removerTabelas() {
  db.exec(`
    DROP TABLE IF EXISTS produtos;
    DROP TABLE IF EXISTS categorias;
  `);
}