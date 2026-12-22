-- Volta atrás da 05.
select cron.unschedule('saude-alerta');
drop function if exists public.saude_alerta();
drop function if exists public.saude_operacional();
