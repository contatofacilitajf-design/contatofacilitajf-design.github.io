-- 03 · Pedido que está na lixeira não é mais oferecido a prestador.
do $$
declare d text; antes text; depois text;
begin
  d := pg_get_functiondef('public.distribuir_pedidos()'::regprocedure);
  antes := 'where v.tipo = ''pedido'' and v.prestador_id is null';
  depois := 'where v.tipo = ''pedido'' and v.apagado_em is null and v.prestador_id is null';
  if position(depois in d) = 0 then
    if (length(d) - length(replace(d, antes, ''))) <> length(antes) then
      raise exception 'distribuir_pedidos mudou desde a auditoria: revisar antes de aplicar';
    end if;
    execute replace(d, antes, depois);
  end if;

  d := pg_get_functiondef('public.whatsapp_auto_pedidos()'::regprocedure);
  antes := 'where v.tipo=''pedido'' and coalesce(v.obs,'''')';
  depois := 'where v.tipo=''pedido'' and v.apagado_em is null and coalesce(v.obs,'''')';
  if position(depois in d) = 0 then
    if (length(d) - length(replace(d, antes, ''))) <> length(antes) then
      raise exception 'whatsapp_auto_pedidos mudou desde a auditoria: revisar antes de aplicar';
    end if;
    execute replace(d, antes, depois);
  end if;
end $$;
