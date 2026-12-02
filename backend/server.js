const path = require('path');
const express = require('express');
const { db, normalizar } = require('./db');
const { semearSeVazio } = require('./seed');

const PORTA = process.env.PORT || 3000;
const RAIZ = path.join(__dirname, '..');
const PASTAS_PUBLICAS = ['css', 'img', 'js', 'pages'];

semearSeVazio();

const app = express();

for (const pasta of PASTAS_PUBLICAS) {
  app.use(`/${pasta}`, express.static(path.join(RAIZ, pasta)));
}

app.get('/', (req, res) => res.sendFile(path.join(RAIZ, 'index.html')));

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

app.listen(PORTA, () => console.log(`Rodando em http://localhost:${PORTA}`));
