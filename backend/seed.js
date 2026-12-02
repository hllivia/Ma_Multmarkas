import { db, cadastrarProdutos } from './db.js';

console.log(`Produtos cadastrados: ${cadastrarProdutos()}`);
db.close();
