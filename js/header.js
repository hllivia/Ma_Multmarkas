import { api } from './api.js';
import { atualizarSessao, lerSessao, usuarioLogado } from './sessao.js';

const linkConta = document.querySelector('.header-actions a.icon-btn[href$="login.html"]');
const textoOriginal = linkConta?.querySelector('span')?.textContent;
const hrefOriginal = linkConta?.getAttribute('href');

const primeiroNome = (nome) => nome.trim().split(/\s+/)[0];

function atualizarCabecalho(usuario) {
  if (!linkConta) return;
  const rotulo = linkConta.querySelector('span');

  if (usuario) {
    linkConta.href = '/pages/minha-conta.html';
    rotulo.textContent = `Olá, ${primeiroNome(usuario.nome)}`;
    linkConta.setAttribute('aria-label', `Minha conta (${usuario.nome})`);
  } else {
    linkConta.href = hrefOriginal;
    rotulo.textContent = textoOriginal;
    linkConta.removeAttribute('aria-label');
  }
}

async function conferirSessao() {
  if (!lerSessao()) return;
  try {
    atualizarSessao({ usuario: await api.get('/auth/me') });
  } catch {
    atualizarCabecalho(usuarioLogado());
  }
}

window.addEventListener('sessao:alterada', (evento) => atualizarCabecalho(evento.detail));
atualizarCabecalho(usuarioLogado());
conferirSessao();
