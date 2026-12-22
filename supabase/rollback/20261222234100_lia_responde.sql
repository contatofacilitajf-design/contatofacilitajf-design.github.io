-- Volta atrás da 15. O que a LIA respondeu fica registrado; por isso a coluna "por" continua aceitando nulo.
update public.config set valor = 'nao' where chave = 'lia_responde';
drop function if exists public.lia_responde_inicio(text); drop function if exists public.lia_responde_grava(bigint,text,numeric,text,text,text,jsonb,text);
do $$ begin execute replace(pg_get_functiondef('public.lia_painel()'::regprocedure), 'where por is not null and criado >', 'where criado >'); end $$;
