-- 01 · Permissões: funções internas deixam de ser chamáveis pela internet.
-- Continuam funcionando no agendador (postgres), nos gatilhos e nas Edge Functions (service_role).
-- Não mexe em: vitrine_prestadores (pública), is_admin, is_equipe, dono_pasta_fotos (usadas nas policies).
revoke execute on function public.link_pagamento_auto()          from public, anon, authenticated;
revoke execute on function public.prestadores_do_servico(text)   from public, anon, authenticated;
revoke execute on function public.servicos_do_prestador(text)    from public, anon, authenticated;

-- Funções de gatilho: o gatilho não depende deste EXECUTE.
revoke execute on function public.conversa_cliente_arruma()      from public, anon, authenticated;
revoke execute on function public.email_voltou_tira_lead()       from public, anon, authenticated;
revoke execute on function public.nome_cliente_resposta()        from public, anon, authenticated;
revoke execute on function public.pedido_avisa_cliente()         from public, anon, authenticated;
revoke execute on function public.pedido_cliente_conversa()      from public, anon, authenticated;
revoke execute on function public.pos_atendimento_resposta()     from public, anon, authenticated;

grant execute on function public.link_pagamento_auto()           to service_role;
grant execute on function public.prestadores_do_servico(text)    to service_role;
grant execute on function public.servicos_do_prestador(text)     to service_role;

alter function public.texto_do_modelo(text, text[]) set search_path to 'public';

-- Tabelas internas e cópias de segurança: o RLS já bloqueia; aqui sai também a permissão da tabela.
-- Nenhum dado é apagado.
do $$
declare t text;
begin
  for t in select c.relname from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
             and (c.relname like 'backup\_%' or c.relname in ('leads_categoria_antiga','whatsapp_reenvios','cobranca_robo_livre'))
  loop
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;
