-- Volta atrás da 07.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.painel_resumo(integer)'::regprocedure);
  d := replace(d, 'ped as (select * from envios where tipo=''pedido'' and apagado_em is null)', 'ped as (select * from envios where tipo=''pedido'')');
  d := replace(d, 'from envios where tipo=''profissional'' and apagado_em is null', 'from envios where tipo=''profissional''');
  execute d;
end $$;
