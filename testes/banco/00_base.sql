-- Banco de teste isolado: só a estrutura mínima, com dados inventados. Nada aqui vem de cadastros reais.
create role anon; create role authenticated; create role service_role;
create schema auth; create schema cron; create schema net; create schema extensions;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true),'')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
create table cron.job(jobid bigserial primary key, jobname text unique, schedule text, command text, active boolean default true);
create table cron.job_run_details(runid bigserial primary key, jobid bigint, status text, return_message text, start_time timestamptz, end_time timestamptz);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c) on conflict (jobname) do update set schedule=excluded.schedule, command=excluded.command returning jobid $$;
create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname=n returning true $$;
create table net._http_response(id bigserial, status_code int, timed_out boolean, created timestamptz default now());
create table net.chamadas(id bigserial, url text, body jsonb);
create function net.http_post(url text, headers jsonb default '{}', body jsonb default '{}', timeout_milliseconds int default 1000) returns bigint language sql as $$ insert into net.chamadas(url,body) values(url,body) returning id $$;

create table config(chave text primary key, valor text not null);
create table perfis(id uuid primary key, nome text default '', email text, papel text not null default 'pendente');
create table leads(id text primary key, nome text not null, primeiro text default '', categoria text not null, sub text default '', tel text not null, bairro text default '', nota int default 0, tipo text default '', email text default '', status text not null default 'novo', anotacao text default '', atualizado timestamptz, ficha jsonb not null default '{}', assumir boolean not null default false, conversa_etapa text, conversa_dados jsonb default '{}', apagado_em timestamptz, vinculo text, cortesia_ate date, situacao_cadastral text, situacao_operacional text, pag_token text);
create index leads_status on leads(status);
create table envios(id bigserial primary key, criado timestamptz not null default now(), tipo text not null, dados jsonb not null default '{}', obs text default '', etapa text, prestador_id text, etapa_quando timestamptz, apagado_em timestamptz);
create table pedido_ofertas(id bigserial primary key, envio_id bigint not null, lead_id text not null, criado timestamptz not null default now(), resposta text, unique(envio_id,lead_id));
create table prestador_perfil(lead_id text primary key, nome_exibicao text default '', servicos text default '', bairros text default '');
create table emails(id bigserial primary key, criado timestamptz not null default now(), tipo text not null, para text not null, lead_id text, extra jsonb default '{}', situacao text not null default 'fila');
create table mensagens(id bigserial primary key, direcao text not null, situacao text, telefone text, criado timestamptz not null default now());
create table backup_fila(id bigserial primary key, pasta text, tabela text, parte int, enviado_em timestamptz);
create table backup_status_20261211(id int); grant all on backup_status_20261211 to anon, authenticated;
create table leads_categoria_antiga(id text); grant all on leads_categoria_antiga to anon, authenticated;
do $$ declare t text; begin foreach t in array array['historico','servicos_prestador','prestador_acesso','pagamentos','eventos_cakto','faturas','gastos','posts','faq','faq_pendentes','status_antigo','auditoria','conversa_cliente','contas_pagar','indicacoes','fichas','crm_contatos','crm_campanhas','crm_campanha_contatos','crm_interacoes','contatos_divulgacao','fotos_whatsapp','modelos_whatsapp','servico_situacoes','whatsapp_reenvios','cobranca_robo_livre'] loop execute format('create table %I(id text)', t); end loop; end $$;

create function is_admin() returns boolean language sql stable security definer set search_path to 'public' as $$ select exists(select 1 from perfis where id=auth.uid() and papel='admin') $$;
-- substitutos simples das funções que não são o alvo do teste
create function link_pagamento_auto() returns text language sql security definer as $$ select 'ok'::text $$;
create function servicos_do_prestador(p_lead text) returns text[] language sql stable security definer set search_path to 'public' as $$ select array[servicos] from prestador_perfil where lead_id=p_lead $$;
create function prestadores_do_servico(p_servico text) returns table(lead_id text, nome text, primeiro text, tel text) language sql stable security definer set search_path to 'public' as $$ select id,nome,primeiro,tel from leads where vinculo in ('pagante','fundador') and p_servico = any(servicos_do_prestador(id)) $$;
create function limpa_param(t text, n int default 200) returns text language sql immutable as $$ select left(coalesce(t,''),n) $$;
create function texto_do_modelo(modelo text, p text[]) returns text language sql immutable as $$ select p[1] $$;
create function vitrine_prestadores() returns text language sql security definer as $$ select 'publica'::text $$;
create function classificar_pedido(t text) returns table(regra int, prestador text, subs text[], categorias text[], pontos int) language sql immutable as $$ select 1,'Pintor',array['pintura'],null::text[],1 where t ilike '%pint%' $$;
do $$ declare f text; begin foreach f in array array['conversa_cliente_arruma','email_voltou_tira_lead','nome_cliente_resposta','pedido_avisa_cliente','pedido_cliente_conversa','pos_atendimento_resposta'] loop execute format('create function %I() returns trigger language plpgsql security definer as $x$ begin return new; end $x$', f); end loop; end $$;
create trigger t_pos after insert on mensagens for each row execute function pos_atendimento_resposta();
revoke execute on function prestadores_do_servico(text), servicos_do_prestador(text) from public;
grant execute on function prestadores_do_servico(text), servicos_do_prestador(text) to authenticated, service_role;
