# API do Catálogo (módulo catalogo, Dev 1)

Convenções gerais
- Prefixo `/api`, respostas em JSON.
- Preços em **centavos** (número inteiro): `R$ 79,90` vira `7990`.
- Preço a cobrar: `precoPromoCentavos` se não for `null`; senão `precoCentavos`.
- Erros: `{ "erro": { "codigo": "...", "mensagem": "..." } }`.

## GET /api/categorias  (pronto)

Resposta 200:

```json
{ "itens": [{ "id": 1, "nome": "Feminino", "slug": "feminino" }], "total": 4 }
```

## GET /api/produtos  (pronto)

Parâmetros (todos opcionais): `q` (texto), `categoria` (slug), `oferta=true`,
`destaque=true`, `maisVendidos=true`, `page` (padrão 1), `limit` (padrão 20, máximo 50).

Resposta 200: `{ "itens": [Produto], "total": 18, "page": 1 }`

Produto (item da lista):

```json
{
  "id": 7,
  "nome": "Macacão Jolie azul",
  "slug": "macacao-jolie-azul",
  "tipo": "Macacões",
  "imagem": "/img/macacao.jpg",
  "precoCentavos": 12090,
  "precoPromoCentavos": 7990,
  "destaque": false,
  "maisVendido": false,
  "categoria": { "id": 1, "nome": "Feminino", "slug": "feminino" }
}
```

Erros: 400 `PARAMETRO_INVALIDO` (page ou limit inválidos).

## GET /api/produtos/:id  (a implementar, F2)

Devolve os mesmos campos do item da lista, mais `descricao`, `imagens` e `variacoes`:

```json
{
  "id": 7,
  "nome": "Macacão Jolie azul",
  "slug": "macacao-jolie-azul",
  "descricao": "Texto da descrição.",
  "tipo": "Macacões",
  "imagem": "/img/macacao.jpg",
  "precoCentavos": 12090,
  "precoPromoCentavos": 7990,
  "destaque": false,
  "maisVendido": false,
  "categoria": { "id": 1, "nome": "Feminino", "slug": "feminino" },
  "imagens": [{ "url": "/img/macacao.jpg", "ordem": 1 }],
  "variacoes": [
    { "id": 25, "tamanho": "P", "cor": null, "estoque": 10, "sku": "P007-P" },
    { "id": 26, "tamanho": "M", "cor": null, "estoque": 10, "sku": "P007-M" }
  ]
}
```

Regras:
- Acessórios, que não têm tamanho, têm uma única variação com `tamanho: "Único"`.
- `cor` é `null` enquanto o catálogo não tiver cores.
- Produto inativo (`ativo = 0`) responde 404, como se não existisse.

Erros: 400 `PARAMETRO_INVALIDO` (id que não é inteiro positivo) e
404 `PRODUTO_NAO_ENCONTRADO`.

## Para o carrinho e o pedido (Dev 3)

- Itens do carrinho referenciam `variacoes[].id`, e não produto + tamanho.
- Validar a quantidade contra `variacoes[].estoque`.
- Nunca confiar em preço enviado pelo navegador: o servidor busca o preço do produto na hora de criar o pedido e o congela em `ItemPedido`.

## GET /api/config  (pronto, F12)

Dados públicos da loja. Resposta 200:

```json
{
  "barraPromocional": ["Frete grátis para entregas locais", "Parcele em até 6x"],
  "whatsapp": "(87) 98172-0047",
  "whatsappNumero": "5587981720047",
  "endereco": "Rua Deolinda Silveste, 70A",
  "atendimento": "8h às 12h e 14h às 18h",
  "formasPagamento": ["Visa", "Mastercard", "Elo", "Pix"]
}
```

Regra de frete grátis local (usada no checkout, Dev 3): a barra promocional informa o texto, mas o cálculo do frete é feito no backend.