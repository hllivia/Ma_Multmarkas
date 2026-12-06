import { join } from 'node:path';
import express from 'express';
import { db, normalizar } from './db.js';
import {
    criarTabelasCarrinho
} from './modules/carrinho/carrinho.db.js';

import {
    criarRotasCarrinho
} from './modules/carrinho/carrinho.routes.js';

const PORTA = process.env.PORT ?? 3000;
const RAIZ = join(import.meta.dirname, '..');

const app = express();

for (const pasta of ['css', 'img', 'js', 'pages']) {
  app.use(`/${pasta}`, express.static(join(RAIZ, pasta)));
}
app.get('/', (req, res) => res.sendFile(join(RAIZ, 'index.html')));

app.get('/api/busca', (req, res) => {
  const termos = normalizar(req.query.q ?? '').split(/\s+/).filter(Boolean);
  if (termos.length === 0) return res.json([]);

  const filtro = termos.map(() => 'instr(busca, ?) > 0').join(' AND ');
  const produtos = db
    .prepare(`
      SELECT id, nome, tipo, preco, preco_promocional, imagem, pagina
      FROM produtos
      WHERE ${filtro}
      ORDER BY nome
    `)
    .all(...termos);

  res.json(produtos);
});

app.get('/api/carrinho/catalogo', (req, res) => {

    try {

        const colunas = db.prepare(
            'PRAGMA table_info(produtos)'
        ).all();

        let produtos;
        let temCentavos = false;

        for (const coluna of colunas) {

            if (coluna.name === 'precoCentavos') {
                temCentavos = true;
            }
        }

        if (temCentavos) {

            produtos = db.prepare(`
                SELECT id, nome, imagem,
                       precoCentavos,
                       precoPromoCentavos
                FROM produtos
                WHERE ativo = 1
                ORDER BY id
            `).all();

        } else {

            produtos = db.prepare(`
                SELECT id, nome, imagem,

                    CAST(ROUND(preco * 100) AS INTEGER)
                        AS precoCentavos,

                    CAST(ROUND(preco_promocional * 100) AS INTEGER)
                        AS precoPromoCentavos

                FROM produtos
                ORDER BY id
            `).all();
        }

        res.json(produtos);

    } catch (erro) {

        console.error(erro);

        res.status(500).json({
            erro: {
                codigo: 'ERRO_CARRINHO',
                mensagem: 'Erro ao consultar os produtos.'
            }
        });
    }
});

criarTabelasCarrinho(db);
app.use(
    '/api/carrinho',
    criarRotasCarrinho(db, autenticar)
);

app.listen(PORTA, () => console.log(`Rodando em http://localhost:${PORTA}`));

