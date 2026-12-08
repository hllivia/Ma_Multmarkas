import { api } from './api.js';
import { irParaLogin, sair } from './auth.js';
import { escapar } from './components/productCard.js';
import { usuarioLogado } from './sessao.js';

const corpoTabela = document.getElementById('lista-produtos');
const mensagem = document.getElementById('mensagem');
const botaoSair = document.getElementById('botao-sair');
const rotuloUsuario = document.getElementById('admin-usuario');
const formNovo = document.getElementById('form-novo');
const selectCategoria = document.getElementById('novo-categoria');

let produtos = [];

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

const admin = (metodo, caminho, corpo) => api[metodo.toLowerCase()](`/admin${caminho}`, corpo);

async function enviarImagem(arquivo) {
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    throw new Error('Imagem: escolha um arquivo.');
  }

  const formulario = new FormData();
  formulario.append('imagem', arquivo);

  const { url } = await api.enviarArquivo('/admin/uploads', formulario);
  return url;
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
  const usuario = usuarioLogado();
  if (!usuario) return irParaLogin();
  rotuloUsuario.textContent = usuario.nome;

  if (usuario.perfil !== 'admin') {
    avisar('Sua conta não tem acesso ao painel administrativo.', true);
    return;
  }

  try {
    await carregarCategorias();
    await carregar();
    avisar(`${produtos.length} produtos carregados.`);
  } catch (erro) {
    if (erro.status === 401) return irParaLogin();
    corpoTabela.replaceChildren();
    avisar(erro.message, true);
  }
}

corpoTabela.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-acao="salvar"]');
  if (botao) salvarLinha(botao.closest('tr'), botao);
});

botaoSair.addEventListener('click', () => {
  botaoSair.disabled = true;
  sair('/pages/login.html');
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

iniciar();