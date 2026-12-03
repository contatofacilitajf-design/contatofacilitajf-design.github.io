-- Facilita JF: banco de dados da versão 1
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.

create table if not exists public.pedidos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  servico text not null,
  descricao text not null,
  bairro text not null,
  quando text not null,
  nome text not null,
  whatsapp text not null,
  consentimento_em timestamptz not null,
  versao_privacidade text not null,
  -- Controle interno da operação (preenchido por você no painel)
  status text not null default 'novo'
    check (status in ('novo', 'em_contato', 'indicado', 'concluido', 'cancelado')),
  observacoes text
);

create table if not exists public.prestadores (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  nome text not null,
  whatsapp text not null,
  email text,
  servicos text[] not null,
  outro_servico text,
  bairro_base text not null,          -- uso interno, nunca exibido no site
  cidade_toda boolean not null default false,
  bairros_atendidos text,
  dias text[] not null,
  turnos text[] not null,
  experiencia text not null,
  sobre text,
  como_conheceu text,
  consentimento_em timestamptz not null,
  versao_privacidade text not null,
  -- Controle interno
  status text not null default 'novo'
    check (status in ('novo', 'em_conversa', 'aprovado', 'pausado', 'recusado')),
  observacoes text
);

-- Segurança: liga o RLS e NÃO cria nenhuma regra de acesso público.
-- Resultado: ninguém de fora lê nem grava nada. Só o site (com a chave
-- secreta, no servidor) grava, e só você vê os dados no painel do Supabase.
alter table public.pedidos enable row level security;
alter table public.prestadores enable row level security;

revoke all on public.pedidos from anon, authenticated;
revoke all on public.prestadores from anon, authenticated;

create index if not exists pedidos_status_idx on public.pedidos (status, criado_em desc);
create index if not exists prestadores_status_idx on public.prestadores (status, criado_em desc);
