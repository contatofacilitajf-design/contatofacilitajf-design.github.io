-- Testes do que a LIA não soube responder (17). Banco novo, depois de 00 e 01. Dados inventados.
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
create table if not exists faq(id bigserial, resposta text); alter table faq add if not exists prioridade int default 0, add if not exists ativo boolean default true;
alter table leads add if not exists assumir_motivo text; alter table envios add if not exists lead_id text;
create function texto_enviado(m mensagens) returns text language sql stable as $$ select null::text $$;
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
\i :raiz/supabase/migrations/20261222234100_lia_responde.sql
create table antes17 as select md5(prosrc) m from pg_proc where proname='lia_auto_painel';
\i :raiz/supabase/migrations/20261223000100_lia_perguntas.sql
\i :raiz/supabase/migrations/20261223000100_lia_perguntas.sql
insert into leads(id,nome,primeiro,categoria,tel,status,assumir,assumir_motivo,assumir_quando) select 'P'||n,'P'||n,'P'||n,'x','3298887000'||n,case n when 4 then 'nao-contatar' else 'interessado' end,n=3,case n when 3 then 'Você está conversando' end,now() from generate_series(1,8) n;
insert into mensagens(lead_id,telefone,direcao,situacao,texto) select 'P'||n,'3298887000'||n,'recebida','recebida',case n when 7 then null when 2 then 'Atende em Matias? meu zap é 32999991234' else 'Vocês dão nota fiscal?' end from generate_series(1,8) n;
insert into lia_rascunhos(telefone,lead_id,mensagem_id,situacao,motivo,criado) select m.telefone,m.lead_id,m.id,case m.lead_id when 'P5' then 'pronto' else 'humano' end,'Não sei.',now()-interval '1 minute' from mensagens m where m.lead_id like 'P%' order by m.id;
insert into lia_rascunhos(telefone,lead_id,mensagem_id,situacao) select telefone,lead_id,id,'pronto' from mensagens where lead_id='P6'; -- a conversa seguiu
create function perg(l text) returns jsonb language sql as $$ select x from jsonb_array_elements(lia_auto_painel()->'perguntas') x where x->>'lead_id'=l $$;
create function rid(l text) returns bigint language sql as $$ select min(id) from lia_rascunhos where lead_id=l $$;
select confere('visitante não alcança nada', not exists(select 1 from pg_proc where proname like 'lia_pergunta%' and has_function_privilege('anon',oid,'execute')) and not has_function_privilege('authenticated','lia_perguntas()','execute'));
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_pergunta_fecha(rid(''P1''),''oi'',true)','sem permissão','equipe não ensina a LIA');
set teste.uid='00000000-0000-0000-0000-000000000001';
select confere('só o que ficou sem resposta aparece', (select array_agg(x->>'lead_id' order by x->>'lead_id') from jsonb_array_elements(lia_auto_painel()->'perguntas') x)='{P1,P2,P7,P8}');
select confere('sem dado pessoal na pergunta', perg('P2')->>'pergunta' not like '%99999%' and (perg('P1')->>'janela')::boolean);
select confere('responde e aprende', lia_pergunta_fecha(rid('P1'),'Depende do profissional. Combine a nota antes do serviço.',true)->>'aprendeu'='true'); select confere('e guarda na memória que o WhatsApp usa', exists(select 1 from lia_memoria where ativa and tema='regra' and texto like '%Vocês dão nota fiscal?%Combine a nota%'));
select confere('sai da lista', perg('P1') is null); select nega('select lia_pergunta_fecha(rid(''P1''),''de novo'',true)','%já foi resolvida%','uma vez só');
select confere('garantia não vira aprendizado, mas a pergunta fecha', lia_pergunta_fecha(rid('P2'),'Você vai ter clientes garantidos!',true)->>'aprendeu'='false'); select confere('e some da lista', perg('P2') is null);
select confere('mensagem sem texto não ensina', lia_pergunta_fecha(rid('P7'),'Recebi a foto.',true)->>'aprendeu'='false');
select confere('dispensar não ensina', lia_pergunta_fecha(rid('P8'))->>'aprendeu'='false'); select confere('fica dispensada', (select uso='dispensado' from lia_rascunhos where id=rid('P8')) and (select count(*)=1 from lia_memoria));
insert into lia_rascunhos(telefone,lead_id,mensagem_id,situacao) select telefone,lead_id,id,'humano' from mensagens where lead_id in ('P1','P2');
create function ult(l text) returns bigint language sql as $$ select max(id) from lia_rascunhos where lead_id=l $$;
select confere('valor fora da tabela não vira aprendizado', lia_pergunta_fecha(ult('P1'),'Custa R$ 50,00.',true)->>'aprendeu'='false'), confere('dado pessoal também não', lia_pergunta_fecha(ult('P2'),'Ligue para 32999991234.',true)->>'aprendeu'='false');
select confere('nada aqui envia mensagem', not exists(select 1 from net.chamadas));
\i :raiz/supabase/rollback/20261223000100_lia_perguntas.sql
select confere('volta atrás devolve o que havia antes', (select a.m=md5(p.prosrc) from antes17 a, pg_proc p where p.proname='lia_auto_painel') and not exists(select 1 from pg_proc where proname like 'lia_pergunta%'));
