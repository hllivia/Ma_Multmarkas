import { app } from './app.js';
import { env } from './config/env.js';
import { inicializarCatalogo } from './modules/catalogo/seed.js';
import { inicializarConfig } from './modules/config/repositorio.js';
import { criarTabelasCarrinho } from './modules/carrinho/schema.js';
import { criarTabelasContato } from './modules/contato/schema.js';
import { criarTabelasPedidos } from './modules/pedidos/schema.js';
import { inicializarUsuarios } from './modules/usuarios/seed.js';

await inicializarUsuarios();
inicializarCatalogo();
inicializarConfig();
criarTabelasContato();
criarTabelasCarrinho();
criarTabelasPedidos();

app.listen(env.porta, () => console.log(`Rodando em http://localhost:${env.porta}`));
