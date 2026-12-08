const CHAVE_CARRINHO = 'ma_carrinho_visitante_v1';

export function obterCarrinho() {

    const dados = localStorage.getItem(CHAVE_CARRINHO);

    if (dados === null) {
        return [];
    }

    const carrinho = JSON.parse(dados);

    if (!Array.isArray(carrinho)) {
        throw new Error('Dados do carrinho inválidos.');
    }

    return carrinho;
}

export function salvarCarrinho(carrinho) {

    localStorage.setItem(
        CHAVE_CARRINHO,
        JSON.stringify(carrinho)
    );

    window.dispatchEvent(
        new Event('carrinhoAtualizado')
    );
}

export function adicionarAoCarrinho(
    produtoId, tamanho, quantidade
) {

    if (
        !Number.isInteger(produtoId) ||
        produtoId <= 0
    ) {
        throw new Error('Produto inválido.');
    }

    if (
        !Number.isInteger(quantidade) ||
        quantidade < 1 ||
        quantidade > 10
    ) {
        throw new Error('Quantidade inválida.');
    }

    const carrinho = obterCarrinho();

    for (const item of carrinho) {

        if (
            item.produtoId === produtoId &&
            item.tamanho === tamanho
        ) {

            const novaQuantidade =
                item.quantidade + quantidade;

            if (novaQuantidade > 10) {

                throw new Error(
                    'Limite de 10 unidades por item.'
                );
            }

            item.quantidade = novaQuantidade;

            salvarCarrinho(carrinho);

            return;
        }
    }

    const novoItem = {
        produtoId: produtoId,
        tamanho: tamanho,
        quantidade: quantidade
    };

    carrinho.push(novoItem);

    salvarCarrinho(carrinho);
}

export function alterarQuantidade(
    produtoId, tamanho, quantidade
) {

    if (
        !Number.isInteger(quantidade) ||
        quantidade < 1 ||
        quantidade > 10
    ) {
        throw new Error('Quantidade inválida.');
    }

    const carrinho = obterCarrinho();

    for (const item of carrinho) {

        if (
            item.produtoId === produtoId &&
            item.tamanho === tamanho
        ) {

            item.quantidade = quantidade;

            salvarCarrinho(carrinho);

            return;
        }
    }

    throw new Error('Produto não encontrado.');
}

export function removerItem(produtoId, tamanho) {

    const carrinho = obterCarrinho();

    const novoCarrinho = [];

    for (const item of carrinho) {

        if (
            item.produtoId !== produtoId ||
            item.tamanho !== tamanho
        ) {

            novoCarrinho.push(item);
        }
    }

    salvarCarrinho(novoCarrinho);
}


export function contarItens() {

    const carrinho = obterCarrinho();

    let total = 0;

    for (const item of carrinho) {

        total = total + item.quantidade;
    }

    return total;
}

export function limparCarrinho() {

    localStorage.removeItem(CHAVE_CARRINHO);

    window.dispatchEvent(
        new Event('carrinhoAtualizado')
    );
}