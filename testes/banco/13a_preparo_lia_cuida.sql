-- Preparação usada pelos testes 13 e 14. Dados inventados.
\set ON_ERROR_STOP on
create function confere(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %', nome; end if; raise notice 'ok  %', nome; end $$;
create function nega(sql text, erro text, nome text) returns void language plpgsql as $$ begin execute sql; raise exception 'FALHOU: %', nome; exception when others then if sqlerrm not like erro then raise; end if; raise notice 'ok  %', nome; end $$;
alter table net._http_response add content text; drop table if exists modelos_whatsapp; create table modelos_whatsapp(nome text primary key, texto text);
alter table envios add situacao text default 'nova', add avaliacao smallint, add avaliacao_texto text, add lead_id text, add pela_facilita boolean not null default false;
alter table leads add temperatura int, add assumir_quando timestamptz, add criado timestamptz default now(), add link_pagamento_quando timestamptz, add publicacao text default 'oculto';
alter table mensagens add lead_id text, add modelo text, add texto text, add erro text, add tipo text;
alter table prestador_perfil add foto_url text default '', add fotos text[] not null default '{}', add revisado boolean not null default false, add faixa_preco text, add atualizado timestamptz default now();
alter table pedido_ofertas add respondido timestamptz; alter table perfis add criado timestamptz default now();
drop table historico, pagamentos, faturas, gastos, contas_pagar, crm_campanhas, conversa_cliente, posts, eventos_cakto;
create table historico(id bigserial, lead_id text, status text, quando timestamptz default now());
create table pagamentos(id text, lead_id text, valor numeric, status text default 'approved', teste boolean not null default false, pago_em timestamptz default now());
create table faturas(id bigserial, lead_id text, valor numeric, vencimento date, situacao text, pago_em date);
create table gastos(id bigserial, data date, descricao text, categoria text, valor numeric);
create table contas_pagar(id bigserial, descricao text, categoria text, valor numeric, vencimento date, pago_em date, cancelada boolean not null default false);
create table crm_campanhas(id uuid primary key default gen_random_uuid(), nome text not null, tipo_publico text not null default 'prestador', categoria text, status text not null default 'rascunho', mensagem_modelo text, atualizada_em timestamptz default now());
create table conversa_cliente(tel text primary key, nao_contatar boolean not null default false, atualizado timestamptz default now(), etapa text, funil_etapa text, dados jsonb default '{}');
create table posts(id bigserial, status text, publicar_em timestamptz, erro text);
create table eventos_cakto(id bigserial, evento text, lead_id text, resultado text);
create table if not exists valida_contatos(id int); create table if not exists valida_historico(id int); create table if not exists valida_execucoes(id int); create table if not exists valida_dominios(id int);
create function impede_exclusao() returns trigger language plpgsql as $$ begin raise exception 'não pode excluir'; end $$;
create function segredo_definido(p_chave text) returns boolean language sql stable security definer set search_path to 'public' as $$ select public.is_admin() and exists(select 1 from config where chave = p_chave and length(coalesce(valor,'')) >= 20) $$;
create function salvar_segredo(p_chave text, p_valor text) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then raise exception 'só admin'; end if;
  if p_chave not in ('mp_access_token','abacate_api_key','resend_api_key','ig_token') then raise exception 'chave não permitida'; end if;
  if length(coalesce(p_valor,'')) < 20 then raise exception 'valor inválido'; end if;
  insert into config(chave, valor) values (p_chave, p_valor) on conflict (chave) do update set valor = excluded.valor;
end $function$;
insert into perfis(id,nome,email,papel) values ('00000000-0000-0000-0000-000000000001','Adm','a@t.invalid','admin'),('00000000-0000-0000-0000-000000000003','E','e@t.invalid','equipe');
\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222200100_lia_gestao.sql
\i :raiz/supabase/migrations/20261222200245_lia_aprovar_envia.sql
\i :raiz/supabase/migrations/20261222220100_lia_envio_automatico.sql
\i :raiz/supabase/migrations/20261222230100_lia_crescimento.sql
\i :raiz/supabase/migrations/20261222233100_lia_aprovar_envia.sql
create table if not exists faq(id bigserial, resposta text); alter table faq add if not exists prioridade int default 0, add if not exists ativo boolean default true;
alter table leads add if not exists assumir_motivo text;
create function texto_enviado(m mensagens) returns text language sql stable as $$ select null::text $$;
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
\i :raiz/supabase/migrations/20261222234100_lia_responde.sql
\i :raiz/supabase/migrations/20261223000100_lia_perguntas.sql
\i :raiz/supabase/migrations/20261223010100_auditoria_360.sql
insert into modelos_whatsapp values ('fj_recado_pedido','Oi, {{1}}! {{2}} {{3}}'),('fj_cadastro_aprovado','Oi, {{1}}! Link: {{2}}'),('fj_retomada','Oi, {{1}}! Pedidos de {{2}}.'),('fj_retomar_duvida','Oi, {{1}}! Ficou dúvida?');
insert into config values ('robo_limite_dia','100'),('divulgacao_limite_dia','25'),('robo_ligado','sim'),('robo_provedor','meta'),('robo_hora_inicio','0'),('robo_hora_fim','24'),('chave_interna','segredo-interno'),('link_pagamento_auto','nao') on conflict (chave) do update set valor=excluded.valor;
create table com_segredo(id int primary key, api_key text); create table sem_chave(id int); create table nova_boa(a int, b int, primary key (a,b)); create table bkp_velha(id int primary key);
insert into com_segredo values (1,'x'); insert into sem_chave values (1); insert into nova_boa values (1,2); insert into bkp_velha values (1); analyze com_segredo; analyze sem_chave; analyze nova_boa; analyze bkp_velha;
\i :raiz/supabase/migrations/20261224120100_lia_cuida.sql
\i :raiz/supabase/migrations/20261224120100_lia_cuida.sql
\i :raiz/supabase/migrations/20261224123000_lia_cuida_ajustes.sql
\i :raiz/supabase/migrations/20261224123000_lia_cuida_ajustes.sql
do $$ declare t text; begin for t in select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' loop execute format('alter table %I enable row level security', t); end loop; end $$;
