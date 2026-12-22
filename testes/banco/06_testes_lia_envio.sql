-- Testes do envio automático da LIA (12). Banco novo, depois de 00 e 01. Dados inventados; nenhuma mensagem sai: o envio é um substituto que só anota.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function nega(sql text, erro text, nome text) returns void language plpgsql as $$ begin execute sql; raise exception 'FALHOU: %', nome; exception when others then if sqlerrm not like erro then raise; end if; raise notice 'ok  %', nome; end $$;
alter table envios add situacao text default 'nova', add avaliacao smallint, add avaliacao_texto text;
alter table leads add temperatura int, add assumir_quando timestamptz, add criado timestamptz default now();
alter table mensagens add lead_id text, add modelo text, add texto text, add erro text;
alter table prestador_perfil add foto_url text default '', add fotos text[] not null default '{}', add revisado boolean not null default false, add atualizado timestamptz default now();
drop table historico, pagamentos, faturas, gastos, contas_pagar, crm_campanhas;
create table historico(id bigserial, lead_id text, status text, quando timestamptz default now());
create table pagamentos(id text, lead_id text, valor numeric, teste boolean not null default false, pago_em timestamptz default now());
create table faturas(id bigserial, lead_id text, valor numeric, vencimento date);
create table gastos(id bigserial, data date, descricao text, valor numeric);
create table contas_pagar(id bigserial, valor numeric, pago_em date, cancelada boolean not null default false);
create table crm_campanhas(id uuid primary key default gen_random_uuid(), nome text not null, tipo_publico text not null, categoria text, status text not null default 'rascunho' check (status in ('rascunho','ativa','pausada','concluida')), mensagem_modelo text, atualizada_em timestamptz default now());
create function impede_exclusao() returns trigger language plpgsql as $$ begin raise exception 'não pode excluir'; end $$;
create function segredo_definido(p_chave text) returns boolean language sql stable security definer set search_path to 'public' as $$ select public.is_admin() and exists(select 1 from config where chave = p_chave and length(coalesce(valor,'')) >= 20) $$;
create function salvar_segredo(p_chave text, p_valor text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'só admin'; end if;
  if p_chave not in ('mp_access_token','abacate_api_key','resend_api_key','ig_token') then raise exception 'chave não permitida'; end if;
  if length(coalesce(p_valor,'')) < 20 then raise exception 'valor inválido'; end if;
  insert into config(chave, valor) values (p_chave, p_valor) on conflict (chave) do update set valor = excluded.valor;
end $function$;
create table segredo_antes as select md5(prosrc) m from pg_proc where proname='salvar_segredo';

alter table mensagens add tipo text; alter table leads add criado2 int; alter table net._http_response add content text;
drop table conversa_cliente, modelos_whatsapp; create table conversa_cliente(tel text primary key, nao_contatar boolean not null default false, etapa text, funil_etapa text, dados jsonb default '{}');
create table modelos_whatsapp(nome text primary key, texto text);
insert into modelos_whatsapp values ('fj_recado_pedido','Oi, {{1}}! Seu pedido de {{2}} no bairro {{3}}. Ainda precisa?'),('fj_cadastro_aprovado','Oi, {{1}}! Link: {{2}}'),('fj_retomada','Oi, {{1}}! Pedidos de {{2}}.');
insert into config values ('robo_limite_dia','20'),('robo_ligado','sim'),('robo_provedor','meta'),('robo_hora_inicio','7'),('robo_hora_fim','21'),('robo_campanha_abordagem','fj_abordagem_3'),('link_pagamento_auto','sim'),('chave_interna','segredo-interno') on conflict (chave) do update set valor=excluded.valor;
insert into perfis values ('00000000-0000-0000-0000-000000000001','Adm','a@t.invalid','admin'),('00000000-0000-0000-0000-000000000003','E','e@t.invalid','equipe');

\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222200100_lia_gestao.sql
\i :raiz/supabase/migrations/20261222200245_lia_aprovar_envia.sql
create table sug_antes as select md5(prosrc) m from pg_proc where proname='lia_sugestoes';
\i :raiz/supabase/migrations/20261222220100_lia_envio_automatico.sql
\i :raiz/supabase/migrations/20261222220100_lia_envio_automatico.sql

-- a hora e o dia da semana viram ajustes, para o teste não depender do relógio
do $$ declare d text; begin
  d := pg_get_functiondef('lia_auto_bloqueio()'::regprocedure); execute replace(d, $x$extract(hour from now() at time zone 'America/Sao_Paulo')$x$, $x$current_setting('teste.hora')::int$x$);
  d := pg_get_functiondef('lia_auto_ciclo()'::regprocedure); execute replace(d, $x$extract(dow from now() at time zone 'America/Sao_Paulo')$x$, $x$current_setting('teste.dow')::int$x$);
end $$;
set teste.hora='10'; set teste.dow='2';
create function motivo(k text) returns text language sql as $$ select coalesce((select coalesce(motivo,'PODE') from lia_auto_fila() where chave=k),'FORA DA LISTA') $$;
create function passa_um_dia() returns void language sql as $$ update lia_envios set dia = dia - 1, criado = criado - interval '1 day'; update mensagens set criado = criado - interval '1 day' $$;

-- pessoas: cada uma testa uma regra
insert into leads(id,nome,primeiro,categoria,sub,tel,status,assumir,atualizado,temperatura,pag_token,conversa_dados) values
 ('I1','ANA','ANA','x','Pintura','32999990001','interessado',false,now()-interval '9 days',80,'t1','{}'),('I2','BIA','BIA','x','Gesso','32999990002','interessado',false,now()-interval '8 days',80,'t2','{}'),
 ('I3','CAIO','CAIO','x','Gesso','32999990003','interessado',false,now()-interval '8 days',80,'t3','{}'),('I4','DAVI','DAVI','x','Gesso','32999990004','interessado',false,now()-interval '8 days',80,'t4','{}'),
 ('I5','EVA','EVA','x','Gesso','32999990005','interessado',false,now()-interval '8 days',80,'t5','{}'),('cli-6','FABIO','FABIO','x','','32999990006','interessado',false,now()-interval '8 days',80,'t6','{}'),
 ('I7','FIXO','FIXO','x','Gesso','3232150000','interessado',false,now()-interval '8 days',80,'t7','{}'),('I8','GIL','GIL','x','Gesso','32999990008','interessado',false,now()-interval '7 days',80,'t8','{}'),
 ('P1','HUGO','HUGO','x','Gesso','32999990011','aprovado',false,now()-interval '9 days',null,'tok11','{"auto_link":2}'),('P2','IVO','IVO','x','Gesso','32999990012','aprovado',false,now()-interval '9 days',null,'tok12','{"auto_link":1}'),
 ('P3','JOAO','JOAO','x','Gesso','32999990013','aprovado',true,now()-interval '9 days',null,'tok13','{"auto_link":2}'),('P4','KARLA','KARLA','x','Gesso','32999990014','aprovado',false,now()-interval '9 days',null,'tok14','{"auto_link":2}'),
 ('F1','LEO','LEO','x','Gesso','32999990021','nosite',false,now()-interval '9 days',null,'t21','{}'),('F2','MEL','MEL','x','Gesso','32999990022','nosite',false,now()-interval '9 days',null,'t22','{}'),('Z','SAIU','S','x','','32999990005','nao-contatar',false,now(),null,null,'{}');
insert into envios(tipo,dados,etapa,criado) values ('pedido','{"Serviço":"Frete","Bairro":"Centro","Nome":"zeca lima","WhatsApp":"(32) 99999-0031"}','novo',now()-interval '1 day'),('pedido','{"Serviço":"Poda","Nome":".","WhatsApp":"32999990032"}','sem_prestador',now()-interval '1 day');
insert into conversa_cliente(tel,nao_contatar) values ('32999990003',true);
insert into mensagens(direcao,situacao,telefone,tipo,modelo,texto,criado) values
 ('enviada','read','32999990001','modelo','fj_abordagem_3','x',now()-interval '9 days'),('recebida','recebida','32999990001',null,null,'quero',now()-interval '9 days'),('enviada','read','32999990001','texto',null,'x',now()-interval '8 days'),
 ('enviada','read','32999990002','texto',null,'x',now()-interval '2 days'),
 ('enviada','read','32999990004','modelo','fj_retomada','x',now()-interval '90 days'),
 ('recebida','recebida','32999990008',null,null,'oi?',now()-interval '6 days'),
 ('enviada','read','32999990011','modelo','fj_a','x',now()-interval '12 days'),('enviada','read','32999990011','modelo','fj_b','x',now()-interval '10 days'),('enviada','delivered','32999990011','modelo','fj_c','x',now()-interval '6 days'),
 ('recebida','recebida','32999990014',null,null,'vou ver',now()-interval '10 hours'),('enviada','read','32999990014','texto',null,'ok',now()-interval '4 hours'),
 ('recebida','recebida','32999990022',null,null,'ok',now()-interval '5 hours'),('enviada','read','32999990022','texto',null,'ok',now()-interval '4 hours'),
 ('recebida','recebida','32999990032',null,null,'Ainda não',now()-interval '8 hours'),('enviada','read','32999990032','texto',null,'ok',now()-interval '4 hours'),
 ('enviada','failed','32999990031','modelo','fj_recado_pedido','x',now()-interval '1 day');

-- entra desligada
select confere('nasce desligada e não envia', lia_auto_ciclo()='O envio automático está desligado.' and not exists(select 1 from net.chamadas) and not exists(select 1 from lia_envios));
select confere('rotina a cada 15 minutos', (select count(*)=1 from cron.job where jobname='lia-envios'));
-- quem pode e quem não pode
select confere('pedido fora das 24 horas usa o modelo aprovado', x.via='modelo' and x.modelo='fj_recado_pedido' and x.params=array['Zeca','frete','Centro'] and x.texto='Oi, Zeca! Seu pedido de frete no bairro Centro. Ainda precisa?' and x.motivo is null) from lia_auto_fila() x where chave='pedido_sem_profissional:1';
select confere('pedido dentro das 24 horas vai em texto livre', x.via='texto' and x.modelo is null and x.params='{}' and x.texto like 'Oi! Aqui é da Facilita JF.%' and x.motivo is null) from lia_auto_fila() x where chave='pedido_sem_profissional:2';
select confere('nome inválido não aparece', (select ps from (select params ps from lia_auto_fila() where chave='pedido_sem_profissional:1') q)[1]='Zeca');
select confere('interessado parado pode', motivo('interessado_parado:I1')='PODE');
select confere('mensagem há menos de 3 dias espera', motivo('interessado_parado:I2') like 'Recebeu mensagem há pouco%');
select confere('cliente que pediu para parar não recebe', motivo('interessado_parado:I3')='Pediu para não receber mensagens.');
select confere('"última mensagem" só vai uma vez na vida', motivo('interessado_parado:I4')='Já recebeu esta mesma mensagem.');
select confere('outro cadastro do mesmo telefone que saiu também barra', motivo('interessado_parado:I5')='Pediu para não receber mensagens.');
select confere('cliente não recebe mensagem de prestador', motivo('interessado_parado:cli-6')='FORA DA LISTA');
select confere('telefone fixo não recebe', motivo('interessado_parado:I7') like 'O telefone%');
select confere('quem escreveu por último espera uma pessoa', motivo('interessado_parado:I8') like 'A última mensagem é da pessoa%');
select confere('3 modelos sem resposta: não insiste', motivo('aprovado_sem_pagar:P1') like 'Recebeu 3 mensagens%');
select confere('não repete o lembrete que já existe', motivo('aprovado_sem_pagar:P2') like 'O lembrete automático%');
select confere('conversa assumida é da pessoa', motivo('aprovado_sem_pagar:P3')='Você está cuidando desta conversa.');
select confere('dentro das 24 horas, espera 6 horas da última mensagem', motivo('aprovado_sem_pagar:P4') like 'Recebeu mensagem há pouco%');
update mensagens set criado=criado-interval '3 hours' where telefone='32999990014'; select confere('depois disso o lembrete vai em texto, com o link certo e sem prometer pedidos', x.motivo is null and x.via='texto' and x.texto like '%/pagar/?t=tok14.%' and x.texto like '%não garante pedidos%') from lia_auto_fila() x where chave='aprovado_sem_pagar:P4'; update mensagens set criado=criado+interval '3 hours' where telefone='32999990014';
select confere('foto sem modelo aprovado não sai fora das 24 horas', motivo('perfil_incompleto:F1') = 'Espera a Meta aprovar o modelo desta mensagem.');
insert into mensagens(direcao,telefone,texto,criado) values ('recebida','32999990001','NÃO QUERO RECEBER mais',now()-interval '20 days'); select confere('pedido antigo de saída, por texto, também vale', motivo('interessado_parado:I1')='Pediu para não receber mensagens.'); delete from mensagens where texto like 'NÃO QUERO%';
select confere('tipos delicados não entram', not exists(select 1 from lia_auto_fila() where tipo in ('avaliacao_baixa','conversa_esperando','cadastro_analisar','perfil_revisar')));
select confere('ninguém recebe promessa', not exists(select 1 from lia_auto_fila() where via='texto' and lia_promete(texto)));

-- acesso
select confere('visitante não alcança nada', not exists(select 1 from pg_proc where proname like 'lia\_auto%' and has_function_privilege('anon',oid,'execute')) and not has_table_privilege('authenticated','lia_envios','select') and not has_table_privilege('anon','lia_envios','select'));
select confere('login só alcança as 3 que conferem quem é', (select array_agg(proname::text order by proname) from pg_proc where proname like 'lia\_auto%' and has_function_privilege('authenticated',oid,'execute'))=array['lia_auto_ajusta','lia_auto_painel','lia_auto_tipo']);
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_auto_painel()','sem permissão','equipe não vê'), nega('select lia_auto_ajusta(true,5)','sem permissão','equipe não liga'), nega('select lia_auto_tipo(''perfil_incompleto'',false)','sem permissão','equipe não muda');
set teste.uid='00000000-0000-0000-0000-000000000001'; set role authenticated;

-- ligar empresta do robô; o total não cresce
select nega('select lia_auto_ajusta(true,0)','%de 1 a 20%','limite mínimo'), nega('select lia_auto_ajusta(true,21)','%de 1 a 20%','limite máximo');
select lia_auto_ajusta(true,5); reset role;
create function cfg(k text) returns text language sql as $$ select valor from config where chave=k $$;
select confere('5 da LIA + 15 do robô = 20', cfg('robo_limite_dia')='15' and cfg('lia_auto_reserva')='5' and lia_auto_painel()->>'total'='20');
select lia_auto_ajusta(true,8); select confere('mudar o limite refaz a conta', cfg('robo_limite_dia')='12' and lia_auto_painel()->>'total'='20'); select lia_auto_ajusta(false,8); select confere('desligar devolve ao robô', cfg('robo_limite_dia')='20' and cfg('lia_auto_reserva')='0'); select lia_auto_ajusta(true,3);
-- travas
set teste.hora='7'; select confere('antes das 8h não envia', lia_auto_ciclo()='Fora do horário de envio.'); set teste.hora='20'; select confere('depois das 20h não envia', lia_auto_ciclo()='Fora do horário de envio.'); set teste.hora='10';
update config set valor='nao' where chave='robo_ligado'; select confere('robô pausado segura a LIA', lia_auto_ciclo() like 'O robô%pausado%'); update config set valor='sim' where chave='robo_ligado';
update config set valor='sim' where chave='lia_pausada'; select confere('LIA pausada não envia', lia_auto_ciclo()='A LIA está pausada.'); update config set valor='nao' where chave='lia_pausada';
insert into mensagens(direcao,situacao,telefone,tipo,modelo,texto) select 'enviada','read','3290000'||(1000+g),'modelo','fj_abordagem_3','x' from generate_series(1,20) g; select confere('soma com o robô: 20 já saíram, a LIA espera', lia_auto_ciclo() like 'O limite de hoje, somado%'); delete from mensagens where telefone like '3290000%';
select confere('nada saiu até aqui', not exists(select 1 from net.chamadas));

-- envio
select confere('urgente sai primeiro', lia_auto_ciclo() like 'enviada: pedido_sem_profissional:%');
select confere('uma por rodada', (select count(*)=1 from net.chamadas) and (select count(*)=1 from lia_envios));
select confere('modelo vai pelo mesmo caminho do robô', (select url like '%/robo-whatsapp?acao=teste' and body=jsonb_build_object('tel','32999990031','modelo','fj_recado_pedido','params',jsonb_build_array('Zeca','frete','Centro')) from net.chamadas order by id limit 1));
select confere('rodada seguinte não repete a pessoa', lia_auto_ciclo()='enviada: pedido_sem_profissional:2');
select confere('texto livre, sem marcar a conversa como sua', (select url like '%acao=enviar_texto' and body->>'tel'='32999990032' and not body ? 'lead_id' from net.chamadas order by id desc limit 1));
select confere('a chave não fica no registro', not exists(select 1 from lia_envios where to_jsonb(lia_envios)::text like '%segredo-interno%'));
select nega('insert into lia_envios(chave,tipo,alvo_tipo,alvo_id,titulo,telefone,via,texto) values (''outra'',''interessado_parado'',''lead'',''x'',''t'',''32999990031'',''texto'',''oi'')','%lia_envios_tel_dia_uq%','o banco não aceita duas no mesmo dia para a mesma pessoa');
-- respostas do robô
insert into net._http_response(id,status_code,content) select pedido_net,200,'{"ok":true}' from lia_envios where alvo_id='1'; insert into net._http_response(id,status_code,content) select pedido_net,200,'{"ok":false,"erro":"janela fechada"}' from lia_envios where alvo_id='2';
insert into mensagens(direcao,situacao,telefone,tipo,modelo,texto) values ('enviada','delivered','32999990031','modelo','fj_recado_pedido','[fj_recado_pedido] Zeca');
select lia_auto_confere();
select confere('confirma o que saiu e liga à mensagem', (select situacao='enviada' and mensagem_id is not null from lia_envios where alvo_id='1'));
select confere('falha fica registrada, com o motivo', (select situacao='falhou' and erro='janela fechada' from lia_envios where alvo_id='2') and exists(select 1 from lia_atividades where not ok and acao='Mensagem automática não saiu'));
select confere('quem falhou não recebe de novo sozinho', motivo('pedido_sem_profissional:2') like '%não foi entregue%');
select confere('pedido já avisado continua na lista até ter profissional', motivo('pedido_sem_profissional:1')='A LIA já escreveu sobre isto.');
select confere('domingo só o urgente', set_config('teste.dow','0',false)='0' and lia_auto_ciclo()='nada para enviar'); set teste.dow='2';
select confere('interessado recebe a retomada', lia_auto_ciclo()='enviada: interessado_parado:I1' and motivo('interessado_parado:I1')='FORA DA LISTA');
select confere('limite do dia', lia_auto_ciclo()='O limite de hoje da LIA foi atingido.' and (select count(*)=3 from net.chamadas));
update lia_envios set criado=criado-interval '20 minutes' where alvo_id='I1'; select lia_auto_confere(); select confere('sem confirmação não repete', (select situacao='incerta' from lia_envios where alvo_id='I1') and motivo('interessado_parado:I1')='FORA DA LISTA');
-- resultado
insert into mensagens(direcao,telefone,texto,criado) values ('recebida','32999990031','sim',now()+interval '1 minute'); update envios set etapa='avisado' where id=1;
select confere('mostra que respondeu e resolveu', exists(select 1 from jsonb_array_elements(lia_auto_painel()->'envios') e where e->>'titulo' like '%Frete%' and (e->>'respondeu')::boolean and (e->>'resolveu')::boolean and e->>'situacao'='entregue'));
-- entrega ruim para sozinha
select passa_um_dia(); insert into lia_envios(chave,tipo,alvo_tipo,alvo_id,titulo,telefone,via,texto,situacao) select 'x'||g,'interessado_parado','lead','x'||g,'t','3291111000'||g,'texto','oi','falhou' from generate_series(1,2) g; update lia_envios set dia=dia-1, criado=criado-interval '1 day' where chave like 'x_';
select confere('3 falhas em 10 param a LIA', lia_auto_ciclo() like '3 das últimas%'); 
update lia_envios set criado=criado-interval '4 days' where situacao='falhou'; select confere('e ela volta depois de 3 dias', lia_auto_bloqueio() is null);
-- a pessoa manda
select lia_auto_tipo('perfil_incompleto',false); select confere('tipo desligado sai do automático', motivo('perfil_incompleto:F2')='FORA DA LISTA' and exists(select 1 from lia_sugestoes() where chave='perfil_incompleto:F2')); select nega('select lia_auto_tipo(''avaliacao_baixa'',true)','%sempre com uma pessoa%','nota baixa nunca fica automática');
select lia_decidir('interessado_parado:I2','dispensada'); update mensagens set criado=criado-interval '5 days' where telefone='32999990002'; select confere('dispensado pela pessoa não recebe', motivo('interessado_parado:I2')='FORA DA LISTA');
select nega('delete from lia_envios','não pode excluir','o registro não se apaga');
\i :raiz/supabase/rollback/20261222220100_lia_envio_automatico.sql
select confere('volta atrás devolve o limite ao robô, para a rotina e guarda o registro', cfg('robo_limite_dia')='20' and not exists(select 1 from cron.job where jobname='lia-envios') and (select count(*)>0 from lia_envios) and not exists(select 1 from pg_proc where proname like 'lia\_auto%') and (select md5(prosrc) from pg_proc where proname='lia_sugestoes')=(select m from sug_antes));
