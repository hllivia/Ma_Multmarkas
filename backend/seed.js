import { db } from './src/config/banco.js';
import { reiniciarCatalogo } from './src/modules/catalogo/seed.js';

console.log(`Produtos cadastrados: ${reiniciarCatalogo()}`);
db.close();