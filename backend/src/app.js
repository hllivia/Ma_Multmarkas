import { join } from 'node:path';
import express from 'express';
import { db, normalizar } from './config/banco.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import cors from 'cors';
import { env } from './config/env.js';

const RAIZ = join(import.meta.dirname, '..', '..');

export const app = express();

app.use(cors({ origin: env.frontendOrigin }));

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

app.use('/api', rotaNaoEncontrada);
app.use(tratarErros);