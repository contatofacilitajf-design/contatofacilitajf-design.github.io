-- Volta atrás da 13. Os motivos já anotados ficam. Rodar antes da volta da 12.
do $$ declare d text; begin
  d := pg_get_functiondef('public.lia_sugestoes()'::regprocedure);
  execute regexp_replace(d, E'\n    union all\n    select ''pedido_incompleto''.*?\n  \\), livres as \\(', E'\n  ), livres as (');
  execute replace(pg_get_functiondef('public.lia_auto_fila()'::regprocedure), ', case when s.alvo_tipo = ''conversa'' then s.alvo_id end', '');
  d := pg_get_functiondef('public.lia_auto_painel()'::regprocedure);
  execute regexp_replace(d, ' when ''pedido_incompleto'' then exists \(.*? and e\.criado > v\.criado\) else', ' else');
end $$;
drop function if exists public.lia_radar_ver(); drop function if exists public.lia_radar(); drop function if exists public.lia_bairro(text); drop function if exists public.lia_desistencia(text,text); drop function if exists public.lia_recuperacao();
update public.lia_regras set ligada = false, auto = false where tipo = 'pedido_incompleto';
