-- 06 · Central da LIA: sugestões calculadas na hora, decisões registradas, regras ligáveis e com limite.
-- A LIA só sugere e prepara texto. Nada aqui envia mensagem, cobra, exclui ou muda cadastro.
create table if not exists public.lia_regras (
  tipo text primary key, titulo text not null, ligada boolean not null default true,
  limite_dia int not null default 10 check (limite_dia between 0 and 50), ordem int not null default 0,
  atualizado timestamptz not null default now(), atualizado_por uuid
);
create table if not exists public.lia_acoes (
  id bigint generated always as identity primary key, chave text not null, tipo text not null references public.lia_regras(tipo),
  alvo_tipo text not null, alvo_id text not null, titulo text not null, mensagem text,
  decisao text not null check (decisao in ('aprovada','adiada','dispensada')),
  por uuid, quando timestamptz not null default now()
);
create index if not exists lia_acoes_chave_idx on public.lia_acoes (chave, quando desc);
create index if not exists lia_acoes_quando_idx on public.lia_acoes (quando desc);
alter table public.lia_regras enable row level security;
alter table public.lia_acoes enable row level security;
revoke all on public.lia_regras, public.lia_acoes from public, anon, authenticated; -- só pelas funções abaixo
grant all on public.lia_regras, public.lia_acoes to service_role;
drop trigger if exists impede_exclusao on public.lia_acoes;
create trigger impede_exclusao before delete on public.lia_acoes for each row execute function public.impede_exclusao();

insert into public.lia_regras(tipo, titulo, limite_dia, ordem) values
  ('avaliacao_baixa','Cliente que deu nota baixa',10,1),
  ('pedido_sem_profissional','Pedido sem profissional',10,2),
  ('conversa_esperando','Conversa esperando uma pessoa',15,3),
  ('cadastro_analisar','Cadastro para analisar',10,4),
  ('aprovado_sem_pagar','Aprovado que ainda não ativou',10,5),
  ('perfil_revisar','Perfil para revisar',10,6),
  ('perfil_incompleto','Prestador com perfil sem foto',10,7),
  ('interessado_parado','Interessado que esfriou',10,8)
on conflict (tipo) do nothing;

create or replace function public.lia_sugestoes()
 returns table(chave text, tipo text, prioridade int, titulo text, motivo text, mensagem text, alvo_tipo text, alvo_id text, desde timestamptz)
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  with todas as (
    select 'avaliacao_baixa' tipo, 1 prioridade, 'Falar com ' || coalesce(nullif(initcap(split_part(trim(e.dados->>'Nome'),' ',1)),''),'o cliente') || ' sobre a nota ' || e.avaliacao titulo,
      'Pedido de ' || coalesce(e.dados->>'Serviço','serviço') || ' avaliado com ' || e.avaliacao || ' de 5.' motivo,
      'Oi! Aqui é da Facilita JF. Vi a sua avaliação e quero entender o que aconteceu para resolver. Pode me contar?' mensagem, 'envio' alvo_tipo, e.id::text alvo_id, coalesce(e.etapa_quando, e.criado) desde
      from envios e where e.tipo = 'pedido' and e.apagado_em is null and e.avaliacao <= 3 and coalesce(e.etapa_quando, e.criado) > now() - interval '30 days'
    union all
    select 'pedido_sem_profissional', 1, 'Encaminhar o pedido de ' || coalesce(e.dados->>'Serviço','serviço'),
      'Sem profissional desde ' || to_char(e.criado at time zone 'America/Sao_Paulo','DD/MM') || coalesce(', bairro ' || nullif(e.dados->>'Bairro',''), '') || '.',
      'Oi! Aqui é da Facilita JF. Ainda estamos procurando o profissional certo para o seu pedido. Você continua precisando do serviço?', 'envio', e.id::text, e.criado
      from envios e where e.tipo = 'pedido' and e.apagado_em is null and e.prestador_id is null and coalesce(e.etapa,'novo') in ('novo','sem_prestador') and e.criado between now() - interval '30 days' and now() - interval '30 minutes'
    union all
    select 'conversa_esperando', 1, 'Responder ' || coalesce(nullif(initcap(l.primeiro),''), l.nome), 'O robô parou, e a última mensagem é da pessoa.', null, 'lead', l.id, m.criado
      from leads l cross join lateral (select direcao, criado from mensagens where lead_id = l.id order by criado desc limit 1) m
      where l.assumir and m.direcao = 'recebida' and l.apagado_em is null and l.status not in ('lixeira','nao-contatar')
    union all
    select 'cadastro_analisar', 2, 'Analisar o cadastro de ' || coalesce(nullif(initcap(e.dados->>'Nome'),''),'um profissional'), 'Ficha recebida em ' || to_char(e.criado at time zone 'America/Sao_Paulo','DD/MM') || '.', null, 'envio', e.id::text, e.criado
      from envios e where e.tipo = 'profissional' and e.situacao = 'nova' and e.apagado_em is null
    union all
    select 'aprovado_sem_pagar', 2, 'Lembrar ' || coalesce(nullif(initcap(l.primeiro),''), l.nome) || ' de ativar', 'Aprovado há mais de 2 dias e ainda sem pagamento.',
      'Oi! Seu cadastro na Facilita JF está aprovado. Para publicar o seu perfil, falta ativar a assinatura no portal. Ela não garante pedidos: eles dependem da procura por cada serviço. Ficou alguma dúvida?', 'lead', l.id, ap.quando
      from leads l cross join lateral (select coalesce((select max(h.quando) from historico h where h.lead_id = l.id and h.status = 'aprovado'), l.atualizado) quando) ap
      where l.status = 'aprovado' and l.apagado_em is null and ap.quando < now() - interval '2 days'
        and not exists (select 1 from pagamentos p where p.lead_id = l.id and not coalesce(p.teste,false))
    union all
    select 'perfil_revisar', 2, 'Revisar o perfil de ' || coalesce(nullif(pf.nome_exibicao,''), l.nome), 'O prestador mudou o perfil e ele espera a sua conferência.', null, 'lead', l.id, pf.atualizado
      from prestador_perfil pf join leads l on l.id = pf.lead_id where not pf.revisado and l.apagado_em is null and l.status in ('aprovado','assinou','nosite')
    union all
    select 'perfil_incompleto', 3, 'Pedir a foto de ' || coalesce(nullif(initcap(l.primeiro),''), l.nome), 'Assinatura ativa e perfil sem foto.',
      'Oi! Seu perfil na Facilita JF ainda está sem foto. Se quiser, mande uma foto sua e, se tiver, algumas dos seus serviços. A foto não é obrigatória, mas ajuda o cliente a conhecer você.', 'lead', l.id, l.atualizado
      from leads l left join prestador_perfil pf on pf.lead_id = l.id where l.status in ('assinou','nosite') and l.apagado_em is null and coalesce(pf.foto_url,'') = ''
    union all
    select 'interessado_parado', 3, 'Retomar a conversa com ' || coalesce(nullif(initcap(l.primeiro),''), l.nome), 'Demonstrou interesse (nota ' || l.temperatura || ') e está parado há mais de 3 dias.',
      'Oi! Aqui é da Facilita JF. Conversamos sobre o seu cadastro de profissional. Quer que eu te ajude a terminar?', 'lead', l.id, l.atualizado
      from leads l where l.status in ('interessado','respondeu') and l.apagado_em is null and l.temperatura >= 60 and not l.assumir and l.atualizado < now() - interval '3 days'
  ), livres as (
    select t.tipo || ':' || t.alvo_id chave, t.*,
      row_number() over (partition by t.tipo order by t.desde nulls last, t.alvo_id) n,
      r.limite_dia - (select count(*) from lia_acoes a where a.tipo = t.tipo and a.decisao = 'aprovada' and a.quando >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') vagas
    from todas t join lia_regras r on r.tipo = t.tipo and r.ligada
    where not exists (select 1 from lia_acoes a where a.chave = t.tipo || ':' || t.alvo_id
      and a.quando > now() - case a.decisao when 'adiada' then interval '1 day' when 'aprovada' then interval '7 days' else interval '30 days' end)
  )
  select chave, tipo, prioridade, titulo, motivo, mensagem, alvo_tipo, alvo_id, desde from livres where n <= vagas order by prioridade, desde nulls last
$function$;
revoke execute on function public.lia_sugestoes() from public, anon, authenticated;
grant execute on function public.lia_sugestoes() to service_role;

create or replace function public.lia_central()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  return jsonb_build_object(
    'sugestoes', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.lia_sugestoes() s),
    'regras', (select jsonb_agg(jsonb_build_object('tipo', r.tipo, 'titulo', r.titulo, 'ligada', r.ligada, 'limite_dia', r.limite_dia) order by r.ordem) from lia_regras r),
    'alertas', (select coalesce(jsonb_agg(a), '[]') from jsonb_array_elements(public.saude_operacional()->'alertas') a where a->>'nivel' = 'alto'),
    'historico', (select coalesce(jsonb_agg(x), '[]') from (select a.titulo, a.decisao, a.quando, coalesce(nullif(p.nome,''), split_part(p.email,'@',1), 'Administração') quem, a.alvo_tipo, a.alvo_id
      from lia_acoes a left join perfis p on p.id = a.por order by a.quando desc, a.id desc limit 50) x),
    'semana', (select jsonb_agg(jsonb_build_object('nome', n, 'agora', a, 'antes', b) order by o) from (
      select 1 o, 'Pedidos recebidos' n, count(*) filter (where criado > now() - interval '7 days') a, count(*) filter (where criado <= now() - interval '7 days') b from envios where tipo = 'pedido' and apagado_em is null and criado > now() - interval '14 days'
      union all select 2, 'Cadastros recebidos', count(*) filter (where criado > now() - interval '7 days'), count(*) filter (where criado <= now() - interval '7 days') from envios where tipo = 'profissional' and apagado_em is null and criado > now() - interval '14 days'
      union all select 3, 'Prestadores aprovados', count(distinct lead_id) filter (where quando > now() - interval '7 days'), count(distinct lead_id) filter (where quando <= now() - interval '7 days') from historico where status = 'aprovado' and quando > now() - interval '14 days'
      union all select 4, 'Pagamentos recebidos', count(*) filter (where pago_em > now() - interval '7 days'), count(*) filter (where pago_em <= now() - interval '7 days') from pagamentos where not teste and pago_em > now() - interval '14 days') z));
end $function$;
revoke execute on function public.lia_central() from public, anon;
grant execute on function public.lia_central() to authenticated, service_role;

create or replace function public.lia_decidir(p_chave text, p_decisao text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  perform pg_advisory_xact_lock(hashtext('lia'), hashtext(p_chave)); -- dois toques ao mesmo tempo gravam uma vez só
  insert into lia_acoes(chave, tipo, alvo_tipo, alvo_id, titulo, mensagem, decisao, por)
    select s.chave, s.tipo, s.alvo_tipo, s.alvo_id, s.titulo, s.mensagem, p_decisao, auth.uid() from public.lia_sugestoes() s where s.chave = p_chave;
  if not found then raise exception 'essa sugestão não está mais disponível'; end if;
end $function$;
revoke execute on function public.lia_decidir(text, text) from public, anon;
grant execute on function public.lia_decidir(text, text) to authenticated, service_role;

create or replace function public.lia_regra(p_tipo text, p_ligada boolean, p_limite int)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'sem permissão'; end if;
  update lia_regras set ligada = p_ligada, limite_dia = p_limite, atualizado = now(), atualizado_por = auth.uid() where tipo = p_tipo;
  if not found then raise exception 'regra não encontrada'; end if;
end $function$;
revoke execute on function public.lia_regra(text, boolean, int) from public, anon;
grant execute on function public.lia_regra(text, boolean, int) to authenticated, service_role;
