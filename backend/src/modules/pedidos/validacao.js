import { ErroHttp } from '../../middlewares/erros.js';
import { ehTexto, falhar } from '../auth/validacao.js';

export const MAX_PARCELAS = 6;
export const FORMAS_PAGAMENTO = ['cartao', 'pix'];

const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;

export function validarFrete(corpo = {}) {
  if (!inteiroPositivo(corpo.enderecoId)) falhar({ enderecoId: 'Escolha um endereço de entrega.' });
  return { enderecoId: corpo.enderecoId };
}

export function validarNovoPedido(corpo = {}) {
  const erros = {};

  if (!inteiroPositivo(corpo.enderecoId)) erros.enderecoId = 'Escolha um endereço de entrega.';
  if (!FORMAS_PAGAMENTO.includes(corpo.formaPagamento)) {
    erros.formaPagamento = 'Escolha cartão ou Pix.';
  }

  let parcelas = 1;
  if (corpo.formaPagamento === 'cartao' && corpo.parcelas !== undefined) {
    if (!Number.isInteger(corpo.parcelas) || corpo.parcelas < 1 || corpo.parcelas > MAX_PARCELAS) {
      erros.parcelas = `Escolha de 1 a ${MAX_PARCELAS} parcelas.`;
    } else {
      parcelas = corpo.parcelas;
    }
  }

  falhar(erros);
  return { enderecoId: corpo.enderecoId, formaPagamento: corpo.formaPagamento, parcelas };
}

export function validarCartao(corpo = {}) {
  const erros = {};

  const titular = ehTexto(corpo.titular) ? corpo.titular.trim().replace(/\s+/g, ' ') : '';
  if (titular.length < 3 || titular.length > 60) erros.titular = 'Informe o nome impresso no cartão.';

  const ultimos4 = ehTexto(corpo.ultimos4) ? corpo.ultimos4.trim() : '';
  if (!/^\d{4}$/.test(ultimos4)) erros.ultimos4 = 'Informe os 4 últimos dígitos do cartão.';

  falhar(erros);
  return { titular, ultimos4 };
}

export function idDoPedido(valor) {
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ErroHttp(400, 'PARAMETRO_INVALIDO', 'O parâmetro "id" deve ser um número inteiro positivo.');
  }
  return id;
}
