# Operação e contingência

## Testar antes de publicar
- `testes/banco/rodar.sh`: sobe um Postgres temporário, aplica as migrações, confere o resultado e desfaz tudo. Não acessa produção.
- `node --test testes/funcoes/funcoes.test.mjs`: testa as Edge Functions com imitações.
- `node testes/telas/telas.mjs`: abre as telas em tamanho de computador e de celular.

## Ordem de aplicação
1. Migrações 01, 02 e 03 (`supabase/migrations`). São independentes entre si.
2. Edge Function `backup`, depois a migração 04. Na ordem contrária, o backup acusa "tabela inválida".
3. Migração 05, depois `painel/saude.html`.
4. `portal/index.html`, depois a Edge Function `portal`. Na ordem contrária, o link do e-mail abre a tela de entrada comum.

As funções `portal` e `backup` são publicadas com `verify_jwt = false`, como já estavam: elas mesmas conferem quem chama.
Cada migração para com erro, sem mudar nada, se a função em produção for diferente da que foi auditada.

## Voltar atrás
Cada arquivo de `supabase/migrations` tem um par com o mesmo nome em `supabase/rollback`. Desfazer na ordem inversa.
Nenhuma migração apaga ou altera cadastros, mensagens, pedidos ou pagamentos.

## Quando algo para
| Sinal | O que olhar | O que fazer |
|---|---|---|
| Muitas rotinas falhando juntas | Saúde do sistema: "O banco estava ocupado" | Ver consultas lentas no Supabase e desligar primeiro a prospecção, que não é urgente |
| WhatsApp com muitas falhas | Porcentagem de não entregues | Pausar a abordagem no painel e ver a conta no Gerenciador do WhatsApp |
| E-mail parado na fila | "E-mails na fila" | Conferir a chave e o limite do Resend |
| Backup atrasado | "Último backup" | Rodar `select public.backup_semanal()` no Supabase |
| Mudança recente quebrou algo | Data da última migração | Rodar o arquivo de volta atrás correspondente |

## Webhook do WhatsApp (próxima etapa)
`supabase/functions/robo-whatsapp/webhook-assinatura.patch` liga a conferência de assinatura em modo de observação: registra o que chega sem assinatura e não bloqueia. Só depois de observar que todas as chamadas chegam como "ok", criar a configuração `webhook_assinatura` com o valor `exigir`.
