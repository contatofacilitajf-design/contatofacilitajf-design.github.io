-- Volta atrás da 11. A tabela e o que foi registrado ficam; saem as funções e a tela volta a somar só a conversa.
drop function if exists public.lia_rascunho_inicio(text,boolean); drop function if exists public.lia_rascunho_grava(bigint,text,numeric,text,text,text,jsonb,text); drop function if exists public.lia_rascunho_uso(bigint,text,text);
create or replace function public.lia_gasto_hoje() returns numeric language sql stable security definer set search_path to 'public' as $function$
  select coalesce(sum(custo_usd), 0) from lia_conversa where criado >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' $function$;
do $$ declare d text := pg_get_functiondef('public.lia_painel()'::regprocedure); begin
  d := regexp_replace(d, '    ''rascunhos'', \(select [^\n]*\n', '');
  execute replace(d, '(select custo_usd, criado from lia_conversa union all select custo_usd, criado from lia_rascunhos) g', 'lia_conversa');
end $$;
