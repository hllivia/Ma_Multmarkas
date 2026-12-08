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
e senha errada). 429 `MUITAS_TENTATIVAS` quando há tentativas falhas demais (10 em 15 minutos por conexão; `LIMITE_LOGIN_TENTATIVAS` e `LIMITE_LOGIN_JANELA_MINUTOS`). Cadastro, esqueci-senha, redefinir-senha e contato também têm limite por hora e usam o mesmo código.

## POST /api/auth/refresh  (pronto)

Corpo: `{ "refreshToken": "..." }`

Resposta 200: `{ "tokenAcesso": "...", "refreshToken": "..." }`
(o refresh token antigo é invalidado e trocado por um novo).

Erros: 401 `REFRESH_INVALIDO`.

## POST /api/auth/logout  (pronto)

Corpo: `{ "refreshToken": "..." }`. Resposta 204.

## POST /api/auth/esqueci-senha  (pronto)

Corpo: `{ "email": "maria@exemplo.com" }`

Resposta 200, sempre a mesma exista ou não conta com o e-mail (não revela quais e-mails estão cadastrados):
`{ "mensagem": "Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha." }`

Quando a conta existe, o servidor gera um token aleatório (o banco guarda só o hash), válido por
`REDEFINICAO_MINUTOS` (60 por padrão), e envia por e-mail o link
`{URL_BASE}/pages/redefinir-senha.html?token=...`. Um novo pedido invalida o link anterior.

Sem `SMTP_HOST` no `.env`, o e-mail não sai: ele é impresso no console do servidor (modo desenvolvimento).
Com `SMTP_HOST`, `SMTP_PORTA`, `SMTP_USUARIO` e `SMTP_SENHA` preenchidos, o envio é feito pelo Nodemailer.

Erros: 400 `DADOS_INVALIDOS`.

## POST /api/auth/redefinir-senha  (pronto)

Corpo: `{ "token": "...", "novaSenha": "outraSenha123" }`

Resposta 200: `{ "mensagem": "Senha redefinida. Entre com a nova senha." }`

O link só vale uma vez. Ao redefinir, todas as sessões abertas da conta são encerradas.

Erros: 400 `DADOS_INVALIDOS` (token malformado ou senha fora das regras) e
400 `TOKEN_REDEFINICAO_INVALIDO` (token desconhecido, já usado ou expirado).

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
  `/pages/login.html?voltar=/pages/checkout.html`, ou `irParaLogin()` do `js/auth.js`.
- `js/auth.js`: `irParaLogin()`, `sair(destino)` e `concluirEntrada(sessao, lembrar)`.
- `api.enviarArquivo(caminho, formData)` envia arquivos (upload) com o token.

## Painel administrativo

As rotas `/api/admin/*` usam `autenticar` e `exigirAdmin`; o token provisório
(`x-admin-token` / `ADMIN_TOKEN_DEV`) foi removido. Para entrar no painel, faça login
com o administrador do `.env` (`ADMIN_EMAIL` / `ADMIN_SENHA`) em `pages/login.html`
e acesse `pages/admin.html` (também há um link em Minha conta). Novas rotas de admin
(ex.: pedidos, Dev 3) só precisam de `router.use('/admin', autenticar, exigirAdmin)`.

## Mesclagem do carrinho (pronto do lado do login)

Depois de entrar (login ou cadastro), `concluirEntrada` chama o carrinho do Dev 3:

1. `obterCarrinho()` de `js/carrinho-service.js` lê o carrinho de visitante;
2. `prepararItensMesclagem()` de `js/carrinho-api.js` converte os itens em `variacaoId`;
3. `mesclarCarrinhoServidor(token, itens)` chama `POST /api/carrinho/mesclar`;
4. `limparCarrinho()` apaga o carrinho de visitante.

Enquanto esses arquivos não estiverem na `main`, o passo é ignorado. Se a mesclagem
falhar, o login continua e o carrinho de visitante é mantido. **Dev 3:** mantenha esses
nomes de arquivos e funções, ou avise para ajustarmos o `js/auth.js`.
