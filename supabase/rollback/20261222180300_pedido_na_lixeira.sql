-- Volta atrás da 03.
do $$
begin
  execute replace(pg_get_functiondef('public.distribuir_pedidos()'::regprocedure),
    'where v.tipo = ''pedido'' and v.apagado_em is null and v.prestador_id is null', 'where v.tipo = ''pedido'' and v.prestador_id is null');
  execute replace(pg_get_functiondef('public.whatsapp_auto_pedidos()'::regprocedure),
    'where v.tipo=''pedido'' and v.apagado_em is null and coalesce(v.obs,'''')', 'where v.tipo=''pedido'' and coalesce(v.obs,'''')');
end $$;
