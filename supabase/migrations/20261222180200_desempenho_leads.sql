-- 02 · Alivia o banco: as rotinas de 1 e 2 minutos liam a tabela de contatos inteira a cada vez.
set local lock_timeout = '5s';

create index if not exists leads_vinculo_idx        on public.leads (vinculo)        where vinculo is not null;
create index if not exists leads_conversa_etapa_idx on public.leads (conversa_etapa) where conversa_etapa is not null;
create index if not exists leads_cad_aprovado_idx   on public.leads (situacao_operacional) where situacao_cadastral = 'aprovado';
create index if not exists leads_sub_idx            on public.leads (sub)            where apagado_em is null;

-- escolher_prestadores: mesma regra, mas filtra os aprovados e ativos pelo índice antes de chamar prestador_elegivel.
do $$
declare d text; antes text := 'join public.leads l on public.prestador_elegivel(';
  depois text := 'join public.leads l on l.situacao_cadastral = ''aprovado'' and l.situacao_operacional = ''ativo'' and public.prestador_elegivel(';
begin
  d := pg_get_functiondef('public.escolher_prestadores(bigint,integer)'::regprocedure);
  if position(depois in d) > 0 then return; end if;
  if (length(d) - length(replace(d, antes, ''))) <> length(antes) then
    raise exception 'escolher_prestadores mudou desde a auditoria: revisar antes de aplicar';
  end if;
  execute replace(d, antes, depois);
end $$;
