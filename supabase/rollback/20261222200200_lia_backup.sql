-- Volta atrás da 09.
do $$
begin
  execute replace(pg_get_functiondef('public.backup_semanal()'::regprocedure), '''cobranca_robo_livre'',
    ''lia_regras'',''lia_acoes'',''lia_tarefas'',''lia_memoria'',''lia_metas'',''lia_aprovacoes'',''lia_atividades'',''lia_achados'',''lia_relatorios'',''lia_conversa'']', '''cobranca_robo_livre'']');
end $$;
