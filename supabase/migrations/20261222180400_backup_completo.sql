-- 04 · Backup semanal passa a incluir clientes, contas a pagar, indicações, CRM e outras tabelas que ficavam de fora.
-- ORDEM: publicar antes a Edge Function "backup" desta mesma entrega (ela precisa aceitar as tabelas novas).
-- "config" fica de fora de propósito: guarda chaves secretas.
do $$
declare d text; antes text := '''status_antigo'',''auditoria'']';
  depois text := '''status_antigo'',''auditoria'',
    ''conversa_cliente'',''contas_pagar'',''indicacoes'',''fichas'',''crm_contatos'',''crm_campanhas'',''crm_campanha_contatos'',''crm_interacoes'',
    ''contatos_divulgacao'',''fotos_whatsapp'',''modelos_whatsapp'',''servico_situacoes'',''whatsapp_reenvios'',''cobranca_robo_livre'']';
begin
  d := pg_get_functiondef('public.backup_semanal()'::regprocedure);
  if position('''conversa_cliente''' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, antes, ''))) <> length(antes) then
    raise exception 'backup_semanal mudou desde a auditoria: revisar antes de aplicar';
  end if;
  execute replace(d, antes, depois);
end $$;
