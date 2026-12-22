# Operação e contingência

## Testar antes de publicar
- `testes/banco/rodar.sh`: sobe um Postgres temporário, aplica as migrações, confere o resultado e desfaz tudo. Não acessa produção.
- `node --test testes/funcoes/funcoes.test.mjs`: testa as Edge Functions com imitações.
- `node testes/telas/telas.mjs`: abre o portal e a Saúde do sistema em tamanho de computador e de celular.
- `node testes/telas/painel.mjs`: abre todas as telas do painel, como administração e como equipe. Com `node testes/telas/painel.mjs antigo.html`, exige que cada tela saia igual à de uma versão anterior do `app.html`.

## O que já está no ar
| Item | Situação em 22/12/2026 |
|---|---|
| Migrações 01 a 05, funções `portal` e `backup`, `portal/index.html` e `painel/saude.html` | No ar desde 22/12 |
| Painel dividido em `painel/modulos/` | Testado, aguardando aprovação para publicar |
| Migração 07 (indicadores sem os itens da lixeira) | Testada, aguardando aprovação para aplicar |
| Conferência de assinatura do webhook | Pronta em modo de observação, não publicada |

O número 06 ficou reservado para a central da LIA, que segue em trabalho separado.

## Como o painel está dividido
`painel/app.html` tem só a estrutura da página. O visual está em `painel/modulos/estilo.css` e cada área tem o seu arquivo em `painel/modulos/`.
- A ordem dos arquivos em `app.html` importa: `base.js` e `entrada.js` vêm primeiro e `inicio.js` vem por último.
- Tela nova: criar um arquivo próprio com `TELAS.nome = ...`, incluir a linha antes de `inicio.js` e o item no menu `MOD`, em `entrada.js`.
- `painel/index.html` troca `__V__` pela hora da abertura, para o navegador nunca misturar versões. Os dois arquivos e a pasta `modulos` são publicados juntos.
- Voltar atrás: reverter o commit da divisão na `main`.

## Ordem de aplicação em um ambiente novo
1. Migrações 01, 02 e 03 (`supabase/migrations`). São independentes entre si.
2. Edge Function `backup`, depois a migração 04. Na ordem contrária, o backup acusa "tabela inválida".
3. Migração 05, depois `painel/saude.html`.
4. Migração 07, em qualquer momento.
5. `portal/index.html`, depois a Edge Function `portal`. Na ordem contrária, o link do e-mail abre a tela de entrada comum.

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
| O painel mostra "A internet falhou ao abrir o painel" | Se todos os arquivos de `painel/modulos/` estão no site | Tentar de novo; se continuar, reverter a última publicação do painel |
| Mudança recente quebrou algo | Data da última migração | Rodar o arquivo de volta atrás correspondente |

## Conferência das mensagens da Meta
`supabase/functions/robo-whatsapp/webhook-assinatura.patch` liga a conferência de assinatura do webhook do WhatsApp.
1. Guardar a chave secreta do aplicativo da Meta como `META_APP_SECRET` nos segredos das Edge Functions do Supabase. Nunca no repositório, na tabela `config` ou em conversa.
2. Publicar o robô com o patch. Ele começa em observação: registra o que chega sem assinatura válida e não bloqueia nada.
3. Só depois de alguns dias em que todas as chamadas chegam como "ok", criar a configuração `webhook_assinatura` com o valor `exigir`. Sem a chave configurada, exigir faria o robô recusar mensagens verdadeiras.
4. Voltar atrás: apagar o valor `exigir`, o que devolve o modo de observação na hora.

## Ainda não testado
- Restauração completa de um backup em um banco vazio.
- Troca de senha do portal com um e-mail real de prestador.
