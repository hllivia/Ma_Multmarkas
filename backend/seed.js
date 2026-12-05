import { db, cadastrarProdutos } from './src/config/banco.js';

console.log(`Produtos cadastrados: ${cadastrarProdutos()}`);
db.close();
