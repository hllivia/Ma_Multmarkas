const path = require('path');
const express = require('express');
const { db, normalizar } = require('./db');

const app = express();
const raiz = path.join(__dirname, '..');

// Serve só as pastas do site (não a raiz inteira, senão expõe node_modules, .git e o banco)
for (const pasta of ['css', 'img', 'js', 'pages']) {
  app.use('/' + pasta, express.static(path.join(raiz, pasta)));
}
app.get('/', (req, res) => res.sendFile(path.join(raiz, 'index.html')));

// GET /api/busca?q=bolsa luxo
app.get('/api/busca', (req, res) => {
  const palavras = normalizar(req.query.q ?? '').split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return res.json([]);

  // cada palavra precisa aparecer em "busca" (AND), usando ? para evitar SQL injection
  const condicoes = palavras.map(() => 'instr(busca, ?) > 0').join(' AND ');
  const produtos = db
    .prepare(`SELECT id, nome, tipo, preco, preco_promocional, imagem, pagina
              FROM produtos WHERE ${condicoes} ORDER BY nome`)
    .all(...palavras);

  res.json(produtos);
});

app.listen(3000, () => console.log('Rodando em http://localhost:3000'));