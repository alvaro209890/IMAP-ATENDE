-- ============================================================
-- IMAP ATENDE — Schema do banco de dados
-- Supabase / PostgreSQL
--
-- Execute este script PRIMEIRO no SQL Editor do Supabase.
-- Ele cria 7 tabelas, indices para consultas frequentes,
-- constraints de validacao e 2 triggers automaticos.
--
-- Ordem de execucao:
-- 1. schema.sql  (este arquivo)
-- 2. seeds.sql
-- 3. rls.sql
-- 4. realtime.sql
-- ============================================================

-- Extensão para gen_random_uuid() (já habilitada por padrão no Supabase)
-- create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. SETORES
-- ------------------------------------------------------------
create table setores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  descricao text,
  criado_em timestamptz default now()
);

-- ------------------------------------------------------------
-- 2. ATENDENTES
-- Referencia auth.users para login via Supabase Auth
-- ------------------------------------------------------------
create table atendentes (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  funcao text,
  setor_id uuid references setores(id) on delete set null,
  telefone text,
  online boolean default false,
  ativo boolean default true,
  criado_em timestamptz default now()
);

-- ------------------------------------------------------------
-- 3. CONTATOS (clientes que falam pelo WhatsApp)
-- ------------------------------------------------------------
create table contatos (
  id uuid primary key default gen_random_uuid(),
  numero_whatsapp text unique not null,   -- jid, ex: 5566999999999@s.whatsapp.net
  nome text,
  tags text[] default '{}',
  primeiro_contato timestamptz default now(),
  ultimo_contato timestamptz default now()
);

-- ------------------------------------------------------------
-- 4. CONVERSAS
-- ------------------------------------------------------------
create table conversas (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos(id) on delete cascade,
  setor_id uuid references setores(id) on delete set null,
  atendente_id uuid references atendentes(id) on delete set null,
  status text not null default 'aberta'
    check (status in ('aberta', 'aguardando', 'atribuida', 'encerrada')),
  assunto text,
  criada_em timestamptz default now(),
  atualizada_em timestamptz default now(),
  ultima_mensagem_em timestamptz default now()
);

-- Indices para queries frequentes
create index idx_conversas_setor on conversas(setor_id);
create index idx_conversas_status on conversas(status);
create index idx_conversas_contato on conversas(contato_id);
create index idx_conversas_atendente on conversas(atendente_id);

-- ------------------------------------------------------------
-- 5. MENSAGENS
-- ------------------------------------------------------------
create table mensagens (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references conversas(id) on delete cascade,
  direcao text not null
    check (direcao in ('entrada', 'saida')),
  conteudo text,
  tipo text not null default 'texto'
    check (tipo in ('texto', 'imagem', 'documento', 'audio')),
  url_midia text,
  wa_message_id text,
  status_envio text not null default 'recebida'
    check (status_envio in ('recebida', 'pendente_envio', 'enviada', 'falhou')),
  atendente_id uuid references atendentes(id) on delete set null,
  criada_em timestamptz default now()
);

create index idx_mensagens_conversa on mensagens(conversa_id);
create index idx_mensagens_status_envio on mensagens(status_envio);
create index idx_mensagens_criada on mensagens(criada_em);

-- ------------------------------------------------------------
-- 6. REGRAS DE ROTEAMENTO (gerenciavel pelo painel)
-- ------------------------------------------------------------
create table regras_roteamento (
  id uuid primary key default gen_random_uuid(),
  palavra_chave text not null,
  setor_id uuid not null references setores(id) on delete cascade,
  prioridade int default 0,
  resposta_automatica text,
  ativo boolean default true
);

create index idx_regras_palavra on regras_roteamento(palavra_chave);

-- ------------------------------------------------------------
-- 7. SESSAO WHATSAPP (auth state do Baileys)
-- ------------------------------------------------------------
create table whatsapp_sessao (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz default now()
);

-- ------------------------------------------------------------
-- 8. Funcao auxiliar para atualizar timestamps
-- ------------------------------------------------------------
create or replace function atualizar_updated_at()
returns trigger as $$
begin
  new.atualizada_em = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_conversas_updated
  before update on conversas
  for each row execute function atualizar_updated_at();

-- Atualiza ultima_mensagem_em na conversa ao inserir mensagem
create or replace function atualizar_ultima_mensagem()
returns trigger as $$
begin
  update conversas
  set ultima_mensagem_em = new.criada_em,
      atualizada_em = now()
  where id = new.conversa_id;
  return new;
end;
$$ language plpgsql;

create trigger trg_mensagem_insert
  after insert on mensagens
  for each row execute function atualizar_ultima_mensagem();
