import { join } from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import { rotasCatalogo } from './modules/catalogo/rotas.js';
import { rotasConfig } from './modules/config/rotas.js';
import { rotasAdminCatalogo } from './modules/catalogo/admin.rotas.js';
import { rotasAuth } from './modules/auth/rotas.js';
import { rotasUsuarios } from './modules/usuarios/rotas.js';
import { rotasContato } from './modules/contato/rotas.js';
import { rotasCarrinho } from './modules/carrinho/rotas.js';
import { rotasPedidos } from './modules/pedidos/rotas.js';
import { rotasAdminPedidos } from './modules/pedidos/admin.rotas.js';

const RAIZ = join(import.meta.dirname, '..', '..');

export const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: env.urlBase }));
app.use(express.json());

for (const pasta of ['css', 'img', 'js', 'pages', 'uploads']) {
  app.use(`/${pasta}`, express.static(join(RAIZ, pasta)));
}
app.get(['/', '/index.html'], (req, res) => res.sendFile(join(RAIZ, 'index.html')));

app.use('/api', rotasCatalogo);
app.use('/api', rotasConfig);
app.use('/api', rotasAdminCatalogo);
app.use('/api', rotasAuth);
app.use('/api', rotasUsuarios);
app.use('/api', rotasContato);
app.use('/api', rotasCarrinho);
app.use('/api', rotasPedidos);
app.use('/api', rotasAdminPedidos);

app.use('/api', rotaNaoEncontrada);
app.use(tratarErros);