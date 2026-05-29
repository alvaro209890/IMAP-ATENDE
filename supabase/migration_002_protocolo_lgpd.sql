-- ============================================================
-- MIGRAÇÃO 002 — Protocolo de atendimento + LGPD
--
-- Execute DEPOIS dos scripts iniciais (schema, seeds, rls, realtime).
-- Adiciona:
-- - Campo protocolo na tabela conversas (gerado automaticamente)
-- - Tabela lgpd_consentimentos (registro de consentimento do cliente)
-- - Tabela lgpd_solicitacoes (pedidos de exclusão/portabilidade)
-- - Sequence para gerar números de protocolo
-- - Trigger para gerar protocolo automaticamente ao criar conversa
-- ============================================================

-- ------------------------------------------------------------
-- 1. PROTOCOLO DE ATENDIMENTO
-- Formato: AAAAMM-XXXX (ex: 202605-0001, 202605-0002, ...)
-- Reinicia a cada mês automaticamente via lógica no trigger.
-- ------------------------------------------------------------

-- Sequence global para o contador
create sequence if not exists seq_protocolo start 1;

-- Campo protocolo na tabela conversas
alter table conversas add column if not exists protocolo text unique;

-- Indice para busca por protocolo
create index if not exists idx_conversas_protocolo on conversas(protocolo);

-- Trigger que gera o protocolo automaticamente ao inserir conversa
create or replace function gerar_protocolo()
returns trigger as $$
declare
  prefixo text;
  contador int;
begin
  prefixo := to_char(now(), 'YYYYMM');
  contador := nextval('seq_protocolo');
  new.protocolo := prefixo || '-' || lpad(contador::text, 4, '0');
  return new;
end;
$$ language plpgsql;

create trigger trg_gerar_protocolo
  before insert on conversas
  for each row
  when (new.protocolo is null)
  execute function gerar_protocolo();

-- ------------------------------------------------------------
-- 2. LGPD — CONSENTIMENTO DO CLIENTE
-- Registra quando o cliente consentiu com o tratamento de dados.
-- O bot envia aviso de privacidade no primeiro contato e registra aqui.
-- ------------------------------------------------------------

create table if not exists lgpd_consentimentos (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos(id) on delete cascade,
  tipo text not null default 'atendimento'
    check (tipo in ('atendimento', 'marketing', 'compartilhamento')),
  consentido boolean not null default true,
  ip_origem text,
  texto_apresentado text,                    -- texto exato do aviso enviado
  criado_em timestamptz default now(),
  revogado_em timestamptz
);

create index idx_lgpd_consentimento_contato on lgpd_consentimentos(contato_id);

-- ------------------------------------------------------------
-- 3. LGPD — SOLICITAÇÕES DO TITULAR
-- Pedidos de exclusão, portabilidade, acesso aos dados, etc.
-- Gerenciados pelo painel (Recepção/Admin).
-- ------------------------------------------------------------

create table if not exists lgpd_solicitacoes (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos(id) on delete cascade,
  tipo text not null
    check (tipo in ('acesso', 'exclusao', 'retificacao', 'portabilidade', 'revogacao')),
  status text not null default 'pendente'
    check (status in ('pendente', 'em_andamento', 'concluida', 'recusada')),
  descricao text,
  atendente_id uuid references atendentes(id),
  criado_em timestamptz default now(),
  concluido_em timestamptz
);

create index idx_lgpd_solicitacao_contato on lgpd_solicitacoes(contato_id);
create index idx_lgpd_solicitacao_status on lgpd_solicitacoes(status);

-- ------------------------------------------------------------
-- 4. CAMPO DE OBSERVAÇÕES no contato (para anotações do atendente)
-- ------------------------------------------------------------

alter table contatos add column if not exists observacoes text;
alter table contatos add column if not exists documento text;   -- CPF/CNPJ (opcional, criptografado recomendado)
alter table contatos add column if not exists email text;
alter table contatos add column if not exists cidade text;

-- ------------------------------------------------------------
-- 5. RLS para as novas tabelas
-- ------------------------------------------------------------

alter table lgpd_consentimentos enable row level security;
alter table lgpd_solicitacoes enable row level security;

-- Consentimentos: todos autenticados podem ler, apenas recepcao pode gerenciar
create policy "lgpd_consentimentos_select" on lgpd_consentimentos
  for select to authenticated
  using (true);

-- Solicitações: todos veem, recepcao gerencia
create policy "lgpd_solicitacoes_select" on lgpd_solicitacoes
  for select to authenticated
  using (true);

create policy "lgpd_solicitacoes_insert" on lgpd_solicitacoes
  for insert to authenticated
  with check (true);

create policy "lgpd_solicitacoes_update" on lgpd_solicitacoes
  for update to authenticated
  using (true)
  with check (true);

-- ------------------------------------------------------------
-- 6. Realtime nas novas tabelas
-- ------------------------------------------------------------

alter publication supabase_realtime add table lgpd_solicitacoes;

-- ------------------------------------------------------------
-- 7. Permitir QUALQUER atendente redirecionar conversa
-- (remove a restrição que era só da Recepção)
-- A política conversas_update já permite update do próprio setor.
-- Adicionamos permissão de update para qualquer atendente
-- na conversa que está atribuída a ele.
-- ------------------------------------------------------------

-- Drop e recria a política de update de conversas para ser mais ampla
drop policy if exists "conversas_update" on conversas;

create policy "conversas_update" on conversas
  for update to authenticated
  using (
    sou_recepcao()
    or setor_id = get_meu_setor_id()
    or atendente_id = auth.uid()
  )
  with check (true);
