-- Testes da central da LIA (06) e dos indicadores (07). Roda num banco novo, depois de 00 e 01.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function nega(sql text, erro text, nome text) returns void language plpgsql as $$ begin execute sql; raise exception 'FALHOU: %', nome; exception when others then if sqlerrm not like erro then raise; end if; raise notice 'ok  %', nome; end $$;
alter table envios add situacao text default 'nova', add avaliacao smallint;
alter table leads add temperatura int, add assumir_quando timestamptz;
alter table prestador_perfil add foto_url text default '', add fotos text[] not null default '{}', add revisado boolean not null default false, add atualizado timestamptz default now();
drop table historico, pagamentos;
create table historico(id bigserial, lead_id text, status text, quando timestamptz default now());
create table pagamentos(id text, lead_id text, valor numeric, teste boolean not null default false, pago_em timestamptz default now());
create function impede_exclusao() returns trigger language plpgsql as $$ begin raise exception 'não pode excluir'; end $$;
-- só os trechos de painel_resumo que a 07 altera
create function painel_resumo(dias integer default 30) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin return (with ped as (select * from envios where tipo='pedido') select jsonb_build_object('pedidos',(select count(*) from ped),
 'aguardando',(select count(*) from envios where tipo='profissional' and situacao='nova'),
 'dia',(select count(*) from envios where tipo='profissional' and (criado at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date),
 'pend',(select count(*) from envios where tipo='profissional' and situacao='nova'),
 'ult',(select count(*) from (select 1 from envios where tipo='profissional' order by criado desc limit 8) x))); end $function$;
create table def_antes as select md5(prosrc) m from pg_proc where proname='painel_resumo';

insert into perfis values ('00000000-0000-0000-0000-000000000001','Adm','a@t.invalid','admin'),('00000000-0000-0000-0000-000000000002','P','p@t.invalid','prestador'),('00000000-0000-0000-0000-000000000003','E','e@t.invalid','equipe');
insert into leads(id,nome,primeiro,categoria,tel,status,assumir,atualizado,temperatura,apagado_em) values
 ('A','Ana Silva','ANA','x','1','aprovado',false,now()-interval '5 days',null,null), ('A2','Pagou','PAGOU','x','2','aprovado',false,now()-interval '5 days',null,null), ('A3','Recente','R','x','3','aprovado',false,now(),null,null),
 ('B','Bia','BIA','x','4','nosite',false,now(),null,null), ('C','Caio','CAIO','x','5','respondeu',true,now(),90,null), ('D','Davi','DAVI','x','6','interessado',false,now()-interval '9 days',80,null),
 ('E','Frio','F','x','7','interessado',false,now()-interval '9 days',20,null), ('F','Fora','F','x','8','aprovado',true,now()-interval '9 days',90,now()), ('G','Saiu','G','x','9','nao-contatar',true,now()-interval '9 days',90,null);
insert into pagamentos values ('p','A2',9.9);
insert into prestador_perfil(lead_id,nome_exibicao,foto_url,fotos,revisado) values ('B','Bia','','{1,2}',true),('A','Ana','x','{1,2,3}',false);
insert into envios(tipo,dados,etapa,criado,apagado_em,situacao,avaliacao) values
 ('pedido','{"Serviço":"Pintura","Bairro":"Centro"}','sem_prestador',now()-interval '1 day',null,'nova',null), ('pedido','{"Serviço":"Gesso"}','novo',now()-interval '1 day',now(),'nova',null), ('pedido','{"Serviço":"Frete"}','novo',now(),null,'nova',null),
 ('pedido','{"Serviço":"Faxina","Nome":"LIA SOUZA"}','avaliado',now()-interval '2 days',null,'nova',2), ('profissional','{"Nome":"ZECA"}',null,now(),null,'nova',null), ('profissional','{"Nome":"X"}',null,now(),now(),'nova',null);
-- C: a pessoa escreveu por último; C2: a administração já respondeu
alter table mensagens add lead_id text;
insert into leads(id,nome,primeiro,categoria,tel,status,assumir,atualizado) values ('C2','Cida','CIDA','x','10','respondeu',true,now());
insert into mensagens(direcao,lead_id,criado) values ('enviada','C',now()-interval '2 hours'),('recebida','C',now()-interval '1 hour'),('recebida','C2',now()-interval '2 hours'),('enviada','C2',now()-interval '1 hour');
-- edição em massa muda o cadastro hoje, mas a aprovação é antiga
update leads set atualizado = now() where id='A'; insert into historico(lead_id,status,quando) values ('A','aprovado',now()-interval '5 days');
insert into backup_fila(pasta) values (to_char(now(),'YYYY-MM-DD'));

\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222190200_indicadores_sem_lixeira.sql
\i :raiz/supabase/migrations/20261222190200_indicadores_sem_lixeira.sql

select confere('sugere só o que deve', (select array_agg(chave order by chave) from lia_sugestoes()) = array['aprovado_sem_pagar:A','avaliacao_baixa:4','cadastro_analisar:5','conversa_esperando:C','interessado_parado:D','pedido_sem_profissional:1','perfil_incompleto:B','perfil_revisar:A']);
select confere('urgente vem primeiro', (select array_agg(prioridade) from lia_sugestoes()) = array[1,1,1,2,2,2,3,3]);
select confere('nenhum texto promete pedidos', not exists(select 1 from lia_sugestoes() where mensagem ~* 'mais pedidos|começar a receber'));
select confere('visitante não usa a LIA', not has_function_privilege('anon','lia_central()','execute') and not has_function_privilege('anon','lia_decidir(text,text)','execute') and not has_function_privilege('anon','lia_regra(text,boolean,int)','execute'));
select confere('ninguém lê as tabelas direto', not has_table_privilege('authenticated','lia_acoes','select') and not has_table_privilege('authenticated','lia_regras','update') and not has_function_privilege('authenticated','lia_sugestoes()','execute'));
select nega('select lia_central()','sem permissão','sem login é recusado');
set teste.uid='00000000-0000-0000-0000-000000000002';
select nega('select lia_central()','sem permissão','prestador é recusado'), nega('select lia_decidir(''aprovado_sem_pagar:A'',''aprovada'')','sem permissão','prestador não decide'), nega('select lia_regra(''perfil_revisar'',false,1)','sem permissão','prestador não muda regra');
set teste.uid='00000000-0000-0000-0000-000000000003';
select nega('select lia_central()','sem permissão','equipe é recusada');
set teste.uid='00000000-0000-0000-0000-000000000001';
select confere('central completa', lia_central() ?& array['sugestoes','regras','alertas','historico','semana'] and jsonb_array_length(lia_central()->'semana') = 4);
select lia_decidir('aprovado_sem_pagar:A','aprovada');
select confere('aprovar não muda cadastro nem envia nada', (select status='aprovado' and anotacao='' from leads where id='A') and not exists(select 1 from net.chamadas) and not exists(select 1 from emails));
select nega('select lia_decidir(''aprovado_sem_pagar:A'',''aprovada'')','%não está mais disponível','não aprova duas vezes'), nega('select lia_decidir(''aprovado_sem_pagar:A3'',''aprovada'')','%não está mais disponível','não aceita sugestão inventada'), nega('select lia_decidir(''perfil_incompleto:B'',''enviar'')','%check constraint%','não aceita decisão desconhecida');
select lia_decidir('perfil_incompleto:B','adiada');
select confere('adiada some hoje', not exists(select 1 from lia_sugestoes() where chave='perfil_incompleto:B'));
update lia_acoes set quando = now()-interval '25 hours' where chave='perfil_incompleto:B';
select confere('adiada volta no dia seguinte', exists(select 1 from lia_sugestoes() where chave='perfil_incompleto:B'));
select lia_regra('perfil_incompleto',false,10);
select confere('regra desligada não sugere', not exists(select 1 from lia_sugestoes() where tipo='perfil_incompleto'));
select lia_regra('conversa_esperando',true,0);
select confere('limite do dia vale', not exists(select 1 from lia_sugestoes() where tipo='conversa_esperando'));
select nega('select lia_regra(''perfil_revisar'',true,500)','%check constraint%','limite tem teto');
select nega('delete from lia_acoes','não pode excluir','histórico não se apaga');
select confere('histórico diz quem decidiu', lia_central()->'historico'->0->>'quem' = 'Adm');
select confere('indicadores sem lixeira', painel_resumo(1) = '{"pedidos":3,"aguardando":1,"dia":1,"pend":1,"ult":1}');
\i :raiz/supabase/rollback/20261222190200_indicadores_sem_lixeira.sql
\i :raiz/supabase/rollback/20261222190100_lia_central.sql
select confere('volta atrás devolve os indicadores', (select md5(prosrc) from pg_proc where proname='painel_resumo') = (select m from def_antes));
select confere('volta atrás mantém o histórico', (select count(*) from lia_acoes) = 2);
