# MA MultMarkas Store

Site de loja de moda (masculino, feminino, acessórios e esportes) com busca dinâmica de produtos.

## Tecnologias

- HTML e CSS
- JavaScript (front-end)
- Node.js com Express
- SQLite (better-sqlite3)

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) instalado.

```bash
npm install
node backend/seed.js
npm start
```

Depois, abra http://localhost:3000 no navegador.

O comando `node backend/seed.js` cria o banco de dados e cadastra os produtos. Só precisa rodar na primeira vez, ou quando quiser restaurar os produtos.

## Estrutura

```
backend/
  db.js        conexão com o SQLite e criação da tabela
  seed.js      cadastra os produtos no banco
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