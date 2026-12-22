-- 08 · Gestão da LIA: análises, problemas acompanhados, tarefas, memória, metas, aprovações, conversa e rotinas.
-- ORDEM: depois da 05 (saúde) e da 06 (central). Nada aqui envia mensagem, cobra, muda preço ou exclui.
-- A LIA só muda o que está na lista de lia_aprovacao_pedir, e só depois que a administração aprova.

-- ---------- tabelas ----------
create table if not exists public.lia_tarefas (
  id bigint generated always as identity primary key, titulo text not null check (length(trim(titulo)) between 3 and 200), detalhe text not null default '' check (length(detalhe) <= 2000),
  prioridade int not null default 2 check (prioridade between 1 and 3), vence date, situacao text not null default 'aberta' check (situacao in ('aberta','feita','cancelada')),
  origem text not null default 'pessoa' check (origem in ('pessoa','lia','rotina')), chave text, resultado text,
  criado timestamptz not null default now(), criada_por uuid, encerrada_em timestamptz, encerrada_por uuid
);
create unique index if not exists lia_tarefas_chave_uq on public.lia_tarefas (chave) where situacao = 'aberta' and chave is not null;
create table if not exists public.lia_memoria (
  id bigint generated always as identity primary key, tema text not null check (tema in ('decisao','regra','preferencia','aprendizado','contexto')),
  texto text not null check (length(trim(texto)) between 3 and 600), ativa boolean not null default true,
  origem text not null default 'pessoa' check (origem in ('pessoa','lia')), criado timestamptz not null default now(), por uuid, arquivada_em timestamptz
);
create table if not exists public.lia_metas (
  chave text primary key, titulo text not null, unidade text not null default 'numero' check (unidade in ('numero','reais','nota','porcento')),
  alvo numeric check (alvo is null or alvo > 0), prazo date, ordem int not null default 0, atualizado timestamptz not null default now(), por uuid
);
create table if not exists public.lia_aprovacoes (
  id bigint generated always as identity primary key, acao text not null, valor jsonb not null, valor_antes jsonb, motivo text not null check (length(trim(motivo)) between 5 and 600),
  origem text not null default 'lia' check (origem in ('pessoa','lia')),
  situacao text not null default 'pendente' check (situacao in ('pendente','executada','recusada','desfeita','vencida')),
  pedido_em timestamptz not null default now(), pedido_por uuid, decidido_em timestamptz, decidido_por uuid, executado_em timestamptz, desfeito_em timestamptz, desfeito_por uuid, resultado jsonb
);
create unique index if not exists lia_aprovacoes_pendente_uq on public.lia_aprovacoes (acao) where situacao = 'pendente' and acao <> 'campanha_rascunho';
create table if not exists public.lia_atividades (
  id bigint generated always as identity primary key, quando timestamptz not null default now(), quem text not null check (quem in ('pessoa','lia','rotina')),
  por uuid, acao text not null, detalhe text not null default '', ok boolean not null default true
);
create index if not exists lia_atividades_quando_idx on public.lia_atividades (quando desc);
create table if not exists public.lia_achados (
  chave text primary key, tipo text not null check (tipo in ('problema','oportunidade')), nivel text not null check (nivel in ('alto','medio','baixo')),
  titulo text not null, impacto text not null, sugestao text not null, situacao text not null default 'aberto' check (situacao in ('aberto','ignorado','resolvido')),
  visto_primeiro timestamptz not null default now(), visto_ultimo timestamptz not null default now(), resolvido_em timestamptz, vezes int not null default 1, por uuid
);
create table if not exists public.lia_relatorios (
  id bigint generated always as identity primary key, tipo text not null check (tipo in ('diaria','semanal')), dia date not null, dados jsonb not null, criado timestamptz not null default now(), unique (tipo, dia)
);
create table if not exists public.lia_conversa (
  id bigint generated always as identity primary key, criado timestamptz not null default now(), por uuid not null, pergunta text not null check (length(pergunta) between 1 and 2000),
  resposta text, situacao text not null default 'pensando' check (situacao in ('pensando','pronta','erro')), erro text, modelo text, consultas jsonb not null default '[]', usos jsonb not null default '{}',
  custo_usd numeric(10,6) not null default 0 check (custo_usd >= 0), fim timestamptz
);
create index if not exists lia_conversa_criado_idx on public.lia_conversa (criado desc);
-- entender um pedido leva cerca de meio segundo: a verificação guarda o resultado e as telas só leem
create table if not exists public.lia_pedido_servico (envio_id bigint primary key, servico text not null, subs text[] not null default '{}', feito timestamptz not null default now());

do $$ declare t text; begin
  foreach t in array array['lia_tarefas','lia_memoria','lia_metas','lia_aprovacoes','lia_atividades','lia_achados','lia_relatorios','lia_conversa','lia_pedido_servico'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t); -- só pelas funções abaixo
    execute format('grant all on public.%I to service_role', t);
    execute format('drop trigger if exists impede_exclusao on public.%I', t);
    execute format('create trigger impede_exclusao before delete on public.%I for each row execute function public.impede_exclusao()', t);
  end loop;
end $$;

insert into public.lia_metas(chave, titulo, unidade, ordem) values
  ('prestadores_ativos','Prestadores ativos','numero',1), ('aprovados_mes','Prestadores aprovados no mês','numero',2), ('ativacao','Aprovados que ativaram a assinatura','porcento',3),
  ('pedidos_mes','Pedidos recebidos no mês','numero',4), ('receita_mes','Receita recebida no mês','reais',5), ('nota_media','Nota média dos clientes','nota',6)
on conflict (chave) do nothing;
-- a única meta já combinada é a que está nas configurações do painel; as outras ficam sem alvo até a administração definir
update public.lia_metas set alvo = (select nullif(valor,'')::numeric from public.config where chave = 'meta_prestadores'), prazo = (select nullif(valor,'')::date from public.config where chave = 'meta_data_fim')
  where chave = 'prestadores_ativos' and alvo is null;
insert into public.config(chave, valor) values ('lia_pausada','nao'), ('lia_limite_usd_dia','2'), ('lia_modelo','claude-opus-5-6') on conflict (chave) do nothing;

-- ---------- apoio ----------
create or replace function public.lia_so_admin() returns void language plpgsql stable security definer set search_path to 'public' as $function$
begin if not public.is_admin() then raise exception 'sem permissão'; end if; end $function$;

create or replace function public.lia_pausada() returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select valor = 'sim' from config where chave = 'lia_pausada'), false) $function$;

create or replace function public.lia_registra(p_quem text, p_acao text, p_detalhe text default '', p_ok boolean default true) returns void language sql security definer set search_path to 'public' as $function$
  insert into lia_atividades(quem, por, acao, detalhe, ok) values (p_quem, auth.uid(), p_acao, left(coalesce(p_detalhe,''), 500), p_ok) $function$;

-- tira telefone, documento e e-mail do texto livre antes de ele sair do banco
create or replace function public.lia_mascara(t text) returns text language sql immutable set search_path to 'public' as $function$
  select regexp_replace(regexp_replace(coalesce(t,''), '[[:alnum:]._%+-]+@[[:alnum:].-]+', '[e-mail]', 'g'), '(?<!\d)(?!\d{4}-\d{2}-\d{2}(?!\d))\+?\d[\d\s().-]{6,}\d', '[número]', 'g') $function$;

create or replace function public.lia_promete(t text) returns boolean language sql immutable set search_path to 'public' as $function$
  select coalesce(t,'') ~* '((?<!não )(?<!nao )(?<!sem )(garant\w*)[^.!?]{0,30}(cliente|pedido|serviço|servico|demanda|renda|retorno)|(cliente|pedido|serviço|servico|renda)s? (garantid|cert)[oa]s?|receba (mais )?(clientes|pedidos))' $function$;

-- ---------- números ----------
create or replace function public.lia_numeros(ini timestamptz, fim timestamptz) returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with e as (select * from envios where apagado_em is null and criado >= ini and criado < fim),
  hs as (select status, count(distinct lead_id) n from historico where quando >= ini and quando < fim group by status),
  m as (select direcao, situacao from mensagens where criado >= ini and criado < fim),
  p as (select valor from pagamentos where not coalesce(teste,false) and pago_em >= ini and pago_em < fim)
  select jsonb_build_object(
    'pedidos', (select count(*) from e where tipo = 'pedido'), 'pedidos_sem_prestador', (select count(*) from e where tipo = 'pedido' and etapa = 'sem_prestador'),
    'pedidos_concluidos', (select count(*) from e where tipo = 'pedido' and etapa in ('feito','avaliado')), 'nota_media', (select round(avg(avaliacao),1) from e where tipo = 'pedido'), 'avaliacoes', (select count(avaliacao) from e where tipo = 'pedido'),
    'cadastros', (select count(*) from e where tipo = 'profissional'),
    'abordados', coalesce((select n from hs where status = 'enviada'), 0), 'responderam', coalesce((select n from hs where status = 'respondeu'), 0), 'interessados', coalesce((select n from hs where status = 'interessado'), 0),
    'aprovados', coalesce((select n from hs where status = 'aprovado'), 0), 'pararam_contato', coalesce((select n from hs where status = 'nao-contatar'), 0),
    'pagamentos', (select count(*) from p), 'recebido', (select coalesce(sum(valor), 0) from p),
    'mensagens_enviadas', (select count(*) from m where direcao = 'enviada'), 'mensagens_nao_entregues', (select count(*) from m where direcao = 'enviada' and situacao in ('failed','falhou')),
    'mensagens_recebidas', (select count(*) from m where direcao = 'recebida')) $function$;

-- quem já pagou e quando vence: a mesma conta da rotina cobrancas_do_dia (último pagamento + 30 dias)
create or replace function public.lia_assinantes() returns table(lead_id text, nome text, vence timestamptz) language sql stable security definer set search_path to 'public' as $function$
  select l.id, l.nome, max(p.pago_em) + interval '30 days' from leads l join pagamentos p on p.lead_id = l.id and not coalesce(p.teste,false)
  where l.apagado_em is null and coalesce(l.status,'') <> 'lixeira' and coalesce(l.vinculo,'') <> 'cortesia' group by l.id, l.nome $function$;

-- pedidos dos últimos 90 dias por serviço, com quem atende hoje e quantos contatos ainda não abordados existem na base
create or replace function public.lia_demanda() returns table(servico text, pedidos bigint, sem_prestador bigint, ativos bigint, na_base bigint) language sql stable security definer set search_path to 'public' as $function$
  with ped as (
    select coalesce(c.servico, nullif(e.dados->>'Serviço',''), 'Não identificado') servico, coalesce(c.subs, array[coalesce(e.dados->>'Serviço','')]) subs, e.etapa
    from envios e left join lia_pedido_servico c on c.envio_id = e.id where e.tipo = 'pedido' and e.apagado_em is null and e.criado > now() - interval '90 days'
  ), g as (select servico, count(*) pedidos, count(*) filter (where etapa = 'sem_prestador') sem_prestador, (select array_agg(distinct s) from ped p2, unnest(p2.subs) s where p2.servico = ped.servico and s <> '') subs from ped group by servico),
  at as materialized (select l.id, public.servicos_do_prestador(l.id) sv from leads l where l.apagado_em is null and public.prestador_elegivel(l.situacao_cadastral, l.situacao_operacional, l.vinculo, l.cortesia_ate)),
  base as materialized (select sub, count(*) n from leads where status = 'novo' and apagado_em is null group by sub)
  select g.servico, g.pedidos, g.sem_prestador, (select count(*) from at where at.sv && g.subs), (select coalesce(sum(n),0)::bigint from base where base.sub = any(g.subs)) from g order by g.pedidos desc, g.servico $function$;

create or replace function public.lia_metas_agora() returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with n as (select public.lia_numeros(date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo', now()) x),
  v as (
    select 'prestadores_ativos' chave, (select count(*) from leads where apagado_em is null and public.prestador_elegivel(situacao_cadastral, situacao_operacional, vinculo, cortesia_ate))::numeric agora
    union all select 'aprovados_mes', (x->>'aprovados')::numeric from n
    union all select 'pedidos_mes', (x->>'pedidos')::numeric from n
    union all select 'receita_mes', (x->>'recebido')::numeric from n
    union all select 'ativacao', (select round(100.0 * count(*) filter (where exists (select 1 from pagamentos p where p.lead_id = h.lead_id and not coalesce(p.teste,false))) / nullif(count(*),0)) from (select distinct lead_id from historico where status = 'aprovado') h)
    union all select 'nota_media', (select round(avg(avaliacao),1) from envios where tipo = 'pedido' and apagado_em is null)
  )
  select coalesce(jsonb_agg(jsonb_build_object('chave', m.chave, 'titulo', m.titulo, 'unidade', m.unidade, 'alvo', m.alvo, 'prazo', m.prazo, 'agora', v.agora,
    'por_semana', case when m.chave = 'prestadores_ativos' and m.alvo > v.agora and m.prazo > current_date then round((m.alvo - v.agora) / greatest((m.prazo - current_date) / 7.0, 1), 1) end) order by m.ordem), '[]')
  from lia_metas m left join v on v.chave = m.chave $function$;

create or replace function public.lia_analise_calc(dias int default 30) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare d int := greatest(1, least(coalesce(dias, 30), 365)); ini timestamptz := now() - make_interval(days => d); mensalidade numeric := 29.90; -- valor da 2ª mensalidade em diante, o mesmo de cobrar_prestador
begin
  return jsonb_build_object(
    'dias', d, 'quando', now(), 'agora', public.lia_numeros(ini, now()), 'antes', public.lia_numeros(ini - make_interval(days => d), ini),
    'metas', public.lia_metas_agora(),
    'funil', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from leads where apagado_em is null and status <> 'lixeira' group by status) x),
    'demanda_90_dias', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.lia_demanda() limit 20) x),
    'bairros_90_dias', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select initcap(coalesce(nullif(trim(dados->>'Bairro'),''),'Não informado')) bairro, count(*) pedidos from envios where tipo = 'pedido' and apagado_em is null and criado > now() - interval '90 days' group by 1 order by 2 desc, 1 limit 10) x),
    'mercado', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select categoria, count(*) filter (where status = 'novo') na_base, count(*) filter (where public.prestador_elegivel(situacao_cadastral, situacao_operacional, vinculo, cortesia_ate)) ativos from leads where apagado_em is null group by 1 order by 2 desc limit 12) x),
    'financeiro', jsonb_build_object(
      'assinantes', (select count(*) from public.lia_assinantes()), 'vencidas', (select count(*) from public.lia_assinantes() where vence <= now()),
      'vencem_7_dias', (select count(*) from public.lia_assinantes() where vence > now() and vence <= now() + interval '7 days'), 'vencem_30_dias', (select count(*) from public.lia_assinantes() where vence > now() and vence <= now() + interval '30 days'),
      'proximo_vencimento', (select min(vence) from public.lia_assinantes() where vence > now()), 'mensalidade', mensalidade,
      'se_todos_renovarem', (select count(*) * mensalidade from public.lia_assinantes()),
      'gastos_no_periodo', (select sum(valor) from gastos where data >= (ini at time zone 'America/Sao_Paulo')::date), 'contas_abertas', (select sum(valor) from contas_pagar where pago_em is null and not cancelada),
      'tem_gastos_anotados', exists (select 1 from gastos) or exists (select 1 from contas_pagar where not cancelada)),
    'mensagens', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select m.modelo, count(*) enviadas, count(*) filter (where m.situacao in ('delivered','read')) entregues, count(*) filter (where m.situacao = 'read') lidas, count(*) filter (where m.situacao in ('failed','falhou')) nao_entregues,
        count(distinct m.telefone) filter (where exists (select 1 from mensagens r where r.telefone = m.telefone and r.direcao = 'recebida' and r.criado > m.criado and r.criado < m.criado + interval '3 days')) pessoas_que_responderam
      from mensagens m where m.direcao = 'enviada' and m.criado >= ini and coalesce(m.modelo,'') <> '' group by m.modelo order by 2 desc limit 15) x),
    'falhas_whatsapp', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select coalesce(substring(erro from '"code"\s*:\s*(\d+)'), 'sem código') codigo, count(*) vezes from mensagens where direcao = 'enviada' and situacao in ('failed','falhou') and criado >= ini group by 1 order by 2 desc limit 6) x));
end $function$;

-- ---------- problemas e oportunidades, com impacto e correção ----------
create or replace function public.lia_achados_calc() returns table(chave text, tipo text, nivel text, titulo text, impacto text, sugestao text) language plpgsql stable security definer set search_path to 'public' as $function$
declare s7 jsonb := public.lia_numeros(now() - interval '7 days', now()); a7 jsonb := public.lia_numeros(now() - interval '14 days', now() - interval '7 days'); k record; n bigint; n2 bigint; t timestamptz;
begin
  return query select 'saude:' || (a->>'chave'), 'problema'::text, case when a->>'nivel' = 'alto' then 'alto' else 'medio' end, a->>'texto',
    case when a->>'chave' like 'rotina:%' then 'O trabalho dessa rotina automática pode ter atrasado ou não ter sido feito.' when a->>'chave' = 'whatsapp' then 'Contatos deixam de receber, e a Meta pode reduzir ainda mais o limite do número.'
      when a->>'chave' = 'emails' then 'Clientes e prestadores não recebem avisos e cobranças.' when a->>'chave' = 'backup' then 'Se algo se perder, a cópia mais nova estará velha.'
      when a->>'chave' = 'pedidos' then 'O cliente espera sem resposta e pode desistir.' else 'Partes do sistema podem não estar respondendo.' end,
    case when a->>'chave' like 'rotina:%' then 'Abrir a Saúde do sistema e ver o erro da rotina. Se o banco estava ocupado, costuma voltar sozinha.' when a->>'chave' = 'whatsapp' then 'Diminuir o limite diário de abordagem e conferir a qualidade do número no Gerenciador do WhatsApp.'
      when a->>'chave' = 'emails' then 'Conferir a chave e o limite do Resend.' when a->>'chave' = 'backup' then 'Rodar o backup outra vez.' when a->>'chave' = 'pedidos' then 'Abrir Pedidos e atendimentos e encaminhar.' else 'Abrir a Saúde do sistema.' end
    from jsonb_array_elements(public.saude_operacional()->'alertas') a;

  return query select 'demanda:' || d.servico, 'oportunidade'::text, case when d.pedidos >= 3 then 'alto' else 'medio' end, d.pedidos || ' pedido(s) de ' || d.servico || ' em 90 dias e nenhum prestador ativo',
    'Quem pede esse serviço fica sem atendimento.'::text, case when d.na_base > 0 then 'Dar prioridade a esse serviço na abordagem: há ' || d.na_base || ' contatos ainda não abordados na base.' else 'Procurar profissionais desse serviço: não há contatos novos na base.' end
    from public.lia_demanda() d where d.ativos = 0 and d.servico <> 'Não identificado';

  select count(*) into n from leads l where l.apagado_em is null and l.vinculo in ('pagante','fundador') and public.prestador_elegivel(l.situacao_cadastral, l.situacao_operacional, l.vinculo, l.cortesia_ate)
    and not exists (select 1 from pedido_ofertas o where o.lead_id = l.id and o.criado > now() - interval '30 days');
  if n > 0 then return query select 'pagantes_sem_oportunidade'::text, 'problema'::text, 'medio'::text, n || ' assinante(s) sem nenhuma oportunidade de pedido em 30 dias', 'Quem paga e não vê movimento tende a cancelar.'::text,
    'Falar com cada um com transparência: a mensalidade mantém o perfil publicado e não garante pedidos. E divulgar mais para clientes nos serviços deles.'::text; end if;

  for k in select * from (values ('aprovados','Aprovações de prestadores','Entram menos prestadores novos no site.','Analisar os cadastros parados e retomar os interessados.'), ('interessados','Prestadores interessados','O funil fica sem gente para aprovar nas próximas semanas.','Rever a mensagem de abordagem e o serviço priorizado.'),
    ('pedidos','Pedidos de clientes','Menos trabalho chega aos prestadores.','Reforçar a divulgação para clientes.')) v(c, nome, imp, sug) loop
    if (a7->>k.c)::int >= 4 and (s7->>k.c)::int * 2 <= (a7->>k.c)::int then return query select 'queda:' || k.c, 'problema'::text, 'medio'::text, k.nome || ': ' || (s7->>k.c) || ' em 7 dias, contra ' || (a7->>k.c) || ' nos 7 anteriores', k.imp, k.sug; end if;
  end loop;

  select count(*) filter (where a.vence <= now()), count(*) filter (where a.vence > now() and a.vence <= now() + interval '5 days') into n, n2 from public.lia_assinantes() a;
  if n > 0 then return query select 'mensalidade_vencida'::text, 'problema'::text, 'alto'::text, n || ' mensalidade(s) vencida(s)', 'A receita do mês cai, e o perfil segue no site sem pagamento.'::text, 'Conferir em Cobranças e assinaturas. A cobrança automática já tenta até 4 vezes.'::text; end if;
  if n2 > 0 then return query select 'mensalidade_vencendo'::text, 'oportunidade'::text, 'medio'::text, n2 || ' mensalidade(s) vencem nos próximos 5 dias', 'É a hora em que o prestador decide se continua.'::text, 'Perguntar antes do vencimento como está sendo a experiência.'::text; end if;

  select count(*) into n from leads l where l.status = 'assinou' and l.apagado_em is null and coalesce((select max(p.pago_em) from pagamentos p where p.lead_id = l.id and not coalesce(p.teste,false)), l.atualizado) < now() - interval '1 day';
  if n > 0 then return query select 'pago_sem_publicar'::text, 'problema'::text, 'alto'::text, n || ' prestador(es) pagaram e ainda não estão no site', 'A pessoa pagou por uma publicação que não aconteceu.'::text, 'Abrir Publicação no site, conferir o perfil e publicar.'::text; end if;

  select count(*) into n from leads l cross join lateral (select m.direcao, m.criado from mensagens m where m.lead_id = l.id order by m.criado desc limit 1) u
    where l.assumir and l.apagado_em is null and l.status not in ('lixeira','nao-contatar') and u.direcao = 'recebida' and u.criado < now() - interval '4 hours';
  if n > 0 then return query select 'conversas_sem_resposta'::text, 'problema'::text, 'alto'::text, n || ' conversa(s) esperam uma pessoa há mais de 4 horas', 'O contato esfria. Depois de 24 horas, só dá para responder com modelo aprovado pela Meta.'::text, 'Responder pela tela WhatsApp e conversas.'::text; end if;

  select count(*) into n from (select 1 from leads l where l.status not in ('novo','lixeira') and l.apagado_em is null and coalesce(l.tel,'') <> '' group by right(regexp_replace(l.tel,'\D','','g'), 8) having count(*) > 1) x;
  if n > 0 then return query select 'cadastros_repetidos'::text, 'problema'::text, 'medio'::text, n || ' telefone(s) aparecem em mais de um cadastro', 'A mesma pessoa pode receber mensagem repetida.'::text, 'Buscar o telefone no painel e mandar o cadastro repetido para a lixeira.'::text; end if;

  select max(m.criado) into t from mensagens m where m.direcao = 'recebida';
  if t < now() - interval '24 hours' and (select count(*) from mensagens m where m.direcao = 'enviada' and m.criado > now() - interval '24 hours') >= 10 then
    return query select 'whatsapp_mudo'::text, 'problema'::text, 'alto'::text, 'Nenhuma mensagem de WhatsApp chegou nas últimas 24 horas'::text, 'As respostas podem estar se perdendo.'::text, 'Mandar um teste para o número da Facilita JF e conferir o recebimento de mensagens no aplicativo da Meta.'::text; end if;

  select count(*) into n from (select 1 from faturas f where f.vencimento is not null group by f.lead_id, f.vencimento, f.valor having count(*) > 1) x;
  if n > 0 then return query select 'faturas_repetidas'::text, 'problema'::text, 'baixo'::text, n || ' fatura(s) aparecem repetidas', 'Somar as faturas mostra uma receita maior que a real.'::text, 'Usar os pagamentos como base da receita. As faturas repetidas podem ser conferidas em Financeiro.'::text; end if;

  if not exists (select 1 from gastos) and not exists (select 1 from contas_pagar c where not c.cancelada) then
    return query select 'sem_gastos'::text, 'oportunidade'::text, 'baixo'::text, 'Nenhum gasto foi anotado no sistema'::text, 'Não dá para saber se a Facilita JF tem lucro.'::text, 'Anotar em Financeiro os gastos com Meta, anúncios e ferramentas.'::text; end if;
end $function$;

-- atualiza a lista: o que sumiu vira resolvido, e a tarefa aberta por ele se encerra com a data
create or replace function public.lia_vigiar() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare novos int; res int; r jsonb;
begin
  if public.lia_pausada() then return '{"pausada":true}'; end if;
  if not pg_try_advisory_xact_lock(hashtext('lia_vigiar')) then return '{"ocupada":true}'; end if;
  insert into lia_pedido_servico(envio_id, servico, subs) select e.id, coalesce(nullif(c.prestador,''), nullif(e.dados->>'Serviço',''), 'Não identificado'), coalesce(nullif(c.subs,'{}'), array[coalesce(e.dados->>'Serviço','')])
    from (select id, dados from envios x where x.tipo = 'pedido' and x.apagado_em is null and x.criado > now() - interval '90 days' and not exists (select 1 from lia_pedido_servico p where p.envio_id = x.id) order by x.criado desc limit 6) e left join lateral public.classificar_envio(e.dados) c on true on conflict do nothing;
  create temp table if not exists lia_vistos (chave text, tipo text, nivel text, titulo text, impacto text, sugestao text) on commit delete rows;
  truncate lia_vistos; insert into lia_vistos select * from public.lia_achados_calc();
  select count(*) into novos from lia_vistos v left join lia_achados a on a.chave = v.chave where a.chave is null or a.situacao = 'resolvido';
  insert into lia_achados as a (chave, tipo, nivel, titulo, impacto, sugestao) select distinct on (v.chave) v.* from lia_vistos v
    on conflict (chave) do update set tipo = excluded.tipo, nivel = excluded.nivel, titulo = excluded.titulo, impacto = excluded.impacto, sugestao = excluded.sugestao, visto_ultimo = now(),
      visto_primeiro = case when a.situacao = 'resolvido' then now() else a.visto_primeiro end, vezes = a.vezes + (a.situacao = 'resolvido')::int, resolvido_em = null, situacao = case when a.situacao = 'resolvido' then 'aberto' else a.situacao end;
  update lia_achados a set situacao = 'resolvido', resolvido_em = now() where a.situacao <> 'resolvido' and not exists (select 1 from lia_vistos v where v.chave = a.chave);
  get diagnostics res = row_count;
  update lia_tarefas t set situacao = 'feita', encerrada_em = now(), resultado = 'O problema não aparece mais.' where t.situacao = 'aberta' and t.origem = 'rotina' and t.chave like 'achado:%'
    and exists (select 1 from lia_achados a where 'achado:' || a.chave = t.chave and a.situacao = 'resolvido');
  insert into lia_tarefas(titulo, detalhe, prioridade, vence, origem, chave) select left(a.titulo, 200), a.sugestao, 1, (now() at time zone 'America/Sao_Paulo')::date, 'rotina', 'achado:' || a.chave
    from lia_achados a where a.situacao = 'aberto' and a.nivel = 'alto' and a.tipo = 'problema' and not exists (select 1 from lia_tarefas t where t.chave = 'achado:' || a.chave and t.criado >= a.visto_primeiro) on conflict do nothing;
  update lia_aprovacoes set situacao = 'vencida', decidido_em = now() where situacao = 'pendente' and pedido_em < now() - interval '7 days';
  r := jsonb_build_object('novos', novos, 'resolvidos', res, 'abertos', (select count(*) from lia_achados where situacao = 'aberto'));
  if novos + res > 0 then perform public.lia_registra('rotina', 'Verificação da operação', novos || ' achado(s) novo(s) e ' || res || ' resolvido(s).'); end if;
  return r;
end $function$;

create or replace function public.lia_rotina(p_tipo text) returns text language plpgsql security definer set search_path to 'public' as $function$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; d jsonb; msg text;
begin
  if p_tipo not in ('diaria','semanal') then raise exception 'rotina desconhecida'; end if;
  if public.lia_pausada() then return 'pausada'; end if;
  perform pg_advisory_xact_lock(hashtext('lia_rotina'), hashtext(p_tipo));
  if exists (select 1 from lia_relatorios where tipo = p_tipo and dia = hoje) then return 'já feita hoje'; end if;
  begin
    perform public.lia_vigiar();
    d := jsonb_build_object('numeros', public.lia_numeros(now() - make_interval(days => case p_tipo when 'diaria' then 1 else 7 end), now()),
      'antes', public.lia_numeros(now() - make_interval(days => case p_tipo when 'diaria' then 2 else 14 end), now() - make_interval(days => case p_tipo when 'diaria' then 1 else 7 end)),
      'achados', (select coalesce(jsonb_agg(jsonb_build_object('titulo', a.titulo, 'nivel', a.nivel, 'tipo', a.tipo, 'sugestao', a.sugestao) order by array_position(array['alto','medio','baixo'], a.nivel), a.visto_primeiro), '[]') from lia_achados a where a.situacao = 'aberto'),
      'sugestoes', (select coalesce(jsonb_object_agg(r.titulo, x.n), '{}') from (select s.tipo, count(*) n from public.lia_sugestoes() s group by s.tipo) x join lia_regras r on r.tipo = x.tipo),
      'tarefas', (select jsonb_build_object('abertas', count(*), 'atrasadas', count(*) filter (where vence < hoje)) from lia_tarefas where situacao = 'aberta'));
    if p_tipo = 'semanal' then d := d || jsonb_build_object('metas', public.lia_metas_agora(), 'demanda', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.lia_demanda() limit 8) x),
      'resolvidos', (select count(*) from lia_achados where resolvido_em > now() - interval '7 days')); end if;
    insert into lia_relatorios(tipo, dia, dados) values (p_tipo, hoje, d);
    perform public.lia_registra('rotina', case p_tipo when 'diaria' then 'Resumo do dia' else 'Resumo da semana' end, 'Resumo pronto.');
    return 'ok';
  exception when others then
    get stacked diagnostics msg = message_text;
    perform public.lia_registra('rotina', 'Resumo com erro', msg, false);
    return 'erro: ' || msg;
  end;
end $function$;

-- ---------- ações da administração ----------
create or replace function public.lia_tarefa_criar(p_titulo text, p_detalhe text default '', p_prioridade int default 2, p_vence date default null, p_origem text default 'pessoa') returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare r bigint;
begin
  perform public.lia_so_admin();
  if p_origem not in ('pessoa','lia') then raise exception 'origem inválida'; end if;
  if p_origem = 'lia' and public.lia_pausada() then raise exception 'a LIA está pausada'; end if;
  perform pg_advisory_xact_lock(hashtext('lia_tarefa'));
  select id into r from lia_tarefas where situacao = 'aberta' and lower(trim(titulo)) = lower(trim(p_titulo)); -- não repete tarefa aberta
  if r is not null then return r; end if;
  insert into lia_tarefas(titulo, detalhe, prioridade, vence, origem, criada_por) values (trim(p_titulo), coalesce(p_detalhe,''), coalesce(p_prioridade, 2), p_vence, p_origem, auth.uid()) returning id into r;
  perform public.lia_registra(p_origem, 'Tarefa criada', p_titulo); return r;
end $function$;

create or replace function public.lia_tarefa_situacao(p_id bigint, p_situacao text, p_resultado text default null) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  update lia_tarefas set situacao = p_situacao, resultado = coalesce(left(p_resultado, 500), resultado), encerrada_em = case when p_situacao = 'aberta' then null else now() end, encerrada_por = case when p_situacao = 'aberta' then null else auth.uid() end
    where id = p_id returning titulo into t;
  if t is null then raise exception 'tarefa não encontrada'; end if;
  perform public.lia_registra('pessoa', 'Tarefa ' || case p_situacao when 'feita' then 'feita' when 'cancelada' then 'cancelada' else 'reaberta' end, t);
end $function$;

create or replace function public.lia_memoria_salvar(p_tema text, p_texto text, p_origem text default 'pessoa') returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare r bigint;
begin
  perform public.lia_so_admin();
  if p_origem = 'lia' and public.lia_pausada() then raise exception 'a LIA está pausada'; end if;
  if public.lia_mascara(p_texto) <> p_texto then raise exception 'não guarde telefone, documento ou e-mail na memória'; end if;
  select id into r from lia_memoria where ativa and lower(trim(texto)) = lower(trim(p_texto)); if r is not null then return r; end if;
  if (select count(*) from lia_memoria where ativa) >= 100 then raise exception 'a memória está cheia (100): arquive o que não vale mais'; end if;
  insert into lia_memoria(tema, texto, origem, por) values (p_tema, trim(p_texto), p_origem, auth.uid()) returning id into r;
  perform public.lia_registra(p_origem, 'Memória guardada', p_texto); return r;
end $function$;

create or replace function public.lia_memoria_arquivar(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  update lia_memoria set ativa = false, arquivada_em = now() where id = p_id and ativa returning texto into t;
  if t is null then raise exception 'memória não encontrada'; end if; perform public.lia_registra('pessoa', 'Memória arquivada', t);
end $function$;

create or replace function public.lia_meta_salvar(p_chave text, p_alvo numeric, p_prazo date default null) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  update lia_metas set alvo = p_alvo, prazo = p_prazo, atualizado = now(), por = auth.uid() where chave = p_chave returning titulo into t;
  if t is null then raise exception 'meta não encontrada'; end if;
  -- a Visão geral usa os mesmos valores; os dois lugares andam juntos
  if p_chave = 'prestadores_ativos' and p_alvo is not null then
    insert into config(chave, valor) values ('meta_prestadores', trunc(p_alvo)::text) on conflict (chave) do update set valor = excluded.valor;
    if p_prazo is not null then insert into config(chave, valor) values ('meta_data_fim', p_prazo::text) on conflict (chave) do update set valor = excluded.valor; end if;
  end if;
  perform public.lia_registra('pessoa', 'Meta alterada', t || ': ' || coalesce(p_alvo::text, 'sem alvo'));
end $function$;

create or replace function public.lia_achado_situacao(p_chave text, p_situacao text) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  if p_situacao not in ('aberto','ignorado') then raise exception 'só a verificação marca como resolvido'; end if;
  update lia_achados set situacao = p_situacao, por = auth.uid() where chave = p_chave and situacao <> 'resolvido' returning titulo into t;
  if t is null then raise exception 'achado não encontrado'; end if;
  if p_situacao = 'ignorado' then update lia_tarefas set situacao = 'cancelada', encerrada_em = now(), encerrada_por = auth.uid(), resultado = 'Achado ignorado.' where situacao = 'aberta' and chave = 'achado:' || p_chave; end if;
  perform public.lia_registra('pessoa', case p_situacao when 'ignorado' then 'Achado ignorado' else 'Achado reaberto' end, t);
end $function$;

create or replace function public.lia_ajustes(p_pausada boolean, p_limite numeric, p_modelo text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  if p_limite is null or p_limite < 0 or p_limite > 20 then raise exception 'o limite vai de 0 a 20 dólares por dia'; end if;
  if p_modelo is null or p_modelo not in ('claude-opus-5-6','claude-sonnet-5-6','claude-haiku-5-5') then raise exception 'modelo não permitido'; end if;
  insert into config(chave, valor) values ('lia_pausada', case when p_pausada then 'sim' else 'nao' end), ('lia_limite_usd_dia', p_limite::text), ('lia_modelo', p_modelo) on conflict (chave) do update set valor = excluded.valor;
  perform public.lia_registra('pessoa', 'Ajustes da LIA', case when p_pausada then 'Pausada' else 'Ligada' end || ', limite de US$ ' || p_limite || ' por dia.');
end $function$;

-- ---------- aprovações: lista fechada do que a LIA pode propor ----------
create or replace function public.lia_aprovacao_pedir(p_acao text, p_valor jsonb, p_motivo text, p_origem text default 'pessoa') returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare r bigint; v jsonb; tx text := p_valor #>> '{}';
begin
  perform public.lia_so_admin();
  if public.lia_pausada() then raise exception 'a LIA está pausada'; end if;
  if p_acao in ('robo_limite_dia','divulgacao_limite_dia') then
    if tx is null or tx !~ '^\d{1,2}$' or tx::int > 50 then raise exception 'o limite vai de 0 a 50 por dia'; end if; v := to_jsonb(tx::int::text);
  elsif p_acao in ('robo_ligado','divulgacao_contatos_ligada') then
    if tx is null or tx not in ('sim','nao') then raise exception 'use sim ou nao'; end if; v := to_jsonb(tx);
  elsif p_acao = 'campanha_rascunho' then
    if jsonb_typeof(p_valor) <> 'object' or length(trim(coalesce(p_valor->>'nome',''))) not between 3 and 120 or coalesce(p_valor->>'publico','') not in ('cliente','prestador','ambos') or length(trim(coalesce(p_valor->>'mensagem',''))) not between 10 and 1000 then
      raise exception 'a campanha precisa de nome, público (cliente, prestador ou ambos) e mensagem'; end if;
    if public.lia_promete(p_valor->>'mensagem') then raise exception 'a mensagem não pode prometer clientes ou pedidos'; end if;
    v := jsonb_build_object('nome', trim(p_valor->>'nome'), 'publico', p_valor->>'publico', 'categoria', p_valor->>'categoria', 'mensagem', trim(p_valor->>'mensagem'));
  else raise exception 'ação não permitida'; end if;
  if p_acao <> 'campanha_rascunho' and v #>> '{}' = (select valor from config where chave = p_acao) then raise exception 'já está assim'; end if;
  if exists (select 1 from lia_aprovacoes where acao = p_acao and situacao = 'pendente' and (p_acao <> 'campanha_rascunho' or valor->>'nome' = v->>'nome')) then raise exception 'já existe um pedido igual esperando aprovação'; end if;
  insert into lia_aprovacoes(acao, valor, motivo, origem, pedido_por) values (p_acao, v, p_motivo, p_origem, auth.uid()) returning id into r;
  perform public.lia_registra(p_origem, 'Aprovação pedida', p_acao || ': ' || left(p_motivo, 200)); return r;
end $function$;

create or replace function public.lia_aprovacao_decidir(p_id bigint, p_aprova boolean) returns void language plpgsql security definer set search_path to 'public' as $function$
declare a lia_aprovacoes; antes jsonb; res jsonb := '{}'; c uuid;
begin
  perform public.lia_so_admin();
  select * into a from lia_aprovacoes where id = p_id for update; -- dois toques executam uma vez só
  if a.id is null or a.situacao <> 'pendente' then raise exception 'esse pedido já foi decidido'; end if;
  if p_aprova is not true then
    update lia_aprovacoes set situacao = 'recusada', decidido_em = now(), decidido_por = auth.uid() where id = p_id;
    perform public.lia_registra('pessoa', 'Aprovação recusada', a.acao); return;
  end if;
  if a.pedido_em < now() - interval '7 days' then raise exception 'esse pedido venceu: peça de novo'; end if;
  if a.acao = 'campanha_rascunho' then -- cria só o rascunho: nada é enviado e ninguém entra na lista
    insert into crm_campanhas(nome, tipo_publico, categoria, mensagem_modelo, status) values (a.valor->>'nome', a.valor->>'publico', nullif(a.valor->>'categoria',''), a.valor->>'mensagem', 'rascunho') returning id into c;
    res := jsonb_build_object('campanha', c);
  else
    select to_jsonb(valor) into antes from config where chave = a.acao for update;
    insert into config(chave, valor) values (a.acao, a.valor #>> '{}') on conflict (chave) do update set valor = excluded.valor;
  end if;
  update lia_aprovacoes set situacao = 'executada', valor_antes = antes, decidido_em = now(), decidido_por = auth.uid(), executado_em = now(), resultado = res where id = p_id;
  perform public.lia_registra('pessoa', 'Aprovada e executada', a.acao || ': ' || coalesce(antes #>> '{}', 'novo') || ' para ' || case when a.acao = 'campanha_rascunho' then a.valor->>'nome' else a.valor #>> '{}' end);
end $function$;

create or replace function public.lia_aprovacao_desfazer(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
declare a lia_aprovacoes;
begin
  perform public.lia_so_admin();
  select * into a from lia_aprovacoes where id = p_id for update;
  if a.id is null or a.situacao <> 'executada' then raise exception 'não há o que desfazer'; end if;
  if a.acao = 'campanha_rascunho' then
    update crm_campanhas set status = 'pausada', atualizada_em = now() where id = (a.resultado->>'campanha')::uuid and status = 'rascunho';
    if not found then raise exception 'a campanha já mudou depois: desfaça na Central de Marketing'; end if;
  else
    if a.valor_antes is null then raise exception 'não havia valor anterior'; end if;
    update config set valor = a.valor_antes #>> '{}' where chave = a.acao and valor = a.valor #>> '{}';
    if not found then raise exception 'essa configuração já mudou depois: ajuste direto nas Configurações'; end if;
  end if;
  update lia_aprovacoes set situacao = 'desfeita', desfeito_em = now(), desfeito_por = auth.uid() where id = p_id;
  perform public.lia_registra('pessoa', 'Ação desfeita', a.acao);
end $function$;

-- ---------- consultas da conversa ----------
create or replace function public.lia_analise(p_dias int default 30) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin perform public.lia_so_admin(); return public.lia_analise_calc(p_dias); end $function$;

create or replace function public.lia_buscar(p_texto text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare t text := '%' || regexp_replace(trim(coalesce(p_texto,'')), '([\\%_])', '\\\1', 'g') || '%'; dig text := regexp_replace(coalesce(p_texto,''), '\D', '', 'g');
begin
  perform public.lia_so_admin(); if length(trim(coalesce(p_texto,''))) < 3 then raise exception 'digite pelo menos 3 letras'; end if;
  return jsonb_build_object(
    'cadastros', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, initcap(nome) nome, status, sub servico, bairro from leads where apagado_em is null and (nome ilike t or sub ilike t or (length(dig) >= 8 and tel like '%' || right(dig, 8))) order by (status = 'novo'), atualizado desc nulls last limit 12) x),
    'pedidos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, dados->>'Serviço' servico, dados->>'Bairro' bairro, coalesce(etapa,'novo') etapa, criado from envios where tipo = 'pedido' and apagado_em is null and (dados->>'Nome' ilike t or dados->>'Serviço' ilike t or dados->>'Descrição' ilike t) order by criado desc limit 12) x));
end $function$;

create or replace function public.lia_ficha(p_tipo text, p_id text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare r jsonb;
begin
  perform public.lia_so_admin();
  if p_tipo = 'cadastro' then
    select jsonb_build_object('id', l.id, 'nome', initcap(l.nome), 'servico', l.sub, 'categoria', l.categoria, 'bairro', l.bairro, 'status', l.status, 'vinculo', l.vinculo, 'situacao_cadastral', l.situacao_cadastral, 'situacao_operacional', l.situacao_operacional,
      'interesse_0_a_100', l.temperatura, 'espera_uma_pessoa', l.assumir, 'atualizado', l.atualizado, 'tem_foto', coalesce(pf.foto_url,'') <> '', 'servicos', pf.servicos, 'bairros_atendidos', pf.bairros,
      'pagamentos', (select coalesce(jsonb_agg(jsonb_build_object('valor', p.valor, 'quando', p.pago_em) order by p.pago_em desc), '[]') from pagamentos p where p.lead_id = l.id and not coalesce(p.teste,false)),
      'oportunidades_30_dias', (select count(*) from pedido_ofertas o where o.lead_id = l.id and o.criado > now() - interval '30 days'),
      'historico', (select coalesce(jsonb_agg(jsonb_build_object('status', h.status, 'quando', h.quando) order by h.quando desc), '[]') from (select status, quando from historico where lead_id = l.id order by quando desc limit 8) h),
      'ultimas_mensagens', (select coalesce(jsonb_agg(jsonb_build_object('de', case m.direcao when 'recebida' then 'contato' else 'facilita' end, 'texto', left(public.lia_mascara(m.texto), 300), 'quando', m.criado, 'situacao', m.situacao) order by m.criado), '[]') from (select direcao, texto, criado, situacao from mensagens where lead_id = l.id order by criado desc limit 8) m))
      into r from leads l left join prestador_perfil pf on pf.lead_id = l.id where l.id = p_id and l.apagado_em is null;
  elsif p_tipo = 'pedido' and p_id ~ '^\d{1,15}$' then
    select jsonb_build_object('id', e.id, 'servico', e.dados->>'Serviço', 'bairro', e.dados->>'Bairro', 'descricao', left(public.lia_mascara(e.dados->>'Descrição'), 600), 'etapa', coalesce(e.etapa,'novo'), 'criado', e.criado, 'nota', e.avaliacao, 'comentario', left(public.lia_mascara(e.avaliacao_texto), 300),
      'profissionais_avisados', (select count(*) from pedido_ofertas o where o.envio_id = e.id)) into r from envios e where e.id = p_id::bigint and e.tipo = 'pedido' and e.apagado_em is null;
  end if;
  return coalesce(r, '{"erro":"não encontrado"}');
end $function$;

-- ---------- conversa: uma pergunta por vez, com limite de gasto por dia ----------
create or replace function public.lia_gasto_hoje() returns numeric language sql stable security definer set search_path to 'public' as $function$
  select coalesce(sum(custo_usd), 0) from lia_conversa where criado >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' $function$;

create or replace function public.lia_chat_inicio(p_pergunta text) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r bigint; lim numeric := coalesce((select valor::numeric from config where chave = 'lia_limite_usd_dia'), 0); gasto numeric; conv jsonb;
begin
  perform public.lia_so_admin();
  if public.lia_pausada() then raise exception 'a LIA está pausada'; end if;
  if length(trim(coalesce(p_pergunta,''))) not between 1 and 2000 then raise exception 'escreva uma pergunta de até 2.000 letras'; end if;
  perform pg_advisory_xact_lock(hashtext('lia_chat'));
  update lia_conversa set situacao = 'erro', erro = 'tempo esgotado', fim = now() where situacao = 'pensando' and criado < now() - interval '3 minutes';
  if exists (select 1 from lia_conversa where situacao = 'pensando') then raise exception 'a LIA ainda está respondendo à pergunta anterior'; end if;
  gasto := public.lia_gasto_hoje();
  if gasto >= lim then raise exception 'o limite de gasto de hoje foi atingido'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('pergunta', x.pergunta, 'resposta', x.resposta) order by x.id), '[]') into conv from (select id, pergunta, resposta from lia_conversa where por = auth.uid() and situacao = 'pronta' and criado > now() - interval '12 hours' order by id desc limit 6) x;
  insert into lia_conversa(por, pergunta) values (auth.uid(), trim(p_pergunta)) returning id into r;
  return jsonb_build_object('id', r, 'limite', lim, 'gasto', gasto, 'modelo', (select valor from config where chave = 'lia_modelo'), 'conversa', conv,
    'memoria', (select coalesce(jsonb_agg(jsonb_build_object('tema', m.tema, 'texto', m.texto) order by m.id), '[]') from lia_memoria m where m.ativa));
end $function$;

create or replace function public.lia_chat_grava(p_id bigint, p_situacao text, p_custo numeric, p_modelo text default null, p_resposta text default null, p_consultas jsonb default '[]', p_usos jsonb default '{}', p_erro text default null) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  update lia_conversa set situacao = p_situacao, custo_usd = greatest(custo_usd, p_custo), modelo = coalesce(p_modelo, modelo), resposta = left(p_resposta, 20000), consultas = coalesce(p_consultas,'[]'), usos = coalesce(p_usos,'{}'), erro = left(p_erro, 300), fim = case when p_situacao <> 'pensando' then now() end
    where id = p_id and por = auth.uid() and situacao = 'pensando';
  if not found then raise exception 'pergunta não encontrada'; end if;
end $function$;

-- ---------- tudo que a tela precisa ----------
create or replace function public.lia_painel() returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  return jsonb_build_object(
    'tarefas', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, titulo, detalhe, prioridade, vence, situacao, origem, resultado, criado, encerrada_em from lia_tarefas where situacao = 'aberta' or encerrada_em > now() - interval '14 days' order by (situacao <> 'aberta'), case when situacao = 'aberta' then prioridade end, vence nulls last, id desc limit 150) x),
    'memoria', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, tema, texto, origem, criado from lia_memoria where ativa order by id desc) x),
    'metas', public.lia_metas_agora(),
    'achados', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select chave, tipo, nivel, titulo, impacto, sugestao, situacao, visto_primeiro, visto_ultimo, resolvido_em, vezes from lia_achados where situacao <> 'resolvido' or resolvido_em > now() - interval '14 days' order by array_position(array['aberto','ignorado','resolvido'], situacao), array_position(array['alto','medio','baixo'], nivel), visto_primeiro limit 100) x),
    'aprovacoes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select a.id, a.acao, a.valor, case when a.acao <> 'campanha_rascunho' then coalesce(a.valor_antes, (select to_jsonb(c.valor) from config c where c.chave = a.acao)) end antes, a.motivo, a.origem, a.situacao, a.pedido_em, a.decidido_em, a.desfeito_em, coalesce(nullif(p.nome,''), split_part(p.email,'@',1)) quem from lia_aprovacoes a left join perfis p on p.id = a.decidido_por order by (a.situacao <> 'pendente'), a.id desc limit 40) x),
    'relatorios', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select tipo, dia, dados, criado from lia_relatorios order by dia desc, tipo limit 14) x),
    'atividades', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select a.quando, a.quem, a.acao, a.detalhe, a.ok, coalesce(nullif(p.nome,''), split_part(p.email,'@',1)) nome from lia_atividades a left join perfis p on p.id = a.por order by a.id desc limit 60) x),
    'conversa', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]') from (select id, criado, pergunta, resposta, situacao, erro, consultas from lia_conversa where por = auth.uid() order by id desc limit 20) x),
    'ajustes', jsonb_build_object('pausada', public.lia_pausada(), 'limite', (select valor::numeric from config where chave = 'lia_limite_usd_dia'), 'modelo', (select valor from config where chave = 'lia_modelo'), 'gasto_hoje', public.lia_gasto_hoje(),
      'gasto_mes', (select coalesce(sum(custo_usd), 0) from lia_conversa where criado >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'), 'chave', public.segredo_definido('lia_api_key')),
    'integracoes', jsonb_build_array(
      jsonb_build_object('nome', 'WhatsApp', 'ligada', exists (select 1 from config where chave = 'meta_phone_number_id' and valor <> ''), 'ultimo', (select max(criado) from mensagens where direcao = 'recebida'), 'o_que', 'última mensagem recebida'),
      jsonb_build_object('nome', 'Mercado Pago', 'ligada', exists (select 1 from config where chave = 'mp_access_token' and length(valor) >= 20), 'ultimo', (select max(pago_em) from pagamentos where not coalesce(teste,false)), 'o_que', 'último pagamento'),
      jsonb_build_object('nome', 'E-mail (Resend)', 'ligada', exists (select 1 from config where chave = 'resend_api_key' and length(valor) >= 20), 'ultimo', (select max(criado) from emails where situacao = 'enviado'), 'o_que', 'último e-mail enviado'),
      jsonb_build_object('nome', 'Instagram', 'ligada', exists (select 1 from config where chave = 'ig_token' and length(valor) >= 20), 'ultimo', null, 'o_que', ''),
      jsonb_build_object('nome', 'Inteligência artificial (Claude)', 'ligada', public.segredo_definido('lia_api_key'), 'ultimo', (select max(fim) from lia_conversa where situacao = 'pronta'), 'o_que', 'última resposta')));
end $function$;

create or replace function public.lia_verificar_agora() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin perform public.lia_so_admin(); return public.lia_vigiar(); end $function$;

-- ---------- a chave da IA entra pelo mesmo caminho das outras e nunca volta para a tela ----------
do $$ declare d text := pg_get_functiondef('public.salvar_segredo(text,text)'::regprocedure);
begin
  if position('lia_api_key' in d) = 0 then
    if position('''ig_token'')' in d) = 0 then raise exception 'salvar_segredo mudou desde a auditoria: revisar antes de aplicar'; end if;
    execute replace(d, '''ig_token'')', '''ig_token'',''lia_api_key'')');
  end if;
end $$;

-- ---------- permissões ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure::text fn, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'lia\_%' and p.proname not in ('lia_sugestoes','lia_central','lia_decidir','lia_regra') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.fn); execute format('grant execute on function %s to service_role', f.fn);
    if f.proname in ('lia_painel','lia_analise','lia_buscar','lia_ficha','lia_chat_inicio','lia_chat_grava','lia_verificar_agora','lia_tarefa_criar','lia_tarefa_situacao','lia_memoria_salvar','lia_memoria_arquivar','lia_meta_salvar','lia_achado_situacao','lia_ajustes','lia_aprovacao_pedir','lia_aprovacao_decidir','lia_aprovacao_desfazer') then
      execute format('grant execute on function %s to authenticated', f.fn); end if;
  end loop;
end $$;

select cron.schedule('lia-vigiar', '37 * * * *', 'select public.lia_vigiar()');
select cron.schedule('lia-diaria', '30 10 * * *', $$select public.lia_rotina('diaria')$$);   -- 7h30 em Brasília
select cron.schedule('lia-semanal', '40 10 * * 1', $$select public.lia_rotina('semanal')$$); -- segunda, 7h40
