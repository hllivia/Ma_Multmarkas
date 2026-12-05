import { db, normalizar } from '../../config/banco.js';
import { categorias, produtos } from './dados.js';
import { criarTabelas, removerTabelas } from './schema.js';

const gerarSlug = (texto) =>
  normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function inserirDados() {
  const inserirCategoria = db.prepare(
    'INSERT INTO categorias (id, nome, slug) VALUES (?, ?, ?)',
  );
  const inserirProduto = db.prepare(`
    INSERT INTO produtos
      (id, nome, slug, tipo, categoria_id, preco_centavos, preco_promo_centavos,
       imagem, destaque, mais_vendido, busca)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const idDaCategoria = new Map(categorias.map((c) => [c.slug, c.id]));

  db.exec('BEGIN');
  try {
    for (const c of categorias) inserirCategoria.run(c.id, c.nome, c.slug);

    for (const p of produtos) {
      inserirProduto.run(
        p.id,
        p.nome,
        gerarSlug(p.nome),
        p.tipo,
        idDaCategoria.get(p.categoria),
        p.preco,
        p.promo ?? null,
        `/img/${p.imagem}`,
        p.destaque ? 1 : 0,
        p.maisVendido ? 1 : 0,
        normalizar(`${p.nome} ${p.tipo} ${p.categoria}`),
      );
    }
    db.exec('COMMIT');
  } catch (erro) {
    db.exec('ROLLBACK');
    throw erro;
  }
}

export function reiniciarCatalogo() {
  removerTabelas();
  criarTabelas();
  inserirDados();
  return produtos.length;
}

export function inicializarCatalogo() {
  criarTabelas();
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM produtos').get();
  if (total === 0) inserirDados();
}