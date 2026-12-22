-- 11 · LIA no WhatsApp, em rascunho: ela escreve a sugestão, a pessoa confere e envia pela tela de sempre.
-- Nada aqui envia mensagem. O robô não muda. Voltar atrás: supabase/rollback com o mesmo nome.
create table if not exists public.lia_rascunhos (
  id bigint generated always as identity primary key, criado timestamptz not null default now(), por uuid not null, telefone text not null, lead_id text, mensagem_id bigint not null,
  situacao text not null default 'escrevendo' check (situacao in ('escrevendo','pronto','humano','erro')), texto text, motivo text, erro text,
  uso text check (uso in ('enviado','editado','ignorado','dispensado')), uso_em timestamptz, uso_por uuid,
  modelo text, usos jsonb not null default '{}', custo_usd numeric(10,6) not null default 0 check (custo_usd >= 0), fim timestamptz
);
create index if not exists lia_rascunhos_mensagem_idx on public.lia_rascunhos (mensagem_id, id desc);
create index if not exists lia_rascunhos_criado_idx on public.lia_rascunhos (criado desc);
alter table public.lia_rascunhos enable row level security;
revoke all on public.lia_rascunhos from public, anon, authenticated;
drop trigger if exists impede_exclusao on public.lia_rascunhos;
create trigger impede_exclusao before delete on public.lia_rascunhos for each row execute function public.impede_exclusao();

-- o limite do dia vale para a conversa e para os rascunhos, somados
create or replace function public.lia_gasto_hoje() returns numeric language sql stable security definer set search_path to 'public' as $function$
  with d as (select date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' ini)
  select coalesce((select sum(custo_usd) from lia_conversa, d where criado >= d.ini), 0) + coalesce((select sum(custo_usd) from lia_rascunhos, d where criado >= d.ini), 0) $function$;

-- devolve a sugestão que já existe ou o contexto para escrever uma nova; uma por mensagem recebida, no máximo 3 se a pessoa pedir outra
create or replace function public.lia_rascunho_inicio(p_tel text, p_nova boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare m record; u text; r lia_rascunhos; l leads; cc record; lim numeric := coalesce((select valor::numeric from config where chave = 'lia_limite_usd_dia'), 0); novo bigint;
begin
  perform public.lia_so_admin();
  if public.lia_pausada() then return '{"situacao":"pausada"}'; end if;
  if not public.segredo_definido('lia_api_key') then return '{"situacao":"sem_chave"}'; end if;
  perform pg_advisory_xact_lock(hashtext('lia_rascunho'), hashtext(p_tel));
  select x.id, x.criado, x.lead_id into m from mensagens x where x.telefone = p_tel and x.direcao = 'recebida' order by x.criado desc limit 1;
  if m.id is null or m.criado < now() - interval '24 hours' then return '{"situacao":"fora_da_janela"}'; end if;
  select x.direcao into u from mensagens x where x.telefone = p_tel and x.direcao in ('enviada','recebida') order by x.criado desc, x.id desc limit 1;
  if u = 'enviada' and not p_nova then return '{"situacao":"respondida"}'; end if;
  update lia_rascunhos set situacao = 'erro', erro = 'tempo esgotado', fim = now() where telefone = p_tel and situacao = 'escrevendo' and criado < now() - interval '2 minutes';
  select * into r from lia_rascunhos where mensagem_id = m.id order by id desc limit 1;
  if r.situacao = 'escrevendo' then return '{"situacao":"escrevendo"}'; end if;
  if r.id is not null and not p_nova then
    if r.uso is not null then return '{"situacao":"respondida"}'; end if;
    return jsonb_build_object('situacao', r.situacao, 'id', r.id, 'texto', r.texto, 'motivo', coalesce(r.motivo, r.erro));
  end if;
  if (select count(*) from lia_rascunhos where mensagem_id = m.id and situacao <> 'erro') >= 3 or (select count(*) from lia_rascunhos where mensagem_id = m.id) >= 5 then raise exception 'a LIA já fez as sugestões possíveis para esta mensagem'; end if;

  select * into l from leads x where x.id = m.lead_id and x.apagado_em is null;
  if l.id is null then select * into l from leads x where x.tel = p_tel and x.apagado_em is null order by x.atualizado desc nulls last limit 1; end if;
  select x.etapa, x.funil_etapa, x.dados, x.nao_contatar into cc from conversa_cliente x where x.tel = p_tel;
  if l.status = 'nao-contatar' or coalesce(cc.nao_contatar, false) then return '{"situacao":"humano","motivo":"Essa pessoa pediu para não receber mensagens. Só responda se for mesmo necessário."}'; end if;
  if l.assumir_motivo like 'Assunto delicado%' then return '{"situacao":"humano","motivo":"É um assunto delicado. Melhor uma resposta sua."}'; end if;
  if public.lia_gasto_hoje() >= lim then raise exception 'o limite de gasto de hoje foi atingido'; end if;

  if p_nova and r.id is not null and r.uso is null then update lia_rascunhos set uso = 'dispensado', uso_em = now(), uso_por = auth.uid() where id = r.id; end if;
  insert into lia_rascunhos(por, telefone, lead_id, mensagem_id) values (auth.uid(), p_tel, l.id, m.id) returning id into novo;
  return jsonb_build_object('situacao', 'novo', 'id', novo, 'modelo', (select valor from config where chave = 'lia_modelo'),
    'anterior', case when p_nova then r.texto end,
    'aprovadas', (select coalesce(jsonb_agg(f.resposta order by f.prioridade desc, f.id), '[]') from faq f where f.ativo),
    'memoria', (select coalesce(jsonb_agg(x.texto order by x.id), '[]') from lia_memoria x where x.ativa and x.tema in ('decisao','regra','preferencia')),
    'contexto', jsonb_build_object(
      'cadastro', case when l.id is not null then jsonb_build_object('nome', initcap(coalesce(nullif(l.primeiro,''), split_part(l.nome,' ',1))), 'lado', case when l.tipo = 'cliente' or l.id like 'cli-%' then 'cliente' else 'profissional' end, 'servico', l.sub, 'bairro', l.bairro,
        'etapa', l.status, 'vinculo', l.vinculo, 'aprovado', l.situacao_cadastral = 'aprovado' or l.status = 'aprovado', 'ja_assina', l.vinculo in ('pagante','fundador','cortesia') or l.status in ('assinou','nosite','liberado'), 'tem_link_de_pagamento', coalesce(l.pag_token,'') <> '') end,
      'como_cliente', case when cc.etapa is not null then jsonb_build_object('etapa', cc.etapa, 'funil', cc.funil_etapa, 'servico', cc.dados->>'servico', 'bairro', cc.dados->>'bairro', 'descricao', left(public.lia_mascara(cc.dados->>'descricao'), 400)) end,
      'pedido', (select jsonb_build_object('servico', e.dados->>'Serviço', 'etapa', coalesce(e.etapa,'novo'), 'criado', e.criado, 'profissionais_avisados', (select count(*) from pedido_ofertas o where o.envio_id = e.id)) from envios e
        where e.tipo = 'pedido' and e.apagado_em is null and e.id = case when cc.dados->>'envio_id' ~ '^\d{1,15}$' then (cc.dados->>'envio_id')::bigint end),
      'mensagens', (select jsonb_agg(jsonb_build_object('de', case x.direcao when 'recebida' then 'pessoa' else 'facilita' end, 'texto', left(public.lia_mascara(coalesce(x.te, x.texto)), 700), 'quando', to_char(x.criado at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')) order by x.criado, x.id)
        from (select y.id, y.direcao, y.criado, y.texto, public.texto_enviado(y) te from mensagens y where y.telefone = p_tel and y.direcao in ('enviada','recebida') and y.situacao is distinct from 'failed' and y.criado > now() - interval '60 days' order by y.criado desc limit 25) x)));
end $function$;

-- a última conferência é do banco: promessa, valor fora da tabela ou link que não existe nunca viram sugestão
create or replace function public.lia_rascunho_grava(p_id bigint, p_situacao text, p_custo numeric, p_modelo text default null, p_texto text default null, p_motivo text default null, p_usos jsonb default '{}', p_erro text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s text := p_situacao; t text := nullif(trim(p_texto), ''); mo text := left(p_motivo, 300); tk text;
begin
  perform public.lia_so_admin();
  if s not in ('pronto','humano','erro') then raise exception 'situação inválida'; end if;
  if s = 'pronto' then
    if position('[LINK_PAGAMENTO]' in coalesce(t,'')) > 0 then
      select x.pag_token into tk from lia_rascunhos r join leads x on x.id = r.lead_id where r.id = p_id and (x.status = 'aprovado' or x.situacao_cadastral = 'aprovado');
      if coalesce(tk,'') <> '' then t := replace(t, '[LINK_PAGAMENTO]', 'https://facilitajf.com.br/pagar/?t=' || tk); else s := 'humano'; mo := 'A pessoa precisa do link de pagamento, e este cadastro ainda não tem um.'; end if;
    end if;
    if t is null then s := 'humano'; mo := coalesce(mo, 'A LIA não tem uma resposta segura.');
    elsif public.lia_promete(t) then s := 'humano'; mo := 'A sugestão dava a entender que há clientes ou pedidos garantidos e foi descartada.';
    elsif exists (select 1 from regexp_matches(t, 'R\$\s*([\d.,]*\d)', 'g') v where v[1] not in ('9,90','29,90')) then s := 'humano'; mo := 'A sugestão citava um valor fora da tabela da Facilita JF e foi descartada.'; end if;
  end if;
  if s <> 'pronto' then t := null; end if;
  update lia_rascunhos set situacao = s, texto = left(t, 1500), motivo = mo, custo_usd = greatest(custo_usd, p_custo), modelo = p_modelo, usos = coalesce(p_usos,'{}'), erro = left(p_erro, 300), fim = now() where id = p_id and por = auth.uid() and situacao = 'escrevendo';
  if not found then raise exception 'sugestão não encontrada'; end if;
  return jsonb_build_object('situacao', s, 'id', p_id, 'texto', left(t, 1500), 'motivo', coalesce(mo, p_erro));
end $function$;

-- o que a pessoa fez com a sugestão: é a medida para decidir, mais tarde, se a LIA pode responder sozinha
create or replace function public.lia_rascunho_uso(p_id bigint, p_uso text, p_final text default null) returns text language plpgsql security definer set search_path to 'public' as $function$
declare s text;
begin
  perform public.lia_so_admin();
  if p_uso not in ('enviado','ignorado','dispensado') then raise exception 'uso inválido'; end if;
  update lia_rascunhos set uso = case when p_uso = 'enviado' and trim(coalesce(p_final,'')) is distinct from trim(coalesce(texto,'')) then 'editado' else p_uso end, uso_em = now(), uso_por = auth.uid() where id = p_id and uso is null and situacao in ('pronto','humano') returning uso into s;
  if s in ('enviado','editado') then perform public.lia_registra('pessoa', 'Sugestão da LIA no WhatsApp', case s when 'enviado' then 'Enviada como a LIA escreveu.' else 'Enviada com mudanças.' end); end if;
  return s;
end $function$;

-- a tela da LIA passa a mostrar o resultado das sugestões e o gasto somado
do $mig$
declare d text := pg_get_functiondef('public.lia_painel()'::regprocedure);
  a1 text := $t$'gasto_mes', (select coalesce(sum(custo_usd), 0) from lia_conversa where criado >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')$t$;
  b1 text := $t$'gasto_mes', (select coalesce(sum(custo_usd), 0) from (select custo_usd, criado from lia_conversa union all select custo_usd, criado from lia_rascunhos) g where criado >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')$t$;
  a2 text := $t$    'integracoes', jsonb_build_array($t$;
  b2 text := $t$    'rascunhos', (select jsonb_build_object('feitos', count(*) filter (where situacao = 'pronto'), 'enviados', count(*) filter (where uso = 'enviado'), 'editados', count(*) filter (where uso = 'editado'), 'nao_usados', count(*) filter (where situacao = 'pronto' and uso in ('ignorado','dispensado')), 'para_pessoa', count(*) filter (where situacao = 'humano'), 'erros', count(*) filter (where situacao = 'erro')) from lia_rascunhos where criado > now() - interval '30 days'),
    'integracoes', jsonb_build_array($t$;
begin
  if position('lia_rascunhos' in d) = 0 then
    if position(a1 in d) = 0 or position(a2 in d) = 0 then raise exception 'lia_painel mudou: revisar antes de aplicar'; end if;
    execute replace(replace(d, a1, b1), a2, b2);
  end if;
  d := pg_get_functiondef('public.lia_achados_calc()'::regprocedure);
  if position('avaliar um plano maior do Supabase' in d) > 0 then execute replace(d, 'avaliar um plano maior do Supabase', 'procurar buscas lentas no banco'); end if;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['lia_gasto_hoje()','lia_rascunho_inicio(text,boolean)','lia_rascunho_grava(bigint,text,numeric,text,text,text,jsonb,text)','lia_rascunho_uso(bigint,text,text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f like 'lia_rascunho%' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
