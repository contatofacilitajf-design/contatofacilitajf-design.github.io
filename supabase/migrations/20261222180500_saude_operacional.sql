-- 05 · Saúde operacional: um resumo só para a administração e um aviso por e-mail quando algo grave acontece.
create or replace function public.saude_operacional()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  ini bigint; rotinas jsonb; em jsonb; ms jsonb; pe jsonb; ht jsonb; bk jsonb; al jsonb := '[]'; x jsonb;
  lim timestamptz := now() - interval '24 hours'; pct numeric;
begin
  -- quem tem login precisa ser admin; o agendador e o service_role não têm auth.uid()
  if auth.uid() is not null and not public.is_admin() then raise exception 'sem permissão'; end if;

  -- a tabela de execuções não tem índice por data: usa o número da execução para ler só o trecho recente
  select max(runid) - 14000 into ini from cron.job_run_details;
  with r as (
    select d.jobid, d.status, d.start_time, d.return_message from cron.job_run_details d where d.runid > ini and d.start_time > lim
  ), s as (
    select j.jobname, j.schedule, count(r.*) total, count(*) filter (where r.status = 'failed') falhas,
           max(r.start_time) filter (where r.status = 'succeeded') ultima_ok,
           (array_agg(left(r.return_message, 120) order by r.start_time desc) filter (where r.status = 'failed'))[1] erro
    from cron.job j left join r on r.jobid = j.jobid where j.active group by j.jobid, j.jobname, j.schedule
  )
  select coalesce(jsonb_agg(jsonb_build_object('nome', jobname, 'agenda', schedule, 'total', total, 'falhas', falhas, 'ultima_ok', ultima_ok, 'erro', erro)
         order by falhas desc, jobname), '[]') into rotinas from s;

  select jsonb_build_object('na_fila', count(*) filter (where situacao = 'fila'),
    'mais_antigo', min(criado) filter (where situacao = 'fila'),
    'falhas_24h', count(*) filter (where situacao = 'falhou' and criado > lim)) into em
    from emails where situacao = 'fila' or criado > lim;

  select jsonb_build_object('enviadas_24h', count(*) filter (where direcao = 'enviada'),
    'falhas_24h', count(*) filter (where direcao = 'enviada' and situacao in ('failed','falhou')),
    'recebidas_24h', count(*) filter (where direcao = 'recebida'),
    'ultima_recebida', (select max(m2.criado) from mensagens m2 where m2.direcao = 'recebida')) into ms
    from mensagens where criado > lim;

  select jsonb_build_object(
    'novos_parados', count(*) filter (where coalesce(etapa,'novo') = 'novo' and criado < now() - interval '2 hours'),
    'sem_prestador', count(*) filter (where etapa = 'sem_prestador')) into pe
    from envios where tipo = 'pedido' and apagado_em is null and criado > now() - interval '30 days';

  select jsonb_build_object('total', count(*), 'erros', count(*) filter (where timed_out or status_code is null or status_code >= 400)) into ht
    from net._http_response where created > now() - interval '6 hours';

  select jsonb_build_object('ultimo', max(pasta), 'pendentes', (select count(*) from backup_fila where enviado_em is null)) into bk from backup_fila;

  for x in select * from jsonb_array_elements(rotinas) loop
    if (x->>'total')::int >= 4 and (x->>'falhas')::int * 5 >= (x->>'total')::int then
      al := al || jsonb_build_object('nivel', 'alto', 'chave', 'rotina:' || (x->>'nome'), 'texto', 'A rotina "' || (x->>'nome') || '" falhou ' || (x->>'falhas') || ' de ' || (x->>'total') || ' vezes em 24 horas.');
    elsif (x->>'total')::int in (1,2,3) and (x->>'falhas')::int = (x->>'total')::int then
      al := al || jsonb_build_object('nivel', 'alto', 'chave', 'rotina:' || (x->>'nome'), 'texto', 'A rotina "' || (x->>'nome') || '" não funcionou nenhuma vez em 24 horas.');
    elsif (x->>'falhas')::int > 0 then
      al := al || jsonb_build_object('nivel', 'medio', 'chave', 'rotina:' || (x->>'nome'), 'texto', 'A rotina "' || (x->>'nome') || '" teve ' || (x->>'falhas') || ' falha(s) em 24 horas.');
    end if;
  end loop;
  if (em->>'mais_antigo')::timestamptz < now() - interval '15 minutes' then
    al := al || jsonb_build_object('nivel', 'alto', 'chave', 'emails', 'texto', 'Há e-mail parado na fila há mais de 15 minutos.'); end if;
  pct := case when (ms->>'enviadas_24h')::int > 0 then round(100.0 * (ms->>'falhas_24h')::int / (ms->>'enviadas_24h')::int) else 0 end;
  if (ms->>'enviadas_24h')::int >= 20 and pct >= 15 then
    al := al || jsonb_build_object('nivel', 'alto', 'chave', 'whatsapp', 'texto', pct || '% das mensagens de WhatsApp das últimas 24 horas não foram entregues.'); end if;
  if (ht->>'total')::int >= 20 and (ht->>'erros')::int * 10 >= (ht->>'total')::int then
    al := al || jsonb_build_object('nivel', 'alto', 'chave', 'servidor', 'texto', (ht->>'erros') || ' chamadas ao servidor falharam nas últimas 6 horas.'); end if;
  if coalesce((bk->>'ultimo')::date, '2000-01-01') < (now() at time zone 'America/Sao_Paulo')::date - 8 then
    al := al || jsonb_build_object('nivel', 'alto', 'chave', 'backup', 'texto', 'O backup semanal está atrasado.'); end if;
  if (pe->>'novos_parados')::int > 0 then
    al := al || jsonb_build_object('nivel', 'medio', 'chave', 'pedidos', 'texto', (pe->>'novos_parados') || ' pedido(s) novo(s) sem andamento há mais de 2 horas.'); end if;

  return jsonb_build_object('quando', now(), 'alertas', al, 'rotinas', rotinas, 'emails', em, 'whatsapp', ms, 'pedidos', pe, 'servidor', ht, 'backup', bk);
end $function$;
revoke execute on function public.saude_operacional() from public, anon;
grant execute on function public.saude_operacional() to authenticated, service_role;

-- Avisa por e-mail só os alertas altos, no máximo uma vez a cada 12 horas por assunto.
create or replace function public.saude_alerta()
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare a jsonb; novos text[] := '{}'; chaves jsonb := '[]';
begin
  for a in select * from jsonb_array_elements(public.saude_operacional()->'alertas') loop
    if a->>'nivel' <> 'alto' then continue; end if;
    if exists (select 1 from emails e where e.tipo = 'admin_alerta' and e.criado > now() - interval '12 hours'
               and e.extra->'saude_chaves' ? (a->>'chave')) then continue; end if;
    novos := novos || (a->>'texto'); chaves := chaves || jsonb_build_array(a->>'chave');
  end loop;
  if cardinality(novos) = 0 then return 'nada a avisar'; end if;
  insert into emails(tipo, para, extra) values ('admin_alerta', 'contatofacilitajf@gmail.com',
    jsonb_build_object('evento', 'Saúde do sistema: precisa de atenção', 'texto', array_to_string(novos, ' | '), 'saude_chaves', chaves));
  return cardinality(novos) || ' aviso(s)';
end $function$;
revoke execute on function public.saude_alerta() from public, anon, authenticated;
grant execute on function public.saude_alerta() to service_role;

select cron.schedule('saude-alerta', '23 * * * *', 'select public.saude_alerta()');
