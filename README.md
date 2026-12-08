# MA MultMarkas Store

Loja de moda (masculino, feminino, acessórios e esportes) para um projeto acadêmico: catálogo, busca,
cadastro e login, carrinho, checkout com **pagamento simulado**, acompanhamento de pedidos e painel administrativo.
Nenhum gateway real é usado e nenhuma cobrança é feita.

## Tecnologias

- HTML, CSS e JavaScript (módulos ES, sem framework)
- Node.js 24+ com Express
- SQLite (módulo nativo `node:sqlite`)
- JWT + refresh token, bcrypt, helmet, express-rate-limit, Nodemailer
- Jest e Supertest nos testes

## Como rodar

```bash
npm install
cp .env.example .env
npm run dev
```

Preencha no `.env` ao menos `JWT_SECRET` (um texto longo e aleatório), `ADMIN_EMAIL` e `ADMIN_SENHA`
(o administrador é criado na primeira execução). Depois abra http://localhost:3000.

| Comando | O que faz |
|---------|-----------|
| `npm run dev` | servidor com reinício automático |
| `npm start` | servidor |
| `npm test` | todos os testes (Jest + Supertest) |
| `npm run seed` | recria o catálogo (apaga os carrinhos) |

O banco (`backend/loja.db`) e o `.env` não vão para o git.

### E-mail

Sem `SMTP_HOST` no `.env`, os e-mails (recuperação de senha e cópia do contato) aparecem no console do servidor.
Com `SMTP_HOST`, `SMTP_PORTA`, `SMTP_USUARIO` e `SMTP_SENHA`, o envio é feito pelo Nodemailer.

### Testando a compra

1. Crie uma conta em `/pages/cadastro.html` (use um CPF válido, ex.: `529.982.247-25`) e cadastre um endereço em Minha conta.
2. Adicione produtos ao carrinho e finalize em `/pages/checkout.html`.
3. Cartão: informe qualquer nome e 4 dígitos; final `0000` simula pagamento recusado. Pix: use "Simular pagamento".
4. Entre com o administrador em `/pages/login.html` e use `/pages/admin.html` (catálogo) e `/pages/admin-pedidos.html` (pedidos).

## Estrutura

```
backend/src/
  app.js, server.js      aplicação Express e inicialização
  config/                variáveis de ambiente e banco
  middlewares/           autenticar/exigirAdmin, erros, limites de tentativas
  modules/
    catalogo/            produtos, categorias, admin do catálogo
    config/              dados da loja (barra promocional, rodapé)
    auth/                login, cadastro, refresh, recuperação de senha
    usuarios/            dados pessoais, senha e endereços
    carrinho/            carrinho do cliente e mesclagem
    pedidos/             frete, pedidos, pagamento simulado, admin de pedidos
    pagamentos/          serviço de pagamento simulado (isolado)
    contato/             mensagens de contato
css/  img/  js/  pages/  front-end
tests/                   testes de API
```

Cada módulo com API própria tem um `API.md` (contrato dos endpoints e erros).

## Divisão do trabalho (Dev 1, Dev 2, Dev 3)

| Fluxo | Responsável | Situação |
|-------|-------------|----------|
| F1 a F3 catálogo, detalhe, busca | Dev 1 | concluído |
| F11 admin do catálogo, F12 configurações | Dev 1 | concluído |
| F4 a F7 login, cadastro, recuperação de senha, minha conta | Dev 2 | concluído |
| F13 contato, segurança (helmet, limite de tentativas) | Dev 2 | concluído |
| F8 carrinho, F9 checkout e pagamento simulado | Dev 3 | concluído |
| F10 pedidos, F11 admin de pedidos | Dev 3 | concluído |

## Padrões da API

- Prefixo `/api`; erros no formato `{ "erro": { "codigo", "mensagem" } }` (com `campos` em erros de validação).
- Listas paginadas: `{ itens, total, page }`. Preços em centavos (inteiros).
- Rotas protegidas usam `Authorization: Bearer <tokenAcesso>`; o `js/api.js` renova o token sozinho.
- Excesso de tentativas responde 429 `MUITAS_TENTATIVAS`.
