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
    const { codigo, message: mensagem, campos, pedido } = err;
    return res.status(err.status).json({ erro: { codigo, mensagem, ...(campos && { campos }), ...(pedido && { pedido }) } });
  }

  if (err.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json({ erro: { codigo: 'JSON_INVALIDO', mensagem: 'O corpo da requisição não é um JSON válido.' } });
  }

  if (err.type === 'entity.too.large') {
    return res
      .status(413)
      .json({ erro: { codigo: 'CORPO_GRANDE', mensagem: 'O corpo da requisição é grande demais.' } });
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res
      .status(413)
      .json({ erro: { codigo: 'ARQUIVO_GRANDE', mensagem: 'A imagem deve ter no máximo 2 MB.' } });
  }

  console.error(err);
  res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor' } });
}