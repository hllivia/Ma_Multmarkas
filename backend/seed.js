import { db } from './src/config/banco.js';
import { criarTabelasCarrinho } from './src/modules/carrinho/schema.js';
import { reiniciarCatalogo } from './src/modules/catalogo/seed.js';
import { criarTabelasUsuarios } from './src/modules/usuarios/schema.js';

criarTabelasUsuarios();
criarTabelasCarrinho();
db.exec('DELETE FROM itens_carrinho');

console.log(`Produtos cadastrados: ${reiniciarCatalogo()}`);
db.close();
