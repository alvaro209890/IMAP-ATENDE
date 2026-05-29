# IMAP Atende

Sistema de auto-atendimento WhatsApp com CRM para empresa de engenharia florestal e ambiental.

O cliente manda mensagem no WhatsApp, o sistema classifica automaticamente a intencao (por menu, palavras-chave ou IA) e direciona para o setor correto. Os atendentes respondem pelo painel web (CRM), e o bot envia a resposta de volta pelo WhatsApp.

---

## Indice

- [Arquitetura](#arquitetura)
- [Stack tecnologica](#stack-tecnologica)
- [Estrutura do repositorio](#estrutura-do-repositorio)
- [Pre-requisitos](#pre-requisitos)
- [Configuracao do Supabase](#configuracao-do-supabase)
- [Rodar localmente](#rodar-localmente)
- [Variaveis de ambiente](#variaveis-de-ambiente)
- [Deploy no Render (backend)](#deploy-no-render-backend)
- [Deploy no Firebase Hosting (frontend)](#deploy-no-firebase-hosting-frontend)
- [Fluxo de auto-atendimento](#fluxo-de-auto-atendimento)
- [Setores e equipe](#setores-e-equipe)
- [Banco de dados](#banco-de-dados)
- [Classificacao de intencao (IA)](#classificacao-de-intencao-ia)
- [Seguranca e LGPD](#seguranca-e-lgpd)
- [Proximos passos](#proximos-passos)
- [Licenca](#licenca)

---

## Arquitetura

```
Cliente WhatsApp
   |
   | mensagem
   v
+------------------------------------------+
| Bot Baileys (Node/TS)                    |
| - Recebe mensagem                        |
| - Salva no Supabase                      |
| - Classifica intencao (menu/keywords/IA) |
| - Define setor e responde automaticamente|
| - Escuta Realtime para enviar respostas  |
+------------------------------------------+
   |                         ^
   | grava                   | le (Realtime)
   v                         |
+------------------------------------------+
| Supabase                                 |
| - Postgres (tabelas, RLS)                |
| - Auth (login dos atendentes)            |
| - Realtime (mensagens e conversas)       |
| - Storage (arquivos/documentos)          |
+------------------------------------------+
   ^                         |
   | grava resposta          | le conversas
   |                         v
+------------------------------------------+
| CRM React (Vite)                         |
| - Login por setor                        |
| - Lista de conversas (tempo real)        |
| - Chat com historico                     |
| - Upload de arquivos                     |
| - Redirecionar conversa                  |
| - Gerenciar regras de roteamento         |
+------------------------------------------+
```

**Regra de ouro**: o frontend nunca fala direto com o WhatsApp. Quando o atendente envia uma resposta no CRM, ela e gravada no Supabase com `status_envio = 'pendente_envio'`. O bot Baileys escuta via Realtime, detecta a mensagem pendente, envia pelo WhatsApp e atualiza o status para `enviada`. Assim o painel e o bot ficam totalmente desacoplados e o Supabase e a unica fonte de verdade.

---

## Stack tecnologica

| Componente | Tecnologia | Motivo |
|---|---|---|
| Backend / Bot | Node.js + TypeScript + Express | Runtime leve, Baileys so funciona com Node |
| Conexao WhatsApp | Baileys (`@whiskeysockets/baileys`) | WhatsApp Web nao oficial, gratuito |
| Banco de dados | Supabase (Postgres) | Postgres robusto, RLS nativo, SDK otimo |
| Autenticacao | Supabase Auth | Login pronto, integrado com RLS |
| Tempo real | Supabase Realtime | Push de mensagens sem polling |
| Arquivos | Supabase Storage | Upload de PDFs, imagens |
| Frontend CRM | React + Vite + TypeScript | Build rapido, tipagem segura |
| IA de classificacao | Groq API (llama-3.1-8b-instant) | Inferencia rapida e gratuita (tier free) |
| Hospedagem backend | Render (Web Service) | Deploy simples com git push |
| Hospedagem frontend | Firebase Hosting | CDN global, gratis para sites estaticos |

---

## Estrutura do repositorio

```
IMAP_ATENDE/
|
|-- backend/                          # Servidor Node.js (bot + API)
|   |-- src/
|   |   |-- config.ts                 # Variaveis de ambiente centralizadas
|   |   |-- index.ts                  # Express + inicializacao do bot
|   |   |-- db/
|   |   |   |-- supabase.ts           # Cliente Supabase (service_role)
|   |   |-- routing/
|   |   |   |-- index.ts              # Orquestrador de roteamento (cascata)
|   |   |   |-- menu.ts               # Logica do menu numerico (1-4)
|   |   |   |-- keywords.ts           # Busca por palavras-chave no banco
|   |   |   |-- groq.ts               # Classificacao de intencao via IA
|   |   |-- whatsapp/
|   |   |   |-- connection.ts         # Conexao Baileys, QR, reconexao
|   |   |   |-- auth-state.ts         # Auth state persistido no Supabase
|   |   |   |-- message-handler.ts    # Processa mensagens recebidas
|   |   |   |-- sender.ts             # Listener Realtime -> envia pelo WA
|   |   |-- types/
|   |       |-- qrcode-terminal.d.ts  # Tipagem para lib sem @types
|   |-- package.json
|   |-- tsconfig.json
|   |-- .env.example
|
|-- frontend/                         # CRM React (painel dos atendentes)
|   |-- src/
|   |   |-- main.tsx                  # Entry point
|   |   |-- App.tsx                   # Layout, rotas, sidebar
|   |   |-- lib/
|   |   |   |-- supabase.ts           # Cliente Supabase (anon key)
|   |   |-- hooks/
|   |   |   |-- useAuth.ts            # Login, logout, dados do atendente
|   |   |   |-- useConversas.ts       # Lista de conversas com Realtime
|   |   |   |-- useMensagens.ts       # Mensagens do chat com Realtime
|   |   |-- pages/
|   |       |-- Login.tsx             # Tela de login
|   |       |-- Conversas.tsx         # Lista de conversas por setor
|   |       |-- Chat.tsx              # Tela de conversa (chat)
|   |       |-- Configuracoes.tsx     # Gerenciar regras de roteamento
|   |-- firebase.json                 # Config do Firebase Hosting
|   |-- package.json
|   |-- vite.config.ts
|   |-- .env.example
|
|-- supabase/                         # Scripts SQL
|   |-- schema.sql                    # DDL: tabelas, indices, triggers
|   |-- seeds.sql                     # Dados iniciais: setores, regras
|   |-- rls.sql                       # Row Level Security (politicas)
|   |-- realtime.sql                  # Ativacao do Realtime
|
|-- README.md                         # Este arquivo
|-- .gitignore
```

---

## Pre-requisitos

- **Node.js** >= 18
- **npm** >= 9
- Conta no **Supabase** (gratuito): [supabase.com](https://supabase.com)
- Conta no **Render** (gratuito): [render.com](https://render.com)
- Conta no **Firebase** (gratuito): [firebase.google.com](https://firebase.google.com)
- Chave de API da **Groq** (gratuito): [console.groq.com](https://console.groq.com)
- Um **numero de WhatsApp secundario** para o bot (recomendado)

---

## Configuracao do Supabase

### Passo 1: Criar o projeto

1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto.
2. Anote as seguintes informacoes (em **Settings > API**):
   - **Project URL** — ex: `https://xxxxx.supabase.co`
   - **anon public key** — usada no frontend
   - **service_role key** — usada APENAS no backend (nunca no frontend!)

### Passo 2: Executar os scripts SQL

No **SQL Editor** do painel Supabase, execute nesta ordem:

| Ordem | Arquivo | O que faz |
|---|---|---|
| 1 | `supabase/schema.sql` | Cria 7 tabelas, indices, constraints e 2 triggers |
| 2 | `supabase/seeds.sql` | Insere 4 setores e 27 regras de roteamento |
| 3 | `supabase/rls.sql` | Habilita RLS e cria politicas de acesso por setor |
| 4 | `supabase/realtime.sql` | Ativa Realtime nas tabelas `mensagens` e `conversas` |

### Passo 3: Criar usuarios no Authentication

Em **Authentication > Users**, crie uma conta (email + senha) para cada atendente:

| Nome | Setor | Funcao |
|---|---|---|
| Andreia | Recepcao | Recepcionista |
| Cristiano | Florestal | Engenheiro Florestal |
| Ellen | Ambiental | Engenheira Ambiental |
| Pamela | Administrativo | Representante Administrativa |
| Alvaro | Administrativo | Setor Administrativo |

Apos criar, copie o UUID de cada usuario e descomente o bloco INSERT no `seeds.sql`:

```sql
-- Rode: select id, email from auth.users;
-- Substitua os placeholders <UUID_XXXXX> pelos UUIDs reais
insert into atendentes (id, nome, funcao, setor_id, telefone) values
  ('uuid-da-andreia',   'Andreia',   'Recepcionista',               'a0000000-...0001', null),
  ('uuid-do-cristiano', 'Cristiano', 'Engenheiro Florestal',        'a0000000-...0002', null),
  -- ...
```

### Passo 4: Criar bucket no Storage

Em **Storage**, crie um bucket chamado **`atendimento`** com acesso **publico**. Ele armazenara documentos e imagens enviados pelos atendentes.

---

## Rodar localmente

### Backend

```bash
cd backend
cp .env.example .env       # Copie e preencha com seus dados
npm install                # Instala dependencias
npm run dev                # Inicia em modo desenvolvimento (hot reload)
```

Na primeira execucao, um **QR Code** aparece no terminal. Escaneie-o com o WhatsApp:
1. Abra o WhatsApp no celular
2. Va em **Dispositivos conectados > Conectar dispositivo**
3. Escaneie o QR

Apos escanear, a sessao fica salva no Supabase. Reiniciar o servidor **nao** exige novo QR.

### Frontend

```bash
cd frontend
cp .env.example .env       # Copie e preencha com seus dados
npm install                # Instala dependencias
npm run dev                # Inicia em http://localhost:5173
```

Faca login com o email/senha de um dos atendentes criados no Supabase Auth.

---

## Variaveis de ambiente

### Backend (`backend/.env`)

| Variavel | Obrigatoria | Descricao |
|---|---|---|
| `PORT` | Nao | Porta HTTP (Render define automaticamente, local padrao 3000) |
| `SUPABASE_URL` | Sim | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Sim | Chave service_role — NUNCA exponha no frontend |
| `GROQ_API_KEY` | Nao* | Chave da API Groq para classificacao de intencao |
| `NOME_EMPRESA` | Nao | Nome exibido no menu do WhatsApp (padrao: "Empresa") |

> *Sem a chave Groq, a classificacao por IA e desabilitada. O roteamento funciona apenas por menu numerico e palavras-chave, com fallback para a Recepcao.

### Frontend (`frontend/.env`)

| Variavel | Obrigatoria | Descricao |
|---|---|---|
| `VITE_SUPABASE_URL` | Sim | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Sim | Chave publica (anon) do Supabase |

---

## Deploy no Render (backend)

1. No [Render](https://render.com), crie um **Web Service** conectado ao repositorio GitHub.
2. Configure:
   - **Root directory**: `backend`
   - **Runtime**: Node
   - **Build command**: `npm install && npm run build`
   - **Start command**: `npm start`
3. Adicione todas as variaveis de ambiente no painel do Render.
4. Apos o primeiro deploy, acesse **Logs** no painel para escanear o QR Code.

### Spin-down no tier gratuito

No plano gratuito, o Render dorme o servico apos ~15 min sem requisicoes, derrubando a conexao do WhatsApp.

| Cenario | Solucao |
|---|---|
| **Testes** | Configure um ping externo em [cron-job.org](https://cron-job.org) para fazer `GET https://seu-servico.onrender.com/health` a cada 10 min |
| **Producao** | Use o plano Starter (US$ 7/mes) que elimina o spin-down |

A sessao do Baileys esta persistida no Supabase. Mesmo que o servico durma e acorde, ele reconecta **sem novo QR Code**.

---

## Deploy no Firebase Hosting (frontend)

```bash
cd frontend
npm run build                              # Gera build de producao em dist/

# Se for a primeira vez:
npm install -g firebase-tools              # Instala CLI do Firebase
firebase login                             # Autentica
firebase init hosting                      # Selecione o projeto, public: dist, SPA: yes

# Deploy:
firebase deploy --only hosting
```

O arquivo `firebase.json` ja esta configurado com rewrite para SPA (todas as rotas redirecionam para `index.html`).

---

## Fluxo de auto-atendimento

```
Cliente envia mensagem
        |
        v
  E conversa nova?
   /          \
  SIM         NAO
   |            |
   v            v
Envia menu   Conversa ja tem setor?
de boas-      /          \
vindas      SIM          NAO
              |            |
              v            v
        Mensagem       Roteamento em cascata:
        salva no       1. Menu numerico (1-4)
        historico      2. Palavras-chave (banco)
                       3. IA Groq (se 1 e 2 falharam)
                       4. Fallback -> Recepcao
                              |
                              v
                       Define setor na conversa
                       Envia resposta automatica
                              |
                              v
                       Atendente ve no CRM
                       Assume a conversa
                       Responde pelo painel
                              |
                              v
                       Bot envia resposta
                       pelo WhatsApp
```

### Menu enviado ao cliente

```
Ola! Voce esta falando com a [NOME_EMPRESA]. Como posso te direcionar?

1 - CAR / regularizacao ambiental
2 - Licenciamento e projetos florestais
3 - Financeiro / recibos / contratos
4 - Falar com a recepcao
```

---

## Setores e equipe

| Setor | Responsaveis | Tipo de demanda |
|---|---|---|
| **Recepcao** | Andreia | Triagem, duvidas gerais, redirecionamento manual |
| **Florestal** | Cristiano | Manejo, projetos florestais, georreferenciamento |
| **Ambiental** | Ellen | CAR, licenciamento ambiental, outorga de agua |
| **Administrativo** | Pamela, Alvaro | Recibos, contratos, boletos, agendamentos |

A **Recepcao** ve todas as conversas e pode redirecionar para qualquer setor. Os demais atendentes veem apenas as conversas do seu proprio setor.

---

## Banco de dados

### Tabelas

| Tabela | Funcao |
|---|---|
| `setores` | 4 setores da empresa |
| `atendentes` | Usuarios do CRM (referencia `auth.users`) |
| `contatos` | Clientes que falam pelo WhatsApp |
| `conversas` | Cada conversa entre cliente e empresa |
| `mensagens` | Cada mensagem individual (entrada/saida) |
| `regras_roteamento` | Palavras-chave para direcionamento automatico |
| `whatsapp_sessao` | Credenciais do Baileys (auth state) |

### Row Level Security (RLS)

Todas as tabelas tem RLS habilitado. O bot usa `service_role key` (bypassa RLS). O frontend usa `anon key` (respeita RLS).

| Regra | Quem ve |
|---|---|
| Conversas | Atendente ve so as do seu setor. Recepcao ve todas. |
| Mensagens | Mesma logica das conversas (join) |
| Regras de roteamento | Todos leem. So Recepcao cria/edita/deleta. |
| `whatsapp_sessao` | Ninguem via frontend (nenhuma policy) |

### Triggers automaticos

- `atualizada_em` na tabela `conversas` — atualiza a cada UPDATE
- `ultima_mensagem_em` — atualiza na conversa toda vez que uma mensagem e inserida

---

## Classificacao de intencao (IA)

A classificacao por IA e usada **apenas como ultimo recurso**, quando o menu numerico e as palavras-chave nao identificaram o setor.

- **API**: Groq (`https://api.groq.com/openai/v1/chat/completions`)
- **Modelo**: `llama-3.1-8b-instant` (rapido, gratuito ate ~30 req/min)
- **Formato**: JSON com `{ "setor": "...", "confianca": 0.0-1.0 }`
- **Limiar**: confianca < 0.6 direciona para Recepcao
- **Fallback**: erro 429 (rate limit) ou falha de parse tambem direcionam para Recepcao

**Exemplo**: cliente manda "preciso de um recibo do CAR"
1. Menu numerico? Nao (nao e um numero)
2. Palavra-chave "recibo"? Sim, prioridade 10 -> **Administrativo**
3. (IA nem e chamada porque a palavra-chave resolveu)

**Exemplo 2**: cliente manda "quero saber sobre a situacao da minha propriedade"
1. Menu numerico? Nao
2. Palavras-chave? Nenhuma bate
3. IA classifica como "ambiental" com confianca 0.78 -> **Ambiental**

---

## Seguranca e LGPD

### Medidas implementadas

- **RLS habilitado** em todas as tabelas com politicas por setor
- **service_role key** usada exclusivamente no backend
- **anon key** no frontend (acesso limitado pelo RLS)
- Sessao do WhatsApp armazenada no banco, nao em disco
- Nenhum segredo no codigo fonte (tudo via variaveis de ambiente)
- Senhas gerenciadas pelo Supabase Auth (bcrypt, nunca em texto puro)

### Politica de privacidade (recomendacao)

Este sistema armazena dados pessoais e conversas de clientes. E necessario:

1. **Informar os clientes** que as conversas sao armazenadas para fins de atendimento
2. **Definir um prazo de retencao** (ex: 12 meses) e implementar limpeza periodica
3. **Nao logar conteudo sensivel** de mensagens em texto puro em producao
4. **Restringir acesso** ao banco de dados apenas a pessoas autorizadas

### Nota sobre o Baileys

O Baileys e uma biblioteca **nao oficial** do WhatsApp Web. Recomendacoes importantes:

- Use um **numero secundario** dedicado ao atendimento
- **Nunca faca disparos em massa** — risco alto de bloqueio pela Meta
- O codigo esta **preparado para migracao** futura para a API oficial (Cloud API) sem reescrever o sistema — o Supabase continua sendo a fonte de verdade

---

## Proximos passos

### Curto prazo (MVP → v1.0)

- [ ] **Notificacoes**: sons e badges de mensagens nao lidas no CRM
- [ ] **Indicador de digitando**: mostrar quando o cliente esta digitando
- [ ] **Mensagens de audio**: player de audio no CRM para ouvir mensagens de voz
- [ ] **Preview de imagens**: exibir imagens recebidas inline no chat
- [ ] **Busca de conversas**: campo de busca por nome do contato ou conteudo
- [ ] **Testes automatizados**: testes unitarios no roteamento e integracao no handler

### Medio prazo (v1.x)

- [ ] **Dashboard/metricas**: quantidade de atendimentos por setor, tempo medio de resposta, conversas encerradas por periodo
- [ ] **Respostas rapidas**: biblioteca de mensagens pre-definidas para agilizar atendimento
- [ ] **Tags nos contatos**: categorizar clientes (proprietario, empresa, orgao publico)
- [ ] **Historico de conversas encerradas**: consultar conversas antigas de um contato
- [ ] **Multiplos atendentes por conversa**: permitir que mais de um atendente participe
- [ ] **Fila de espera visivel**: cliente recebe posicao na fila quando o setor esta ocupado

### Longo prazo (v2.0)

- [ ] **Migracao para API oficial do WhatsApp (Cloud API)**: elimina risco de bloqueio do Baileys, requer conta Business verificada
- [ ] **Chatbot com IA generativa**: respostas automaticas para perguntas frequentes antes de encaminhar ao atendente
- [ ] **Integracao com calendario**: agendamento automatico de visitas tecnicas
- [ ] **App mobile para atendentes**: app nativo (React Native) para atender pelo celular
- [ ] **Webhooks**: notificar sistemas externos quando conversas mudam de status
- [ ] **Multi-empresa**: suportar mais de uma empresa no mesmo sistema (multi-tenant)

---

## Licenca

Este projeto e de uso privado. Todos os direitos reservados.
