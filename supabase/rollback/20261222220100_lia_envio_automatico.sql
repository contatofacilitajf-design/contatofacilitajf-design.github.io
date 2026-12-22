-- Volta atrás da 12. O registro do que foi enviado fica; param os envios e o robô recupera o limite inteiro.
select cron.unschedule(jobname) from cron.job where jobname = 'lia-envios';
update public.config c set valor = (c.valor::int + r.valor::int)::text from public.config r where c.chave = 'robo_limite_dia' and r.chave = 'lia_auto_reserva' and r.valor <> '0';
update public.config set valor = '0' where chave = 'lia_auto_reserva'; update public.config set valor = 'nao' where chave = 'lia_auto';
do $$ declare d text := pg_get_functiondef('public.lia_sugestoes()'::regprocedure); begin
  execute regexp_replace(d, 'where not exists \(select 1 from lia_envios v [^\n]*\n      and not exists', 'where not exists'); end $$;
drop function if exists public.lia_auto_painel(); drop function if exists public.lia_auto_tipo(text,boolean); drop function if exists public.lia_auto_ajusta(boolean,int); drop function if exists public.lia_auto_muda(boolean,int);
drop function if exists public.lia_auto_ciclo(); drop function if exists public.lia_auto_confere(); drop function if exists public.lia_auto_fila(); drop function if exists public.lia_auto_bloqueio();
drop table if exists public.lia_modelos;
