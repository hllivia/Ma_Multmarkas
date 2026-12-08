# API de Frete, Pedidos e Pagamento simulado (módulos pedidos e pagamentos, Dev 3)

Todas as rotas exigem login. Valores em centavos. **Pagamento simulado**: nenhum gateway real,
nenhuma cobrança e nenhum dado real de cartão (só o nome e os 4 últimos dígitos).

## Fluxo

1. `POST /api/frete/calcular` com o endereço escolhido (mostra o frete no checkout).
2. `POST /api/pedidos` cria o pedido a partir do carrinho (congela preços, frete e endereço) e esvazia o carrinho.
   O estoque **não** é baixado ainda.
3. Cartão: `POST /api/pedidos/:id/pagar`. Pix: o pedido já nasce com `pagamento.codigoPix`; o botão
   "Simular pagamento" chama `POST /api/pedidos/:id/simular-pix`.
4. Ao aprovar, o pedido vira `pago` e o estoque é baixado (de novo conferido; se acabou, 409 e o pedido segue aguardando).

O serviço de pagamento fica isolado em `modules/pagamentos/pagamentoFake.js`
(`processarCartao`, `gerarCodigoPix`), para ser trocado por um gateway real no futuro.

## Frete (`modules/pedidos/frete.js`)

| Destino | Valor |
|---------|-------|
| Salgueiro/PE (entrega local) | grátis |
| Outras cidades de PE | R$ 15,00 |
| Demais estados do Nordeste | R$ 25,00 |
| Outras regiões | R$ 35,00 |

## POST /api/frete/calcular

Corpo: `{ "enderecoId": 1 }` (endereço do próprio cliente). Resposta 200:
`{ "freteCentavos": 0, "gratis": true, "prazoDias": 1, "descricao": "Entrega local grátis" }`

## POST /api/pedidos

Corpo: `{ "enderecoId": 1, "formaPagamento": "cartao" | "pix", "parcelas": 1 }`
(`parcelas` de 1 a 6, só vale para cartão).

Resposta 201 (Pedido):

```json
{
  "id": 1, "status": "aguardando_pagamento",
  "subtotalCentavos": 19990, "freteCentavos": 0, "totalCentavos": 19990,
  "formaPagamento": "cartao", "parcelas": 3, "valorParcelaCentavos": 6664,
  "endereco": { "id": 1, "cep": "56000000", "rua": "...", "numero": "70A", "complemento": null,
                "bairro": "Centro", "cidade": "Salgueiro", "uf": "PE", "principal": true },
  "itens": [{ "produtoId": 1, "variacaoId": 2, "nome": "...", "imagem": "...", "tamanho": "M", "cor": null,
              "quantidade": 2, "precoUnitarioCentavos": 6000, "subtotalCentavos": 12000 }],
  "pagamento": null,
  "criadoEm": "2026-12-08 10:00:00", "atualizadoEm": "2026-12-08 10:00:00"
}
```

`status`: `aguardando_pagamento`, `pago`, `enviado`, `entregue` ou `cancelado`.
`pagamento` é `null` até a primeira tentativa de cartão; no Pix já vem
`{ "metodo": "pix", "status": "pendente", "ultimos4": null, "codigoPix": "PIX-FAKE-..." }`.

Erros: 400 `DADOS_INVALIDOS`, 404 `ENDERECO_NAO_ENCONTRADO`, 409 `CARRINHO_VAZIO`,
409 `ITENS_INDISPONIVEIS`.

## POST /api/pedidos/:id/pagar (cartão)

Corpo: `{ "titular": "Maria Silva", "ultimos4": "4242" }`. Regra de teste: **final `0000` é recusado**.

- Aprovado: 200 com o Pedido `pago`.
- Recusado: 402 `PAGAMENTO_RECUSADO`; o erro traz `pedido` (continua `aguardando_pagamento`, pode tentar de novo).

Outros erros: 400 `DADOS_INVALIDOS`, 404 `PEDIDO_NAO_ENCONTRADO`, 409 `PEDIDO_NAO_PAGAVEL`,
409 `FORMA_PAGAMENTO_INCORRETA`, 409 `ESTOQUE_INSUFICIENTE`.

## POST /api/pedidos/:id/simular-pix

Sem corpo. Aprova o pagamento Pix pendente. Resposta 200 com o Pedido `pago`. Mesmos erros 404/409 acima.

## GET /api/pedidos (F10)

Lista os pedidos do cliente logado, do mais novo para o mais antigo.
Query: `page` (padrão 1) e `limit` (padrão 10, máximo 50). Resposta 200: `{ "itens": [Pedido], "total": 2, "page": 1 }`

## GET /api/pedidos/:id (F10)

Detalhe de um pedido do cliente logado (formato Pedido). Pedido de outro cliente responde 404 `PEDIDO_NAO_ENCONTRADO`.

No front, a seção "Meus pedidos" de `pages/minha-conta.html` usa essas rotas (`js/pedidos.js` desenha os cartões).

## Admin de pedidos (F11)

Rotas `/api/admin/pedidos` usam `autenticar` e `exigirAdmin` (401 sem login, 403 para cliente).
O pedido aqui traz também `cliente: { id, nome, email }`. Tela: `pages/admin-pedidos.html`.

| Método e rota | Descrição |
|---------------|-----------|
| `GET /api/admin/pedidos?status=&page=&limit=` | todos os pedidos, do mais novo ao mais antigo (limit padrão 20, máximo 100). Resposta `{ itens, total, page }` |
| `GET /api/admin/pedidos/:id` | detalhe |
| `PATCH /api/admin/pedidos/:id` | corpo `{ "status": "enviado" }` |

Transições permitidas:

| De | Para |
|----|------|
| `aguardando_pagamento` | `cancelado` |
| `pago` | `enviado`, `cancelado` |
| `enviado` | `entregue`, `cancelado` |
| `entregue`, `cancelado` | nenhuma |

Cancelar um pedido `pago` ou `enviado` devolve as unidades ao estoque. Erros: 400 `DADOS_INVALIDOS` /
`PARAMETRO_INVALIDO`, 404 `PEDIDO_NAO_ENCONTRADO`, 409 `TRANSICAO_INVALIDA`.
