-- ============================================================
-- IMAP ATENDE — Row Level Security (RLS)
-- Execute DEPOIS do schema.sql e seeds.sql
-- ============================================================

-- Habilitar RLS em todas as tabelas
alter table setores          enable row level security;
alter table atendentes       enable row level security;
alter table contatos         enable row level security;
alter table conversas        enable row level security;
alter table mensagens        enable row level security;
alter table regras_roteamento enable row level security;
alter table whatsapp_sessao  enable row level security;

-- ============================================================
-- NOTA: o bot (backend) usa service_role key, que BYPASSA RLS.
-- As politicas abaixo se aplicam apenas ao frontend (anon/authenticated).
-- ============================================================

-- ------------------------------------------------------------
-- Funcao auxiliar: retorna o setor_id do usuario logado
-- ------------------------------------------------------------
create or replace function get_meu_setor_id()
returns uuid as $$
  select setor_id from atendentes where id = auth.uid();
$$ language sql security definer stable;

-- Funcao auxiliar: verifica se o usuario logado eh da Recepcao
create or replace function sou_recepcao()
returns boolean as $$
  select exists (
    select 1 from atendentes a
    join setores s on s.id = a.setor_id
    where a.id = auth.uid() and s.nome = 'Recepção'
  );
$$ language sql security definer stable;

-- ------------------------------------------------------------
-- SETORES — todos os autenticados podem ler
-- ------------------------------------------------------------
create policy "setores_select" on setores
  for select to authenticated
  using (true);

-- ------------------------------------------------------------
-- ATENDENTES — autenticados podem ler todos; editar so o proprio
-- ------------------------------------------------------------
create policy "atendentes_select" on atendentes
  for select to authenticated
  using (true);

create policy "atendentes_update_self" on atendentes
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ------------------------------------------------------------
-- CONTATOS — atendentes veem contatos que tem conversa no seu setor
-- Recepcao ve todos
-- ------------------------------------------------------------
create policy "contatos_select" on contatos
  for select to authenticated
  using (
    sou_recepcao()
    or exists (
      select 1 from conversas c
      where c.contato_id = contatos.id
        and c.setor_id = get_meu_setor_id()
    )
  );

-- ------------------------------------------------------------
-- CONVERSAS
-- Select: vejo as do meu setor ou todas se sou Recepcao
-- Update: posso atualizar conversas do meu setor (atribuir, redirecionar)
-- Recepcao pode atualizar qualquer conversa
-- ------------------------------------------------------------
create policy "conversas_select" on conversas
  for select to authenticated
  using (
    sou_recepcao()
    or setor_id = get_meu_setor_id()
  );

create policy "conversas_update" on conversas
  for update to authenticated
  using (
    sou_recepcao()
    or setor_id = get_meu_setor_id()
  )
  with check (true);

-- ------------------------------------------------------------
-- MENSAGENS
-- Select: vejo mensagens de conversas do meu setor (ou todas se Recepcao)
-- Insert: posso inserir mensagens em conversas do meu setor
-- (o frontend insere com status_envio = 'pendente_envio')
-- ------------------------------------------------------------
create policy "mensagens_select" on mensagens
  for select to authenticated
  using (
    exists (
      select 1 from conversas c
      where c.id = mensagens.conversa_id
        and (sou_recepcao() or c.setor_id = get_meu_setor_id())
    )
  );

create policy "mensagens_insert" on mensagens
  for insert to authenticated
  with check (
    exists (
      select 1 from conversas c
      where c.id = conversa_id
        and (sou_recepcao() or c.setor_id = get_meu_setor_id())
    )
  );

-- ------------------------------------------------------------
-- REGRAS DE ROTEAMENTO
-- Select: todos os autenticados podem ler
-- Insert/Update/Delete: apenas Recepcao pode gerenciar
-- ------------------------------------------------------------
create policy "regras_select" on regras_roteamento
  for select to authenticated
  using (true);

create policy "regras_insert" on regras_roteamento
  for insert to authenticated
  with check (sou_recepcao());

create policy "regras_update" on regras_roteamento
  for update to authenticated
  using (sou_recepcao())
  with check (sou_recepcao());

create policy "regras_delete" on regras_roteamento
  for delete to authenticated
  using (sou_recepcao());

-- ------------------------------------------------------------
-- WHATSAPP_SESSAO — sem acesso pelo frontend
-- Apenas o service_role (bot) acessa
-- ------------------------------------------------------------
-- Nenhuma policy = nenhum acesso via anon/authenticated
