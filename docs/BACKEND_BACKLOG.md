# Backlog Técnico de Backend & Resiliência — PrecificaMkt

> Documento vivo e versionado no repositório para registrar melhorias mapeadas de escalabilidade, segurança, resiliência financeira e governança de dados sem risco de esquecimento entre sprints ou chats.

---

## Snapshot Atual do Backend (30/11/2026)

- **Supabase (`udukxewfrciupopwfosk`):**
  - Migrations aplicadas no código/banco: `001`, `002`, `003`, `005` e `006` *(a numeração **`004`** segue reservada para UTMs/origem do lead)*.
  - Tabelas em `public`: `user_profiles`, `saved_products`, `support_tickets`, `ticket_messages` (todas com RLS ativo e `anon` revogado).
  - Realtime ativo em `public.support_tickets` e `public.ticket_messages` (mais polling de fallback no cliente).
  - Uso medido do banco: **12 MB / 500 MB** (`support_tickets` ~72 kB, `ticket_messages` ~48 kB).
- **Serverless APIs (`api/`):**
  - `_plans.js`, `config.js`, `create-subscription.js`, `create-pix-checkout.js`, `webhook-mercadopago.js` (inclui `refunded` / `charged_back`), `admin-refund.js` (cancelamento/estorno autenticado com `X-Idempotency-Key`).

---

## Melhorias Priorizadas

### P1 — Segurança, Anti-Abuso e Consistência Financeira

1. **Trava Anti-Flood / Rate Limiting na Central de Suporte**
   - **Problema:** Embora texto puro consuma pouco espaço (~0,5–1 kB/msg) e já exista limite único de 1 cancelamento aberto por usuário + limites de caracteres (2.000 no motivo / 4.000 por mensagem), um usuário mal-intencionado ainda poderia abrir muitos chamados de dúvida ou disparar mensagens em loop.
   - **Solução proposta:**
     - Na trigger `enforce_support_ticket_security()`: limitar a no máximo **5 chamados em aberto** (`aberto` / `em_atendimento`) por usuário.
     - Na trigger `enforce_ticket_message_security()`: limitar cadência para `customer` (ex.: máximo **10 mensagens por minuto** por usuário/chamado).
   - **Critério de aceite:** Tentativas acima do limite retornam erro amigável sem impactar `admin` nem operações `service_role`.

2. **Idempotência Transacional de Pagamentos (`payment_events`)**
   - **Problema:** Em `api/webhook-mercadopago.js`, a proteção contra duplicidade no Pix usa leitura de `user_profiles.mp_preapproval_id` seguida de `UPDATE`. Dois webhooks simultâneos do mesmo pagamento poderiam disputar corrida e acumular dias extras em `expires_at`.
   - **Solução proposta:**
     - Criar tabela `public.payment_events` com `UNIQUE(provider, event_id, event_type)` + RPC transacional/lock `FOR UPDATE` para garantir processamento exatamente-uma-vez e manter trilha completa de auditoria financeira (aprovações, estornos e chargebacks).
   - **Critério de aceite:** Dois disparos paralelos do mesmo `payment.id` nunca estendem `expires_at` duas vezes.

---

### P2 — Operação, Armazenamento & Resiliência de Rede

3. **Política de Retenção de Mensagens (`pg_cron`) & Mídia**
   - **Regra jurídica (inegociável):** **Nunca apagar automaticamente** chamados/mensagens de `cancelamento` ou com status `cancelado_estornado`, pois servem como prova documental contra chargebacks e cumprimento do prazo de 7 dias (CDC Art. 49).
   - **Solução proposta:**
     - Quando o volume justificar, agendar rotina via `pg_cron` no Supabase para limpar apenas `ticket_messages` (ou arquivar) de chamados de `duvida` / `sugestao` / `outro` com status `encerrado` há mais de **180 dias**.
     - Se no futuro o chat aceitar anexos/prints: armazenar exclusivamente no **Supabase Storage** (com compressão no cliente e política de expiração de 30 dias), **nunca** em colunas no Postgres.

4. **Timeouts Padronizados nas APIs de Checkout**
   - **Contexto:** `webhook-mercadopago.js` e `admin-refund.js` já utilizam `AbortSignal.timeout(...)`.
   - **Solução proposta:** Adicionar `AbortSignal.timeout(8000)` nas chamadas `fetch()` para o Mercado Pago em `api/create-subscription.js` e `api/create-pix-checkout.js`, evitando funções penduradas em caso de degradação externa.

5. **Supabase Auth — Leaked Password Protection**
   - **Contexto:** Apontado pelo `get_advisors` (`auth_leaked_password_protection`).
   - **Solução proposta:** Avaliar ativação da proteção contra senhas vazadas (HaveIBeenPwned) nas configurações de Auth do projeto Supabase (verificar se exige plano Pro no Supabase ou está disponível no painel).

---

### P3 — Evolução de Produto Planejada

6. **Migration `004` — UTMs e Origem do Lead**
   - Adicionar colunas de atribuição (`utm_source`, `utm_medium`, `utm_campaign`, etc.) em `user_profiles`, capturadas em `handle_new_user()` e blindadas contra adulteração em `enforce_user_profile_security()`.

7. **Área de Tutoriais, Treinamentos e Informações**
   - Estruturar backend/controle de acesso (reaproveitando `is_active_subscriber()`) para entrega de conteúdos e materiais exclusivos a assinantes ativos.
