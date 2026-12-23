-- 17 · O que a LIA não soube responder vira um cartão, e a resposta da pessoa vira aprendizado. Depende da 11 e da 12.
-- Nada aqui envia mensagem: a tela envia pelo robô e depois fecha a pergunta. Sem a 15 ligada, a lista fica vazia.
create or replace function public.lia_perguntas() returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'criado', x.criado, 'telefone', x.telefone, 'lead_id', x.lid, 'nome', x.nome, 'pergunta', x.pergunta, 'motivo', x.motivo, 'janela', x.recebida > now() - interval '23 hours') order by x.criado desc), '[]') from (
    select r.id, r.criado, r.telefone, r.motivo, l.id lid, coalesce(nullif(initcap(l.primeiro),''), l.nome, 'Número sem cadastro') nome, m.criado recebida, left(public.lia_mascara(m.texto), 500) pergunta
    from lia_rascunhos r join mensagens m on m.id = r.mensagem_id left join leads l on l.id = r.lead_id and l.apagado_em is null
    where r.por is null and r.situacao = 'humano' and r.uso is null and r.criado > now() - interval '7 days'
      and not exists (select 1 from lia_rascunhos o where o.telefone = r.telefone and o.id > r.id) -- a conversa seguiu
      and not coalesce(l.assumir and l.assumir_motivo in ('Você está conversando','Você pegou a conversa') and l.assumir_quando > r.criado, false) -- a pessoa já respondeu pela conversa
      and l.status is distinct from 'nao-contatar'
    order by r.criado desc limit 20) x $function$;

-- fecha a pergunta; com p_aprende, guarda pergunta e resposta para as próximas conversas. O que a LIA não pode dizer também não pode aprender.
create or replace function public.lia_pergunta_fecha(p_id bigint, p_resposta text default null, p_aprende boolean default false) returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r lia_rascunhos; t text := nullif(trim(p_resposta), ''); perg text;
begin
  perform public.lia_so_admin();
  update lia_rascunhos set uso = case when t is null then 'dispensado' else 'enviado' end, uso_em = now(), uso_por = auth.uid() where id = p_id and por is null and situacao = 'humano' and uso is null returning * into r;
  if r.id is null then raise exception 'essa pergunta já foi resolvida'; end if;
  if t is null then return '{"aprendeu":false,"aviso":"Dispensada."}'; end if;
  perform public.lia_registra('pessoa', 'Respondeu o que a LIA não soube', 'Pergunta ' || r.id);
  if not coalesce(p_aprende, false) then return '{"aprendeu":false,"aviso":""}'; end if;
  select left(trim(m.texto), 200) into perg from mensagens m where m.id = r.mensagem_id;
  if coalesce(perg, '') = '' then return '{"aprendeu":false,"aviso":"A LIA não guardou, porque a mensagem não tinha texto."}'; end if;
  if length(t) > 350 then return '{"aprendeu":false,"aviso":"A LIA não guardou, porque a resposta é longa demais. Escreva um resumo em Memória."}'; end if;
  if public.lia_mascara(t) <> t then return '{"aprendeu":false,"aviso":"A LIA não guardou, porque a resposta tem dado pessoal."}'; end if;
  if public.lia_promete(t) or exists (select 1 from regexp_matches(t, 'R\$\s*([\d.,]*\d)', 'g') v where v[1] not in ('9,90','29,90')) then return '{"aprendeu":false,"aviso":"A LIA não guardou, porque a resposta fala de garantia ou de um valor fora da tabela."}'; end if;
  begin perform public.lia_memoria_salvar('regra', 'Quando perguntarem algo como “' || left(public.lia_mascara(perg), 200) || '”, responda: ' || t);
  exception when others then return jsonb_build_object('aprendeu', false, 'aviso', 'A LIA não guardou: ' || sqlerrm || '.'); end;
  return '{"aprendeu":true,"aviso":"A LIA aprendeu esta resposta."}';
end $function$;

do $mig$
declare d text := pg_get_functiondef('public.lia_auto_painel()'::regprocedure); a text := $t$    'cartoes', (select$t$;
begin
  if position('''perguntas''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_auto_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, E'    ''perguntas'', public.lia_perguntas(),\n' || a);
  end if;
end $mig$;
do $$ declare f text; begin
  foreach f in array array['lia_perguntas()','lia_pergunta_fecha(bigint,text,boolean)','lia_auto_painel()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
    if f <> 'lia_perguntas()' then execute format('grant execute on function public.%s to authenticated', f); end if;
  end loop;
end $$;
