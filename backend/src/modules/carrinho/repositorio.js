import { db, emTransacao } from '../../config/banco.js';
import { ErroHttp } from '../../middlewares/erros.js';

export const LIMITE_POR_ITEM = 10;
export const LIMITE_MESCLAGEM = 100;

const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;

function obterOuCriarCarrinho(usuarioId) {
  db.prepare('INSERT INTO carrinhos (usuario_id) VALUES (?) ON CONFLICT(usuario_id) DO NOTHING').run(usuarioId);
  return db.prepare('SELECT id FROM carrinhos WHERE usuario_id = ?').get(usuarioId).id;
}

function buscarVariacao(variacaoId) {
  const variacao = db
    .prepare(`
      SELECT v.id, v.estoque
      FROM variacoes v
      JOIN produtos p ON p.id = v.produto_id
      WHERE v.id = ? AND p.ativo = 1
    `)
    .get(variacaoId);

  if (!variacao) {
    throw new ErroHttp(404, 'VARIACAO_INDISPONIVEL', 'Produto ou variação indisponível.');
  }
  return variacao;
}

function validarQuantidadeFinal(variacao, quantidade) {
  if (quantidade > LIMITE_POR_ITEM) {
    throw new ErroHttp(409, 'LIMITE_POR_ITEM', `Limite de ${LIMITE_POR_ITEM} unidades por item.`);
  }
  if (quantidade > variacao.estoque) {
    throw new ErroHttp(409, 'ESTOQUE_INSUFICIENTE', 'Quantidade superior ao estoque disponível.');
  }
}

export function consultarCarrinho(usuarioId) {
  const linhas = db
    .prepare(`
      SELECT
        i.id, i.variacao_id AS variacaoId, i.quantidade,
        v.produto_id AS produtoId, v.tamanho, v.cor, v.estoque,
        p.nome, p.imagem, p.ativo,
        COALESCE(p.preco_promo_centavos, p.preco_centavos) AS precoUnitarioCentavos
      FROM itens_carrinho i
      JOIN carrinhos c ON c.id = i.carrinho_id
      JOIN variacoes v ON v.id = i.variacao_id
      JOIN produtos p ON p.id = v.produto_id
      WHERE c.usuario_id = ?
      ORDER BY i.id
    `)
    .all(usuarioId);

  let quantidadeTotal = 0;
  let subtotalCentavos = 0;

  const itens = linhas.map(({ ativo, ...linha }) => {
    const subtotal = linha.precoUnitarioCentavos * linha.quantidade;
    const disponivel = ativo === 1 && linha.quantidade <= linha.estoque;
    quantidadeTotal += linha.quantidade;
    if (disponivel) subtotalCentavos += subtotal;
    return { ...linha, subtotalCentavos: subtotal, disponivel };
  });

  return { itens, quantidadeTotal, subtotalCentavos };
}

function incluirItem(carrinhoId, variacaoId, quantidade) {
  if (!inteiroPositivo(variacaoId) || !inteiroPositivo(quantidade)) {
    throw new ErroHttp(400, 'DADOS_INVALIDOS', 'Variação ou quantidade inválida.');
  }

  const variacao = buscarVariacao(variacaoId);
  const existente = db
    .prepare('SELECT id, quantidade FROM itens_carrinho WHERE carrinho_id = ? AND variacao_id = ?')
    .get(carrinhoId, variacaoId);

  const novaQuantidade = (existente?.quantidade ?? 0) + quantidade;
  validarQuantidadeFinal(variacao, novaQuantidade);

  if (existente) {
    db.prepare('UPDATE itens_carrinho SET quantidade = ? WHERE id = ?').run(novaQuantidade, existente.id);
  } else {
    db.prepare('INSERT INTO itens_carrinho (carrinho_id, variacao_id, quantidade) VALUES (?, ?, ?)').run(
      carrinhoId,
      variacaoId,
      quantidade,
    );
  }
}

export function adicionarItem(usuarioId, variacaoId, quantidade) {
  return emTransacao(() => {
    incluirItem(obterOuCriarCarrinho(usuarioId), variacaoId, quantidade);
    return consultarCarrinho(usuarioId);
  });
}

function buscarItemDoUsuario(usuarioId, itemId) {
  if (!inteiroPositivo(itemId)) {
    throw new ErroHttp(400, 'ITEM_INVALIDO', 'Identificador inválido.');
  }

  const item = db
    .prepare(`
      SELECT i.id, i.variacao_id AS variacaoId
      FROM itens_carrinho i
      JOIN carrinhos c ON c.id = i.carrinho_id
      WHERE i.id = ? AND c.usuario_id = ?
    `)
    .get(itemId, usuarioId);

  if (!item) {
    throw new ErroHttp(404, 'ITEM_NAO_ENCONTRADO', 'Item não encontrado no seu carrinho.');
  }
  return item;
}

export function atualizarItem(usuarioId, itemId, quantidade) {
  if (!inteiroPositivo(quantidade)) {
    throw new ErroHttp(400, 'QUANTIDADE_INVALIDA', 'Informe uma quantidade inteira positiva.');
  }

  return emTransacao(() => {
    const item = buscarItemDoUsuario(usuarioId, itemId);
    validarQuantidadeFinal(buscarVariacao(item.variacaoId), quantidade);
    db.prepare('UPDATE itens_carrinho SET quantidade = ? WHERE id = ?').run(quantidade, item.id);
    return consultarCarrinho(usuarioId);
  });
}

export function removerItem(usuarioId, itemId) {
  return emTransacao(() => {
    const item = buscarItemDoUsuario(usuarioId, itemId);
    db.prepare('DELETE FROM itens_carrinho WHERE id = ?').run(item.id);
    return consultarCarrinho(usuarioId);
  });
}

export function esvaziarCarrinho(usuarioId) {
  db.prepare(`
    DELETE FROM itens_carrinho
    WHERE carrinho_id IN (SELECT id FROM carrinhos WHERE usuario_id = ?)
  `).run(usuarioId);
}

export function mesclarCarrinho(usuarioId, itens) {
  if (!Array.isArray(itens) || itens.length > LIMITE_MESCLAGEM) {
    throw new ErroHttp(400, 'CARRINHO_INVALIDO', 'Lista de itens inválida.');
  }

  return emTransacao(() => {
    const carrinhoId = obterOuCriarCarrinho(usuarioId);

    for (const item of itens) {
      if (!item || typeof item !== 'object') {
        throw new ErroHttp(400, 'ITEM_INVALIDO', 'Item inválido na mesclagem.');
      }
      incluirItem(carrinhoId, item.variacaoId, item.quantidade);
    }

    return consultarCarrinho(usuarioId);
  });
}
