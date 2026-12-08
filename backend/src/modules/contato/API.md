# API de Contato (módulo contato, Dev 2)

## POST /api/contato

Pública (não exige login). Grava a mensagem na tabela `mensagens_contato` e envia uma cópia por e-mail
para o administrador (`ADMIN_EMAIL`) (sem `SMTP_HOST` no `.env`, o e-mail aparece no console do servidor).

Corpo: `{ "nome": "Maria Silva", "email": "maria@exemplo.com", "mensagem": "Texto de 5 a 1000 caracteres" }`

Resposta 201: `{ "id": 1 }`

Erros: 400 `DADOS_INVALIDOS`, com `campos` indicando o que corrigir.

No front, `pages/contato.html` abre o WhatsApp e registra a mensagem; se o registro falhar,
o envio pelo WhatsApp continua funcionando.
