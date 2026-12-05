export class ErroHttp extends Error {
  constructor(status, codigo, mensagem) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

export function rotaNaoEncontrada(req, res, next) {
  next(new ErroHttp(404, 'ROTA_NAO_ENCONTRADA', `Rota ${req.method} ${req.originalUrl} não encontrada`));
}

export function tratarErros(err, req, res, next) {
  if (err instanceof ErroHttp) {
    return res.status(err.status).json({ erro: { codigo: err.codigo, mensagem: err.message } });
  }

  console.error(err);
  res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor' } });
}