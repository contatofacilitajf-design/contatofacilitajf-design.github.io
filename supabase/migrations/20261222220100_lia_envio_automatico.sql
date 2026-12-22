-- 12 · LIA envia sozinha. Entra DESLIGADA: nada sai até a administração ligar.
-- Usa o mesmo caminho de envio do robô (robo-whatsapp), que não muda. Voltar atrás: supabase/rollback com o mesmo nome.
create table if not exists public.lia_envios (
  id bigint generated always as identity primary key, criado timestamptz not null default now(), dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  chave text not null, tipo text not null references public.lia_regras(tipo), alvo_tipo text not null, alvo_id text not null, titulo text not null, lead_id text, telefone text not null,
  via text not null check (via in ('texto','modelo')), modelo text, params text[] not null default '{}', texto text not null,
  situacao text not null default 'enviando' check (situacao in ('enviando','enviada','falhou','incerta')), erro text, pedido_net bigint, mensagem_id bigint, conferido timestamptz
);
create unique index if not exists lia_envios_tel_dia_uq on public.lia_envios (telefone, dia); -- no máximo uma por pessoa por dia, aconteça o que acontecer
create index if not exists lia_envios_chave_idx on public.lia_envios (chave, criado desc);
create index if not exists lia_envios_criado_idx on public.lia_envios (criado desc);
alter table public.lia_envios enable row level security;
revoke all on public.lia_envios from public, anon, authenticated;
drop trigger if exists impede_exclusao on public.lia_envios;
create trigger impede_exclusao before delete on public.lia_envios for each row execute function public.impede_exclusao();

-- nulo: esse tipo sempre fica com uma pessoa
alter table public.lia_regras add column if not exists auto boolean;
update public.lia_regras set auto = true where auto is null and tipo in ('pedido_sem_profissional','aprovado_sem_pagar','interessado_parado','perfil_incompleto');
-- lia_auto_reserva: quanto do limite diário do robô está emprestado para a LIA. O total do número não aumenta.
insert into public.config(chave, valor) values ('lia_auto','nao'), ('lia_auto_limite_dia','5'), ('lia_auto_reserva','0') on conflict (chave) do nothing;

-- por que a LIA não pode enviar agora; nulo quando pode
create or replace function public.lia_auto_bloqueio() returns text language plpgsql stable security definer set search_path to 'public' as $function$
declare c jsonb := (select jsonb_object_agg(chave, valor) from config where chave in ('lia_auto','lia_auto_limite_dia','lia_auto_reserva','robo_ligado','robo_provedor','robo_limite_dia','robo_hora_inicio','robo_hora_fim','robo_campanha_abordagem'));
  ini timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'; h int := extract(hour from now() at time zone 'America/Sao_Paulo'); meus int; robo int; ult int; ruins int;
begin
  if coalesce(c->>'lia_auto','nao') <> 'sim' then return 'O envio automático está desligado.'; end if;
  if public.lia_pausada() then return 'A LIA está pausada.'; end if;
  if coalesce(c->>'robo_ligado','nao') <> 'sim' or coalesce(c->>'robo_provedor','meta') <> 'meta' then return 'O robô do WhatsApp está pausado, e a LIA espera junto.'; end if;
  if h < greatest(coalesce((c->>'robo_hora_inicio')::int, 8), 8) or h >= least(coalesce((c->>'robo_hora_fim')::int, 20), 20) then return 'Fora do horário de envio.'; end if;
  select count(*) into meus from lia_envios where criado >= ini;
  if meus >= (c->>'lia_auto_limite_dia')::int then return 'O limite de hoje da LIA foi atingido.'; end if;
  select count(*) into robo from mensagens where direcao = 'enviada' and tipo = 'modelo' and modelo = coalesce(c->>'robo_campanha_abordagem','fj_abordagem_3') and criado >= ini;
  if meus + robo >= coalesce((c->>'robo_limite_dia')::int, 20) + coalesce((c->>'lia_auto_reserva')::int, 0) then return 'O limite de hoje, somado ao do robô, foi atingido.'; end if;
  select count(*), count(*) filter (where x.situacao = 'falhou' or x.ms in ('failed','falhou')) into ult, ruins from (select e.situacao, m.situacao ms from lia_envios e left join mensagens m on m.id = e.mensagem_id where e.criado > now() - interval '3 days' order by e.id desc limit 10) x;
  if ruins >= 3 then return ruins || ' das últimas ' || ult || ' mensagens da LIA não foram entregues. Ela parou por até 3 dias.'; end if;
  return null;
end $function$;

-- modelos que a LIA pediu para a Meta: a lista modelos_whatsapp não diz se já foram aprovados, então a aprovação fica marcada aqui
create table if not exists public.lia_modelos (nome text primary key, texto text not null, aprovado boolean not null default false);
alter table public.lia_modelos enable row level security;
revoke all on public.lia_modelos from public, anon, authenticated;
insert into public.lia_modelos(nome, texto) values
  ('fj_pedir_foto', 'Oi, {{1}}! Aqui é a LIA, assistente virtual da Facilita JF. O seu perfil ainda está sem foto. Se quiser, responda esta mensagem com uma foto sua. Ela não é obrigatória, mas ajuda o cliente a conhecer você.'),
  ('fj_terminar_pedido', 'Oi, {{1}}! Aqui é a LIA, assistente virtual da Facilita JF. O seu pedido de serviço ficou pela metade e ainda não foi registrado. Se ainda precisar, escreva pedido nesta conversa e eu continuo com você.'),
  ('fj_ouvir_avaliacao', 'Oi, {{1}}! Aqui é a LIA, assistente virtual da Facilita JF. Recebemos a sua avaliação do serviço de {{2}} e queremos entender o que aconteceu. Se puder, responda esta mensagem contando como foi.')
on conflict (nome) do nothing;

-- cada sugestão que a LIA pode cuidar, com o texto exato e, se não pode sair agora, o motivo
create or replace function public.lia_auto_fila() returns table(chave text, tipo text, prioridade int, titulo text, alvo_tipo text, alvo_id text, desde timestamptz, lead_id text, telefone text, via text, modelo text, params text[], texto text, motivo text) language sql stable security definer set search_path to 'public' as $function$
  with base as (
    select s.*, l.id lid, l.sub, l.pag_token, l.conversa_dados, right(regexp_replace(coalesce(l.tel, e.dados->>'WhatsApp', ''), '\D', '', 'g'), 11) t11,
      coalesce((regexp_match(initcap(split_part(trim(coalesce(nullif(l.primeiro,''), l.nome, e.dados->>'Nome', '')), ' ', 1)), '^[[:alpha:]]{2,}$'))[1], 'tudo bem') nome,
      lower(coalesce(nullif(e.dados->>'Serviço',''), nullif(l.sub,''))) serv, coalesce(nullif(e.dados->>'Bairro',''), 'Juiz de Fora') bairro
    from public.lia_sugestoes() s join lia_regras r on r.tipo = s.tipo and r.auto
    left join leads l on s.alvo_tipo = 'lead' and l.id = s.alvo_id left join envios e on s.alvo_tipo = 'envio' and e.id::text = s.alvo_id
  ), conv as (
    select b.*, m.rec, m.env, coalesce(m.rec > now() - interval '23 hours', false) janela
    from base b cross join lateral (select max(x.criado) filter (where x.direcao = 'recebida') rec, max(x.criado) filter (where x.direcao = 'enviada' and x.situacao is distinct from 'failed' and x.situacao is distinct from 'falhou') env from mensagens x where x.telefone = b.t11) m
  ), msg as (
    select c.*, case when not c.janela then case c.tipo when 'pedido_sem_profissional' then 'fj_recado_pedido' when 'aprovado_sem_pagar' then 'fj_cadastro_aprovado' when 'interessado_parado' then 'fj_retomada' when 'perfil_incompleto' then 'fj_pedir_foto' when 'pedido_incompleto' then 'fj_terminar_pedido' when 'avaliacao_baixa' then 'fj_ouvir_avaliacao' end end md,
      case c.tipo when 'pedido_sem_profissional' then array[c.nome, coalesce(c.serv,'serviço'), c.bairro] when 'aprovado_sem_pagar' then array[c.nome, 'https://facilitajf.com.br/pagar/?t=' || c.pag_token] when 'interessado_parado' then array[c.nome, c.serv] when 'avaliacao_baixa' then array[c.nome, coalesce(c.serv,'serviço')] else array[c.nome] end ps
    from conv c
  )
  select g.chave, g.tipo, g.prioridade, g.titulo, g.alvo_tipo, g.alvo_id, g.desde, g.lid, g.t11, case when g.janela then 'texto' else 'modelo' end, g.md, case when g.janela then '{}'::text[] else g.ps end,
    case when g.janela then case when g.tipo = 'aprovado_sem_pagar' then replace(g.mensagem, 'no portal', 'por este link: https://facilitajf.com.br/pagar/?t=' || g.pag_token) else g.mensagem end
      else replace(replace(replace(coalesce(w.texto, pm.texto), '{{1}}', coalesce(g.ps[1],'')), '{{2}}', coalesce(g.ps[2],'')), '{{3}}', coalesce(g.ps[3],'')) end,
    case
      when g.t11 !~ '^\d{2}9\d{8}$' then 'O telefone não é de WhatsApp.'
      when exists (select 1 from conversa_cliente cc where right(cc.tel,8) = right(g.t11,8) and cc.nao_contatar) or exists (select 1 from leads o where right(regexp_replace(o.tel,'\D','','g'),8) = right(g.t11,8) and o.status = 'nao-contatar')
        or exists (select 1 from mensagens x where x.telefone = g.t11 and x.direcao = 'recebida' and x.texto ~* '(n[aã]o quero (mais )?receber|sair da lista|n[aã]o tenho interesse)') then 'Pediu para não receber mensagens.'
      when exists (select 1 from leads o where right(regexp_replace(o.tel,'\D','','g'),8) = right(g.t11,8) and o.assumir and o.apagado_em is null) then 'Você está cuidando desta conversa.'
      when g.rec > coalesce(g.env, '-infinity') then 'A última mensagem é da pessoa e espera a sua resposta.'
      when exists (select 1 from lia_envios v join mensagens x on x.id = v.mensagem_id where v.chave = g.chave and x.situacao in ('failed','falhou')) or exists (select 1 from lia_envios v where v.chave = g.chave and v.situacao = 'falhou') then 'A mensagem da LIA não foi entregue. Tente ligar.'
      when exists (select 1 from lia_envios v where v.chave = g.chave and (g.tipo <> 'aprovado_sem_pagar' or v.criado > now() - interval '14 days')) then 'A LIA já escreveu sobre isto.'
      when exists (select 1 from lia_envios v where v.telefone = g.t11 and v.criado > now() - case when g.tipo = 'pedido_sem_profissional' then interval '1 day' else interval '7 days' end) then 'Já recebeu mensagem da LIA há pouco.'
      when g.tipo = 'interessado_parado' and (g.alvo_id like 'cli-%' or g.serv is null) then 'É cliente ou está sem serviço no cadastro.'
      when g.tipo = 'aprovado_sem_pagar' and g.pag_token is null then 'O cadastro está sem link de pagamento.'
      when g.tipo = 'aprovado_sem_pagar' and coalesce(g.conversa_dados->>'auto_link','0') in ('0','1') and exists (select 1 from config where config.chave = 'link_pagamento_auto' and valor = 'sim') then 'O lembrete automático de pagamento já cuida deste.'
      when g.env > now() - case when g.tipo = 'pedido_sem_profissional' then interval '3 hours' when g.janela then interval '6 hours' else interval '3 days' end then 'Recebeu mensagem há pouco. A LIA espera.'
      when g.tipo = 'pedido_incompleto' and not g.janela and g.titulo not like 'Retomar o pedido de %' then 'O cliente não chegou a dizer o serviço. O robô não teria como continuar o pedido.'
      when g.tipo = 'pedido_incompleto' and exists (select 1 from leads o where o.id like 'cli-%' and right(regexp_replace(o.tel,'\D','','g'),8) = right(g.t11,8) and o.assumir and o.apagado_em is null) then 'Esta conversa está com a equipe, e o robô não continuaria o pedido.'
      when not g.janela and not pm.aprovado then 'Espera a Meta aprovar o modelo desta mensagem.'
      when not g.janela and w.texto is null then 'O modelo não está aprovado na Meta.'
      when not g.janela and exists (select 1 from mensagens x where x.telefone = g.t11 and x.modelo = g.md and x.situacao is distinct from 'failed' and x.situacao is distinct from 'falhou' and x.criado > now() - case when g.md = 'fj_retomada' then interval '10 years' else interval '14 days' end) then 'Já recebeu esta mesma mensagem.'
      when not g.janela and g.tipo <> 'pedido_sem_profissional' and (select count(*) from mensagens x where x.telefone = g.t11 and x.direcao = 'enviada' and x.tipo = 'modelo' and x.situacao is distinct from 'failed' and x.situacao is distinct from 'falhou' and x.criado > greatest(now() - interval '14 days', coalesce(g.rec, '-infinity'))) >= 3 then 'Recebeu 3 mensagens sem responder. A LIA não insiste.'
    end
  from msg g left join modelos_whatsapp w on w.nome = g.md left join lia_modelos pm on pm.nome = g.md
  order by g.prioridade, g.desde nulls last, g.chave $function$;

-- o que aconteceu com cada envio, pela resposta do robô e pelo registro da mensagem
create or replace function public.lia_auto_confere() returns void language plpgsql security definer set search_path to 'public' as $function$
declare v record; r record; mid bigint; j jsonb; achou boolean;
begin
  for v in select * from lia_envios where situacao = 'enviando' or (situacao = 'enviada' and mensagem_id is null and criado > now() - interval '1 hour') for update skip locked loop
    select m.id into mid from mensagens m where m.telefone = v.telefone and m.direcao = 'enviada' and m.criado between v.criado - interval '5 seconds' and v.criado + interval '3 minutes'
      and case when v.via = 'modelo' then m.modelo = v.modelo else m.tipo = 'texto' and m.texto = v.texto end order by m.criado limit 1;
    if mid is not null then
      update mensagens set lead_id = v.lead_id where id = mid and lead_id is null and v.lead_id is not null;
      update lia_envios set mensagem_id = mid where id = v.id;
    end if;
    if v.situacao <> 'enviando' then continue; end if;
    select x.status_code, x.content, x.timed_out into r from net._http_response x where x.id = v.pedido_net; achou := found;
    if achou and r.status_code is not null then
      begin j := r.content::jsonb; exception when others then j := '{}'; end;
      if coalesce((j->>'ok')::boolean, false) then update lia_envios set situacao = 'enviada', conferido = now() where id = v.id;
      else
        update lia_envios set situacao = 'falhou', erro = left(coalesce(j->>'erro', j->>'resposta', r.content, 'resposta ' || r.status_code), 300), conferido = now() where id = v.id;
        perform public.lia_registra('lia', 'Mensagem automática não saiu', v.titulo, false);
      end if;
    elsif mid is not null then update lia_envios set situacao = 'enviada', conferido = now() where id = v.id;
    elsif achou or v.criado < now() - interval '15 minutes' then -- sem resposta: pode ter saído, então nunca repete
      update lia_envios set situacao = 'incerta', erro = 'O envio não teve confirmação.', conferido = now() where id = v.id;
      perform public.lia_registra('lia', 'Mensagem automática sem confirmação', v.titulo, false);
    end if;
  end loop;
end $function$;

-- uma mensagem por rodada: a urgência primeiro, espalhado pelo dia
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

-- liga, desliga e muda o limite. O que a LIA envia sai do limite do robô, e volta para ele quando ela é desligada.
create or replace function public.lia_auto_muda(p_ligada boolean, p_limite int) returns void language plpgsql security definer set search_path to 'public' as $function$
declare antes int; total int; reserva int := case when p_ligada then p_limite else 0 end;
begin
  if p_ligada is null or p_limite is null or p_limite not between 1 and 20 then raise exception 'o limite vai de 1 a 20 por dia'; end if;
  perform 1 from config where chave in ('robo_limite_dia','lia_auto_reserva') order by chave for update;
  antes := coalesce((select valor::int from config where chave = 'lia_auto_reserva'), 0);
  total := coalesce((select valor::int from config where chave = 'robo_limite_dia'), 20) + antes;
  if reserva > total then raise exception 'o limite da LIA não pode passar do limite total do número, que é %', total; end if;
  insert into config(chave, valor) values ('robo_limite_dia', (total - reserva)::text), ('lia_auto_reserva', reserva::text), ('lia_auto_limite_dia', p_limite::text), ('lia_auto', case when p_ligada then 'sim' else 'nao' end) on conflict (chave) do update set valor = excluded.valor;
  perform public.lia_registra('pessoa', 'Envio automático da LIA', case when p_ligada then 'Ligado: até ' || p_limite || ' por dia. Robô: ' || (total - reserva) || '. Total: ' || total || '.' else 'Desligado. O robô voltou a ' || total || ' por dia.' end);
end $function$;
create or replace function public.lia_auto_ajusta(p_ligada boolean, p_limite int) returns void language plpgsql security definer set search_path to 'public' as $function$
begin perform public.lia_so_admin(); perform public.lia_auto_muda(p_ligada, p_limite); end $function$;
create or replace function public.lia_auto_tipo(p_tipo text, p_auto boolean) returns void language plpgsql security definer set search_path to 'public' as $function$
declare t text;
begin
  perform public.lia_so_admin();
  update lia_regras set auto = p_auto, atualizado = now(), atualizado_por = auth.uid() where tipo = p_tipo and auto is not null and p_auto is not null returning titulo into t;
  if t is null then raise exception 'esse tipo fica sempre com uma pessoa'; end if;
  perform public.lia_registra('pessoa', 'Envio automático da LIA', t || case when p_auto then ': a LIA envia.' else ': fica com você.' end);
end $function$;

create or replace function public.lia_auto_painel() returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  perform public.lia_so_admin();
  return jsonb_build_object(
    'ligada', coalesce((select valor = 'sim' from config where chave = 'lia_auto'), false), 'limite', (select valor::int from config where chave = 'lia_auto_limite_dia'),
    'total', coalesce((select valor::int from config where chave = 'robo_limite_dia'), 20) + coalesce((select valor::int from config where chave = 'lia_auto_reserva'), 0), 'bloqueio', public.lia_auto_bloqueio(),
    'hoje', (select count(*) from lia_envios where dia = (now() at time zone 'America/Sao_Paulo')::date),
    'tipos', (select jsonb_agg(jsonb_build_object('tipo', tipo, 'titulo', titulo, 'auto', auto) order by ordem) from lia_regras where auto is not null),
    'fila', (select coalesce(jsonb_agg(jsonb_build_object('chave', f.chave, 'tipo', f.tipo, 'titulo', f.titulo, 'texto', f.texto, 'via', f.via, 'motivo', f.motivo, 'alvo_tipo', f.alvo_tipo, 'alvo_id', f.alvo_id)), '[]') from public.lia_auto_fila() f),
    'envios', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select v.criado, v.titulo, v.texto, v.alvo_tipo, v.alvo_id, v.erro,
        case when v.situacao <> 'enviada' then v.situacao when m.situacao in ('failed','falhou') then 'nao_entregue' when m.situacao = 'read' then 'lida' when m.situacao = 'delivered' then 'entregue' else 'enviada' end situacao,
        exists (select 1 from mensagens r where r.telefone = v.telefone and r.direcao = 'recebida' and r.criado > v.criado) respondeu,
        case v.tipo when 'pedido_sem_profissional' then exists (select 1 from envios e where e.id::text = v.alvo_id and (e.prestador_id is not null or e.etapa not in ('novo','sem_prestador'))) when 'aprovado_sem_pagar' then exists (select 1 from pagamentos p where p.lead_id = v.alvo_id and not coalesce(p.teste,false) and p.pago_em > v.criado)
          when 'interessado_parado' then exists (select 1 from historico h where h.lead_id = v.alvo_id and h.quando > v.criado and h.status in ('ficha','cadastro','aprovado','assinou','nosite')) else exists (select 1 from prestador_perfil p where p.lead_id = v.alvo_id and coalesce(p.foto_url,'') <> '') end resolveu
      from lia_envios v left join mensagens m on m.id = v.mensagem_id order by v.id desc limit 60) x));
end $function$;

-- quem a LIA já procurou sai da lista por um tempo, menos o pedido, que continua até ter profissional
do $mig$
declare d text := pg_get_functiondef('public.lia_sugestoes()'::regprocedure); a text := $t$    where not exists (select 1 from lia_acoes a where a.chave = t.tipo || ':' || t.alvo_id$t$;
begin
  if position('lia_envios' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_sugestoes mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, $t$    where not exists (select 1 from lia_envios v left join mensagens vm on vm.id = v.mensagem_id where t.tipo <> 'pedido_sem_profissional' and v.chave = t.tipo || ':' || t.alvo_id and v.situacao <> 'falhou' and coalesce(vm.situacao,'') not in ('failed','falhou') and v.criado > now() - case t.tipo when 'interessado_parado' then interval '60 days' else interval '14 days' end)
      and not exists (select 1 from lia_acoes a where a.chave = t.tipo || ':' || t.alvo_id$t$);
  end if;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['lia_auto_bloqueio()','lia_auto_fila()','lia_auto_confere()','lia_auto_ciclo()','lia_auto_muda(boolean,int)','lia_auto_ajusta(boolean,int)','lia_auto_tipo(text,boolean)','lia_auto_painel()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f ~ '^lia_auto_(ajusta|tipo|painel)' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
select cron.schedule('lia-envios', '4,19,34,49 * * * *', 'select public.lia_auto_ciclo()'); -- desligada, só confere e sai
