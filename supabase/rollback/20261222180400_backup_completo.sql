-- Volta atrás da 04.
do $$
begin
  execute replace(pg_get_functiondef('public.backup_semanal()'::regprocedure), '''status_antigo'',''auditoria'',
    ''conversa_cliente'',''contas_pagar'',''indicacoes'',''fichas'',''crm_contatos'',''crm_campanhas'',''crm_campanha_contatos'',''crm_interacoes'',
    ''contatos_divulgacao'',''fotos_whatsapp'',''modelos_whatsapp'',''servico_situacoes'',''whatsapp_reenvios'',''cobranca_robo_livre'']', '''status_antigo'',''auditoria'']');
end $$;
