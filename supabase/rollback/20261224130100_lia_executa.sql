-- Volta atrás da 19: para de dar prioridade. Para as funções voltarem ao texto antigo, rode de novo a 18 e a 18b depois deste arquivo.
select cron.unschedule('lia-prioridade');
update config set valor = '' where chave = 'robo_prioridade_sub' and valor = (select valor from config where chave = 'lia_prioridade_sub');
update config set valor = '' where chave = 'lia_prioridade_sub';
do $$ declare d text; begin
  d := pg_get_functiondef('public.lia_tarefa_criar(text,text,integer,date,text)'::regprocedure);
  execute regexp_replace(d, '\n  if exists \(select 1 from lia_achados h [^\n]*perform public\.lia_cuidar\(\); end if;', '');
end $$;
