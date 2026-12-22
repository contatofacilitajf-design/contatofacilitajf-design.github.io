-- 14 · Aprovar um cartão da LIA envia a mensagem na hora. Depende da 12 e da 13.
-- Substitui o envio da 20261222200245 (função lia-enviar), que não olhava limite do dia, horário nem lembrete já enviado: fica um caminho só.
-- Quem aprova é a administração, uma mensagem por vez. Se não der para enviar agora, a mensagem espera na fila ou o cartão explica o motivo.
create table if not exists public.lia_espera (
  id bigint generated always as identity primary key, chave text not null, titulo text not null, por uuid not null, quando timestamptz not null default now(),
  situacao text not null default 'esperando' check (situacao in ('esperando','enviada','cancelada','vencida')), fim timestamptz
);
create unique index if not exists lia_espera_uma_uq on public.lia_espera (chave) where situacao = 'esperando';
alter table public.lia_espera add column if not exists texto text; -- o texto que a pessoa autorizou
alter table public.lia_espera enable row level security;
revoke all on public.lia_espera from public, anon, authenticated;
drop trigger if exists impede_exclusao on public.lia_espera;
create trigger impede_exclusao before delete on public.lia_espera for each row execute function public.impede_exclusao();

-- a mesma conta serve ao envio automático (só os tipos ligados) e à aprovação da pessoa (todo cartão que tem texto)
do $mig$
declare d text := pg_get_functiondef('public.lia_auto_fila()'::regprocedure); t text[]; troca text[][] := array[
  ['public.lia_auto_fila()', 'public.lia_fila_calc(p_tudo boolean)'],
  ['r.tipo = s.tipo and r.auto', 'r.tipo = s.tipo and (r.auto or (p_tudo and s.mensagem is not null))'],
  ['and o.assumir and o.apagado_em is null) then', 'and o.assumir and o.apagado_em is null) and not p_tudo then'],
  ['when g.rec > coalesce(g.env, ''-infinity'') then', 'when g.rec > coalesce(g.env, ''-infinity'') and not (p_tudo and g.janela) then'],
  ['then ''O lembrete automático de pagamento já cuida deste.''', 'then ''O lembrete automático de pagamento já cuida deste.'' || coalesce('' O último saiu em '' || (select to_char(max(x.criado) at time zone ''America/Sao_Paulo'', ''DD/MM "às" HH24:MI'') from mensagens x where x.telefone = g.t11 and x.modelo = ''fj_cadastro_aprovado'' and x.situacao is distinct from ''failed'' and x.situacao is distinct from ''falhou'') || ''.'', '''')']];
begin
  if position('lia_fila_calc' in d) = 0 then
    foreach t slice 1 in array troca loop
      if position(t[1] in d) = 0 then raise exception 'lia_auto_fila mudou: revisar antes de aplicar (%)', t[1]; end if;
      d := replace(d, t[1], t[2]);
    end loop;
    execute d;
  end if;
end $mig$;
create or replace function public.lia_auto_fila() returns table(chave text, tipo text, prioridade int, titulo text, alvo_tipo text, alvo_id text, desde timestamptz, lead_id text, telefone text, via text, modelo text, params text[], texto text, motivo text) language sql stable security definer set search_path to 'public' as $function$
  select * from public.lia_fila_calc(false) $function$;

-- por que uma mensagem aprovada não sai agora; resposta dentro das 24 horas não gasta o limite do número
create or replace function public.lia_aprovado_bloqueio(p_via text) returns text language plpgsql stable security definer set search_path to 'public' as $function$
declare c jsonb := (select jsonb_object_agg(chave, valor) from config where chave in ('lia_auto','lia_auto_reserva','robo_ligado','robo_provedor','robo_limite_dia','robo_hora_inicio','robo_hora_fim','robo_campanha_abordagem'));
  ini timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'; h int := extract(hour from now() at time zone 'America/Sao_Paulo');
begin
  if public.lia_pausada() then return 'A LIA está pausada.'; end if;
  if coalesce(c->>'robo_ligado','nao') <> 'sim' or coalesce(c->>'robo_provedor','meta') <> 'meta' then return 'O robô do WhatsApp está pausado.'; end if;
  if h < greatest(coalesce((c->>'robo_hora_inicio')::int, 8), 8) or h >= least(coalesce((c->>'robo_hora_fim')::int, 20), 20) then return 'Fora do horário de envio, das 8h às 20h.'; end if;
  if p_via = 'modelo' and c->>'lia_auto' = 'sim' and (select count(*) from lia_envios where criado >= ini and via = 'modelo') >= coalesce((c->>'lia_auto_reserva')::int, 0) then return 'O limite de hoje da LIA acabou.'; end if;
  if p_via = 'modelo' and (select count(*) from lia_envios where criado >= ini and via = 'modelo') + (select count(*) from mensagens where direcao = 'enviada' and tipo = 'modelo' and modelo = coalesce(c->>'robo_campanha_abordagem','fj_abordagem_3') and criado >= ini)
    >= coalesce((c->>'robo_limite_dia')::int, 20) + coalesce((c->>'lia_auto_reserva')::int, 0) then return 'O limite de hoje do número acabou.'; end if;
  return null;
end $function$;

create or replace function public.lia_envia_uma(p_chave text, p_aprovada boolean) returns void language plpgsql security definer set search_path to 'public' as $function$
declare f record; rid bigint; novo bigint;
begin
  select * into f from public.lia_fila_calc(p_aprovada) x where x.chave = p_chave and x.motivo is null;
  if f.chave is null then raise exception 'essa mensagem não pode sair agora'; end if;
  if coalesce(trim(f.texto),'') = '' or f.texto ~ '\{\{' then raise exception 'texto incompleto em %', f.chave; end if;
  insert into lia_envios(chave, tipo, alvo_tipo, alvo_id, titulo, lead_id, telefone, via, modelo, params, texto) values (f.chave, f.tipo, f.alvo_tipo, f.alvo_id, f.titulo, f.lead_id, f.telefone, f.via, f.modelo, f.params, f.texto) returning id into novo;
  select net.http_post(url := 'https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=' || case f.via when 'texto' then 'enviar_texto' else 'teste' end,
    headers := jsonb_build_object('Content-Type','application/json','x-chave',(select valor from config where chave = 'chave_interna')),
    body := case f.via when 'texto' then jsonb_build_object('tel', f.telefone, 'texto', f.texto) else jsonb_build_object('tel', f.telefone, 'modelo', f.modelo, 'params', to_jsonb(f.params)) end, timeout_milliseconds := 60000) into rid;
  update lia_envios set pedido_net = rid where id = novo;
  update lia_espera set situacao = 'enviada', fim = now() where chave = f.chave and situacao = 'esperando';
  perform public.lia_registra('lia', case when p_aprovada then 'Mensagem aprovada enviada' else 'Mensagem automática' end, f.titulo);
end $function$;

-- o que é só questão de tempo pode ser autorizado agora e esperar na fila
create or replace function public.lia_pode_esperar(p_motivo text) returns boolean language sql immutable set search_path to 'public' as $function$
  select p_motivo is null or p_motivo ~ '^(Recebeu mensagem há pouco|Já recebeu mensagem da LIA há pouco|Espera a Meta)' $function$;

-- o botão do cartão: envia, põe na fila ou explica
create or replace function public.lia_aprovar_envio(p_chave text) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare f record; b text;
begin
  perform public.lia_so_admin();
  perform pg_advisory_xact_lock(hashtext('lia_auto'));
  select * into f from public.lia_fila_calc(true) x where x.chave = p_chave;
  if f.chave is null then raise exception 'essa sugestão não está mais disponível'; end if;
  if not public.lia_pode_esperar(f.motivo) then return jsonb_build_object('situacao', 'nao_pode', 'motivo', f.motivo); end if;
  b := coalesce(f.motivo, public.lia_aprovado_bloqueio(f.via));
  if b is null then
    perform public.lia_registra('pessoa', 'Aprovou o envio', f.titulo);
    perform public.lia_envia_uma(p_chave, true); return '{"situacao":"enviada"}';
  end if;
  insert into lia_espera(chave, titulo, por, texto) values (f.chave, f.titulo, auth.uid(), f.texto) on conflict (chave) where situacao = 'esperando' do nothing;
  if found then perform public.lia_registra('pessoa', 'Aprovou o envio', f.titulo || ' (na fila)'); end if;
  return jsonb_build_object('situacao', 'na_fila', 'motivo', b);
end $function$;
create or replace function public.lia_aprovar_cancela(p_chave text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  update lia_espera set situacao = 'cancelada', fim = now() where chave = p_chave and situacao = 'esperando' returning titulo into t;
  if t is null then raise exception 'essa mensagem não está mais na fila'; end if;
  perform public.lia_registra('pessoa', 'Tirou da fila', t);
end $function$;

-- a tela antiga, ainda aberta em algum aparelho, não envia mais por fora do limite
create or replace function public.lia_enviar_inicio(p_chave text, p_texto text) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin perform public.lia_so_admin(); raise exception 'O painel foi atualizado. Recarregue a página e aprove de novo. Nada foi enviado.'; end $function$;

-- as aprovadas saem primeiro, mesmo com o envio automático desligado
create or replace function public.lia_auto_ciclo() returns text language plpgsql security definer set search_path to 'public' as $function$
declare b text; k text;
begin
  if not pg_try_advisory_xact_lock(hashtext('lia_auto')) then return 'já está rodando'; end if;
  perform public.lia_auto_confere();
  update lia_espera set situacao = 'vencida', fim = now() where situacao = 'esperando' and quando < now() - case when chave like 'perfil\_incompleto:%' then interval '30 days' else interval '7 days' end; -- a foto espera também a resposta da Meta
  update lia_espera e set situacao = 'cancelada', fim = now() where situacao = 'esperando' and exists (select 1 from lia_acoes a where a.chave = e.chave and a.quando > e.quando);
  -- mudou o texto (a janela de 24 horas fechou, por exemplo): volta para a pessoa autorizar de novo
  update lia_espera e set situacao = 'cancelada', fim = now() from public.lia_fila_calc(true) x where e.situacao = 'esperando' and x.chave = e.chave and x.motivo is null and x.texto is distinct from e.texto;
  if exists (select 1 from lia_espera where situacao = 'esperando') then
    select e.chave into k from lia_espera e join public.lia_fila_calc(true) x on x.chave = e.chave where e.situacao = 'esperando' and x.motivo is null
      and not exists (select 1 from mensagens m where m.telefone = x.telefone and m.direcao = 'recebida' and m.criado > e.quando) -- a pessoa escreveu depois da aprovação: o texto pode não servir mais
      and public.lia_aprovado_bloqueio(x.via) is null order by x.prioridade, e.quando limit 1;
    if k is not null then perform public.lia_envia_uma(k, true); return 'enviada: ' || k; end if;
  end if;
  b := public.lia_auto_bloqueio(); if b is not null then return b; end if;
  select x.chave into k from public.lia_auto_fila() x where x.motivo is null and (x.prioridade = 1 or extract(dow from now() at time zone 'America/Sao_Paulo') <> 0) order by x.prioridade, x.desde nulls last, x.chave limit 1;
  if k is null then return 'nada para enviar'; end if;
  perform public.lia_envia_uma(k, false);
  return 'enviada: ' || k;
end $function$;

-- a tela recebe, para cada cartão, o texto exato que vai sair e a situação
do $mig$
declare d text := pg_get_functiondef('public.lia_auto_painel()'::regprocedure); a text := $t$    'envios', (select$t$;
begin
  if position('''cartoes''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_auto_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, $t$    'cartoes', (select coalesce(jsonb_object_agg(f.chave, jsonb_build_object('texto', f.texto, 'motivo', f.motivo, 'pode', public.lia_pode_esperar(f.motivo), 'na_fila', e.id is not null, 'espera', case when f.motivo is null then public.lia_aprovado_bloqueio(f.via) end)), '{}') from public.lia_fila_calc(true) f left join lia_espera e on e.chave = f.chave and e.situacao = 'esperando'),
    'envios', (select$t$);
  end if;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['lia_fila_calc(boolean)','lia_auto_fila()','lia_aprovado_bloqueio(text)','lia_pode_esperar(text)','lia_envia_uma(text,boolean)','lia_auto_ciclo()','lia_auto_painel()','lia_aprovar_envio(text)','lia_aprovar_cancela(text)','lia_enviar_inicio(text,text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f ~ '^lia_(auto_painel|aprovar_|enviar_inicio)' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
