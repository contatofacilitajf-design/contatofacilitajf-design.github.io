-- Testes de a LIA cuidar das tarefas (18). Banco novo, depois de 00 e 01. Dados inventados.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function nega(sql text, erro text, nome text) returns void language plpgsql as $$ begin execute sql; raise exception 'FALHOU: %', nome; exception when others then if sqlerrm not like erro then raise; end if; raise notice 'ok  %', nome; end $$;
alter table net._http_response add content text; drop table if exists modelos_whatsapp; create table modelos_whatsapp(nome text primary key, texto text);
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
\i :raiz/supabase/migrations/20261222200245_lia_aprovar_envia.sql
\i :raiz/supabase/migrations/20261222220100_lia_envio_automatico.sql
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql
create table if not exists faq(id bigserial, resposta text); alter table faq add if not exists prioridade int default 0, add if not exists ativo boolean default true;
alter table leads add if not exists assumir_motivo text;
create function texto_enviado(m mensagens) returns text language sql stable as $$ select null::text $$;
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
\i :raiz/supabase/migrations/20261222234100_lia_responde.sql
\i :raiz/supabase/migrations/20261223000100_lia_perguntas.sql
\i :raiz/supabase/migrations/20261223010100_auditoria_360.sql
insert into modelos_whatsapp values ('fj_recado_pedido','Oi, {{1}}! {{2}} {{3}}'),('fj_cadastro_aprovado','Oi, {{1}}! Link: {{2}}'),('fj_retomada','Oi, {{1}}! Pedidos de {{2}}.'),('fj_retomar_duvida','Oi, {{1}}! Ficou dúvida?');
insert into config values ('robo_limite_dia','100'),('divulgacao_limite_dia','25'),('robo_ligado','sim'),('robo_provedor','meta'),('robo_hora_inicio','0'),('robo_hora_fim','24'),('chave_interna','segredo-interno'),('link_pagamento_auto','nao') on conflict (chave) do update set valor=excluded.valor;
create table com_segredo(id int primary key, api_key text); create table sem_chave(id int); create table nova_boa(a int, b int, primary key (a,b)); create table bkp_velha(id int primary key);
insert into com_segredo values (1,'x'); insert into sem_chave values (1); insert into nova_boa values (1,2); insert into bkp_velha values (1); analyze com_segredo; analyze sem_chave; analyze nova_boa; analyze bkp_velha;
\i :raiz/supabase/migrations/20261224120100_lia_cuida.sql
\i :raiz/supabase/migrations/20261224120100_lia_cuida.sql
\i :raiz/supabase/migrations/20261224123000_lia_cuida_ajustes.sql
\i :raiz/supabase/migrations/20261224123000_lia_cuida_ajustes.sql
do $$ declare t text; begin for t in select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' loop execute format('alter table %I enable row level security', t); end loop; end $$;

insert into leads(id,nome,primeiro,categoria,sub,tel,bairro,status,temperatura,assumir,atualizado) values
 ('A','Ana','Ana','x','faxina','32988870001','Centro','interessado',90,false,now()),('B','Bia','Bia','x','pintura','32988870002','Centro','interessado',90,false,now()),('C','Caio','Caio','x','pintura','32988870003','Centro','interessado',90,false,now()),('D','Davi','Davi','x','pintura','32988870004','Centro','interessado',90,false,now());
alter table leads disable trigger user; update leads set atualizado=now()-interval '6 days'; alter table leads enable trigger user;
insert into envios(id,tipo,etapa,dados,criado) overriding system value values (18,'pedido','avisado','{"WhatsApp":"32999990000","Concordou com a privacidade em":"x"}',now()-interval '2 days'),(67,'pedido','avisado','{"WhatsApp":"32999990001","Origem":"WhatsApp"}',now());
insert into mensagens(lead_id,telefone,direcao,situacao,tipo,modelo,texto,criado) values
 ('A','32988870001','enviada','read','modelo','fj_pedido_lista','[pedido para a lista #18] limpeza',now()-interval '50 hours'),('A','32988870001','recebida','recebida','texto',null,'Quero esse pedido',now()-interval '49 hours'),('A','32988870001','enviada','read','texto',null,'Vou ver',now()-interval '48 hours'),
 ('B','32988870002','enviada','read','texto',null,'Oi',now()-interval '5 days'),('B','32988870002','recebida','recebida','texto',null,'Vou fazer um teste',now()-interval '4 days'),
 ('C','32988870003','recebida','recebida','texto',null,'Quanto custa?',now()-interval '6 days'),('C','32988870003','enviada','read','texto',null,'R$ 9,90',now()-interval '5 days'),
 ('D','32988870004','recebida','recebida','texto',null,'Oi?',now()-interval '1 hour');
insert into mensagens(telefone,direcao,situacao,modelo) select '32911111111','enviada',case when n<=20 then 'failed' else 'read' end,'fj_y' from generate_series(1,60) n;
create function f(l text) returns jsonb language sql as $$ select to_jsonb(x) from lia_fila_calc(false) x where alvo_id=l limit 1 $$;
create function tar(r text) returns lia_tarefas language sql as $$ select * from lia_tarefas where chave like 'auditoria:'||r||':%' order by id desc limit 1 $$;
select confere('quem escreveu por último e saiu das 24 horas recebe o modelo de dúvida', f('B')->>'modelo'='fj_retomar_duvida' and f('B')->>'motivo' is null and f('B')->>'texto'='Oi, Bia! Ficou dúvida?' and jsonb_array_length(f('B')->'params')=1);
select confere('quem não respondeu continua com o modelo de antes', f('C')->>'modelo'='fj_retomada' and f('C')->>'motivo' is null and jsonb_array_length(f('C')->'params')=2);
select confere('dentro das 24 horas a LIA não atropela a conversa', f('D')->>'motivo' like 'A última mensagem é da pessoa%');
select confere('visitante e equipe não alcançam', not exists(select 1 from pg_proc where proname in ('lia_cuidar','lia_backup_inclui','lia_anota_aceites','lia_tarefas_confere','lia_situacao_contatos') and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))) and not has_function_privilege('anon','lia_tarefa_proposito(bigint)','execute') and not has_table_privilege('authenticated','backup_extra','select'));

set teste.uid='00000000-0000-0000-0000-000000000001';
select confere('verificação sem erro', (aud_rodar('rotina')->>'erros')='0');
select confere('pedido do WhatsApp não conta como formulário do site', not exists(select 1 from aud_ocorrencias where regra='cmp_consentimento'));
select confere('cópia "bkp_" não conta como fora do backup', (select evidencia->'tabelas' from aud_ocorrencias where regra='ris_fora_do_backup') ? 'nova_boa' and not (select evidencia->'tabelas' from aud_ocorrencias where regra='ris_fora_do_backup') ? 'bkp_velha');
drop table sem_chave, com_segredo; create table tmp_r as select lia_cuidar() r; alter table tmp_r enable row level security;
select confere('roda e conta', (select (r->>'resolvidas')::int>=1 from tmp_r));
select confere('incluiu a tabela no backup, com a chave certa, e fechou a tarefa', (select ordem='a,b' from backup_extra where tabela='nova_boa') and (tar('ris_fora_do_backup')).situacao='feita' and (tar('ris_fora_do_backup')).resultado like 'Incluí%nova_boa%');
select backup_semanal(); select confere('o backup semanal leva a tabela nova', exists(select 1 from backup_fila where tabela='nova_boa') and exists(select 1 from backup_fila where tabela='aud_historico') and exists(select 1 from backup_fila where tabela='leads'));
create table com_segredo(id int primary key, api_key text); create table sem_chave(id int);
select confere('tabela com segredo, sem chave ou inventada não entra', lia_backup_inclui(array['com_segredo','sem_chave','config','nao_existe; drop table leads'])='{}');
select confere('anotou o aceite no pedido certo e fechou', (select conversa_dados->'quer_pedido'->>'envio_id'='18' from leads where id='A') and (tar('ate_aceite_sem_registro')).situacao='feita');
select confere('entrega ruim com limite alto: pede aprovação e não muda sozinha', (tar('tec_whatsapp_entrega')).dono='voce' and (tar('tec_whatsapp_entrega')).acao='aprovacoes' and (select count(*)=1 from lia_aprovacoes where acao='robo_limite_dia' and valor='"20"' and situacao='pendente') and (select valor='100' from config where chave='robo_limite_dia') and not exists(select 1 from lia_aprovacoes where acao='divulgacao_limite_dia'));
select confere('interessado parado fica com a LIA, com a situação de cada um', (tar('com_interessado_parado')).dono='lia' and (tar('com_interessado_parado')).andamento like '%Bia: está na fila%');
select lia_cuidar(); select confere('rodar de novo não repete pedido de aprovação', (select count(*)=1 from lia_aprovacoes));
update lia_aprovacoes set situacao='recusada'; select lia_cuidar(); select confere('recusou: não insiste por 7 dias', (select count(*)=1 from lia_aprovacoes) and (tar('tec_whatsapp_entrega')).dono='espera');
update config set valor='15' where chave='robo_limite_dia'; update lia_tarefas set vence=current_date-5 where chave='auditoria:tec_whatsapp_entrega:7dias'; select lia_cuidar();
select confere('limite baixo: só acompanha e não vira atraso', (tar('tec_whatsapp_entrega')).dono='espera' and (tar('tec_whatsapp_entrega')).vence>=current_date-1);
create table nova_dois(id int primary key); insert into nova_dois values (1); analyze nova_dois; alter table nova_dois enable row level security; analyze com_segredo; analyze sem_chave; select aud_rodar('rotina');
create table nova_tres(id int primary key); insert into nova_tres values (1); analyze nova_tres; alter table nova_tres enable row level security; select lia_cuidar();
select confere('age sobre a lista de agora, não a da manhã', exists(select 1 from backup_extra where tabela='nova_dois') and exists(select 1 from backup_extra where tabela='nova_tres')); create table n_at as select count(*) n from lia_atividades where acao='Incluiu no backup'; alter table n_at enable row level security; select lia_cuidar();
select confere('sem novidade, não registra de novo', (select count(*) from lia_atividades where acao='Incluiu no backup')=(select n from n_at));
-- decisão da pessoa com um toque
drop table bkp_velha; select aud_rodar('rotina'); select lia_cuidar();
select confere('sumiço pede só um toque', (tar('sft_item_sumiu')).acao='proposito' and (tar('sft_item_sumiu')).dono='voce');
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_tarefa_proposito((tar(''sft_item_sumiu'')).id)','sem permissão','equipe não decide');
set teste.uid='00000000-0000-0000-0000-000000000001'; select nega('select lia_tarefa_proposito((tar(''tec_whatsapp_entrega'')).id)','essa tarefa já saiu%','outra tarefa não se encerra por aqui');
create table idt as select (tar('sft_item_sumiu')).id; alter table idt enable row level security; select lia_tarefa_proposito((select id from idt));
select confere('foi de propósito: fecha e guarda quem decidiu', (select situacao='cancelada' and encerrada_por is not null from lia_tarefas where id=(select id from idt)) and exists(select 1 from aud_historico where acao='Risco aceito' and por is not null));
insert into leads(id,nome,categoria,tel,status) values ('R1','R','x','32977770001','numero-errado'),('R2','R','x','32977770001','numero-errado');
select confere('telefone repetido só entre cadastros encerrados não incomoda', not exists(select 1 from lia_achados_calc() where chave='cadastros_repetidos'));
update leads set status='interessado' where id='R2'; select confere('com um cadastro ativo, avisa', exists(select 1 from lia_achados_calc() where chave='cadastros_repetidos'));
-- tarefa criada de um achado passa a ser acompanhada
insert into lia_achados(chave,tipo,nivel,titulo,impacto,sugestao,situacao) values ('cadastros_repetidos','problema','medio','1 telefone repetido','x','y','aberto'); insert into lia_tarefas(titulo) values ('1 telefone repetido'),('Comprar café'); select lia_cuidar();
select confere('adota a tarefa do achado e não toca na tarefa da pessoa', (select chave='achado:cadastros_repetidos' and dono='voce' from lia_tarefas where titulo='1 telefone repetido') and (select chave is null and dono is null and situacao='aberta' from lia_tarefas where titulo='Comprar café'));
select confere('painel mostra o andamento', exists(select 1 from jsonb_array_elements(lia_painel()->'tarefas') x where x->>'andamento' is not null and x ? 'dono' and x ? 'acao'));
update config set valor='sim' where chave='lia_pausada'; insert into config values ('lia_pausada','sim') on conflict (chave) do update set valor='sim'; select confere('pausada não faz nada', lia_cuidar()->>'pausada'='true');
select confere('nenhuma mensagem saiu', not exists(select 1 from net.chamadas));
\i :raiz/supabase/rollback/20261224120100_lia_cuida.sql
select confere('volta atrás', not exists(select 1 from pg_proc where proname='lia_cuidar') and f('C')->>'modelo'='fj_retomada' and not exists(select 1 from cron.job where jobname='lia-cuidar'));
