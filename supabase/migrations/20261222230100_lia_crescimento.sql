-- 13 · Crescimento: radar de demanda por bairro e recuperação de quem não terminou o pedido. Depende da 12.
-- Nada aqui envia por conta própria: o tipo novo entra com o envio automático desligado.
create or replace function public.lia_bairro(t text) returns text language sql immutable set search_path to 'public' as $function$
  select trim(regexp_replace(translate(lower(coalesce(t,'')), 'áàâãéêíóôõúüç’''`', 'aaaaeeiooouuc'), '\s+', ' ', 'g')) $function$;

-- pedidos de 90 dias por bairro e serviço: quem espera, quem atende e quantos contatos novos existem ali
create or replace function public.lia_radar() returns table(bairro text, servico text, pedidos bigint, parados bigint, ativos bigint, ativos_no_bairro bigint, na_base bigint, na_base_bairro bigint, acao text) language sql stable security definer set search_path to 'public' as $function$
  with ped as (
    select public.lia_bairro(e.dados->>'Bairro') b, initcap(trim(e.dados->>'Bairro')) nome, coalesce(c.servico, nullif(e.dados->>'Serviço',''), 'Não identificado') servico, coalesce(c.subs, array[coalesce(e.dados->>'Serviço','')]) subs,
      coalesce(e.etapa,'novo') in ('novo','sem_prestador') and e.prestador_id is null parado
    from envios e left join lia_pedido_servico c on c.envio_id = e.id where e.tipo = 'pedido' and e.apagado_em is null and e.criado > now() - interval '90 days'
  ), g as (select b, servico, min(nome) nome, count(*) pedidos, count(*) filter (where parado) parados, (select array_agg(distinct s) from ped p2, unnest(p2.subs) s where p2.servico = ped.servico and s <> '') subs from ped group by b, servico),
  atv as materialized (select public.servicos_do_prestador(l.id) sv, public.lia_bairro(l.bairro) b, public.lia_bairro(pf.bairros) cobre from leads l left join prestador_perfil pf on pf.lead_id = l.id where l.apagado_em is null and public.prestador_elegivel(l.situacao_cadastral, l.situacao_operacional, l.vinculo, l.cortesia_ate)),
  base as materialized (select sub, public.lia_bairro(bairro) b, count(*) n from leads where status = 'novo' and apagado_em is null group by 1, 2),
  r as (
    select g.*, (select count(*) from atv where atv.sv && g.subs) ativos, (select count(*) from atv where atv.sv && g.subs and g.b <> '' and (atv.b = g.b or atv.cobre ~ '(^todos|inteira)' or position(g.b in atv.cobre) > 0)) perto,
      (select coalesce(sum(n),0)::bigint from base where base.sub = any(g.subs)) nb, (select coalesce(sum(n),0)::bigint from base where base.sub = any(g.subs) and base.b = g.b and g.b <> '') nbb from g
  )
  select coalesce(nullif(nome,''),'Não informado'), servico, pedidos, parados, ativos, perto, nb, nbb,
    case when servico = 'Não identificado' then 'Abrir o pedido e identificar o serviço.'
      when ativos = 0 and nbb > 0 then 'Captar prestadores: há ' || nbb || ' contato(s) novo(s) nesse bairro.' when ativos = 0 and nb > 0 then 'Captar prestadores: há ' || nb || ' contato(s) novo(s) na cidade.' when ativos = 0 then 'Procurar prestadores fora da base.'
      when parados > 0 then 'Encaminhar: já há ' || ativos || ' prestador(es) ativo(s) nesse serviço.' when perto = 0 and pedidos >= 2 then 'Captar mais um prestador que atenda esse bairro.' else 'Procura atendida por enquanto.' end
  from r order by parados desc, (ativos = 0) desc, pedidos desc, nome, servico $function$;
create or replace function public.lia_radar_ver() returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin perform public.lia_so_admin(); return (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.lia_radar() limit 40) x); end $function$;

-- ---------- quem começou o pedido no WhatsApp e parou ----------
insert into public.lia_regras(tipo, titulo, limite_dia, ordem, auto) values ('pedido_incompleto','Cliente que não terminou o pedido',10,3,false) on conflict (tipo) do nothing;
alter table public.lia_acoes add column if not exists motivo text;

do $mig$
declare d text := pg_get_functiondef('public.lia_sugestoes()'::regprocedure); a text := E'\n  ), livres as (';
begin
  if position('pedido_incompleto' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_sugestoes mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, $t$
    union all
    select 'pedido_incompleto', 2, 'Retomar o pedido' || coalesce(' de ' || nullif(cc.dados->>'servico',''), ''), 'O cliente começou o pedido no WhatsApp e parou ' || case cc.etapa when 'autoriza' then 'na última pergunta.' else 'no meio.' end,
      'Oi! Aqui é da Facilita JF. O seu pedido' || coalesce(' de ' || lower(nullif(cc.dados->>'servico','')), '') || ' ficou pela metade. Você ainda precisa do serviço? Se sim, escreva *pedido* e eu continuo com você. Se não, me conta o que houve?', 'conversa', cc.tel, u.criado
      from conversa_cliente cc cross join lateral (select m.direcao, m.criado from mensagens m where m.telefone = cc.tel and m.direcao in ('enviada','recebida') order by m.criado desc limit 1) u
      where cc.etapa in ('tipo','descricao','confirma_servico','bairro','quando','nome','autoriza') and not cc.nao_contatar and u.criado between now() - interval '14 days' and now() - interval '2 hours'
        and exists (select 1 from mensagens m where m.telefone = cc.tel and m.direcao = 'recebida')
        and not exists (select 1 from envios e where e.tipo = 'pedido' and right(regexp_replace(e.dados->>'WhatsApp','\D','','g'),8) = right(cc.tel,8) and e.criado > u.criado - interval '3 days')
  ), livres as ($t$);
  end if;
  d := pg_get_functiondef('public.lia_auto_fila()'::regprocedure);
  a := 'coalesce(l.tel, e.dados->>''WhatsApp'', '''')';
  if position('s.alvo_tipo = ''conversa''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_auto_fila mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, 'coalesce(l.tel, e.dados->>''WhatsApp'', case when s.alvo_tipo = ''conversa'' then s.alvo_id end, '''')');
  end if;
  d := pg_get_functiondef('public.lia_auto_painel()'::regprocedure); a := '(''ficha'',''cadastro'',''aprovado'',''assinou'',''nosite'')) else';
  if position('pedido_incompleto' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_auto_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, '(''ficha'',''cadastro'',''aprovado'',''assinou'',''nosite'')) when ''pedido_incompleto'' then exists (select 1 from envios e where e.tipo = ''pedido'' and right(regexp_replace(e.dados->>''WhatsApp'',''\D'','''',''g''),8) = right(v.telefone,8) and e.criado > v.criado) else');
  end if;
end $mig$;

-- o cliente desistiu: guarda o motivo e a sugestão sai da lista
create or replace function public.lia_desistencia(p_chave text, p_motivo text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  if p_motivo not in ('resolveu_sozinho','achou_outro','preco','demora','so_curiosidade','sem_resposta','outro') then raise exception 'motivo inválido'; end if;
  if p_chave not like 'pedido\_incompleto:%' then raise exception 'esse motivo é só para pedido não terminado'; end if;
  perform public.lia_decidir(p_chave, 'dispensada');
  update lia_acoes set motivo = p_motivo where id = (select max(id) from lia_acoes where chave = p_chave and decisao = 'dispensada');
end $function$;
create or replace function public.lia_recuperacao() returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  return jsonb_build_object('parados', (select count(*) from public.lia_sugestoes() where tipo = 'pedido_incompleto'),
    'motivos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select motivo, count(*) vezes from lia_acoes where motivo is not null and quando > now() - interval '90 days' group by 1 order by 2 desc) x));
end $function$;

do $$ declare f text; begin
  foreach f in array array['lia_bairro(text)','lia_radar()','lia_radar_ver()','lia_desistencia(text,text)','lia_recuperacao()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f not in ('lia_bairro(text)','lia_radar()') then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
