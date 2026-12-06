import {
    obterCarrinho,
    alterarQuantidade,
    removerItem,
    contarItens
} from './carrinho-service.js';


const lista = document.getElementById('lista-carrinho');

const vazio = document.getElementById('carrinho-vazio');

const cheio = document.getElementById('carrinho-cheio');

const subtotal = document.getElementById('subtotal');

const quantidadeTotal = document.getElementById(
    'quantidade-total'
);

const aviso = document.getElementById('aviso-carrinho');


let produtos = [];


function formatarPreco(centavos) {

    return (centavos / 100).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}


function obterPreco(produto) {

    if (
        produto.precoPromoCentavos !== null &&
        produto.precoPromoCentavos > 0 &&
        produto.precoPromoCentavos < produto.precoCentavos
    ) {

        return produto.precoPromoCentavos;
    }

    return produto.precoCentavos;
}


function buscarProduto(id) {

    for (const produto of produtos) {

        if (produto.id === id) {

            return produto;
        }
    }

    return null;
}


function criarElemento(tag, texto, classe = '') {

    const elemento = document.createElement(tag);

    elemento.textContent = texto;

    elemento.className = classe;

    return elemento;
}


function executarAcao(acao) {

    try {

        acao();

    } catch (erro) {

        aviso.textContent = erro.message;
    }
}


function criarBotao(texto, acao) {

    const botao = document.createElement('button');

    botao.type = 'button';

    botao.textContent = texto;

    botao.addEventListener('click', function() {

        executarAcao(acao);
    });

    return botao;
}

function criarItem(item, produto) {

    const li = document.createElement('li');

    li.className = 'cart-item';


    const remover = criarBotao('Remover', function() {

        removerItem(
            item.produtoId,
            item.tamanho
        );
    });

    remover.className = 'remover-item';


    if (produto === null) {

        const mensagem = criarElemento(
            'p',
            'Produto indisponível.'
        );

        li.appendChild(mensagem);

        li.appendChild(remover);

        return li;
    }


    const img = document.createElement('img');

    img.src = produto.imagem;

    img.alt = produto.nome;


    const info = document.createElement('div');

    info.className = 'cart-item-info';

    const nome = criarElemento(
        'h3',
        produto.nome
    );

    info.appendChild(nome);


    if (item.tamanho !== '') {

        const tamanho = criarElemento(
            'p',
            'Tamanho: ' + item.tamanho
        );

        info.appendChild(tamanho);
    }


    const preco = criarElemento(
        'p',
        formatarPreco(obterPreco(produto)) + ' / unidade'
    );

    info.appendChild(preco);

    const controles = document.createElement('div');

    controles.className = 'cart-quantity';

    const diminuir = criarBotao('-', function() {

        alterarQuantidade(
            item.produtoId,
            item.tamanho,
            item.quantidade - 1
        );
    });

    diminuir.disabled = item.quantidade <= 1;

    diminuir.setAttribute(
        'aria-label',
        'Diminuir quantidade'
    );


    const quantidade = criarElemento(
        'span',
        item.quantidade
    );

    const aumentar = criarBotao('+', function() {

        alterarQuantidade(
            item.produtoId,
            item.tamanho,
            item.quantidade + 1
        );
    });

    aumentar.disabled = item.quantidade >= 10;

    aumentar.setAttribute(
        'aria-label',
        'Aumentar quantidade'
    );


    controles.appendChild(diminuir);

    controles.appendChild(quantidade);

    controles.appendChild(aumentar);


    const valorItem =
        obterPreco(produto) * item.quantidade;


    const totalItem = criarElemento(
        'strong',
        formatarPreco(valorItem),
        'cart-item-total'
    );


    li.appendChild(img);

    li.appendChild(info);

    li.appendChild(controles);

    li.appendChild(totalItem);

    li.appendChild(remover);


    return li;
}


function mostrarCarrinho() {

    const carrinho = obterCarrinho();

    lista.textContent = '';

    aviso.textContent = '';

    let total = 0;

    let indisponiveis = 0;

    if (carrinho.length === 0) {

        vazio.hidden = false;

        cheio.hidden = true;

        subtotal.textContent = formatarPreco(0);

        quantidadeTotal.textContent = 0;

        return;
    }


    vazio.hidden = true;

    cheio.hidden = false;


    for (const item of carrinho) {

        const produto = buscarProduto(item.produtoId);

        const elemento = criarItem(item, produto);

        lista.appendChild(elemento);


        if (produto !== null) {

            const valorItem =
                obterPreco(produto) * item.quantidade;

            total = total + valorItem;

        } else {

            indisponiveis++;
        }
    }


    subtotal.textContent = formatarPreco(total);

    quantidadeTotal.textContent = contarItens();


    if (indisponiveis > 0) {

        aviso.textContent =
            'Remova os produtos indisponíveis. ' +
            'Eles não foram incluídos no subtotal.';
    }
}


async function carregarCarrinho() {

    aviso.textContent = 'Carregando carrinho...';

    try {

        const resposta = await fetch(
            '/api/carrinho/catalogo'
        );

        if (!resposta.ok) {

            throw new Error(
                'Erro ao consultar os produtos.'
            );
        }

        produtos = await resposta.json();

        mostrarCarrinho();


    
        window.addEventListener(
            'carrinhoAtualizado',
            mostrarCarrinho
        );


    
        window.addEventListener(
            'storage',
            mostrarCarrinho
        );

    } catch (erro) {

        console.error(erro);

        aviso.textContent =
            'Não foi possível carregar o carrinho.';
    }
}


carregarCarrinho();