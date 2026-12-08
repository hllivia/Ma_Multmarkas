import { ErroHttp } from '../../middlewares/erros.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MIN = 8;
const SENHA_MAX = 72;

export const somenteDigitos = (valor) => String(valor).replace(/\D/g, '');
export const ehTexto = (valor) => typeof valor === 'string';
export const textoLimpo = (valor) => (ehTexto(valor) ? valor.trim().replace(/\s+/g, ' ') : '');

export function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

  const digito = (tamanho) => {
    let soma = 0;
    for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

export function falhar(erros) {
  if (Object.keys(erros).length === 0) return;
  const mensagem = Object.values(erros)[0];
  const erro = new ErroHttp(400, 'DADOS_INVALIDOS', mensagem);
  erro.campos = erros;
  throw erro;
}

export function lerNome(valor, erros) {
  const nome = textoLimpo(valor);
  if (nome.length < 3 || nome.length > 100) erros.nome = 'Informe seu nome completo.';
  return nome;
}

export function lerTelefone(valor, erros) {
  const telefone = ehTexto(valor) ? somenteDigitos(valor) : '';
  if (!/^\d{10,11}$/.test(telefone)) erros.telefone = 'Informe um telefone com DDD.';
  return telefone;
}

export function lerSenha(senha, erros, campo = 'senha') {
  if (!ehTexto(senha) || senha.length < SENHA_MIN) {
    erros[campo] = `A senha deve ter pelo menos ${SENHA_MIN} caracteres.`;
  } else if (Buffer.byteLength(senha) > SENHA_MAX) {
    erros[campo] = 'A senha é longa demais. Use uma senha mais curta.';
  }
  return senha;
}

export function validarCadastro(corpo = {}) {
  const erros = {};

  const nome = lerNome(corpo.nome, erros);

  const email = ehTexto(corpo.email) ? corpo.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 254) erros.email = 'Informe um e-mail válido.';

  const telefone = lerTelefone(corpo.telefone, erros);

  const cpf = ehTexto(corpo.cpf) ? somenteDigitos(corpo.cpf) : '';
  if (!cpfValido(cpf)) erros.cpf = 'Informe um CPF válido.';

  const senha = lerSenha(corpo.senha, erros);

  falhar(erros);
  return { nome, email, telefone, cpf, senha };
}

export function validarLogin(corpo = {}) {
  const { email, senha, lembrar } = corpo;

  if (!ehTexto(email) || !ehTexto(senha) || email.trim() === '' || senha === '') {
    falhar({ login: 'Informe e-mail e senha.' });
  }

  return { email: email.trim().toLowerCase(), senha, lembrar: lembrar === true };
}

export function validarRefreshToken(corpo = {}) {
  const { refreshToken } = corpo;
  if (!ehTexto(refreshToken) || refreshToken === '') {
    falhar({ refreshToken: 'Informe o refreshToken.' });
  }
  return refreshToken;
}


export function validarEsqueciSenha(corpo = {}) {
  const email = ehTexto(corpo.email) ? corpo.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 254) falhar({ email: 'Informe um e-mail válido.' });
  return { email };
}

export function validarRedefinirSenha(corpo = {}) {
  const erros = {};
  if (!ehTexto(corpo.token) || !/^[0-9a-f]{64}$/.test(corpo.token)) {
    erros.token = 'O link de redefinição é inválido.';
  }
  const novaSenha = lerSenha(corpo.novaSenha, erros, 'novaSenha');
  falhar(erros);
  return { token: corpo.token, novaSenha };
}
