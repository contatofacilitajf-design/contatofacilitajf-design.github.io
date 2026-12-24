-- Testes de a LIA executar demanda, pedido parado e entrega (19). Dados inventados.
\i :raiz/testes/banco/13a_preparo_lia_cuida.sql
create function segmento_robo_confere() returns text language plpgsql as $f$
declare seg text; n int;
begin
  select nullif(trim(valor),'') into seg from config where chave='robo_prioridade_sub';
  if seg is null then return 'sem segmento ou robô parado'; end if;
  select count(*) into n from leads where status='novo' and sub ilike seg || '%';
  if n = 0 then
    update config set valor='nao' where chave='robo_ligado';
    return 'pausado';
  end if;
  return n || ' contatos no segmento';
end $f$;
\i :raiz/supabase/migrations/20261224130100_lia_executa.sql
\i :raiz/supabase/migrations/20261224130100_lia_executa.sql
\i :raiz/supabase/migrations/20261224131500_lia_executa_ordem.sql
\i :raiz/supabase/migrations/20261224131500_lia_executa_ordem.sql
set teste.uid='00000000-0000-0000-0000-000000000001';
update config set valor='15' where chave='robo_limite_dia'; insert into config values ('robo_prioridade_sub',''),('robo_categorias','Casa;Fretes') on conflict (chave) do update set valor=excluded.valor;
insert into leads(id,nome,categoria,sub,tel,tipo,status) select 'm'||n,'M','Casa','montagem de móveis','3298'||(1000000+n),'MEI/individual','novo' from generate_series(1,30) n;
insert into leads(id,nome,categoria,sub,tel,tipo,status) select 'f'||n,'F','Fretes','fretes','3297'||(1000000+n),'MEI/individual','novo' from generate_series(1,30) n;
insert into leads(id,nome,categoria,sub,tel,tipo,status) select 'g'||n,'G','Fotos','fotografia','3296'||(1000000+n),'MEI/individual','novo' from generate_series(1,30) n;
insert into leads(id,nome,categoria,sub,tel,tipo,status) select 'j'||n,'J','Casa','jardinagem','3295'||(1000000+n),'MEI/individual','novo' from generate_series(1,5) n;
insert into envios(id,tipo,etapa,dados,criado) overriding system value values (201,'pedido','feito','{}',now()-interval '9 days'),(202,'pedido','feito','{}',now()-interval '9 days'),(203,'pedido','novo','{}',now()-interval '3 days'),(204,'pedido','feito','{}',now()-interval '9 days'),(205,'pedido','feito','{}',now()-interval '9 days');
insert into lia_pedido_servico(envio_id,servico,subs) values (201,'Montador','{montagem de móveis}'),(202,'Montador','{montagem de móveis}'),(203,'Frete','{mudanças,fretes}'),(204,'Fotógrafo','{fotografia}'),(205,'Jardineiro','{jardinagem}');
select confere('só entra serviço que o robô aborda e com contatos', (select array_agg(servico order by servico) from lia_prioridade_lista())='{Frete,Montador}');
select confere('primeiro quem tem cliente esperando', lia_prioridade_servico(true)='mudou: fretes'); select confere('e grava como escolha dela', (select count(*)=2 from config where chave in ('robo_prioridade_sub','lia_prioridade_sub') and valor='fretes'));
insert into mensagens(lead_id,telefone,direcao,situacao,modelo,texto) select 'f'||n,'x'||n,'enviada','read','fj_abordagem_3','oi' from generate_series(1,3) n; update leads set status='interessado' where id='f1';
select confere('depois passa a vez', lia_prioridade_servico()='mudou: montagem de móveis');
insert into mensagens(lead_id,telefone,direcao,situacao,modelo,texto) select 'm'||n,'y'||n,'enviada','read','fj_abordagem_3','oi' from generate_series(1,12) n;
select confere('no limite do dia não mexe', lia_prioridade_servico()='limite do dia'); select confere('nenhum limite mudou', (select valor='15' from config where chave='robo_limite_dia'));
insert into lia_tarefas(titulo,origem,chave,situacao) values ('Teste de ordem','rotina','achado:demanda:Montador','aberta'); select confere('serviço com tarefa aberta passa na frente', lia_prioridade_servico(true) like '%montagem de móveis'); update lia_tarefas set situacao='cancelada' where titulo='Teste de ordem';
insert into mensagens(telefone,direcao,situacao,modelo,texto) values ('a1','enviada','failed','fj_pedido_lista','[pedido para a lista #203] frete'),('a2','enviada','read','fj_pedido_lista','[pedido #203 · frio] Ana'),('a3','enviada','read','fj_pedido_lista','[pedido #2031 · frio] Ana');
insert into lia_achados(chave,tipo,nivel,titulo,impacto,sugestao,situacao) values ('demanda:Frete','oportunidade','medio','1 pedido de Frete','x','y','aberto'),('saude:pedidos','problema','medio','1 pedido parado','x','y','aberto'),('demanda:Fotógrafo','oportunidade','medio','1 pedido de Fotógrafo','x','y','aberto'),('saude:whatsapp','problema','medio','23% não entregues','x','y','aberto');
update config set valor='25' where chave='divulgacao_limite_dia';
create table ids as select lia_tarefa_criar('1 pedido de Frete') id; alter table ids enable row level security;
create function tt(c text) returns lia_tarefas language sql as $$ select * from lia_tarefas where chave='achado:'||c and situacao='aberta' $$;
select confere('tarefa do achado já nasce com a LIA', (tt('demanda:Frete')).dono='lia' and (tt('demanda:Frete')).andamento like '%3 abordados em fretes e 1 seguiu%');
select confere('criar de novo devolve a mesma', lia_tarefa_criar('1 pedido de Frete')=(select id from ids));
select lia_tarefa_criar('1 pedido parado'); select confere('pedido parado conta os avisos de verdade', (tt('saude:pedidos')).dono='lia' and (tt('saude:pedidos')).andamento like 'Pedido 203 (Frete)%1 chegaram e 1 não%');
select lia_tarefa_criar('1 pedido de Fotógrafo'); select confere('sem contatos ela diz que não consegue abordar', (tt('demanda:Fotógrafo')).dono='espera');
select lia_tarefa_criar('23% não entregues'); select confere('entrega fica com a LIA', (tt('saude:whatsapp')).dono='lia');
select lia_tarefa_criar('Comprar café'); select confere('tarefa comum continua da pessoa', (select dono is null from lia_tarefas where titulo='Comprar café'));
update leads set status='enviada' where id ~ '^[mf]\d'; select confere('acabaram os contatos: tira a prioridade e o robô continua', segmento_robo_confere()='prioridade da LIA retirada'); select confere('robô segue ligado', (select valor='sim' from config where chave='robo_ligado'));
update config set valor='pintura' where chave='robo_prioridade_sub'; select confere('escolha da pessoa vale', lia_prioridade_servico(true)='escolha da pessoa'); select confere('e não é trocada', (select valor='pintura' from config where chave='robo_prioridade_sub')); select confere('e a pausa antiga dela continua', segmento_robo_confere()='pausado'); select confere('robô parou como antes', (select valor='nao' from config where chave='robo_ligado'));
select confere('visitante e equipe não alcançam', not exists(select 1 from pg_proc where proname in ('lia_prioridade_lista','lia_prioridade_servico','lia_demanda_andamento','lia_pedidos_andamento') and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))));
select confere('nenhuma mensagem saiu', not exists(select 1 from net.chamadas));
\i :raiz/supabase/rollback/20261224130100_lia_executa.sql
select confere('volta atrás', not exists(select 1 from cron.job where jobname='lia-prioridade'));
