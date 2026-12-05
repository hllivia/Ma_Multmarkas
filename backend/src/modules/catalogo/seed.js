import { db, normalizar } from '../../config/banco.js';
import { categorias, descricoes, produtos } from './dados.js';
import { criarTabelas, removerTabelas } from './schema.js';

const ESTOQUE_INICIAL = 10;

const gerarSlug = (texto) =>
  normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function tamanhosDoProduto(produto) {
  if (produto.categoria === 'acessorios') return ['Único'];
  if (produto.tipo === 'Calçados') return ['35', '36', '37', '38', '39'];
  return ['P', 'M', 'G', 'GG'];
}

function inserirDados() {
  const inserirCategoria = db.prepare(
    'INSERT INTO categorias (id, nome, slug) VALUES (?, ?, ?)',
  );
  const inserirProduto = db.prepare(`
    INSERT INTO produtos
      (id, nome, slug, descricao, tipo, categoria_id, preco_centavos,
       preco_promo_centavos, imagem, destaque, mais_vendido, busca)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const inserirImagem = db.prepare(
    'INSERT INTO produto_imagens (produto_id, url, ordem) VALUES (?, ?, ?)',
  );
  const inserirVariacao = db.prepare(
    'INSERT INTO variacoes (produto_id, tamanho, estoque, sku) VALUES (?, ?, ?, ?)',
  );

  const idDaCategoria = new Map(categorias.map((c) => [c.slug, c.id]));

  db.exec('BEGIN');
  try {
    for (const c of categorias) inserirCategoria.run(c.id, c.nome, c.slug);

    for (const p of produtos) {
      const imagem = `/img/${p.imagem}`;

      inserirProduto.run(
        p.id,
        p.nome,
        gerarSlug(p.nome),
        descricoes[p.id] ?? '',
        p.tipo,
        idDaCategoria.get(p.categoria),
        p.preco,
        p.promo ?? null,
        imagem,
        p.destaque ? 1 : 0,
        p.maisVendido ? 1 : 0,
        normalizar(`${p.nome} ${p.tipo} ${p.categoria}`),
      );

      inserirImagem.run(p.id, imagem, 1);

      for (const tamanho of tamanhosDoProduto(p)) {
        const sku = `P${String(p.id).padStart(3, '0')}-${normalizar(tamanho).toUpperCase()}`;
        inserirVariacao.run(p.id, tamanho, ESTOQUE_INICIAL, sku);
      }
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