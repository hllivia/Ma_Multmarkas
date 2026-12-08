import { moeda } from './components/productCard.js';
import { formatarCep } from './validacao.js';

export const ROTULOS_STATUS = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export function formatarData(texto) {
  const data = new Date(`${texto.replace(' ', 'T')}Z`);
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function criar(tag, texto = '', classe = '') {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  if (classe) elemento.className = classe;
  return elemento;
}

function descreverPagamento(pedido) {
  const { pagamento } = pedido;
  if (pedido.formaPagamento === 'pix') {
    return `Pix (${pagamento?.status ?? 'pendente'})`;
  }
  const parcelas = pedido.parcelas > 1 ? ` em ${pedido.parcelas}x de ${moeda(pedido.valorParcelaCentavos)}` : ' à vista';
  const final = pagamento?.ultimos4 ? `, final ${pagamento.ultimos4}` : '';
  return `Cartão${parcelas}${final}`;
}

export function criarDetalhePedido(pedido) {
  const detalhe = criar('div', '', 'order-detail');

  const itens = criar('ul', '', 'order-items');
  for (const item of pedido.itens) {
    const li = document.createElement('li');
    li.append(
      criar('span', `${item.quantidade}x ${item.nome} (${item.tamanho})`),
      criar('span', moeda(item.subtotalCentavos)),
    );
    itens.append(li);
  }
  detalhe.append(itens);

  const { endereco } = pedido;
  const complemento = endereco.complemento ? `, ${endereco.complemento}` : '';
  detalhe.append(
    criar('p', `Entrega: ${endereco.rua}, ${endereco.numero}${complemento} - ${endereco.bairro}, ${endereco.cidade}/${endereco.uf} - CEP ${formatarCep(endereco.cep)}`),
    criar('p', `Subtotal ${moeda(pedido.subtotalCentavos)} + frete ${pedido.freteCentavos === 0 ? 'grátis' : moeda(pedido.freteCentavos)}`),
    criar('p', `Pagamento: ${descreverPagamento(pedido)}`),
  );

  return detalhe;
}

export function criarCartaoPedido(pedido, acoes = []) {
  const cartao = criar('article', '', 'order-card');

  const cabecalho = criar('div', '', 'order-head');
  cabecalho.append(
    criar('strong', `Pedido #${pedido.id}`),
    criar('span', formatarData(pedido.criadoEm)),
    criar('span', ROTULOS_STATUS[pedido.status], `order-status order-status-${pedido.status}`),
    criar('strong', moeda(pedido.totalCentavos)),
  );
  cartao.append(cabecalho);

  const detalhes = document.createElement('details');
  detalhes.append(criar('summary', 'Ver detalhes'), criarDetalhePedido(pedido));
  cartao.append(detalhes);

  if (acoes.length > 0) {
    const area = criar('div', '', 'order-actions');
    area.append(...acoes);
    cartao.append(area);
  }

  return cartao;
}
