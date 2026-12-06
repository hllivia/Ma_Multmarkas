import {
    adicionarAoCarrinho,
    contarItens
} from './carrinho-service.js';

function atualizarContador() {

    const links = document.querySelectorAll(
        'a[aria-label="Carrinho"]'
    );

    for (const link of links) {

        const texto = link.querySelector('span');

        if (texto !== null) {

            texto.textContent =
                'Carrinho (' + contarItens() + ')';
        }
    }
}

function adicionarProduto(evento) {

    evento.preventDefault();

    const formulario = evento.currentTarget;

    const campoProduto = formulario.querySelector(
        '[name="produto"]'
    );

    const campoQuantidade = formulario.querySelector(
        '[name="quantidade"]'
    );

    const campoTamanho = formulario.querySelector(
        '[name="tamanho"]:checked'
    );

    const produtoId = Number(campoProduto.value);

    const quantidade = Number(campoQuantidade.value);

    let tamanho = '';

    if (campoTamanho !== null) {

        tamanho = campoTamanho.value;

    } else if (
        formulario.querySelector('[name="tamanho"]') !== null
    ) {

        alert('Selecione um tamanho.');

        return;
    }

    try {

        adicionarAoCarrinho(
            produtoId,
            tamanho,
            quantidade
        );

        window.location.href = '/pages/carrinho.html';

    } catch (erro) {

        alert(erro.message);
    }
}

const formularios = document.querySelectorAll(
    '.modal-form'
);

for (const formulario of formularios) {

    formulario.addEventListener(
        'submit',
        adicionarProduto
    );
}

window.addEventListener(
    'carrinhoAtualizado',
    atualizarContador
);

window.addEventListener(
    'storage',
    atualizarContador
);

atualizarContador();