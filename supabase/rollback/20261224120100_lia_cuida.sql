-- Volta atrás da 18. As colunas de lia_tarefas e a lista backup_extra ficam (não atrapalham e guardam o que foi feito).
select cron.unschedule('lia-cuidar');
do $$ declare d text; begin
  d := pg_get_functiondef('public.lia_painel()'::regprocedure); execute replace(d, ', dono, andamento, acao from lia_tarefas', ' from lia_tarefas');
  d := pg_get_functiondef('public.lia_fila_calc(boolean)'::regprocedure);
  d := replace(d, $t$case when c.rec > coalesce(c.env, '-infinity') then 'fj_retomar_duvida' else 'fj_retomada' end$t$, $t$'fj_retomada'$t$);
  d := replace(d, $t$case when c.rec > coalesce(c.env, '-infinity') then array[c.nome] else array[c.nome, c.serv] end$t$, $t$array[c.nome, c.serv]$t$);
  execute replace(d, $t$ and (g.janela or g.tipo not in ('interessado_parado','pedido_incompleto'))$t$, '');
end $$;
drop function if exists public.lia_cuidar(); drop function if exists public.lia_tarefas_confere(); drop function if exists public.lia_anota_aceites(); drop function if exists public.lia_situacao_contatos(jsonb,jsonb); drop function if exists public.lia_tarefa_proposito(bigint);
