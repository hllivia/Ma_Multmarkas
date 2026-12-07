import { db, normalizar } from '../../config/banco.js';

const COLUNAS = `
  p.id, p.nome, p.slug, p.tipo, p.imagem,
  p.preco_centavos AS precoCentavos,
  p.preco_promo_centavos AS precoPromoCentavos,
  p.destaque,
  p.ativo,
  p.mais_vendido AS maisVendido,
  c.id AS categoriaId,
  c.nome AS categoriaNome,
  c.slug AS categoriaSlug
`;

function paraProduto(linha) {
  return {
    id: linha.id,
    nome: linha.nome,
    slug: linha.slug,
    tipo: linha.tipo,
    imagem: linha.imagem,
    precoCentavos: linha.precoCentavos,
    precoPromoCentavos: linha.precoPromoCentavos,
    destaque: linha.destaque === 1,
    maisVendido: linha.maisVendido === 1,
    ativo: linha.ativo === 1,
    categoria: {
      id: linha.categoriaId,
      nome: linha.categoriaNome,
      slug: linha.categoriaSlug,
    },
  };
}

export function listarProdutos({
  q,
  categoria,
  oferta = false,
  destaque = false,
  maisVendidos = false,
  page = 1,
  limit = 20,
} = {}) {
  const condicoes = ['p.ativo = 1'];
  const parametros = [];

  const termos = normalizar(q ?? '').split(/\s+/).filter(Boolean);
  for (const termo of termos) {
    condicoes.push('instr(p.busca, ?) > 0');
    parametros.push(termo);
  }

  if (categoria) {
    condicoes.push('c.slug = ?');
    parametros.push(categoria);
  }
  if (oferta) condicoes.push('p.preco_promo_centavos IS NOT NULL');
  if (destaque) condicoes.push('p.destaque = 1');
  if (maisVendidos) condicoes.push('p.mais_vendido = 1');

  const where = condicoes.join(' AND ');
  const deslocamento = (page - 1) * limit;

  const { total } = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM produtos p
      JOIN categorias c ON c.id = p.categoria_id
      WHERE ${where}
    `)
    .get(...parametros);

  const linhas = db
    .prepare(`
      SELECT ${COLUNAS}
      FROM produtos p
      JOIN categorias c ON c.id = p.categoria_id
      WHERE ${where}
      ORDER BY p.id
      LIMIT ? OFFSET ?
    `)
    .all(...parametros, limit, deslocamento);

  return { itens: linhas.map(paraProduto), total };
}

export function listarCategorias() {
  return db.prepare('SELECT id, nome, slug FROM categorias ORDER BY id').all();
}

export function buscarProdutoPorId(id, { incluirInativos = false } = {}) {
  const linha = db
    .prepare(`
      SELECT ${COLUNAS}, p.descricao
      FROM produtos p
      JOIN categorias c ON c.id = p.categoria_id
      WHERE p.id = ? AND p.ativo = 1
    `)
    .get(id);

  if (!linha) return null;

  const imagens = db
    .prepare('SELECT url, ordem FROM produto_imagens WHERE produto_id = ? ORDER BY ordem')
    .all(id);

  const variacoes = db
    .prepare('SELECT id, tamanho, cor, estoque, sku FROM variacoes WHERE produto_id = ? ORDER BY id')
    .all(id);

  return {
    ...paraProduto(linha),
    descricao: linha.descricao,
    imagens,
    variacoes,
  };
}