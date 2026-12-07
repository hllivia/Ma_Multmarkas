import { api, ErroApi } from './api.js';
import { escapar } from './components/productCard.js';

const CHAVE_TOKEN = 'ma_admin_token_dev';

const corpoTabela = document.getElementById('lista-produtos');
const mensagem = document.getElementById('mensagem');
const campoToken = document.getElementById('token');
const formNovo = document.getElementById('form-novo');
const selectCategoria = document.getElementById('novo-categoria');

let produtos = [];

const lerToken = () => sessionStorage.getItem(CHAVE_TOKEN) ?? '';

function avisar(texto, ehErro = false) {
  mensagem.textContent = texto;
  mensagem.classList.toggle('is-error', ehErro);
}

const emReais = (centavos) =>
  centavos === null ? '' : (centavos / 100).toFixed(2).replace('.', ',');

function emCentavos(texto, campo) {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;

  const valor = Number(limpo);
  if (!Number.isFinite(valor) || valor < 0) {
    throw new Error(`${campo}: valor inválido.`);
  }
  return Math.round(valor * 100);
}

async function admin(metodo, caminho, corpo) {
  const resposta = await fetch(`/api/admin${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', 'x-admin-token': lerToken() },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });

  if (resposta.status === 204) return null;

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    throw new ErroApi(
      resposta.status,
      dados?.erro?.codigo ?? 'ERRO_DESCONHECIDO',
      dados?.erro?.mensagem ?? 'Erro inesperado.',
    );
  }
  return dados;
}

async function enviarImagem(arquivo) {
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    throw new Error('Imagem: escolha um arquivo.');
  }

  const formulario = new FormData();
  formulario.append('imagem', arquivo);

  const resposta = await fetch('/api/admin/uploads', {
    method: 'POST',
    headers: { 'x-admin-token': lerToken() },
    body: formulario,
  });

  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    throw new Error(dados?.erro?.mensagem ?? 'Falha no envio da imagem.');
  }
  return dados.url;
}

function linhaDoProduto(p) {
  const estoques = p.variacoes
    .map(
      (v) => `
        <label class="estoque-item">
          ${escapar(v.tamanho)}
          <input type="number" min="0" value="${v.estoque}"
                 data-variacao="${v.id}" data-original="${v.estoque}">
        </label>`,
    )
    .join('');

  return `
    <tr data-id="${p.id}" class="${p.ativo ? '' : 'is-inactive'}">
      <td>${p.id}</td>
      <td>
        <strong>${escapar(p.nome)}</strong><br>
        <small>${escapar(p.categoria.nome)} · ${escapar(p.tipo)}</small>
      </td>
      <td><input type="text" inputmode="decimal" data-campo="preco"
                 value="${emReais(p.precoCentavos)}" aria-label="Preço"></td>
      <td><input type="text" inputmode="decimal" data-campo="promo"
                 value="${emReais(p.precoPromoCentavos)}" placeholder="sem oferta"
                 aria-label="Preço promocional"></td>
      <td><input type="checkbox" data-campo="destaque" ${p.destaque ? 'checked' : ''} aria-label="Destaque"></td>
      <td><input type="checkbox" data-campo="maisVendido" ${p.maisVendido ? 'checked' : ''} aria-label="Mais vendido"></td>
      <td><input type="checkbox" data-campo="ativo" ${p.ativo ? 'checked' : ''} aria-label="Ativo"></td>
      <td class="estoque">${estoques}</td>
      <td><button type="button" class="btn" data-acao="salvar">Salvar</button></td>
    </tr>`;
}

function desenharLista() {
  corpoTabela.innerHTML = produtos.map(linhaDoProduto).join('');
}

async function carregar() {
  const { itens } = await admin('GET', '/produtos');
  produtos = itens;
  desenharLista();
}

async function carregarCategorias() {
  const { itens } = await api.get('/categorias');
  selectCategoria.innerHTML = itens
    .map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`)
    .join('');
}

async function salvarLinha(linha, botao) {
  const id = Number(linha.dataset.id);
  const campo = (nome) => linha.querySelector(`[data-campo="${nome}"]`);

  botao.disabled = true;
  try {
    const dados = {
      precoCentavos: emCentavos(campo('preco').value, 'Preço'),
      precoPromoCentavos: emCentavos(campo('promo').value, 'Promoção'),
      destaque: campo('destaque').checked,
      maisVendido: campo('maisVendido').checked,
      ativo: campo('ativo').checked,
    };
    if (dados.precoCentavos === null) throw new Error('Preço: informe um valor.');

    await admin('PUT', `/produtos/${id}`, dados);

    for (const input of linha.querySelectorAll('[data-variacao]')) {
      if (input.value !== input.dataset.original) {
        await admin('PUT', `/variacoes/${input.dataset.variacao}`, {
          estoque: Number(input.value),
        });
      }
    }

    avisar(`Produto ${id} salvo.`);
    await carregar();
  } catch (erro) {
    avisar(erro.message, true);
  } finally {
    botao.disabled = false;
  }
}

async function iniciar() {
  try {
    await carregarCategorias();
    await carregar();
    avisar(`${produtos.length} produtos carregados.`);
  } catch (erro) {
    corpoTabela.replaceChildren();
    avisar(
      erro.status === 401 ? 'Token inválido. Informe o token de administrador.' : erro.message,
      true,
    );
  }
}

corpoTabela.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao="salvar"]');
  if (botao) salvarLinha(botao.closest('tr'), botao);
});

document.getElementById('form-token').addEventListener('submit', (evento) => {
  evento.preventDefault();
  sessionStorage.setItem(CHAVE_TOKEN, campoToken.value.trim());
  iniciar();
});

formNovo.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = new FormData(formNovo);

  try {
    const tamanhos = String(dados.get('tamanhos'))
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const corpo = {
      nome: dados.get('nome'),
      tipo: dados.get('tipo'),
      categoriaId: Number(dados.get('categoriaId')),
      descricao: dados.get('descricao'),
      precoCentavos: emCentavos(String(dados.get('preco')), 'Preço'),
      imagem: await enviarImagem(dados.get('imagem')),
      tamanhos: tamanhos.length > 0 ? tamanhos : undefined,
      estoqueInicial: Number(dados.get('estoque') || 0),
    };

    await admin('POST', '/produtos', corpo);
    formNovo.reset();
    avisar('Produto criado.');
    await carregar();
  } catch (erro) {
    avisar(erro.message, true);
  }
});

campoToken.value = lerToken();
if (lerToken() !== '') iniciar();