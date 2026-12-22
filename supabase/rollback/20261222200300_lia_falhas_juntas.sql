-- Volta atrás da 10: um aviso por rotina.
do $mig$
declare d text := pg_get_functiondef('public.lia_achados_calc()'::regprocedure);
begin
  if position($t$'saude:rotinas'$t$ in d) = 0 then return; end if;
  if position($t$declare sd jsonb := public.saude_operacional(); rot int; s7 jsonb :=$t$ in d) = 0 then raise exception 'lia_achados_calc mudou: revisar antes de aplicar'; end if;
  d := replace(d, $t$declare sd jsonb := public.saude_operacional(); rot int; s7 jsonb :=$t$, $t$declare s7 jsonb :=$t$);
  if position($t$begin
  select count(*) into rot from jsonb_array_elements(sd->'alertas') a where a->>'chave' like 'rotina:%';
  return query select 'saude:' ||$t$ in d) = 0 then raise exception 'lia_achados_calc mudou: revisar antes de aplicar'; end if;
  d := replace(d, $t$begin
  select count(*) into rot from jsonb_array_elements(sd->'alertas') a where a->>'chave' like 'rotina:%';
  return query select 'saude:' ||$t$, $t$begin
  return query select 'saude:' ||$t$);
  if position($t$    from jsonb_array_elements(sd->'alertas') a where rot < 3 or a->>'chave' not like 'rotina:%';
  if rot >= 3 then -- muitas rotinas juntas têm a mesma causa: um aviso só
    select max(d.start_time) into t from cron.job_run_details d where d.runid > (select max(x.runid) - 14000 from cron.job_run_details x) and d.status = 'failed';
    return query select 'saude:rotinas'::text, 'problema'::text, case when t < now() - interval '1 hour' then 'medio' else 'alto' end,
      rot || case when t < now() - interval '1 hour' then ' rotinas automáticas falharam nas últimas 24 horas e já voltaram. Última falha: ' || to_char(t at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') else ' rotinas automáticas estão falhando ao mesmo tempo' end,
      'Quando várias falham juntas, a causa costuma ser o banco sobrecarregado. Nesse tempo, respostas do WhatsApp, e-mails e encaminhamento de pedidos atrasam.'::text,
      'Conferir na Saúde do sistema se algum pedido ou conversa ficou parado. Se voltar a acontecer, avaliar um plano maior do Supabase.'::text;
  end if;
$t$ in d) = 0 then raise exception 'lia_achados_calc mudou: revisar antes de aplicar'; end if;
  d := replace(d, $t$    from jsonb_array_elements(sd->'alertas') a where rot < 3 or a->>'chave' not like 'rotina:%';
  if rot >= 3 then -- muitas rotinas juntas têm a mesma causa: um aviso só
    select max(d.start_time) into t from cron.job_run_details d where d.runid > (select max(x.runid) - 14000 from cron.job_run_details x) and d.status = 'failed';
    return query select 'saude:rotinas'::text, 'problema'::text, case when t < now() - interval '1 hour' then 'medio' else 'alto' end,
      rot || case when t < now() - interval '1 hour' then ' rotinas automáticas falharam nas últimas 24 horas e já voltaram. Última falha: ' || to_char(t at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') else ' rotinas automáticas estão falhando ao mesmo tempo' end,
      'Quando várias falham juntas, a causa costuma ser o banco sobrecarregado. Nesse tempo, respostas do WhatsApp, e-mails e encaminhamento de pedidos atrasam.'::text,
      'Conferir na Saúde do sistema se algum pedido ou conversa ficou parado. Se voltar a acontecer, avaliar um plano maior do Supabase.'::text;
  end if;
$t$, $t$    from jsonb_array_elements(public.saude_operacional()->'alertas') a;
$t$);
  execute d;
end $mig$;
