-- 18b. Ajustes depois da primeira volta com as tarefas reais. Pode rodar de novo.
do $mig$
declare d text; a text; b text;
begin
  -- confere antes de agir, para não mexer no que já se resolveu; e só leva para o resultado o que a LIA fez
  d := pg_get_functiondef('public.lia_cuidar()'::regprocedure);
  if position('antes := lia_tarefas_confere()' in d) = 0 then
    a := '  select coalesce(jsonb_agg(jsonb_build_object(''telefone'', f.telefone'; b := '  fechou := lia_tarefas_confere();';
    if position(a in d) = 0 or position(b in d) = 0 or position('fechou int;' in d) = 0 then raise exception 'lia_cuidar mudou: revisar antes de aplicar'; end if;
    d := replace(d, 'fechou int;', 'fechou int; antes int;'); d := replace(d, a, E'  antes := lia_tarefas_confere();\n' || a); execute replace(d, b, '  fechou := antes + lia_tarefas_confere();');
  end if;
  d := pg_get_functiondef('public.lia_tarefas_confere()'::regprocedure); a := 'left(coalesce(andamento || '' '', '''')';
  if position(a in d) > 0 then execute replace(d, a, 'left(coalesce(case when dono = ''lia'' then andamento || '' '' end, '''')'); end if;
  -- a prova fica atual a cada volta: sem isto a LIA agiria sobre a lista da manhã
  d := pg_get_functiondef('public.lia_tarefas_confere()'::regprocedure); a := 'into vistas from aud_checa(g.id) c;';
  if position('set evidencia = c.evidencia' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_tarefas_confere mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, a || E'\n      update aud_ocorrencias x set evidencia = c.evidencia from aud_checa(g.id) c where x.chave = g.id || '':'' || c.chave and x.situacao <> ''resolvida'' and x.evidencia is distinct from c.evidencia;');
  end if;
  -- telefone repetido só importa se algum dos cadastros ainda pode receber mensagem
  d := pg_get_functiondef('public.lia_achados_calc()'::regprocedure); a := E'group by right(regexp_replace(l.tel,''\\D'','''',''g''), 8) having count(*) > 1)';
  if position('bool_or(l.status not in' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_achados_calc mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, replace(a, 'count(*) > 1)', 'count(*) > 1 and bool_or(l.status not in (''numero-errado'',''sem-whatsapp'',''nao-contatar'',''recusado'',''fora-do-perfil'')))'));
  end if;
end $mig$;
