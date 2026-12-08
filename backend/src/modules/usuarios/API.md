# API de Minha conta e Endereços (módulo usuarios, Dev 2)

Convenções iguais às do módulo auth (ver `../auth/API.md`). Todas as rotas abaixo exigem
`Authorization: Bearer <tokenAcesso>` e só acessam os dados do próprio usuário logado.

## GET /api/usuarios/me  (pronto)

Resposta 200: `Usuario` (mesmo formato de `GET /api/auth/me`).

## PUT /api/usuarios/me  (pronto)

Corpo: `{ "nome": "Maria Souza", "telefone": "(87) 98172-0047" }`

Altera só nome e telefone. E-mail, CPF e perfil enviados no corpo são ignorados.
Resposta 200: `Usuario` atualizado. Erros: 400 `DADOS_INVALIDOS` (com `campos`).

## PUT /api/usuarios/me/senha  (pronto)

Corpo: `{ "senhaAtual": "...", "novaSenha": "...", "lembrar": true }`

Troca a senha e encerra todas as sessões do usuário (outros aparelhos precisam entrar de
novo). Devolve uma sessão nova para o aparelho atual; `lembrar` define a duração dela.

Resposta 200: `{ "tokenAcesso": "...", "refreshToken": "..." }`

Erros: 400 `DADOS_INVALIDOS` (`campos.senhaAtual` / `campos.novaSenha`),
400 `SENHA_INCORRETA` (`campos.senhaAtual`).

## Endereço

```json
{
  "id": 3,
  "cep": "56000000",
  "rua": "Rua Deolinda Silvestre",
  "numero": "70A",
  "complemento": null,
  "bairro": "Centro",
  "cidade": "Salgueiro",
  "uf": "PE",
  "principal": true
}
```

Regras: CEP com 8 dígitos (gravado só com dígitos), rua até 120 caracteres, número até 10
(aceita "S/N"), complemento opcional até 60, bairro e cidade até 60, UF válida (gravada em
maiúsculas). Cada cliente pode ter até 10 endereços.

`principal`: o endereço padrão do checkout. Sempre existe exatamente um principal quando o
cliente tem endereços: o primeiro cadastrado vira principal, marcar outro desmarca o
anterior e, ao remover o principal, o mais recente assume.

## GET /api/usuarios/me/enderecos  (pronto)

Resposta 200: `{ "itens": [Endereco], "total": 2 }`, com o principal primeiro.

## GET /api/usuarios/me/enderecos/:id  (pronto)

Resposta 200: `Endereco`. Erros: 404 `ENDERECO_NAO_ENCONTRADO` (inclusive se for de outro cliente).

## POST /api/usuarios/me/enderecos  (pronto)

Corpo: os campos do `Endereco` sem `id`; `principal` é opcional (padrão `false`).
Resposta 201: `Endereco`. Erros: 400 `DADOS_INVALIDOS`, 409 `LIMITE_ENDERECOS`.

## PUT /api/usuarios/me/enderecos/:id  (pronto)

Mesmo corpo do POST. Enviar `principal: false` não desmarca o principal atual (para trocar,
marque outro). Resposta 200: `Endereco`. Erros: 400, 404.

## DELETE /api/usuarios/me/enderecos/:id  (pronto)

Resposta 204. Erros: 404.

## Para o checkout (Dev 3)

O front pode listar os endereços com `GET /api/usuarios/me/enderecos`. No backend, ao criar
o pedido, use a função do módulo para validar o endereço escolhido e gravar o snapshot:

```js
import { buscarEnderecoDoUsuario } from '../usuarios/enderecos.js';

const endereco = buscarEnderecoDoUsuario(req.usuario.id, req.body.enderecoId);
```

Ela lança 404 `ENDERECO_NAO_ENCONTRADO` se o endereço não existir ou for de outro cliente.
Guarde uma cópia do endereço no pedido (`enderecoSnapshot`), porque o cliente pode
editá-lo ou removê-lo depois.
