import { app } from './app.js';
import { env } from './config/env.js';
import { inicializarCatalogo } from './modules/catalogo/seed.js';

inicializarCatalogo();

app.listen(env.porta, () => console.log(`Rodando em http://localhost:${env.porta}`));