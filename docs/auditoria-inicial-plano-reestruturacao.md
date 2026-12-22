# Facilita JF — auditoria inicial e plano de reestruturação

Data da inspeção: 22/12/2026  
Branch de trabalho: `feat/lia-assistente`  
Produção: preservada; nenhuma alteração de banco, função ou publicação foi executada nesta etapa.

## Objetivo

Reestruturar o painel, os fluxos comerciais, o banco de dados, as integrações e a assistente LIA com rastreabilidade, segurança, testes e implantação gradual. “Pronto” significa fluxo validado de ponta a ponta, não apenas interface renderizada.

## Estado observado

### Painel administrativo
- Aplicação principal concentrada em `painel/app.html` (aprox. 255 KB e 2.445 linhas na versão inspecionada).
- O arquivo contém navegação, autenticação, regras de permissão e módulos operacionais no mesmo bundle.
- Menu atual inclui visão geral, cadastros, prestadores, clientes, pedidos/atendimentos, indicações, funis, análise/conversões, marketing, criador de imagens, Instagram, publicação no site, financeiro, cobranças, WhatsApp, relatórios, equipe, lixeira, configurações e histórico.
- A aplicação usa chave pública/publishable no navegador; não foi identificada chave service-role no trecho de inicialização examinado.
- A lógica de acesso de interface diferencia admin/equipe/prestador; a autorização efetiva precisa ser garantida também no banco e nas Edge Functions.

### Banco de dados
- Foram identificadas 48 tabelas no schema public, incluindo tabelas operacionais, tabelas legadas e tabelas de backup.
- A tabela `leads` contém cerca de 37 mil registros.
- Existem tabelas para pedidos/atendimentos, prestadores, perfis, mensagens, pagamentos, campanhas/CRM, indicações, fotos e configurações.
- Existem backups com datas e finalidades diferentes. Não excluir nem consolidar sem inventário, retenção definida e validação de dependências.
- Há uma tabela de backup do funil de prestadores criada em 22/12/2026; preservar como evidência até encerrar a revisão do funil.

### Diagnósticos Supabase
- Segurança: 17 tabelas com RLS habilitado sem policies (a lista inclui diversas tabelas de backup e algumas estruturas auxiliares).
- Segurança: 8 funções SECURITY DEFINER acessíveis ao papel anon; 29 funções SECURITY DEFINER acessíveis ao papel authenticated (há sobreposição entre listas). Cada função precisa de análise individual de propósito, autorização e dependências antes de alterar grants.
- Segurança: 1 função com search_path mutável.
- Segurança: proteção contra senhas vazadas desabilitada no Auth.
- Performance: 12 tabelas sem chave primária; a maioria são backups, mas também há estrutura legada.
- Performance: 14 ocorrências de múltiplas policies permissivas na mesma tabela/ação.
- Performance: 8 índices classificados como não utilizados; não remover sem avaliar carga, consultas e janela de observação.
- Health advisor não retornou alertas nesta consulta.

### Rotinas agendadas
- Foram encontrados 20 jobs ativos no pg_cron.
- Há rotinas para robô WhatsApp, distribuição de pedidos, divulgação de contatos, e-mails, Instagram, backups, cobranças, lembretes e processamento de fotos.
- A existência do agendamento não comprova sucesso operacional. Precisamos cruzar execuções, falhas, duração, duplicidade e efeitos em dados.

### Robô WhatsApp
- Edge Function `robo-whatsapp` está ativa na versão 35.
- O código possui parser para eventos do WhatsApp Business (`whatsapp_business_account`), mensagens e status.
- Há rotas para atendimento do painel, ciclo automatizado e webhook.
- O webhook GET valida o token de verificação; o POST usa token em query string.
- Na versão inspecionada não foi localizado tratamento de `X-Hub-Signature-256`. Confirmar o método de validação recomendado pela Meta e implementar verificação de assinatura, se aplicável ao endpoint e configuração atuais.
- A rotina `ciclo` exige chave interna no header. A autorização de cada rota deve ser revisada em conjunto, sem expor segredos.
- O parser e a presença da API Graph no código não substituem teste real de recebimento, envio, status, deduplicação e tratamento de falhas.

## Riscos e prioridades

### P0 — segurança e continuidade
1. Inventariar as 37 funções SECURITY DEFINER e classificar chamadas legítimas, funções internas e funções expostas indevidamente.
2. Corrigir grants e políticas por função/tabela, preservando fluxos públicos legítimos (cadastro, pedido e vitrine pública).
3. Validar autorização de admin/equipe/prestador em banco, painel e Edge Functions.
4. Revisar webhook Meta, autenticidade do POST, replay/deduplicação, logs e gestão de segredos.
5. Criar estratégia de rollback e cópias verificadas antes de qualquer DDL ou mudança em produção.

### P1 — integridade operacional
1. Mapear o ciclo completo de cliente: pedido → triagem → busca de prestador → oferta → resposta → orçamento → conclusão → avaliação.
2. Mapear o ciclo completo de prestador: lead → abordagem → ficha → análise → aprovação → ativação → publicação → pedidos → pagamento/renovação.
3. Definir fonte oficial de cada entidade e regras de deduplicação por telefone/identificador.
4. Revisar estados, transições, triggers e efeitos colaterais; documentar o que cada trigger atualiza ou dispara.
5. Auditar os 20 jobs: schedule, endpoint, autorização, última execução, taxa de sucesso, concorrência e idempotência.

### P2 — organização do produto
1. Separar módulos do painel por responsabilidade, mantendo contratos de dados e permissões consistentes.
2. Padronizar nomenclatura de status, datas, telefones, categorias e bairros.
3. Unificar indicadores e funis para que contagens sejam explicáveis e conciliáveis com os registros.
4. Criar central de inteligência da LIA com oportunidades, tarefas, alertas, relatórios e histórico de ações.
5. LIA deve sugerir e preparar ações; envios externos, cobranças, exclusões e alterações sensíveis terão limites e aprovações configuráveis.

### P3 — qualidade e operação
1. Testes automatizados de regras de negócio, autorização, integrações e fluxos críticos.
2. Testes de regressão para desktop e celular.
3. Monitoramento de erros, filas, webhooks, cron e entregas WhatsApp.
4. Painel de saúde operacional e trilha de auditoria.
5. Documentação de operação, contingência, recuperação e critérios de aceite.

## Regras de execução

- Trabalhar somente na branch `feat/lia-assistente` durante desenvolvimento.
- Não publicar em `main` nem fazer deploy de Edge Functions sem autorização explícita.
- Não apagar backups, leads, mensagens, históricos ou registros financeiros para “limpar” a base.
- Preferir migrações pequenas, revisáveis e reversíveis.
- Toda alteração de schema deve ser testada em ambiente isolado antes de produção.
- Toda correção deve ter teste de verificação e evidência do resultado.
- Não armazenar nem imprimir tokens, senhas, chaves privadas ou dados pessoais desnecessários.

## Critérios de aceite

- Nenhum usuário acessa dados ou ações fora do seu papel.
- Cada cadastro/pedido/mensagem é processado uma única vez, com deduplicação e trilha de auditoria.
- Os funis mostram totais conciliáveis com os registros de origem.
- O robô recebe e responde mensagens, respeita pausa humana, opt-out, janela/template e registra entrega/falha.
- Os jobs têm monitoramento, idempotência e alertas de falha.
- LIA só executa ações dentro de permissões e limites explícitos.
- Os módulos críticos passam por testes de ponta a ponta e regressão antes da publicação.

## Próxima etapa técnica

Concluir o inventário de policies, funções, triggers, views, buckets e configurações; mapear os fluxos de tela e chamadas do painel; auditar logs dos jobs e webhook; então propor correções específicas com ordem, risco, teste e rollback. Nenhuma alteração de produção deve preceder esse mapa.
