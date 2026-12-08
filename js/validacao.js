export const somenteDigitos = (valor) => String(valor).replace(/\D/g, '');

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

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

export function erroNome(nome) {
  return nome.trim().length < 3 ? 'Informe seu nome completo.' : null;
}

export function erroEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Informe um e-mail válido.';
}

export function erroTelefone(telefone) {
  return /^\d{10,11}$/.test(somenteDigitos(telefone)) ? null : 'Informe um telefone com DDD.';
}

export function erroCpf(cpf) {
  return cpfValido(somenteDigitos(cpf)) ? null : 'Informe um CPF válido.';
}

export function erroSenha(senha) {
  if (senha.length < 8) return 'A senha deve ter pelo menos 8 caracteres.';
  if (new TextEncoder().encode(senha).length > 72) return 'A senha é longa demais. Use uma senha mais curta.';
  return null;
}

export function juntarErros(verificacoes) {
  return Object.fromEntries(Object.entries(verificacoes).filter(([, erro]) => erro));
}

export const formatarCpf = (cpf) =>
  String(cpf ?? '').replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');

export const formatarTelefone = (telefone) =>
  String(telefone ?? '').replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');

export const formatarCep = (cep) => String(cep ?? '').replace(/^(\d{5})(\d{3})$/, '$1-$2');
