# API de Autenticação e Usuários (módulos auth e usuarios, Dev 2)

Convenções gerais
- Prefixo `/api`, respostas em JSON.
- Erros: `{ "erro": { "codigo": "...", "mensagem": "..." } }`.
- Rotas protegidas exigem o header `Authorization: Bearer <tokenAcesso>`.

## Sessão: dois tokens

| Token | Formato | Duração | Onde o front guarda |
|-------|---------|---------|---------------------|
| `tokenAcesso` | JWT (`sub` = id do usuário, `perfil`) | 15 min (`JWT_EXPIRACAO_ACESSO`) | memória/`sessionStorage` |
| `refreshToken` | texto aleatório (o banco guarda só o hash) | 1 dia, ou 30 dias com "Lembrar de mim" | `localStorage` se lembrar, senão `sessionStorage` |

Quando uma rota responder `401 TOKEN_EXPIRADO`, o front chama `POST /api/auth/refresh`
e repete a requisição com o novo `tokenAcesso`.

## Usuário (formato público)

```json
{
  "id": 1,
  "nome": "Maria Silva",
  "email": "maria@exemplo.com",
  "telefone": "11999998888",
  "cpf": "12345678909",
  "perfil": "cliente",
  "criadoEm": "2026-12-07 20:00:00"
}
```

`perfil` é `"cliente"` ou `"admin"`. A senha (ou o hash) nunca é devolvida.

## Para os outros módulos: middlewares (pronto)

```js
import { autenticar, exigirAdmin } from '../../middlewares/auth.js';

router.use(autenticar);                         // rotas de cliente logado
router.use('/admin', autenticar, exigirAdmin);  // rotas de admin
```

Depois de `autenticar`, a rota tem `req.usuario = { id, nome, email, perfil }`.

| Situação | Status | codigo |
|----------|--------|--------|
| Sem header `Authorization` | 401 | `NAO_AUTENTICADO` |
| Token expirado | 401 | `TOKEN_EXPIRADO` |
| Token inválido ou usuário inexistente | 401 | `TOKEN_INVALIDO` |
| Usuário não é admin (`exigirAdmin`) | 403 | `ACESSO_NEGADO` |

A tabela se chama `usuarios` (chave `id`), para quem precisar de chave estrangeira.

## POST /api/auth/cadastro  (a implementar, F5)

Corpo:

```json
{ "nome": "Maria Silva", "email": "maria@exemplo.com", "telefone": "11999998888",
  "cpf": "123.456.789-09", "senha": "minhasenha" }
```

Resposta 201: `{ "usuario": Usuario, "tokenAcesso": "...", "refreshToken": "..." }`
(o cadastro já deixa o cliente logado, sem "Lembrar de mim").

Erros: 400 `DADOS_INVALIDOS`, 409 `EMAIL_EM_USO`, 409 `CPF_EM_USO`.

## POST /api/auth/login  (a implementar, F4)

Corpo: `{ "email": "...", "senha": "...", "lembrar": true }`

Resposta 200: `{ "usuario": Usuario, "tokenAcesso": "...", "refreshToken": "..." }`

Erros: 400 `DADOS_INVALIDOS`, 401 `CREDENCIAIS_INVALIDAS`, 429 `MUITAS_TENTATIVAS`.

## POST /api/auth/refresh  (a implementar, F4)

Corpo: `{ "refreshToken": "..." }`

Resposta 200: `{ "tokenAcesso": "...", "refreshToken": "..." }`
(o refresh token antigo é invalidado e trocado por um novo).

Erros: 401 `REFRESH_INVALIDO`.

## POST /api/auth/logout  (a implementar, F4)

Corpo: `{ "refreshToken": "..." }`. Resposta 204.

## GET /api/auth/me  (a implementar, F4)

Protegida. Resposta 200: `Usuario`.

## Mesclagem do carrinho (combinar com Dev 3)

Proposta: logo depois de um login bem-sucedido, o front de login chama
`POST /api/carrinho/mesclar` com o carrinho do `localStorage` e depois limpa o
carrinho de visitante.
