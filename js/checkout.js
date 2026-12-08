import { api } from './api.js';
import { irParaLogin } from './auth.js';
import { moeda } from './components/productCard.js';
import { enviando, marcarCampos, mostrarStatus } from './formulario.js';
import { formatarCep } from './validacao.js';
import { lerSessao } from './sessao.js';

const MAX_PARCELAS = 6;

if (!lerSessao()) irParaLogin();

const status = document.getElementById('status-checkout');
const vazio = document.getElementById('checkout-vazio');
const formularioArea = document.getElementById('checkout-formulario');
const confirmacao = document.getElementById('checkout-confirmacao');
const formulario = document.getElementById('form-checkout');
const listaEnderecos = document.getElementById('lista-enderecos');
const semEnderecos = document.getElementById('sem-enderecos');
const infoFrete = document.getElementById('info-frete');
const camposCartao = document.getElementById('campos-cartao');
const parcelas = document.getElementById('parcelas');
const botao = document.getElementById('finalizar-pedido');

const estado = { carrinho: null, freteCentavos: null, pedido: null };

const formaEscolhida = () => formulario.elements.formaPagamento.value;
const enderecoEscolhido = () => Number(formulario.elements.enderecoId?.value) || null;

function criar(tag, texto = '') {
  const elemento = document.createElement(tag);
  elemento.textContent = texto;
  return elemento;
}

function desenharEnderecos(enderecos) {
  semEnderecos.hidden = enderecos.length > 0;

  listaEnderecos.replaceChildren(
    ...enderecos.map((endereco, indice) => {
      const rotulo = document.createElement('label');
      const entrada = document.createElement('input');
      entrada.type = 'radio';
      entrada.name = 'enderecoId';
      entrada.value = String(endereco.id);
      entrada.checked = indice === 0;

      const complemento = endereco.complemento ? `, ${endereco.complemento}` : '';
      const texto = `${endereco.rua}, ${endereco.numero}${complemento} - ${endereco.bairro}, ${endereco.cidade}/${endereco.uf} - CEP ${formatarCep(endereco.cep)}`;
      rotulo.append(entrada, criar('span', texto));
      return rotulo;
    }),
  );
}

function desenharResumo() {
  const { carrinho, freteCentavos } = estado;

  document.getElementById('resumo-itens').replaceChildren(
    ...carrinho.itens.map((item) => {
      const li = document.createElement('li');
      li.append(criar('span', `${item.quantidade}x ${item.nome} (${item.tamanho})`), criar('span', moeda(item.subtotalCentavos)));
      return li;
    }),
  );

  const total = carrinho.subtotalCentavos + (freteCentavos ?? 0);
  document.getElementById('resumo-subtotal').textContent = moeda(carrinho.subtotalCentavos);
  document.getElementById('resumo-frete').textContent =
    freteCentavos === null ? '-' : freteCentavos === 0 ? 'Grátis' : moeda(freteCentavos);
  document.getElementById('resumo-total').textContent = moeda(total);

  parcelas.replaceChildren(
    ...Array.from({ length: MAX_PARCELAS }, (_, i) => {
      const n = i + 1;
      const opcao = criar('option', `${n}x de ${moeda(Math.ceil(total / n))}`);
      opcao.value = String(n);
      return opcao;
    }),
  );
}

async function atualizarFrete() {
  const enderecoId = enderecoEscolhido();
  estado.freteCentavos = null;
  infoFrete.textContent = '';

  if (enderecoId) {
    try {
      const frete = await api.post('/frete/calcular', { enderecoId });
      estado.freteCentavos = frete.freteCentavos;
      infoFrete.textContent = `${frete.descricao}: ${frete.gratis ? 'grátis' : moeda(frete.freteCentavos)} (prazo de ${frete.prazoDias} dia(s)).`;
    } catch (erro) {
      mostrarStatus(status, erro.message);
    }
  }
  desenharResumo();
}

function mostrarConfirmacao(pedido) {
  estado.pedido = pedido;
  formularioArea.hidden = true;
  confirmacao.hidden = false;
  mostrarStatus(status, '');

  const pix = document.getElementById('confirmacao-pix');
  const pago = pedido.status === 'pago';
  pix.hidden = pago || pedido.formaPagamento !== 'pix';

  document.getElementById('confirmacao-titulo').textContent = pago
    ? `Pedido #${pedido.id} confirmado!`
    : `Pedido #${pedido.id} aguardando pagamento`;
  document.getElementById('confirmacao-texto').textContent = pago
    ? `Pagamento aprovado. Total: ${moeda(pedido.totalCentavos)}. Você pode acompanhar o pedido em Minha conta.`
    : `Total: ${moeda(pedido.totalCentavos)}. Use o código Pix abaixo e clique em "Simular pagamento".`;

  if (!pix.hidden) document.getElementById('codigo-pix').textContent = pedido.pagamento.codigoPix;
  window.dispatchEvent(new CustomEvent('carrinhoAtualizado', { detail: { quantidadeTotal: 0 } }));
}

function validarCartao(dados) {
  const erros = {};
  if (dados.titular.trim().length < 3) erros.titular = 'Informe o nome impresso no cartão.';
  if (!/^\d{4}$/.test(dados.ultimos4)) erros.ultimos4 = 'Informe os 4 últimos dígitos do cartão.';
  return erros;
}

async function finalizar(evento) {
  evento.preventDefault();
  mostrarStatus(status, '');

  const enderecoId = enderecoEscolhido();
  if (!enderecoId) {
    mostrarStatus(status, 'Escolha um endereço de entrega.');
    return;
  }

  const forma = formaEscolhida();
  if (estado.pedido && estado.pedido.formaPagamento !== forma) {
    mostrarStatus(status, `O pedido #${estado.pedido.id} já foi criado para pagamento por ${estado.pedido.formaPagamento === 'pix' ? 'Pix' : 'cartão'}.`);
    return;
  }

  const cartao = { titular: formulario.elements.titular.value, ultimos4: formulario.elements.ultimos4.value.trim() };

  if (forma === 'cartao') {
    const erros = validarCartao(cartao);
    marcarCampos(formulario, erros);
    if (Object.keys(erros).length > 0) {
      formulario.elements[Object.keys(erros)[0]].focus();
      return;
    }
  }

  try {
    await enviando(botao, async () => {
      if (!estado.pedido) {
        estado.pedido = await api.post('/pedidos', {
          enderecoId,
          formaPagamento: forma,
          ...(forma === 'cartao' && { parcelas: Number(parcelas.value) }),
        });
      }

      if (forma === 'pix') {
        mostrarConfirmacao(estado.pedido);
        return;
      }
      mostrarConfirmacao(await api.post(`/pedidos/${estado.pedido.id}/pagar`, cartao));
    });
  } catch (erro) {
    marcarCampos(formulario, erro.campos);
    mostrarStatus(status, erro.message);
    if (erro.codigo === 'PAGAMENTO_RECUSADO') {
      formulario.elements.ultimos4.focus();
    }
  }
}

async function simularPix() {
  const botaoPix = document.getElementById('simular-pix');
  try {
    await enviando(botaoPix, async () => mostrarConfirmacao(await api.post(`/pedidos/${estado.pedido.id}/simular-pix`)));
  } catch (erro) {
    mostrarStatus(status, erro.message);
  }
}

async function iniciar() {
  try {
    const [carrinho, enderecos] = await Promise.all([api.get('/carrinho'), api.get('/usuarios/me/enderecos')]);

    if (carrinho.itens.length === 0) {
      vazio.hidden = false;
      return;
    }
    if (carrinho.itens.some((item) => !item.disponivel)) {
      mostrarStatus(status, 'Há itens indisponíveis no carrinho. Revise o carrinho antes de finalizar.');
      return;
    }

    estado.carrinho = carrinho;
    desenharEnderecos(enderecos.itens);
    formularioArea.hidden = false;
    await atualizarFrete();
  } catch (erro) {
    mostrarStatus(status, erro.message);
  }
}

formulario.addEventListener('change', (evento) => {
  if (evento.target.name === 'enderecoId') atualizarFrete();
  if (evento.target.name === 'formaPagamento') camposCartao.hidden = formaEscolhida() !== 'cartao';
});
formulario.addEventListener('submit', finalizar);
document.getElementById('simular-pix').addEventListener('click', simularPix);

if (lerSessao()) iniciar();
