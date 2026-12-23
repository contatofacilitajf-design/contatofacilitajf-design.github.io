-- Auditoria 360°: verifica cada setor com regras fixas, guarda ocorrências com evidência e entrega o trabalho à LIA como tarefa.
-- Só cria objetos aud_*. Não altera nenhuma função existente, não envia WhatsApp, não paga, não exclui e não muda cadastro.

create table if not exists public.aud_setores(
  id text primary key, nome text not null, ordem int not null, aplica boolean not null default true, limite text not null default '');
create table if not exists public.aud_regras(
  id text primary key, setor text not null references aud_setores, nome text not null, verifica text not null, base text, ligada boolean not null default true);
create table if not exists public.aud_modulos(
  id text primary key, nome text not null, local text not null, setor text not null references aud_setores, finalidade text not null, esperado text not null,
  dados text[] not null default '{}', integra text not null default '', afeta text not null default '', acesso text not null, teste text not null, regras text[] not null default '{}');
create table if not exists public.aud_itens(
  tipo text not null, nome text not null, marca text not null, visto_primeiro timestamptz not null default now(), mudou_em timestamptz, sumiu_em timestamptz, primary key(tipo, nome));
create table if not exists public.aud_execucoes(
  id bigserial primary key, gatilho text not null check (gatilho in ('rotina','pessoa')), por uuid, inicio timestamptz not null default clock_timestamp(), fim timestamptz,
  ok int not null default 0, erros int not null default 0, sem_dados int not null default 0, novas int not null default 0, reabertas int not null default 0, resolvidas int not null default 0);
create table if not exists public.aud_resultados(
  execucao bigint not null references aud_execucoes, regra text not null references aud_regras, resultado text not null check (resultado in ('ok','ocorrencia','sem_dados','erro')),
  quantas int not null default 0, ms int not null default 0, erro text, primary key(execucao, regra));
create table if not exists public.aud_ocorrencias(
  id bigserial primary key, chave text not null unique, regra text not null references aud_regras, setor text not null references aud_setores,
  tipo text not null check (tipo in ('problema','oportunidade')), prioridade int not null check (prioridade between 0 and 4),
  titulo text not null, causa text not null, impacto text not null, plano text not null, evidencia jsonb not null default '{}',
  responsavel text not null default 'Administração', prazo date,
  situacao text not null default 'nova' check (situacao in ('nova','em_execucao','aguardando_aprovacao','aguardando_terceiros','bloqueada','aceita','resolvida','reaberta')),
  nota text, vezes int not null default 1, inicio timestamptz not null default now(), criado timestamptz not null default now(), visto_ultimo timestamptz not null default now(), resolvido_em timestamptz);
create index if not exists aud_ocorrencias_regra on aud_ocorrencias(regra);
create table if not exists public.aud_historico(
  id bigserial primary key, quando timestamptz not null default clock_timestamp(), ocorrencia bigint references aud_ocorrencias, execucao bigint references aud_execucoes,
  por uuid, acao text not null, detalhe text not null default '');
create index if not exists aud_historico_ocorrencia on aud_historico(ocorrencia, id desc);
create table if not exists public.aud_relatorios(
  tipo text not null check (tipo in ('diaria','semanal','mensal')), dia date not null, criado timestamptz not null default now(), dados jsonb not null, primary key(tipo, dia));

-- Histórico: só recebe linhas novas. Nem a administração altera ou apaga pelo sistema.
create or replace function public.aud_so_acrescenta() returns trigger language plpgsql set search_path to 'public' as $$
begin raise exception 'O histórico da auditoria não pode ser alterado nem apagado.'; end $$;
drop trigger if exists aud_historico_fixo on aud_historico;
create trigger aud_historico_fixo before update or delete on aud_historico for each row execute function aud_so_acrescenta();
drop trigger if exists aud_historico_inteiro on aud_historico;
create trigger aud_historico_inteiro before truncate on aud_historico for each statement execute function aud_so_acrescenta();

do $$ declare t text; begin
  foreach t in array array['aud_setores','aud_regras','aud_modulos','aud_itens','aud_execucoes','aud_resultados','aud_ocorrencias','aud_historico','aud_relatorios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    if t <> 'aud_historico' then
      execute format('drop trigger if exists aud_sem_apagar on public.%I', t);
      execute format('create trigger aud_sem_apagar before delete on public.%I for each row execute function impede_exclusao()', t);
    end if;
  end loop;
end $$;

insert into aud_setores(id, ordem, nome, aplica, limite) values
 ('diretoria',1,'Diretoria e administração',true,'Decisões tomadas fora do painel não aparecem aqui.'),
 ('financeiro',2,'Financeiro',true,'Sem acesso ao extrato do banco e do Mercado Pago: confere só o que chegou ao sistema.'),
 ('controladoria',3,'Controladoria',true,'Sem gastos anotados não dá para calcular lucro, margem nem DRE.'),
 ('contabilidade',4,'Contabilidade',true,'Não há documentos contábeis no sistema.'),
 ('fiscal',5,'Fiscal e tributário',true,'Não há notas, guias nem regime tributário no sistema.'),
 ('comercial',6,'Comercial e vendas',true,''),
 ('marketing',7,'Marketing',true,'Alcance e seguidores do Instagram não ficam guardados no banco.'),
 ('crm',8,'CRM',true,''),
 ('atendimento',9,'Atendimento',true,'Confere prazos e registros. Não avalia a qualidade do texto das respostas.'),
 ('compras',10,'Compras e fornecedores',true,'Não há cadastro de fornecedores nem cotações.'),
 ('estoque',11,'Estoque e patrimônio',false,'A Facilita JF liga clientes a prestadores e não guarda produtos.'),
 ('operacoes',12,'Operações',true,''),
 ('logistica',13,'Logística',false,'O deslocamento é combinado entre o cliente e o prestador.'),
 ('rh',14,'Recursos humanos',true,'Não há funcionários nem vagas no sistema.'),
 ('pessoal',15,'Departamento pessoal',true,'Não há folha, ponto nem férias no sistema.'),
 ('juridico',16,'Jurídico e contratos',true,'Não há contratos guardados no sistema.'),
 ('compliance',17,'Compliance e governança',true,'Confere os registros de privacidade. Não substitui a análise de um advogado.'),
 ('tecnologia',18,'Tecnologia e infraestrutura',true,'Não mede o site de fora nem o servidor da Meta.'),
 ('seguranca',19,'Segurança da informação',true,'Confere permissões do banco. Não faz teste de invasão.'),
 ('software',20,'Engenharia de software',true,'Compara a estrutura do banco. O código do site é conferido fora do painel.'),
 ('qualidade',21,'Qualidade e testes',true,'Os testes das telas rodam antes de cada publicação e ainda não chegam ao painel.'),
 ('dados',22,'Dados e indicadores',true,''),
 ('estrategia',23,'Planejamento estratégico',true,''),
 ('riscos',24,'Gestão de riscos',true,''),
 ('ux',25,'Experiência do usuário',true,'O sistema não registra como as pessoas navegam no site.')
on conflict (id) do update set ordem=excluded.ordem, nome=excluded.nome, aplica=excluded.aplica, limite=excluded.limite;

insert into aud_regras(id, setor, nome, verifica, base) values
 ('dir_vigia_lia','diretoria','Achados da LIA','Traz para o setor certo o que a LIA já encontrou, sem criar tarefa repetida.',null),
 ('dir_aprovacao_parada','diretoria','Aprovações paradas','Pedidos de aprovação esperando há mais de 24 horas.',null),
 ('dir_tarefa_atrasada','diretoria','Tarefas atrasadas','Tarefas abertas com mais de 2 dias de atraso.',null),
 ('fin_pagamento_fatura','financeiro','Pagamento sem fatura paga','Todo pagamento real precisa ter uma fatura paga na mesma época.','pagamentos'),
 ('fin_pagamento_orfao','financeiro','Pagamento sem prestador','Todo pagamento real precisa estar ligado a um cadastro.','pagamentos'),
 ('fin_gateway','financeiro','Aviso de pagamento sem registro','Pagamento confirmado pelo Mercado Pago precisa aparecer nos pagamentos.','eventos_cakto'),
 ('fin_valor_fora','financeiro','Valor fora da tabela','Pagamento real com valor diferente de R$ 9,90 e R$ 29,90.','pagamentos'),
 ('fin_fatura_vencida','financeiro','Mensalidades vencidas','Faturas em aberto depois do vencimento.','faturas'),
 ('fin_contas_vencidas','financeiro','Contas a pagar vencidas','Contas sem pagamento depois do vencimento.','contas_pagar'),
 ('fin_contas_repetidas','financeiro','Contas repetidas','Mesma descrição, valor e vencimento mais de uma vez.','contas_pagar'),
 ('ctl_gasto_fora','controladoria','Gasto conhecido sem lançamento','Pagamento feito à Meta que não está nos gastos.',null),
 ('ctl_sem_categoria','controladoria','Gasto sem categoria','Gastos lançados sem categoria.','gastos'),
 ('com_aprovado_sem_link','comercial','Aprovado sem link de pagamento','Prestador aprovado há mais de 1 dia que não recebeu o link.','leads'),
 ('com_aprovado_sem_pagar','comercial','Aprovado que não pagou','Recebeu o link há mais de 3 dias e não pagou.','leads'),
 ('com_interessado_parado','comercial','Interessado sem resposta','A última mensagem é da pessoa e está sem resposta há mais de 24 horas.','mensagens'),
 ('mkt_email_devolvido','marketing','E-mails devolvidos','Prospecção com 5% ou mais de e-mails devolvidos em 7 dias.','emails'),
 ('mkt_campanha_parada','marketing','Campanha parada em rascunho','Campanhas em rascunho sem mudança há mais de 3 dias.','crm_campanhas'),
 ('mkt_post_atrasado','marketing','Post atrasado ou com erro','Post aprovado que passou da hora ou falhou.','posts'),
 ('mkt_sem_posts','marketing','Calendário de posts vazio','Nenhum post aprovado para os próximos 3 dias.','posts'),
 ('crm_cadastro_incompleto','crm','Contato quente incompleto','Interessados e aprovados sem bairro ou serviço.','leads'),
 ('ate_aceite_sem_registro','atendimento','Prestador aceitou e nada foi registrado','Prestador respondeu “Quero esse pedido” e o aceite não ficou no pedido.','mensagens'),
 ('ate_pedido_parado','atendimento','Pedido avisado sem conclusão','Pedido parado há mais de 5 dias depois de avisar prestadores.','envios'),
 ('ate_sem_prestador','atendimento','Pedido sem prestador','Pedido marcado como sem prestador nos últimos 30 dias.','envios'),
 ('ate_sem_avaliacao','atendimento','Serviço feito sem nota','Pedido concluído há mais de 3 dias sem avaliação.','envios'),
 ('ope_perfil_sem_revisao','operacoes','Perfil no site sem conferência','Perfil publicado que mudou e não foi conferido.','prestador_perfil'),
 ('ope_perfil_incompleto','operacoes','Perfil publicado incompleto','Perfil publicado sem foto ou sem faixa de preço.','prestador_perfil'),
 ('ope_aprovacao_automatica','operacoes','Aprovação automática ligada','Cadastros aprovados na hora, enquanto o site fala em análise da equipe.',null),
 ('cmp_envio_apos_saida','compliance','Mensagem depois do pedido para parar','Mensagem de modelo enviada a quem pediu para não receber.','mensagens'),
 ('cmp_saida_ainda_ativa','compliance','Pediu para parar e continua na lista','O telefone pediu para parar, mas há outro cadastro ativo com ele.','conversa_cliente'),
 ('cmp_consentimento','compliance','Envio sem aceite da privacidade','Formulários do site dos últimos 30 dias sem o aceite registrado.','envios'),
 ('cmp_copias_antigas','compliance','Cópias antigas de dados pessoais','Tabelas de cópia que ficaram no banco.',null),
 ('tec_whatsapp_entrega','tecnologia','Entrega do WhatsApp','15% ou mais das mensagens não entregues em 7 dias.','mensagens'),
 ('tec_modelo_inexistente','tecnologia','Modelo recusado pela Meta','Envio com modelo que não existe ou com dados errados, em 7 dias.','mensagens'),
 ('tec_rotina_desligada','tecnologia','Rotina automática desligada','Rotinas do sistema que estão desligadas.',null),
 ('seg_rls','seguranca','Tabela sem proteção','Toda tabela precisa ter a proteção por linha ligada.',null),
 ('seg_anon_funcao','seguranca','Função aberta ao público','Função com poder total que um visitante consegue chamar.',null),
 ('seg_politica_aberta','seguranca','Permissão sem condição','Regra de acesso que libera tudo para qualquer pessoa.',null),
 ('seg_sem_caminho','seguranca','Função sem caminho fixo','Função com poder total sem o caminho de busca travado.',null),
 ('seg_acesso_pendente','seguranca','Acesso pendente','Pedidos de acesso ao painel esperando há mais de 2 dias.','perfis'),
 ('sft_item_sumiu','software','Parte do sistema que sumiu','Tabela, função, rotina ou permissão que existia e não existe mais.',null),
 ('sft_modulo_quebrado','software','Tela sem a tabela que usa','Cada tela do inventário precisa das suas tabelas no banco.',null),
 ('dad_status_publicacao','dados','Situação e site não batem','Prestador ativo fora do site, ou no site sem estar ativo.','leads'),
 ('dad_pagante_sem_pagamento','dados','Pagante sem pagamento','Marcado como pagante sem nenhum pagamento real.','leads'),
 ('dad_pedido_sem_contato','dados','Pedido sem telefone','Pedido recebido sem um WhatsApp válido.','envios'),
 ('est_meta_ritmo','estrategia','Ritmo para a meta','Compara os novos pagantes de 7 dias com o que a meta exige por semana.',null),
 ('ris_admin_unica','riscos','Só uma pessoa administra','Sem uma segunda pessoa, perder o acesso para a operação.','perfis'),
 ('ris_fora_do_backup','riscos','Tabela fora do backup','Tabelas em uso que não estão na lista do backup semanal.',null)
on conflict (id) do update set setor=excluded.setor, nome=excluded.nome, verifica=excluded.verifica, base=excluded.base;

-- Inventário das telas. O detalhe de cada botão e campo ainda não está aqui.
insert into aud_modulos(id, nome, local, setor, finalidade, esperado, dados, integra, afeta, acesso, teste, regras) values
 ('visao','Visão geral','Painel','diretoria','Mostrar o dia da empresa em uma tela.','Abre com números, pendências e avisos do período.','{envios}','','Decisões do dia','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('lia','LIA | Central de Inteligência','Painel','diretoria','Sugerir, preparar, enviar o que foi liberado e controlar tarefas.','Mostra só o que tem ação possível e registra cada decisão.','{lia_tarefas,lia_achados,lia_aprovacoes,lia_memoria,lia_metas,lia_relatorios,lia_atividades}','WhatsApp, Anthropic (falta a chave)','Tarefas, envios e metas','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{dir_vigia_lia,dir_aprovacao_parada,dir_tarefa_atrasada}'),
 ('auditoria','Auditoria 360°','Painel','diretoria','Encontrar, provar e acompanhar problemas.','Verifica todo dia, abre tarefa na LIA e só encerra depois de verificar de novo.','{aud_regras,aud_ocorrencias,aud_historico,aud_execucoes}','E-mail','Tarefas da LIA','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('cadastros','Cadastros recebidos','Painel','crm','Analisar quem se cadastrou.','Lista os novos e permite aprovar ou recusar.','{envios}','WhatsApp, e-mail','Prestadores, cobrança e site','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{ope_aprovacao_automatica,cmp_consentimento}'),
 ('prestadores','Prestadores','Painel','operacoes','Cuidar da ficha e da situação de cada prestador.','Mostra vínculo, cadastro, operação e publicação.','{leads,prestador_perfil,mensagens,pedido_ofertas}','','Site, pedidos e cobrança','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{dad_status_publicacao,ope_perfil_incompleto}'),
 ('clientes','Clientes','Painel','crm','Ver quem pediu serviço.','Junta os pedidos e as conversas de cada cliente.','{envios,mensagens}','','Pedidos','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('pedidos','Pedidos e atendimentos','Painel','atendimento','Levar cada pedido até um prestador e concluir.','Mostra a etapa, avisa prestadores e registra a nota.','{envios,leads,prestador_perfil,pedido_ofertas}','WhatsApp','Clientes, prestadores e notas','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{ate_aceite_sem_registro,ate_pedido_parado,ate_sem_prestador,ate_sem_avaliacao,dad_pedido_sem_contato}'),
 ('indicacoes','Vínculos e indicações','Painel','comercial','Controlar vínculos e quem indicou quem.','Registra a indicação e o vínculo de cada prestador.','{leads,indicacoes}','','Prestadores','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('prospeccao','Funil de prestadores','Painel','comercial','Acompanhar os contatos até o pagamento.','Mostra cada etapa e a próxima ação.','{leads,contatos_divulgacao,config,mensagens}','WhatsApp, e-mail','Cadastros e receita','Administração e equipe','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{com_interessado_parado,com_aprovado_sem_link,com_aprovado_sem_pagar,crm_cadastro_incompleto}'),
 ('funil_clientes','Funil de clientes','Painel','comercial','Acompanhar o contato até o pedido.','Mostra quem conversou e não terminou o pedido.','{contatos_divulgacao,conversa_cliente,leads,mensagens}','WhatsApp','Pedidos','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('analise','Análise e conversões','Painel','dados','Medir a prospecção.','Mostra envios, respostas e conversões.','{leads,mensagens}','','Decisões comerciais','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('contatos','Auditoria de contatos','Painel','dados','Conferir telefone, WhatsApp e e-mail dos contatos.','Só mostra o resultado. Não envia nem altera contato.','{valida_contatos,valida_historico,valida_execucoes,valida_dominios}','','Campanhas e prospecção','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{mkt_email_devolvido}'),
 ('marketing','Central de Marketing','Painel','marketing','Planejar campanhas e posts.','Rascunho não envia nada. Envio depende de decisão.','{posts,emails,crm_campanhas}','Instagram, e-mail','Funil de prestadores','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{mkt_campanha_parada,mkt_email_devolvido,mkt_sem_posts}'),
 ('criador','Criador de imagens com IA','Painel','marketing','Criar imagens para posts.','Gera a imagem pedida e permite baixar.','{}','Serviço de imagens','Posts','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('instagram','Instagram','Painel','marketing','Ver e publicar posts.','Publica na hora marcada e mostra o erro, se houver.','{posts,prestador_perfil}','Instagram','Divulgação','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{mkt_post_atrasado}'),
 ('site','Publicação no site','Painel','operacoes','Controlar quem aparece no site.','Só publica quem está ativo e conferido.','{prestador_perfil,leads}','','Página de prestadores','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{ope_perfil_sem_revisao,dad_status_publicacao}'),
 ('financeiro','Financeiro','Painel','financeiro','Registrar entradas, gastos e contas.','Mostra o que entrou, saiu e vence.','{pagamentos,gastos,contas_pagar}','Mercado Pago','Lucro e metas','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{fin_pagamento_orfao,fin_valor_fora,fin_contas_vencidas,fin_contas_repetidas,ctl_gasto_fora,ctl_sem_categoria}'),
 ('cobrancas','Cobranças e assinaturas','Painel','financeiro','Acompanhar mensalidades.','Cria a fatura, avisa e dá baixa quando o pagamento chega.','{faturas,eventos_cakto}','Mercado Pago, WhatsApp','Publicação no site','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{fin_pagamento_fatura,fin_gateway,fin_fatura_vencida}'),
 ('whatsapp','WhatsApp e conversas','Painel','atendimento','Ler e responder conversas.','Mostra a conversa inteira e respeita as 24 horas da Meta.','{mensagens,leads,conversa_cliente,contatos_divulgacao,fotos_whatsapp}','WhatsApp (Meta)','Pedidos, funil e LIA','Administração e equipe','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{tec_whatsapp_entrega,tec_modelo_inexistente,cmp_envio_apos_saida}'),
 ('relatorios','Relatórios','Painel','dados','Resumir os números do período.','Usa os mesmos números das outras telas.','{leads,envios,pagamentos}','','Decisões','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('equipe','Equipe e permissões','Painel','seguranca','Liberar e retirar acessos.','Só a administração muda papéis.','{perfis,prestador_acesso,leads}','','Todas as telas','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{seg_acesso_pendente,ris_admin_unica}'),
 ('lixeira','Lixeira','Painel','dados','Guardar o que foi retirado.','Permite restaurar. Nada some de vez.','{leads}','','Cadastros','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('config','Configurações','Painel','tecnologia','Ajustar regras e chaves.','Chaves secretas nunca aparecem na tela.','{config}','Meta, Mercado Pago, Resend, Instagram','Todo o sistema','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{ope_aprovacao_automatica}'),
 ('historico','Histórico e auditoria','Painel','compliance','Ver quem mudou o quê.','Registra cada mudança com data e autor.','{historico,leads,perfis,auditoria}','','Investigação de problemas','Administração','A tela é aberta em computador e celular, com dados inventados, antes de cada publicação.','{}'),
 ('saude','Saúde do sistema','Painel','tecnologia','Mostrar rotinas, filas e falhas.','Mostra as últimas 24 horas.','{backup_fila,emails,mensagens}','','Avisos por e-mail','Administração','Sem teste automático registrado.','{tec_rotina_desligada,ris_fora_do_backup}'),
 ('inicio_site','Página inicial','Site','marketing','Apresentar a Facilita JF.','Leva o cliente ao pedido e o prestador ao cadastro.','{}','','Pedidos e cadastros','Qualquer visitante','Sem teste automático registrado.','{}'),
 ('pedir','Pedir um serviço','Site','atendimento','Receber pedidos de clientes.','Grava o pedido com o aceite da privacidade.','{envios}','WhatsApp','Pedidos','Qualquer visitante','Sem teste automático registrado.','{cmp_consentimento,dad_pedido_sem_contato}'),
 ('seja','Seja prestador','Site','comercial','Receber cadastros de prestadores.','Grava a ficha com o aceite da privacidade.','{envios}','WhatsApp, e-mail','Cadastros recebidos','Qualquer visitante','Sem teste automático registrado.','{cmp_consentimento}'),
 ('vitrine','Prestadores no site','Site','operacoes','Mostrar os prestadores ativos.','Mostra só perfis publicados.','{prestador_perfil,leads}','','Pedidos','Qualquer visitante','Sem teste automático registrado.','{dad_status_publicacao}'),
 ('portal','Portal do prestador','Site','operacoes','Permitir que o prestador cuide do próprio perfil.','Cada prestador vê só os próprios dados.','{prestador_acesso,prestador_perfil,faturas}','E-mail','Publicação no site','Prestador com login','A entrada e a troca de senha têm teste automático.','{ope_perfil_sem_revisao}'),
 ('pagar','Página de pagamento','Site','financeiro','Receber a mensalidade.','Mostra o valor certo e volta com a confirmação.','{faturas,leads}','Mercado Pago','Cobranças e publicação','Quem tem o link','Sem teste automático registrado.','{fin_gateway,fin_valor_fora}'),
 ('fotos','Envio de fotos','Site','operacoes','Receber fotos do prestador e do pedido.','Aceita só imagem e só com o link certo.','{fotos_whatsapp,prestador_perfil}','','Perfil e pedido','Quem tem o link','Sem teste automático registrado.','{}'),
 ('sair_lista','Sair da lista','Site','compliance','Parar de receber e-mails.','Retira a pessoa da lista na hora.','{leads,emails}','','Prospecção','Quem recebeu o e-mail','Sem teste automático registrado.','{cmp_saida_ainda_ativa}'),
 ('textos','Termos e privacidade','Site','juridico','Informar as regras e o uso dos dados.','O texto combina com o que o sistema faz.','{}','','Todos os formulários','Qualquer visitante','Sem teste automático registrado.','{}'),
 ('robo','Robô do WhatsApp','Automação','atendimento','Conversar e abordar dentro do limite.','Respeita horário, limite e quem pediu para parar.','{mensagens,leads,conversa_cliente,config,pedido_ofertas}','WhatsApp (Meta), Anthropic','Pedidos e funil','Automático','Conferido por outra parte do projeto; o resultado não chega aqui.','{ate_aceite_sem_registro,cmp_envio_apos_saida}'),
 ('backup','Cópia de segurança','Automação','riscos','Guardar uma cópia semanal dos dados.','Roda todo domingo e termina sem pendência.','{backup_fila}','Armazenamento','Recuperação de dados','Automático','A recuperação de uma cópia ainda não foi testada pela auditoria.','{ris_fora_do_backup}')
on conflict (id) do update set nome=excluded.nome, local=excluded.local, setor=excluded.setor, finalidade=excluded.finalidade, esperado=excluded.esperado, dados=excluded.dados, integra=excluded.integra, afeta=excluded.afeta, acesso=excluded.acesso, teste=excluded.teste, regras=excluded.regras;

create or replace function public.aud_n(n bigint, um text, muitos text) returns text language sql immutable set search_path to 'public' as $$ select n || ' ' || case when n = 1 then um else muitos end $$;

-- Uma consulta por regra, só leitura. Cada linha devolvida é uma ocorrência; a evidência leva números e códigos internos, nunca telefone ou e-mail.
create or replace function public.aud_checa(p_regra text)
 returns table(chave text, setor text, tipo text, prioridade int, titulo text, causa text, impacto text, plano text, evidencia jsonb)
 language plpgsql stable security definer set search_path to 'public'
as $function$
#variable_conflict use_column
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  case p_regra
  when 'dir_vigia_lia' then return query
    select a.chave, case when a.chave like 'demanda:%' then 'comercial' when a.chave like 'pagantes%' then 'operacoes' when a.chave ~ '^(faturas|cobranc)' then 'financeiro' when a.chave = 'sem_gastos' then 'controladoria'
        when a.chave ~ '^cadastros' then 'dados' when a.chave ~ '^saude:(pedidos|conversas)' then 'atendimento' when a.chave ~ '^saude' then 'tecnologia' else 'diretoria' end,
      a.tipo, case when a.tipo = 'oportunidade' then 4 when a.nivel = 'alto' then 1 when a.nivel = 'medio' then 3 else 4 end,
      a.titulo, 'Encontrado pela verificação da LIA. A causa ainda não foi investigada pela auditoria.', a.impacto, a.sugestao, jsonb_build_object('origem','LIA','vezes',a.vezes,'desde',a.visto_primeiro)
    from lia_achados a where a.situacao = 'aberto';
  when 'dir_aprovacao_parada' then return query
    select 'todas', null::text, 'problema', 2, aud_n(count(*), 'aprovação espera', 'aprovações esperam') || ' há mais de 24 horas', 'Ninguém decidiu ainda.', 'O que depende da decisão fica parado.', 'Abrir LIA, aba Aprovações, e aprovar ou recusar.', jsonb_build_object('total',count(*),'mais_antiga',min(x.pedido_em))
    from lia_aprovacoes x where x.situacao = 'pendente' and x.pedido_em < now() - interval '24 hours' having count(*) > 0;
  when 'dir_tarefa_atrasada' then return query
    select 'todas', null::text, 'problema', 3, aud_n(count(*), 'tarefa atrasada', 'tarefas atrasadas') || ' há mais de 2 dias', 'O prazo passou sem ninguém encerrar.', 'O problema que gerou a tarefa pode continuar.', 'Abrir LIA, aba Tarefas, e concluir, cancelar ou mudar o prazo.', jsonb_build_object('total',count(*),'mais_antiga',min(t.vence))
    from lia_tarefas t where t.situacao = 'aberta' and t.vence < (now() at time zone 'America/Sao_Paulo')::date - 2 having count(*) > 0;
  when 'fin_pagamento_fatura' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'pagamento recebido', 'pagamentos recebidos') || ' sem fatura paga', 'A baixa automática pode ter falhado.', 'O prestador pode ser cobrado de novo por algo que já pagou.', 'Conferir em Financeiro e registrar a fatura como paga depois de confirmar o recebimento.', jsonb_build_object('total',count(*),'leads',(array_agg(p.lead_id))[1:20])
    from pagamentos p where not coalesce(p.teste,false) and p.status in ('approved','purchase_approved') and p.lead_id is not null
      and not exists (select 1 from faturas f where f.lead_id = p.lead_id and f.situacao = 'paga' and f.pago_em between (p.pago_em at time zone 'America/Sao_Paulo')::date - 3 and (p.pago_em at time zone 'America/Sao_Paulo')::date + 3) having count(*) > 0;
  when 'fin_pagamento_orfao' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'pagamento', 'pagamentos') || ' sem prestador ligado', 'O pagamento chegou com um contato que não bate com o cadastro.', 'Quem pagou pode estar fora do site.', 'Achar o cadastro em Financeiro e ligar o pagamento a ele.', jsonb_build_object('total',count(*))
    from pagamentos p where not coalesce(p.teste,false) and not exists (select 1 from leads l where l.id = p.lead_id) having count(*) > 0;
  when 'fin_gateway' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(distinct e.lead_id), 'prestador com aviso', 'prestadores com aviso') || ' de pagamento confirmado e sem pagamento registrado', 'O aviso chegou, mas o pagamento não foi gravado.', 'O dinheiro entrou e o sistema não sabe.', 'Conferir no Mercado Pago e em Financeiro antes de corrigir.', jsonb_build_object('total',count(distinct e.lead_id),'leads',(array_agg(distinct e.lead_id))[1:20])
    from eventos_cakto e where e.evento = 'mercadopago approved' and e.lead_id is not null and coalesce(e.resultado,'') not ilike '%teste%'
      and not exists (select 1 from pagamentos p where p.lead_id = e.lead_id) having count(*) > 0;
  when 'fin_valor_fora' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'pagamento', 'pagamentos') || ' com valor fora da tabela', 'Preço de campanha, desconto combinado ou erro de cobrança.', 'O valor cobrado pode não ser o prometido no site.', 'Conferir em Financeiro se o valor foi combinado.', jsonb_build_object('total',count(*),'valores',array_agg(distinct p.valor),'leads',(array_agg(p.lead_id))[1:20])
    from pagamentos p where not coalesce(p.teste,false) and p.valor not in (9.90, 29.90) having count(*) > 0;
  when 'fin_fatura_vencida' then return query
    select 'todas', null::text, 'problema', 2, aud_n(count(*), 'mensalidade vencida', 'mensalidades vencidas') || ', no total de R$ ' || replace(sum(f.valor)::numeric(12,2)::text, '.', ','), 'O prestador não pagou ou a baixa não chegou.', 'Receita que não entrou.', 'Abrir Cobranças, conferir se já foi pago e seguir com a cobrança.', jsonb_build_object('total',count(*),'valor',sum(f.valor),'leads',(array_agg(f.lead_id))[1:20])
    from faturas f where f.situacao not in ('paga','cancelada') and f.vencimento < (now() at time zone 'America/Sao_Paulo')::date having count(*) > 0;
  when 'fin_contas_vencidas' then return query
    select 'todas', null::text, 'problema', 1, aud_n(count(*), 'conta a pagar vencida', 'contas a pagar vencidas'), 'Conta sem pagamento registrado.', 'Pode gerar multa ou cortar um serviço.', 'Conferir em Financeiro. O pagamento é sempre feito por você.', jsonb_build_object('total',count(*),'valor',sum(c.valor),'contas',(array_agg(c.id))[1:20])
    from contas_pagar c where c.pago_em is null and not coalesce(c.cancelada,false) and c.vencimento < (now() at time zone 'America/Sao_Paulo')::date having count(*) > 0;
  when 'fin_contas_repetidas' then return query
    select 'todas', null::text, 'problema', 2, aud_n(count(*), 'conta aparece repetida', 'contas aparecem repetidas'), 'Lançamento feito duas vezes.', 'Risco de pagar em dobro.', 'Conferir em Financeiro e cancelar a repetida.', jsonb_build_object('total',count(*),'contas',array_agg(x.ids))
    from (select string_agg(c.id::text, ',') ids from contas_pagar c where not coalesce(c.cancelada,false) group by lower(trim(c.descricao)), c.valor, c.vencimento having count(*) > 1) x having count(*) > 0;
  when 'ctl_gasto_fora' then return query
    select 'meta', null::text, 'problema', 2, 'O pagamento de US$ ' || replace(v.valor, '.', ',') || ' à Meta não está nos gastos', 'O pagamento foi confirmado, mas ninguém lançou em Financeiro.', 'Sem os gastos não dá para saber se a empresa tem lucro.', 'Lançar em Financeiro o valor em reais que saiu na fatura do cartão.', jsonb_build_object('valor_usd',v.valor,'pago_em',d.valor)
    from config v join config s on s.chave = 'meta_pagamento_status' and s.valor = 'pago' left join config d on d.chave = 'meta_pagamento_data'
    where v.chave = 'meta_pagamento_valor' and not exists (select 1 from gastos g where g.descricao ~* '\m(meta|whatsapp|facebook)\M') and not exists (select 1 from contas_pagar c where c.descricao ~* '\m(meta|whatsapp|facebook)\M');
  when 'ctl_sem_categoria' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'gasto', 'gastos') || ' sem categoria', 'O campo ficou vazio no lançamento.', 'O gasto não entra na divisão por tipo.', 'Preencher a categoria em Financeiro.', jsonb_build_object('total',count(*),'gastos',(array_agg(g.id))[1:20])
    from gastos g where coalesce(trim(g.categoria),'') = '' having count(*) > 0;
  when 'com_aprovado_sem_link' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'aprovado', 'aprovados') || ' há mais de 1 dia sem link de pagamento', 'O envio automático do link não saiu ou não foi registrado.', 'A pessoa quer entrar e não tem como pagar.', 'Abrir o cadastro e enviar o link pelo botão de aprovação.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l where l.status = 'aprovado' and l.apagado_em is null and l.vinculo is null and l.link_pagamento_quando is null
      and coalesce((select max(h.quando) from historico h where h.lead_id = l.id and h.status = 'aprovado'), l.atualizado) < now() - interval '1 day'
      and not exists (select 1 from mensagens m where m.lead_id = l.id and m.direcao = 'enviada' and (m.modelo = 'fj_cadastro_aprovado' or m.texto like '%/pagar/%') and m.situacao not in ('failed','falhou')) having count(*) > 0;
  when 'com_aprovado_sem_pagar' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'aprovado recebeu o link e não pagou', 'aprovados receberam o link e não pagaram') || ' há mais de 3 dias', 'Não há motivo registrado. Pode ser preço, dúvida ou esquecimento.', 'É a venda mais próxima de fechar, parada.', 'Conversar com cada um, dentro do limite de envios do dia, e anotar o motivo.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l where l.status = 'aprovado' and l.apagado_em is null and l.vinculo is null and not exists (select 1 from pagamentos p where p.lead_id = l.id and not coalesce(p.teste,false))
      and coalesce(l.link_pagamento_quando, (select max(m.criado) from mensagens m where m.lead_id = l.id and m.direcao = 'enviada' and (m.modelo = 'fj_cadastro_aprovado' or m.texto like '%/pagar/%') and m.situacao not in ('failed','falhou'))) < now() - interval '3 days' having count(*) > 0;
  when 'com_interessado_parado' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'interessado espera', 'interessados esperam') || ' resposta há mais de 24 horas', 'O robô não respondeu ou passou a conversa para uma pessoa.', 'O interesse esfria e a janela gratuita da Meta fecha.', 'Abrir LIA, aba Hoje, ou a conversa, e responder.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l cross join lateral (select m.direcao, m.criado from mensagens m where m.lead_id = l.id order by m.criado desc limit 1) u
    where l.status in ('interessado','quase-fechado','aprovado') and l.apagado_em is null and u.direcao = 'recebida' and u.criado between now() - interval '14 days' and now() - interval '24 hours' having count(*) > 0;
  when 'mkt_email_devolvido' then return query
    select 'prospeccao', null::text, 'problema', 2, round(100.0 * x.voltou / x.total) || '% dos e-mails de prospecção voltaram em 7 dias', 'A lista tem endereços antigos ou errados.', 'Muitos retornos podem levar a bloqueio do envio, inclusive dos e-mails de cobrança.', 'Validar os endereços antes de enviar e baixar o limite diário até o índice cair.', jsonb_build_object('enviados',x.total,'devolvidos',x.voltou)
    from (select count(*) total, count(*) filter (where e.situacao = 'bounced') voltou from emails e where e.tipo = 'prospeccao' and e.situacao <> 'fila' and e.criado > now() - interval '7 days') x where x.total >= 50 and x.voltou * 20 >= x.total;
  when 'mkt_campanha_parada' then return query
    select 'todas', null::text, 'oportunidade', 4, aud_n(count(*), 'campanha parada', 'campanhas paradas') || ' em rascunho', 'Ninguém decidiu usar ou descartar.', 'Datas boas podem passar.', 'Abrir a Central de Marketing e decidir. O número do WhatsApp está com poucos envios por escolha sua.', jsonb_build_object('total',count(*),'nomes',(array_agg(c.nome))[1:10])
    from crm_campanhas c where c.status = 'rascunho' and c.atualizada_em < now() - interval '3 days' having count(*) > 0;
  when 'mkt_post_atrasado' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'post não saiu', 'posts não saíram') || ' na hora marcada', 'Erro no Instagram ou rotina parada.', 'O perfil fica sem publicação.', 'Abrir Instagram, ver o erro do post e publicar de novo.', jsonb_build_object('total',count(*),'posts',(array_agg(p.id))[1:20])
    from posts p where p.status = 'erro' or (p.status = 'aprovado' and p.publicar_em < now() - interval '1 hour') having count(*) > 0;
  when 'mkt_sem_posts' then return query
    select 'agenda', null::text, 'problema', 3, 'Nenhum post aprovado para os próximos 3 dias', 'O calendário acabou ou falta aprovar.', 'O Instagram fica parado.', 'Criar ou aprovar posts em Marketing.', jsonb_build_object('proximo',(select min(p.publicar_em) from posts p where p.status = 'aprovado' and p.publicar_em > now()))
    where not exists (select 1 from posts p where p.status = 'aprovado' and p.publicar_em between now() and now() + interval '3 days');
  when 'crm_cadastro_incompleto' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'contato quente', 'contatos quentes') || ' sem bairro ou serviço', 'O dado não foi perguntado ou não foi guardado.', 'A pessoa não entra na busca certa quando chega um pedido.', 'Perguntar na próxima conversa e completar o cadastro.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l where l.status in ('interessado','quase-fechado','aprovado') and l.apagado_em is null and (coalesce(trim(l.bairro),'') = '' or coalesce(trim(l.categoria),'') = '') having count(*) > 0;
  when 'ate_aceite_sem_registro' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(distinct coalesce(m.lead_id, m.id::text)), 'prestador respondeu', 'prestadores responderam') || ' “Quero esse pedido” e o aceite não foi registrado', 'O robô não gravou qual pedido a pessoa quer.', 'O cliente fica sem o profissional que já aceitou, e o prestador fica sem retorno.', 'Falar com estes prestadores e conferir por que o robô não registrou.', jsonb_build_object('total',count(*),'ultima',max(m.criado),'leads',(array_agg(distinct m.lead_id))[1:20])
    from mensagens m where m.direcao = 'recebida' and m.texto ~* '^\s*quero esse pedido' and m.criado > now() - interval '14 days'
      and not exists (select 1 from pedido_ofertas o where o.lead_id = m.lead_id and o.resposta is not null and o.respondido >= m.criado - interval '5 minutes')
      and not exists (select 1 from leads l where l.id = m.lead_id and (l.conversa_dados->'quer_pedido'->>'quando')::timestamptz >= m.criado - interval '5 minutes') having count(*) > 0;
  when 'ate_pedido_parado' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'pedido parado', 'pedidos parados') || ' há mais de 5 dias depois de avisar prestadores', 'Ninguém registrou o que aconteceu depois do aviso.', 'O cliente pode ter ficado sem atendimento.', 'Perguntar ao cliente se resolveu e concluir ou reabrir o pedido.', jsonb_build_object('total',count(*),'mais_antigo',min(e.criado),'pedidos',(array_agg(e.id order by e.id))[1:20])
    from envios e where e.tipo = 'pedido' and e.apagado_em is null and e.etapa = 'avisado' and coalesce(e.etapa_quando, e.criado) < now() - interval '5 days' having count(*) > 0;
  when 'ate_sem_prestador' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'pedido', 'pedidos') || ' sem prestador em 30 dias', 'Não há prestador ativo para o serviço ou bairro.', 'O cliente não foi atendido.', 'Captar um prestador do serviço e avisar o cliente.', jsonb_build_object('total',count(*),'pedidos',(array_agg(e.id order by e.id))[1:20])
    from envios e where e.tipo = 'pedido' and e.apagado_em is null and e.etapa = 'sem_prestador' and e.criado > now() - interval '30 days' having count(*) > 0;
  when 'ate_sem_avaliacao' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'serviço feito', 'serviços feitos') || ' há mais de 3 dias sem nota do cliente', 'O cliente não respondeu ou não foi perguntado.', 'Sem notas não dá para medir a qualidade.', 'Pedir a nota ao cliente na próxima conversa.', jsonb_build_object('total',count(*),'pedidos',(array_agg(e.id order by e.id))[1:20])
    from envios e where e.tipo = 'pedido' and e.apagado_em is null and e.etapa = 'feito' and e.avaliacao is null and coalesce(e.etapa_quando, e.criado) < now() - interval '3 days' having count(*) > 0;
  when 'ope_perfil_sem_revisao' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'perfil no site mudou e não foi conferido', 'perfis no site mudaram e não foram conferidos'), 'O prestador alterou o perfil depois da conferência.', 'O cliente pode ver informação errada.', 'Abrir LIA, aba Hoje, e conferir o que mudou.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l join prestador_perfil p on p.lead_id = l.id where l.publicacao = 'publicado' and l.apagado_em is null and not coalesce(p.revisado,false) having count(*) > 0;
  when 'ope_perfil_incompleto' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'perfil publicado', 'perfis publicados') || ' sem foto ou sem faixa de preço', 'O prestador não preencheu.', 'O cliente tem menos motivo para escolher o perfil.', 'Pedir a foto e a faixa de preço ao prestador.', jsonb_build_object('sem_foto',count(*) filter (where x.foto),'sem_preco',count(*) filter (where x.preco),'leads',(array_agg(x.id))[1:20])
    from (select l.id, coalesce(p.foto_url,'') = '' and coalesce(cardinality(p.fotos),0) = 0 foto, coalesce(trim(p.faixa_preco),'') = '' preco from leads l left join prestador_perfil p on p.lead_id = l.id where l.publicacao = 'publicado' and l.apagado_em is null) x where x.foto or x.preco having count(*) > 0;
  when 'ope_aprovacao_automatica' then return query
    select 'config', null::text, 'problema', 3, 'Os cadastros estão sendo aprovados sem análise', 'A aprovação automática está ligada nas configurações.', 'O site diz que a equipe analisa o cadastro, e um cadastro ruim pode passar.', 'Escolher: desligar a aprovação automática, ou aceitar o risco e ajustar o texto do site.', jsonb_build_object('configuracao','aprovacao_auto')
    from config c where c.chave = 'aprovacao_auto' and c.valor = 'sim';
  when 'cmp_envio_apos_saida' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'mensagem automática', 'mensagens automáticas') || ' para quem pediu para parar, em 30 dias', 'O envio não conferiu a lista de quem pediu para parar.', 'Desrespeita o pedido da pessoa e a LGPD, e piora a nota do número.', 'Descobrir qual rotina enviou e corrigir antes do próximo envio.', jsonb_build_object('total',count(*),'mensagens',(array_agg(m.id))[1:20])
    from mensagens m where m.direcao = 'enviada' and m.modelo is not null and m.criado > now() - interval '30 days' and m.situacao not in ('failed','falhou')
      and (exists (select 1 from leads l join historico h on h.lead_id = l.id and h.status = 'nao-contatar' where l.id = m.lead_id and l.status = 'nao-contatar' and m.criado > h.quando + interval '10 minutes')
        or exists (select 1 from conversa_cliente c where c.nao_contatar and c.tel = right(regexp_replace(m.telefone, '\D', '', 'g'), 11) and m.criado > c.atualizado + interval '10 minutes')) having count(*) > 0;
  when 'cmp_saida_ainda_ativa' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'cadastro ativo', 'cadastros ativos') || ' com telefone que pediu para parar', 'O pedido ficou em um cadastro e não chegou ao outro.', 'A pessoa pode voltar a receber mensagem.', 'Marcar estes cadastros como “não contatar”.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l where l.apagado_em is null and l.status not in ('nao-contatar','lixeira','numero-errado') and l.tel in (select c.tel from conversa_cliente c where c.nao_contatar union select b.tel from leads b where b.status = 'nao-contatar') having count(*) > 0;
  when 'cmp_consentimento' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'formulário', 'formulários') || ' do site sem o aceite da privacidade', 'O formulário deixou passar sem o aceite.', 'Falta a prova de que a pessoa concordou.', 'Conferir o formulário do site.', jsonb_build_object('total',count(*),'envios',(array_agg(e.id))[1:20])
    from envios e where e.apagado_em is null and not coalesce(e.pela_facilita,false) and e.criado > now() - interval '30 days' and coalesce(e.dados->>'Concordou com a privacidade em','') = '' having count(*) > 0;
  when 'cmp_copias_antigas' then return query
    select 'todas', null::text, 'problema', 3, aud_n(count(*), 'tabela de cópia antiga continua', 'tabelas de cópia antiga continuam') || ' no banco', 'Cópias feitas antes de mudanças e nunca retiradas.', 'Guardam dados pessoais além do necessário.', 'Confirmar que o backup está bom e autorizar a retirada. Nada é apagado sem você.', jsonb_build_object('total',count(*),'tabelas',array_agg(c.relname::text order by c.relname))
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname ~ '(^backup_|_antiga$)' and c.relname <> 'backup_fila' having count(*) > 0;
  when 'tec_whatsapp_entrega' then return query
    select '7dias', null::text, 'problema', 1, round(100.0 * x.falhou / x.total) || '% das mensagens de WhatsApp não foram entregues em 7 dias', 'Números sem WhatsApp e limite da Meta para um número com nota baixa.', 'Paga-se o esforço sem alcançar a pessoa, e a nota do número pode cair mais.', 'Manter poucos envios, só para quem já conversou, até a nota melhorar.', jsonb_build_object('enviadas',x.total,'nao_entregues',x.falhou)
    from (select count(*) total, count(*) filter (where m.situacao in ('failed','falhou')) falhou from mensagens m where m.direcao = 'enviada' and m.criado > now() - interval '7 days') x where x.total >= 50 and x.falhou * 100 >= x.total * 15;
  when 'tec_modelo_inexistente' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'mensagem recusada', 'mensagens recusadas') || ' pela Meta por erro no modelo, em 7 dias', 'O modelo não existe, não foi aprovado no idioma ou recebeu dados errados.', 'Quem deveria receber não recebeu nada.', 'Conferir o nome do modelo na Meta e a parte do sistema que o usa.', jsonb_build_object('total',count(*),'modelos',array_agg(distinct m.modelo),'ultima',max(m.criado))
    from mensagens m where m.direcao = 'enviada' and m.criado > now() - interval '7 days' and m.erro ~ '(#13200[0-9]|#13201[0-9]|#100\M)' having count(*) > 0;
  when 'tec_rotina_desligada' then return query
    select j.jobname::text, null::text, 'problema', 2, 'A rotina “' || j.jobname || '” está desligada', 'Alguém desligou ou uma mudança a desativou.', 'O que ela fazia deixou de acontecer.', 'Confirmar se foi de propósito. Se foi, aceitar o risco; se não, religar.', jsonb_build_object('agenda',j.schedule)
    from cron.job j where not j.active;
  when 'seg_rls' then return query
    select c.relname::text, null::text, 'problema', 0, 'A tabela “' || c.relname || '” está sem proteção', 'Foi criada sem ligar a proteção por linha.', 'Os dados dela podem ficar visíveis a quem não deveria.', 'Ligar a proteção por linha e conferir quem acessa.', jsonb_build_object('tabela',c.relname)
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') and not c.relrowsecurity;
  when 'seg_anon_funcao' then return query
    select p.oid::regprocedure::text, null::text, 'problema', 0, 'Um visitante consegue chamar a função “' || p.proname || '”', 'A permissão pública não foi retirada quando a função foi criada.', 'Alguém de fora pode ler ou mudar dados.', 'Retirar a permissão pública da função.', jsonb_build_object('funcao',p.oid::regprocedure::text)
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype <> 'trigger'::regtype and p.proname <> 'vitrine_prestadores' and has_function_privilege('anon', p.oid, 'execute');
  when 'seg_politica_aberta' then return query
    select p.tablename || '.' || p.policyname, null::text, 'problema', 1, 'A tabela “' || p.tablename || '” tem uma permissão sem condição', 'A regra de acesso libera todas as linhas.', 'Qualquer pessoa com acesso ao site pode ver ou mudar tudo nela.', 'Restringir a regra “' || p.policyname || '”.', jsonb_build_object('tabela',p.tablename,'regra',p.policyname,'operacao',p.cmd)
    from pg_policies p where p.schemaname = 'public' and (trim(coalesce(p.qual,'')) = 'true' or trim(coalesce(p.with_check,'')) = 'true') and p.roles && array['public','anon','authenticated']::name[];
  when 'seg_sem_caminho' then return query
    select 'todas', null::text, 'problema', 2, aud_n(count(*), 'função com poder total', 'funções com poder total') || ' sem caminho fixo', 'Faltou travar o caminho de busca ao criar.', 'Facilita um ataque por troca de objetos.', 'Fixar o caminho de busca na função.', jsonb_build_object('funcoes',array_agg(p.proname::text))
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef and not exists (select 1 from unnest(p.proconfig) x where x like 'search_path=%') having count(*) > 0;
  when 'seg_acesso_pendente' then return query
    select 'todos', null::text, 'problema', 3, aud_n(count(*), 'pedido de acesso ao painel espera', 'pedidos de acesso ao painel esperam') || ' há mais de 2 dias', 'Ninguém aprovou nem recusou.', 'Pode ser alguém da equipe sem acesso, ou alguém que não deveria entrar.', 'Abrir Equipe e decidir cada um.', jsonb_build_object('total',count(*),'mais_antigo',min(p.criado))
    from perfis p where p.papel = 'pendente' and p.criado < now() - interval '2 days' having count(*) > 0;
  when 'sft_item_sumiu' then return query
    select i.tipo || ':' || i.nome, null::text, 'problema', 2, 'Sumiu do sistema: ' || i.tipo || ' “' || i.nome || '”', 'Uma mudança recente retirou ou trocou o nome.', 'O que dependia dela pode ter parado.', 'Confirmar se foi de propósito. Se foi, aceitar o risco para encerrar o aviso.', jsonb_build_object('tipo',i.tipo,'sumiu_em',i.sumiu_em)
    from aud_itens i where i.sumiu_em is not null order by i.sumiu_em desc limit 20;
  when 'sft_modulo_quebrado' then return query
    select m.id, null::text, 'problema', 1, 'A tela “' || m.nome || '” usa tabela que não existe', 'A tabela foi retirada ou mudou de nome.', 'A tela pode abrir com erro.', 'Conferir a tela e corrigir a tabela ou o inventário.', jsonb_build_object('tabelas',array_agg(d.t))
    from aud_modulos m cross join lateral unnest(m.dados) d(t) where to_regclass('public.' || quote_ident(d.t)) is null group by m.id, m.nome;
  when 'dad_status_publicacao' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'prestador', 'prestadores') || ' com situação diferente do que está no site', 'A situação mudou e a publicação não acompanhou, ou falta conferir o perfil.', 'Quem tem direito fica fora do site, ou quem não tem continua nele.', 'Abrir cada cadastro e conferir a publicação.', jsonb_build_object('ativo_fora_do_site',count(*) filter (where x.elegivel),'no_site_sem_direito',count(*) filter (where not x.elegivel),'leads',(array_agg(x.id))[1:20])
    from (select l.id, l.publicacao, prestador_elegivel(l.situacao_cadastral, l.situacao_operacional, l.vinculo, l.cortesia_ate) elegivel from leads l where l.apagado_em is null and (l.vinculo is not null or l.publicacao = 'publicado')) x where x.elegivel <> (coalesce(x.publicacao,'') = 'publicado') having count(*) > 0;
  when 'dad_pagante_sem_pagamento' then return query
    select 'todos', null::text, 'problema', 1, aud_n(count(*), 'prestador marcado como pagante', 'prestadores marcados como pagantes') || ' sem pagamento', 'Marcação feita à mão ou pagamento não gravado.', 'A receita e o número de assinantes ficam errados.', 'Conferir em Financeiro e corrigir o vínculo.', jsonb_build_object('total',count(*),'leads',(array_agg(l.id))[1:20])
    from leads l where l.vinculo = 'pagante' and l.apagado_em is null and not exists (select 1 from pagamentos p where p.lead_id = l.id and not coalesce(p.teste,false)) having count(*) > 0;
  when 'dad_pedido_sem_contato' then return query
    select 'todos', null::text, 'problema', 2, aud_n(count(*), 'pedido', 'pedidos') || ' sem um WhatsApp válido', 'O formulário deixou passar um número incompleto.', 'Ninguém consegue falar com o cliente.', 'Procurar o contato na conversa e corrigir o pedido.', jsonb_build_object('total',count(*),'pedidos',(array_agg(e.id))[1:20])
    from envios e where e.tipo = 'pedido' and e.apagado_em is null and coalesce(e.etapa,'novo') not in ('feito','cancelado') and length(regexp_replace(coalesce(e.dados->>'WhatsApp',''), '\D', '', 'g')) < 10 having count(*) > 0;
  when 'est_meta_ritmo' then return query
    select 'prestadores', null::text, 'problema', 2, 'O ritmo está abaixo da meta: ' || x.novos || ' novos em 7 dias, e a meta pede ' || replace(x.precisa::text, '.', ',') || ' por semana', 'Entram menos pagantes do que a meta exige.', 'Neste ritmo, a meta de ' || x.alvo || ' não chega no prazo.', 'Rever o funil na aba Gestão da LIA e decidir: mais captação, outro prazo ou outro alvo.', jsonb_build_object('ativos',x.agora,'alvo',x.alvo,'prazo',x.prazo,'novos_7_dias',x.novos,'precisa_por_semana',x.precisa)
    from (select (m->>'agora')::numeric agora, (m->>'alvo')::numeric alvo, m->>'prazo' prazo, (m->>'por_semana')::numeric precisa,
            (select count(*) from (select p.lead_id from pagamentos p where not coalesce(p.teste,false) group by p.lead_id having min(p.pago_em) > now() - interval '7 days') n) novos
          from jsonb_array_elements(lia_metas_agora()) m where m->>'chave' = 'prestadores_ativos') x where x.precisa > x.novos;
  when 'ris_admin_unica' then return query
    select 'admin', null::text, 'problema', 3, 'Só uma pessoa administra o sistema', 'Nenhum segundo acesso de administração foi criado.', 'Se essa pessoa perder o acesso, ninguém consegue decidir nem corrigir.', 'Escolher alguém de confiança para o segundo acesso, ou aceitar o risco.', jsonb_build_object('administradores',count(*))
    from perfis p where p.papel = 'admin' having count(*) < 2;
  when 'ris_fora_do_backup' then return query
    select 'todas', null::text, 'problema', 2, aud_n(count(*), 'tabela em uso está', 'tabelas em uso estão') || ' fora do backup semanal', 'A lista do backup não foi atualizada quando a tabela nasceu.', 'Se houver uma perda, esses dados não voltam.', 'Incluir as tabelas na lista do backup.', jsonb_build_object('total',count(*),'tabelas',array_agg(c.relname::text order by c.relname))
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.reltuples > 0 and c.relname !~ '(^backup_|_antiga$)' and c.relname <> 'config' -- config guarda chaves e fica fora de propósito
      and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'backup_semanal' and position('''' || c.relname || '''' in p.prosrc) > 0) having count(*) > 0;
  else raise exception 'regra sem verificação: %', p_regra;
  end case;
end $function$;

-- Inventário automático da estrutura. Guarda só uma marca do conteúdo, nunca o comando ou o código.
create or replace function public.aud_inventaria() returns void language plpgsql security definer set search_path to 'public' as $function$
declare agora jsonb;
begin
  select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'nome', x.nome, 'marca', x.marca)) into agora from (
    select 'tabela', c.relname, md5(string_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod), ',' order by a.attnum)) from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m') group by c.relname
    union all select 'função', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', md5(p.prosrc) from pg_proc p where p.pronamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
    union all select 'rotina', j.jobname::text, md5(j.schedule || j.command || j.active) from cron.job j where j.jobname is not null
    union all select 'permissão', p.tablename || ': ' || p.policyname, md5(concat(p.cmd, p.roles::text, p.qual, p.with_check)) from pg_policies p where p.schemaname = 'public'
    union all select 'gatilho', c.relname || ': ' || t.tgname, md5(pg_get_triggerdef(t.oid)) from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal
  ) x(tipo, nome, marca);
  insert into aud_itens as i(tipo, nome, marca) select a.tipo, a.nome, a.marca from jsonb_to_recordset(agora) a(tipo text, nome text, marca text)
    on conflict (tipo, nome) do update set mudou_em = now(), marca = excluded.marca, sumiu_em = null where i.marca <> excluded.marca or i.sumiu_em is not null;
  update aud_itens i set sumiu_em = now() where i.sumiu_em is null and not exists (select 1 from jsonb_to_recordset(agora) a(tipo text, nome text) where a.tipo = i.tipo and a.nome = i.nome);
end $function$;

create or replace function public.aud_rodar(p_gatilho text default 'rotina') returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare ex bigint; ini timestamptz; g aud_regras; r record; o aud_ocorrencias; t lia_tarefas; tem boolean; n int; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ok int := 0; v_err int := 0; v_sem int := 0; v_novas int := 0; v_reab int := 0; v_res int := 0; graves text[] := '{}'; ch text;
begin
  if not pg_try_advisory_xact_lock(hashtext('aud_rodar')) then return jsonb_build_object('ocupada', true); end if;
  insert into aud_execucoes(gatilho, por) values (p_gatilho, auth.uid()) returning id, inicio into ex, ini;
  perform aud_inventaria();
  for g in select * from aud_regras where ligada order by setor, id loop
    ini := clock_timestamp(); n := 0;
    begin
      if g.base is not null then
        execute format('select exists(select 1 from public.%I)', g.base) into tem;
        if not tem then
          insert into aud_resultados(execucao, regra, resultado, ms) values (ex, g.id, 'sem_dados', extract(milliseconds from clock_timestamp() - ini)::int); v_sem := v_sem + 1; continue;
        end if;
      end if;
      for r in select * from aud_checa(g.id) loop
        n := n + 1; ch := g.id || ':' || r.chave;
        select * into o from aud_ocorrencias where chave = ch;
        if not found then
          insert into aud_ocorrencias(chave, regra, setor, tipo, prioridade, titulo, causa, impacto, plano, evidencia, prazo, visto_ultimo)
            values (ch, g.id, coalesce(r.setor, g.setor), r.tipo, r.prioridade, r.titulo, r.causa, r.impacto, r.plano, r.evidencia, hoje + (array[0,1,7,30,90])[r.prioridade + 1], ini) returning * into o;
          insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Encontrada', r.titulo);
          v_novas := v_novas + 1; if p_gatilho = 'rotina' and r.prioridade <= 1 and g.id <> 'dir_vigia_lia' then graves := graves || r.titulo; end if;
        elsif o.situacao = 'resolvida' or (o.situacao = 'aceita' and r.prioridade < o.prioridade) then
          update aud_ocorrencias set situacao = 'reaberta', vezes = vezes + 1, inicio = now(), resolvido_em = null, prioridade = r.prioridade, titulo = r.titulo, causa = r.causa, impacto = r.impacto, plano = r.plano, evidencia = r.evidencia,
            prazo = hoje + (array[0,1,7,30,90])[r.prioridade + 1], visto_ultimo = ini where id = o.id;
          insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Reaberta', case when o.situacao = 'aceita' then 'Ficou mais grave do que quando o risco foi aceito. ' else 'O problema voltou. ' end || r.titulo);
          v_reab := v_reab + 1; if p_gatilho = 'rotina' and r.prioridade <= 1 and g.id <> 'dir_vigia_lia' then graves := graves || r.titulo; end if;
        else
          if o.titulo <> r.titulo or o.prioridade <> r.prioridade then insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Mudou', 'De: ' || o.titulo || ' (P' || o.prioridade || '). Para: ' || r.titulo || ' (P' || r.prioridade || ').'); end if;
          update aud_ocorrencias set setor = coalesce(r.setor, g.setor), tipo = r.tipo, prioridade = r.prioridade, titulo = r.titulo, causa = r.causa, impacto = r.impacto, plano = r.plano, evidencia = r.evidencia, visto_ultimo = ini,
            prazo = case when r.prioridade < o.prioridade then least(o.prazo, hoje + (array[0,1,7,30,90])[r.prioridade + 1]) else o.prazo end where id = o.id;
        end if;
      end loop;
      -- só sai da lista o que esta mesma regra acabou de verificar e não encontrou mais
      for o in update aud_ocorrencias set situacao = 'resolvida', resolvido_em = now() where regra = g.id and situacao <> 'resolvida' and visto_ultimo < ini returning * loop
        insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Resolvida', o.titulo || '. A verificação rodou de novo e não encontrou mais.');
        update lia_tarefas set situacao = 'feita', resultado = 'A Auditoria 360° verificou de novo e o problema não aparece mais.', encerrada_em = now() where chave = 'auditoria:' || o.chave and situacao = 'aberta';
        v_res := v_res + 1;
      end loop;
      insert into aud_resultados(execucao, regra, resultado, quantas, ms) values (ex, g.id, case when n > 0 then 'ocorrencia' else 'ok' end, n, (extract(epoch from clock_timestamp() - ini) * 1000)::int);
      v_ok := v_ok + 1;
    exception when others then
      insert into aud_resultados(execucao, regra, resultado, ms, erro) values (ex, g.id, 'erro', (extract(epoch from clock_timestamp() - ini) * 1000)::int, left(sqlerrm, 300)); v_err := v_err + 1;
    end;
  end loop;
  -- P0 a P2 viram tarefa na fila da LIA; o que a LIA já achou fica só com ela
  for o in select * from aud_ocorrencias where prioridade <= 2 and situacao in ('nova','reaberta','em_execucao') and regra <> 'dir_vigia_lia' order by prioridade, id loop
    select * into t from lia_tarefas where chave = 'auditoria:' || o.chave and criado >= o.inicio order by (situacao = 'aberta') desc, id desc limit 1;
    if found and t.situacao = 'aberta' then
      update lia_tarefas set titulo = left(o.titulo, 200), detalhe = left(o.plano, 2000), prioridade = greatest(o.prioridade, 1) where id = t.id and (titulo, prioridade) is distinct from (left(o.titulo, 200), greatest(o.prioridade, 1));
      continue;
    elsif found and (t.situacao = 'cancelada' or t.encerrada_em > now() - interval '7 days') then continue;
    elsif found then
      update aud_ocorrencias set situacao = 'reaberta', vezes = vezes + 1, inicio = now(), prazo = hoje + (array[0,1,7])[prioridade + 1] where id = o.id;
      insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Reaberta', 'A tarefa foi marcada como feita há mais de 7 dias, mas a verificação ainda encontra o problema.'); v_reab := v_reab + 1;
    end if;
    insert into lia_tarefas(titulo, detalhe, prioridade, vence, origem, chave) values (left(o.titulo, 200), left(o.plano, 2000), greatest(o.prioridade, 1), hoje + (array[0,1,7])[o.prioridade + 1], 'rotina', 'auditoria:' || o.chave) on conflict do nothing;
    insert into aud_historico(ocorrencia, execucao, acao, detalhe) values (o.id, ex, 'Tarefa criada na LIA', o.titulo);
  end loop;
  if cardinality(graves) > 0 then
    insert into emails(tipo, para, extra) select 'admin_alerta', p.email, jsonb_build_object('evento', 'Auditoria 360°: precisa de atenção', 'texto', left(array_to_string(graves, ' | '), 1500)) from perfis p where p.papel = 'admin' and coalesce(p.email,'') <> '';
  end if;
  update aud_execucoes set fim = clock_timestamp(), ok = v_ok, erros = v_err, sem_dados = v_sem, novas = v_novas, reabertas = v_reab, resolvidas = v_res where id = ex;
  return jsonb_build_object('id', ex, 'ok', v_ok, 'erros', v_err, 'sem_dados', v_sem, 'novas', v_novas, 'reabertas', v_reab, 'resolvidas', v_res);
end $function$;

create or replace function public.aud_relatar(p_tipo text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare dias int := case p_tipo when 'diaria' then 1 when 'semanal' then 7 else 30 end; ini timestamptz := now() - make_interval(days => dias); d jsonb;
begin
  select jsonb_build_object('desde', ini,
    'abertas', (select coalesce(jsonb_object_agg('P' || prioridade, n), '{}') from (select prioridade, count(*) n from aud_ocorrencias where situacao not in ('resolvida','aceita') group by 1) x),
    'encontradas', (select count(*) from aud_historico where acao = 'Encontrada' and quando >= ini), 'reabertas', (select count(*) from aud_historico where acao = 'Reaberta' and quando >= ini), 'resolvidas', (select count(*) from aud_historico where acao = 'Resolvida' and quando >= ini),
    'atrasadas', (select count(*) from aud_ocorrencias where situacao not in ('resolvida','aceita') and prazo < (now() at time zone 'America/Sao_Paulo')::date),
    'graves', (select coalesce(jsonb_agg(jsonb_build_object('titulo', titulo, 'setor', setor, 'prioridade', prioridade) order by prioridade, id), '[]') from aud_ocorrencias where situacao not in ('resolvida','aceita') and prioridade <= 1),
    'corrigidos', (select coalesce(jsonb_agg(titulo), '[]') from (select titulo from aud_ocorrencias where resolvido_em >= ini order by resolvido_em desc limit 20) x),
    'falharam', (select coalesce(jsonb_agg(g.nome), '[]') from aud_resultados r join aud_regras g on g.id = r.regra where r.execucao = (select max(id) from aud_execucoes where fim is not null) and r.resultado = 'erro'),
    'numeros', lia_numeros(ini, now()), 'antes', lia_numeros(ini - make_interval(days => dias), ini)) into d;
  insert into aud_relatorios(tipo, dia, dados) values (p_tipo, (now() at time zone 'America/Sao_Paulo')::date, d) on conflict (tipo, dia) do update set dados = excluded.dados, criado = now();
end $function$;

create or replace function public.aud_rotina() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r jsonb; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if coalesce((select valor from config where chave = 'auditoria_ligada'), 'sim') <> 'sim' then return jsonb_build_object('desligada', true); end if;
  r := aud_rodar('rotina'); perform aud_relatar('diaria');
  if extract(isodow from hoje) = 1 then perform aud_relatar('semanal'); end if;
  if extract(day from hoje) = 1 then perform aud_relatar('mensal'); end if;
  return r;
end $function$;

-- Funções da tela: só a administração.
create or replace function public.aud_painel() returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare ult bigint;
begin
  perform lia_so_admin(); select max(id) into ult from aud_execucoes where fim is not null;
  return jsonb_build_object(
    'execucao', (select to_jsonb(e) - 'por' from aud_execucoes e where id = ult),
    'execucoes', (select coalesce(jsonb_agg(to_jsonb(x) - 'por'), '[]') from (select * from aud_execucoes where fim is not null order by id desc limit 14) x),
    'setores', (select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'aplica', s.aplica, 'limite', s.limite, 'regras', (select count(*) from aud_regras g where g.setor = s.id),
        'verificadas', (select count(*) from aud_regras g join aud_resultados r on r.regra = g.id and r.execucao = ult where g.setor = s.id and r.resultado in ('ok','ocorrencia')),
        'abertas', (select count(*) from aud_ocorrencias o where o.setor = s.id and o.situacao not in ('resolvida','aceita')), 'pior', (select min(prioridade) from aud_ocorrencias o where o.setor = s.id and o.situacao not in ('resolvida','aceita'))) order by s.ordem) from aud_setores s),
    'ocorrencias', (select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object('tarefa', (select jsonb_build_object('id', t.id, 'situacao', t.situacao, 'vence', t.vence) from lia_tarefas t where t.chave = 'auditoria:' || o.chave order by t.id desc limit 1)) order by o.prioridade, o.id), '[]')
        from (select * from aud_ocorrencias where situacao <> 'resolvida' or resolvido_em > now() - interval '30 days' order by (situacao = 'resolvida'), prioridade, id limit 300) o),
    'regras', (select jsonb_agg(jsonb_build_object('id', g.id, 'nome', g.nome, 'setor', g.setor, 'verifica', g.verifica, 'ligada', g.ligada, 'resultado', r.resultado, 'quantas', r.quantas, 'erro', r.erro) order by s.ordem, g.id) from aud_regras g join aud_setores s on s.id = g.setor left join aud_resultados r on r.regra = g.id and r.execucao = ult),
    'modulos', (select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('problemas', (select count(*) from aud_ocorrencias o where o.regra = any(m.regras) and o.situacao not in ('resolvida','aceita'))) order by m.local, m.nome), '[]') from aud_modulos m),
    'itens', (select coalesce(jsonb_object_agg(tipo, n), '{}') from (select tipo, count(*) n from aud_itens where sumiu_em is null group by 1) x),
    'mudancas', (select coalesce(jsonb_agg(x), '[]') from (select tipo, nome, coalesce(sumiu_em, mudou_em, visto_primeiro) quando, case when sumiu_em is not null then 'Sumiu' when mudou_em is not null then 'Mudou' else 'Novo' end o_que from aud_itens
        where sumiu_em is not null or mudou_em is not null or visto_primeiro > (select min(visto_primeiro) from aud_itens) order by 3 desc limit 40) x),
    'relatorios', (select coalesce(jsonb_agg(x), '[]') from (select tipo, dia, criado, dados from aud_relatorios order by dia desc, tipo limit 20) x),
    'historico', (select coalesce(jsonb_agg(x), '[]') from (select h.quando, h.acao, h.detalhe, (select nome from perfis p where p.id = h.por) quem from aud_historico h order by h.id desc limit 60) x),
    'autonomia', jsonb_build_object('lia_envia', (select valor from config where chave = 'lia_auto'), 'lia_limite', (select valor from config where chave = 'lia_auto_limite_dia'), 'lia_pausada', (select valor from config where chave = 'lia_pausada'), 'aprovacao_auto', (select valor from config where chave = 'aprovacao_auto')),
    'ajustes', jsonb_build_object('ligada', coalesce((select valor from config where chave = 'auditoria_ligada'), 'sim') = 'sim', 'hora', coalesce((select valor from config where chave = 'auditoria_hora'), '6')::int));
end $function$;

create or replace function public.aud_historia(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin perform lia_so_admin();
  return (select coalesce(jsonb_agg(x), '[]') from (select h.quando, h.acao, h.detalhe, (select nome from perfis p where p.id = h.por) quem from aud_historico h where h.ocorrencia = p_id order by h.id desc limit 100) x);
end $function$;

create or replace function public.aud_rodar_agora() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin perform lia_so_admin(); return aud_rodar('pessoa'); end $function$;

-- "Resolvida" não é uma escolha: só a verificação marca. A pessoa pode encaminhar, esperar ou aceitar o risco.
create or replace function public.aud_situacao(p_id bigint, p_situacao text, p_nota text default null) returns void language plpgsql security definer set search_path to 'public' as $function$
declare o aud_ocorrencias; v_nota text := nullif(trim(left(p_nota, 500)), '');
begin
  perform lia_so_admin();
  if p_situacao not in ('em_execucao','aguardando_aprovacao','aguardando_terceiros','bloqueada','aceita') then raise exception 'Só a verificação marca uma ocorrência como resolvida.'; end if;
  if p_situacao in ('aceita','bloqueada') and v_nota is null then raise exception 'Escreva o motivo.'; end if;
  select * into o from aud_ocorrencias where id = p_id for update;
  if not found or o.situacao = 'resolvida' then raise exception 'Esta ocorrência já saiu da lista.'; end if;
  update aud_ocorrencias set situacao = p_situacao, nota = coalesce(v_nota, o.nota) where id = p_id;
  insert into aud_historico(ocorrencia, por, acao, detalhe) values (p_id, auth.uid(), case p_situacao when 'em_execucao' then 'Em execução' when 'aguardando_aprovacao' then 'Aguardando aprovação' when 'aguardando_terceiros' then 'Aguardando terceiros' when 'bloqueada' then 'Bloqueada' else 'Risco aceito' end, coalesce(v_nota, ''));
  if p_situacao = 'aceita' then update lia_tarefas set situacao = 'cancelada', resultado = left('Risco aceito na Auditoria 360°: ' || v_nota, 500), encerrada_em = now(), encerrada_por = auth.uid() where chave = 'auditoria:' || o.chave and situacao = 'aberta'; end if;
end $function$;

create or replace function public.aud_regra(p_id text, p_ligada boolean) returns void language plpgsql security definer set search_path to 'public' as $function$
begin perform lia_so_admin();
  update aud_regras set ligada = p_ligada where id = p_id and ligada <> p_ligada;
  if found then insert into aud_historico(por, acao, detalhe) values (auth.uid(), case when p_ligada then 'Regra ligada' else 'Regra desligada' end, (select nome from aud_regras where id = p_id)); end if;
end $function$;

create or replace function public.aud_ajustes(p_ligada boolean, p_hora int) returns void language plpgsql security definer set search_path to 'public' as $function$
begin perform lia_so_admin();
  if p_hora is null or p_hora not between 0 and 23 then raise exception 'A hora vai de 0 a 23.'; end if;
  insert into config(chave, valor) values ('auditoria_ligada', case when p_ligada then 'sim' else 'nao' end), ('auditoria_hora', p_hora::text) on conflict (chave) do update set valor = excluded.valor;
  perform cron.schedule('auditoria-360', '20 ' || (p_hora + 3) % 24 || ' * * *', 'select public.aud_rotina()');
  insert into aud_historico(por, acao, detalhe) values (auth.uid(), 'Ajustes', 'Rotina ' || case when p_ligada then 'ligada' else 'desligada' end || ', às ' || p_hora || 'h20.');
end $function$;

do $$ declare f record; begin
  for f in select oid::regprocedure s, proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'aud\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.proname in ('aud_painel','aud_historia','aud_rodar_agora','aud_situacao','aud_regra','aud_ajustes') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;

select cron.schedule('auditoria-360', '20 9 * * *', 'select public.aud_rotina()');
