import { db } from '../../config/banco.js';

export function criarTabelasCarrinho() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS carrinhos (
      id INTEGER PRIMARY KEY,
      usuario_id INTEGER NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS itens_carrinho (
      id INTEGER PRIMARY KEY,
      carrinho_id INTEGER NOT NULL REFERENCES carrinhos(id) ON DELETE CASCADE,
      variacao_id INTEGER NOT NULL REFERENCES variacoes(id) ON DELETE CASCADE,
      quantidade INTEGER NOT NULL CHECK (typeof(quantidade) = 'integer' AND quantidade > 0),
      UNIQUE (carrinho_id, variacao_id)
    );
  `);
}
