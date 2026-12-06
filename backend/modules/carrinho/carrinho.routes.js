import express from 'express';

import {
    listarCarrinho,
    adicionarItem,
    atualizarItem,
    excluirItem,
    mesclarCarrinho
} from './carrinho.service.js';


function responderErro(res, erro) {

    if (erro.status && erro.codigo) {

        return res.status(erro.status).json({
            erro: {
                codigo: erro.codigo,
                mensagem: erro.message
            }
        });
    }

    console.error(erro);

    return res.status(500).json({
        erro: {
            codigo: 'ERRO_INTERNO',
            mensagem: 'Erro interno do servidor.'
        }
    });
}


export function criarRotasCarrinho(db, autenticar) {

    const router = express.Router();


    router.use(autenticar);

    router.use(express.json());


    router.get('/', (req, res) => {

        try {

            const usuarioId = req.usuario.id;

            const carrinho =
                listarCarrinho(db, usuarioId);

            res.json(carrinho);

        } catch (erro) {

            responderErro(res, erro);
        }
    });


    router.post('/itens', (req, res) => {

        try {

            const usuarioId = req.usuario.id;

            const { variacaoId, quantidade } =
                req.body || {};

            const carrinho = adicionarItem(
                db,
                usuarioId,
                variacaoId,
                quantidade
            );

            res.status(200).json(carrinho);

        } catch (erro) {

            responderErro(res, erro);
        }
    });


    router.patch('/itens/:id', (req, res) => {

        try {

            const usuarioId = req.usuario.id;

            const itemId = Number(req.params.id);

            const { quantidade } = req.body || {};

            const carrinho = atualizarItem(
                db,
                usuarioId,
                itemId,
                quantidade
            );

            res.json(carrinho);

        } catch (erro) {

            responderErro(res, erro);
        }
    });


    router.delete('/itens/:id', (req, res) => {

        try {

            const usuarioId = req.usuario.id;

            const itemId = Number(req.params.id);

            const carrinho = excluirItem(
                db,
                usuarioId,
                itemId
            );

            res.json(carrinho);

        } catch (erro) {

            responderErro(res, erro);
        }
    });


    router.post('/mesclar', (req, res) => {

        try {

            const usuarioId = req.usuario.id;

            const { itens } = req.body || {};

            const carrinho = mesclarCarrinho(
                db,
                usuarioId,
                itens
            );

            res.json(carrinho);

        } catch (erro) {

            responderErro(res, erro);
        }
    });


    router.use((erro, req, res, next) => {

        if (erro.type === 'entity.parse.failed') {

            return res.status(400).json({
                erro: {
                    codigo: 'JSON_INVALIDO',
                    mensagem: 'Formato JSON inválido.'
                }
            });
        }

        responderErro(res, erro);
    });


    return router;
}