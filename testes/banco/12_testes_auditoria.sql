-- Testes da Auditoria 360°. Banco novo, depois de 00 e 01. Dados inventados.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function nega(sql text, erro text, nome text) returns void language plpgsql as $$ begin execute sql; raise exception 'FALHOU: %', nome; exception when others then if sqlerrm not like erro then raise; end if; raise notice 'ok  %', nome; end $$;
alter table envios add situacao text default 'nova', add avaliacao smallint, add avaliacao_texto text, add lead_id text, add pela_facilita boolean not null default false;
alter table leads add temperatura int, add assumir_quando timestamptz, add criado timestamptz default now(), add link_pagamento_quando timestamptz, add publicacao text default 'oculto';
alter table mensagens add lead_id text, add modelo text, add texto text, add erro text, add tipo text;
alter table prestador_perfil add foto_url text default '', add fotos text[] not null default '{}', add revisado boolean not null default false, add faixa_preco text, add atualizado timestamptz default now();
alter table pedido_ofertas add respondido timestamptz; alter table perfis add criado timestamptz default now();
drop table historico, pagamentos, faturas, gastos, contas_pagar, crm_campanhas, conversa_cliente, posts, eventos_cakto;
create table historico(id bigserial, lead_id text, status text, quando timestamptz default now());
create table pagamentos(id text, lead_id text, valor numeric, status text default 'approved', teste boolean not null default false, pago_em timestamptz default now());
create table faturas(id bigserial, lead_id text, valor numeric, vencimento date, situacao text, pago_em date);
create table gastos(id bigserial, data date, descricao text, categoria text, valor numeric);
create table contas_pagar(id bigserial, descricao text, categoria text, valor numeric, vencimento date, pago_em date, cancelada boolean not null default false);
create table crm_campanhas(id uuid primary key default gen_random_uuid(), nome text not null, tipo_publico text not null default 'prestador', categoria text, status text not null default 'rascunho', mensagem_modelo text, atualizada_em timestamptz default now());
create table conversa_cliente(tel text primary key, nao_contatar boolean not null default false, atualizado timestamptz default now(), etapa text, funil_etapa text, dados jsonb default '{}');
create table posts(id bigserial, status text, publicar_em timestamptz, erro text);
create table eventos_cakto(id bigserial, evento text, lead_id text, resultado text);
create table if not exists valida_contatos(id int); create table if not exists valida_historico(id int); create table if not exists valida_execucoes(id int); create table if not exists valida_dominios(id int);
create function impede_exclusao() returns trigger language plpgsql as $$ begin raise exception 'não pode excluir'; end $$;
create function segredo_definido(p_chave text) returns boolean language sql stable security definer set search_path to 'public' as $$ select public.is_admin() and exists(select 1 from config where chave = p_chave and length(coalesce(valor,'')) >= 20) $$;
create function salvar_segredo(p_chave text, p_valor text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'só admin'; end if;
  if p_chave not in ('mp_access_token','abacate_api_key','resend_api_key','ig_token') then raise exception 'chave não permitida'; end if;
  if length(coalesce(p_valor,'')) < 20 then raise exception 'valor inválido'; end if;
  insert into config(chave, valor) values (p_chave, p_valor) on conflict (chave) do update set valor = excluded.valor;
end $function$;
insert into perfis(id,nome,email,papel) values ('00000000-0000-0000-0000-000000000001','Adm','a@t.invalid','admin'),('00000000-0000-0000-0000-000000000003','E','e@t.invalid','equipe');
\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222200100_lia_gestao.sql
create table antes as select proname, md5(prosrc) m from pg_proc where pronamespace='public'::regnamespace and proname not in ('confere','nega');
\i :raiz/supabase/migrations/20261223010100_auditoria_360.sql
\i :raiz/supabase/migrations/20261223010100_auditoria_360.sql
do $$ declare t text; begin for t in select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' loop execute format('alter table %I enable row level security', t); end loop; end $$;

select confere('25 setores e 47 regras', (select count(*) from aud_setores)=25 and (select count(*) from aud_regras)=47);
select confere('não muda nada que já existia', not exists(select 1 from antes a where not exists(select 1 from pg_proc p where p.proname=a.proname and md5(p.prosrc)=a.m)));
select confere('visitante não alcança nada', not exists(select 1 from pg_proc where proname like 'aud\_%' and has_function_privilege('anon',oid,'execute')) and not exists(select 1 from pg_class where relname like 'aud\_%' and relkind='r' and (has_table_privilege('anon',oid,'select') or has_table_privilege('authenticated',oid,'select') or not relrowsecurity)));
select confere('quem entra só alcança as funções da tela', (select array_agg(proname::text order by proname) from pg_proc where proname like 'aud\_%' and has_function_privilege('authenticated',oid,'execute'))='{aud_ajustes,aud_historia,aud_painel,aud_regra,aud_rodar_agora,aud_situacao}');
set teste.uid='00000000-0000-0000-0000-000000000003';
select nega('select aud_painel()','sem permissão','equipe não vê'), nega('select aud_rodar_agora()','sem permissão','equipe não roda'), nega('select aud_situacao(1,''aceita'',''x'')','sem permissão','equipe não decide'), nega('select aud_regra(''seg_rls'',false)','sem permissão','equipe não desliga regra'), nega('select aud_ajustes(false,6)','sem permissão','equipe não ajusta'), nega('select aud_historia(1)','sem permissão','equipe não lê o histórico');
set teste.uid='00000000-0000-0000-0000-000000000001';

-- dados que disparam cada regra
create function oc(r text) returns aud_ocorrencias language sql stable as $$ select * from aud_ocorrencias where regra=r order by id limit 1 $$;
insert into config values ('aprovacao_auto','sim'),('meta_pagamento_status','pago'),('meta_pagamento_valor','88.53'),('meta_pagamento_data','2026-12-17') on conflict (chave) do update set valor=excluded.valor;
insert into leads(id,nome,categoria,tel,bairro,status,vinculo,situacao_cadastral,situacao_operacional,publicacao,atualizado) values
 ('A','A','x','32900000001','Centro','aprovado',null,'aprovado','pendente','oculto',now()-interval '5 days'),('B','B','x','32900000002','Centro','aprovado',null,'aprovado','pendente','oculto',now()-interval '5 days'),
 ('C','C','x','32900000003','','interessado',null,null,null,'oculto',now()),('D','D','x','32900000004','Centro','nosite','pagante','aprovado','ativo','publicado',now()),('E','E','x','32900000005','Centro','nosite','pagante','aprovado','ativo','oculto',now()),
 ('F','F','x','32900000006','Centro','novo',null,null,null,'oculto',now()),('G','G','x','32900000007','Centro','nao-contatar',null,null,null,'oculto',now());
insert into prestador_perfil(lead_id,revisado) values ('D',false),('E',true);
insert into historico(lead_id,status,quando) values ('A','aprovado',now()-interval '3 days'),('B','aprovado',now()-interval '5 days'),('G','nao-contatar',now()-interval '2 days');
insert into conversa_cliente(tel,nao_contatar) values ('32900000006',true);
insert into mensagens(lead_id,telefone,direcao,situacao,modelo,texto,erro,criado) values ('B','5532900000002','enviada','read','fj_cadastro_aprovado','oi',null,now()-interval '4 days'),
 ('C','5532900000003','recebida','recebida',null,'tenho interesse',null,now()-interval '30 hours'),('D','5532900000004','recebida','recebida',null,'Quero esse pedido',null,now()-interval '1 hour'),
 ('G','5532900000007','enviada','read','fj_x','oi',null,now()-interval '1 day'),('G','5532900000007','enviada','read',null,'ok, não envio mais',null,now()-interval '1 day');
insert into mensagens(telefone,direcao,situacao,erro,modelo) select '5532911111111','enviada',case when n<=20 then 'failed' else 'read' end,case when n=1 then '(#132001) Template name' end,'fj_y' from generate_series(1,60) n;
insert into pagamentos(id,lead_id,valor,teste) values ('1','D',9.90,false),('2',null,50,false),('3',null,1,true);
insert into eventos_cakto(evento,lead_id,resultado) values ('mercadopago approved','E','pago e marcado');
insert into faturas(lead_id,valor,vencimento,situacao) values ('D',29.90,current_date-5,'aberta');
insert into contas_pagar(descricao,valor,vencimento) values ('Internet',100,current_date-3),('internet ',100,current_date-3);
insert into gastos(descricao,valor) values ('Papel',10); insert into crm_campanhas(nome,atualizada_em) values ('Verão',now()-interval '9 days');
insert into posts(status,publicar_em) values ('aprovado',now()-interval '3 hours');
insert into emails(tipo,para,situacao) select 'prospeccao','x@t.invalid',case when n<=6 then 'bounced' else 'delivered' end from generate_series(1,60) n;
insert into envios(tipo,etapa,dados,criado) values ('pedido','avisado','{"WhatsApp":"32999990000"}',now()-interval '9 days'),('pedido','sem_prestador','{"WhatsApp":"32999990000","Concordou com a privacidade em":"x"}',now()-interval '1 day'),('pedido','feito','{"Concordou com a privacidade em":"x"}',now()-interval '9 days'),('pedido','novo','{"WhatsApp":"99","Concordou com a privacidade em":"x"}',now());
insert into perfis(id,nome,email,papel,criado) values ('00000000-0000-0000-0000-000000000009','P','p@t.invalid','pendente',now()-interval '9 days');
insert into lia_aprovacoes(acao,valor,motivo,pedido_em) values ('robo_limite_dia','"10"','motivo de teste',now()-interval '3 days');
insert into lia_tarefas(titulo,vence) values ('Tarefa velha',current_date-9);
insert into lia_achados(chave,tipo,nivel,titulo,impacto,sugestao,situacao) values ('demanda:Pintor','oportunidade','medio','Pedidos sem pintor','x','y','aberto'),('saude:pedidos','problema','alto','Pedido parado','x','y','aberto'),('z','problema','alto','Ignorado','x','y','ignorado');
update lia_metas set alvo=500, prazo=current_date+170 where chave='prestadores_ativos';
insert into cron.job(jobname,schedule,command,active) values ('velha','* * * * *','x',false);
create table solta(id int); create function aberta() returns int language sql security definer as $$ select 1 $$; create policy tudo on leads for select to anon using (true);

select confere('a primeira verificação roda sem erro', (aud_rodar('pessoa')->>'erros')='0');
select confere('sem erro em nenhuma regra: '||coalesce((select string_agg(regra||' '||erro,', ') from aud_resultados where resultado='erro'),'-'), not exists(select 1 from aud_resultados where resultado='erro'));
do $$ declare g text; begin foreach g in array array['dir_vigia_lia','dir_aprovacao_parada','dir_tarefa_atrasada','fin_pagamento_fatura','fin_pagamento_orfao','fin_gateway','fin_valor_fora','fin_fatura_vencida','fin_contas_vencidas','fin_contas_repetidas','ctl_gasto_fora','ctl_sem_categoria','com_aprovado_sem_link','com_aprovado_sem_pagar','com_interessado_parado','mkt_email_devolvido','mkt_campanha_parada','mkt_post_atrasado','mkt_sem_posts','crm_cadastro_incompleto','ate_aceite_sem_registro','ate_pedido_parado','ate_sem_prestador','ate_sem_avaliacao','ope_perfil_sem_revisao','ope_perfil_incompleto','ope_aprovacao_automatica','cmp_envio_apos_saida','cmp_saida_ainda_ativa','cmp_consentimento','cmp_copias_antigas','tec_whatsapp_entrega','tec_modelo_inexistente','tec_rotina_desligada','seg_rls','seg_anon_funcao','seg_politica_aberta','seg_sem_caminho','seg_acesso_pendente','dad_status_publicacao','dad_pagante_sem_pagamento','dad_pedido_sem_contato','est_meta_ritmo','ris_admin_unica'] loop perform confere('encontra: '||g, exists(select 1 from aud_ocorrencias where regra=g)); end loop; end $$;
select confere('aprovado com link avisado não conta como sem link', (oc('com_aprovado_sem_link')).evidencia->'leads'='["A"]' and (oc('com_aprovado_sem_pagar')).evidencia->'leads'='["B"]');
select confere('confirmação manual não conta como mensagem depois da saída', ((oc('cmp_envio_apos_saida')).evidencia->>'total')='1');
select confere('evidência sem telefone nem e-mail', not exists(select 1 from aud_ocorrencias where evidencia::text ~ '(329\d{8}|@)' or titulo ~ '(329\d{8}|@)'));
select confere('achado da LIA vai para o setor certo e não vira tarefa', (select setor from aud_ocorrencias where chave='dir_vigia_lia:demanda:Pintor')='comercial' and (select setor from aud_ocorrencias where chave='dir_vigia_lia:saude:pedidos')='atendimento' and not exists(select 1 from aud_ocorrencias where chave='dir_vigia_lia:z') and not exists(select 1 from lia_tarefas where chave like 'auditoria:dir_vigia%'));
select confere('P0 a P2 viram tarefa, P3 e P4 não', (select count(*) from lia_tarefas where chave like 'auditoria:%')=(select count(*) from aud_ocorrencias where prioridade<=2 and regra<>'dir_vigia_lia') and not exists(select 1 from lia_tarefas where chave like 'auditoria:cmp_copias%'));
select confere('rodar à mão não manda e-mail', not exists(select 1 from emails where tipo='admin_alerta'));
select confere('o dia seguinte não repete nada', (select (r->>'novas')='0' and (r->>'reabertas')='0' from (select aud_rodar('rotina') r) x) and (select count(*)=count(distinct chave) from lia_tarefas where chave is not null) and not exists(select 1 from emails where tipo='admin_alerta'));

update leads set conversa_dados='{"quer_pedido":{"envio_id":1,"quando":"2020-01-01T00:00:00Z"}}' where id='D'; select confere('registro de outro pedido, mais antigo, não vale', exists(select 1 from aud_checa('ate_aceite_sem_registro')));
update leads set conversa_dados=jsonb_build_object('quer_pedido',jsonb_build_object('envio_id',1,'quando',now())) where id='D'; select confere('aceite gravado pelo robô conta como registrado', not exists(select 1 from aud_checa('ate_aceite_sem_registro')));
-- só a verificação resolve
select nega('select aud_situacao((oc(''fin_contas_vencidas'')).id,''resolvida'',''x'')','Só a verificação%','pessoa não marca como resolvida'), nega('select aud_situacao((oc(''fin_contas_vencidas'')).id,''aceita'')','Escreva o motivo.','aceitar risco pede motivo');
update contas_pagar set pago_em=current_date; select aud_rodar('rotina');
select confere('resolve quando a regra não encontra mais, e fecha a tarefa', (oc('fin_contas_vencidas')).situacao='resolvida' and (select situacao='feita' and resultado like '%verificou%' from lia_tarefas where chave='auditoria:fin_contas_vencidas:todas'));
update contas_pagar set pago_em=null; select aud_rodar('rotina');
select confere('se volta, reabre, cria tarefa nova e avisa uma vez', (oc('fin_contas_vencidas')).situacao='reaberta' and (oc('fin_contas_vencidas')).vezes=2 and (select count(*)=2 from lia_tarefas where chave='auditoria:fin_contas_vencidas:todas') and (select count(*)=1 from emails where tipo='admin_alerta' and para='a@t.invalid'));
select aud_situacao((oc('ris_admin_unica')).id,'aceita','Por enquanto só eu cuido.'); select aud_rodar('rotina');
select confere('risco aceito fica aceito', (oc('ris_admin_unica')).situacao='aceita');
select aud_situacao((select id from aud_ocorrencias where chave='seg_anon_funcao:aberta()'),'aceita','Teste.');
select confere('aceitar cancela a tarefa', (select situacao='cancelada' from lia_tarefas where chave='auditoria:seg_anon_funcao:aberta()')); select aud_rodar('rotina');
select confere('e ela não volta', (select count(*)=1 from lia_tarefas where chave='auditoria:seg_anon_funcao:aberta()'));
update lia_tarefas set situacao='cancelada',encerrada_em=now() where chave='auditoria:ate_sem_prestador:todos'; update lia_tarefas set situacao='feita',encerrada_em=now() where chave='auditoria:ate_pedido_parado:todos'; select aud_rodar('rotina');
select confere('tarefa encerrada pela pessoa não é recriada no dia seguinte', (select count(*)=2 from lia_tarefas where chave in ('auditoria:ate_sem_prestador:todos','auditoria:ate_pedido_parado:todos')));
update lia_tarefas set encerrada_em=now()-interval '8 days' where chave in ('auditoria:ate_sem_prestador:todos','auditoria:ate_pedido_parado:todos'); select aud_rodar('rotina');
select confere('marcada como feita e ainda com problema depois de 7 dias: reabre', (oc('ate_pedido_parado')).situacao='reaberta' and (select count(*)=1 from lia_tarefas where chave='auditoria:ate_pedido_parado:todos' and situacao='aberta') and (select count(*)=1 from lia_tarefas where chave='auditoria:ate_sem_prestador:todos'));
-- falha, falta de dado e regra desligada nunca viram "resolvido"
alter table faturas rename to faturas_x; select confere('uma regra com erro não derruba as outras', (aud_rodar('rotina')->>'erros')::int between 1 and 2);
select confere('erro não resolve e aparece como erro', (oc('fin_fatura_vencida')).situacao<>'resolvida' and exists(select 1 from aud_resultados where execucao=(select max(id) from aud_execucoes) and regra='fin_fatura_vencida' and resultado='erro') and exists(select 1 from aud_ocorrencias where chave='sft_item_sumiu:tabela:faturas') and exists(select 1 from aud_ocorrencias where chave='sft_modulo_quebrado:cobrancas'));
alter table faturas_x rename to faturas; alter table crm_campanhas rename to crm_x; create table crm_campanhas(status text,nome text,atualizada_em timestamptz); alter table crm_campanhas enable row level security; select aud_rodar('rotina');
select confere('tabela vazia é sem dados, não é tudo certo', (oc('mkt_campanha_parada')).situacao<>'resolvida' and exists(select 1 from aud_resultados where execucao=(select max(id) from aud_execucoes) and regra='mkt_campanha_parada' and resultado='sem_dados'));
select confere('o que voltou sai da lista', (select situacao='resolvida' from aud_ocorrencias where chave='sft_item_sumiu:tabela:faturas'));
select aud_regra('ctl_gasto_fora',false); update config set valor='nao' where chave='meta_pagamento_status'; select aud_rodar('rotina');
select confere('regra desligada não resolve', (oc('ctl_gasto_fora')).situacao<>'resolvida' and exists(select 1 from aud_historico where acao='Regra desligada'));
-- histórico protegido
select nega('update aud_historico set detalhe=''x''','O histórico%','histórico não muda'), nega('delete from aud_historico','O histórico%','histórico não apaga'), nega('truncate aud_historico','O histórico%','histórico não esvazia'), nega('delete from aud_ocorrencias','não pode excluir','ocorrência não apaga');
-- rotina, relatórios e ajustes
select aud_rotina(); select aud_relatar('semanal'); select aud_relatar('mensal');
select confere('relatórios com números', (select count(*)>=3 and bool_and(dados ? 'abertas' and dados ? 'numeros') from aud_relatorios));
select aud_ajustes(false,22); select confere('desligada não roda', aud_rotina()->>'desligada'='true' and (select schedule='20 1 * * *' from cron.job where jobname='auditoria-360'));
select nega('select aud_ajustes(true,30)','A hora%','hora válida');
select confere('painel completo', (select jsonb_array_length(p->'setores')=25 and jsonb_array_length(p->'regras')=47 and jsonb_array_length(p->'modulos')=36 and jsonb_array_length(p->'ocorrencias')>30 and (p->'ajustes'->>'hora')='22' from (select aud_painel() p) x) and jsonb_array_length(aud_historia((oc('fin_contas_vencidas')).id))>=5);
select confere('nenhuma mensagem de WhatsApp saiu', not exists(select 1 from net.chamadas));
\i :raiz/supabase/rollback/20261223010100_auditoria_360.sql
select confere('volta atrás: sem rotina e sem funções, com o histórico guardado e protegido', not exists(select 1 from cron.job where jobname='auditoria-360') and (select count(*)=1 from pg_proc where proname like 'aud\_%') and exists(select 1 from aud_historico));
select nega('delete from aud_historico','O histórico%','histórico continua protegido');
