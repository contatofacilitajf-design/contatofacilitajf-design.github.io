-- Volta atrás da 01: devolve exatamente as permissões que existiam em 22/12/2026.
grant execute on function public.link_pagamento_auto()          to public, anon, authenticated;
grant execute on function public.prestadores_do_servico(text)   to authenticated;
grant execute on function public.servicos_do_prestador(text)    to authenticated;
grant execute on function public.conversa_cliente_arruma()      to public, anon, authenticated;
grant execute on function public.email_voltou_tira_lead()       to public, anon, authenticated;
grant execute on function public.nome_cliente_resposta()        to public, anon, authenticated;
grant execute on function public.pedido_avisa_cliente()         to public, anon, authenticated;
grant execute on function public.pedido_cliente_conversa()      to public, anon, authenticated;
grant execute on function public.pos_atendimento_resposta()     to public, anon, authenticated;
alter function public.texto_do_modelo(text, text[]) reset search_path;
do $$
declare t text;
begin
  for t in select c.relname from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
             and (c.relname like 'backup\_%' or c.relname in ('leads_categoria_antiga','whatsapp_reenvios','cobranca_robo_livre'))
             and c.relname <> 'backup_funil_20261222' -- esta já não tinha permissão antes
  loop
    execute format('grant all on table public.%I to anon, authenticated', t);
  end loop;
end $$;
