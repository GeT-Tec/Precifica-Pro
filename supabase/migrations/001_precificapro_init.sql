-- ============================================================================
-- PrecificaPro 2026 — Migration Inicial (Padrao Blindado IMOX)
-- Stack: Supabase Auth (Google + Email/Senha) + Postgres + RLS + Mercado Pago
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Tabela de perfis e controle de assinatura
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  subscription_status text not null default 'pending'
    check (subscription_status in ('pending', 'active', 'past_due', 'canceled')),
  mp_preapproval_id text,
  subscription_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Tabela de produtos salvos pelo assinante
create table if not exists public.saved_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_name text not null,
  cost numeric(12,2) not null default 0,
  include_freight boolean not null default false,
  freight numeric(12,2) not null default 0,
  packaging numeric(12,2) not null default 0,
  tax_pct numeric(5,2) not null default 0,
  monthly_sales integer not null default 0,
  status text not null default 'em_analise' check (status in ('em_analise', 'publicado')),
  platform_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_products_user_id on public.saved_products(user_id);

-- 3. Helpers SECURITY DEFINER (evitam recursao infinita 42P17 nas policies RLS)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.user_profiles where id = auth.uid();
$$;

create or replace function public.is_active_subscriber()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_profiles
    where id = auth.uid()
      and (subscription_status = 'active' or role = 'admin')
  );
$$;

-- 4. Trigger de criacao automatica de perfil no signup (Google ou Cadastro Simples)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_phone text;
begin
  v_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  );
  v_phone := coalesce(new.raw_user_meta_data->>'phone', '');

  insert into public.user_profiles (id, email, full_name, phone, role, subscription_status)
  values (new.id, coalesce(new.email, ''), v_name, v_phone, 'customer', 'pending')
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.user_profiles.full_name = '' then excluded.full_name else public.user_profiles.full_name end,
        phone = case when public.user_profiles.phone = '' then excluded.phone else public.user_profiles.phone end,
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Blindagem anti-auto-escalacao (bloqueia alterar role/assinatura pelo front-end)
create or replace function public.enforce_user_profile_security()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
begin
  v_jwt_role := coalesce(auth.role(), '');

  -- Permite operacoes do backend (service_role) ou triggers internas (sem JWT)
  if v_jwt_role = 'service_role' or auth.uid() is null then
    new.updated_at := now();
    return new;
  end if;

  -- Permite se for administrador autenticado
  if public.current_user_role() = 'admin' then
    new.updated_at := now();
    return new;
  end if;

  -- Bloqueia qualquer tentativa de usuario comum alterar role, assinatura ou preapproval
  if tg_op = 'INSERT' then
    if new.role <> 'customer' or new.subscription_status <> 'pending' then
      raise exception 'Acesso negado: privilegio e status de assinatura sao gerenciados pelo servidor.';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role
       or new.subscription_status is distinct from old.subscription_status
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id then
      raise exception 'Acesso negado: apenas o webhook de pagamento ou admin pode alterar a assinatura.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_user_profiles_security on public.user_profiles;
create trigger trg_user_profiles_security
  before insert or update on public.user_profiles
  for each row execute function public.enforce_user_profile_security();

-- 6. Habilitar RLS e Policies
alter table public.user_profiles enable row level security;
alter table public.saved_products enable row level security;

revoke all on public.user_profiles from anon;
revoke all on public.saved_products from anon;
revoke delete on public.user_profiles from authenticated;

-- Policies de user_profiles
drop policy if exists "users_select_own_profile" on public.user_profiles;
create policy "users_select_own_profile"
  on public.user_profiles for select to authenticated
  using (auth.uid() = id or public.current_user_role() = 'admin');

drop policy if exists "users_update_own_profile" on public.user_profiles;
create policy "users_update_own_profile"
  on public.user_profiles for update to authenticated
  using (auth.uid() = id or public.current_user_role() = 'admin')
  with check (auth.uid() = id or public.current_user_role() = 'admin');

-- Policies de saved_products (exige assinatura ativa ou admin)
drop policy if exists "subscribers_select_own_products" on public.saved_products;
create policy "subscribers_select_own_products"
  on public.saved_products for select to authenticated
  using (auth.uid() = user_id and public.is_active_subscriber());

drop policy if exists "subscribers_insert_own_products" on public.saved_products;
create policy "subscribers_insert_own_products"
  on public.saved_products for insert to authenticated
  with check (auth.uid() = user_id and public.is_active_subscriber());

drop policy if exists "subscribers_update_own_products" on public.saved_products;
create policy "subscribers_update_own_products"
  on public.saved_products for update to authenticated
  using (auth.uid() = user_id and public.is_active_subscriber())
  with check (auth.uid() = user_id and public.is_active_subscriber());

drop policy if exists "subscribers_delete_own_products" on public.saved_products;
create policy "subscribers_delete_own_products"
  on public.saved_products for delete to authenticated
  using (auth.uid() = user_id and public.is_active_subscriber());
