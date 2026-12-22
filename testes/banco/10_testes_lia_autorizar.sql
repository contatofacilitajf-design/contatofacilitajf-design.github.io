-- Testes de autorizar os cartões sem mensagem pronta (16). Banco novo, depois de 00 e 01. Dados inventados; nenhuma mensagem sai: o envio é um substituto que só anota.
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
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql
create table antes16 as select md5(prosrc) m from pg_proc where proname='lia_auto_painel';
drop table auditoria; create table auditoria(id bigserial primary key, tabela text, registro text, acao text, mudou jsonb, por uuid, quando timestamptz default clock_timestamp());
alter table envios add lead_id text; alter table prestador_perfil add dias text, add horarios text, add sobre text, add faixa_preco text, add instagram text, add instagram_posts text[] default '{}';
-- o mesmo registro de mudanças que existe em produção
create function audita() returns trigger language plpgsql security definer as $$ declare k text; dif jsonb:='{}'; a jsonb:=to_jsonb(old); d jsonb:=to_jsonb(new); begin
 for k in select jsonb_object_keys(d) loop if k<>'atualizado' and a->k is distinct from d->k then dif:=dif||jsonb_build_object(k,jsonb_build_object('antes',left(coalesce(a->>k,''),300),'depois',left(coalesce(d->>k,''),300))); end if; end loop;
 insert into auditoria(tabela,registro,acao,mudou,por) values (tg_table_name,new.lead_id,'update',dif,auth.uid()); return new; end $$;
create trigger audita after update on prestador_perfil for each row execute function audita();
drop function vitrine_prestadores(); create function vitrine_prestadores() returns table(ref text) language sql stable security definer set search_path to 'public' as $$ select md5(p.lead_id) from prestador_perfil p join leads l on l.id=p.lead_id where p.revisado and l.status in ('nosite','assinou') $$;
\i :raiz/supabase/migrations/20261222235100_lia_autorizar_tudo.sql
\i :raiz/supabase/migrations/20261222235100_lia_autorizar_tudo.sql
insert into leads(id,nome,primeiro,categoria,tel,status,assumir,pag_token) values ('A','ANA','ANA','x','32999990001','nosite',false,'t'),('B','BIA','BIA','x','32999990002','aprovado',false,'t'),('C','CAIO','CAIO','x','32999990003','ficha',false,'t'),('D','DAVI','DAVI','x','32999990004','nao-contatar',false,'t'),('E','EVA','EVA','x','32999990005','aprovado',false,'t'),('F','FABIO','FABIO','x','32999990006','interessado',true,'t');
insert into prestador_perfil(lead_id,nome_exibicao,servicos,bairros,sobre,revisado) values ('A','Ana Silva','Pintura','Centro','Pinto casas.',false),('B','Bia','Gesso','Todos','',false);
insert into envios(tipo,dados,situacao,lead_id) values ('profissional','{"Nome":"caio","Serviços":"Gesso","E-mail":"c@t.invalid","WhatsApp":"32999990003"}','nova','C'),('profissional','{"Nome":"davi"}','nova','D'),('profissional','{"Nome":"eva"}','nova','E');
insert into mensagens(lead_id,telefone,direcao,situacao,texto,criado) values ('F','32999990006','recebida','recebida','Quanto custa?',now()-interval '2 hours');
create function ver(k text) returns jsonb language sql as $$ select lia_auto_painel()->'conferir'->k $$;
create function item(k text, n text) returns jsonb language sql as $$ select i from jsonb_array_elements(ver(k)->'itens') i where i->>'nome'=n $$;

select confere('visitante não alcança nada; login só o que confere quem é', not exists(select 1 from pg_proc where (proname ~ '^lia_(autorizar|conferir|cadastro_impede|perfil_versao)') and has_function_privilege('anon',oid,'execute')) and (select array_agg(proname::text order by proname) from pg_proc where proname ~ '^lia_(autorizar|conferir|cadastro_impede|perfil_versao)' and has_function_privilege('authenticated',oid,'execute'))=array['lia_autorizar','lia_autorizar_volta']);
select nega('select lia_autorizar(''perfil_revisar:A'',''x'')','sem permissão','sem login não autoriza');
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_autorizar(''perfil_revisar:A'',''x'')','sem permissão','equipe não autoriza'), nega('select lia_autorizar_volta(''cadastro_analisar:1'')','sem permissão','equipe não desfaz');
set teste.uid='00000000-0000-0000-0000-000000000001';

-- perfil
select confere('perfil nunca conferido mostra tudo e diz que é novo', (ver('perfil_revisar:A')->>'novo')::boolean and item('perfil_revisar:A','Serviços')->>'valor'='Pintura' and not (item('perfil_revisar:A','Serviços')->>'mudou')::boolean and item('perfil_revisar:A','Dias') is null);
create table v as select ver('perfil_revisar:A')->>'versao' x; update prestador_perfil set sobre='Pinto casas e prédios.' where lead_id='A';
select nega('select lia_autorizar(''perfil_revisar:A'',(select x from v))','O perfil mudou depois%','o que mudou depois da tela não passa sem ser visto'); select confere('e nada foi publicado', not (select revisado from prestador_perfil where lead_id='A'));
set role authenticated; select nega('select lia_conferir()','permission denied%','o login não chama a conferência direto'); select confere('autorizado, está no site', lia_autorizar('perfil_revisar:A', lia_auto_painel()->'conferir'->'perfil_revisar:A'->>'versao')='{"no_site":true,"aviso":"Autorizado. O perfil está no site."}'); reset role;
select confere('publicou e registrou quem', (select revisado from prestador_perfil where lead_id='A') and exists(select 1 from lia_atividades where quem='pessoa' and acao='Autorizou o perfil') and exists(select 1 from auditoria where registro='A' and por='00000000-0000-0000-0000-000000000001' and mudou->'revisado'->>'depois'='true'));
select nega('select lia_autorizar(''perfil_revisar:A'',''x'')','%não está mais disponível%','clicar duas vezes não faz duas');
update prestador_perfil set servicos='Pintura, Textura', bairros='Todos', revisado=false where lead_id='A'; update prestador_perfil set servicos='Pintura, Textura, Gesso', bairros='Centro', foto_url='a/1.jpg', fotos='{a/2.jpg}' where lead_id='A';
select confere('depois da primeira vez, mostra o antes e o agora', item('perfil_revisar:A','Serviços')='{"nome":"Serviços","valor":"Pintura, Textura, Gesso","antes":"Pintura","mudou":true}' and not (ver('perfil_revisar:A')->>'novo')::boolean);
select confere('o que mudou e voltou não conta', not (item('perfil_revisar:A','Bairros')->>'mudou')::boolean and not (item('perfil_revisar:A','Sobre')->>'mudou')::boolean); select confere('fotos novas aparecem', ver('perfil_revisar:A')->'fotos'='["a/1.jpg","a/2.jpg"]' and (ver('perfil_revisar:A')->>'fotos_mudaram')::boolean);
select confere('sem pagar: confere, mas avisa que só entra no site depois', not (ver('perfil_revisar:B')->>'pago')::boolean and lia_autorizar('perfil_revisar:B', ver('perfil_revisar:B')->>'versao')->>'aviso' like '%quando a assinatura for ativada.');
update config set valor='sim' where chave='lia_pausada'; select nega('select lia_autorizar(''perfil_revisar:A'',''x'')','A LIA está pausada%','pausada não autoriza'); update config set valor='nao' where chave='lia_pausada';

-- cadastro
select confere('a ficha mostra o trabalho, não o contato', item('cadastro_analisar:1','Serviços')->>'valor'='Gesso' and item('cadastro_analisar:1','E-mail') is null and (ver('cadastro_analisar:1')->>'manda_link')::boolean);
select nega('select lia_autorizar(''cadastro_analisar:1'',''x'')','A ficha mudou%','ficha diferente da tela não passa'); select nega('select lia_autorizar(''cadastro_analisar:2'', ver(''cadastro_analisar:2'')->>''versao'')','Este contato foi recusado%','quem pediu para sair não é aprovado');
select confere('autorizar devolve quem o robô aprova', lia_autorizar('cadastro_analisar:1', ver('cadastro_analisar:1')->>'versao')->>'aprovar'='C'); select confere('ficha marcada', (select situacao='aprovada' from envios where id=1)); select nega('select lia_autorizar(''cadastro_analisar:1'',''x'')','%não está mais disponível%','uma vez só');
select confere('o robô falhou: a ficha volta', lia_autorizar_volta('cadastro_analisar:1')); select confere('para a lista', (select situacao='nova' from envios where id=1)); update leads set status='aprovado' where id='C'; update envios set situacao='aprovada' where id=1; select confere('já aprovado não volta', not lia_autorizar_volta('cadastro_analisar:1'));
select confere('quem já está aprovado não recebe o link de novo', lia_autorizar('cadastro_analisar:3', ver('cadastro_analisar:3')->>'versao')->'aprovar'='null'::jsonb);

-- conversa
select confere('a conversa mostra a pergunta e se ainda dá para responder', ver('conversa_esperando:F')='{"tipo":"conversa","lead_id":"F","telefone":"32999990006","texto":"Quanto custa?","janela":true}');
update mensagens set criado=criado-interval '1 day'; select confere('fora das 24 horas avisa', not (ver('conversa_esperando:F')->>'janela')::boolean);
select confere('nada aqui envia mensagem', not exists(select 1 from net.chamadas));
\i :raiz/supabase/rollback/20261222235100_lia_autorizar_tudo.sql
select confere('volta atrás devolve o que havia antes', (select a.m=md5(p.prosrc) from antes16 a, pg_proc p where p.proname='lia_auto_painel') and not exists(select 1 from pg_proc where proname ~ '^lia_(autorizar|conferir|cadastro_impede|perfil_versao)'));
