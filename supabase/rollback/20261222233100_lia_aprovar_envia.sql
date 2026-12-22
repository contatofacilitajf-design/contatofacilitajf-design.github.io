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
drop function if exists public.lia_envia_uma(text,boolean); drop function if exists public.lia_aprovado_bloqueio(text); drop function if exists public.lia_fila_calc(boolean);
