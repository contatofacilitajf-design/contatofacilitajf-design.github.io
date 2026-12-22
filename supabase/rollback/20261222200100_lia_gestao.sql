-- Volta atrás da 08. As tabelas e o que foi registrado ficam; saem as rotinas e as funções.
select cron.unschedule(jobname) from cron.job where jobname in ('lia-vigiar','lia-diaria','lia-semanal');
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'lia\_%' and p.proname not in ('lia_sugestoes','lia_central','lia_decidir','lia_regra') loop execute format('drop function %s', f); end loop;
  execute replace(pg_get_functiondef('public.salvar_segredo(text,text)'::regprocedure), ',''lia_api_key''', '');
end $$;
