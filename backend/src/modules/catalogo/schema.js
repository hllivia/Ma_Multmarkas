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

    CREATE TABLE IF NOT EXISTS produto_imagens (
      id INTEGER PRIMARY KEY,
      produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      ordem INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS variacoes (
      id INTEGER PRIMARY KEY,
      produto_id INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
      tamanho TEXT NOT NULL,
      cor TEXT,
      estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
      sku TEXT NOT NULL UNIQUE
    );
  `);
}

export function removerTabelas() {
  db.exec(`
    DROP TABLE IF EXISTS variacoes;
    DROP TABLE IF EXISTS produto_imagens;
    DROP TABLE IF EXISTS produtos;
    DROP TABLE IF EXISTS categorias;
  `);
}