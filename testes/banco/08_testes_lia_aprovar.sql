-- Testes de aprovar um cartão e a mensagem sair (14). Banco novo, depois de 00 e 01. Dados inventados; nenhuma mensagem sai: o envio é um substituto que só anota.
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
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql
create table antes14 as select proname, md5(prosrc) m from pg_proc where proname in ('lia_auto_fila','lia_auto_painel','lia_auto_ciclo','lia_enviar_inicio');
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql

-- a hora e o dia da semana viram ajustes, para o teste não depender do relógio
do $$ declare d text; begin
  d := pg_get_functiondef('lia_auto_bloqueio()'::regprocedure); execute replace(d, $x$extract(hour from now() at time zone 'America/Sao_Paulo')$x$, $x$current_setting('teste.hora')::int$x$);
  d := pg_get_functiondef('lia_aprovado_bloqueio(text)'::regprocedure); execute replace(d, $x$extract(hour from now() at time zone 'America/Sao_Paulo')$x$, $x$current_setting('teste.hora')::int$x$);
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

create function aprova(k text) returns text language sql as $$ select concat_ws(': ', x->>'situacao', x->>'motivo') from lia_aprovar_envio(k) x $$;
create function saiu() returns int language sql as $$ select count(*)::int from net.chamadas $$;
create function cfg(k text) returns text language sql as $$ select valor from config where chave=k $$;
create function cartao(k text) returns jsonb language sql as $$ select lia_auto_painel()->'cartoes'->k $$;
insert into leads(id,nome,primeiro,categoria,sub,tel,status,assumir,atualizado,temperatura,pag_token,conversa_dados) select 'Q'||g,'NEI','NEI','x','Gesso','3299999005'||g,'interessado',false,now()-interval '8 days',80,'q'||g,'{}' from generate_series(1,3) g;
insert into mensagens(direcao,situacao,telefone,tipo,modelo,texto,criado) values ('enviada','read','32999990012','modelo','fj_cadastro_aprovado','x','2026-01-05 12:28+00');

-- acesso
select confere('visitante não alcança nada; login só o que confere quem é', not exists(select 1 from pg_proc where (proname ~ '^lia_aprova(r|do)_' or proname in ('lia_envia_uma','lia_fila_calc')) and has_function_privilege('anon',oid,'execute')) and (select array_agg(proname::text order by proname) from pg_proc where (proname ~ '^lia_aprova(r|do)_' or proname in ('lia_envia_uma','lia_fila_calc','lia_auto_fila','lia_auto_ciclo')) and has_function_privilege('authenticated',oid,'execute'))=array['lia_aprovar_cancela','lia_aprovar_envio'] and not has_table_privilege('authenticated','lia_espera','select'));
select nega('select lia_aprovar_envio(''interessado_parado:I1'')','sem permissão','sem login não aprova');
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_aprovar_envio(''interessado_parado:I1'')','sem permissão','equipe não aprova'), nega('select lia_aprovar_cancela(''x'')','sem permissão','equipe não tira da fila');
set teste.uid='00000000-0000-0000-0000-000000000001';

-- com o envio automático desligado, aprovar envia; o resto continua parado
select confere('o cartão mostra o texto exato do modelo', cartao('interessado_parado:I1')->>'texto' = 'Oi, Ana! Pedidos de pintura.' and cartao('interessado_parado:I1')->>'motivo' is null);
set role authenticated; select lia_aprovar_envio('interessado_parado:I1'); reset role;
select confere('aprovou, saiu na hora, só para a pessoa certa', saiu()=1 and (select url like '%?acao=teste' and body=jsonb_build_object('tel','32999990001','modelo','fj_retomada','params',jsonb_build_array('Ana','pintura')) from net.chamadas) and (select count(*)=1 from lia_envios where chave='interessado_parado:I1' and situacao='enviando' and pedido_net is not null));
select confere('fica registrado quem aprovou', exists(select 1 from lia_atividades where quem='pessoa' and acao='Aprovou o envio') and exists(select 1 from lia_atividades where quem='lia' and acao='Mensagem aprovada enviada'));
select nega('select lia_aprovar_envio(''interessado_parado:I1'')','%não está mais disponível%','clicar duas vezes não envia duas');
select confere('a rotina não envia o que ninguém aprovou', lia_auto_ciclo()='O envio automático está desligado.' and saiu()=1);

select nega('select lia_enviar_inicio(''interessado_parado:Q1'',''x'')','%Recarregue a página%','a forma antiga de enviar está fechada');
-- o que não pode sair explica o motivo e não envia
select confere('lembrete de pagamento não se repete, e diz quando saiu', aprova('aprovado_sem_pagar:P2')='nao_pode: O lembrete automático de pagamento já cuida deste. O último saiu em 05/01 às 09:28.');
select confere('quem pediu para sair não recebe nem com aprovação', aprova('interessado_parado:I3') like 'nao_pode: Pediu para não receber%');
select confere('fora das 24 horas e com resposta esperando, não', aprova('interessado_parado:I8') like 'nao_pode: A última mensagem é da pessoa%');
select nega('select lia_aprovar_envio(''perfil_revisar:xx'')','%não está mais disponível%','cartão que não existe');
select confere('nada disso saiu', saiu()=1 and not exists(select 1 from lia_espera));

-- dentro das 24 horas a pessoa pode aprovar a resposta, mesmo numa conversa que é dela
insert into mensagens(direcao,situacao,telefone,texto,criado) values ('recebida','recebida','32999990013','quanto é?',now()-interval '1 hour');
select confere('no automático, a conversa da pessoa continua protegida', not exists(select 1 from lia_auto_fila() where chave='aprovado_sem_pagar:P3' and motivo is null));
select confere('aprovada pela pessoa, sai em texto, com o link', aprova('aprovado_sem_pagar:P3')='enviada'); select confere('no caminho de texto livre, com o link dela', (select url like '%acao=enviar_texto' and body->>'tel'='32999990013' and body->>'texto' like '%tok13.%' from net.chamadas order by id desc limit 1));

-- fila
select confere('recebeu há pouco: espera na fila', aprova('aprovado_sem_pagar:P4') like 'na_fila: Recebeu mensagem há pouco%'); select confere('e o cartão mostra que está na fila', (cartao('aprovado_sem_pagar:P4')->>'na_fila')::boolean);
select confere('aprovar de novo não duplica a fila', aprova('aprovado_sem_pagar:P4') like 'na_fila%'); select confere('uma linha só na fila', (select count(*)=1 from lia_espera));
select confere('ainda não chegou a hora', lia_auto_ciclo()='O envio automático está desligado.' and saiu()=2);
update mensagens set criado=criado-interval '3 hours' where telefone='32999990014';
select confere('quando pode, sai sozinha, com o automático desligado', lia_auto_ciclo()='enviada: aprovado_sem_pagar:P4' and saiu()=3); select confere('e sai da fila', (select situacao='enviada' from lia_espera));
set teste.hora='21'; select confere('à noite espera até as 8h', aprova('interessado_parado:Q1')='na_fila: Fora do horário de envio, das 8h às 20h.' and lia_auto_ciclo()='O envio automático está desligado.'); set teste.hora='10';
select lia_aprovar_cancela('interessado_parado:Q1'); select confere('tirar da fila cancela', lia_auto_ciclo()='O envio automático está desligado.' and saiu()=3); select nega('select lia_aprovar_cancela(''interessado_parado:Q1'')','%não está mais na fila%','só tira uma vez');
insert into mensagens(direcao,situacao,telefone,tipo,modelo,texto) select 'enviada','read','3290000'||(1000+g),'modelo','fj_abordagem_3','x' from generate_series(1,19) g;
select confere('limite do número vale para o que é aprovado', aprova('interessado_parado:Q1')='na_fila: O limite de hoje do número acabou.' and saiu()=3);
select confere('resposta dentro das 24 horas não gasta o limite', aprova('perfil_incompleto:F2') like 'na_fila: Recebeu%' and lia_aprovado_bloqueio('texto') is null);
select lia_decidir('perfil_incompleto:F2','adiada'); update mensagens set criado=criado-interval '3 hours' where telefone='32999990022';
select lia_auto_ciclo(); select confere('adiar tira da fila', (select situacao='cancelada' from lia_espera where chave='perfil_incompleto:F2'));
delete from mensagens where telefone like '3290000%';
update config set valor='sim' where chave='lia_pausada'; select confere('LIA pausada segura a fila', lia_auto_ciclo()='O envio automático está desligado.' and saiu()=3); update config set valor='nao' where chave='lia_pausada';
insert into mensagens(direcao,situacao,telefone,texto,criado) values ('recebida','recebida','32999990051','mudei de ideia',now()+interval '1 minute');
select confere('se a pessoa escreveu depois da aprovação, não sai', lia_auto_ciclo()='O envio automático está desligado.' and saiu()=3);
select confere('e o cartão volta para autorizar de novo, já com a resposta das 24 horas', (select situacao='cancelada' from lia_espera where chave='interessado_parado:Q1' order by id desc limit 1) and cartao('interessado_parado:Q1')->>'na_fila'='false');
set teste.hora='21'; select lia_aprovar_envio('interessado_parado:Q3'); update lia_espera set quando=now()-interval '8 days' where chave='interessado_parado:Q3' and situacao='esperando'; select lia_auto_ciclo(); set teste.hora='10'; select confere('aprovação de mais de 7 dias vence', (select situacao='vencida' from lia_espera where chave='interessado_parado:Q3') and saiu()=3);

-- a foto espera a Meta: dá para autorizar antes, com o texto na tela, e ela sai sozinha depois
select confere('o cartão da foto mostra o texto e aceita a autorização', (cartao('perfil_incompleto:F1')->>'pode')::boolean and cartao('perfil_incompleto:F1')->>'texto' like 'Oi, Leo! Aqui é a LIA%foto%' and aprova('perfil_incompleto:F1')='na_fila: Espera a Meta aprovar o modelo desta mensagem.');
select lia_auto_ciclo(); select confere('sem o modelo aprovado, nada sai', saiu()=3 and (cartao('perfil_incompleto:F1')->>'na_fila')::boolean);
update lia_espera set quando=now()-interval '20 days' where chave='perfil_incompleto:F1' and situacao='esperando'; insert into modelos_whatsapp select nome, texto from lia_modelos where nome='fj_pedir_foto';
select lia_auto_ciclo(); select confere('na lista da Meta e ainda pendente, continua esperando', saiu()=3); update lia_modelos set aprovado=true where nome='fj_pedir_foto';
select confere('a Meta aprovou: sai sozinha', lia_auto_ciclo()='enviada: perfil_incompleto:F1'); select confere('com o modelo certo', (select body=jsonb_build_object('tel','32999990021','modelo','fj_pedir_foto','params',jsonb_build_array('Leo')) from net.chamadas order by id desc limit 1));
select confere('o que não é questão de tempo não entra na fila', not lia_pode_esperar('Pediu para não receber mensagens.') and not lia_pode_esperar('A LIA já escreveu sobre isto.') and lia_pode_esperar(null));
set teste.hora='21'; select lia_aprovar_envio('interessado_parado:Q2'); set teste.hora='10'; update lia_espera set texto='outro' where chave='interessado_parado:Q2' and situacao='esperando'; select lia_auto_ciclo();
select confere('texto diferente do autorizado não sai e volta para autorizar', saiu()=4 and (select situacao='cancelada' from lia_espera where chave='interessado_parado:Q2'));

-- com o automático ligado, os dois dividem o mesmo limite
select passa_um_dia(); select lia_auto_ajusta(true,1);
select confere('primeira aprovada sai', aprova('interessado_parado:Q2')='enviada'); select confere('a segunda espera: limite da LIA', aprova('interessado_parado:Q3')='na_fila: O limite de hoje da LIA acabou.' and lia_auto_ciclo()='O limite de hoje da LIA foi atingido.');
select passa_um_dia(); select confere('no dia seguinte a aprovada sai antes das automáticas', lia_auto_ciclo()='enviada: interessado_parado:Q3' and lia_auto_ciclo()='O limite de hoje da LIA foi atingido.');
select confere('nenhuma pessoa recebeu duas vezes', not exists(select 1 from lia_envios group by telefone having count(*)>1));
select nega('delete from lia_espera','não pode excluir','o registro da aprovação não se apaga');
select lia_auto_ajusta(false,5);
\i :raiz/supabase/migrations/20261222220100_lia_envio_automatico.sql
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql
\i :raiz/supabase/rollback/20261222233100_lia_aprovar_envia.sql
select confere('volta atrás devolve o que havia antes', (select count(*)=4 and bool_and(a.m=md5(p.prosrc)) from antes14 a join pg_proc p using (proname)) and not exists(select 1 from pg_proc where proname ~ '^lia_aprova(r|do)_' or proname in ('lia_envia_uma','lia_fila_calc')) and (select count(*)>0 from lia_espera));
