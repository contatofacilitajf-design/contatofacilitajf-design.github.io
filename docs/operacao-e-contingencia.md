# Operação e contingência

## Testar antes de publicar
- `testes/banco/rodar.sh`: sobe um Postgres temporário, aplica as migrações, confere o resultado e desfaz tudo. Não acessa produção.
- `node --test testes/funcoes/funcoes.test.mjs`: testa as Edge Functions com imitações.
- `node --test testes/funcoes/lia.test.mjs`: testa a conversa da LIA com banco e inteligência artificial imitados, sem gasto.
- `node testes/telas/telas.mjs`: abre o portal e a Saúde do sistema em tamanho de computador e de celular.
- `node testes/telas/painel.mjs`: abre todas as telas do painel, como administração e como equipe. Com `node testes/telas/painel.mjs antigo.html`, exige que cada tela saia igual à de uma versão anterior do `app.html`.

## O que já está no ar
| Item | Situação em 22/12/2026 |
|---|---|
| Migrações 01 a 05, funções `portal` e `backup`, `portal/index.html` e `painel/saude.html` | No ar desde 22/12 |
| Painel dividido em `painel/modulos/` | No ar desde 22/12 |
| Migração 07 (indicadores sem os itens da lixeira) | No ar desde 22/12 |
| LIA: migrações 06, 08, 09 e 10, funções `lia` e `backup`, `painel/modulos/lia.js` | No ar desde 22/12. A conversa espera a chave da Anthropic |
| LIA no WhatsApp em rascunho: migração 11, função `lia` (nova versão), `whatsapp.js`, `lia.js` e `estilo.css` | No ar desde 22/12, 16h30. Precisa da chave da Anthropic em LIA, Ajustes |
| Aprovar um cartão envia na hora, primeira forma: migração 20261222200245, função `lia-enviar` e tela 7db60ff | Fechado em 22/12, 23h30, pela migração 14. A função responde pedindo para recarregar a página |
| Autorizar todos os cartões da LIA (perfil, cadastro, conversa e foto): migração 16 | No ar desde 22/12, 23h30 (conferido função por função com o testado). Os modelos fj_pedir_foto, fj_terminar_pedido e fj_ouvir_avaliacao estão em análise na Meta: quando um for aprovado, gravá-lo em `modelos_whatsapp` e marcar `lia_modelos.aprovado` = true. Antes disso a mensagem autorizada espera na fila |
| O que a LIA não soube responder vira cartão e aprendizado: migração 17 (20261223000100) e tela | No ar desde 23/12, 6h45. A lista fica vazia enquanto `lia_responde` = nao. A 15 agora só devolve à pessoa o assunto delicado, a conversa que ela pegou e a que ela escreveu há menos de 20 minutos |
| A LIA cuida das tarefas da rotina: migrações 18 e 18b (20261224120100 e 20261224123000), função `backup` 5 e tela | No ar desde 24/12. `lia_cuidar()` roda aos 47 minutos de cada hora: resolve o que pode (backup, aceite sem registro), pede aprovação quando o limite precisa baixar, acompanha o que depende de tempo e fecha o que a verificação não encontra mais. Tabela nova entra no backup por `backup_extra`; tabela com cara de senha ou chave nunca entra sozinha. Voltar atrás: `supabase/rollback/20261224120100_lia_cuida.sql` |
| A LIA executa demanda, pedido parado e entrega: migrações 19 e 19b (20261224130100 e 20261224131500) e botão na aba Operação | No ar desde 24/12. `lia-prioridade` roda nos minutos ímpares e passa a vez da primeira abordagem entre os serviços pedidos sem prestador ativo. Não muda limite de envio. Se um serviço for escolhido em Prospecção, vale essa escolha. Volta: `supabase/rollback/20261224130100_lia_executa.sql`. |
| A LIA responde pelo robô: migração 15 e função `lia` (nova versão) | No ar desde 23/12, 6h42, e desligada (`lia_responde` = nao); falta o robô passar a chamar e a chave da Anthropic |
| Aprovar um cartão da LIA envia a mensagem na hora ou põe na fila: migração 14 | No ar desde 22/12, 23h30 (conferido função por função com o testado). |
| Radar de demanda por bairro e recuperação de pedidos não terminados: migração 13 | No ar desde 22/12, 23h30 (conferido função por função com o testado). |
| Envio automático da LIA: migração 12, `lia.js` e `estilo.css` | No ar desde 22/12, 23h30 (conferido função por função com o testado). Ligado em 22/12, 23h32, com 5 por dia (robô 15), depois de a mensagem de teste ser lida. As migrações 12, 13, 14 e 16 entraram juntas, com os nomes `lia_modelos`, `lia_completa_autorizar` e `lia_registros_protegidos`. A 15 ficou de fora: troca uma restrição, o Supabase pede confirmação e o aplicativo do iPhone não mostra esse pedido |
| Conferência de assinatura do webhook | No ar em observação desde 22/12 (robô, desde a versão 36). Falta guardar `META_APP_SECRET` |

As migrações 06, 08, 09 e 10 são da LIA. Em produção, a 08 aparece em três partes (`lia_gestao_1` a `lia_gestao_3`), com o mesmo conteúdo do arquivo.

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

6. LIA: migrações 06 e 08; Edge Function `backup` e migração 09; migração 10; Edge Function `lia`; por último os arquivos do painel. Na ordem contrária, a tela abre com erro.
7. LIA no WhatsApp: migração 11, Edge Function `lia`, depois os arquivos do painel.

A função `lia` também usa `verify_jwt = false`: o banco confere o login em `lia_chat_inicio`.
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
| A LIA fez algo estranho | Aba Ajustes, "Registro de atividades" | Desligar "LIA ligada" em Ajustes. Para voltar uma configuração, usar Desfazer em Aprovações |
| A LIA não responde | O aviso na conversa | Conferir a chave, o crédito da Anthropic e o limite do dia em Ajustes |
| Mudança recente quebrou algo | Data da última migração | Rodar o arquivo de volta atrás correspondente |

## Sobrecarga de 22/12/2026
Das 23h16 de 21/12 às 7h de 22/12, cerca de 70% das execuções automáticas não começaram ("job startup timeout"). O banco ficou lento e a situação voltou ao normal às 7h, com 8 falhas isoladas às 8h25. A causa provável é uma busca muito repetida que levava 1,6 segundo. Ela foi corrigida em 22/12, por volta das 15h30; a conferência das rotinas está marcada para 23/12 às 8h30.

## LIA
- **Onde fica a regra:** tudo passa por funções `lia_*` do banco, que conferem se quem chama é da administração. A inteligência artificial não acessa o banco: ela escolhe entre sete consultas fechadas (`supabase/functions/lia/guia.ts`).
- **O que ela faz sozinha:** verifica a operação de hora em hora, monta o resumo do dia (7h30) e da semana (segunda, 7h40), abre tarefa para problema grave e encerra quando o problema some. Três ou mais rotinas falhando juntas viram um aviso só.
- **O que ela só propõe:** limites e chaves do robô e da divulgação, e rascunho de campanha. A lista está em `lia_aprovacao_pedir`. O valor anterior fica guardado e pode ser desfeito.
- **O que ela não faz:** enviar mensagem, cobrar, mudar preço, excluir ou editar cadastro.
- **No WhatsApp:** ao abrir uma conversa sem resposta, com menos de 24 horas, a LIA escreve uma sugestão. Quem envia é a pessoa, pela tela de sempre. O robô não muda. O banco barra promessa de pedidos, valor fora da tabela e link que não existe. Cada sugestão e o que foi feito com ela ficam em `lia_rascunhos`, que não entra no backup semanal porque as mensagens enviadas já entram.
- **Chave:** `lia_api_key`, separada de `ia_api_key`. Assim, ligar a conversa da LIA não liga a inteligência artificial do robô de WhatsApp.
- **Gasto:** limite por dia em Ajustes (começa em US$ 2). A pergunta em andamento pode passar um pouco do limite; a próxima é recusada.

## Auditoria 360°
- Migração `20261223010100_auditoria_360.sql`: só cria tabelas e funções `aud_*`. Em produção desde 23/12/2026, aplicada em seis partes (`auditoria_360_1_tabelas` a `auditoria_360_5_tela`) com as mesmas funções deste arquivo. Primeira verificação: 44 de 47 regras rodaram, 3 sem dados, nenhuma com erro.
- Roda todo dia às 6h20 (`auditoria-360`). O horário e o liga e desliga ficam em Auditoria 360° > Ajustes. Para parar: desligar em Ajustes ou `cron.unschedule('auditoria-360')`. Para desfazer: `supabase/rollback/20261223010100_auditoria_360.sql`, que mantém o histórico.
- Cada regra é um ramo de `aud_checa`. Para criar uma: incluir a linha em `aud_regras`, o ramo na função e um caso em `testes/banco/12_testes_auditoria.sql`.
- Problemas P0 a P2 viram tarefa na LIA com chave `auditoria:`. Achados da LIA aparecem na auditoria, sem tarefa repetida.
- Só uma nova verificação marca como resolvido. Regra com erro, desligada ou sem dados nunca resolve nada.
- `aud_historico` não aceita mudança nem exclusão pelo sistema. As tabelas `aud_*` ainda não entram no backup semanal.
- Não envia WhatsApp, não paga, não exclui e não muda cadastro. Problema novo P0 ou P1 da rotina manda um e-mail para a administração.

## Conferência das mensagens da Meta
`supabase/functions/robo-whatsapp/webhook-assinatura.patch` liga a conferência de assinatura do webhook do WhatsApp.
1. Guardar a chave secreta do aplicativo da Meta como `META_APP_SECRET` nos segredos das Edge Functions do Supabase. Nunca no repositório, na tabela `config` ou em conversa.
2. O robô já está publicado com o patch, em observação: registra o que chega sem assinatura válida e não bloqueia nada.
3. Só depois de alguns dias em que todas as chamadas chegam como "ok", criar a configuração `webhook_assinatura` com o valor `exigir`. Sem a chave configurada, exigir faria o robô recusar mensagens verdadeiras.
4. Voltar atrás: apagar o valor `exigir`, o que devolve o modo de observação na hora.

## Ainda não testado
- Tela da Auditoria 360° com um login real de administração (a função da tela foi conferida no banco real com a permissão de uma conta de administração).
- Conversa da LIA com a inteligência artificial real (falta a chave).
- Tela da LIA com um login real de administração (as funções foram conferidas no banco real com a permissão de uma conta de administração).
- Restauração completa de um backup em um banco vazio.
- Troca de senha do portal com um e-mail real de prestador.
