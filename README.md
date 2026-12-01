<div align="center">

<img src="./public/og-image.png" alt="PrecificaMKT — Um só lugar. Quatro marketplaces." width="720" />

# PrecificaMKT

**Um só lugar. Quatro marketplaces. Precifique com mais clareza onde você vende.**

[![Produção](https://img.shields.io/badge/Produ%C3%A7%C3%A3o-precificamkt.vercel.app-10b981?style=flat-square)](https://precificamkt.vercel.app)
[![Vercel Serverless](https://img.shields.io/badge/Runtime-Vercel%20Serverless-0f172a?style=flat-square)](https://vercel.com)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20Postgres%20%2B%20RLS%20%2B%20Realtime-3ecf8e?style=flat-square)](https://supabase.com)
[![Mercado Pago](https://img.shields.io/badge/Pagamentos-Mercado%20Pago%20(Assinatura%20%2B%20Pix)-009ee3?style=flat-square)](https://www.mercadopago.com.br/developers)
[![DevSecOps CI](https://img.shields.io/badge/Seguran%C3%A7a-DevSecOps%20CI%20Ativo-4f46e5?style=flat-square)](./.github/workflows/security-ci.yml)

</div>

---

## 🎯 A Dor Real que Resolvemos

Quem empreende nos marketplaces brasileiros conhece de perto uma frustração silenciosa: **vender todos os dias, ver o faturamento crescer e, no fim do mês, descobrir que o lucro líquido desapareceu.**

Isso acontece porque calcular preço de venda "no olhômetro" ou em planilhas soltas ignora armadilhas reais de cada plataforma — comissões variáveis por categoria, **degraus abruptos de taxa fixa por faixa de preço**, impostos sobre o faturamento bruto, frete, embalagem e campanhas. Um erro de poucos reais transforma um anúncio campeão de vendas em **prejuízo oculto**.

O **PrecificaMKT** nasce com um propósito claro: **dar clareza, previsibilidade e educação financeira prática ao vendedor brasileiro.** Nossa tecnologia traduz regras complexas de precificação em uma experiência visual intuitiva, rápida e confiável — para que você pare de adivinhar margens e passe a tomar decisões com fundamento, protegendo o caixa do seu negócio todos os dias.

---

## ✨ Principais Recursos da Plataforma

- **📊 Precificação Exata de Margem Líquida (10% a 30%)**
  - Simulação simultânea para **Mercado Livre**, **Shopee**, **TikTok Shop** e **Shein** utilizando a equação exata sobre o preço de venda:
    `Preço = (Custo + Taxa Fixa) ÷ (1 − Comissão% − Imposto% − Margem%)`.
  - **Alerta de Degrau de Faixa:** avisa quando uma pequena variação de preço faz o anúncio cruzar uma faixa de tarifa fixa e corroer a margem.
  - Comparativo visual por composição de custos (custo base, taxas do marketplace, imposto e lucro líquido em R$), detalhamento por plataforma, tabela oficial de referência, **exportação CSV** (com sanitização contra *CSV Injection*) e **salvamento na nuvem** vinculado à conta.

- **⏱️ Onboarding Transparente & Degustação Assistida (5 minutos)**
  - Login via **Google (OAuth PKCE)** ou **E-mail e Senha**.
  - Cadastro completo com validação matemática de **CPF (dígito verificador módulo 11 + bloqueio de duplicidade)**, telefone e aceite formal da **LGPD (Lei nº 13.709/2018)** carimbado no servidor.
  - Liberação imediata de **5 minutos gratuitos** sincronizados com o relógio oficial do servidor (`server_now`), com limpeza automática dos dados de teste caso o usuário opte por não assinar após o término.

- **💳 Planos & Pagamentos Flexíveis (Mercado Pago)**
  - Catálogo centralizado exclusivamente no servidor ([`api/_plans.js`](./api/_plans.js)): **Mensal**, **Trimestral** e **Anual**.
  - Escolha entre **Assinatura Recorrente no Cartão** (`/preapproval`) ou **Pix / Saldo Mercado Pago** (`/checkout/preferences`), com liberação automática via webhook validado criptograficamente.

- **💬 Central de Suporte Interna em Tempo Real**
  - Canal direto de relacionamento dentro do próprio aplicativo (acessível no cabeçalho e no paywall) para dúvidas, sugestões e solicitações de cancelamento.
  - Atualização instantânea via **Supabase Realtime** + *polling* resiliente de contingência e indicador visual de novas respostas — sem perder o texto que está sendo digitado.

- **🛡️ Painel Administrativo (`/admin`)**
  - Acesso protegido por guarda *fail-closed* e verificação estrita de privilégios no banco (`role === 'admin'` / `is_master`).
  - Gestão de assinantes, cortesias temporárias ou vitalícias, planos manuais e visualização de CPF mascarada por padrão.
  - Aba **Atendimento & Cancelamentos** com selo automático **Dentro dos 7 dias** ou **Fora do prazo de 7 dias** (CDC Art. 49), fluxo de retenção, chat em tempo real com o cliente e **modal de confirmação dupla** conectado a um endpoint servidor para cancelamento e estorno no Mercado Pago.

---

## 🏗️ Arquitetura & Estrutura do Projeto

```text
Precifica-Pro/
├── .github/workflows/
│   └── security-ci.yml                  # Pipeline DevSecOps (audit, sintaxe APIs, invariantes e Gitleaks)
├── api/
│   ├── _plans.js                        # Fonte única server-side de planos, preços e durações
│   ├── config.js                        # Entrega segura de config pública (Supabase URL/Anon, serverNow, planos)
│   ├── create-subscription.js           # Criação autenticada de assinatura recorrente (Mercado Pago /preapproval)
│   ├── create-pix-checkout.js           # Criação autenticada de checkout Pix/Saldo (/checkout/preferences)
│   ├── webhook-mercadopago.js           # Webhook HMAC fail-closed, anti-replay, confirmação MP e revogação de estornos
│   └── admin-refund.js                  # Endpoint exclusivo de admin para cancelamento/estorno com X-Idempotency-Key
├── docs/
│   └── BACKEND_BACKLOG.md               # Backlog técnico versionado de escalabilidade, resiliência e produto
├── public/
│   ├── index.html                       # Aplicação principal (Calculadora + Auth + Paywall + Suporte em tempo real)
│   ├── comecar.html                     # Landing page (/comecar) com Teste do Prejuízo Oculto
│   ├── termos.html                      # Termos de Uso e Política de Privacidade LGPD (/termos)
│   ├── confirm.html                     # Callback OAuth PKCE (/confirm)
│   ├── admin.html                       # Painel Administrativo (/admin)
│   ├── og-image.png                     # Imagem oficial de compartilhamento (Open Graph)
│   └── assets/                          # Logotipo oficial e ícones estáticos
├── supabase/migrations/
│   ├── 001_precificapro_init.sql        # Schema inicial (user_profiles, saved_products), RLS e triggers base
│   ├── 002_admin_panel_and_compliance.sql # Admin Master, LGPD/CPF, cortesias e degustação única de 5 min
│   ├── 003_security_hardening.sql       # CPF módulo 11, proteção absoluta ao Master e revogação de grants
│   ├── 005_support_tickets_and_refunds.sql # Central de mensageria, cálculo server-side de 7 dias e auditoria
│   └── 006_enable_support_realtime.sql  # Publicação Supabase Realtime para support_tickets e ticket_messages
├── .env.example                         # Modelo de variáveis de ambiente (sem segredos)
├── package.json                         # Dependência enxuta (@supabase/supabase-js)
└── vercel.json                          # Rewrites de rotas e headers HTTP de segurança
```

> **Nota sobre numeração das migrations:** a numeração **`004`** está reservada para a futura migration de atribuição de leads/UTMs. A `005` e a `006` foram projetadas de forma independente para aplicação direta após a `003`.

---

## 🔒 Segurança, Compliance & Engenharia DevSecOps

O PrecificaMKT foi construído seguindo o princípio de **defesa em profundidade**: nenhuma regra crítica de acesso, preço, prazo ou pagamento confia apenas no navegador.

- **PostgreSQL Row Level Security (RLS) Estrito:** ativo em todas as tabelas (`user_profiles`, `saved_products`, `support_tickets`, `ticket_messages`), com privilégios do papel `anon` 100% revogados e `DELETE`/`TRUNCATE` bloqueados para usuários comuns.
- **Blindagem via Triggers `SECURITY DEFINER`:**
  - `enforce_user_profile_security()` impede auto-escalação de `role`, assinatura ou cortesia, protege o **Admin Master** contra alterações via API (inclusive por outros admins), carimba `terms_accepted_at` no servidor e impede adulteração posterior de CPF/aceite LGPD.
  - `enforce_support_ticket_security()` e `enforce_ticket_message_security()` impedem abertura de múltiplos cancelamentos simultâneos, forja de `sender_role = 'admin'` e adulteração do selo `within_7_days`.
- **Concorrência & Relógio Server-Side:** `start_five_min_trial()` utiliza lock transacional `FOR UPDATE` e retorna `server_now` para impedir disparo duplo ou manipulação do relógio local.
- **Webhook Financeiro *Fail-Closed*:** exige `MP_WEBHOOK_SECRET`, valida HMAC-SHA256 com `crypto.timingSafeEqual`, aplica janela anti-replay de **300 segundos**, consulta o status e o valor real (`BRL`) diretamente na API do Mercado Pago e revoga o acesso automaticamente em eventos `refunded` e `charged_back`.
- **Estorno Administrativo Auditável:** `/api/admin-refund` exige JWT válido + confirmação de `role === 'admin'` no banco, bloqueia ações sobre o `Admin Master`, envia `X-Idempotency-Key` ao Mercado Pago e registra trilha de auditoria no chamado.
- **Proteção HTTP & CI Contínuo:** headers `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` e `Cache-Control: no-store` em `/admin`, `/confirm` e `/api/*` ([`vercel.json`](./vercel.json)), além de validação automática de sintaxe, `npm audit`, invariantes de segurança e varredura de segredos com Gitleaks a cada *push* ([`security-ci.yml`](./.github/workflows/security-ci.yml)).

---

## ⚙️ Guia Rápido de Configuração & Deploy

### 1. Pré-requisitos e Execução Local

```bash
npm install
cp .env.example .env.local
```

Preencha `.env.local` com suas credenciais de desenvolvimento e valide a sintaxe das funções serverless:

```bash
node --check api/_plans.js api/config.js api/create-subscription.js api/create-pix-checkout.js api/webhook-mercadopago.js api/admin-refund.js
```

### 2. Configuração do Supabase

1. Execute as migrations na ordem abaixo no **SQL Editor** do projeto Supabase (ou via integração CLI/MCP):
   - `001_precificapro_init.sql`
   - `002_admin_panel_and_compliance.sql`
   - `003_security_hardening.sql`
   - `005_support_tickets_and_refunds.sql`
   - `006_enable_support_realtime.sql`
2. Em **Authentication → Providers → Google**, ative o login social com seu `Client ID` e `Client Secret` do Google Cloud Console (URI de callback: `https://<SEU_PROJETO>.supabase.co/auth/v1/callback`).
3. Em **Authentication → URL Configuration**:
   - **Site URL:** `https://<seu-dominio>.vercel.app`
   - **Redirect URLs:** `https://<seu-dominio>.vercel.app/**` e `http://localhost:3000/**`

### 3. Variáveis de Ambiente na Vercel

Configure exatamente as chaves descritas em [`.env.example`](./.env.example):

| Variável | Escopo | Descrição |
| :--- | :--- | :--- |
| `SUPABASE_URL` | Público / Servidor | URL base do projeto Supabase |
| `SUPABASE_ANON_KEY` | Público / Servidor | Chave `anon` pública (protegida por RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Somente Servidor** | Chave administrativa usada apenas pelo webhook e `/api/admin-refund` |
| `MP_ACCESS_TOKEN` | **Somente Servidor** | Token privado do Mercado Pago para checkouts, consultas e estornos |
| `MP_WEBHOOK_SECRET` | **Somente Servidor** | Segredo HMAC-SHA256 obrigatório para validar webhooks do Mercado Pago |
| `MP_PLAN_AMOUNT` / `MP_PLAN_MONTHLY` | Servidor | Valor do plano Mensal em BRL (padrão `29.90`) |
| `MP_PLAN_QUARTERLY` | Servidor | Valor do plano Trimestral em BRL (padrão `79.90`) |
| `MP_PLAN_ANNUAL` | Servidor | Valor do plano Anual em BRL (padrão `269.90`) |
| `APP_URL` | Servidor | URL pública em produção (`https://...`, sem barra no final) |

### 4. Webhook no Mercado Pago Developers

1. Cadastre a URL de notificações:
   `https://<seu-dominio>.vercel.app/api/webhook-mercadopago`
2. Selecione **ambos** os eventos obrigatórios:
   - **Planos e assinaturas (`subscription_preapproval`)** — ativações, pausas e cancelamentos recorrentes;
   - **Pagamentos (`payment`)** — confirmações via Pix/Saldo e revogação automática de estornos (`refunded`) e contestações (`charged_back`).

---

## 🧭 Roadmap & Evolução Contínua

A evolução técnica e de produto do PrecificaMKT é documentada de forma contínua em [`docs/BACKEND_BACKLOG.md`](./docs/BACKEND_BACKLOG.md), incluindo:
- **Anti-flood** na Central de Suporte e idempotência transacional via tabela `payment_events`;
- **Política de retenção automatizada (`pg_cron`)** preservando registros de cancelamento/estorno para conformidade jurídica;
- **Migration `004` (UTMs / origem do lead)** para inteligência de aquisição;
- **Área de Tutoriais, Treinamentos e Conteúdos Educacionais** para apoiar ainda mais a jornada do empreendedor.

---

<div align="center">
  <sub>PrecificaMKT • Desenvolvido com foco em clareza financeira, segurança jurídica e resiliência em produção.</sub>
</div>
