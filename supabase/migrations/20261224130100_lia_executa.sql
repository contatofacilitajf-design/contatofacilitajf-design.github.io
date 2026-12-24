-- 19. A LIA executa as tarefas de demanda, entrega e pedido parado. Não aumenta nenhum limite de envio. Pode rodar de novo.
-- Serviço pedido por clientes e sem prestador ativo ganha a vez na primeira abordagem do robô (config robo_prioridade_sub).

-- serviços sem prestador ativo que o robô consegue abordar hoje, com o que já foi feito em cada um
create or replace function public.lia_prioridade_lista() returns table(servico text, pedidos bigint, esperando bigint, sub text, contatos bigint, hoje bigint, dias14 bigint, seguiram bigint)
language sql stable security definer set search_path to 'public' as $function$
  with cats as (select coalesce(nullif(array_remove(array_agg(trim(x)), ''), '{}'), array['Casa, obras e reparos','Limpeza e serviços domésticos','Beleza e estética','Fretes, mudanças e entregas','Consertos','Costura e lavanderia']) c
    from config, regexp_split_to_table(valor, ';') x where chave = 'robo_categorias'),
  serv as (select p.servico, count(*) filter (where coalesce(e.etapa,'novo') in ('novo','sem_prestador')) esperando, string_to_array((array_agg(array_to_string(p.subs, '|') order by p.envio_id desc))[1], '|') subs
    from lia_pedido_servico p join envios e on e.id = p.envio_id where e.tipo = 'pedido' and e.apagado_em is null and e.criado > now() - interval '90 days' group by p.servico),
  livres as materialized (select l.sub, count(*) n from leads l, cats where l.status = 'novo' and l.tel is not null and l.tipo = 'MEI/individual' and l.categoria = any(cats.c) and l.apagado_em is null and l.sub <> '' group by l.sub),
  feitas as materialized (select l.id, l.sub, l.status, max(m.criado) quando from mensagens m join leads l on l.id = m.lead_id
    where m.direcao = 'enviada' and m.modelo like 'fj\_abordagem%' and m.criado > now() - interval '14 days' group by l.id, l.sub, l.status)
  select d.servico, d.pedidos, s.esperando, c.sub, c.n,
      (select count(*) from feitas f where f.sub ilike c.sub || '%' and f.quando >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
      (select count(*) from feitas f where f.sub ilike c.sub || '%'),
      (select count(*) from feitas f where f.sub ilike c.sub || '%' and f.status in ('respondeu','interessado','follow-up','cadastro','ficha','aprovado'))
    from lia_demanda() d join serv s on s.servico = d.servico
    -- a primeira subcategoria do serviço com gente suficiente: com poucos contatos o robô ficaria sem quem chamar
    cross join lateral (select u.sub, (select sum(v.n)::bigint from livres v where v.sub ilike u.sub || '%') n from unnest(s.subs) with ordinality u(sub, o)
      where u.sub <> '' and u.sub !~ '[%_\\]' and (select sum(v.n) from livres v where v.sub ilike u.sub || '%') >= 20 order by u.o limit 1) c
    where d.ativos = 0;
$function$;

-- passa a vez entre os serviços. Se a pessoa escolheu um serviço no painel, vale a escolha dela.
create or replace function public.lia_prioridade_servico(p_sempre boolean default false) returns text language plpgsql security definer set search_path to 'public' as $function$
declare c jsonb; agora text; minha text; nova text; serv text; h int := extract(hour from now() at time zone 'America/Sao_Paulo')::int;
begin
  if lia_pausada() then return 'pausada'; end if;
  select jsonb_object_agg(chave, valor) into c from config where chave in ('robo_prioridade_sub','lia_prioridade_sub','robo_ligado','robo_limite_dia','robo_hora_inicio','robo_hora_fim');
  agora := coalesce(c->>'robo_prioridade_sub', ''); minha := coalesce(c->>'lia_prioridade_sub', '');
  if coalesce(c->>'robo_ligado','') <> 'sim' then return 'robô parado'; end if;
  if agora <> minha then return 'escolha da pessoa'; end if;
  if not p_sempre then
    if h < coalesce(nullif(c->>'robo_hora_inicio','')::int, 8) or h >= coalesce(nullif(c->>'robo_hora_fim','')::int, 20) then return 'fora do horário'; end if;
    if (select count(*) from mensagens where direcao = 'enviada' and modelo like 'fj\_abordagem%' and criado >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') >= coalesce(nullif(c->>'robo_limite_dia','')::int, 20) then return 'limite do dia'; end if;
  end if;
  -- quem foi menos abordado hoje; depois quem tem cliente esperando; depois quem está mais atrás nos 14 dias
  select l.sub, l.servico into nova, serv from lia_prioridade_lista() l order by l.hoje::numeric / l.pedidos, l.esperando desc, l.dias14::numeric / l.pedidos, l.servico limit 1;
  nova := coalesce(nova, '');
  if nova = agora then return 'mantida: ' || nova; end if;
  insert into config(chave, valor) values ('robo_prioridade_sub', nova), ('lia_prioridade_sub', nova) on conflict (chave) do update set valor = excluded.valor;
  perform lia_registra('lia', 'Prioridade de abordagem', case when nova = '' then 'Todos os serviços pedidos já têm prestador ou não há contatos para abordar.' else serv || ' (' || nova || ')' end);
  return 'mudou: ' || nova;
end $function$;

create or replace function public.lia_demanda_andamento(p_servico text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare l record; lim text := (select valor from config where chave = 'robo_limite_dia'); c text := coalesce((select valor from config where chave = 'robo_prioridade_sub'), ''); m text := coalesce((select valor from config where chave = 'lia_prioridade_sub'), '');
begin
  if (select valor from config where chave = 'robo_ligado') is distinct from 'sim' then return jsonb_build_object('dono', 'espera', 'texto', 'O robô está pausado, então a abordagem está parada. Continuo quando ele voltar.'); end if;
  if c <> m then return jsonb_build_object('dono', 'espera', 'texto', 'O robô segue o serviço escolhido no painel (' || coalesce(nullif(c, ''), 'todos') || '). Por isso não mudei a ordem.'); end if;
  select * into l from lia_prioridade_lista() x where x.servico = p_servico;
  if not found then return jsonb_build_object('dono', 'espera', 'texto', 'O robô não tem contatos suficientes deste serviço para abordar. Fecho quando um prestador ficar ativo.'); end if;
  return jsonb_build_object('dono', 'lia', 'texto', 'Este serviço tem a vez na abordagem do robô, junto com os outros que faltam, sem passar de ' || coalesce(lim, '20') || ' por dia. Em 14 dias: ' || l.dias14 || case when l.dias14 = 1 then ' abordado' else ' abordados' end
    || ' em ' || l.sub || ' e ' || l.seguiram || case when l.seguiram = 1 then ' seguiu' else ' seguiram' end || ' a conversa. Ainda há ' || l.contatos || ' contatos. Fecho quando um prestador ficar ativo.');
end $function$;

-- o que aconteceu de verdade com os avisos de cada pedido parado
create or replace function public.lia_pedidos_andamento() returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with p as (select e.id, coalesce(s.servico, 'serviço não identificado') servico, coalesce(d.ativos, 1) ativos, s.servico is null sem,
      (select count(distinct m.telefone) from mensagens m where m.direcao = 'enviada' and m.situacao in ('delivered','read') and m.criado >= e.criado and m.texto ~ ('^\[pedido[^\]]*#' || e.id || '\M')) chegou,
      (select count(distinct m.telefone) from mensagens m where m.direcao = 'enviada' and m.situacao in ('failed','falhou') and m.criado >= e.criado and m.texto ~ ('^\[pedido[^\]]*#' || e.id || '\M')) falhou
    from envios e left join lia_pedido_servico s on s.envio_id = e.id left join lia_demanda() d on d.servico = s.servico
    where e.tipo = 'pedido' and e.apagado_em is null and coalesce(e.etapa,'novo') = 'novo' and e.criado < now() - interval '2 hours')
  select jsonb_build_object('decide', bool_or(sem or ativos > 0), 'texto', string_agg('Pedido ' || id || ' (' || servico || '): nenhum prestador ativo. Dos avisos aos profissionais, ' || chegou || ' chegaram e ' || falhou || ' não.', ' ' order by id)
    || case when exists (select 1 from lia_prioridade_lista() l where l.esperando > 0) and coalesce((select valor from config where chave = 'robo_prioridade_sub'), '') = coalesce((select valor from config where chave = 'lia_prioridade_sub'), '') then ' Dei a vez a este serviço na abordagem.' else '' end || ' Quando um prestador ativar, ele recebe o pedido.') from p;
$function$;

-- se a prioridade era da LIA e os contatos acabaram, ela tira a prioridade em vez de o robô parar
do $mig$
declare d text; a text;
begin
  d := pg_get_functiondef('public.segmento_robo_confere()'::regprocedure); a := '  if n = 0 then';
  if position('lia_prioridade_sub' in d) = 0 then
    if position(a in d) = 0 then raise exception 'segmento_robo_confere mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, E'  if n = 0 and seg = (select valor from config where chave=''lia_prioridade_sub'') then\n    update config set valor='''' where chave in (''robo_prioridade_sub'',''lia_prioridade_sub'');\n    return ''prioridade da LIA retirada'';\n  end if;\n' || a);
  end if;

  d := pg_get_functiondef('public.lia_cuidar()'::regprocedure);
  if position('lia_prioridade_servico' in d) = 0 then
    a := $t$  for t in select * from lia_tarefas where situacao = 'aberta' and origem = 'rotina'$t$;
    if position(a in d) = 0 then raise exception 'lia_cuidar mudou (1)'; end if;
    d := replace(d, a, E'  begin perform lia_prioridade_servico(true); exception when others then perform lia_registra(''lia'', ''Prioridade com erro'', left(sqlerrm, 200), false); end;\n' || a);
    a := $t$      when r = 'ate_sem_prestador' or r = 'achado:demanda' then q := 'espera';$t$;
    if position(a in d) = 0 then raise exception 'lia_cuidar mudou (2)'; end if;
    d := replace(d, a, $t$      when r = 'achado:demanda' then ev := lia_demanda_andamento(substr(t.chave, length('achado:demanda:') + 1)); q := ev->>'dono'; s := ev->>'texto';
      when r = 'achado:faturas_repetidas' or r = 'achado:sem_gastos' then a := 'financeiro'; s := 'Mexe com dinheiro: preciso que você confira.';
      when r = 'ate_sem_prestador' then q := 'espera';$t$);
    a := $t$        select string_agg(distinct coalesce(p.servico, 'serviço não identificado'), ', ')$t$;
    if position(a in d) = 0 then raise exception 'lia_cuidar mudou (3)'; end if;
    d := replace(d, a, E'        ev := lia_pedidos_andamento();\n' || a);
    a := $t$if k = 0 and s is not null then q := 'espera'; s := 'Falta prestador ativo de: ' || s || '. O cliente é avisado pela fila de envio, e eu fecho quando o pedido andar.';$t$;
    if position(a in d) = 0 then raise exception 'lia_cuidar mudou (4)'; end if;
    d := replace(d, a, $t$if k = 0 and s is not null then q := 'lia'; s := ev->>'texto';$t$);
    a := $t$else q := 'espera'; s := 'Os limites já estão baixos: ' || rob || ' abordagens e ' || div || ' divulgações por dia. A conta olha os últimos dias, então o número cai aos poucos.'; end if;$t$;
    if position(a in d) = 0 then raise exception 'lia_cuidar mudou (5)'; end if;
    d := replace(d, a, $t$else q := 'lia'; s := 'O limite está em ' || rob || ' abordagens e ' || div || ' divulgações por dia. ' || (select count(distinct m.telefone) from mensagens m join leads l on l.id = m.lead_id where m.direcao = 'enviada' and m.situacao = 'failed' and m.erro like '%131026%' and m.criado > now() - interval '24 hours' and l.status in ('lixeira','sem-whatsapp','numero-errado')) || ' números que a Meta recusou nas últimas 24 horas já saíram da lista. A conta olha os envios já feitos, então o número cai aos poucos.'; end if;$t$);
    execute d;
  end if;

  -- tarefa criada a partir de um achado já nasce com a LIA
  d := pg_get_functiondef('public.lia_tarefa_criar(text,text,integer,date,text)'::regprocedure); a := 'perform public.lia_registra(p_origem, ''Tarefa criada'', p_titulo); return r;';
  if position('lia_cuidar' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_tarefa_criar mudou: revisar antes de aplicar'; end if;
    d := replace(d, a, replace(a, 'return r;', E'\n  if exists (select 1 from lia_achados h where h.titulo = trim(p_titulo) and h.situacao = ''aberto'') then perform public.lia_cuidar(); end if;\n  return r;'));
    a := '  if r is not null then return r; end if;';
    if position(a in d) = 0 then raise exception 'lia_tarefa_criar mudou (2)'; end if;
    execute replace(d, a, E'  if r is null then select t.id into r from lia_tarefas t join lia_achados h on t.chave = ''achado:'' || h.chave where t.situacao = ''aberta'' and h.titulo = trim(p_titulo) limit 1; end if;\n' || a);
  end if;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['lia_prioridade_lista()','lia_prioridade_servico(boolean)','lia_demanda_andamento(text)','lia_pedidos_andamento()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
-- minutos ímpares: entre duas voltas do robô, que roda nos pares
select cron.schedule('lia-prioridade', '1-59/2 * * * *', 'select public.lia_prioridade_servico()');
