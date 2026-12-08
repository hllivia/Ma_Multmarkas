export function destinoAposLogin() {
  const voltar = new URLSearchParams(location.search).get('voltar');
  return voltar && voltar.startsWith('/') && !voltar.startsWith('//') ? voltar : '/';
}

export function mostrarStatus(elemento, mensagem, tipo = 'erro') {
  elemento.textContent = mensagem;
  elemento.classList.toggle('is-error', tipo === 'erro');
}

export function marcarCampos(formulario, campos = {}) {
  for (const campo of formulario.querySelectorAll('[data-erro-de]')) {
    const mensagem = campos[campo.dataset.erroDe] ?? '';
    campo.textContent = mensagem;
    const entrada = formulario.elements[campo.dataset.erroDe];
    if (mensagem) entrada?.setAttribute('aria-invalid', 'true');
    else entrada?.removeAttribute('aria-invalid');
  }
}

export async function enviando(botao, acao) {
  const texto = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Aguarde...';
  try {
    return await acao();
  } finally {
    botao.disabled = false;
    botao.textContent = texto;
  }
}
