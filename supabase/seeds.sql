-- ============================================================
-- IMAP ATENDE — Seeds (dados iniciais)
-- Execute DEPOIS do schema.sql
-- ============================================================

-- ------------------------------------------------------------
-- SETORES
-- ------------------------------------------------------------
insert into setores (id, nome, descricao) values
  ('a0000000-0000-0000-0000-000000000001', 'Recepção',       'Triagem inicial e atendimentos gerais'),
  ('a0000000-0000-0000-0000-000000000002', 'Florestal',      'Engenharia florestal — manejo, projetos florestais, georreferenciamento'),
  ('a0000000-0000-0000-0000-000000000003', 'Ambiental',      'Engenharia ambiental — CAR, licenciamento, outorga de água'),
  ('a0000000-0000-0000-0000-000000000004', 'Administrativo', 'Recibos, contratos, boletos, agendamentos');

-- ------------------------------------------------------------
-- ATENDENTES
-- Os UUIDs aqui sao placeholders. Apos criar os usuarios no
-- Supabase Auth, substitua pelos UUIDs reais de auth.users.
-- Rode:  select id, email from auth.users;
-- e atualize os inserts abaixo.
-- ------------------------------------------------------------
-- IMPORTANTE: descomente e ajuste apos criar os usuarios no Auth
/*
insert into atendentes (id, nome, funcao, setor_id, telefone) values
  ('<UUID_ANDREIA>',   'Andréia',   'Recepcionista',               'a0000000-0000-0000-0000-000000000001', null),
  ('<UUID_CRISTIANO>', 'Cristiano', 'Engenheiro Florestal',        'a0000000-0000-0000-0000-000000000002', null),
  ('<UUID_ELLEN>',     'Ellen',     'Engenheira Ambiental',        'a0000000-0000-0000-0000-000000000003', null),
  ('<UUID_PAMELA>',    'Pamela',    'Representante Administrativa','a0000000-0000-0000-0000-000000000004', null),
  ('<UUID_ALVARO>',    'Álvaro',    'Setor Administrativo',        'a0000000-0000-0000-0000-000000000004', null);
*/

-- ------------------------------------------------------------
-- REGRAS DE ROTEAMENTO
-- Prioridade maior = avaliada primeiro
-- ------------------------------------------------------------

-- Ambiental (setor 3)
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('car',              'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licenciamento',    'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licença',          'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('licenca',          'a0000000-0000-0000-0000-000000000003', 10, null),
  ('outorga',          'a0000000-0000-0000-0000-000000000003', 10, 'Encaminhei para o setor ambiental. Em instantes você será atendido(a).'),
  ('ambiental',        'a0000000-0000-0000-0000-000000000003',  5, null),
  ('regularização',    'a0000000-0000-0000-0000-000000000003',  8, null),
  ('regularizacao',    'a0000000-0000-0000-0000-000000000003',  8, null);

-- Florestal (setor 2)
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('manejo',           'a0000000-0000-0000-0000-000000000002', 10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('florestal',        'a0000000-0000-0000-0000-000000000002',  5, null),
  ('georreferenciamento','a0000000-0000-0000-0000-000000000002',10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('georref',          'a0000000-0000-0000-0000-000000000002', 10, null),
  ('projeto florestal','a0000000-0000-0000-0000-000000000002', 10, 'Encaminhei para o setor de engenharia florestal. Em instantes você será atendido(a).'),
  ('inventário',       'a0000000-0000-0000-0000-000000000002',  8, null),
  ('inventario',       'a0000000-0000-0000-0000-000000000002',  8, null),
  ('desmatamento',     'a0000000-0000-0000-0000-000000000002',  8, null),
  ('supressão',        'a0000000-0000-0000-0000-000000000002',  8, null);

-- Administrativo (setor 4)
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('recibo',           'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('boleto',           'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('contrato',         'a0000000-0000-0000-0000-000000000004', 10, 'Encaminhei para o setor administrativo. Em instantes você será atendido(a).'),
  ('pagamento',        'a0000000-0000-0000-0000-000000000004', 10, null),
  ('pagar',            'a0000000-0000-0000-0000-000000000004',  8, null),
  ('nota fiscal',      'a0000000-0000-0000-0000-000000000004', 10, null),
  ('nf',               'a0000000-0000-0000-0000-000000000004',  5, null),
  ('agendamento',      'a0000000-0000-0000-0000-000000000004',  8, null),
  ('agendar',          'a0000000-0000-0000-0000-000000000004',  8, null),
  ('financeiro',       'a0000000-0000-0000-0000-000000000004',  5, null);

-- Recepção (setor 1) — termos genéricos
insert into regras_roteamento (palavra_chave, setor_id, prioridade, resposta_automatica) values
  ('recepção',         'a0000000-0000-0000-0000-000000000001',  5, null),
  ('recepcao',         'a0000000-0000-0000-0000-000000000001',  5, null),
  ('atendente',        'a0000000-0000-0000-0000-000000000001',  3, null),
  ('informação',       'a0000000-0000-0000-0000-000000000001',  3, null),
  ('informacao',       'a0000000-0000-0000-0000-000000000001',  3, null);
