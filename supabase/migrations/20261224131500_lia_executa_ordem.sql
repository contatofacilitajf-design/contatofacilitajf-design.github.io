-- 19b. Primeiro os serviços que têm tarefa aberta com a LIA; os outros entram quando não houver tarefa. Pode rodar de novo.
do $mig$
declare d text := pg_get_functiondef('public.lia_prioridade_servico(boolean)'::regprocedure); a text := 'from lia_prioridade_lista() l order by l.hoje';
begin
  if position('achado:demanda:' in d) = 0 then
    if position(a in d) = 0 then raise exception 'lia_prioridade_servico mudou: revisar antes de aplicar'; end if;
    execute replace(d, a, E'from lia_prioridade_lista() l\n    order by exists (select 1 from lia_tarefas t where t.situacao = ''aberta'' and t.chave = ''achado:demanda:'' || l.servico) desc, l.hoje');
  end if;
end $mig$;
