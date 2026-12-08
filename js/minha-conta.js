import { api } from './api.js';
import { irParaLogin, sair } from './auth.js';
import { mostrarStatus } from './formulario.js';
import { lerSessao } from './sessao.js';

const status = document.getElementById('status-conta');
const dados = document.getElementById('dados-conta');
const botaoSair = document.getElementById('botao-sair');
const linkAdmin = document.getElementById('link-admin');

const formatar = {
  cpf: (cpf) => cpf?.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') ?? '',
  telefone: (tel) => tel?.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3') ?? '',
};

async function carregar() {
  if (!lerSessao()) return irParaLogin();

  try {
    const usuario = await api.get('/auth/me');
    for (const campo of dados.querySelectorAll('[data-campo]')) {
      const chave = campo.dataset.campo;
      campo.textContent = (formatar[chave] ?? String)(usuario[chave] ?? '') || '—';
    }
    dados.hidden = false;
    linkAdmin.hidden = usuario.perfil !== 'admin';
    mostrarStatus(status, '');
  } catch (erro) {
    if (erro.status === 401) return irParaLogin();
    mostrarStatus(status, erro.message);
  }
}

botaoSair.addEventListener('click', () => {
  botaoSair.disabled = true;
  sair();
});

carregar();
