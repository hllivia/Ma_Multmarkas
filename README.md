# MA MultMarkas Store

Site de loja de moda (masculino, feminino, acessórios e esportes) com busca dinâmica de produtos.

## Tecnologias

- HTML e CSS
- JavaScript (front-end)
- Node.js com Express
- SQLite (módulo nativo `node:sqlite`)

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) 24 ou mais recente.

```bash
npm install
npm run dev
```

Depois, abra http://localhost:3000 no navegador.

- `npm run dev` inicia o servidor e o reinicia automaticamente ao salvar arquivos do backend.
- `npm start` inicia o servidor sem reinício automático.
- Na primeira execução o banco (`backend/loja.db`) é criado e os produtos são cadastrados automaticamente.
- `npm run seed` restaura a lista de produtos original.

## Estrutura

```
backend/
  db.js        conexão com o SQLite, tabela e lista de produtos
  seed.js      restaura a lista original de produtos (npm run seed)
  server.js    servidor Express e rota da API
css/           estilos
img/           imagens
js/busca.js    busca de produtos no front-end
pages/         páginas do site
index.html     página inicial
```

## Busca de produtos

1. O usuário digita na caixa de busca e é levado para `/pages/busca.html?q=termo`.
2. O `js/busca.js` chama a API `GET /api/busca?q=termo`.
3. O servidor consulta o SQLite e devolve os produtos em JSON.
4. O front-end mostra os resultados na página.

A busca ignora maiúsculas e acentos ("macacao" encontra "Macacão") e aceita várias palavras ("bolsa luxo").

## API

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/busca?q=termo` | Retorna os produtos que contêm todas as palavras buscadas |