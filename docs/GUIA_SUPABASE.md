# Guia de Configuracao do Supabase — do zero

## Resumo rapido

1. Crie conta em [supabase.com](https://supabase.com)
2. Crie um projeto novo
3. Copie as 3 chaves (URL, anon key, service_role key)
4. Cole o arquivo `supabase/SETUP_COMPLETO.sql` no SQL Editor e clique RUN
5. Crie os 5 usuarios em Authentication > Users
6. Rode o INSERT de atendentes com os UUIDs
7. Crie o bucket "atendimento" no Storage

Detalhes abaixo.

---

## 1. Criar conta

1. Acesse [supabase.com](https://supabase.com)
2. Clique em **Start your project**
3. Crie conta com GitHub (mais rapido) ou e-mail

---

## 2. Criar o projeto

1. Clique em **New Project**
2. Preencha:
   - **Name**: `imap-atende`
   - **Database Password**: crie uma senha forte e anote
   - **Region**: a mais proxima (ex: South America se disponivel)
   - **Plan**: Free
3. Clique em **Create new project**
4. Aguarde ~2 minutos

---

## 3. Copiar as chaves

Va em **Project Settings** (engrenagem) > **API**:

| Chave | Onde usar | Variavel |
|---|---|---|
| **Project URL** | Backend + Frontend | `SUPABASE_URL` / `VITE_SUPABASE_URL` |
| **anon public** | Frontend | `VITE_SUPABASE_ANON_KEY` |
| **service_role** | Backend (NUNCA no frontend!) | `SUPABASE_SERVICE_ROLE_KEY` |

---

## 4. Rodar o SQL

1. No menu lateral, clique em **SQL Editor**
2. Clique em **New query**
3. Abra o arquivo `supabase/SETUP_COMPLETO.sql` do repositorio
4. Copie **todo o conteudo** e cole no editor
5. Clique em **Run**
6. Deve aparecer "Success" — isso cria todas as 9 tabelas, indices, triggers, regras de roteamento, RLS e Realtime de uma vez

Para verificar, va em **Table Editor** — deve ter 9 tabelas e a tabela `setores` deve ter 4 registros.

---

## 5. Criar os usuarios

1. Va em **Authentication** > **Users**
2. Para cada atendente, clique em **Add user** > **Create new user**:

| Nome | E-mail sugerido | Setor |
|---|---|---|
| Andreia | andreia@suaempresa.com | Recepcao |
| Cristiano | cristiano@suaempresa.com | Florestal |
| Ellen | ellen@suaempresa.com | Ambiental |
| Pamela | pamela@suaempresa.com | Administrativo |
| Alvaro | alvaro@suaempresa.com | Administrativo |

3. Marque **Auto Confirm User** em cada um
4. Defina uma senha e anote

---

## 6. Inserir os atendentes

1. Na tabela de usuarios, anote o **User UID** de cada um
2. Va em **SQL Editor** > **New query**
3. Cole e ajuste:

```sql
insert into atendentes (id, nome, funcao, setor_id) values
  ('UUID-ANDREIA',   'Andréia',   'Recepcionista',                'a0000000-0000-0000-0000-000000000001'),
  ('UUID-CRISTIANO', 'Cristiano', 'Engenheiro Florestal',         'a0000000-0000-0000-0000-000000000002'),
  ('UUID-ELLEN',     'Ellen',     'Engenheira Ambiental',         'a0000000-0000-0000-0000-000000000003'),
  ('UUID-PAMELA',    'Pamela',    'Representante Administrativa', 'a0000000-0000-0000-0000-000000000004'),
  ('UUID-ALVARO',    'Álvaro',    'Setor Administrativo',         'a0000000-0000-0000-0000-000000000004');
```

4. Substitua cada `UUID-XXX` pelo UUID real e clique **Run**

Dica: para ver os UUIDs rode `select id, email from auth.users;`

---

## 7. Criar bucket no Storage

1. Va em **Storage** no menu lateral
2. Clique em **New bucket**
3. Nome: `atendimento`
4. Marque **Public bucket**: SIM
5. Clique **Create bucket**
6. Va na aba **Policies** do bucket
7. Crie uma policy:
   - Operation: **INSERT**
   - Target roles: **authenticated**
   - USING: `true`
   - WITH CHECK: `true`

---

## Pronto!

O Supabase esta configurado. Agora preencha os `.env`:

**backend/.env**
```
PORT=3000
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
GROQ_API_KEY=gsk_...
NOME_EMPRESA=Sua Empresa
```

**frontend/.env**
```
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

---

## Solucao de problemas

| Problema | Solucao |
|---|---|
| "Invalid API key" | Verifique se copiou a chave certa (anon no front, service_role no back) |
| Atendente nao ve conversas | Confira se o setor_id do atendente esta correto na tabela |
| Realtime nao funciona | Verifique em Database > Replication se mensagens e conversas estao na publicacao |
| "permission denied" | Verifique se rodou o SETUP_COMPLETO.sql inteiro |
