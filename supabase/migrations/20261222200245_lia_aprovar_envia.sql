-- Aprovar uma sugestão faz o robô enviar. envio: null = só decisão; enviando / enviada / falhou / incerto
alter table public.lia_acoes add column if not exists envio text check (envio in ('enviando','enviada','falhou','incerto'));

do $do$
declare d text := pg_get_functiondef('public.lia_sugestoes()'::regprocedure); n text;
begin
  n := replace(d, 'where a.tipo = t.tipo and a.decisao = ''aprovada'' and', 'where a.tipo = t.tipo and a.decisao = ''aprovada'' and a.envio is distinct from ''falhou'' and');
  if n = d then raise exception 'trecho 1'; end if; d := n;
  n := replace(d, 'where a.chave = t.tipo || '':'' || t.alvo_id', 'where a.chave = t.tipo || '':'' || t.alvo_id and a.envio is distinct from ''falhou''');
  if n = d then raise exception 'trecho 2'; end if; d := n;
  n := replace(d, '''Encaminhar o pedido de '' ||', '''Avisar o cliente do pedido de '' ||');
  if n = d then raise exception 'trecho 3'; end if; d := n;
  n := replace(d, 'where l.status in (''interessado'',''respondeu'') and', 'where l.status in (''interessado'',''respondeu'') and l.id not like ''cli-%'' and');
  if n = d then raise exception 'trecho 4'; end if;
  execute n;
end $do$;

-- O que sai de verdade no WhatsApp: texto livre até 24h depois da última mensagem da pessoa; depois disso, só modelo aprovado na Meta.
create or replace function public.lia_envio(p_tipo text, p_alvo_tipo text, p_alvo_id text, p_mensagem text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare L leads%rowtype; d jsonb; t text; lid text; nome text; modelo text; params text[]; corpo text; ult timestamptz; i int; nao text := null;
begin
  if p_mensagem is null then return null; end if;
  if p_alvo_tipo = 'lead' then
    select * into L from leads where id = p_alvo_id;
    t := L.tel; lid := L.id; nome := coalesce(nullif(L.primeiro,''), split_part(coalesce(L.nome,''),' ',1));
  else
    select dados into d from envios where id::text = p_alvo_id;
    t := d->>'WhatsApp'; nome := split_part(trim(coalesce(d->>'Nome','')),' ',1);
    if nome = 'Cliente' then nome := ''; end if;
  end if;
  t := regexp_replace(coalesce(t,''),'\D','','g');
  if t like '55%' and length(t) > 11 then t := substr(t,3); end if;
  t := right(t,11);
  if length(t) = 10 and substr(t,3,1) ~ '[6-9]' then t := left(t,2) || '9' || substr(t,3); end if;
  if p_alvo_tipo = 'envio' then
    select * into L from leads where right(regexp_replace(tel,'\D','','g'),11) = t and apagado_em is null limit 1; lid := L.id;
  end if;
  nome := coalesce(nullif(limpa_param(initcap(nome),40),''),'tudo bem');
  select max(criado) into ult from mensagens where telefone = t and direcao = 'enviada' and situacao not in ('failed','falhou');
  if t !~ '^\d{2}9\d{8}$' then nao := 'O cadastro não tem um celular válido.';
  elsif coalesce(L.status,'') = 'nao-contatar' or exists (select 1 from conversa_cliente c where right(c.tel,8) = right(t,8) and c.nao_contatar) then nao := 'A pessoa pediu para não receber mensagens.';
  end if;
  if nao is not null then return jsonb_build_object('via','nao','motivo',nao,'ultima',ult); end if;
  if exists (select 1 from mensagens where telefone = t and direcao = 'recebida' and criado > now() - interval '23 hours 50 minutes') then
    return jsonb_build_object('via','texto','texto',p_mensagem,'tel',t,'lead_id',lid,'ultima',ult);
  end if;
  if p_tipo = 'aprovado_sem_pagar' and L.pag_token is not null then
    modelo := coalesce((select valor from config where chave = 'meta_modelo_aprovado'),'fj_cadastro_aprovado');
    params := array[nome, 'https://facilitajf.com.br/pagar/?t=' || L.pag_token];
  elsif p_tipo = 'interessado_parado' then modelo := 'fj_lembrete'; params := array[nome];
  elsif p_tipo = 'pedido_sem_profissional' then modelo := 'fj_recado_pedido';
    params := array[nome, coalesce(nullif(limpa_param(d->>'Serviço',80),''),'serviço'), coalesce(nullif(limpa_param(d->>'Bairro',60),''),'Juiz de Fora')];
  end if;
  select m.texto into corpo from modelos_whatsapp m where m.nome = modelo;
  if corpo is null then
    return jsonb_build_object('via','nao','motivo','A pessoa não escreve há mais de 24 horas, e ainda não existe um modelo aprovado pela Meta para este assunto.','ultima',ult);
  end if;
  for i in 1..cardinality(params) loop corpo := replace(corpo, '{{' || i || '}}', params[i]); end loop;
  return jsonb_build_object('via','modelo','modelo',modelo,'params',to_jsonb(params),'texto',corpo,'tel',t,'lead_id',lid,'ultima',ult);
end $function$;
revoke all on function public.lia_envio(text,text,text,text) from public, anon, authenticated;
grant execute on function public.lia_envio(text,text,text,text) to service_role;

do $do$
declare d text := pg_get_functiondef('public.lia_central()'::regprocedure); n text;
begin
  n := replace(d, 'jsonb_agg(to_jsonb(s))', 'jsonb_agg(to_jsonb(s) || jsonb_build_object(''envio'', public.lia_envio(s.tipo, s.alvo_tipo, s.alvo_id, s.mensagem) - ''tel'' - ''params''))');
  if n = d then raise exception 'central'; end if;
  execute n;
end $do$;

-- Registra a aprovação e devolve o que enviar. O texto aprovado na tela tem de ser o mesmo que sai.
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
revoke all on function public.lia_enviar_inicio(text,text) from public, anon;
grant execute on function public.lia_enviar_inicio(text,text) to authenticated, service_role;
