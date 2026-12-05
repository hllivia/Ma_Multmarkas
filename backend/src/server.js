import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.porta, () => console.log(`Rodando em http://localhost:${env.porta}`));