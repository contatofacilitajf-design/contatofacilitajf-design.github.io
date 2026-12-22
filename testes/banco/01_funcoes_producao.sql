-- Cópia fiel das funções que as migrações alteram, como estavam em produção em 22/12/2026 (md5 conferido no teste).
CREATE OR REPLACE FUNCTION public.backup_semanal()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t text; n bigint; p int; q int := 0;
  pasta text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');
begin
  foreach t in array array['leads','historico','mensagens','envios','pedido_ofertas','servicos_prestador','prestador_perfil','prestador_acesso',
    'perfis','pagamentos','eventos_cakto','faturas','gastos','emails','posts','faq','faq_pendentes','status_antigo','auditoria']
  loop
    execute format('select count(*) from public.%I', t) into n;
    for p in 0 .. greatest(0, ((n - 1) / 5000)::int) loop
      insert into public.backup_fila(pasta, tabela, parte) values (pasta, t, p); q := q + 1;
    end loop;
  end loop;
  insert into public.backup_fila(pasta, tabela, parte) values (pasta, '__limpar', 0);
  return q;
end $function$
;

CREATE OR REPLACE FUNCTION public.prestador_elegivel(cad text, op text, vinc text, cort date)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
  select coalesce(cad,'') = 'aprovado' and coalesce(op,'') = 'ativo'
     and (vinc in ('gratuito','fundador','pagante') or (vinc = 'cortesia' and cort >= (now() at time zone 'America/Sao_Paulo')::date))
$function$
;

CREATE OR REPLACE FUNCTION public.categorias_do_pedido(servico text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case lower(coalesce(servico,''))
    when 'casa e reparos'    then array['Casa, obras e reparos','Consertos']
    when 'limpeza'           then array['Limpeza e serviços domésticos']
    when 'beleza e estética' then array['Beleza e estética']
    when 'saúde e bem-estar' then array['Saúde, bem-estar e cuidados']
    when 'gráfica e design'  then array['Gráfica, design e publicidade','Fotografia e vídeo']
    when 'obras e reformas'  then array['Casa, obras e reparos']
    when 'fretes e veículos' then array['Fretes, mudanças e entregas','Automotivo']
    else null end
$function$
;

CREATE OR REPLACE FUNCTION public.classificar_envio(dados jsonb)
 RETURNS TABLE(regra integer, prestador text, subs text[], categorias text[], pontos integer)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select x.regra, x.prestador, x.subs, x.categorias, x.pontos from (
    (select c.regra, c.prestador, c.subs, c.categorias, c.pontos, 1 as ordem from public.classificar_pedido(coalesce(dados->>'Descrição','')) c)
    union all
    (select c.regra, c.prestador, c.subs, c.categorias, c.pontos, 2 from public.classificar_pedido(coalesce(dados->>'Serviço','')) c)
  ) x order by x.ordem limit 1
$function$
;

CREATE OR REPLACE FUNCTION public.escolher_prestadores(p_envio bigint, n integer DEFAULT 3)
 RETURNS TABLE(lead_id text, nome text, tel text, atende_bairro boolean, ofertas_30d bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with p as (
    select e.id, e.dados->>'Bairro' as bairro,
           public.categorias_do_pedido(e.dados->>'Serviço') as cats,
           (select c.subs from public.classificar_envio(e.dados) c) as subs,
           (select c.categorias from public.classificar_envio(e.dados) c) as cats_sit
    from public.envios e where e.id = p_envio
  )
  select l.id, l.nome, l.tel,
         coalesce(pf.bairros ilike '%'||p.bairro||'%' or l.bairro ilike p.bairro, false) as atende_bairro,
         (select count(*) from public.pedido_ofertas o where o.lead_id = l.id and o.criado > now() - interval '30 days') as ofertas_30d
  from p
  join public.leads l on public.prestador_elegivel(l.situacao_cadastral, l.situacao_operacional, l.vinculo, l.cortesia_ate) and l.apagado_em is null and (
        case when p.subs is not null then (l.sub = any(p.subs) or l.categoria = any(coalesce(p.cats_sit,'{}')))
             when p.cats is not null then l.categoria = any(p.cats)
             else false end)
  left join public.prestador_perfil pf on pf.lead_id = l.id
  where not exists (select 1 from public.pedido_ofertas o where o.envio_id = p.id and o.lead_id = l.id)
  order by atende_bairro desc, ofertas_30d asc, l.atualizado desc nulls last
  limit n
$function$
;

CREATE OR REPLACE FUNCTION public.distribuir_pedidos()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  espera int := coalesce((select nullif(valor,'')::int from config where chave = 'pedido_espera_min'), 30);
  e record; nomes text; feitos text[] := '{}'; d jsonb; tipo text; texto text;
begin
  for e in
    select v.* from envios v
    where v.tipo = 'pedido' and v.prestador_id is null and coalesce(v.obs,'') not like '%[triagem manual]%'
      and (
        (coalesce(v.etapa,'novo') = 'novo' and not exists (select 1 from pedido_ofertas o where o.envio_id = v.id))
        or (v.etapa = 'avisados' and coalesce(v.etapa_quando, v.criado) < now() - make_interval(mins => espera)
            and not exists (select 1 from pedido_ofertas o where o.envio_id = v.id and o.resposta = 'aceitou'))
        or (v.etapa = 'sem_prestador' and exists (select 1 from escolher_prestadores(v.id, 1)))
      )
    order by v.criado
    limit 20
  loop
    d := coalesce(e.dados, '{}');
    texto := coalesce(d->>'Serviço','') || ' ' || coalesce(d->>'Descrição','');
    select c.prestador into tipo from classificar_envio(d) c;
    if tipo is null and categorias_do_pedido(d->>'Serviço') is null then
      update envios set obs = trim(coalesce(obs,'') || ' [triagem manual]') where id = e.id;
      insert into emails(tipo, para, extra) values ('admin_alerta', 'contatofacilitajf@gmail.com', jsonb_build_object(
        'evento', 'Pedido precisa de triagem', 'nome', d->>'Nome', 'tel', d->>'WhatsApp',
        'servicos', concat_ws(' · ', d->>'Serviço', d->>'Bairro', d->>'Para quando'),
        'texto', left('Não reconheci o tipo de serviço. Descrição: ' || coalesce(d->>'Descrição',''), 400)));
      feitos := feitos || ('pedido ' || e.id || ' para triagem');
      continue;
    end if;
    nomes := null;
    with novos as (select * from escolher_prestadores(e.id, 3))
    , ins as (insert into pedido_ofertas(envio_id, lead_id) select e.id, n.lead_id from novos n returning lead_id)
    select string_agg(n.nome || ' (' || coalesce(n.tel,'sem telefone') || case when n.atende_bairro then ', atende o bairro' else '' end || ')', '; ') into nomes from novos n;

    if nomes is not null then
      update envios set etapa = 'avisados', etapa_quando = now() where id = e.id;
      insert into emails(tipo, para, extra) values ('admin_alerta', 'contatofacilitajf@gmail.com', jsonb_build_object(
        'evento', 'Pedido oferecido a prestadores', 'nome', d->>'Nome', 'tel', d->>'WhatsApp',
        'servicos', concat_ws(' · ', coalesce(tipo, d->>'Serviço'), d->>'Bairro', d->>'Para quando'),
        'texto', 'Tipo de prestador: ' || coalesce(tipo, d->>'Serviço') || '. Mande o pedido no WhatsApp para: ' || nomes || '. Se ninguém aceitar em ' || espera || ' minutos, o sistema oferece aos próximos.'));
      feitos := feitos || ('pedido ' || e.id || ' oferecido (' || coalesce(tipo,'categoria') || ')');
    elsif coalesce(e.etapa,'novo') <> 'sem_prestador' then
      update envios set etapa = 'sem_prestador', etapa_quando = now() where id = e.id;
      insert into emails(tipo, para, extra) values ('admin_alerta', 'contatofacilitajf@gmail.com', jsonb_build_object(
        'evento', 'Pedido sem prestador disponível', 'nome', d->>'Nome', 'tel', d->>'WhatsApp',
        'servicos', concat_ws(' · ', coalesce(tipo, d->>'Serviço'), d->>'Bairro', d->>'Para quando'),
        'texto', 'Tipo de prestador: ' || coalesce(tipo, d->>'Serviço') || '. Nenhum pagante disponível: fale com o cliente e prospecte essa categoria.'));
      feitos := feitos || ('pedido ' || e.id || ' sem prestador (' || coalesce(tipo,'categoria') || ')');
    end if;
  end loop;
  return coalesce(nullif(array_to_string(feitos, ', '), ''), 'nada a distribuir');
end $function$
;

CREATE OR REPLACE FUNCTION public.whatsapp_auto_pedidos()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare e record; p record; d jsonb; k text; lista text; n int; feitos text[] := '{}'; cli text; ctel text;
begin
  if coalesce((select valor from config where chave='pedido_auto_whatsapp'),'nao') <> 'sim' then return 'desligado'; end if;
  if extract(hour from now() at time zone 'America/Sao_Paulo') < 7 or extract(hour from now() at time zone 'America/Sao_Paulo') >= 21 then return 'fora do horario'; end if;
  k := (select valor from config where chave='chave_interna');
  for e in select v.* from envios v
           where v.tipo='pedido' and coalesce(v.obs,'') not like '%[whats auto]%'
             and coalesce(v.etapa,'novo') in ('novo','sem_prestador','avisados')
             and v.criado > now() - interval '3 days'
           order by v.criado limit 10
  loop
    d := coalesce(e.dados,'{}');
    cli := initcap(split_part(trim(coalesce(d->>'Nome','')),' ',1));
    ctel := d->>'WhatsApp';
    select count(*), string_agg(initcap(x.nome) || ' ' || x.tel_fmt, ' · ') into n, lista
      from (select pp.nome, '(' || substr(pp.tel,1,2) || ') ' || substr(pp.tel,3,length(pp.tel)-6) || '-' || right(pp.tel,4) tel_fmt
            from prestadores_do_servico(d->>'Serviço') pp) x;
    if n = 0 then continue; end if;
    for p in select * from prestadores_do_servico(d->>'Serviço') loop
      perform net.http_post(url := 'https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=teste',
        headers := jsonb_build_object('Content-Type','application/json','x-chave',k),
        body := jsonb_build_object('tel', p.tel, 'modelo','fj_pedido_prestador', 'params', jsonb_build_array(
          limpa_param(initcap(p.primeiro),40), limpa_param(d->>'Serviço',80), limpa_param(initcap(d->>'Bairro'),60),
          limpa_param(d->>'Descrição',300), limpa_param(initcap(d->>'Nome'),60), limpa_param(ctel,20))),
        timeout_milliseconds := 60000);
    end loop;
    perform net.http_post(url := 'https://xykztgmsdsztlljkruqx.supabase.co/functions/v1/robo-whatsapp?acao=teste',
      headers := jsonb_build_object('Content-Type','application/json','x-chave',k),
      body := jsonb_build_object('tel', regexp_replace(coalesce(ctel,''),'\D','','g'), 'modelo','fj_indicados_cliente', 'params', jsonb_build_array(
        limpa_param(cli,40), limpa_param(lower(d->>'Serviço'),80), limpa_param(lista,900))),
      timeout_milliseconds := 60000);
    update envios set etapa = 'avisado', etapa_quando = now(),
      obs = trim(coalesce(obs,'') || ' [whats auto] Enviado automaticamente em ' || to_char(now() at time zone 'America/Sao_Paulo','DD/MM HH24:MI') || ' para ' || n || ' prestador(es): ' || lista)
      where id = e.id;
    feitos := feitos || ('pedido ' || e.id || ' -> ' || n);
  end loop;
  return coalesce(nullif(array_to_string(feitos, ', '),''), 'nada novo');
end $function$
;
