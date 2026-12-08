import {
  ehTexto,
  falhar,
  lerNome,
  lerSenha,
  lerTelefone,
  somenteDigitos,
  textoLimpo,
} from '../auth/validacao.js';

const UFS = new Set([
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]);

export function validarDadosPessoais(corpo = {}) {
  const erros = {};
  const nome = lerNome(corpo.nome, erros);
  const telefone = lerTelefone(corpo.telefone, erros);
  falhar(erros);
  return { nome, telefone };
}

export function validarTrocaSenha(corpo = {}) {
  const erros = {};
  if (!ehTexto(corpo.senhaAtual) || corpo.senhaAtual === '') erros.senhaAtual = 'Informe a senha atual.';
  const novaSenha = lerSenha(corpo.novaSenha, erros, 'novaSenha');
  if (!erros.senhaAtual && !erros.novaSenha && novaSenha === corpo.senhaAtual) {
    erros.novaSenha = 'A nova senha deve ser diferente da atual.';
  }
  falhar(erros);
  return { senhaAtual: corpo.senhaAtual, novaSenha };
}

function lerTexto(valor, campo, rotulo, erros, { min = 2, max = 60 } = {}) {
  const texto = textoLimpo(valor);
  if (texto.length < min || texto.length > max) erros[campo] = `Informe ${rotulo}.`;
  return texto;
}

export function validarEndereco(corpo = {}) {
  const erros = {};

  const cep = ehTexto(corpo.cep) ? somenteDigitos(corpo.cep) : '';
  if (!/^\d{8}$/.test(cep)) erros.cep = 'Informe um CEP com 8 dígitos.';

  const rua = lerTexto(corpo.rua, 'rua', 'a rua', erros, { max: 120 });
  const numero = lerTexto(corpo.numero, 'numero', 'o número (ou S/N)', erros, { min: 1, max: 10 });

  const complemento = textoLimpo(corpo.complemento);
  if (complemento.length > 60) erros.complemento = 'O complemento deve ter até 60 caracteres.';

  const bairro = lerTexto(corpo.bairro, 'bairro', 'o bairro', erros);
  const cidade = lerTexto(corpo.cidade, 'cidade', 'a cidade', erros);

  const uf = ehTexto(corpo.uf) ? corpo.uf.trim().toUpperCase() : '';
  if (!UFS.has(uf)) erros.uf = 'Informe uma UF válida.';

  falhar(erros);

  return {
    cep,
    rua,
    numero,
    complemento: complemento || null,
    bairro,
    cidade,
    uf,
    principal: corpo.principal === true,
  };
}
