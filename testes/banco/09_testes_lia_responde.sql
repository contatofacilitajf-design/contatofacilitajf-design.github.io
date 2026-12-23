-- Testes da resposta da LIA pelo robô (15). Roda num banco novo, depois de 00 e 01. Dados inventados.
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

insert into config values ('meta_prestadores','500'),('meta_data_fim',(current_date+140)::text),('robo_limite_dia','20'),('robo_ligado','sim');
insert into perfis values ('00000000-0000-0000-0000-000000000001','Adm','a@t.invalid','admin'),('00000000-0000-0000-0000-000000000002','P','p@t.invalid','prestador'),('00000000-0000-0000-0000-000000000003','E','e@t.invalid','equipe'),('00000000-0000-0000-0000-000000000004','Adm2','b@t.invalid','admin');
insert into leads(id,nome,primeiro,categoria,sub,tel,status,assumir,atualizado,vinculo,situacao_cadastral,situacao_operacional,apagado_em) values
 ('A','ANA SILVA','ANA','Casa','pintura','32999990001','nosite',false,now(),'pagante','aprovado','ativo',null), ('B','BIA','BIA','Casa','gesso','32999990002','assinou',false,now(),'pagante','aprovado','pendente',null),
 ('C','CAIO','CAIO','Casa','gesso','32999990002','respondeu',true,now(),null,null,null,null), ('N1','NOVO','NOVO','Casa','Faxina','32999990004','novo',false,now(),null,null,null,null), ('X','FORA','FORA','Casa','x','32999990002','aprovado',true,now(),'pagante','aprovado','ativo',now());
insert into prestador_perfil(lead_id,nome_exibicao,servicos) values ('A','Ana','pintura');
insert into pagamentos values ('1','A',9.9,false,now()-interval '27 days'),('2','B',9.9,false,now()-interval '31 days'),('3','A',5,true,now()),('4','X',9.9,false,now()-interval '40 days');
insert into historico(lead_id,status,quando) values ('A','aprovado',now()-interval '40 days'),('B','aprovado',now()-interval '40 days'),('C','aprovado',now()-interval '40 days'),('A','interessado',now()-interval '10 days'),('B','interessado',now()-interval '10 days'),('C','interessado',now()-interval '10 days'),('N1','interessado',now()-interval '10 days');
insert into envios(tipo,dados,etapa,criado,apagado_em,avaliacao) values ('pedido','{"Serviço":"Pintura","Descrição":"pintar sala, meu zap é (32) 99999-1234 ou z@x.com","Bairro":"centro","Nome":"Zeca"}','avaliado',now()-interval '3 days',null,4),
 ('pedido','{"Serviço":"Faxina","Bairro":"Centro"}','sem_prestador',now()-interval '2 days',null,null), ('pedido','{"Serviço":"Faxina"}','sem_prestador',now()-interval '2 days',now(),null);
insert into mensagens(direcao,situacao,telefone,lead_id,modelo,texto,erro,criado) values ('enviada','read','32999990003','C','fj_x','oi',null,now()-interval '9 hours'),('recebida','recebida','32999990003','C',null,'Meu CPF é 123.456.789-09',null,now()-interval '8 hours'),
 ('enviada','failed','32999990009',null,'fj_x','oi','{"errors":[{"code": 131026}]}',now()-interval '9 hours');
insert into faturas(lead_id,valor,vencimento) values ('A',9.9,current_date),('A',9.9,current_date);
insert into backup_fila(pasta) values (to_char(now(),'YYYY-MM-DD'));

\i :raiz/supabase/migrations/20261222180500_saude_operacional.sql
\i :raiz/supabase/migrations/20261222190100_lia_central.sql
\i :raiz/supabase/migrations/20261222200100_lia_gestao.sql
drop table conversa_cliente, faq; create table conversa_cliente(tel text primary key, etapa text, funil_etapa text, dados jsonb default '{}', nao_contatar boolean not null default false);
create table faq(id bigserial, resposta text, prioridade int default 0, ativo boolean default true); insert into faq(resposta,ativo) values ('Não tem comissão.',true),('VELHA',false);
alter table leads add if not exists assumir_motivo text;
create function texto_enviado(m mensagens) returns text language sql stable as $$ select null::text $$;
create table painel_antes as select proname, md5(prosrc) m from pg_proc where proname in ('lia_painel','lia_gasto_hoje');
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
create table painel15 as select md5(prosrc) m from pg_proc where proname='lia_painel';
\i :raiz/supabase/migrations/20261222234100_lia_responde.sql
\i :raiz/supabase/migrations/20261222234100_lia_responde.sql
update config set valor='nao' where chave='lia_pausada'; update config set valor='2' where chave='lia_limite_usd_dia'; delete from config where chave='lia_api_key';
create function pede(t text) returns text language sql as $$ select lia_responde_inicio(t)->>'situacao' $$;
create function gravou(t text, s text, custo numeric, x text) returns jsonb language sql as $$ select lia_responde_grava((select max(id) from lia_rascunhos where telefone=t),s,custo,'m',x) $$;
insert into leads(id,nome,primeiro,categoria,sub,tel,status,assumir,assumir_motivo,atualizado,pag_token,situacao_cadastral) values ('W','WANDA','WANDA','Casa','pintura','32988880001','aprovado',false,null,now(),'tok1','aprovado'),('Z','ZE','ZE','Casa','x','32988880002','nao-contatar',false,null,now(),null,null),('Y','YAGO','YAGO','Casa','x','32988880005','interessado',true,'Pediu ajuda',now(),null,null);
insert into mensagens(direcao,situacao,telefone,lead_id,texto,criado) values ('recebida','recebida','32988880001','W','Como pago? meu cpf é 123.456.789-09',now()-interval '1 minute'),('recebida','recebida','32988880002','Z','oi',now()),('recebida','recebida','32988880003',null,'oi',now()-interval '25 hours'),('recebida','recebida','32988880005','Y','oi',now()),('recebida','recebida','32988880006',null,'Preciso de eletricista',now()-interval '1 minute');

select confere('só a chave de serviço alcança', not exists(select 1 from pg_proc p, unnest(array['anon','authenticated']) r where proname like 'lia_responde%' and has_function_privilege(r,p.oid,'execute')) and has_function_privilege('service_role','lia_responde_inicio(text)','execute'));
select confere('nasce desligada', pede('32988880001')='desligada'); update config set valor='sim' where chave='lia_responde';
select confere('sem chave o robô segue as regras dele', pede('32988880001')='sem_chave'); insert into config values ('lia_api_key','sk-ant-00000000000000000000');
update config set valor='sim' where chave='lia_pausada'; select confere('pausada não responde', pede('32988880001')='pausada'); update config set valor='nao' where chave='lia_pausada';
select confere('fora das 24 horas não', pede('32988880003')='fora_da_janela'), confere('quem pediu para sair vai para a pessoa', pede('32988880002')='humano'), confere('o robô não entendeu: a LIA responde', pede('32988880005')='novo');
insert into leads(id,nome,primeiro,categoria,sub,tel,status,assumir,assumir_motivo,assumir_quando) select 'Y'||n,'Y','Y','Casa','x','3298888001'||n,'interessado',true,m,q from (values (1,'Você está conversando',now()-interval '5 minutes'),(2,'Você está conversando',now()-interval '21 minutes'),(3,'Você pegou a conversa',now()-interval '3 days'),(4,'Assunto delicado: reclamação',now()-interval '3 days')) v(n,m,q);
insert into mensagens(direcao,situacao,telefone,lead_id,texto) select 'recebida','recebida','3298888001'||n,'Y'||n,'oi' from generate_series(1,4) n;
select confere('a pessoa escreveu há pouco: a LIA espera', pede('32988880011')='humano'), confere('depois de 20 minutos a LIA volta', pede('32988880012')='novo'), confere('conversa que a pessoa pegou continua dela', pede('32988880013')='humano'), confere('assunto delicado nunca é da LIA', pede('32988880014')='humano');
create temp table r1 as select lia_responde_inicio('32988880001') c;
select confere('contexto sem documento, telefone, chave ou link', c->>'situacao'='novo' and c::text like '%[número]%' and c::text not like '%123.456%' and c::text not like '%32988880001%' and c::text not like '%tok1%' and c::text not like '%sk-ant%') from r1;
select confere('aviso repetido da Meta não gera segunda resposta', pede('32988880001')='respondida');
select confere('link certo no texto', gravou('32988880001','pronto',0.01,'É por aqui: [LINK_PAGAMENTO]')->>'texto' like '%/pagar/?t=tok1');
select confere('fica marcada como automática, sem dono', (select uso='automatico' and por is null and lead_id='W' from lia_rascunhos where telefone='32988880001')); select confere('depois de pronta também não repete', pede('32988880001')='respondida');
select nega('select gravou(''32988880001'',''pronto'',0,''de novo'')','%não encontrada%','grava uma vez só');
select confere('promessa vai para a pessoa', pede('32988880006')='novo'); select confere('e o texto não sai', x->>'situacao'='humano' and x->>'texto' is null) from (select gravou('32988880006','pronto',0.01,'Você vai ter clientes garantidos!') x) y;
insert into mensagens(direcao,situacao,telefone,texto) values ('recebida','recebida','32988880006','Quanto custa?'); select pede('32988880006'); insert into mensagens(direcao,situacao,telefone,texto) values ('recebida','recebida','32988880006','É no Centro');
select confere('chegou outra mensagem enquanto escrevia: a resposta velha não sai', gravou('32988880006','pronto',0.02,'R$ 9,90')='{"situacao":"superada"}'); select confere('e a nova mensagem pode ser respondida', pede('32988880006')='novo');
select gravou('32988880006','pronto',1.97,'Certo!'); insert into mensagens(direcao,situacao,telefone,texto) values ('recebida','recebida','32988880006','ok');
select confere('gasto do dia soma tudo, até o que não saiu', lia_gasto_hoje()=2.01); select confere('no limite, volta para as regras', pede('32988880006')='limite');
set teste.uid='00000000-0000-0000-0000-000000000001'; select confere('a medida das sugestões não mistura com o automático', lia_painel()->'rascunhos'->>'feitos'='0');
update config set valor='50' where chave='lia_limite_usd_dia'; select confere('a sugestão no painel continua igual', lia_rascunho_inicio('32988880006')->>'situacao'='novo');
\i :raiz/supabase/rollback/20261222234100_lia_responde.sql
select confere('volta atrás desliga e devolve a tela', (select valor='nao' from config where chave='lia_responde') and not exists(select 1 from pg_proc where proname like 'lia_responde%') and (select md5(prosrc) from pg_proc where proname='lia_painel')=(select m from painel15));
