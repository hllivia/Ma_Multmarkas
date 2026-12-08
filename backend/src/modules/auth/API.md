# API de Autenticação e Usuários (módulos auth e usuarios, Dev 2)

Convenções gerais
- Prefixo `/api`, respostas em JSON.
- Erros: `{ "erro": { "codigo": "...", "mensagem": "..." } }`.
- Rotas protegidas exigem o header `Authorization: Bearer <tokenAcesso>`.

## Sessão: dois tokens

| Token | Formato | Duração | Onde o front guarda |
|-------|---------|---------|---------------------|
| `tokenAcesso` | JWT (`sub` = id do usuário, `perfil`) | 15 min (`JWT_EXPIRACAO_ACESSO`) | junto com o refresh token |
| `refreshToken` | texto aleatório (o banco guarda só o hash) | 1 dia, ou 30 dias com "Lembrar de mim" | `localStorage` se lembrar, senão `sessionStorage` |

O `js/api.js` envia o token sozinho e, quando uma rota responde `401 TOKEN_EXPIRADO`, chama `POST /api/auth/refresh`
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

## POST /api/auth/cadastro  (pronto)

Corpo:

```json
{ "nome": "Maria Silva", "email": "maria@exemplo.com", "telefone": "11999998888",
  "cpf": "123.456.789-09", "senha": "minhasenha" }
```

Resposta 201: `{ "usuario": Usuario, "tokenAcesso": "...", "refreshToken": "..." }`
(o cadastro já deixa o cliente logado, sem "Lembrar de mim").

Regras: nome com 3 a 100 caracteres, e-mail válido, telefone com DDD (10 ou 11 dígitos),
CPF válido e senha com 8 caracteres a 72 bytes (letras acentuadas contam 2; é o limite do bcrypt). Telefone e CPF são gravados só com dígitos e o
e-mail em minúsculas. Um `perfil` enviado no corpo é ignorado: todo cadastro é `cliente`.

Erros: 400 `DADOS_INVALIDOS`, 409 `EMAIL_EM_USO`, 409 `CPF_EM_USO`.

No 400, o erro traz também `campos`, com a mensagem de cada campo inválido:

```json
{ "erro": { "codigo": "DADOS_INVALIDOS", "mensagem": "Informe um CPF válido.",
            "campos": { "cpf": "Informe um CPF válido." } } }
```

## POST /api/auth/login  (pronto)

Corpo: `{ "email": "...", "senha": "...", "lembrar": true }`

Resposta 200: `{ "usuario": Usuario, "tokenAcesso": "...", "refreshToken": "..." }`

Erros: 400 `DADOS_INVALIDOS`, 401 `CREDENCIAIS_INVALIDAS` (o mesmo para e-mail inexistente
e senha errada). O limite de tentativas (429 `MUITAS_TENTATIVAS`) entra no Sprint 3.

## POST /api/auth/refresh  (pronto)

Corpo: `{ "refreshToken": "..." }`

Resposta 200: `{ "tokenAcesso": "...", "refreshToken": "..." }`
(o refresh token antigo é invalidado e trocado por um novo).

Erros: 401 `REFRESH_INVALIDO`.

## POST /api/auth/logout  (pronto)

Corpo: `{ "refreshToken": "..." }`. Resposta 204.

## GET /api/auth/me  (pronto)

Protegida. Resposta 200: `Usuario`.

## No front

- `js/api.js` envia o `Authorization` automaticamente quando há sessão e renova o token
  expirado sem o usuário perceber. Os erros (`ErroApi`) agora trazem também `campos`.
- `js/sessao.js`: `usuarioLogado()`, `lerSessao()`, `salvarSessao()`, `limparSessao()`.
- Sempre que alguém entra ou sai, a janela recebe o evento `sessao:alterada`
  (`evento.detail` é o usuário, ou `null` ao sair):

```js
window.addEventListener('sessao:alterada', (evento) => atualizarContador(evento.detail));
```

- `js/header.js` (carregado pelo `js/loja.js` em todas as páginas) troca "Entrar" por
  "Olá, Nome" com link para `pages/minha-conta.html`.
- Para mandar o visitante ao login e trazê-lo de volta:
  `/pages/login.html?voltar=/pages/checkout.html`.

## Mesclagem do carrinho (combinar com Dev 3)

Proposta: logo depois de um login bem-sucedido, o front de login chama
`POST /api/carrinho/mesclar` com o carrinho do `localStorage` e depois limpa o
carrinho de visitante.
