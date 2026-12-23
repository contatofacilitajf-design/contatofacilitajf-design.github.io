-- Volta atrás da 17. O que a LIA aprendeu continua em Memória, onde pode ser arquivado.
do $$ begin execute replace(pg_get_functiondef('public.lia_auto_painel()'::regprocedure), E'    ''perguntas'', public.lia_perguntas(),\n', ''); end $$;
drop function if exists public.lia_perguntas(); drop function if exists public.lia_pergunta_fecha(bigint,text,boolean);
