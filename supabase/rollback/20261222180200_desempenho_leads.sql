-- Volta atrás da 02.
do $$
declare d text; antes text := 'join public.leads l on public.prestador_elegivel(';
  depois text := 'join public.leads l on l.situacao_cadastral = ''aprovado'' and l.situacao_operacional = ''ativo'' and public.prestador_elegivel(';
begin
  d := pg_get_functiondef('public.escolher_prestadores(bigint,integer)'::regprocedure);
  if position(depois in d) = 0 then return; end if;
  execute replace(d, depois, antes);
end $$;
drop index if exists public.leads_vinculo_idx;
drop index if exists public.leads_conversa_etapa_idx;
drop index if exists public.leads_cad_aprovado_idx;
drop index if exists public.leads_sub_idx;
