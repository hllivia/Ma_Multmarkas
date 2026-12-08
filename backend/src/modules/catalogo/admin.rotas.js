import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { autenticar, exigirAdmin } from '../../middlewares/auth.js';
import { ErroHttp } from '../../middlewares/erros.js';
import {
  adicionarImagem,
  atualizarEstoque,
  atualizarProduto,
  criarCategoria,
  criarProduto,
  criarVariacao,
  listarProdutosAdmin,
  desativarProduto,
  removerCategoria,
  renomearCategoria,
} from './admin.repositorio.js';
import { inteiroPositivo } from './rotas.js';

const PASTA_UPLOADS = join(import.meta.dirname, '..', '..', '..', '..', 'uploads');
mkdirSync(PASTA_UPLOADS, { recursive: true });

const EXTENSOES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  storage: multer.diskStorage({
    destination: PASTA_UPLOADS,
    filename: (req, file, cb) => cb(null, `${randomUUID()}${EXTENSOES[file.mimetype]}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (EXTENSOES[file.mimetype]) return cb(null, true);
    cb(new ErroHttp(400, 'ARQUIVO_INVALIDO', 'Envie uma imagem JPG, PNG ou WEBP.'));
  },
});

const idDaRota = (req) => inteiroPositivo(req.params.id, 'id');

export const rotasAdminCatalogo = Router();

rotasAdminCatalogo.use('/admin', autenticar, exigirAdmin);

// Produtos
rotasAdminCatalogo.get('/admin/produtos', (req, res) => {
  const itens = listarProdutosAdmin();
  res.json({ itens, total: itens.length });
});

rotasAdminCatalogo.post('/admin/produtos', (req, res) => {
  res.status(201).json(criarProduto(req.body));
});

rotasAdminCatalogo.put('/admin/produtos/:id', (req, res) => {
  res.json(atualizarProduto(idDaRota(req), req.body));
});

rotasAdminCatalogo.delete('/admin/produtos/:id', (req, res) => {
  desativarProduto(idDaRota(req));
  res.status(204).end();
});

// Variações (tamanhos e estoque)
rotasAdminCatalogo.post('/admin/produtos/:id/variacoes', (req, res) => {
  res.status(201).json(criarVariacao(idDaRota(req), req.body));
});

rotasAdminCatalogo.put('/admin/variacoes/:id', (req, res) => {
  res.json(atualizarEstoque(idDaRota(req), req.body));
});

// Imagens
rotasAdminCatalogo.post('/admin/uploads', upload.single('imagem'), (req, res) => {
  if (!req.file) {
    throw new ErroHttp(400, 'ARQUIVO_AUSENTE', 'Envie o arquivo no campo "imagem".');
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

rotasAdminCatalogo.post('/admin/produtos/:id/imagens', (req, res) => {
  res.status(201).json(adicionarImagem(idDaRota(req), req.body));
});

// Categorias
rotasAdminCatalogo.post('/admin/categorias', (req, res) => {
  res.status(201).json(criarCategoria(req.body));
});

rotasAdminCatalogo.put('/admin/categorias/:id', (req, res) => {
  res.json(renomearCategoria(idDaRota(req), req.body));
});

rotasAdminCatalogo.delete('/admin/categorias/:id', (req, res) => {
  removerCategoria(idDaRota(req));
  res.status(204).end();
});