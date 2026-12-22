-- 09 · O backup semanal passa a guardar o que a LIA registrou (decisões, tarefas, memória, metas, aprovações, conversas).
-- ORDEM: publicar antes a Edge Function "backup" desta mesma entrega e aplicar depois da 08.
do $$
declare d text := pg_get_functiondef('public.backup_semanal()'::regprocedure); antes text := '''cobranca_robo_livre'']';
  depois text := '''cobranca_robo_livre'',
    ''lia_regras'',''lia_acoes'',''lia_tarefas'',''lia_memoria'',''lia_metas'',''lia_aprovacoes'',''lia_atividades'',''lia_achados'',''lia_relatorios'',''lia_conversa'']';
begin
  if position('''lia_regras''' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, antes, ''))) <> length(antes) then raise exception 'backup_semanal mudou desde a auditoria: revisar antes de aplicar'; end if;
  execute replace(d, antes, depois);
end $$;
