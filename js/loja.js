import { api } from './api.js';
import './header.js';

function criarP(texto) {
  const p = document.createElement('p');
  p.textContent = texto;
  return p;
}

function preencherBarraPromocional(frases) {
  const barra = document.querySelector('.promo-bar');
  if (!barra) return;

  const itens = frases.flatMap((frase, i) => {
    if (i === 0) return [criarP(frase)];
    const separador = document.createElement('span');
    separador.setAttribute('aria-hidden', 'true');
    return [separador, criarP(frase)];
  });

  barra.replaceChildren(...itens);
}

function preencherRodape(config) {
  const endereco = document.querySelector('.site-footer address');
  if (endereco) {
    endereco.replaceChildren(
      criarP(`WhatsApp: ${config.whatsapp}`),
      criarP(config.endereco),
      criarP(`Atendimento: ${config.atendimento}`),
    );
  }

  const pagamentos = document.querySelector('.payment-methods');
  if (pagamentos) {
    const itens = config.formasPagamento.map((nome) => {
      const li = document.createElement('li');
      li.textContent = nome;
      return li;
    });
    pagamentos.replaceChildren(...itens);
  }
}

function preencherContato(config) {
  document.querySelectorAll('[data-config]').forEach((elemento) => {
    const valor = config[elemento.dataset.config];
    if (typeof valor === 'string') elemento.textContent = valor;
  });

  const formulario = document.querySelector('.contact-form');
  if (formulario) formulario.action = `https://wa.me/${config.whatsappNumero}`;
}

async function iniciar() {
  try {
    const config = await api.get('/config');
    preencherBarraPromocional(config.barraPromocional);
    preencherRodape(config);
    preencherContato(config);
  } catch {
    // Se a API falhar, o texto que já está escrito no HTML continua valendo.
  }
}

iniciar();