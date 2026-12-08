# API do Carrinho (módulo carrinho, Dev 3)

Todas as rotas exigem login (`Authorization: Bearer <tokenAcesso>`). Valores em centavos.
Visitantes usam o carrinho do `localStorage` (`js/carrinho-service.js`); no login ele é enviado a
`POST /api/carrinho/mesclar` por `js/auth.js` e apagado.

## Formato do carrinho

```json
{
  "itens": [
    {
      "id": 1, "variacaoId": 12, "produtoId": 3, "nome": "Camiseta feminina Slim",
      "imagem": "/img/blusa_feminina.jpg", "tamanho": "M", "cor": null,
      "quantidade": 2, "estoque": 10,
      "precoUnitarioCentavos": 6000, "subtotalCentavos": 12000, "disponivel": true
    }
  ],
  "quantidadeTotal": 2,
  "subtotalCentavos": 12000
}
```

`disponivel` é `false` quando o produto foi desativado ou a quantidade passa do estoque atual;
esses itens ficam fora de `subtotalCentavos` e bloqueiam o checkout.
O preço unitário é o promocional, quando existe.

## Endpoints

| Método e rota | Corpo | Resposta |
|---------------|-------|----------|
| `GET /api/carrinho` | | carrinho |
| `POST /api/carrinho/itens` | `{ "variacaoId": 12, "quantidade": 1 }` (soma se a variação já está no carrinho) | carrinho |
| `PATCH /api/carrinho/itens/:id` | `{ "quantidade": 3 }` | carrinho |
| `DELETE /api/carrinho/itens/:id` | | carrinho |
| `POST /api/carrinho/mesclar` | `{ "itens": [{ "variacaoId": 12, "quantidade": 1 }] }` (até 100, tudo ou nada) | carrinho |

## Erros

| Status | codigo | Quando |
|--------|--------|--------|
| 400 | `DADOS_INVALIDOS`, `QUANTIDADE_INVALIDA`, `ITEM_INVALIDO`, `CARRINHO_INVALIDO` | dados fora do formato |
| 404 | `VARIACAO_INDISPONIVEL` | variação inexistente ou produto inativo |
| 404 | `ITEM_NAO_ENCONTRADO` | item inexistente ou de outro cliente |
| 409 | `ESTOQUE_INSUFICIENTE` | quantidade maior que o estoque |
| 409 | `LIMITE_POR_ITEM` | mais de 10 unidades de uma variação |
