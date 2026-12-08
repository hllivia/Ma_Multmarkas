import { normalizar } from '../../config/banco.js';

export const LOJA = { cidade: 'salgueiro', uf: 'PE' };
export const VALOR_FRETE = 2500;

export function calcularFrete(endereco) {
  const local = normalizar(endereco.cidade) === LOJA.cidade && endereco.uf.toUpperCase() === LOJA.uf;

  return local
    ? { freteCentavos: 0, gratis: true, prazoDias: 1, descricao: 'Entrega local grátis' }
    : { freteCentavos: VALOR_FRETE, gratis: false, prazoDias: 7, descricao: 'Entrega para outras cidades' };
}
