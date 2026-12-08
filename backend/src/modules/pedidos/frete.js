import { normalizar } from '../../config/banco.js';

export const LOJA = { cidade: 'salgueiro', uf: 'PE' };

const NORDESTE = new Set(['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE']);

export const VALOR_MESMO_ESTADO = 1500;
export const VALOR_NORDESTE = 2500;
export const VALOR_DEMAIS_ESTADOS = 3500;

export function calcularFrete(endereco) {
  const cidade = normalizar(endereco.cidade);
  const uf = endereco.uf.toUpperCase();

  if (uf === LOJA.uf && cidade === LOJA.cidade) {
    return { freteCentavos: 0, gratis: true, prazoDias: 1, descricao: 'Entrega local grátis' };
  }
  if (uf === LOJA.uf) {
    return { freteCentavos: VALOR_MESMO_ESTADO, gratis: false, prazoDias: 4, descricao: 'Entrega no estado' };
  }
  if (NORDESTE.has(uf)) {
    return { freteCentavos: VALOR_NORDESTE, gratis: false, prazoDias: 7, descricao: 'Entrega no Nordeste' };
  }
  return { freteCentavos: VALOR_DEMAIS_ESTADOS, gratis: false, prazoDias: 10, descricao: 'Entrega nacional' };
}
