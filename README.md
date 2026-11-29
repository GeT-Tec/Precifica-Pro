# PrecificaPro 2026 — SaaS (Vercel + Supabase + Mercado Pago)

Repositório novo e isolado para o **PrecificaPro**, reaproveitando os padrões de segurança validados do IMOX (RLS anti-recursão, trigger anti-auto-escalação e fluxo OAuth PKCE `/confirm`).

## Estrutura de Arquivos
- `public/index.html` — Layout congelado do PrecificaPro + Login Google / Cadastro (Nome, Telefone, E-mail e Senha) + Paywall + sincronização de produtos salvos.
- `public/confirm.html` — Rota de callback OAuth PKCE (`/confirm`).
- `supabase/migrations/001_precificapro_init.sql` — Tabelas `user_profiles` e `saved_products`, trigger `handle_new_user`, blindagem de `role` e `subscription_status`, e policies RLS.
- `api/config.js` — Entrega segura das variáveis públicas ao front-end.
- `api/create-subscription.js` — Cria assinatura recorrente no Mercado Pago (`/preapproval`) vinculando `external_reference = user.id`.
- `api/webhook-mercadopago.js` — Valida assinatura HMAC (`x-signature`), consulta o status real no Mercado Pago e atualiza `subscription_status` via `service_role`.

## Passo a Passo Rápido (Google Cloud + Supabase + Vercel + Mercado Pago)

### 1. Supabase (Novo Projeto)
1. Crie um projeto novo no Supabase e aplique `supabase/migrations/001_precificapro_init.sql` (no SQL Editor ou via agente do Antigravity).
2. Em **Authentication → Providers → Google**, ative o provedor com seu `Client ID` e `Client Secret` do Google Cloud Console.
3. No **Google Cloud Console**, cadastre em *URIs de redirecionamento autorizados*:
   `https://<SEU_PROJETO>.supabase.co/auth/v1/callback`
4. No Supabase em **Authentication → URL Configuration**:
   - **Site URL:** `https://<seu-app>.vercel.app`
   - **Redirect URLs:** adicione `https://<seu-app>.vercel.app/**` e `http://localhost:3000/**`

### 2. Variáveis de Ambiente na Vercel
Cadastre as variáveis do `.env.example` nas configurações do projeto na Vercel:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(somente servidor — nunca expor no front-end)*
- `MP_ACCESS_TOKEN`
- `MP_WEBHOOK_SECRET`
- `MP_PLAN_AMOUNT` (ex.: `29.90`)
- `APP_URL` (ex.: `https://precificapro.vercel.app`)

### 3. Webhook no Mercado Pago Developers
- Configure a URL de produção do webhook para:
  `https://<seu-app>.vercel.app/api/webhook-mercadopago`
- Marque o evento **Planos e assinaturas (`subscription_preapproval`)**.

## Prompt Pronto para Colar no Google Antigravity
> Agente, abri o novo repositório do **PrecificaPro** (Vercel + Supabase + Mercado Pago).
> 1. Instale as dependências (`npm install`) e valide todos os arquivos sem alterar o layout de `public/index.html`.
> 2. Aplique a migration `supabase/migrations/001_precificapro_init.sql` no meu novo projeto Supabase conectado e confirme que as tabelas `user_profiles`, `saved_products` e as triggers de segurança estão ativas.
> 3. Configure o projeto na Vercel com as variáveis do `.env.example`, faça o primeiro deploy e me traga a URL de produção para eu cadastrar no Google Cloud Console, no Supabase (`Redirect URLs`) e no Webhook do Mercado Pago.
