-- 07 · Indicadores do painel deixam de contar pedidos e cadastros que estão na lixeira.
do $$
declare d text; par text[]; pares text[][] := array[
  ['ped as (select * from envios where tipo=''pedido'')', 'ped as (select * from envios where tipo=''pedido'' and apagado_em is null)', '1'],
  ['from envios where tipo=''profissional'' and', 'from envios where tipo=''profissional'' and apagado_em is null and', '3'],
  ['from envios where tipo=''profissional'' order', 'from envios where tipo=''profissional'' and apagado_em is null order', '1']];
begin
  d := pg_get_functiondef('public.painel_resumo(integer)'::regprocedure);
  if position(pares[1][2] in d) > 0 then return; end if;
  foreach par slice 1 in array pares loop
    if (length(d) - length(replace(d, par[1], ''))) <> length(par[1]) * par[3]::int then
      raise exception 'painel_resumo mudou desde a auditoria: revisar antes de aplicar';
    end if;
    d := replace(d, par[1], par[2]);
  end loop;
  execute d;
end $$;
