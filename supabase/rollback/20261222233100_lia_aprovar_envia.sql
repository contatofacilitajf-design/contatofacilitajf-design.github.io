-- Volta atrás da 14. O que foi aprovado e enviado fica registrado. Rodar antes da volta da 13.
drop function if exists public.lia_aprovar_envio(text); drop function if exists public.lia_aprovar_cancela(text);
do $$ declare d text := pg_get_functiondef('public.lia_auto_painel()'::regprocedure); begin execute regexp_replace(d, '    ''cartoes'', \(select [^\n]*\n', ''); end $$;
do $$ declare d text := pg_get_functiondef('public.lia_fila_calc(boolean)'::regprocedure); begin
  d := replace(replace(d, 'public.lia_fila_calc(p_tudo boolean)', 'public.lia_auto_fila()'), 'r.tipo = s.tipo and (r.auto or (p_tudo and s.mensagem is not null))', 'r.tipo = s.tipo and r.auto');
  d := replace(replace(d, 'o.apagado_em is null) and not p_tudo then', 'o.apagado_em is null) then'), ' and not (p_tudo and g.janela) then', ' then');
  execute regexp_replace(d, '(já cuida deste\.'') \|\| coalesce\('' O último saiu [^\n]*, ''''\)', '\1'); end $$;
create or replace function public.lia_auto_ciclo() returns text language plpgsql security definer set search_path to 'public' as $function$
declare b text; f record; rid bigint;
begin
  if not pg_try_advisory_xact_lock(hashtext('lia_auto')) then return 'já está rodando'; end if;
  perform public.lia_auto_confere();
  b := public.lia_auto_bloqueio(); if b is not null then return b; end if;
  select * into f from public.lia_auto_fila() x where x.motivo is null and (x.prioridade = 1 or extract(dow from now() at time zone 'America/Sao_Paulo') <> 0) limit 1;
  if f.chave is null then return 'nada para enviar'; end if;
  if coalesce(trim(f.texto),'') = '' or f.texto ~ '\{\{' then raise exception 'texto incompleto em %', f.chave; end if;
  insert into lia_envios(chave, tipo, alvo_tipo, alvo_id, titulo, lead_id, telefone, via, modelo, params, texto) values (f.chave, f.tipo, f.alvo_tipo, f.alvo_id, f.titulo, f.lead_id, f.telefone, f.via, f.modelo, f.params, f.texto);
  select net.http_post(url := 'https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=' || case f.via when 'texto' then 'enviar_texto' else 'teste' end,
    headers := jsonb_build_object('Content-Type','application/json','x-chave',(select valor from config where chave = 'chave_interna')),
    body := case f.via when 'texto' then jsonb_build_object('tel', f.telefone, 'texto', f.texto) else jsonb_build_object('tel', f.telefone, 'modelo', f.modelo, 'params', to_jsonb(f.params)) end, timeout_milliseconds := 60000) into rid;
  update lia_envios set pedido_net = rid where chave = f.chave and situacao = 'enviando' and pedido_net is null;
  perform public.lia_registra('lia', 'Mensagem automática', f.titulo);
  return 'enviada: ' || f.chave;
end $function$;
drop function if exists public.lia_envia_uma(text,boolean); drop function if exists public.lia_aprovado_bloqueio(text); drop function if exists public.lia_fila_calc(boolean); drop function if exists public.lia_pode_esperar(text);
-- volta a forma de enviar que estava no ar antes
create or replace function public.lia_enviar_inicio(p_chave text, p_texto text)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s record; e jsonb; v_id bigint;
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  if public.lia_pausada() then raise exception 'A LIA está pausada. Religue em Ajustes para enviar.'; end if;
  perform pg_advisory_xact_lock(hashtext('lia'), hashtext(p_chave));
  select * into s from public.lia_sugestoes() x where x.chave = p_chave;
  if not found then raise exception 'Essa sugestão não está mais disponível. Atualize a página.'; end if;
  e := public.lia_envio(s.tipo, s.alvo_tipo, s.alvo_id, s.mensagem);
  if e is null or e->>'via' = 'nao' then raise exception '%', coalesce(e->>'motivo','Essa sugestão não tem mensagem para enviar.'); end if;
  if e->>'texto' is distinct from p_texto then raise exception 'A mensagem mudou desde que a tela abriu. Atualize a página e confira de novo.'; end if;
  insert into lia_acoes(chave, tipo, alvo_tipo, alvo_id, titulo, mensagem, decisao, por, envio)
    values (s.chave, s.tipo, s.alvo_tipo, s.alvo_id, s.titulo, e->>'texto', 'aprovada', auth.uid(), 'enviando') returning id into v_id;
  return e || jsonb_build_object('id', v_id);
end $function$;
