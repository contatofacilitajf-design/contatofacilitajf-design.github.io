-- 15 · A LIA responde pelo robô do WhatsApp. Entra DESLIGADA. Depende da 11.
-- O robô pede a resposta à função lia e envia pelo caminho de sempre. Sem chave, sem saldo, pausada ou com erro, ele segue com as regras atuais.
insert into public.config(chave, valor) values ('lia_responde','nao') on conflict (chave) do nothing;
alter table public.lia_rascunhos alter column por drop not null; -- nulo: a resposta foi direto, pelo robô
alter table public.lia_rascunhos drop constraint if exists lia_rascunhos_uso_check;
alter table public.lia_rascunhos add constraint lia_rascunhos_uso_check check (uso in ('enviado','editado','ignorado','dispensado','automatico'));

-- mesmo contexto e mesmas travas da sugestão, sem login e só para a chave de serviço
do $mig$
declare d text; t text[]; troca text[][];
begin
  d := pg_get_functiondef('public.lia_rascunho_inicio(text,boolean)'::regprocedure);
  troca := array[
    ['public.lia_rascunho_inicio(p_tel text, p_nova boolean DEFAULT false)', 'public.lia_responde_inicio(p_tel text)'],
    ['begin
  perform public.lia_so_admin();', '  p_nova constant boolean := false;
begin
  if coalesce((select valor from config where chave = ''lia_responde''), ''nao'') <> ''sim'' then return ''{"situacao":"desligada"}''; end if;'],
    ['if not public.segredo_definido(''lia_api_key'') then', 'if not exists (select 1 from config where chave = ''lia_api_key'' and length(coalesce(valor,'''')) >= 20) then'],
    ['if r.situacao = ''escrevendo'' then return ''{"situacao":"escrevendo"}''; end if;', 'if r.id is not null then return ''{"situacao":"respondida"}''; end if; -- uma resposta por mensagem recebida, mesmo se a Meta avisar duas vezes'],
    ['if l.status = ''nao-contatar'' or', '-- só fica com a pessoa quem ela pegou de propósito ou para quem escreveu há menos de 20 minutos; assunto delicado é visto logo abaixo
  if l.assumir and (l.assumir_motivo = ''Você pegou a conversa'' or l.assumir_motivo = ''Você está conversando'' and l.assumir_quando > now() - interval ''20 minutes'') then return ''{"situacao":"humano","motivo":"Uma pessoa já cuida desta conversa."}''; end if;
  if l.status = ''nao-contatar'' or'],
    ['then raise exception ''o limite de gasto de hoje foi atingido''; end if;', 'then return ''{"situacao":"limite"}''; end if;']];
  foreach t slice 1 in array troca loop
    if position(t[1] in d) = 0 then raise exception 'lia_rascunho_inicio mudou: revisar antes de aplicar (%)', t[1]; end if;
    d := replace(d, t[1], t[2]);
  end loop;
  execute d;
  d := pg_get_functiondef('public.lia_rascunho_grava(bigint,text,numeric,text,text,text,jsonb,text)'::regprocedure);
  troca := array[
    ['public.lia_rascunho_grava(', 'public.lia_responde_grava('],
    ['  perform public.lia_so_admin();', '  if exists (select 1 from lia_rascunhos r join mensagens a on a.id = r.mensagem_id join mensagens b on b.telefone = r.telefone and b.direcao = ''recebida'' and b.id > a.id where r.id = p_id) then
    update lia_rascunhos set situacao = ''erro'', erro = ''chegou outra mensagem'', custo_usd = greatest(custo_usd, p_custo), modelo = p_modelo, usos = coalesce(p_usos,''{}''), fim = now() where id = p_id and por is null and situacao = ''escrevendo'';
    return ''{"situacao":"superada"}'';
  end if;'],
    ['fim = now() where id = p_id and por = auth.uid()', 'uso = case when s = ''pronto'' then ''automatico'' end, uso_em = case when s = ''pronto'' then now() end, fim = now() where id = p_id and por is null']];
  foreach t slice 1 in array troca loop
    if position(t[1] in d) = 0 then raise exception 'lia_rascunho_grava mudou: revisar antes de aplicar (%)', t[1]; end if;
    d := replace(d, t[1], t[2]);
  end loop;
  execute d;
  d := pg_get_functiondef('public.lia_painel()'::regprocedure); -- a medida das sugestões continua só com o que passou por uma pessoa
  if position('por is not null' in d) = 0 then
    if position('from lia_rascunhos where criado > now() - interval ''30 days'')' in d) = 0 then raise exception 'lia_painel mudou: revisar antes de aplicar'; end if;
    execute replace(d, 'from lia_rascunhos where criado > now() - interval ''30 days'')', 'from lia_rascunhos where por is not null and criado > now() - interval ''30 days'')');
  end if;
end $mig$;
do $$ declare f text; begin
  foreach f in array array['lia_responde_inicio(text)','lia_responde_grava(bigint,text,numeric,text,text,text,jsonb,text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
