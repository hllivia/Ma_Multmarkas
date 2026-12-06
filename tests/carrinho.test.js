import express from 'express';
import request from 'supertest';

import { DatabaseSync } from 'node:sqlite';

import {
    beforeEach,
    afterEach,
    test,
    expect
} from '@jest/globals';

import {
    criarTabelasCarrinho
} from '../backend/modules/carrinho/carrinho.db.js';

import {
    criarRotasCarrinho
} from '../backend/modules/carrinho/carrinho.routes.js';

import {
    prepararItensMesclagem
} from '../js/carrinho-api.js';


let db;
let app;


// Prepara um banco novo antes de cada teste
beforeEach(() => {

    db = new DatabaseSync(':memory:');

    db.exec(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE usuarios (
            id INTEGER PRIMARY KEY,
            nome TEXT
        );

        CREATE TABLE produtos (
            id INTEGER PRIMARY KEY,
            nome TEXT,
            imagem TEXT,
            precoCentavos INTEGER NOT NULL,
            precoPromoCentavos INTEGER,
            ativo INTEGER NOT NULL
        );

        CREATE TABLE variacoes (
            id INTEGER PRIMARY KEY,
            produtoId INTEGER NOT NULL,
            tamanho TEXT,
            cor TEXT,
            estoque INTEGER NOT NULL,

            FOREIGN KEY (produtoId)
                REFERENCES produtos(id)
        );


        INSERT INTO usuarios
        VALUES (1, 'Cliente de teste 1');

        INSERT INTO usuarios
        VALUES (2, 'Cliente de teste 2');


        INSERT INTO produtos
        VALUES (
            1, 'Camiseta', '/img/blusa_feminina.jpg',
            6000, NULL, 1
        );

        INSERT INTO produtos
        VALUES (
            2, 'Macacão', '/img/macacao.jpg',
            12090, 7990, 1
        );


        INSERT INTO variacoes
        VALUES (101, 1, 'M', 'Branca', 8);

        INSERT INTO variacoes
        VALUES (102, 2, 'G', 'Azul', 5);
    `);


    criarTabelasCarrinho(db);


    // Autenticação simulada APENAS para os testes
    function autenticarTeste(req, res, next) {

        const id = Number(req.headers['x-usuario-teste']);

        if (id !== 1 && id !== 2) {

            return res.status(401).json({
                erro: {
                    codigo: 'NAO_AUTENTICADO',
                    mensagem: 'Usuário não autenticado.'
                }
            });
        }

        req.usuario = { id: id };

        next();
    }


    app = express();

    app.use(
        '/api/carrinho',
        criarRotasCarrinho(db, autenticarTeste)
    );
});


// Fecha o banco após cada teste
afterEach(() => {

    db.close();
});


// Função auxiliar para adicionar produtos
function adicionar(variacaoId, quantidade, usuario = 1) {

    return request(app)
        .post('/api/carrinho/itens')
        .set('x-usuario-teste', String(usuario))
        .send({
            variacaoId: variacaoId,
            quantidade: quantidade
        });
}


// TESTE 1 - Consultar carrinho vazio
test('Deve consultar um carrinho vazio', async () => {

    const resposta = await request(app)
        .get('/api/carrinho')
        .set('x-usuario-teste', '1');

    expect(resposta.status).toBe(200);

    expect(resposta.body.itens).toHaveLength(0);

    expect(resposta.body.subtotalCentavos).toBe(0);
});


// TESTE 2 - Adicionar produtos
test('Deve adicionar duas camisetas', async () => {

    const resposta = await adicionar(101, 2);

    expect(resposta.status).toBe(200);

    expect(resposta.body.itens).toHaveLength(1);

    expect(resposta.body.quantidadeTotal).toBe(2);

    expect(resposta.body.subtotalCentavos).toBe(12000);
});


// TESTE 3 - Evitar duplicação de itens
test('Deve somar variações iguais', async () => {

    await adicionar(101, 2);

    const resposta = await adicionar(101, 1);

    expect(resposta.status).toBe(200);

    expect(resposta.body.itens).toHaveLength(1);

    expect(resposta.body.quantidadeTotal).toBe(3);
});


// TESTE 4 - Validar estoque
test('Deve impedir quantidade acima do estoque', async () => {

    const resposta = await adicionar(101, 9);

    expect(resposta.status).toBe(409);

    expect(resposta.body.erro.codigo)
        .toBe('ESTOQUE_INSUFICIENTE');
});


// TESTE 5 - Validar quantidade negativa
test('Deve impedir quantidade negativa', async () => {

    const resposta = await adicionar(101, -1);

    expect(resposta.status).toBe(400);
});


// TESTE 6 - Aplicar preço promocional
test('Deve utilizar o preço promocional', async () => {

    const resposta = await adicionar(102, 2);

    expect(resposta.status).toBe(200);

    expect(resposta.body.subtotalCentavos).toBe(15980);
});


// TESTE 7 - Alterar quantidade
test('Deve alterar a quantidade', async () => {

    const inicial = await adicionar(101, 2);

    const id = inicial.body.itens[0].id;

    const resposta = await request(app)
        .patch('/api/carrinho/itens/' + id)
        .set('x-usuario-teste', '1')
        .send({ quantidade: 3 });

    expect(resposta.status).toBe(200);

    expect(resposta.body.quantidadeTotal).toBe(3);

    expect(resposta.body.subtotalCentavos).toBe(18000);
});


// TESTE 8 - Remover produto
test('Deve remover um item', async () => {

    const inicial = await adicionar(101, 2);

    const id = inicial.body.itens[0].id;

    const resposta = await request(app)
        .delete('/api/carrinho/itens/' + id)
        .set('x-usuario-teste', '1');

    expect(resposta.status).toBe(200);

    expect(resposta.body.itens).toHaveLength(0);
});


// TESTE 9 - Verificar autenticação
test('Deve impedir acesso sem autenticação', async () => {

    const resposta = await request(app)
        .get('/api/carrinho');

    expect(resposta.status).toBe(401);
});


// TESTE 10 - Proteger carrinhos de outros usuários
test('Não deve excluir itens de outro usuário', async () => {

    const inicial = await adicionar(101, 2, 1);

    const id = inicial.body.itens[0].id;

    const resposta = await request(app)
        .delete('/api/carrinho/itens/' + id)
        .set('x-usuario-teste', '2');

    expect(resposta.status).toBe(404);
});


// TESTE 11 - Mesclar carrinhos
test('Deve mesclar o carrinho visitante', async () => {

    await adicionar(101, 2);

    const resposta = await request(app)
        .post('/api/carrinho/mesclar')
        .set('x-usuario-teste', '1')
        .send({
            itens: [
                {
                    variacaoId: 101,
                    quantidade: 1
                },
                {
                    variacaoId: 102,
                    quantidade: 1
                }
            ]
        });

    expect(resposta.status).toBe(200);

    expect(resposta.body.quantidadeTotal).toBe(4);

    expect(resposta.body.subtotalCentavos).toBe(25990);
});


// TESTE 12 - Desfazer mesclagem inválida
test('Deve desfazer uma mesclagem inválida', async () => {

    await adicionar(101, 2);

    const resposta = await request(app)
        .post('/api/carrinho/mesclar')
        .set('x-usuario-teste', '1')
        .send({
            itens: [
                {
                    variacaoId: 101,
                    quantidade: 1
                },
                {
                    variacaoId: 102,
                    quantidade: 10
                }
            ]
        });

    expect(resposta.status).toBe(409);


    const consulta = await request(app)
        .get('/api/carrinho')
        .set('x-usuario-teste', '1');

    expect(consulta.body.quantidadeTotal).toBe(2);

    expect(consulta.body.itens).toHaveLength(1);

    expect(consulta.body.subtotalCentavos).toBe(12000);
});


// TESTE 13 - Converter produto e tamanho em variacaoId
test('Deve converter produto e tamanho em variacaoId', async () => {

    const carrinhoVisitante = [
        {
            produtoId: 1,
            tamanho: 'M',
            quantidade: 2
        }
    ];

    async function buscarDetalheTeste(id) {

        return {
            id: id,
            nome: 'Camiseta',

            variacoes: [
                {
                    id: 101,
                    tamanho: 'P',
                    estoque: 5
                },
                {
                    id: 102,
                    tamanho: 'M',
                    estoque: 8
                }
            ]
        };
    }

    const resultado = await prepararItensMesclagem(
        carrinhoVisitante,
        buscarDetalheTeste
    );

    expect(resultado).toEqual([
        {
            variacaoId: 102,
            quantidade: 2
        }
    ]);
});


// TESTE 14 - Impedir seleção de variação ambígua
test('Não deve escolher uma variacao ambigua', async () => {

    const carrinhoVisitante = [
        {
            produtoId: 1,
            tamanho: 'M',
            quantidade: 2
        }
    ];

    async function buscarDetalheTeste(id) {

        return {
            id: id,
            nome: 'Camiseta',

            variacoes: [
                {
                    id: 102,
                    tamanho: 'M',
                    cor: 'Branca'
                },
                {
                    id: 103,
                    tamanho: 'M',
                    cor: 'Preta'
                }
            ]
        };
    }

    await expect(
        prepararItensMesclagem(
            carrinhoVisitante,
            buscarDetalheTeste
        )
    ).rejects.toThrow(
        'Não foi possível identificar a variação'
    );
});