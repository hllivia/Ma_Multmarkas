const URL_CARRINHO = '/api/carrinho';


// Realizar requisições ao backend
async function requisicao(caminho, metodo, token, dados) {

    if (!token) {
        throw new Error('Usuário não autenticado.');
    }

    const opcoes = {
        method: metodo,

        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
        }
    };

    if (dados !== undefined) {

        opcoes.body = JSON.stringify(dados);
    }

    const resposta = await fetch(
        URL_CARRINHO + caminho,
        opcoes
    );

    const resultado = await resposta.json();

    if (!resposta.ok) {

        if (resultado.erro) {

            throw new Error(
                resultado.erro.mensagem
            );
        }

        throw new Error(
            'Erro na comunicação com o servidor.'
        );
    }

    return resultado;
}


// GET - Consultar carrinho
export async function consultarCarrinhoServidor(token) {

    return await requisicao(
        '',
        'GET',
        token
    );
}


// POST - Adicionar produto
export async function adicionarItemServidor(
    token, variacaoId, quantidade
) {

    return await requisicao(
        '/itens',
        'POST',
        token,
        {
            variacaoId: variacaoId,
            quantidade: quantidade
        }
    );
}


// PATCH - Alterar quantidade
export async function alterarItemServidor(
    token, itemId, quantidade
) {

    return await requisicao(
        '/itens/' + itemId,
        'PATCH',
        token,
        {
            quantidade: quantidade
        }
    );
}


// DELETE - Remover item
export async function removerItemServidor(
    token, itemId
) {

    return await requisicao(
        '/itens/' + itemId,
        'DELETE',
        token
    );
}


// POST - Mesclar carrinhos
export async function mesclarCarrinhoServidor(
    token, itens
) {

    return await requisicao(
        '/mesclar',
        'POST',
        token,
        {
            itens: itens
        }
    );
}


// Converter produtos antigos para IDs de variacoes
export async function prepararItensMesclagem(
    carrinhoVisitante,
    buscarDetalheProduto
) {

    const itens = [];

    for (const item of carrinhoVisitante) {

        const produto = await buscarDetalheProduto(
            item.produtoId
        );

        if (!produto || !Array.isArray(produto.variacoes)) {

            throw new Error(
                'Variações do produto não encontradas.'
            );
        }

        const variacoesEncontradas = [];

        for (const variacao of produto.variacoes) {

            const tamanho = variacao.tamanho || '';

            if (tamanho === item.tamanho) {

                variacoesEncontradas.push(variacao);
            }
        }

        if (variacoesEncontradas.length !== 1) {

            throw new Error(
                'Não foi possível identificar a variação de ' +
                produto.nome + '. Selecione o produto novamente.'
            );
        }

        const variacao = variacoesEncontradas[0];

        if (
            !Number.isSafeInteger(variacao.id) ||
            variacao.id <= 0
        ) {

            throw new Error(
                'Identificador de variação inválido.'
            );
        }

        itens.push({
            variacaoId: variacao.id,
            quantidade: item.quantidade
        });
    }

    return itens;
}