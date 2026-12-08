import { ErroHttp } from '../../middlewares/erros.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MIN = 8;
const SENHA_MAX = 72;

const somenteDigitos = (valor) => String(valor).replace(/\D/g, '');
const ehTexto = (valor) => typeof valor === 'string';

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

function falhar(erros) {
  if (Object.keys(erros).length === 0) return;
  const mensagem = Object.values(erros)[0];
  const erro = new ErroHttp(400, 'DADOS_INVALIDOS', mensagem);
  erro.campos = erros;
  throw erro;
}

export function validarCadastro(corpo = {}) {
  const { nome, email, telefone, cpf, senha } = corpo;
  const erros = {};

  const nomeLimpo = ehTexto(nome) ? nome.trim().replace(/\s+/g, ' ') : '';
  if (nomeLimpo.length < 3 || nomeLimpo.length > 100) {
    erros.nome = 'Informe seu nome completo.';
  }

  const emailLimpo = ehTexto(email) ? email.trim().toLowerCase() : '';
  if (!EMAIL.test(emailLimpo) || emailLimpo.length > 254) {
    erros.email = 'Informe um e-mail válido.';
  }

  const telefoneLimpo = ehTexto(telefone) ? somenteDigitos(telefone) : '';
  if (!/^\d{10,11}$/.test(telefoneLimpo)) {
    erros.telefone = 'Informe um telefone com DDD.';
  }

  const cpfLimpo = ehTexto(cpf) ? somenteDigitos(cpf) : '';
  if (!cpfValido(cpfLimpo)) {
    erros.cpf = 'Informe um CPF válido.';
  }

  if (!ehTexto(senha) || senha.length < SENHA_MIN) {
    erros.senha = `A senha deve ter pelo menos ${SENHA_MIN} caracteres.`;
  } else if (Buffer.byteLength(senha) > SENHA_MAX) {
    erros.senha = 'A senha é longa demais. Use uma senha mais curta.';
  }

  falhar(erros);

  return { nome: nomeLimpo, email: emailLimpo, telefone: telefoneLimpo, cpf: cpfLimpo, senha };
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
