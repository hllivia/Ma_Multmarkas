import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const db = new DatabaseSync(join(import.meta.dirname, '..', '..', 'loja.db'));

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

export function normalizar(texto) {
  return String(texto).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

const produtos = [
  [1, 'Camiseta feminina Slim', 'Blusas', 'feminino', 60.00, null, 'blusa_feminina.jpg'],
  [2, 'Camiseta básica masculina', 'Camisetas', 'masculino', 75.00, null, 'camisa_masculina.jpg'],
  [3, 'Bolsa feminina média com carteira', 'Bolsas', 'acessorios', 110.00, null, 'bolsa_feminina.jfif'],
  [4, 'Bermuda esportiva', 'Bermudas', 'esportes', 80.00, null, 'bermuda_masculina.jpg'],
  [5, 'Vestido verão', 'Vestidos', 'feminino', 85.00, null, 'vestido_verao.jpg'],
  [6, 'Boné preto básico', 'Bonés', 'acessorios', 19.99, null, 'bone_masculino.jpg'],
  [7, 'Macacão Jolie azul', 'Macacões', 'feminino', 120.90, 79.90, 'macacao.jpg'],
  [8, 'Bermuda alfaiataria sarja', 'Bermudas', 'masculino', 70.00, 50.00, 'bermuda_oferta.jpg'],
  [9, 'Bolsa de luxo', 'Bolsas', 'acessorios', 75.90, 54.99, 'bolsa_oferta.jfif'],
  [10, 'Tênis Nike Revolution feminino', 'Calçados', 'esportes', 300.00, 214.99, 'tenis_feminino.jpg'],
  [11, 'Relógio Cassio masculino', 'Relógios', 'acessorios', 644.00, 599.90, 'relogio_cassio.jpg'],
  [12, 'Jaqueta masculina', 'Jaquetas', 'masculino', 186.90, 155.90, 'jaqueta_masculina.jpg'],
  [13, 'Conjunto com colar e brincos', 'Joias', 'acessorios', 250.00, null, 'colar.jpg'],
  [14, 'Conjunto verão bege', 'Conjuntos', 'masculino', 126.00, null, 'conjunto_masculino.png'],
  [15, 'Sandália rasteira com brilho', 'Calçados', 'feminino', 70.90, null, 'rasteirinha_brilho.png'],
  [16, 'Óculos de sol aviador masculino', 'Óculos', 'acessorios', 20.90, null, 'oculos_sol.jpg'],
  [17, 'Calça jeans wide leg', 'Calças', 'feminino', 120.90, null, 'calca_feminina.jpg'],
  [18, 'Camisa polo manga longa', 'Camisas', 'masculino', 110.90, null, 'camisa_polo.jpg'],
];

export function cadastrarProdutos() {
  const inserir = db.prepare(`
    INSERT INTO produtos (id, nome, tipo, categoria, preco, preco_promocional, imagem, pagina, busca)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM produtos');
    for (const [id, nome, tipo, categoria, preco, promocional, imagem] of produtos) {
      inserir.run(
        id, nome, tipo, categoria, preco, promocional,
        `/img/${imagem}`,
        `/pages/${categoria}.html#produto-${id}`,
        normalizar(`${nome} ${tipo} ${categoria}`),
      );
    }
    db.exec('COMMIT');
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }

  return produtos.length;
}

const { total } = db.prepare('SELECT COUNT(*) AS total FROM produtos').get();
if (total === 0) cadastrarProdutos();
