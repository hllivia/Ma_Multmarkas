import { db } from '../../config/banco.js';

export const STATUS_PEDIDO = ['aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado'];

export function criarTabelasPedidos() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pedidos (
      id INTEGER PRIMARY KEY,
      usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
      status TEXT NOT NULL DEFAULT 'aguardando_pagamento'
        CHECK (status IN ('aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado')),
      endereco TEXT NOT NULL,
      subtotal_centavos INTEGER NOT NULL,
      frete_centavos INTEGER NOT NULL,
      total_centavos INTEGER NOT NULL,
      forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('cartao', 'pix')),
      parcelas INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL DEFAULT (datetime('now')),
      atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pedidos_usuario ON pedidos(usuario_id);

    CREATE TABLE IF NOT EXISTS itens_pedido (
      id INTEGER PRIMARY KEY,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
      variacao_id INTEGER NOT NULL,
      produto_id INTEGER NOT NULL,
      nome TEXT NOT NULL,
      imagem TEXT NOT NULL,
      tamanho TEXT NOT NULL,
      cor TEXT,
      quantidade INTEGER NOT NULL CHECK (quantidade > 0),
      preco_unitario_centavos INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_itens_pedido_pedido ON itens_pedido(pedido_id);

    CREATE TABLE IF NOT EXISTS pagamentos (
      id INTEGER PRIMARY KEY,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
      metodo TEXT NOT NULL CHECK (metodo IN ('cartao', 'pix')),
      status TEXT NOT NULL CHECK (status IN ('aprovado', 'recusado', 'pendente')),
      ultimos4 TEXT,
      codigo_pix TEXT,
      criado_em TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pagamentos_pedido ON pagamentos(pedido_id);
  `);
}
