import { db, emTransacao } from '../../config/banco.js';
import { ErroHttp } from '../../middlewares/erros.js';
import { gerarCodigoPix, processarCartao } from '../pagamentos/pagamentoFake.js';
import { consultarCarrinho, esvaziarCarrinho } from '../carrinho/repositorio.js';
import { buscarEnderecoDoUsuario } from '../usuarios/enderecos.js';
import { calcularFrete } from './frete.js';

function paraItem(linha) {
  return {
    produtoId: linha.produto_id,
    variacaoId: linha.variacao_id,
    nome: linha.nome,
    imagem: linha.imagem,
    tamanho: linha.tamanho,
    cor: linha.cor,
    quantidade: linha.quantidade,
    precoUnitarioCentavos: linha.preco_unitario_centavos,
    subtotalCentavos: linha.preco_unitario_centavos * linha.quantidade,
  };
}

function paraPagamento(linha) {
  if (!linha) return null;
  return {
    metodo: linha.metodo,
    status: linha.status,
    ultimos4: linha.ultimos4,
    codigoPix: linha.codigo_pix,
  };
}

export function montarPedido(linha) {
  const itens = db
    .prepare('SELECT * FROM itens_pedido WHERE pedido_id = ? ORDER BY id')
    .all(linha.id)
    .map(paraItem);

  const pagamento = db
    .prepare('SELECT * FROM pagamentos WHERE pedido_id = ? ORDER BY id DESC LIMIT 1')
    .get(linha.id);

  return {
    id: linha.id,
    usuarioId: linha.usuario_id,
    status: linha.status,
    subtotalCentavos: linha.subtotal_centavos,
    freteCentavos: linha.frete_centavos,
    totalCentavos: linha.total_centavos,
    formaPagamento: linha.forma_pagamento,
    parcelas: linha.parcelas,
    valorParcelaCentavos: Math.ceil(linha.total_centavos / linha.parcelas),
    endereco: JSON.parse(linha.endereco),
    itens,
    pagamento: paraPagamento(pagamento),
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
  };
}

export function buscarPedidoDoUsuario(usuarioId, pedidoId) {
  const linha = db.prepare('SELECT * FROM pedidos WHERE id = ? AND usuario_id = ?').get(pedidoId, usuarioId);
  if (!linha) throw new ErroHttp(404, 'PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.');
  return montarPedido(linha);
}

export function listarPedidosDoUsuario(usuarioId, { page = 1, limit = 10 } = {}) {
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM pedidos WHERE usuario_id = ?').get(usuarioId);
  const linhas = db
    .prepare('SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY id DESC LIMIT ? OFFSET ?')
    .all(usuarioId, limit, (page - 1) * limit);

  return { itens: linhas.map(montarPedido), total, page };
}

const TRANSICOES = {
  aguardando_pagamento: ['cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: ['entregue', 'cancelado'],
  entregue: [],
  cancelado: [],
};

function comCliente(pedido) {
  const { id, nome, email } = db.prepare('SELECT id, nome, email FROM usuarios WHERE id = ?').get(pedido.usuarioId);
  const { usuarioId, ...resto } = pedido;
  return { ...resto, cliente: { id, nome, email } };
}

export function listarPedidosAdmin({ status, page = 1, limit = 20 } = {}) {
  const filtro = status ? 'WHERE status = ?' : '';
  const parametros = status ? [status] : [];

  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM pedidos ${filtro}`).get(...parametros);
  const linhas = db
    .prepare(`SELECT * FROM pedidos ${filtro} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...parametros, limit, (page - 1) * limit);

  return { itens: linhas.map((linha) => comCliente(montarPedido(linha))), total, page };
}

export function buscarPedidoAdmin(pedidoId) {
  const linha = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(pedidoId);
  if (!linha) throw new ErroHttp(404, 'PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado.');
  return comCliente(montarPedido(linha));
}

export function alterarStatusPedido(pedidoId, novoStatus) {
  return emTransacao(() => {
    const atual = buscarPedidoAdmin(pedidoId);

    if (!TRANSICOES[atual.status].includes(novoStatus)) {
      throw new ErroHttp(
        409,
        'TRANSICAO_INVALIDA',
        `Não é possível mudar o pedido de "${atual.status}" para "${novoStatus}".`,
      );
    }

    if (novoStatus === 'cancelado' && atual.status !== 'aguardando_pagamento') {
      const devolver = db.prepare('UPDATE variacoes SET estoque = estoque + ? WHERE id = ?');
      for (const item of atual.itens) devolver.run(item.quantidade, item.variacaoId);
    }

    db.prepare("UPDATE pedidos SET status = ?, atualizado_em = datetime('now') WHERE id = ?").run(novoStatus, pedidoId);
    return buscarPedidoAdmin(pedidoId);
  });
}

export function calcularFreteDoUsuario(usuarioId, enderecoId) {
  return calcularFrete(buscarEnderecoDoUsuario(usuarioId, enderecoId));
}

export function criarPedido(usuarioId, { enderecoId, formaPagamento, parcelas }) {
  return emTransacao(() => {
    const endereco = buscarEnderecoDoUsuario(usuarioId, enderecoId);
    const carrinho = consultarCarrinho(usuarioId);

    if (carrinho.itens.length === 0) {
      throw new ErroHttp(409, 'CARRINHO_VAZIO', 'Seu carrinho está vazio.');
    }
    if (carrinho.itens.some((item) => !item.disponivel)) {
      throw new ErroHttp(
        409,
        'ITENS_INDISPONIVEIS',
        'Há itens indisponíveis ou acima do estoque no carrinho. Revise o carrinho.',
      );
    }

    const { freteCentavos } = calcularFrete(endereco);
    const total = carrinho.subtotalCentavos + freteCentavos;

    const { lastInsertRowid } = db
      .prepare(`
        INSERT INTO pedidos
          (usuario_id, endereco, subtotal_centavos, frete_centavos, total_centavos, forma_pagamento, parcelas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        usuarioId,
        JSON.stringify(endereco),
        carrinho.subtotalCentavos,
        freteCentavos,
        total,
        formaPagamento,
        parcelas,
      );
    const pedidoId = Number(lastInsertRowid);

    const inserirItem = db.prepare(`
      INSERT INTO itens_pedido
        (pedido_id, variacao_id, produto_id, nome, imagem, tamanho, cor, quantidade, preco_unitario_centavos)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of carrinho.itens) {
      inserirItem.run(
        pedidoId,
        item.variacaoId,
        item.produtoId,
        item.nome,
        item.imagem,
        item.tamanho,
        item.cor,
        item.quantidade,
        item.precoUnitarioCentavos,
      );
    }

    if (formaPagamento === 'pix') {
      db.prepare("INSERT INTO pagamentos (pedido_id, metodo, status, codigo_pix) VALUES (?, 'pix', 'pendente', ?)")
        .run(pedidoId, gerarCodigoPix());
    }

    esvaziarCarrinho(usuarioId);
    return buscarPedidoDoUsuario(usuarioId, pedidoId);
  });
}

function exigirAguardandoPagamento(pedido, forma) {
  if (pedido.status !== 'aguardando_pagamento') {
    throw new ErroHttp(409, 'PEDIDO_NAO_PAGAVEL', 'Este pedido não está aguardando pagamento.');
  }
  if (pedido.formaPagamento !== forma) {
    throw new ErroHttp(
      409,
      'FORMA_PAGAMENTO_INCORRETA',
      `Este pedido foi criado para pagamento por ${pedido.formaPagamento === 'pix' ? 'Pix' : 'cartão'}.`,
    );
  }
}

function baixarEstoque(pedidoId) {
  const itens = db.prepare('SELECT variacao_id, quantidade FROM itens_pedido WHERE pedido_id = ?').all(pedidoId);
  const buscar = db.prepare('SELECT estoque FROM variacoes WHERE id = ?');
  const baixar = db.prepare('UPDATE variacoes SET estoque = estoque - ? WHERE id = ?');

  for (const item of itens) {
    const variacao = buscar.get(item.variacao_id);
    if (!variacao || variacao.estoque < item.quantidade) {
      throw new ErroHttp(409, 'ESTOQUE_INSUFICIENTE', 'Um dos itens do pedido não tem mais estoque suficiente.');
    }
    baixar.run(item.quantidade, item.variacao_id);
  }
}

function marcarComoPago(pedidoId) {
  baixarEstoque(pedidoId);
  db.prepare("UPDATE pedidos SET status = 'pago', atualizado_em = datetime('now') WHERE id = ?").run(pedidoId);
}

export function pagarComCartao(usuarioId, pedidoId, { ultimos4 }) {
  let recusado = false;

  const pedido = emTransacao(() => {
    const atual = buscarPedidoDoUsuario(usuarioId, pedidoId);
    exigirAguardandoPagamento(atual, 'cartao');

    const { aprovado } = processarCartao({ ultimos4 });
    db.prepare("INSERT INTO pagamentos (pedido_id, metodo, status, ultimos4) VALUES (?, 'cartao', ?, ?)")
      .run(pedidoId, aprovado ? 'aprovado' : 'recusado', ultimos4);

    if (aprovado) marcarComoPago(pedidoId);
    else recusado = true;

    return buscarPedidoDoUsuario(usuarioId, pedidoId);
  });

  if (recusado) {
    const erro = new ErroHttp(402, 'PAGAMENTO_RECUSADO', 'Pagamento recusado. Confira os dados ou use outro cartão.');
    erro.pedido = pedido;
    throw erro;
  }
  return pedido;
}

export function simularPix(usuarioId, pedidoId) {
  return emTransacao(() => {
    const atual = buscarPedidoDoUsuario(usuarioId, pedidoId);
    exigirAguardandoPagamento(atual, 'pix');

    db.prepare("UPDATE pagamentos SET status = 'aprovado' WHERE pedido_id = ? AND metodo = 'pix'").run(pedidoId);
    marcarComoPago(pedidoId);
    return buscarPedidoDoUsuario(usuarioId, pedidoId);
  });
}
