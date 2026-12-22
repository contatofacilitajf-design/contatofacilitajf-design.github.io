-- Uso: executado por rodar.sh. Cada verificação para tudo se falhar.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;

-- as cópias locais são iguais às de produção
select confere('cópia fiel: ' || f, md5((select prosrc from pg_proc where proname = f and pronamespace = 'public'::regnamespace)) = m)
from (values ('distribuir_pedidos','1793f5a1cc9057f2113ff9f09b8e933b'),('escolher_prestadores','9b08e34b3ee17769467f481ed9ed4ca0'),
 ('whatsapp_auto_pedidos','03fb9d1664fbb8d1d91f77274bb780c7'),('backup_semanal','045a721d3b04e7535fba92127df20d5d'),('prestador_elegivel','604bc6737192a38ae07f71e6999a85c2')) x(f,m);

-- dados inventados: 27.600 contatos, 20 aprovados
insert into perfis values ('00000000-0000-0000-0000-000000000001','Adm','adm@teste.invalid','admin'),('00000000-0000-0000-0000-000000000002','Prest','p@teste.invalid','prestador');
insert into config values ('chave_interna','chave-de-teste'),('pedido_auto_whatsapp','sim');
insert into leads(id,nome,primeiro,categoria,sub,tel,bairro,nota,tipo,email,status,situacao_cadastral,situacao_operacional,vinculo,atualizado,ficha)
 select 'L'||g,'Pessoa '||g,'Pessoa','Casa, obras e reparos',case g%5 when 0 then 'pintura' when 1 then 'gesso' when 2 then 'limpeza' when 3 then 'chaveiro' else 'fretes' end,
  '329'||lpad(g::text,8,'0'),'Centro',g%100,'MEI/individual','l'||g||'@teste.invalid',case when g<=20 then 'nosite' when g%40=0 then 'enviada' else 'novo' end,
  case when g<=20 then 'aprovado' end, case when g<=20 then (case when g%4=0 then 'pausado' else 'ativo' end) end, case when g<=20 then (case when g%2=0 then 'pagante' else 'fundador' end) end, now()-g*interval '1 minute', jsonb_build_object('x',repeat('y',1200))
 from generate_series(1,27600) g;
insert into prestador_perfil select 'L'||g,'P'||g,'Pintura','Centro' from generate_series(1,20) g;
analyze;
insert into envios(tipo,dados,etapa,apagado_em) values
 ('pedido','{"Serviço":"Pintura","Descrição":"pintar sala","Bairro":"Centro","Nome":"Ana","WhatsApp":"32900000001"}','novo',null),
 ('pedido','{"Serviço":"Pintura","Descrição":"pintar muro","Bairro":"Centro","Nome":"Lia","WhatsApp":"32900000002"}','novo',now()),
 ('pedido','{"Serviço":"Pintura","Descrição":"pintar teto","Bairro":"Centro","Nome":"Bia","WhatsApp":"32900000003"}','sem_prestador',now());

-- ANTES: o problema existe
begin;
 select confere('antes: visitante consegue chamar a cobrança', has_function_privilege('anon','link_pagamento_auto()','execute'));
 select distribuir_pedidos();
 select confere('antes: pedido da lixeira era distribuído', exists(select 1 from pedido_ofertas where envio_id in (2,3)));
rollback;
create table resultado_antes as select e.id envio, x.* from envios e, lateral escolher_prestadores(e.id, 50) x;

-- aplica
\i :raiz/supabase/migrations/20261222180100_permissoes_funcoes.sql
begin;
\i :raiz/supabase/migrations/20261222180200_desempenho_leads.sql
commit;
\i :raiz/supabase/migrations/20261222180300_pedido_na_lixeira.sql
\i :raiz/supabase/migrations/20261222180400_backup_completo.sql
\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
-- aplicar de novo não quebra nada
begin;
\i :raiz/supabase/migrations/20261222180200_desempenho_leads.sql
commit;
\i :raiz/supabase/migrations/20261222180300_pedido_na_lixeira.sql
\i :raiz/supabase/migrations/20261222180400_backup_completo.sql

-- 01 permissões
select confere('visitante não chama '||f, not has_function_privilege('anon',f,'execute')) from unnest(array['link_pagamento_auto()','prestadores_do_servico(text)','servicos_do_prestador(text)','conversa_cliente_arruma()','pedido_avisa_cliente()','saude_operacional()','saude_alerta()']) f;
select confere('conta logada não chama '||f, not has_function_privilege('authenticated',f,'execute')) from unnest(array['link_pagamento_auto()','prestadores_do_servico(text)','servicos_do_prestador(text)','pos_atendimento_resposta()','saude_alerta()']) f;
select confere('servidor continua chamando '||f, has_function_privilege('service_role',f,'execute')) from unnest(array['link_pagamento_auto()','prestadores_do_servico(text)','saude_operacional()']) f;
select confere('vitrine continua pública', has_function_privilege('anon','vitrine_prestadores()','execute'));
select confere('cópia antiga fechada', not has_table_privilege('anon','backup_status_20261211','select') and not has_table_privilege('authenticated','leads_categoria_antiga','select'));
insert into mensagens(direcao,situacao,telefone) values ('recebida','recebida','1');
select confere('gatilhos continuam funcionando', count(*)=1) from mensagens;

-- 02 mesmo resultado, muito mais rápido
select confere('escolha de prestadores idêntica', not exists((select * from resultado_antes except select e.id, x.* from envios e, lateral escolher_prestadores(e.id,50) x) union all (select e.id, x.* from envios e, lateral escolher_prestadores(e.id,50) x except select * from resultado_antes)) and (select count(*) from resultado_antes) > 0);
analyze leads;
do $$ declare l text; p text := ''; begin
 for l in execute 'explain select id from leads where (status in (''assinou'',''respondeu'') or vinculo in (''pagante'',''fundador'')) and apagado_em is null and tel is not null' loop p := p||l; end loop;
 perform confere('busca de pagantes usa índice', p like '%leads_vinculo_idx%' and p not like '%Seq Scan%');
 p := ''; for l in execute 'explain select id from leads where conversa_etapa in (''pitch'',''fotos'') and assumir=false and apagado_em is null' loop p := p||l; end loop;
 perform confere('busca de conversas usa índice', p like '%leads_conversa_etapa_idx%');
end $$;

-- 03 lixeira
begin;
 select distribuir_pedidos();
 select confere('pedido ativo é distribuído', exists(select 1 from pedido_ofertas where envio_id=1));
 select confere('pedido da lixeira não é distribuído', not exists(select 1 from pedido_ofertas where envio_id in (2,3)));
rollback;
select confere('envio automático ignora a lixeira', pg_get_functiondef('whatsapp_auto_pedidos()'::regprocedure) like '%v.tipo=''pedido'' and v.apagado_em is null%');

-- 04 backup
begin;
 select backup_semanal();
 select confere('backup inclui as 14 tabelas novas', count(distinct tabela)=14) from backup_fila where tabela in ('conversa_cliente','contas_pagar','indicacoes','fichas','crm_contatos','crm_campanhas','crm_campanha_contatos','crm_interacoes','contatos_divulgacao','fotos_whatsapp','modelos_whatsapp','servico_situacoes','whatsapp_reenvios','cobranca_robo_livre');
 select confere('backup mantém as 19 antigas e nunca leva config', count(distinct tabela)=34 and not bool_or(tabela='config')) from backup_fila;
rollback;

-- 05 saúde
insert into cron.job(jobname,schedule) values ('boa','* * * * *'),('ruim','* * * * *'),('diaria','0 9 * * *');
insert into cron.job_run_details(jobid,status,return_message,start_time) select (select jobid from cron.job where jobname='boa'),'succeeded','1 row',now()-g*interval '1 minute' from generate_series(1,60) g;
insert into cron.job_run_details(jobid,status,return_message,start_time) select (select jobid from cron.job where jobname='ruim'),case when g%2=0 then 'failed' else 'succeeded' end,'job startup timeout',now()-g*interval '1 minute' from generate_series(1,60) g;
insert into cron.job_run_details(jobid,status,return_message,start_time) select (select jobid from cron.job where jobname='diaria'),'failed','x',now()-interval '1 hour';
insert into cron.job_run_details(jobid,status,return_message,start_time) select (select jobid from cron.job where jobname='boa'),'failed','antiga',now()-interval '3 days';
insert into backup_fila(pasta,tabela,parte,enviado_em) values (to_char(now(),'YYYY-MM-DD'),'leads',0,now());
select confere('alerta só das rotinas ruins', (select array_agg(a->>'chave' order by a->>'chave') from jsonb_array_elements(saude_operacional()->'alertas') a) = array['rotina:diaria','rotina:ruim']);
set teste.uid='00000000-0000-0000-0000-000000000002';
do $$ begin perform saude_operacional(); raise exception 'FALHOU: prestador viu a saúde do sistema'; exception when others then if sqlerrm <> 'sem permissão' then raise; end if; raise notice 'ok  prestador não vê a saúde do sistema'; end $$;
set teste.uid='00000000-0000-0000-0000-000000000001';
select confere('admin vê', saude_operacional() ? 'rotinas');
reset teste.uid;
select confere('primeiro aviso sai', saude_alerta() = '2 aviso(s)');
select confere('não repete em 12 horas', saude_alerta() = 'nada a avisar');
select confere('um e-mail só', count(*)=1) from emails where extra ? 'saude_chaves';

-- volta atrás completa
\i :raiz/supabase/rollback/20261222180500_saude_operacional.sql
\i :raiz/supabase/rollback/20261222180400_backup_completo.sql
\i :raiz/supabase/rollback/20261222180300_pedido_na_lixeira.sql
\i :raiz/supabase/rollback/20261222180200_desempenho_leads.sql
\i :raiz/supabase/rollback/20261222180100_permissoes_funcoes.sql
select confere('volta atrás deixa igual: ' || f, md5((select prosrc from pg_proc where proname = f and pronamespace = 'public'::regnamespace)) = m)
from (values ('distribuir_pedidos','1793f5a1cc9057f2113ff9f09b8e933b'),('escolher_prestadores','9b08e34b3ee17769467f481ed9ed4ca0'),
 ('whatsapp_auto_pedidos','03fb9d1664fbb8d1d91f77274bb780c7'),('backup_semanal','045a721d3b04e7535fba92127df20d5d')) x(f,m);
select confere('volta atrás devolve permissões', has_function_privilege('anon','link_pagamento_auto()','execute') and has_table_privilege('anon','backup_status_20261211','select'));
