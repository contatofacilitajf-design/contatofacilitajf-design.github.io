-- Testes da gestão da LIA (08). Roda num banco novo, depois de 00 e 01. Dados inventados.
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
\i :raiz/supabase/migrations/20261222200100_lia_gestao.sql

-- acesso
select confere('visitante não usa nenhuma função da LIA', not exists (select 1 from pg_proc where proname like 'lia\_%' and has_function_privilege('anon', oid, 'execute')));
select confere('login só alcança as funções que conferem quem é', (select array_agg(proname::text order by proname::text) from pg_proc where proname like 'lia\_%' and has_function_privilege('authenticated', oid, 'execute')) =
  array['lia_achado_situacao','lia_ajustes','lia_analise','lia_aprovacao_decidir','lia_aprovacao_desfazer','lia_aprovacao_pedir','lia_buscar','lia_central','lia_chat_grava','lia_chat_inicio','lia_decidir','lia_ficha','lia_memoria_arquivar','lia_memoria_salvar','lia_meta_salvar','lia_painel','lia_regra','lia_tarefa_criar','lia_tarefa_situacao','lia_verificar_agora']);
select confere('ninguém lê as tabelas direto', not exists (select 1 from pg_class where relkind='r' and relname like 'lia\_%' and (has_table_privilege('authenticated', oid, 'select,insert,update,delete') or has_table_privilege('anon', oid, 'select') or not relrowsecurity)));
create function recusas(quem text) returns void language plpgsql as $$ declare s text; begin
  foreach s in array array['lia_painel()','lia_analise(7)','lia_buscar(''ana'')','lia_ficha(''cadastro'',''A'')','lia_chat_inicio(''oi'')','lia_chat_grava(1,''pronta'',0)','lia_verificar_agora()','lia_tarefa_criar(''abc'')','lia_tarefa_situacao(1,''feita'')','lia_memoria_salvar(''regra'',''abc'')','lia_memoria_arquivar(1)','lia_meta_salvar(''pedidos_mes'',1)','lia_achado_situacao(''x'',''aberto'')','lia_ajustes(false,1,''claude-opus-5-6'')','lia_aprovacao_pedir(''robo_ligado'',''"nao"'',''motivo'')','lia_aprovacao_decidir(1,true)','lia_aprovacao_desfazer(1)'] loop
    perform nega('select ' || s, 'sem permissão', quem || ' é recusado em ' || split_part(s,'(',1)); end loop; end $$;
select recusas('sem login');
set teste.uid='00000000-0000-0000-0000-000000000002'; select recusas('prestador');
set teste.uid='00000000-0000-0000-0000-000000000003'; select recusas('equipe');
set teste.uid='00000000-0000-0000-0000-000000000001';

-- números
select lia_vigiar();
select confere('números batem com os dados', n->>'pedidos'='2' and n->>'pedidos_sem_prestador'='1' and n->>'pedidos_concluidos'='1' and n->>'nota_media'='4.0' and n->>'pagamentos'='1' and n->>'recebido'='9.9' and n->>'mensagens_nao_entregues'='1' and n->>'mensagens_recebidas'='1') from (select lia_analise(30)->'agora' n) x;
select confere('demanda cruza com quem atende', (select jsonb_agg(to_jsonb(d) order by d.servico) from lia_demanda() d) = '[{"servico":"Faxina","pedidos":1,"sem_prestador":1,"ativos":0,"na_base":1},{"servico":"Pintor","pedidos":1,"sem_prestador":0,"ativos":1,"na_base":0}]');
select confere('financeiro separa vencida de a vencer e ignora teste e lixeira', f->>'assinantes'='2' and f->>'vencidas'='1' and f->>'vencem_7_dias'='1' and f->>'se_todos_renovarem'='59.80' and f->>'tem_gastos_anotados'='false') from (select lia_analise(30)->'financeiro' f) x;
select confere('campanha mostra entrega e resposta reais', m->>'enviadas'='2' and m->>'entregues'='1' and m->>'nao_entregues'='1' and m->>'pessoas_que_responderam'='1') from (select lia_analise(30)->'mensagens'->0 m) x;
select confere('falha do WhatsApp vem com o código', lia_analise(30)->'falhas_whatsapp'->0->>'codigo'='131026');
select confere('meta usa o alvo já combinado e a conta da Visão geral', m->>'alvo'='500' and m->>'agora'='1' and (m->>'por_semana')::numeric between 24.9 and 25.1) from (select lia_analise(30)->'metas'->0 m) x;
select confere('ativação: 2 de 3 aprovados pagaram', (select x->>'agora' from jsonb_array_elements(lia_metas_agora()) x where x->>'chave'='ativacao')='67');

-- vigia
select lia_vigiar();
select confere('acha só o que existe', (select array_agg(chave order by chave) from lia_achados) = array['cadastros_repetidos','conversas_sem_resposta','demanda:Faxina','faturas_repetidas','mensalidade_vencendo','mensalidade_vencida','pagantes_sem_oportunidade','pago_sem_publicar','queda:interessados','sem_gastos']);
select confere('todo achado explica impacto e correção', not exists (select 1 from lia_achados where length(impacto) < 15 or length(sugestao) < 15));
select confere('problema grave vira tarefa', (select array_agg(chave order by chave) from lia_tarefas) = array['achado:conversas_sem_resposta','achado:mensalidade_vencida','achado:pago_sem_publicar']);
select lia_vigiar();
select confere('verificar de novo não repete', (select count(*) from lia_tarefas)=3 and (select max(vezes) from lia_achados)=1);
insert into mensagens(direcao,lead_id,telefone,criado) values ('enviada','C','32999990003',now());
select lia_vigiar();
select confere('resolvido de verdade fecha o achado e a tarefa', (select situacao from lia_achados where chave='conversas_sem_resposta')='resolvido' and (select situacao||resultado from lia_tarefas where chave='achado:conversas_sem_resposta')='feitaO problema não aparece mais.');
delete from mensagens where direcao='enviada' and criado > now()-interval '1 hour';
select lia_vigiar();
select confere('se volta, reabre e abre outra tarefa', (select situacao||vezes from lia_achados where chave='conversas_sem_resposta')='aberto2' and (select count(*) from lia_tarefas where chave='achado:conversas_sem_resposta')=2);
select lia_achado_situacao('mensalidade_vencida','ignorado'); select lia_vigiar();
select confere('ignorado continua ignorado e sem tarefa', (select situacao from lia_achados where chave='mensalidade_vencida')='ignorado' and not exists(select 1 from lia_tarefas where chave='achado:mensalidade_vencida' and situacao='aberta'));

-- rotinas
select confere('rotina diária roda uma vez por dia', lia_rotina('diaria')='ok' and lia_rotina('diaria')='já feita hoje');
select confere('rotina semanal roda', lia_rotina('semanal')='ok');
select confere('rotina semanal traz metas e demanda', (select dados ?& array['metas','demanda','achados','numeros'] from lia_relatorios where tipo='semanal'));
select confere('rotinas agendadas uma vez', (select count(*) from cron.job where jobname like 'lia-%')=3);
create or replace function quebra() returns trigger language plpgsql as $$ begin raise exception 'falha simulada'; end $$; create trigger tq before insert on lia_relatorios for each row execute function quebra(); 
alter table lia_relatorios drop constraint lia_relatorios_tipo_dia_key; update lia_relatorios set dia = dia - 1;
select confere('rotina devolve o erro', lia_rotina('diaria')='erro: falha simulada');
select confere('erro na rotina fica registrado', exists(select 1 from lia_atividades where not ok and detalhe='falha simulada'));
drop trigger tq on lia_relatorios;

-- pausa
select lia_ajustes(true,2,'claude-opus-5-6');
select confere('pausada não roda rotina nem vigia', lia_rotina('diaria')='pausada' and lia_vigiar() ? 'pausada');
select nega('select lia_chat_inicio(''oi'')','a LIA está pausada','pausada não conversa'), nega('select lia_tarefa_criar(''Nova'','''',2,null,''lia'')','a LIA está pausada','pausada não cria tarefa sozinha'), nega('select lia_aprovacao_pedir(''robo_ligado'',''"nao"'',''motivo longo'')','a LIA está pausada','pausada não propõe');
select lia_ajustes(false,2,'claude-opus-5-6');
select nega('select lia_ajustes(false,500,''claude-opus-5-6'')','%0 a 20%','limite de gasto tem teto'), nega('select lia_ajustes(false,1,''outro'')','modelo não permitido','só os modelos da lista');

-- aprovações
select nega('select lia_aprovacao_pedir(''link_pagamento'',''"x"'',''motivo longo'')','ação não permitida','não mexe em preço nem pagamento'), nega('select lia_aprovacao_pedir(''robo_limite_dia'',''"500"'',''motivo longo'')','%0 a 50%','limite do robô tem teto'),
 nega('select lia_aprovacao_pedir(''robo_limite_dia'',''"20"'',''motivo longo'')','já está assim','não propõe o que já vale'), nega('select lia_aprovacao_pedir(''campanha_rascunho'',''{"nome":"Volta","publico":"prestador","mensagem":"Assine e tenha pedidos garantidos todo mês"}'',''motivo longo'')','%não pode prometer%','campanha não promete pedidos');
select confere('explicar que não há garantia pode', not lia_promete('A mensalidade não garante pedidos.') and lia_promete('Garantimos clientes para você') and lia_promete('receba mais clientes'));
select lia_aprovacao_pedir('robo_limite_dia','"10"','Meta limitando o número','lia');
select confere('pedir não muda nada', (select valor from config where chave='robo_limite_dia')='20');
select nega('select lia_aprovacao_pedir(''robo_limite_dia'',''"5"'',''motivo longo'')','%pedido igual%','um pedido por vez');
select lia_aprovacao_decidir(1,true);
select confere('aprovar executa e guarda o valor anterior', (select valor from config where chave='robo_limite_dia')='10' and (select valor_antes#>>'{}' from lia_aprovacoes where id=1)='20' and (select decidido_por from lia_aprovacoes where id=1)=auth.uid());
select nega('select lia_aprovacao_decidir(1,true)','%já foi decidido','não executa duas vezes');
select lia_aprovacao_desfazer(1); select confere('desfazer devolve o valor', (select valor from config where chave='robo_limite_dia')='20');
select lia_aprovacao_pedir('robo_ligado','"nao"','teste de conflito'); select lia_aprovacao_decidir(2,true); update config set valor='sim' where chave='robo_ligado';
select nega('select lia_aprovacao_desfazer(2)','%já mudou depois%','desfazer não atropela mudança mais nova');
select lia_aprovacao_pedir('robo_ligado','"nao"','teste de recusa'); select lia_aprovacao_decidir(3,false); select confere('recusar não muda nada', (select valor from config where chave='robo_ligado')='sim');
select lia_aprovacao_pedir('campanha_rascunho','{"nome":"Volta","publico":"prestador","mensagem":"Oi! Quer terminar o seu cadastro?"}','retomar parados'); select lia_aprovacao_decidir(4,true);
select confere('campanha nasce como rascunho e nada é enviado', (select status from crm_campanhas)='rascunho' and not exists(select 1 from net.chamadas) and not exists(select 1 from emails) and not exists (select 1 from crm_campanha_contatos));
select lia_aprovacao_pedir('robo_limite_dia','"9"','vai vencer logo'); update lia_aprovacoes set pedido_em=now()-interval '8 days' where id=5; select nega('select lia_aprovacao_decidir(5,true)','%venceu%','pedido velho não executa');
select lia_vigiar(); select confere('pedido velho vence sozinho', (select situacao from lia_aprovacoes where id=5)='vencida');

-- tarefas, memória, metas
select confere('tarefa repetida não duplica', lia_tarefa_criar('Ligar para a Meta') = lia_tarefa_criar(' ligar para a meta '));
select lia_tarefa_situacao((select id from lia_tarefas where titulo='Ligar para a Meta'),'feita','Feito'); select nega('select lia_tarefa_situacao(999,''feita'')','tarefa não encontrada','tarefa inexistente');
select confere('memória não duplica', lia_memoria_salvar('regra','Sem fidelidade até 2027-06-11') = lia_memoria_salvar('regra','sem fidelidade até 2027-06-11'));
select nega('select lia_memoria_salvar(''contexto'',''O zap dele é 32 99999-1234'')','não guarde telefone%','memória não guarda telefone');
select lia_meta_salvar('prestadores_ativos',300,current_date+70); select confere('meta anda junto com a Visão geral', (select valor from config where chave='meta_prestadores')='300');

-- consulta
select confere('ficha não leva telefone, documento nem e-mail', f1 !~ '\d{4,5}-?\d{4}|123\.456|@' and f2 !~ '99999|@' and f1 like '%[número]%' and f2 like '%[e-mail]%') from (select lia_ficha('cadastro','C')::text f1, lia_ficha('pedido','1')::text f2) x;
select confere('busca não leva telefone e trata curinga', lia_buscar('ana')::text !~ '9999' and jsonb_array_length(lia_buscar('%%%')->'cadastros')=0 and jsonb_array_length(lia_buscar('(32) 99999-0001')->'cadastros')=1);
select confere('lixeira não aparece na ficha', lia_ficha('cadastro','X') ? 'erro' and lia_ficha('pedido','3') ? 'erro' and lia_ficha('config','robo_ligado') ? 'erro');

-- conversa
select confere('começa com limite e memória', c->>'limite'='2' and c->>'gasto'='0' and jsonb_array_length(c->'memoria')=1) from (select lia_chat_inicio('Como estamos?') c) x;
select nega('select lia_chat_inicio(''outra'')','%ainda está respondendo%','uma pergunta por vez');
set teste.uid='00000000-0000-0000-0000-000000000004'; select nega('select lia_chat_grava(1,''pronta'',0)','pergunta não encontrada','não grava na conversa de outra pessoa'); set teste.uid='00000000-0000-0000-0000-000000000001';
select lia_chat_grava(1,'pensando',0.5); select lia_chat_grava(1,'pronta',0.4,'claude-opus-5-6','Resposta');
select confere('gasto parcial não diminui', lia_gasto_hoje()=0.5);
select nega('select lia_chat_grava(1,''pronta'',0)','pergunta não encontrada','resposta pronta não muda');
select confere('lembra da conversa recente', lia_chat_inicio('E agora?')->'conversa'->0->>'resposta'='Resposta'); update lia_conversa set criado=now()-interval '4 minutes' where id=2;
select lia_chat_inicio('Travou?'); select confere('pergunta travada é liberada', (select erro from lia_conversa where id=2)='tempo esgotado');
select lia_chat_grava(3,'pronta',1.6,null,'x'); select nega('select lia_chat_inicio(''mais uma'')','%limite de gasto%','para no limite do dia');

-- chave e painel
select salvar_segredo('lia_api_key','sk-ant-teste-1234567890-segredo');
select nega('select salvar_segredo(''ia_api_key'',''sk-ant-teste-1234567890'')','chave não permitida','a chave da LIA não liga a IA do robô');
select confere('painel diz que a chave existe e nunca mostra a chave', p->'ajustes'->>'chave'='true' and p::text not like '%sk-ant%' and p ?& array['tarefas','memoria','metas','achados','aprovacoes','relatorios','atividades','conversa','integracoes']) from (select lia_painel() p) x;
select nega('delete from lia_atividades','não pode excluir','registro não se apaga');
-- backup
\i :raiz/supabase/migrations/20261222180400_backup_completo.sql
create table bk_antes as select md5(prosrc) m from pg_proc where proname='backup_semanal';
\i :raiz/supabase/migrations/20261222200200_lia_backup.sql
\i :raiz/supabase/migrations/20261222200200_lia_backup.sql
delete from backup_fila; select backup_semanal();
select confere('backup inclui o que a LIA registrou', (select count(distinct tabela) from backup_fila where tabela like 'lia\_%')=10);
\i :raiz/supabase/rollback/20261222200200_lia_backup.sql
select confere('volta atrás devolve o backup', (select md5(prosrc) from pg_proc where proname='backup_semanal')=(select m from bk_antes));


-- rascunhos do WhatsApp
reset role; set teste.uid='';
drop table conversa_cliente, faq; create table conversa_cliente(tel text primary key, etapa text, funil_etapa text, dados jsonb default '{}', nao_contatar boolean not null default false);
create table faq(id bigserial, resposta text, prioridade int default 0, ativo boolean default true); insert into faq(resposta,ativo) values ('Não tem comissão.',true),('VELHA',false);
alter table leads add if not exists assumir_motivo text;
create function texto_enviado(m mensagens) returns text language sql stable as $$ select null::text $$;
create table painel_antes as select proname, md5(prosrc) m from pg_proc where proname in ('lia_painel','lia_gasto_hoje');
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
\i :raiz/supabase/migrations/20261222210100_lia_rascunhos.sql
select confere('visitante não chama rascunho e ninguém lê a tabela', not has_function_privilege('anon','lia_rascunho_inicio(text,boolean)','execute') and not has_function_privilege('authenticated','lia_gasto_hoje()','execute') and not has_table_privilege('authenticated','lia_rascunhos','select'));
update lia_conversa set criado=now()-interval '2 days'; delete from config where chave='lia_api_key'; update config set valor='nao' where chave='lia_pausada'; update config set valor='2' where chave='lia_limite_usd_dia';
insert into leads(id,nome,primeiro,categoria,sub,tel,status,atualizado,pag_token,situacao_cadastral) values ('W','WANDA','WANDA','Casa','pintura','32988880001','aprovado',now(),'tok1','aprovado'),('Z','ZE','ZE','Casa','x','32988880002','nao-contatar',now(),null,null);
insert into mensagens(direcao,situacao,telefone,lead_id,texto,criado) values ('enviada','read','32988880001','W','Seu cadastro foi aprovado',now()-interval '2 hours'),('enviada','failed','32988880001','W','NAO CHEGOU',now()-interval '90 minutes'),('recebida','recebida','32988880001','W','Como pago? meu cpf é 123.456.789-09',now()-interval '1 hour'),
 ('recebida','recebida','32988880002','Z','oi',now()),('recebida','recebida','32988880003',null,'oi',now()-interval '25 hours'),('recebida','recebida','32988880004',null,'oi',now()-interval '2 hours'),('enviada','sent','32988880004',null,'Olá',now()-interval '1 hour');
set role authenticated;
set teste.uid='00000000-0000-0000-0000-000000000003'; select nega('select lia_rascunho_inicio(''32988880001'')','%permiss%','equipe não pede sugestão'), nega('select lia_rascunho_grava(1,''pronto'',0)','%permiss%','equipe não grava sugestão'), nega('select lia_rascunho_uso(1,''enviado'')','%permiss%','equipe não registra uso');
set teste.uid='00000000-0000-0000-0000-000000000001';
select confere('sem chave não tenta', lia_rascunho_inicio('32988880001')->>'situacao'='sem_chave');
reset role; insert into config values ('lia_api_key','sk-ant-00000000000000000000'); set role authenticated;
select confere('fora das 24 horas não sugere', lia_rascunho_inicio('32988880003')->>'situacao'='fora_da_janela'), confere('conversa respondida não sugere', lia_rascunho_inicio('32988880004')->>'situacao'='respondida'), confere('quem pediu para sair vai para a pessoa', lia_rascunho_inicio('32988880002')->>'situacao'='humano');
create temp table ctx as select lia_rascunho_inicio('32988880001') c;
select confere('contexto certo e sem documento, telefone, chave ou link', c->>'situacao'='novo' and c->'contexto'->'cadastro'->>'tem_link_de_pagamento'='true' and jsonb_array_length(c->'contexto'->'mensagens')=2 and c::text like '%[número]%' and c::text not like '%123.456%' and c::text not like '%32988880001%' and c::text not like '%tok1%' and c::text not like '%sk-ant%' and c->'aprovadas'='["Não tem comissão."]') from ctx;
select confere('dois pedidos ao mesmo tempo escrevem uma vez', lia_rascunho_inicio('32988880001')->>'situacao'='escrevendo');
select confere('o sistema põe o link certo', lia_rascunho_grava((select (c->>'id')::bigint from ctx),'pronto',0.01,'m','É por aqui: [LINK_PAGAMENTO]. São R$ 9,90 no 1º mês.')->>'texto' like '%/pagar/?t=tok1. São R$ 9,90%');
select confere('abrir de novo mostra a mesma sugestão, sem gastar', lia_rascunho_inicio('32988880001')->>'id'=(select c->>'id' from ctx));
set teste.uid='00000000-0000-0000-0000-000000000004'; select confere('outra pessoa da administração vê a mesma', lia_rascunho_inicio('32988880001')->>'situacao'='pronto'); set teste.uid='00000000-0000-0000-0000-000000000001';
create temp table c2 as select lia_rascunho_inicio('32988880001',true) c; select confere('pedir outra leva a anterior', (select c->>'anterior' like 'É por aqui%' from c2));
select confere('promessa é barrada', x->>'situacao'='humano' and x->>'texto' is null) from (select lia_rascunho_grava((select (c->>'id')::bigint from c2),'pronto',0.01,'m','Ative e receba clientes garantidos!') x) y;
create temp table c3 as select lia_rascunho_inicio('32988880001',true) c; select confere('valor fora da tabela é barrado', lia_rascunho_grava((select (c->>'id')::bigint from c3),'pronto',0.01,'m','Faço por R$ 19,90.')->>'situacao'='humano');
select nega('select lia_rascunho_inicio(''32988880001'',true)','%sugestões possíveis%','no máximo 3 por mensagem');
select confere('uso só conta uma vez', lia_rascunho_uso((select (c->>'id')::bigint from c3),'ignorado')='ignorado'), confere('repetir não muda', lia_rascunho_uso((select (c->>'id')::bigint from c3),'enviado','x') is null);
reset role; insert into mensagens(direcao,situacao,telefone,lead_id,texto) values ('recebida','recebida','32988880001','W','E agora?'); set role authenticated;
create temp table c4 as select lia_rascunho_inicio('32988880001') c; select lia_rascunho_grava((select (c->>'id')::bigint from c4),'pronto',1.99,'m','Pode sim!');
select confere('enviar igual conta como enviado', lia_rascunho_uso((select (c->>'id')::bigint from c4),'enviado',' Pode sim! ')='enviado');
select confere('a tela mostra o resultado e o gasto', p->'rascunhos'->>'enviados'='1' and p->'rascunhos'->>'para_pessoa'='2' and (p->'ajustes'->>'gasto_hoje')::numeric=2.02 and (p->'ajustes'->>'gasto_mes')::numeric>=2.02) from (select lia_painel() p) x;
reset role; insert into mensagens(direcao,situacao,telefone,lead_id,texto) values ('recebida','recebida','32988880001','W','Mais uma'); set role authenticated;
select nega('select lia_rascunho_inicio(''32988880001'')','%limite de gasto%','o limite do dia soma conversa e sugestões'), nega('select lia_chat_inicio(''oi'')','%limite de gasto%','e vale para a conversa também');
reset role; update config set valor='sim' where chave='lia_pausada'; set role authenticated; select confere('pausada não sugere', lia_rascunho_inicio('32988880001')->>'situacao'='pausada');
reset role; update config set valor='nao' where chave='lia_pausada'; set teste.uid='';
\i :raiz/supabase/rollback/20261222210100_lia_rascunhos.sql
select confere('volta atrás devolve a tela', not exists(select 1 from painel_antes a join pg_proc p using(proname) where md5(p.prosrc)<>a.m) and not exists(select 1 from pg_proc where proname like 'lia_rascunho%'));

-- falhas com a mesma causa viram um aviso só
create table achados_antes as select md5(prosrc) m from pg_proc where proname='lia_achados_calc';
\i :raiz/supabase/migrations/20261222200300_lia_falhas_juntas.sql
\i :raiz/supabase/migrations/20261222200300_lia_falhas_juntas.sql
reset role; set teste.uid='';
insert into cron.job(jobname,schedule,command) select 'junta'||g,'* * * * *','x' from generate_series(1,3) g;
insert into cron.job_run_details(jobid,status,return_message,start_time) select j.jobid, case when g%2=0 then 'failed' else 'succeeded' end,'job startup timeout',now()-interval '3 hours'-g*interval '1 minute' from cron.job j, generate_series(1,30) g where j.jobname like 'junta%';
select confere('várias rotinas que falharam e voltaram viram um aviso médio', (select count(*) from lia_achados_calc() where chave like 'saude:rotina%')=1 and (select nivel='medio' and titulo like '3 %já voltaram%' from lia_achados_calc() where chave='saude:rotinas'));
insert into cron.job_run_details(jobid,status,return_message,start_time) select jobid,'failed','x',now()-interval '1 minute' from cron.job where jobname='junta1';
select confere('se ainda falham, o aviso é alto', (select nivel='alto' from lia_achados_calc() where chave='saude:rotinas'));
delete from cron.job_run_details where jobid in (select jobid from cron.job where jobname='junta3');
select confere('com menos de 3, um aviso por rotina', (select count(*) from lia_achados_calc() where chave like 'saude:rotina:%')=2 and not exists(select 1 from lia_achados_calc() where chave='saude:rotinas'));
\i :raiz/supabase/rollback/20261222200300_lia_falhas_juntas.sql
select confere('volta atrás devolve os achados', (select md5(prosrc) from pg_proc where proname='lia_achados_calc')=(select m from achados_antes));

\i :raiz/supabase/rollback/20261222200100_lia_gestao.sql
select confere('volta atrás tira rotinas e funções e devolve a de segredos', not exists(select 1 from cron.job where jobname like 'lia-%') and not exists(select 1 from pg_proc where proname='lia_painel') and exists(select 1 from pg_proc where proname='lia_central') and (select md5(prosrc) from pg_proc where proname='salvar_segredo')=(select m from segredo_antes));
select confere('volta atrás mantém o registro', (select count(*) from lia_atividades) > 0);
