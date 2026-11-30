-- ============================================================================
-- PrecificaMkt — Migration 005: Central de Mensageria, Cancelamento & Estornos
-- Projeto Supabase: udukxewfrciupopwfosk
-- Independente da Migration 004 (pode ser aplicada diretamente apos 003)
-- ============================================================================

-- 1. Rastreamento de ativacao de assinatura paga para calculo server-side dos 7 dias (CDC Art. 49)
alter table public.user_profiles
  add column if not exists subscription_activated_at timestamptz;

update public.user_profiles
   set subscription_activated_at = subscription_updated_at
 where subscription_activated_at is null
   and subscription_status = 'active'
   and plan_type in ('monthly', 'quarterly', 'annual')
   and subscription_updated_at is not null;

-- 2. Atualiza enforce_user_profile_security() preservando 100% das travas da 003
--    e carimbando subscription_activated_at automaticamente no servidor
create or replace function public.enforce_user_profile_security()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
  v_internal_rpc text;
begin
  v_jwt_role := coalesce(auth.role(), '');
  v_internal_rpc := coalesce(current_setting('app.internal_rpc', true), '');

  -- Permite operacoes diretas do banco (SQL Editor / triggers internas sem JWT) ou backend service_role
  if v_jwt_role = 'service_role' or auth.uid() is null then
    if tg_op = 'INSERT'
       and new.subscription_status = 'active'
       and new.plan_type in ('monthly', 'quarterly', 'annual')
       and new.subscription_activated_at is null then
      new.subscription_activated_at := now();
    elsif tg_op = 'UPDATE'
       and new.subscription_status = 'active'
       and new.plan_type in ('monthly', 'quarterly', 'annual')
       and (
         old.subscription_status is distinct from 'active'
         or new.mp_preapproval_id is distinct from old.mp_preapproval_id
         or old.subscription_activated_at is null
       ) then
      new.subscription_activated_at := now();
    end if;

    new.updated_at := now();
    return new;
  end if;

  -- Permite transicao controlada exclusiva da RPC SECURITY DEFINER start_five_min_trial
  if tg_op = 'UPDATE' and v_internal_rpc = 'start_five_min_trial' then
    if new.is_master is distinct from old.is_master
       or new.role is distinct from old.role
       or new.subscription_status is distinct from old.subscription_status
       or new.access_exempt is distinct from old.access_exempt
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id
       or new.subscription_activated_at is distinct from old.subscription_activated_at then
      raise exception 'Acesso negado: operacao interna invalida.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  -- Nenhum usuario autenticado (nem admin) pode atribuir ou remover is_master
  if tg_op = 'INSERT' and new.is_master = true then
    raise exception 'Acesso negado: is_master so pode ser definido diretamente no banco de dados.';
  end if;

  if tg_op = 'UPDATE' and new.is_master is distinct from old.is_master then
    raise exception 'Acesso negado: is_master so pode ser alterado diretamente no banco de dados.';
  end if;

  -- Protecao total ao Admin Master: nenhum outro admin pode alterar qualquer dado seu;
  -- e nem o proprio Master via API pode alterar seus atributos de privilegio/assinatura
  if tg_op = 'UPDATE' and old.is_master = true then
    if auth.uid() is distinct from old.id then
      raise exception 'Acesso negado: nenhum outro administrador pode alterar o Admin Master.';
    end if;

    if new.role is distinct from old.role
       or new.subscription_status is distinct from old.subscription_status
       or new.plan_type is distinct from old.plan_type
       or new.expires_at is distinct from old.expires_at
       or new.trial_started_at is distinct from old.trial_started_at
       or new.access_exempt is distinct from old.access_exempt
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id
       or new.subscription_activated_at is distinct from old.subscription_activated_at then
      raise exception 'Acesso negado: o Admin Master so pode ser alterado diretamente no banco de dados.';
    end if;
  end if;

  -- Carimba horario oficial do servidor no primeiro aceite LGPD (ignora relogio do navegador)
  if tg_op = 'INSERT' and new.terms_accepted_at is not null then
    new.terms_accepted_at := now();
  elsif tg_op = 'UPDATE' and old.terms_accepted_at is null and new.terms_accepted_at is not null then
    new.terms_accepted_at := now();
  end if;

  -- Administrador autenticado gerenciando usuarios nao-master
  if public.current_user_role() = 'admin' then
    if tg_op = 'UPDATE' and auth.uid() = old.id and new.role is distinct from old.role then
      raise exception 'Acesso negado: voce nao pode alterar o proprio papel de administrador.';
    end if;
    if new.cpf is not null and not public.is_valid_cpf(new.cpf) then
      raise exception 'CPF invalido.';
    end if;

    if tg_op = 'UPDATE'
       and new.subscription_status = 'active'
       and new.plan_type in ('monthly', 'quarterly', 'annual')
       and (
         old.subscription_status is distinct from 'active'
         or new.mp_preapproval_id is distinct from old.mp_preapproval_id
         or old.subscription_activated_at is null
       ) then
      new.subscription_activated_at := now();
    end if;

    new.updated_at := now();
    return new;
  end if;

  -- Bloqueios estritos para usuarios comuns (customer)
  if tg_op = 'INSERT' then
    if new.role <> 'customer'
       or new.is_master <> false
       or new.subscription_status <> 'pending'
       or new.plan_type <> 'none'
       or new.expires_at is not null
       or new.trial_started_at is not null
       or new.access_exempt <> false
       or new.subscription_activated_at is not null then
      raise exception 'Acesso negado: privilegio, plano e status de assinatura sao gerenciados pelo servidor.';
    end if;

    if new.cpf is not null and not public.is_valid_cpf(new.cpf) then
      raise exception 'CPF invalido.';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role
       or new.is_master is distinct from old.is_master
       or new.subscription_status is distinct from old.subscription_status
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id
       or new.plan_type is distinct from old.plan_type
       or new.expires_at is distinct from old.expires_at
       or new.trial_started_at is distinct from old.trial_started_at
       or new.access_exempt is distinct from old.access_exempt
       or new.subscription_activated_at is distinct from old.subscription_activated_at
       or new.email is distinct from old.email then
      raise exception 'Acesso negado: apenas o servidor ou administrador pode alterar plano, e-mail, cortesia ou assinatura.';
    end if;

    if old.cpf is not null and new.cpf is distinct from old.cpf then
      raise exception 'Acesso negado: o CPF cadastrado nao pode ser alterado pelo usuario.';
    end if;

    if new.cpf is not null and not public.is_valid_cpf(new.cpf) then
      raise exception 'CPF invalido.';
    end if;

    if old.terms_accepted_at is not null and new.terms_accepted_at is distinct from old.terms_accepted_at then
      raise exception 'Acesso negado: o registro de aceite dos termos nao pode ser alterado.';
    end if;

    if old.terms_accepted_at is not null and new.terms_version is distinct from old.terms_version then
      raise exception 'Acesso negado: a versao de aceite dos termos nao pode ser alterada.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_user_profile_security() from public, anon, authenticated;

-- 3. Tabela de chamados internos / pedidos de cancelamento
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.user_profiles(id) on delete cascade,
  category text not null check (category in ('duvida', 'cancelamento', 'sugestao', 'outro')),
  reason text not null check (length(trim(reason)) between 3 and 2000),
  status text not null default 'aberto'
    check (status in ('aberto', 'em_atendimento', 'retido', 'cancelado_estornado', 'encerrado')),
  within_7_days boolean not null default false,
  resolved_by uuid references public.user_profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_user_created
  on public.support_tickets (user_id, created_at desc);

create index if not exists idx_support_tickets_status_updated
  on public.support_tickets (status, updated_at desc);

create unique index if not exists idx_support_tickets_open_cancel_unique
  on public.support_tickets (user_id)
  where category = 'cancelamento' and status in ('aberto', 'em_atendimento');

-- 4. Tabela de mensagens da conversa (historico imutavel)
create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references public.user_profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'admin')),
  message text not null check (length(trim(message)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists idx_ticket_messages_ticket_created
  on public.ticket_messages (ticket_id, created_at asc);

-- 5. Blindagem server-side de tickets (within_7_days, ownership, status, resolucao)
create or replace function public.enforce_support_ticket_security()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
  v_internal_rpc text := coalesce(current_setting('app.internal_rpc', true), '');
  v_is_admin boolean := false;
  v_prof public.user_profiles%rowtype;
  v_ref_at timestamptz;
  v_within_7 boolean := false;
begin
  -- Calcula within_7_days exclusivamente no servidor no INSERT
  if tg_op = 'INSERT' then
    select * into v_prof
      from public.user_profiles
     where id = case
                  when v_jwt_role = 'service_role' or auth.uid() is null then new.user_id
                  when public.current_user_role() = 'admin' and new.user_id is not null then new.user_id
                  else auth.uid()
                end;

    if found then
      v_ref_at := coalesce(v_prof.subscription_activated_at, v_prof.subscription_updated_at);
      v_within_7 := (
        v_ref_at is not null
        and (
          v_prof.plan_type in ('monthly', 'quarterly', 'annual')
          or v_prof.mp_preapproval_id is not null
        )
        and (now() - v_ref_at) <= interval '7 days'
      );
    end if;
    new.within_7_days := v_within_7;
  end if;

  -- Permite operacoes diretas do banco (SQL Editor / backend service_role)
  if v_jwt_role = 'service_role' or auth.uid() is null then
    if tg_op = 'INSERT' then
      new.created_at := coalesce(new.created_at, now());
      new.updated_at := coalesce(new.updated_at, now());
    else
      new.updated_at := now();
    end if;
    return new;
  end if;

  -- Transicao controlada pela trigger touch_support_ticket_on_message()
  if tg_op = 'UPDATE' and v_internal_rpc = 'touch_support_ticket_on_message' then
    if new.user_id is distinct from old.user_id
       or new.category is distinct from old.category
       or new.reason is distinct from old.reason
       or new.within_7_days is distinct from old.within_7_days
       or new.resolved_by is distinct from old.resolved_by
       or new.resolved_at is distinct from old.resolved_at
       or new.created_at is distinct from old.created_at
       or (
         new.status is distinct from old.status
         and not (old.status = 'aberto' and new.status = 'em_atendimento')
       ) then
      raise exception 'Acesso negado: operacao interna invalida em support_tickets.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  v_is_admin := (public.current_user_role() = 'admin');

  if tg_op = 'INSERT' then
    if not v_is_admin then
      new.user_id := auth.uid();
    else
      new.user_id := coalesce(new.user_id, auth.uid());
    end if;

    if new.category = 'cancelamento' and length(trim(coalesce(new.reason, ''))) < 10 then
      raise exception 'Descreva o motivo do cancelamento com pelo menos 10 caracteres.';
    end if;

    new.status := 'aberto';
    new.resolved_by := null;
    new.resolved_at := null;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  -- UPDATE somente para administradores
  if not v_is_admin then
    raise exception 'Acesso negado: apenas administradores podem atualizar o status da solicitacao.';
  end if;

  if new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at
     or new.within_7_days is distinct from old.within_7_days then
    raise exception 'Acesso negado: campos imutaveis da solicitacao nao podem ser alterados.';
  end if;

  if new.status in ('retido', 'encerrado', 'cancelado_estornado')
     and old.status is distinct from new.status then
    new.resolved_by := coalesce(new.resolved_by, auth.uid());
    new.resolved_at := coalesce(new.resolved_at, now());
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_support_tickets_security on public.support_tickets;
create trigger trg_support_tickets_security
  before insert or update on public.support_tickets
  for each row execute function public.enforce_support_ticket_security();

revoke all on function public.enforce_support_ticket_security() from public, anon, authenticated;

-- 6. Blindagem server-side de mensagens (impede forjar sender_id ou sender_role='admin')
create or replace function public.enforce_ticket_message_security()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text := coalesce(auth.role(), '');
begin
  if v_jwt_role = 'service_role' or auth.uid() is null then
    new.created_at := coalesce(new.created_at, now());
    return new;
  end if;

  new.sender_id := auth.uid();
  new.sender_role := case
    when public.current_user_role() = 'admin' then 'admin'
    else 'customer'
  end;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_ticket_messages_security on public.ticket_messages;
create trigger trg_ticket_messages_security
  before insert on public.ticket_messages
  for each row execute function public.enforce_ticket_message_security();

revoke all on function public.enforce_ticket_message_security() from public, anon, authenticated;

-- 7. Atualiza updated_at e move para em_atendimento quando admin responde
create or replace function public.touch_support_ticket_on_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.internal_rpc', 'touch_support_ticket_on_message', true);

  update public.support_tickets
     set updated_at = now(),
         status = case
           when new.sender_role = 'admin' and status = 'aberto' then 'em_atendimento'
           else status
         end
   where id = new.ticket_id;

  perform set_config('app.internal_rpc', '', true);
  return new;
end;
$$;

drop trigger if exists trg_ticket_messages_touch_ticket on public.ticket_messages;
create trigger trg_ticket_messages_touch_ticket
  after insert on public.ticket_messages
  for each row execute function public.touch_support_ticket_on_message();

revoke all on function public.touch_support_ticket_on_message() from public, anon, authenticated;

-- 8. RLS e Grants estritos (anon 100% revogado; authenticated restrito)
alter table public.support_tickets enable row level security;
alter table public.ticket_messages enable row level security;

revoke all on public.support_tickets from public, anon;
revoke all on public.ticket_messages from public, anon;

grant select, insert, update on public.support_tickets to authenticated;
revoke delete, truncate, trigger, references on public.support_tickets from authenticated;

grant select, insert on public.ticket_messages to authenticated;
revoke update, delete, truncate, trigger, references on public.ticket_messages from authenticated;

-- Policies de support_tickets
drop policy if exists "tickets_select_own_or_admin" on public.support_tickets;
create policy "tickets_select_own_or_admin"
  on public.support_tickets for select to authenticated
  using (auth.uid() = user_id or public.current_user_role() = 'admin');

drop policy if exists "tickets_insert_own" on public.support_tickets;
create policy "tickets_insert_own"
  on public.support_tickets for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "tickets_update_admin_only" on public.support_tickets;
create policy "tickets_update_admin_only"
  on public.support_tickets for update to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Policies de ticket_messages
drop policy if exists "ticket_messages_select_own_or_admin" on public.ticket_messages;
create policy "ticket_messages_select_own_or_admin"
  on public.ticket_messages for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or exists (
      select 1
      from public.support_tickets t
      where t.id = ticket_id
        and t.user_id = auth.uid()
    )
  );

drop policy if exists "ticket_messages_insert_own_open_or_admin" on public.ticket_messages;
create policy "ticket_messages_insert_own_open_or_admin"
  on public.ticket_messages for insert to authenticated
  with check (
    public.current_user_role() = 'admin'
    or exists (
      select 1
      from public.support_tickets t
      where t.id = ticket_id
        and t.user_id = auth.uid()
        and t.status in ('aberto', 'em_atendimento')
    )
  );
