import { randomBytes } from 'node:crypto';

export const FINAL_RECUSADO = '0000';

export function processarCartao({ ultimos4 }) {
  return { aprovado: ultimos4 !== FINAL_RECUSADO };
}

export function gerarCodigoPix() {
  return `PIX-FAKE-${randomBytes(8).toString('hex').toUpperCase()}`;
}
