-- 16 · Todo cartão da LIA pode ser autorizado na hora. Depende da 14.
-- Os cartões com mensagem já usam lia_aprovar_envio. Aqui entram os outros: perfil para revisar, cadastro para analisar e conversa esperando resposta.
-- A tela mostra o que muda antes, e a autorização só vale para o que estava na tela.
create or replace function public.lia_perfil_versao(p public.prestador_perfil) returns text language sql stable set search_path to 'public' as $function$
  select md5((to_jsonb(p) - 'atualizado' - 'revisado')::text) $function$;

-- por que um cadastro não pode ser aprovado por aqui
create or replace function public.lia_cadastro_impede(p_lead text) returns text language sql stable security definer set search_path to 'public' as $function$
  select case when l.id is null or l.apagado_em is not null then 'A ficha não está ligada a um contato ativo.'
    when l.status in ('recusado','lixeira','nao-contatar') or exists (select 1 from conversa_cliente c where c.nao_contatar and right(c.tel,8) = right(regexp_replace(l.tel,'\D','','g'),8)) then 'Este contato foi recusado ou pediu para não receber mensagens.'
    when l.status in ('cadastro','ficha') and l.pag_token is null then 'O cadastro está sem link de pagamento.' end
  from (select 1) x left join leads l on l.id = p_lead $function$;

create or replace function public.lia_conferir() returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with s as (select chave, tipo, alvo_id from public.lia_sugestoes() where tipo in ('perfil_revisar','cadastro_analisar','conversa_esperando')),
  pf as (
    select s.chave, p, l.status, to_jsonb(p) j, (select max(a.quando) from auditoria a where a.tabela = 'prestador_perfil' and a.registro = p.lead_id and a.mudou->'revisado'->>'depois' = 'true') ja
    from s join prestador_perfil p on p.lead_id = s.alvo_id join leads l on l.id = p.lead_id where s.tipo = 'perfil_revisar'
  ), campo(k, nome, n) as (values ('nome_exibicao','Nome',1),('servicos','Serviços',2),('bairros','Bairros',3),('dias','Dias',4),('horarios','Horários',5),('faixa_preco','Faixa de preço',6),('instagram','Instagram',7),('instagram_posts','Publicações',8),('sobre','Sobre',9),('foto_url','Foto de perfil',10),('fotos','Fotos dos serviços',11)
  ), it as ( -- o valor de agora e, se já houve uma conferência, o que valia nela
    select pf.chave, c.nome, c.k, c.n, case when c.k in ('fotos','instagram_posts') then nullif(array_to_string(array(select jsonb_array_elements_text(case when jsonb_typeof(pf.j->c.k) = 'array' then pf.j->c.k else '[]' end)), ' '), '') else nullif(trim(pf.j->>c.k), '') end valor,
      (select jsonb_build_object('v', coalesce(a.mudou->c.k->>'antes','')) from auditoria a where a.tabela = 'prestador_perfil' and a.registro = (pf.p).lead_id and a.quando > pf.ja and a.mudou ? c.k order by a.quando, a.id limit 1) antes
    from pf cross join campo c
  )
  select coalesce(jsonb_object_agg(x.chave, x.j), '{}') from (
    select pf.chave, jsonb_build_object('tipo', 'perfil', 'versao', public.lia_perfil_versao(pf.p), 'novo', pf.ja is null, 'pago', pf.status <> 'aprovado',
      'itens', (select coalesce(jsonb_agg(jsonb_build_object('nome', it.nome, 'valor', it.valor, 'mudou', coalesce(left(coalesce(it.valor,''), 300) is distinct from it.antes->>'v' and it.antes is not null, false), 'antes', case when it.k not in ('foto_url','fotos') then nullif(it.antes->>'v','') end) order by it.n), '[]') from it where it.chave = pf.chave and it.k not in ('foto_url','fotos') and (it.valor is not null or coalesce(it.antes->>'v','') <> '')),
      'fotos', (select to_jsonb(array(select f from unnest(array[(pf.p).foto_url] || (pf.p).fotos) f where coalesce(f,'') <> ''))),
      'fotos_mudaram', exists (select 1 from it where it.chave = pf.chave and it.k in ('foto_url','fotos') and it.antes is not null)) j from pf
    union all
    select s.chave, jsonb_build_object('tipo', 'cadastro', 'versao', md5(e.dados::text), 'motivo', public.lia_cadastro_impede(e.lead_id), 'manda_link', l.status in ('cadastro','ficha'),
      'itens', (select coalesce(jsonb_agg(jsonb_build_object('nome', c.k, 'valor', e.dados->>c.k) order by c.n), '[]') from (values ('Nome',1),('Serviços',2),('Outro serviço',3),('Atende',4),('Dias',5),('Horários',6),('Experiência',7),('Sobre o trabalho',8),('Redes sociais',9),('Emite nota fiscal',10),('Maior de 18',11)) c(k, n) where coalesce(trim(e.dados->>c.k),'') <> ''))
      from s join envios e on e.id::text = s.alvo_id left join leads l on l.id = e.lead_id where s.tipo = 'cadastro_analisar'
    union all
    select s.chave, jsonb_build_object('tipo', 'conversa', 'lead_id', s.alvo_id, 'telefone', m.telefone, 'texto', m.texto, 'janela', m.criado > now() - interval '23 hours')
      from s cross join lateral (select telefone, texto, criado from mensagens where lead_id = s.alvo_id and direcao = 'recebida' order by criado desc limit 1) m where s.tipo = 'conversa_esperando') x $function$;

-- autoriza o que estava na tela: publica o perfil ou aprova o cadastro
create or replace function public.lia_autorizar(p_chave text, p_versao text) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare s record; p prestador_perfil; e record; m text; st text;
begin
  perform public.lia_so_admin();
  if public.lia_pausada() then raise exception 'A LIA está pausada. Religue em Ajustes para autorizar.'; end if;
  select * into s from public.lia_sugestoes() x where x.chave = p_chave and x.tipo in ('perfil_revisar','cadastro_analisar');
  if s.chave is null then raise exception 'essa sugestão não está mais disponível'; end if;
  if s.tipo = 'perfil_revisar' then
    select * into p from prestador_perfil where lead_id = s.alvo_id for update;
    if p.revisado then raise exception 'essa sugestão não está mais disponível'; end if;
    if public.lia_perfil_versao(p) is distinct from p_versao then raise exception 'O perfil mudou depois que a tela abriu. Atualize a página e confira de novo.'; end if;
    update prestador_perfil set revisado = true where lead_id = p.lead_id;
    perform public.lia_registra('pessoa', 'Autorizou o perfil', s.titulo);
    if exists (select 1 from public.vitrine_prestadores() v where v.ref = md5(p.lead_id)) then return '{"no_site":true,"aviso":"Autorizado. O perfil está no site."}'; end if;
    select status into st from leads where id = p.lead_id;
    return jsonb_build_object('no_site', false, 'aviso', case when st = 'aprovado' then 'Autorizado. O perfil entra no site quando a assinatura for ativada.' else 'Autorizado, mas o cadastro está oculto ou pausado e ainda não aparece no site.' end);
  end if;
  select x.*, l.status lst into e from envios x left join leads l on l.id = x.lead_id where x.id::text = s.alvo_id for update of x;
  if e.situacao is distinct from 'nova' then raise exception 'essa sugestão não está mais disponível'; end if;
  if md5(e.dados::text) is distinct from p_versao then raise exception 'A ficha mudou depois que a tela abriu. Atualize a página e confira de novo.'; end if;
  m := public.lia_cadastro_impede(e.lead_id); if m is not null then raise exception '%', m; end if;
  update envios set situacao = 'aprovada' where id = e.id;
  perform public.lia_registra('pessoa', 'Autorizou o cadastro', s.titulo);
  return jsonb_build_object('aprovar', case when e.lst in ('cadastro','ficha') then e.lead_id end, 'aviso', 'Cadastro aprovado.');
end $function$;
-- o robô não conseguiu aprovar: a ficha volta para a lista
create or replace function public.lia_autorizar_volta(p_chave text) returns boolean language plpgsql security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  update envios e set situacao = 'nova' from leads l where 'cadastro_analisar:' || e.id = p_chave and e.tipo = 'profissional' and e.situacao = 'aprovada' and l.id = e.lead_id and l.status in ('cadastro','ficha');
  if found then perform public.lia_registra('lia', 'Aprovação do cadastro não saiu', p_chave, false); end if;
  return found;
end $function$;

do $mig$
declare d text := pg_get_functiondef('public.lia_auto_painel()'::regprocedure); a text := $t$    'cartoes', (select$t$;
begin
  if position('''conferir''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_auto_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, E'    ''conferir'', public.lia_conferir(),\n' || a);
  end if;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['lia_perfil_versao(public.prestador_perfil)','lia_conferir()','lia_cadastro_impede(text)','lia_autorizar(text,text)','lia_autorizar_volta(text)','lia_auto_painel()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f ~ '^lia_(auto_painel|autorizar)' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
