-- ============================================================
--
--  IMAP ATENDE — SETUP COMPLETO DO BANCO DE DADOS
--
--  Cole este arquivo INTEIRO no SQL Editor do Supabase e
--  clique em RUN. Ele cria tudo de uma vez:
--
--  - 9 tabelas
--  - Indices
--  - Triggers (atualiza timestamps e gera protocolo)
--  - 4 setores
--  - 27 regras de roteamento
--  - Row Level Security com politicas por setor
--  - Realtime ativado
--  - Tabelas LGPD
--  - Protocolo automatico
--
--  APOS rodar este script, voce so precisa:
--  1. Criar os usuarios em Authentication > Users
--  2. Rodar o INSERT de atendentes (instrucoes no final)
--  3. Criar o bucket "atendimento" no Storage
--
-- ============================================================


-- ************************************************************
-- PARTE 1 — TABELAS
-- ************************************************************

-- 1. SETORES
create table if not exists setores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  descricao text,
  criado_em timestamptz default now()
);

-- 2. ATENDENTES (referencia auth.users para login)
create table if not exists atendentes (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  funcao text,
  setor_id uuid references setores(id) on delete set null,
  telefone text,
  online boolean default false,
  ativo boolean default true,
  criado_em timestamptz default now()
);

-- 3. CONTATOS (clientes que falam pelo WhatsApp)
create table if not exists contatos (
  id uuid primary key default gen_random_uuid(),
  numero_whatsapp text unique not null,
  nome text,
  tags text[] default '{}',
  observacoes text,
  documento text,
  email text,
  cidade text,
  primeiro_contato timestamptz default now(),
  ultimo_contato timestamptz default now()
);

-- 4. CONVERSAS
create table if not exists conversas (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos(id) on delete cascade,
  setor_id uuid references setores(id) on delete set null,
  atendente_id uuid references atendentes(id) on delete set null,
  status text not null default 'aberta'
    check (status in ('aberta', 'aguardando', 'atribuida', 'encerrada')),
  assunto text,
  protocolo text unique,
  criada_em timestamptz default now(),
  atualizada_em timestamptz default now(),
  ultima_mensagem_em timestamptz default now()
);

create index if not exists idx_conversas_setor on conversas(setor_id);
create index if not exists idx_conversas_status on conversas(status);
create index if not exists idx_conversas_contato on conversas(contato_id);
create index if not exists idx_conversas_atendente on conversas(atendente_id);
create index if not exists idx_conversas_protocolo on conversas(protocolo);

-- 5. MENSAGENS
create table if not exists mensagens (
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

create index if not exists idx_mensagens_conversa on mensagens(conversa_id);
create index if not exists idx_mensagens_status_envio on mensagens(status_envio);
create index if not exists idx_mensagens_criada on mensagens(criada_em);

-- 6. REGRAS DE ROTEAMENTO (gerenciavel pelo painel)
create table if not exists regras_roteamento (
  id uuid primary key default gen_random_uuid(),
  palavra_chave text not null,
  setor_id uuid not null references setores(id) on delete cascade,
  prioridade int default 0,
  resposta_automatica text,
  ativo boolean default true
);

create index if not exists idx_regras_palavra on regras_roteamento(palavra_chave);

-- 7. SESSAO WHATSAPP (auth state do Baileys, persistido no banco)
create table if not exists whatsapp_sessao (
  id text primary key,
  dados jsonb not null,
  atualizado_em timestamptz default now()
);

-- 8. LGPD — CONSENTIMENTOS
create table if not exists lgpd_consentimentos (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references contatos(id) on delete cascade,
  tipo text not null default 'atendimento'
    check (tipo in ('atendimento', 'marketing', 'compartilhamento')),
  consentido boolean not null default true,
  ip_origem text,
  texto_apresentado text,
  criado_em timestamptz default now(),
  revogado_em timestamptz
);

create index if not exists idx_lgpd_consentimento_contato on lgpd_consentimentos(contato_id);

-- 9. LGPD — SOLICITACOES DO TITULAR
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

create index if not exists idx_lgpd_solicitacao_contato on lgpd_solicitacoes(contato_id);
create index if not exists idx_lgpd_solicitacao_status on lgpd_solicitacoes(status);


-- ************************************************************
-- PARTE 2 — TRIGGERS E FUNCOES
-- ************************************************************

-- Atualiza atualizada_em automaticamente ao dar UPDATE na conversa
create or replace function atualizar_updated_at()
returns trigger as $$
begin
  new.atualizada_em = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_conversas_updated on conversas;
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

drop trigger if exists trg_mensagem_insert on mensagens;
create trigger trg_mensagem_insert
  after insert on mensagens
  for each row execute function atualizar_ultima_mensagem();

-- Protocolo automatico (formato: AAAAMM-XXXX)
create sequence if not exists seq_protocolo start 1;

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

drop trigger if exists trg_gerar_protocolo on conversas;
create trigger trg_gerar_protocolo
  before insert on conversas
  for each row
  when (new.protocolo is null)
  execute function gerar_protocolo();


-- ************************************************************
-- PARTE 3 — DADOS INICIAIS (SEEDS)
-- ************************************************************

-- Setores (usa ON CONFLICT para poder rodar varias vezes sem erro)
insert into setores (id, nome, descricao) values
  ('a0000000-0000-0000-0000-000000000001', 'Recepção',       'Triagem inicial e atendimentos gerais'),
  ('a0000000-0000-0000-0000-000000000002', 'Florestal',      'Engenharia florestal — manejo, projetos florestais, georreferenciamento'),
  ('a0000000-0000-0000-0000-000000000003', 'Ambiental',      'Engenharia ambiental — CAR, licenciamento, outorga de água'),
  ('a0000000-0000-0000-0000-000000000004', 'Administrativo', 'Recibos, contratos, boletos, agendamentos')
on conflict (id) do nothing;

-- Regras de roteamento — Ambiental
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('car',              'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licenciamento',    'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licença',          'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licenca',          'a0000000-0000-0000-0000-000000000003', 10, null),
  ('outorga',          'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('ambiental',        'a0000000-0000-0000-0000-000000000003',  5, null),
  ('regularização',    'a0000000-0000-0000-0000-000000000003',  8, null),
  ('regularizacao',    'a0000000-0000-0000-0000-000000000003',  8, null)
on conflict do nothing;

-- Regras de roteamento — Florestal
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('manejo',             'a0000000-0000-0000-0000-000000000002', 10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('florestal',          'a0000000-0000-0000-0000-000000000002',  5, null),
  ('georreferenciamento','a0000000-0000-0000-0000-000000000002', 10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('georref',            'a0000000-0000-0000-0000-000000000002', 10, null),
  ('projeto florestal',  'a0000000-0000-0000-0000-000000000002', 10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('inventário',         'a0000000-0000-0000-0000-000000000002',  8, null),
  ('inventario',         'a0000000-0000-0000-0000-000000000002',  8, null),
  ('desmatamento',       'a0000000-0000-0000-0000-000000000002',  8, null),
  ('supressão',          'a0000000-0000-0000-0000-000000000002',  8, null)
on conflict do nothing;

-- Regras de roteamento — Administrativo
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('recibo',       'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('boleto',       'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('contrato',     'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('pagamento',    'a0000000-0000-0000-0000-000000000004', 10, null),
  ('pagar',        'a0000000-0000-0000-0000-000000000004',  8, null),
  ('nota fiscal',  'a0000000-0000-0000-0000-000000000004', 10, null),
  ('nf',           'a0000000-0000-0000-0000-000000000004',  5, null),
  ('agendamento',  'a0000000-0000-0000-0000-000000000004',  8, null),
  ('agendar',      'a0000000-0000-0000-0000-000000000004',  8, null),
  ('financeiro',   'a0000000-0000-0000-0000-000000000004',  5, null)
on conflict do nothing;

-- Regras de roteamento — Recepcao (fallback)
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('recepção',   'a0000000-0000-0000-0000-000000000001',  5, null),
  ('recepcao',   'a0000000-0000-0000-0000-000000000001',  5, null),
  ('atendente',  'a0000000-0000-0000-0000-000000000001',  3, null),
  ('informação', 'a0000000-0000-0000-0000-000000000001',  3, null),
  ('informacao', 'a0000000-0000-0000-0000-000000000001',  3, null)
on conflict do nothing;


-- ************************************************************
-- PARTE 4 — ROW LEVEL SECURITY (RLS)
-- ************************************************************

alter table setores           enable row level security;
alter table atendentes        enable row level security;
alter table contatos          enable row level security;
alter table conversas         enable row level security;
alter table mensagens         enable row level security;
alter table regras_roteamento enable row level security;
alter table whatsapp_sessao   enable row level security;
alter table lgpd_consentimentos enable row level security;
alter table lgpd_solicitacoes   enable row level security;

-- Funcao: retorna o setor_id do usuario logado
create or replace function get_meu_setor_id()
returns uuid as $$
  select setor_id from atendentes where id = auth.uid();
$$ language sql security definer stable;

-- Funcao: verifica se o usuario logado eh da Recepcao
create or replace function sou_recepcao()
returns boolean as $$
  select exists (
    select 1 from atendentes a
    join setores s on s.id = a.setor_id
    where a.id = auth.uid() and s.nome = 'Recepção'
  );
$$ language sql security definer stable;

-- SETORES: todos leem
drop policy if exists "setores_select" on setores;
create policy "setores_select" on setores
  for select to authenticated using (true);

-- ATENDENTES: todos leem, cada um edita o proprio
drop policy if exists "atendentes_select" on atendentes;
create policy "atendentes_select" on atendentes
  for select to authenticated using (true);

drop policy if exists "atendentes_update_self" on atendentes;
create policy "atendentes_update_self" on atendentes
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- CONTATOS: vejo os que tem conversa no meu setor, recepcao ve todos
drop policy if exists "contatos_select" on contatos;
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

-- CONTATOS: atendentes podem atualizar dados do contato nas conversas do seu setor
drop policy if exists "contatos_update" on contatos;
create policy "contatos_update" on contatos
  for update to authenticated
  using (
    sou_recepcao()
    or exists (
      select 1 from conversas c
      where c.contato_id = contatos.id
        and c.setor_id = get_meu_setor_id()
    )
  )
  with check (true);

-- CONVERSAS: vejo as do meu setor ou todas se recepcao
drop policy if exists "conversas_select" on conversas;
create policy "conversas_select" on conversas
  for select to authenticated
  using (
    sou_recepcao()
    or setor_id = get_meu_setor_id()
  );

-- CONVERSAS: posso atualizar do meu setor, ou atribuidas a mim, ou se sou recepcao
drop policy if exists "conversas_update" on conversas;
create policy "conversas_update" on conversas
  for update to authenticated
  using (
    sou_recepcao()
    or setor_id = get_meu_setor_id()
    or atendente_id = auth.uid()
  )
  with check (true);

-- MENSAGENS: vejo mensagens de conversas do meu setor
drop policy if exists "mensagens_select" on mensagens;
create policy "mensagens_select" on mensagens
  for select to authenticated
  using (
    exists (
      select 1 from conversas c
      where c.id = mensagens.conversa_id
        and (sou_recepcao() or c.setor_id = get_meu_setor_id())
    )
  );

-- MENSAGENS: posso inserir em conversas do meu setor
drop policy if exists "mensagens_insert" on mensagens;
create policy "mensagens_insert" on mensagens
  for insert to authenticated
  with check (
    exists (
      select 1 from conversas c
      where c.id = conversa_id
        and (sou_recepcao() or c.setor_id = get_meu_setor_id())
    )
  );

-- REGRAS DE ROTEAMENTO: todos leem, recepcao gerencia
drop policy if exists "regras_select" on regras_roteamento;
create policy "regras_select" on regras_roteamento
  for select to authenticated using (true);

drop policy if exists "regras_insert" on regras_roteamento;
create policy "regras_insert" on regras_roteamento
  for insert to authenticated with check (sou_recepcao());

drop policy if exists "regras_update" on regras_roteamento;
create policy "regras_update" on regras_roteamento
  for update to authenticated
  using (sou_recepcao()) with check (sou_recepcao());

drop policy if exists "regras_delete" on regras_roteamento;
create policy "regras_delete" on regras_roteamento
  for delete to authenticated using (sou_recepcao());

-- WHATSAPP_SESSAO: sem acesso pelo frontend (nenhuma policy = bloqueado)

-- LGPD CONSENTIMENTOS: todos leem
drop policy if exists "lgpd_consentimentos_select" on lgpd_consentimentos;
create policy "lgpd_consentimentos_select" on lgpd_consentimentos
  for select to authenticated using (true);

-- LGPD SOLICITACOES: todos leem e criam, todos atualizam
drop policy if exists "lgpd_solicitacoes_select" on lgpd_solicitacoes;
create policy "lgpd_solicitacoes_select" on lgpd_solicitacoes
  for select to authenticated using (true);

drop policy if exists "lgpd_solicitacoes_insert" on lgpd_solicitacoes;
create policy "lgpd_solicitacoes_insert" on lgpd_solicitacoes
  for insert to authenticated with check (true);

drop policy if exists "lgpd_solicitacoes_update" on lgpd_solicitacoes;
create policy "lgpd_solicitacoes_update" on lgpd_solicitacoes
  for update to authenticated using (true) with check (true);


-- ************************************************************
-- PARTE 5 — REALTIME
-- ************************************************************

alter publication supabase_realtime add table mensagens;
alter publication supabase_realtime add table conversas;
alter publication supabase_realtime add table lgpd_solicitacoes;


-- ************************************************************
-- PARTE 6 — PRONTO!
--
-- Agora faca o seguinte:
--
-- 1. Va em Authentication > Users e crie os 5 usuarios:
--    - Andreia  (recepcao)
--    - Cristiano (florestal)
--    - Ellen    (ambiental)
--    - Pamela   (administrativo)
--    - Alvaro   (administrativo)
--    Marque "Auto Confirm User" em cada um.
--
-- 2. Pegue o UUID de cada usuario e rode o INSERT abaixo
--    substituindo os placeholders:
-- ************************************************************

/*
-- DESCOMENTE E SUBSTITUA OS UUIDs REAIS:

insert into atendentes (id, nome, funcao, setor_id) values
  ('COLE-UUID-ANDREIA-AQUI',   'Andréia',   'Recepcionista',                'a0000000-0000-0000-0000-000000000001'),
  ('COLE-UUID-CRISTIANO-AQUI', 'Cristiano', 'Engenheiro Florestal',         'a0000000-0000-0000-0000-000000000002'),
  ('COLE-UUID-ELLEN-AQUI',     'Ellen',     'Engenheira Ambiental',         'a0000000-0000-0000-0000-000000000003'),
  ('COLE-UUID-PAMELA-AQUI',    'Pamela',    'Representante Administrativa', 'a0000000-0000-0000-0000-000000000004'),
  ('COLE-UUID-ALVARO-AQUI',    'Álvaro',    'Setor Administrativo',         'a0000000-0000-0000-0000-000000000004');

-- Para pegar os UUIDs, rode:
-- select id, email from auth.users;
*/

-- ************************************************************
-- 3. Va em Storage e crie um bucket chamado "atendimento"
--    com acesso PUBLICO.
--
-- FEITO! O banco esta 100% configurado.
-- ************************************************************
