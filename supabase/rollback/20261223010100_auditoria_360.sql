-- Volta atrás: para a rotina e retira as funções. As tabelas e a proteção do histórico ficam; o painel deixa de usá-las.
-- As tarefas já criadas continuam na LIA, com chave 'auditoria:'.
select cron.unschedule(jobname) from cron.job where jobname = 'auditoria-360';
do $$ declare f record; begin
  for f in select oid::regprocedure s from pg_proc where pronamespace = 'public'::regnamespace and proname like 'aud\_%' and proname <> 'aud_so_acrescenta' loop execute format('drop function %s', f.s); end loop;
end $$;
