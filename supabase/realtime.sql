-- ============================================================
-- IMAP ATENDE — Ativacao do Supabase Realtime
-- Execute DEPOIS do schema.sql
-- ============================================================

-- Habilitar Realtime nas tabelas que precisam de atualizacao em tempo real

-- MENSAGENS: o bot escuta por pendente_envio; o CRM escuta por novas mensagens
alter publication supabase_realtime add table mensagens;

-- CONVERSAS: o CRM escuta por novas conversas e mudancas de status/setor
alter publication supabase_realtime add table conversas;
