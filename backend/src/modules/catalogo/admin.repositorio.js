import { db, normalizar } from '../../config/banco.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { buscarProdutoPorId } from './repositorio.js';

const gerarSlug = (texto) =>
  normalizar(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const gerarSku = (produtoId, tamanho) =>
  `P${String(produtoId).padStart(3, '0')}-${normalizar(tamanho).toUpperCase()}`;

const aInteiro = (booleano) => (booleano ? 1 : 0);

function erro(campo, mensagem) {
  return new ErroHttp(400, 'DADOS_INVALIDOS', `${campo}: ${mensagem}`);
}

function textoNaoVazio(valor, campo) {
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw erro(campo, 'informe um texto.');
  }
  return valor.trim();
}

function inteiroNaoNegativo(valor, campo) {
  if (!Number.isInteger(valor) || valor < 0) {
    throw erro(campo, 'informe um número inteiro maior ou igual a zero.');
  }
  return valor;
}

function booleano(valor, campo) {
  if (typeof valor !== 'boolean') throw erro(campo, 'informe true ou false.');
  return valor;
}

function caminhoDeImagem(valor) {
  const caminho = textoNaoVazio(valor, 'imagem');
  if (!/^\/(img|uploads)\//.test(caminho)) {
    throw erro('imagem', 'use um caminho que comece com /img/ ou /uploads/.');
  }
  return caminho;
}

function validarTamanhos(valor) {
  if (valor === undefined) return ['Único'];

  const valido =
    Array.isArray(valor) &&
    valor.length > 0 &&
    valor.every((t) => typeof t === 'string' && t.trim() !== '');
  if (!valido) {
    throw erro('tamanhos', 'informe uma lista de textos, por exemplo ["P", "M"].');
  }

  const limpos = valor.map((t) => t.trim());
  if (new Set(limpos).size !== limpos.length) {
    throw erro('tamanhos', 'não repita tamanhos.');
  }
  return limpos;
}

function validarProduto(corpo, { parcial = false } = {}) {
  const dados = {};
  const tem = (campo) => corpo[campo] !== undefined;

  if (!parcial) {
    for (const campo of ['nome', 'tipo', 'categoriaId', 'precoCentavos', 'imagem']) {
      if (!tem(campo)) throw erro(campo, 'campo obrigatório.');
    }
  }

  if (tem('nome')) dados.nome = textoNaoVazio(corpo.nome, 'nome');
  if (tem('tipo')) dados.tipo = textoNaoVazio(corpo.tipo, 'tipo');
  if (tem('imagem')) dados.imagem = caminhoDeImagem(corpo.imagem);
  if (tem('categoriaId')) dados.categoriaId = inteiroNaoNegativo(corpo.categoriaId, 'categoriaId');
  if (tem('precoCentavos')) dados.precoCentavos = inteiroNaoNegativo(corpo.precoCentavos, 'precoCentavos');

  if (tem('descricao')) {
    if (typeof corpo.descricao !== 'string') throw erro('descricao', 'informe um texto.');
    dados.descricao = corpo.descricao.trim();
  }

  if (tem('precoPromoCentavos')) {
    dados.precoPromoCentavos =
      corpo.precoPromoCentavos === null
        ? null
        : inteiroNaoNegativo(corpo.precoPromoCentavos, 'precoPromoCentavos');
  }

  for (const campo of ['destaque', 'maisVendido', 'ativo']) {
    if (tem(campo)) dados[campo] = booleano(corpo[campo], campo);
  }

  return dados;
}

function buscarCategoria(id) {
  const categoria = db.prepare('SELECT id, nome, slug FROM categorias WHERE id = ?').get(id);
  if (!categoria) throw erro('categoriaId', 'categoria não encontrada.');
  return categoria;
}

function traduzirErroBanco(err) {
  const mensagem = String(err.message);
  if (mensagem.includes('UNIQUE')) {
    return new ErroHttp(409, 'PRODUTO_DUPLICADO', 'Já existe um produto com esse nome.');
  }
  if (mensagem.includes('CHECK')) {
    return new ErroHttp(400, 'DADOS_INVALIDOS', 'O preço promocional deve ser menor que o preço normal.');
  }
  return err;
}

export function criarProduto(corpo = {}) {
  const dados = validarProduto(corpo);
  const categoria = buscarCategoria(dados.categoriaId);
  const tamanhos = validarTamanhos(corpo.tamanhos);
  const estoque =
    corpo.estoqueInicial === undefined
      ? 0
      : inteiroNaoNegativo(corpo.estoqueInicial, 'estoqueInicial');

  let id;
  db.exec('BEGIN');
  try {
    const { lastInsertRowid } = db
      .prepare(`
        INSERT INTO produtos
          (nome, slug, descricao, tipo, categoria_id, preco_centavos,
           preco_promo_centavos, imagem, destaque, mais_vendido, ativo, busca)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        dados.nome,
        gerarSlug(dados.nome),
        dados.descricao ?? '',
        dados.tipo,
        categoria.id,
        dados.precoCentavos,
        dados.precoPromoCentavos ?? null,
        dados.imagem,
        aInteiro(dados.destaque),
        aInteiro(dados.maisVendido),
        dados.ativo === false ? 0 : 1,
        normalizar(`${dados.nome} ${dados.tipo} ${categoria.slug}`),
      );
    id = Number(lastInsertRowid);

    db.prepare('INSERT INTO produto_imagens (produto_id, url, ordem) VALUES (?, ?, 1)').run(
      id,
      dados.imagem,
    );

    const inserirVariacao = db.prepare(
      'INSERT INTO variacoes (produto_id, tamanho, estoque, sku) VALUES (?, ?, ?, ?)',
    );
    for (const tamanho of tamanhos) {
      inserirVariacao.run(id, tamanho, estoque, gerarSku(id, tamanho));
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw traduzirErroBanco(err);
  }

  return buscarProdutoPorId(id, { incluirInativos: true });
}

export function atualizarProduto(id, corpo = {}) {
  const dados = validarProduto(corpo, { parcial: true });

  const atual = db.prepare('SELECT * FROM produtos WHERE id = ?').get(id);
  if (!atual) {
    throw new ErroHttp(404, 'PRODUTO_NAO_ENCONTRADO', `Produto ${id} não encontrado.`);
  }

  const categoria = buscarCategoria(dados.categoriaId ?? atual.categoria_id);
  const nome = dados.nome ?? atual.nome;
  const tipo = dados.tipo ?? atual.tipo;

  try {
    db.prepare(`
      UPDATE produtos SET
        nome = ?, slug = ?, descricao = ?, tipo = ?, categoria_id = ?,
        preco_centavos = ?, preco_promo_centavos = ?, imagem = ?,
        destaque = ?, mais_vendido = ?, ativo = ?, busca = ?
      WHERE id = ?
    `).run(
      nome,
      gerarSlug(nome),
      dados.descricao ?? atual.descricao,
      tipo,
      categoria.id,
      dados.precoCentavos ?? atual.preco_centavos,
      dados.precoPromoCentavos !== undefined ? dados.precoPromoCentavos : atual.preco_promo_centavos,
      dados.imagem ?? atual.imagem,
      aInteiro(dados.destaque ?? atual.destaque === 1),
      aInteiro(dados.maisVendido ?? atual.mais_vendido === 1),
      aInteiro(dados.ativo ?? atual.ativo === 1),
      normalizar(`${nome} ${tipo} ${categoria.slug}`),
      id,
    );
  } catch (err) {
    throw traduzirErroBanco(err);
  }

  return buscarProdutoPorId(id, { incluirInativos: true });
}

export function desativarProduto(id) {
  const { changes } = db.prepare('UPDATE produtos SET ativo = 0 WHERE id = ?').run(id);
  if (changes === 0) {
    throw new ErroHttp(404, 'PRODUTO_NAO_ENCONTRADO', `Produto ${id} não encontrado.`);
  }
}

function garantirProduto(id) {
  const produto = db.prepare('SELECT id FROM produtos WHERE id = ?').get(id);
  if (!produto) {
    throw new ErroHttp(404, 'PRODUTO_NAO_ENCONTRADO', `Produto ${id} não encontrado.`);
  }
}

export function atualizarEstoque(variacaoId, corpo = {}) {
  const estoque = inteiroNaoNegativo(corpo.estoque, 'estoque');

  const variacao = db.prepare('SELECT produto_id FROM variacoes WHERE id = ?').get(variacaoId);
  if (!variacao) {
    throw new ErroHttp(404, 'VARIACAO_NAO_ENCONTRADA', `Variação ${variacaoId} não encontrada.`);
  }

  db.prepare('UPDATE variacoes SET estoque = ? WHERE id = ?').run(estoque, variacaoId);
  return buscarProdutoPorId(variacao.produto_id, { incluirInativos: true });
}

export function criarVariacao(produtoId, corpo = {}) {
  garantirProduto(produtoId);
  const tamanho = textoNaoVazio(corpo.tamanho, 'tamanho');
  const estoque = corpo.estoque === undefined ? 0 : inteiroNaoNegativo(corpo.estoque, 'estoque');

  try {
    db.prepare(
      'INSERT INTO variacoes (produto_id, tamanho, estoque, sku) VALUES (?, ?, ?, ?)',
    ).run(produtoId, tamanho, estoque, gerarSku(produtoId, tamanho));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      throw new ErroHttp(409, 'VARIACAO_DUPLICADA', 'Esse tamanho já existe para o produto.');
    }
    throw err;
  }

  return buscarProdutoPorId(produtoId, { incluirInativos: true });
}

export function adicionarImagem(produtoId, corpo = {}) {
  garantirProduto(produtoId);
  const url = caminhoDeImagem(corpo.url);

  const { proxima } = db
    .prepare('SELECT COALESCE(MAX(ordem), 0) + 1 AS proxima FROM produto_imagens WHERE produto_id = ?')
    .get(produtoId);

  db.prepare('INSERT INTO produto_imagens (produto_id, url, ordem) VALUES (?, ?, ?)').run(
    produtoId,
    url,
    proxima,
  );

  return buscarProdutoPorId(produtoId, { incluirInativos: true });
}

export function criarCategoria(corpo = {}) {
  const nome = textoNaoVazio(corpo.nome, 'nome');

  try {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO categorias (nome, slug) VALUES (?, ?)')
      .run(nome, gerarSlug(nome));
    return db
      .prepare('SELECT id, nome, slug FROM categorias WHERE id = ?')
      .get(Number(lastInsertRowid));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      throw new ErroHttp(409, 'CATEGORIA_DUPLICADA', 'Já existe uma categoria com esse nome.');
    }
    throw err;
  }
}

export function renomearCategoria(id, corpo = {}) {
  const nome = textoNaoVazio(corpo.nome, 'nome');

  const { changes } = db.prepare('UPDATE categorias SET nome = ? WHERE id = ?').run(nome, id);
  if (changes === 0) {
    throw new ErroHttp(404, 'CATEGORIA_NAO_ENCONTRADA', `Categoria ${id} não encontrada.`);
  }

  return db.prepare('SELECT id, nome, slug FROM categorias WHERE id = ?').get(id);
}

export function removerCategoria(id) {
  const { total } = db
    .prepare('SELECT COUNT(*) AS total FROM produtos WHERE categoria_id = ?')
    .get(id);
  if (total > 0) {
    throw new ErroHttp(
      409,
      'CATEGORIA_EM_USO',
      'Não é possível remover: existem produtos nessa categoria.',
    );
  }

  const { changes } = db.prepare('DELETE FROM categorias WHERE id = ?').run(id);
  if (changes === 0) {
    throw new ErroHttp(404, 'CATEGORIA_NAO_ENCONTRADA', `Categoria ${id} não encontrada.`);
  }
}

export function listarProdutosAdmin() {
  const produtos = db.prepare('SELECT id FROM produtos ORDER BY id').all();
  return produtos.map(({ id }) => buscarProdutoPorId(id, { incluirInativos: true }));
}