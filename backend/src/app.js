import { join } from 'node:path';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros.js';
import { rotasCatalogo } from './modules/catalogo/rotas.js';
import { rotasConfig } from './modules/config/rotas.js';
import { rotasAdminCatalogo } from './modules/catalogo/admin.rotas.js';
import { rotasAuth } from './modules/auth/rotas.js';
import { rotasUsuarios } from './modules/usuarios/rotas.js';
import { rotasContato } from './modules/contato/rotas.js';

const RAIZ = join(import.meta.dirname, '..', '..');

export const app = express();

app.use(cors({ origin: env.frontendOrigin }));
app.use(express.json());

for (const pasta of ['css', 'img', 'js', 'pages', 'uploads']) {
  app.use(`/${pasta}`, express.static(join(RAIZ, pasta)));
}
app.get('/', (req, res) => res.sendFile(join(RAIZ, 'index.html')));

app.use('/api', rotasCatalogo);
app.use('/api', rotasConfig);
app.use('/api', rotasAdminCatalogo);
app.use('/api', rotasAuth);
app.use('/api', rotasUsuarios);
app.use('/api', rotasContato);

app.use('/api', rotaNaoEncontrada);
app.use(tratarErros);