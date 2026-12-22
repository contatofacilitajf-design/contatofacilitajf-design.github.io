-- Volta atrás da 16. O que foi autorizado continua valendo e registrado. Rodar antes da volta da 14.
do $$ begin execute replace(pg_get_functiondef('public.lia_auto_painel()'::regprocedure), E'    ''conferir'', public.lia_conferir(),\n', ''); end $$;
drop function if exists public.lia_autorizar(text,text); drop function if exists public.lia_autorizar_volta(text); drop function if exists public.lia_conferir(); drop function if exists public.lia_cadastro_impede(text); drop function if exists public.lia_perfil_versao(public.prestador_perfil);
