# Guia de Configuracao do Firebase Hosting — do zero

O Firebase Hosting serve o frontend (CRM React) como site estatico com CDN global.

## Resumo rapido

1. Crie conta em [firebase.google.com](https://firebase.google.com)
2. Crie um projeto
3. Instale o Firebase CLI
4. Faca login e inicialize
5. Faca build e deploy

---

## 1. Criar conta no Firebase

1. Acesse [firebase.google.com](https://firebase.google.com)
2. Clique em **Get started** ou **Go to console**
3. Faca login com sua conta Google
4. Aceite os termos se pedido

---

## 2. Criar o projeto

1. No console do Firebase, clique em **Add project** (ou **Criar projeto**)
2. Preencha:
   - **Project name**: `imap-atende` (ou qualquer nome)
3. Google Analytics: pode desativar (nao e necessario para Hosting)
4. Clique em **Create project**
5. Aguarde e clique em **Continue**

---

## 3. Instalar o Firebase CLI

Abra o terminal e rode:

```bash
npm install -g firebase-tools
```

Verifique a instalacao:

```bash
firebase --version
```

Deve mostrar algo como `13.x.x`.

---

## 4. Fazer login

```bash
firebase login
```

Isso abre o navegador para autenticar com sua conta Google. Apos autorizar, volte ao terminal.

---

## 5. Inicializar o projeto

Na pasta `frontend/` do repositorio:

```bash
cd frontend
firebase init hosting
```

O CLI vai fazer perguntas. Responda assim:

```
? Please select an option:
  > Use an existing project
  (selecione o projeto "imap-atende" que voce criou)

? What do you want to use as your public directory?
  > dist

? Configure as a single-page app (rewrite all urls to /index.html)?
  > Yes

? Set up automatic builds and deploys with GitHub?
  > No

? File dist/index.html already exists. Overwrite?
  > No
```

Isso cria dois arquivos:
- `.firebaserc` — vincula ao seu projeto
- `firebase.json` — ja existe no repositorio (com a config correta)

---

## 6. Configurar variaveis de ambiente

Antes do build, crie o arquivo `frontend/.env`:

```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Substitua pelos valores do seu projeto Supabase (veja o Guia do Supabase).

---

## 7. Build e deploy

```bash
# Na pasta frontend/
npm run build          # gera a pasta dist/
firebase deploy --only hosting
```

Apos o deploy, o CLI mostra a URL do site:

```
Hosting URL: https://imap-atende.web.app
```

Acesse essa URL e faca login com um dos atendentes.

---

## 8. Atualizar o site

Sempre que fizer mudancas no frontend:

```bash
cd frontend
npm run build
firebase deploy --only hosting
```

O deploy leva ~10 segundos e ja fica no ar.

---

## Dominio personalizado (opcional)

Se quiser usar um dominio proprio (ex: `atende.suaempresa.com.br`):

1. No console do Firebase, va em **Hosting**
2. Clique em **Add custom domain**
3. Digite o dominio
4. O Firebase mostra os registros DNS que voce precisa adicionar
5. Adicione os registros no painel do seu provedor de dominio
6. Aguarde a propagacao (pode levar ate 24h)
7. O Firebase gera certificado SSL automaticamente

---

## Custos

| Recurso | Plano Spark (gratuito) |
|---|---|
| Hosting | 10 GB de armazenamento |
| Transferencia | 360 MB/dia |
| Dominios | Ilimitados |
| SSL | Automatico e gratuito |

Para um painel usado por 5 atendentes, o plano gratuito e mais que suficiente.

---

## Solucao de problemas

| Problema | Solucao |
|---|---|
| `firebase: command not found` | Rode `npm install -g firebase-tools` |
| Pagina em branco apos deploy | Verifique se o `public` no firebase.json esta como `dist` |
| Login nao funciona | Verifique se as variaveis VITE_SUPABASE_* estao corretas no .env e se fez `npm run build` depois de alterar |
| 404 ao recarregar pagina | Verifique se o `firebase.json` tem o rewrite `"destination": "/index.html"` |
| `Error: No project active` | Rode `firebase use --add` e selecione o projeto |
