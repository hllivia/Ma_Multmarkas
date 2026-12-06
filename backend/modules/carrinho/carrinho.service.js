
function gerarErro(status, codigo, mensagem) {

    const erro = new Error(mensagem);

    erro.status = status;
    erro.codigo = codigo;

    throw erro;
}

function inteiroPositivo(valor) {

    return Number.isSafeInteger(valor) && valor > 0;
}


function executarTransacao(db, operacao) {

    db.exec('BEGIN IMMEDIATE');

    try {

        const resultado = operacao();

        db.exec('COMMIT');

        return resultado;

    } catch (erro) {

        db.exec('ROLLBACK');

        throw erro;
    }
}


function obterOuCriarCarrinho(db, usuarioId) {

    db.prepare(`
        INSERT INTO carrinhos (usuarioId)
        VALUES (?)
        ON CONFLICT(usuarioId) DO NOTHING
    `).run(usuarioId);

    const carrinho = db.prepare(`
        SELECT id
        FROM carrinhos
        WHERE usuarioId = ?
    `).get(usuarioId);

    return carrinho.id;
}


function buscarVariacao(db, variacaoId) {

    const variacao = db.prepare(`
        SELECT
            v.id,
            v.estoque,
            p.ativo

        FROM variacoes v

        INNER JOIN produtos p
            ON p.id = v.produtoId

        WHERE v.id = ?
    `).get(variacaoId);

    if (!variacao || variacao.ativo !== 1) {

        gerarErro(
            404,
            'VARIACAO_INDISPONIVEL',
            'Produto ou variação indisponível.'
        );
    }

    return variacao;
}


function validarEstoque(variacao, quantidade) {

    if (quantidade > variacao.estoque) {

        gerarErro(
            409,
            'ESTOQUE_INSUFICIENTE',
            'Quantidade superior ao estoque disponível.'
        );
    }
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


export function listarCarrinho(db, usuarioId) {

    const itens = db.prepare(`
        SELECT
            i.id,
            i.variacaoId,
            i.quantidade,
            v.produtoId,
            v.tamanho,
            v.cor,
            v.estoque,
            p.nome,
            p.imagem,
            p.ativo,
            p.precoCentavos,
            p.precoPromoCentavos

        FROM itens_carrinho i

        INNER JOIN carrinhos c
            ON c.id = i.carrinhoId

        INNER JOIN variacoes v
            ON v.id = i.variacaoId

        INNER JOIN produtos p
            ON p.id = v.produtoId

        WHERE c.usuarioId = ?

        ORDER BY i.id

    `).all(usuarioId);

    let subtotalCentavos = 0;
    let quantidadeTotal = 0;

    for (const item of itens) {

        item.precoUnitarioCentavos = obterPreco(item);

        item.subtotalCentavos =
            item.precoUnitarioCentavos * item.quantidade;

        item.disponivel =
            item.ativo === 1 &&
            item.quantidade <= item.estoque;

        quantidadeTotal =
            quantidadeTotal + item.quantidade;

        if (item.disponivel) {

            subtotalCentavos =
                subtotalCentavos + item.subtotalCentavos;
        }
    }

    return {
        itens: itens,
        quantidadeTotal: quantidadeTotal,
        subtotalCentavos: subtotalCentavos
    };
}


function incluirItem(
    db, carrinhoId, variacaoId, quantidade
) {

    if (
        !inteiroPositivo(variacaoId) ||
        !inteiroPositivo(quantidade)
    ) {

        gerarErro(
            400,
            'DADOS_INVALIDOS',
            'Variação ou quantidade inválida.'
        );
    }

    const variacao = buscarVariacao(db, variacaoId);

    const existente = db.prepare(`
        SELECT id, quantidade
        FROM itens_carrinho
        WHERE carrinhoId = ?
          AND variacaoId = ?
    `).get(carrinhoId, variacaoId);

    let novaQuantidade = quantidade;

    if (existente) {

        novaQuantidade =
            existente.quantidade + quantidade;
    }

    validarEstoque(variacao, novaQuantidade);

    if (existente) {

        db.prepare(`
            UPDATE itens_carrinho
            SET quantidade = ?
            WHERE id = ?
        `).run(novaQuantidade, existente.id);

    } else {

        db.prepare(`
            INSERT INTO itens_carrinho (
                carrinhoId,
                variacaoId,
                quantidade
            )
            VALUES (?, ?, ?)
        `).run(carrinhoId, variacaoId, quantidade);
    }
}


export function adicionarItem(
    db, usuarioId, variacaoId, quantidade
) {

    return executarTransacao(db, function() {

        const carrinhoId =
            obterOuCriarCarrinho(db, usuarioId);

        incluirItem(
            db,
            carrinhoId,
            variacaoId,
            quantidade
        );

        return listarCarrinho(db, usuarioId);
    });
}


function buscarItem(db, usuarioId, itemId) {

    if (!inteiroPositivo(itemId)) {

        gerarErro(
            400,
            'ITEM_INVALIDO',
            'Identificador inválido.'
        );
    }

    const item = db.prepare(`
        SELECT
            i.id,
            i.variacaoId,
            i.quantidade

        FROM itens_carrinho i

        INNER JOIN carrinhos c
            ON c.id = i.carrinhoId

        WHERE i.id = ?
          AND c.usuarioId = ?
    `).get(itemId, usuarioId);

    if (!item) {

        gerarErro(
            404,
            'ITEM_NAO_ENCONTRADO',
            'Item não encontrado no seu carrinho.'
        );
    }

    return item;
}


export function atualizarItem(
    db, usuarioId, itemId, quantidade
) {

    if (!inteiroPositivo(quantidade)) {

        gerarErro(
            400,
            'QUANTIDADE_INVALIDA',
            'Informe uma quantidade inteira positiva.'
        );
    }

    return executarTransacao(db, function() {

        const item = buscarItem(
            db,
            usuarioId,
            itemId
        );

        const variacao = buscarVariacao(
            db,
            item.variacaoId
        );

        validarEstoque(variacao, quantidade);

        db.prepare(`
            UPDATE itens_carrinho
            SET quantidade = ?
            WHERE id = ?
        `).run(quantidade, itemId);

        return listarCarrinho(db, usuarioId);
    });
}


export function excluirItem(db, usuarioId, itemId) {

    return executarTransacao(db, function() {

        buscarItem(db, usuarioId, itemId);

        db.prepare(`
            DELETE FROM itens_carrinho
            WHERE id = ?
        `).run(itemId);

        return listarCarrinho(db, usuarioId);
    });
}


export function mesclarCarrinho(
    db, usuarioId, itens
) {

    if (!Array.isArray(itens) || itens.length > 100) {

        gerarErro(
            400,
            'CARRINHO_INVALIDO',
            'Lista de itens inválida.'
        );
    }

    return executarTransacao(db, function() {

        const carrinhoId =
            obterOuCriarCarrinho(db, usuarioId);

        for (const item of itens) {

            if (!item || typeof item !== 'object') {

                gerarErro(
                    400,
                    'ITEM_INVALIDO',
                    'Item inválido na mesclagem.'
                );
            }

            incluirItem(
                db,
                carrinhoId,
                item.variacaoId,
                item.quantidade
            );
        }

        return listarCarrinho(db, usuarioId);
    });
}