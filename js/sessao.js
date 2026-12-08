const CHAVE = 'ma_sessao';

function armazenamentoAtual() {
  if (sessionStorage.getItem(CHAVE)) return sessionStorage;
  if (localStorage.getItem(CHAVE)) return localStorage;
  return null;
}

export function lerSessao() {
  const armazenamento = armazenamentoAtual();
  if (!armazenamento) return null;
  try {
    return JSON.parse(armazenamento.getItem(CHAVE));
  } catch {
    limparSessao();
    return null;
  }
}

export function salvarSessao({ usuario, tokenAcesso, refreshToken }, lembrar = false) {
  limparSessao();
  const armazenamento = lembrar ? localStorage : sessionStorage;
  armazenamento.setItem(CHAVE, JSON.stringify({ usuario, tokenAcesso, refreshToken }));
  window.dispatchEvent(new CustomEvent('sessao:alterada', { detail: usuario }));
}

export function atualizarSessao(dados) {
  const armazenamento = armazenamentoAtual();
  if (!armazenamento) return;
  const sessao = { ...lerSessao(), ...dados };
  armazenamento.setItem(CHAVE, JSON.stringify(sessao));
  if (dados.usuario) window.dispatchEvent(new CustomEvent('sessao:alterada', { detail: sessao.usuario }));
}

export function limparSessao() {
  const tinhaSessao = armazenamentoAtual() !== null;
  sessionStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE);
  if (tinhaSessao) window.dispatchEvent(new CustomEvent('sessao:alterada', { detail: null }));
}

export const usuarioLogado = () => lerSessao()?.usuario ?? null;

export const sessaoLembrada = () => localStorage.getItem(CHAVE) !== null;
