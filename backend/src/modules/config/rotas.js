import { Router } from 'express';
import { obterConfig } from './repositorio.js';

export const rotasConfig = Router();

rotasConfig.get('/config', (req, res) => {
  res.json(obterConfig());
});