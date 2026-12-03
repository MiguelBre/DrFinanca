# Configuração do Supabase (passo a passo)

Tempo estimado: 10 minutos. Faça uma vez por projeto.

## 1. Criar o projeto
1. Acesse https://supabase.com e crie uma conta (pode ser com GitHub).
2. **New project** → nome `doutor-financa`, defina uma senha do banco (guarde-a) e escolha a região **South America (São Paulo)**.
3. Aguarde o projeto ficar pronto (~2 min).

## 2. Criar as tabelas
1. Menu lateral → **SQL Editor** → **New query**.
2. Copie TODO o conteúdo de [`supabase/schema.sql`](../supabase/schema.sql), cole e clique em **Run**.
3. Deve aparecer "Success. No rows returned". O script pode ser executado de novo sem problema.

## 3. Pegar as chaves do app
1. **Project Settings → API** (ou **Data API**).
2. Copie **Project URL** e a chave **anon / publishable**.
3. Na raiz do projeto, copie `.env.example` para `.env.local` e cole os valores:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   ⚠️ Nunca coloque a chave **service_role** no app.

## 4. Autenticação e e-mails (código de 6 dígitos)
O app confirma o cadastro e recupera a senha por **código de 6 dígitos digitado no próprio app**
(decisão da equipe, 02/12/2026): o usuário não sai do app e não há página externa.

### 4.1 Envio de e-mail próprio (SMTP) — obrigatório para editar os modelos
O Supabase só permite personalizar os modelos de e-mail com **SMTP customizado**. Usamos um **Gmail dedicado
ao app** (gratuito, ~500 e-mails/dia, sem domínio próprio). As senhas ficam só com a equipe.

1. Crie um Gmail só do app (ex.: `doutorfinanca.app@gmail.com`) e ative a **verificação em duas etapas**.
2. Gere uma **senha de app** em `myaccount.google.com/apppasswords` (nome: "Supabase").
3. **Authentication → Emails → SMTP Settings → Enable Custom SMTP**:

   | Campo | Valor |
   |---|---|
   | Sender email | o Gmail do app |
   | Sender name | `Doutor Finança` |
   | Host | `smtp.gmail.com` |
   | Port | `587` |
   | Username | o Gmail do app |
   | Password | a senha de app (16 letras) |

4. **Authentication → Rate Limits:** o limite de e-mails por hora passa a valer (padrão baixo); ajuste se
   necessário.

### 4.2 Modelos de e-mail (Authentication → Emails → Templates)
**Confirm signup** — assunto: `Seu código de confirmação — Doutor Finança`
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#14201C">
  <h2 style="color:#0E7C66;margin-bottom:4px">Doutor Finança</h2>
  <p>Olá! Use o código abaixo no app para confirmar seu e-mail:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#0E7C66">{{ .Token }}</p>
  <p style="color:#5E6B66;font-size:13px">O código expira em 1 hora. Se você não criou uma conta, ignore este e-mail.</p>
</div>
```

**Reset Password** — assunto: `Seu código para nova senha — Doutor Finança`
```html
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#14201C">
  <h2 style="color:#0E7C66;margin-bottom:4px">Doutor Finança</h2>
  <p>Use o código abaixo no app para criar uma nova senha:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#0E7C66">{{ .Token }}</p>
  <p style="color:#5E6B66;font-size:13px">O código expira em 1 hora. Se você não pediu, ignore este e-mail.</p>
</div>
```
⚠️ Sem `{{ .Token }}` o Supabase envia **link**, que abre uma página externa (o "Site URL", que por padrão
é `http://localhost:3000` e não abre no celular). Com o código não há link nenhum.

### 4.3 Outras opções
**Authentication → Sign In / Providers → Email**:
- **Confirm email**: ligado (o app pede o código).
- **Email OTP Length**: recomendado `6` (mais fácil de digitar). O app aceita qualquer tamanho de 6 a 10
  dígitos, então funciona mesmo se ficar no padrão do Supabase (8).
- **Minimum password length**: 8 (RNF002).

## 5. Rodar o app
```bash
npm install
npx expo start
```
Escaneie o QR code com o app **Expo Go** (Android/iOS). Celular e computador na mesma rede Wi-Fi;
se não conectar, use `npx expo start --tunnel`.

## Observações
- Projetos gratuitos do Supabase **pausam após 7 dias sem uso**. Antes de apresentar, abra o painel e
  clique em "Restore" se estiver pausado.
