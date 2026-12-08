import { atualizarSessao, lerSessao, limparSessao } from './sessao.js';

const BASE_URL = '/api';

export class ErroApi extends Error {
  constructor(status, codigo, mensagem, campos) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.campos = campos;
  }
}

let renovacaoEmAndamento = null;

async function renovarTokens() {
  const refreshToken = lerSessao()?.refreshToken;
  if (!refreshToken) return false;

  try {
    const resposta = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!resposta.ok) {
      limparSessao();
      return false;
    }
    atualizarSessao(await resposta.json());
    return true;
  } catch {
    return false;
  }
}

function renovarUmaVez() {
  renovacaoEmAndamento ??= renovarTokens().finally(() => {
    renovacaoEmAndamento = null;
  });
  return renovacaoEmAndamento;
}

async function requisitar(caminho, opcoes = {}, podeRenovar = true) {
  const token = lerSessao()?.tokenAcesso;
  const headers = { ...opcoes.headers };
  if (typeof opcoes.body === 'string') headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(BASE_URL + caminho, { ...opcoes, headers });
  } catch {
    throw new ErroApi(0, 'SEM_CONEXAO', 'Não foi possível conectar ao servidor.');
  }

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    const erro = dados?.erro;

    if (podeRenovar && token && erro?.codigo === 'TOKEN_EXPIRADO' && (await renovarUmaVez())) {
      return requisitar(caminho, opcoes, false);
    }
    if (token && erro?.codigo === 'TOKEN_INVALIDO') {
      limparSessao();
    }

    throw new ErroApi(
      resposta.status,
      erro?.codigo ?? 'ERRO_DESCONHECIDO',
      erro?.mensagem ?? 'Erro inesperado.',
      erro?.campos,
    );
  }

  return dados;
}

export const api = {
  get: (caminho) => requisitar(caminho),
  post: (caminho, corpo) => requisitar(caminho, { method: 'POST', body: JSON.stringify(corpo) }),
  put: (caminho, corpo) => requisitar(caminho, { method: 'PUT', body: JSON.stringify(corpo) }),
  patch: (caminho, corpo) => requisitar(caminho, { method: 'PATCH', body: JSON.stringify(corpo) }),
  delete: (caminho) => requisitar(caminho, { method: 'DELETE' }),
  enviarArquivo: (caminho, formulario) => requisitar(caminho, { method: 'POST', body: formulario }),
};
