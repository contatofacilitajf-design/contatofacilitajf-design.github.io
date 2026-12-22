-- Testes do crescimento da LIA (13). Banco novo, depois de 00 e 01. Dados inventados; nenhuma mensagem sai: o envio é um substituto que só anota.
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
create table antes13 as select proname, md5(prosrc) m from pg_proc where proname in ('lia_sugestoes','lia_auto_fila','lia_auto_painel');
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql

insert into leads(id,nome,primeiro,categoria,sub,tel,bairro,status,vinculo,situacao_cadastral,situacao_operacional,atualizado) values ('A','Ana','Ana','x','Eletricista','32999990001','São Pedro','nosite','pagante','aprovado','ativo',now()),
 ('N1','N','N','x','Encanador','32999990002','Sao Pedro','novo',null,null,null,now()),('N2','N','N','x','Encanador','32999990003','Centro','novo',null,null,null,now());
insert into prestador_perfil(lead_id,servicos,bairros) values ('A','Eletricista','Centro e São Mateus');
insert into envios(tipo,dados,etapa,criado,apagado_em) values ('pedido','{"Serviço":"Encanador","Bairro":"São Pedro","WhatsApp":"32988880009"}','novo',now()-interval '9 days',null),('pedido','{"Serviço":"Encanador","Bairro":"sao  pedro"}','sem_prestador',now()-interval '9 days',null),
 ('pedido','{"Serviço":"Eletricista","Bairro":"Centro"}','feito',now()-interval '9 days',null),('pedido','{"Serviço":"Eletricista","Bairro":"Benfica"}','avisado',now()-interval '9 days',null),('pedido','{"Serviço":"Eletricista","Bairro":"Benfica"}','avisado',now()-interval '9 days',null),
 ('pedido','{"Serviço":"Gesso"}','novo',now()-interval '9 days',null),('pedido','{"Serviço":"Gesso","Bairro":"Centro"}','novo',now()-interval '200 days',null),('pedido','{"Serviço":"Gesso","Bairro":"Grama"}','novo',now(),now());
select confere('bairro com e sem acento é o mesmo', (select pedidos=2 and parados=2 from lia_radar() where servico='Encanador') and (select count(*)=1 from lia_radar() where servico='Encanador'));
select confere('sem prestador, com contatos no bairro: captar ali', (select ativos=0 and na_base=2 and na_base_bairro=1 and acao like '%1 contato(s) novo(s) nesse bairro%' from lia_radar() where servico='Encanador'));
select confere('cobertura do perfil conta', (select ativos_no_bairro=1 and acao like 'Procura atendida%' from lia_radar() where bairro='Centro' and servico='Eletricista'));
select confere('procura sem prestador que atenda o bairro', (select ativos=1 and ativos_no_bairro=0 and acao like 'Captar mais um%' from lia_radar() where bairro='Benfica'));
select confere('sem bairro não inventa', (select bairro='Não informado' and na_base_bairro=0 and acao='Procurar prestadores fora da base.' from lia_radar() where servico='Gesso'));
select confere('lixeira e pedido velho não entram; parado vem primeiro', (select count(*)=4 from lia_radar()) and (select servico='Encanador' from lia_radar() limit 1));

insert into conversa_cliente(tel,etapa,dados,nao_contatar) values ('32988880001','bairro','{"servico":"Faxina"}',false),('32988880002','autoriza','{"servico":"Frete"}',false),('32988880003','nome','{}',true),('32988880004','feito','{}',false),('32988880005','tipo','{}',false),('32988880006','tipo','{}',false),('32988880009','tipo','{}',false);
insert into mensagens(direcao,situacao,telefone,tipo,texto,criado) select d,'read','3298888000'||n,'texto','oi',now()-q from (values ('recebida',1,interval '9 hours'),('enviada',1,interval '8 hours'),('recebida',2,interval '3 days'),('enviada',2,interval '3 days'),('recebida',3,interval '9 hours'),('recebida',4,interval '9 hours'),('recebida',5,interval '10 minutes'),('recebida',6,interval '30 days'),('recebida',9,interval '8 days')) v(d,n,q);
select confere('só quem parou de verdade: nem quem saiu, terminou, está conversando, é antigo ou já fez pedido', (select array_agg(alvo_id order by alvo_id) from lia_sugestoes() where tipo='pedido_incompleto')=array['32988880001','32988880002']);
select confere('a retomada nasce sem envio automático', not exists(select 1 from lia_auto_fila() where tipo='pedido_incompleto'));
select nega('select lia_radar_ver()','sem permissão','sem login não vê o radar'), nega('select lia_recuperacao()','sem permissão','nem a recuperação'), nega('select lia_desistencia(''pedido_incompleto:32988880002'',''preco'')','sem permissão','nem registra motivo');
select confere('visitante não executa nada', not exists(select 1 from pg_proc where proname like 'lia\_%' and has_function_privilege('anon',oid,'execute')));
set teste.uid='00000000-0000-0000-0000-000000000001'; set role authenticated;
select lia_auto_tipo('pedido_incompleto',true); reset role;
select confere('ligada, dentro das 24 horas pode, em texto', (select motivo is null and via='texto' and telefone='32988880001' and texto like '%pedido de faxina ficou pela metade%' from lia_auto_fila() where alvo_id='32988880001'));
select confere('fora das 24 horas não há modelo aprovado', (select motivo = 'Espera a Meta aprovar o modelo desta mensagem.' from lia_auto_fila() where alvo_id='32988880002'));
update conversa_cliente set dados='{}' where tel='32988880002'; select confere('sem o serviço, o robô não continuaria: não manda o modelo', (select motivo like 'O cliente não chegou a dizer%' from lia_auto_fila() where alvo_id='32988880002')); update conversa_cliente set dados='{"servico":"Frete"}' where tel='32988880002';
set role authenticated; select nega('select lia_desistencia(''pedido_incompleto:32988880002'',''xingou'')','motivo inválido','motivo fora da lista'), nega('select lia_desistencia(''interessado_parado:X'',''preco'')','%só para pedido%','só para pedido');
select lia_desistencia('pedido_incompleto:32988880002','preco'); select confere('motivo guardado e fora da lista', lia_recuperacao()='{"parados":1,"motivos":[{"motivo":"preco","vezes":1}]}'); select confere('radar abre na tela', jsonb_array_length(lia_radar_ver())=4 and lia_auto_painel() ? 'fila');
reset role;
\i :raiz/supabase/rollback/20261222230100_lia_crescimento.sql
select confere('volta atrás devolve as funções', not exists(select 1 from antes13 a join pg_proc p using(proname) where md5(p.prosrc)<>a.m) and not exists(select 1 from pg_proc where proname like 'lia_radar%') and (select count(*)=1 from lia_acoes where motivo='preco'));
