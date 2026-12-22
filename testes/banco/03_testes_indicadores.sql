-- Testes dos indicadores sem lixeira (07). Roda num banco novo, depois de 00 e 01.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
alter table envios add situacao text default 'nova';
-- só os trechos de painel_resumo que a 07 altera
create function painel_resumo(dias integer default 30) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin return (with ped as (select * from envios where tipo='pedido') select jsonb_build_object('pedidos',(select count(*) from ped),
 'aguardando',(select count(*) from envios where tipo='profissional' and situacao='nova'),
 'dia',(select count(*) from envios where tipo='profissional' and (criado at time zone 'America/Sao_Paulo')::date = (now() at time zone 'America/Sao_Paulo')::date),
 'pend',(select count(*) from envios where tipo='profissional' and situacao='nova'),
 'ult',(select count(*) from (select 1 from envios where tipo='profissional' order by criado desc limit 8) x))); end $function$;
create table def_antes as select md5(prosrc) m from pg_proc where proname='painel_resumo';

insert into envios(tipo,dados,criado,apagado_em) values ('pedido','{}',now(),null),('pedido','{}',now(),now()),('profissional','{}',now(),null),('profissional','{}',now(),now());
select confere('antes contava a lixeira', painel_resumo(1) = '{"pedidos":2,"aguardando":2,"dia":2,"pend":2,"ult":2}');
\i :raiz/supabase/migrations/20261222190200_indicadores_sem_lixeira.sql
\i :raiz/supabase/migrations/20261222190200_indicadores_sem_lixeira.sql
select confere('indicadores sem lixeira', painel_resumo(1) = '{"pedidos":1,"aguardando":1,"dia":1,"pend":1,"ult":1}');
\i :raiz/supabase/rollback/20261222190200_indicadores_sem_lixeira.sql
select confere('volta atrás devolve os indicadores', (select md5(prosrc) from pg_proc where proname='painel_resumo') = (select m from def_antes));
