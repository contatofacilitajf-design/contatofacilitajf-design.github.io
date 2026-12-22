-- Volta atrás da 06. Guarda o histórico de decisões: as tabelas ficam, só as funções saem.
drop function if exists public.lia_central();
drop function if exists public.lia_decidir(text, text);
drop function if exists public.lia_regra(text, boolean, int);
drop function if exists public.lia_sugestoes();
