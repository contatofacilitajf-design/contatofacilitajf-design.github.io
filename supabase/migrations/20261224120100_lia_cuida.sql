-- 18. A LIA cuida das tarefas que a rotina cria: resolve o que pode sozinha, acompanha o que depende de tempo e deixa para a pessoa só a decisão.
-- Pode rodar de novo. Volta atrás: supabase/rollback/20261224120100_lia_cuida.sql
alter table public.lia_tarefas add column if not exists dono text, add column if not exists andamento text, add column if not exists acao text, add column if not exists cuidada_em timestamptz;

-- tabelas que entram no backup semanal além da lista fixa de backup_semanal(); ordem = colunas da chave primária
create table if not exists public.backup_extra(tabela text primary key, ordem text not null, desde timestamptz not null default now());
alter table public.backup_extra enable row level security;
revoke all on public.backup_extra from public, anon, authenticated; grant select, insert on public.backup_extra to service_role;

create or replace function public.lia_backup_inclui(p_tabelas text[]) returns text[] language plpgsql security definer set search_path to 'public' as $function$
declare t text; o text; feitas text[] := '{}';
begin
  foreach t in array coalesce(p_tabelas, '{}') loop
    -- config e qualquer tabela com cara de guardar senha ou chave ficam fora: a cópia não pode levar segredo
    continue when t = 'config' or to_regclass('public.' || quote_ident(t)) is null
      or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = t and c.column_name ~* '(senha|token|secret|segredo|api_?key)');
    select string_agg(a.attname, ',' order by array_position(i.indkey::int2[], a.attnum)) into o from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indrelid = to_regclass('public.' || quote_ident(t)) and i.indisprimary;
    continue when o is null; -- sem chave primária não dá para copiar em partes com segurança
    insert into backup_extra(tabela, ordem) values (t, o) on conflict do nothing;
    feitas := feitas || t;
  end loop;
  return feitas;
end $function$;

do $mig$ -- backup_semanal passa a ler também a lista extra; a Auditoria passa a conhecer a lista, as cópias "bkp_" e os pedidos que vieram do WhatsApp
declare d text; a text;
begin
  d := pg_get_functiondef('public.backup_semanal()'::regprocedure);
  if position('backup_extra' in d) = 0 then
    a := E'\n  loop\n    execute format(''select count(*)';
    if (length(d) - length(replace(d, a, ''))) <> length(a) then raise exception 'backup_semanal mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, E'\n    || array(select x.tabela from public.backup_extra x where to_regclass(''public.'' || quote_ident(x.tabela)) is not null order by 1)' || a);
  end if;
  d := pg_get_functiondef('public.aud_checa(text)'::regprocedure);
  if position('backup_extra' in d) = 0 then
    if position($t$c.relname !~ '(^backup_|_antiga$)' and c.relname <> 'config'$t$ in d) = 0 or position($t$c.relname ~ '(^backup_|_antiga$)' and c.relname <> 'backup_fila'$t$ in d) = 0
      or position($t$position('''' || c.relname || '''' in p.prosrc) > 0) having$t$ in d) = 0 or position($t$and not coalesce(e.pela_facilita,false) and e.criado > now() - interval '30 days'$t$ in d) = 0 then raise exception 'aud_checa mudou: revisar antes de aplicar'; end if;
    d := replace(d, $t$c.relname !~ '(^backup_|_antiga$)' and c.relname <> 'config'$t$, $t$c.relname !~ '(^(backup|bkp)_|_antiga$)' and c.relname <> 'config'$t$);
    d := replace(d, $t$c.relname ~ '(^backup_|_antiga$)' and c.relname <> 'backup_fila'$t$, $t$c.relname ~ '(^(backup|bkp)_|_antiga$)' and c.relname not in ('backup_fila','backup_extra')$t$);
    d := replace(d, $t$position('''' || c.relname || '''' in p.prosrc) > 0) having$t$, $t$position('''' || c.relname || '''' in p.prosrc) > 0) and not exists (select 1 from backup_extra b where b.tabela = c.relname) having$t$);
    d := replace(d, $t$and not coalesce(e.pela_facilita,false) and e.criado > now() - interval '30 days'$t$, $t$and not coalesce(e.pela_facilita,false) and coalesce(e.dados->>'Origem','') <> 'WhatsApp' and e.criado > now() - interval '30 days'$t$);
    execute d;
  end if;
  -- fora das 24 horas ninguém responde à mão: a LIA retoma com modelo aprovado, em vez de esperar uma pessoa
  d := pg_get_functiondef('public.lia_fila_calc(boolean)'::regprocedure);
  if position('fj_retomar_duvida' in d) = 0 then
    if position($t$when 'interessado_parado' then 'fj_retomada' when$t$ in d) = 0 or position($t$when 'interessado_parado' then array[c.nome, c.serv] when$t$ in d) = 0
      or position($t$when g.rec > coalesce(g.env, '-infinity') and not (p_tudo and g.janela) then$t$ in d) = 0 then raise exception 'lia_fila_calc mudou: revisar antes de aplicar'; end if;
    d := replace(d, $t$when 'interessado_parado' then 'fj_retomada' when$t$, $t$when 'interessado_parado' then case when c.rec > coalesce(c.env, '-infinity') then 'fj_retomar_duvida' else 'fj_retomada' end when$t$);
    d := replace(d, $t$when 'interessado_parado' then array[c.nome, c.serv] when$t$, $t$when 'interessado_parado' then case when c.rec > coalesce(c.env, '-infinity') then array[c.nome] else array[c.nome, c.serv] end when$t$);
    d := replace(d, $t$when g.rec > coalesce(g.env, '-infinity') and not (p_tudo and g.janela) then$t$, $t$when g.rec > coalesce(g.env, '-infinity') and (g.janela or g.tipo not in ('interessado_parado','pedido_incompleto')) and not (p_tudo and g.janela) then$t$);
    execute d;
  end if;
  d := pg_get_functiondef('public.lia_painel()'::regprocedure);
  if position('andamento' in d) = 0 then
    if position('resultado, criado, encerrada_em from lia_tarefas' in d) = 0 then raise exception 'lia_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, 'resultado, criado, encerrada_em from lia_tarefas', 'resultado, criado, encerrada_em, dono, andamento, acao from lia_tarefas');
  end if;
end $mig$;

-- em que pé está cada contato, em uma frase; p_fila é o resultado de lia_fila_calc
create or replace function public.lia_situacao_contatos(p_ids jsonb, p_fila jsonb) returns text language sql stable security definer set search_path to 'public' as $function$
  with x as (
    select n, coalesce(nullif(initcap(l.primeiro),''), split_part(l.nome,' ',1), 'Contato') nome, f.v is not null na_fila, f.v->>'motivo' motivo, m.env
    from jsonb_array_elements_text(coalesce(p_ids, '[]')) with ordinality i(id, n) join leads l on l.id = i.id
    left join lateral (select v from jsonb_array_elements(p_fila) v where v->>'telefone' = right(regexp_replace(l.tel,'\D','','g'),11) order by v->>'motivo' nulls first limit 1) f on true
    left join lateral (select max(criado) env from mensagens where lead_id = l.id and direcao = 'enviada' and situacao is distinct from 'failed' and situacao is distinct from 'falhou') m on true
  )
  select string_agg(nome || ': ' || case when na_fila and motivo is null then 'está na fila de envio.' when motivo is not null then motivo when env is null then 'ainda sem mensagem nossa.'
    else 'última mensagem nossa em ' || to_char(env at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || '.' end, ' ' order by n) filter (where n <= 4) || case when count(*) > 4 then ' E mais ' || count(*) - 4 || '.' else '' end from x $function$;

-- grava o aceite de quem respondeu "Quero esse pedido" e o robô não anotou; não passa contato de cliente nem fala com ninguém
create or replace function public.lia_anota_aceites() returns text language plpgsql security definer set search_path to 'public' as $function$
declare m record; ped bigint; feitos text := '';
begin
  for m in select distinct on (x.lead_id) x.lead_id, x.criado, x.telefone, coalesce(nullif(initcap(l.primeiro),''), split_part(l.nome,' ',1)) nome from mensagens x join leads l on l.id = x.lead_id
      where x.direcao = 'recebida' and x.texto ~* '^\s*quero esse pedido' and x.criado > now() - interval '14 days'
        and not exists (select 1 from pedido_ofertas o where o.lead_id = x.lead_id and o.resposta is not null and o.respondido >= x.criado - interval '5 minutes')
        and coalesce((l.conversa_dados->'quer_pedido'->>'quando')::timestamptz, '-infinity') < x.criado - interval '5 minutes' order by x.lead_id, x.criado desc loop
    select (regexp_match(o.texto, '#(\d+)'))[1]::bigint into ped from mensagens o where o.lead_id = m.lead_id and o.direcao = 'enviada' and o.texto ~ '^\[pedido.*#\d+' and o.criado < m.criado order by o.criado desc limit 1;
    continue when ped is null or not exists (select 1 from envios e where e.id = ped and e.tipo = 'pedido');
    update leads l set conversa_dados = coalesce(l.conversa_dados, '{}') || jsonb_build_object('quer_pedido', jsonb_build_object('envio_id', ped, 'quando', m.criado, 'por', 'lia')) where l.id = m.lead_id;
    perform lia_registra('lia', 'Anotou quem quer o pedido', m.nome || ' quer o pedido nº ' || ped || '.');
    feitos := feitos || m.nome || ' quer o pedido nº ' || ped || '. ';
  end loop;
  return nullif(trim(feitos), '');
end $function$;

-- confere de novo só as regras com tarefa aberta e fecha o que não existe mais, sem esperar a verificação do dia seguinte
create or replace function public.lia_tarefas_confere() returns integer language plpgsql security definer set search_path to 'public' as $function$
declare g record; o record; vistas text[]; k int := 0;
begin
  for g in select r.id, r.base from aud_regras r where r.ligada and exists (select 1 from lia_tarefas t join aud_ocorrencias a on t.chave = 'auditoria:' || a.chave where a.regra = r.id and t.situacao = 'aberta') loop
    begin
      continue when g.id in ('sft_item_sumiu','sft_modulo_quebrado'); -- dependem do inventário, que só a verificação diária refaz
      select coalesce(array_agg(g.id || ':' || c.chave), '{}') into vistas from aud_checa(g.id) c;
      for o in update aud_ocorrencias set situacao = 'resolvida', resolvido_em = now() where regra = g.id and situacao not in ('resolvida','aceita') and chave <> all(vistas) returning * loop
        insert into aud_historico(ocorrencia, acao, detalhe) values (o.id, 'Resolvida', o.titulo || '. A LIA conferiu de novo e não encontrou mais.');
        update lia_tarefas set situacao = 'feita', resultado = left(coalesce(andamento || ' ', '') || 'Conferido: o problema não aparece mais.', 500), encerrada_em = now() where chave = 'auditoria:' || o.chave and situacao = 'aberta';
        k := k + 1;
      end loop;
    exception when others then perform lia_registra('lia', 'Conferência com erro', g.id || ': ' || left(sqlerrm, 200), false);
    end;
  end loop;
  return k;
end $function$;

create or replace function public.lia_cuidar() returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare t record; ev jsonb; r text; q text; s text; a text; fila jsonb; hoje date := (now() at time zone 'America/Sao_Paulo')::date; rob int; div int; k int; feitas text[]; n_lia int := 0; n_voce int := 0; n_espera int := 0; fechou int;
begin
  if lia_pausada() then return '{"pausada":true}'; end if;
  if not pg_try_advisory_xact_lock(hashtext('lia_cuidar')) then return '{"ocupada":true}'; end if;
  -- tarefa criada a partir de um achado passa a ser acompanhada, em vez de ficar parada na lista
  update lia_tarefas x set chave = 'achado:' || h.chave, origem = 'rotina' from (select distinct on (titulo) titulo, chave from lia_achados order by titulo, visto_ultimo desc) h
    where x.situacao = 'aberta' and x.chave is null and h.titulo = x.titulo and not exists (select 1 from lia_tarefas y where y.chave = 'achado:' || h.chave and y.situacao = 'aberta')
      and x.id = (select min(z.id) from lia_tarefas z where z.situacao = 'aberta' and z.chave is null and z.titulo = x.titulo);
  select coalesce(jsonb_agg(jsonb_build_object('telefone', f.telefone, 'motivo', f.motivo, 'tipo', f.tipo)), '[]') into fila from lia_fila_calc(false) f;
  select coalesce(max(valor) filter (where chave = 'robo_limite_dia' and valor ~ '^\d+$'), '0')::int, coalesce(max(valor) filter (where chave = 'divulgacao_limite_dia' and valor ~ '^\d+$'), '0')::int into rob, div from config;

  for t in select * from lia_tarefas where situacao = 'aberta' and origem = 'rotina' and chave is not null order by id loop
    r := case when t.chave like 'auditoria:%' then split_part(t.chave, ':', 2) else 'achado:' || split_part(t.chave, ':', 2) || case when t.chave like 'achado:saude:%' then ':' || split_part(t.chave, ':', 3) else '' end end;
    ev := null; if t.chave like 'auditoria:%' then select o.evidencia into ev from aud_ocorrencias o where 'auditoria:' || o.chave = t.chave; end if;
    q := 'voce'; a := null; s := null;
    begin
      case
      when r = 'ris_fora_do_backup' then
        feitas := lia_backup_inclui(array(select jsonb_array_elements_text(ev->'tabelas')));
        if cardinality(feitas) > 0 then q := 'lia'; s := 'Incluí no backup semanal: ' || array_to_string(feitas, ', ') || '.'; perform lia_registra('lia', 'Incluiu no backup', array_to_string(feitas, ', '));
        else a := 'tecnico'; s := 'Estas tabelas podem guardar senha ou não têm chave. Não incluí sozinha.'; end if;
      when r = 'ate_aceite_sem_registro' then
        s := lia_anota_aceites();
        if s is not null then q := 'lia'; s := 'Anotei no cadastro: ' || s; elsif t.dono = 'lia' then q := 'lia'; s := t.andamento; else a := 'conversas'; s := 'Não achei a qual pedido a resposta se refere.'; end if;
      when r in ('com_aprovado_sem_pagar','com_interessado_parado') then q := 'lia'; s := lia_situacao_contatos(ev->'leads', fila);
      when r in ('tec_whatsapp_entrega','achado:saude:whatsapp') then
        if rob > 20 or div > 25 then
          a := 'aprovacoes'; s := 'Pedi a sua aprovação para diminuir os envios por dia até a entrega melhorar.';
          if rob > 20 and not exists (select 1 from lia_aprovacoes p where p.acao = 'robo_limite_dia' and (p.situacao = 'pendente' or p.pedido_em > now() - interval '7 days')) then insert into lia_aprovacoes(acao, valor, motivo, origem) values ('robo_limite_dia', '"20"', left(t.titulo || '. Menos envios protegem o número.', 600), 'lia'); perform lia_registra('lia', 'Aprovação pedida', 'robo_limite_dia: 20'); end if;
          if div > 25 and not exists (select 1 from lia_aprovacoes p where p.acao = 'divulgacao_limite_dia' and (p.situacao = 'pendente' or p.pedido_em > now() - interval '7 days')) then insert into lia_aprovacoes(acao, valor, motivo, origem) values ('divulgacao_limite_dia', '"25"', left(t.titulo || '. Menos envios protegem o número.', 600), 'lia'); perform lia_registra('lia', 'Aprovação pedida', 'divulgacao_limite_dia: 25'); end if;
          if not exists (select 1 from lia_aprovacoes p where p.acao in ('robo_limite_dia','divulgacao_limite_dia') and p.situacao = 'pendente') then q := 'espera'; a := null; s := 'Os limites continuam em ' || rob || ' e ' || div || ' por dia, por decisão sua. Volto a perguntar em 7 dias se a entrega não melhorar.'; end if;
        else q := 'espera'; s := 'Os limites já estão baixos: ' || rob || ' abordagens e ' || div || ' divulgações por dia. A conta olha os últimos dias, então o número cai aos poucos.'; end if;
      when r = 'mkt_email_devolvido' and exists (select 1 from config where chave = 'email_prosp_seguro' and valor = 'sim') then q := 'espera'; s := 'A prospecção por e-mail está no modo seguro: só usa endereço conferido e para sozinha se muitos voltarem. A conta olha 7 dias, então o número cai aos poucos.';
      when r = 'ate_sem_prestador' or r = 'achado:demanda' then q := 'espera'; s := 'Falta um prestador ativo para este serviço. Confiro de hora em hora e fecho quando o pedido for atendido.';
      when r = 'est_meta_ritmo' then q := 'espera'; s := 'Acompanho todo dia. Se quiser mudar o alvo ou o prazo, é na aba Gestão.';
      when r = 'ope_perfil_sem_revisao' then a := 'hoje'; s := 'Confira o que mudou e toque em Autorizar.';
      when r = 'achado:pago_sem_publicar' then a := 'hoje'; s := 'Confira o perfil e autorize para ele entrar no site.';
      when r = 'sft_item_sumiu' then a := 'proposito'; s := 'Só você sabe se isto foi retirado de propósito.';
      when r = 'ctl_gasto_fora' then a := 'financeiro'; s := 'Só falta o valor em reais que saiu na fatura do cartão.';
      when r ~ '^(fin|ctl)_' then a := 'financeiro'; s := 'Mexe com dinheiro: preciso que você confira.';
      when r = 'dir_aprovacao_parada' then a := 'aprovacoes'; s := 'É só aprovar ou recusar.';
      when r = 'achado:conversas_sem_resposta' then q := 'lia'; s := 'O robô retoma a conversa. O que ele não souber responder aparece em Hoje.';
      when r = 'achado:mensalidade_vencida' then q := 'lia'; s := 'A cobrança automática tenta até 4 vezes.';
      when r = 'achado:cadastros_repetidos' then a := 'conversas'; s := 'Juntar cadastros mexe em registros: preciso que você escolha qual fica.';
      when r = 'achado:pagantes_sem_oportunidade' then q := 'espera'; s := 'Depende de chegar pedido do serviço deles. Fecho quando chegar.';
      when r = 'achado:saude:pedidos' then
        select string_agg(distinct coalesce(p.servico, 'serviço não identificado'), ', '), count(*) filter (where p.servico is null or coalesce(d.ativos, 1) > 0) into s, k
          from envios e left join lia_pedido_servico p on p.envio_id = e.id left join lia_demanda() d on d.servico = p.servico
          where e.tipo = 'pedido' and e.apagado_em is null and coalesce(e.etapa,'novo') = 'novo' and e.criado < now() - interval '2 hours';
        if k = 0 and s is not null then q := 'espera'; s := 'Falta prestador ativo de: ' || s || '. O cliente é avisado pela fila de envio, e eu fecho quando o pedido andar.';
        else a := 'pedidos'; s := 'Há prestador ativo para este serviço. Escolha quem vai atender ou encerre o pedido.'; end if;
      when r like 'achado:saude:%' then q := 'lia'; s := 'Confiro de hora em hora. Se não voltar ao normal, aviso no resumo do dia.';
      else a := 'tecnico'; s := 'Ainda não sei resolver este tipo sozinha. Peça ao Claude no projeto.';
      end case;
    exception when others then q := 'voce'; a := 'tecnico'; s := 'Tentei cuidar disto e deu erro.'; perform lia_registra('lia', 'Tarefa com erro', r || ': ' || left(sqlerrm, 200), false);
    end;
    -- o prazo da pessoa não muda; o que está com a LIA não vira atraso na conta dela
    update lia_tarefas set dono = q, andamento = left(s, 1000), acao = a, cuidada_em = now(), vence = case when q <> 'voce' and vence < hoje then hoje else vence end where id = t.id;
  end loop;
  fechou := lia_tarefas_confere();
  select count(*) filter (where dono = 'lia'), count(*) filter (where dono = 'voce'), count(*) filter (where dono = 'espera') into n_lia, n_voce, n_espera from lia_tarefas where situacao = 'aberta' and dono is not null;
  if fechou > 0 then perform lia_registra('lia', 'Cuidou das tarefas', fechou || case when fechou = 1 then ' resolvida.' else ' resolvidas.' end); end if;
  return jsonb_build_object('lia', n_lia, 'voce', n_voce, 'espera', n_espera, 'resolvidas', fechou);
end $function$;

-- um toque: "foi de propósito". Aceita o risco na Auditoria, que fecha a tarefa e guarda quem decidiu.
create or replace function public.lia_tarefa_proposito(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $function$
declare o bigint;
begin
  perform lia_so_admin();
  select a.id into o from lia_tarefas t join aud_ocorrencias a on t.chave = 'auditoria:' || a.chave where t.id = p_id and t.situacao = 'aberta' and t.acao = 'proposito';
  if o is null then raise exception 'essa tarefa já saiu da lista'; end if;
  perform aud_situacao(o, 'aceita', 'Foi de propósito, confirmado na aba Tarefas da LIA.');
end $function$;

do $$ declare f text; begin
  foreach f in array array['lia_backup_inclui(text[])','lia_situacao_contatos(jsonb,jsonb)','lia_anota_aceites()','lia_tarefas_confere()','lia_cuidar()','lia_tarefa_proposito(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
  end loop;
  grant execute on function public.lia_tarefa_proposito(bigint) to authenticated;
end $$;
select public.lia_backup_inclui(array(select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname ~ '^(aud|valida|lia)_' and c.relname <> 'valida_fila'
  and not exists (select 1 from pg_proc p where p.proname = 'backup_semanal' and position('''' || c.relname || '''' in p.prosrc) > 0)));
select cron.schedule('lia-cuidar', '47 * * * *', 'select public.lia_cuidar()');
