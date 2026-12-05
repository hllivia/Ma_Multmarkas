import { db, normalizar } from '../../config/banco.js';

const COLUNAS = `
  p.id, p.nome, p.slug, p.tipo, p.imagem,
  p.preco_centavos AS precoCentavos,
  p.preco_promo_centavos AS precoPromoCentavos,
  p.destaque,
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
    categoria: {
      id: linha.categoriaId,
      nome: linha.categoriaNome,
      slug: linha.categoriaSlug,
    },
  };
}

export function listarProdutos({ q } = {}) {
  const condicoes = ['p.ativo = 1'];
  const parametros = [];

  const termos = normalizar(q ?? '').split(/\s+/).filter(Boolean);
  for (const termo of termos) {
    condicoes.push('instr(p.busca, ?) > 0');
    parametros.push(termo);
  }

  const linhas = db
    .prepare(`
      SELECT ${COLUNAS}
      FROM produtos p
      JOIN categorias c ON c.id = p.categoria_id
      WHERE ${condicoes.join(' AND ')}
      ORDER BY p.nome
    `)
    .all(...parametros);

  return linhas.map(paraProduto);
}