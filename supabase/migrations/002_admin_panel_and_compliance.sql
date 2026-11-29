-- ============================================================================
-- PrecificaMkt — Migration 002: Admin Panel, Admin Master, LGPD/CPF & Trial 5min
-- Projeto Supabase: udukxewfrciupopwfosk
-- ============================================================================

-- 1. Novas colunas em public.user_profiles
alter table public.user_profiles
  add column if not exists is_master boolean not null default false,
  add column if not exists plan_type text not null default 'none',
  add column if not exists expires_at timestamptz,
  add column if not exists trial_started_at timestamptz,
  add column if not exists access_exempt boolean not null default false,
  add column if not exists cpf text,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text;

-- Constraints de integridade (idempotentes)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_profiles_plan_type_check'
  ) then
    alter table public.user_profiles
      add constraint user_profiles_plan_type_check
      check (plan_type in ('none', 'trial', 'monthly', 'quarterly', 'annual', 'courtesy'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'user_profiles_cpf_format_check'
  ) then
    alter table public.user_profiles
      add constraint user_profiles_cpf_format_check
      check (cpf is null or cpf ~ '^[0-9]{11}$');
  end if;
end $$;

-- Indice UNIQUE parcial de CPF (impede multiplas contas com mesmo CPF)
create unique index if not exists idx_user_profiles_cpf_unique
  on public.user_profiles (cpf)
  where cpf is not null;

-- 2. Atualiza handle_new_user() para persistir CPF e aceite LGPD no signup E-mail/Senha
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_phone text;
  v_cpf_raw text;
  v_cpf text;
  v_terms_ok boolean;
  v_terms_ver text;
begin
  v_name := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    ''
  );
  v_phone := coalesce(new.raw_user_meta_data->>'phone', '');
  v_cpf_raw := regexp_replace(coalesce(new.raw_user_meta_data->>'cpf', ''), '[^0-9]', '', 'g');
  v_cpf := case when length(v_cpf_raw) = 11 then v_cpf_raw else null end;
  v_terms_ok := coalesce((new.raw_user_meta_data->>'terms_accepted')::boolean, false);
  v_terms_ver := nullif(trim(coalesce(new.raw_user_meta_data->>'terms_version', '')), '');

  insert into public.user_profiles (
    id, email, full_name, phone, role, subscription_status,
    cpf, terms_accepted_at, terms_version
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_name,
    v_phone,
    'customer',
    'pending',
    v_cpf,
    case when v_terms_ok then now() else null end,
    case when v_terms_ok then coalesce(v_terms_ver, '1.0') else null end
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.user_profiles.full_name = '' then excluded.full_name else public.user_profiles.full_name end,
        phone = case when public.user_profiles.phone = '' then excluded.phone else public.user_profiles.phone end,
        cpf = coalesce(public.user_profiles.cpf, excluded.cpf),
        terms_accepted_at = coalesce(public.user_profiles.terms_accepted_at, excluded.terms_accepted_at),
        terms_version = coalesce(public.user_profiles.terms_version, excluded.terms_version),
        updated_at = now();

  return new;
end;
$$;

-- 3. Atualiza is_active_subscriber() (Admin/Master, Cortesia valida, Assinatura valida ou Trial 5min valido)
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
      and (
        role = 'admin'
        or is_master = true
        or (
          access_exempt = true
          and (expires_at is null or expires_at > now())
        )
        or (
          subscription_status = 'active'
          and (expires_at is null or expires_at > now())
        )
        or (
          plan_type = 'trial'
          and expires_at is not null
          and expires_at > now()
        )
      )
  );
$$;

-- 4. Atualiza blindagem anti-auto-escalacao + protecao absoluta ao Admin Master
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
    new.updated_at := now();
    return new;
  end if;

  -- Permite transicao controlada exclusiva da RPC SECURITY DEFINER start_five_min_trial
  if tg_op = 'UPDATE' and v_internal_rpc = 'start_five_min_trial' then
    if new.is_master is distinct from old.is_master
       or new.role is distinct from old.role
       or new.subscription_status is distinct from old.subscription_status
       or new.access_exempt is distinct from old.access_exempt
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id then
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

  -- Protecao absoluta ao Admin Master: ninguem via painel/API pode alterar seu papel ou acesso
  if tg_op = 'UPDATE' and old.is_master = true then
    if new.role is distinct from old.role
       or new.subscription_status is distinct from old.subscription_status
       or new.plan_type is distinct from old.plan_type
       or new.expires_at is distinct from old.expires_at
       or new.trial_started_at is distinct from old.trial_started_at
       or new.access_exempt is distinct from old.access_exempt
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id then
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
       or new.access_exempt <> false then
      raise exception 'Acesso negado: privilegio, plano e status de assinatura sao gerenciados pelo servidor.';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role
       or new.is_master is distinct from old.is_master
       or new.subscription_status is distinct from old.subscription_status
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id
       or new.plan_type is distinct from old.plan_type
       or new.expires_at is distinct from old.expires_at
       or new.trial_started_at is distinct from old.trial_started_at
       or new.access_exempt is distinct from old.access_exempt then
      raise exception 'Acesso negado: apenas o servidor ou administrador pode alterar plano, cortesia ou assinatura.';
    end if;

    -- Integridade LGPD/CPF: uma vez gravados, usuario comum nao pode adulterar CPF ou data de aceite
    if old.cpf is not null and new.cpf is distinct from old.cpf then
      raise exception 'Acesso negado: o CPF cadastrado nao pode ser alterado pelo usuario.';
    end if;

    if old.terms_accepted_at is not null and new.terms_accepted_at is distinct from old.terms_accepted_at then
      raise exception 'Acesso negado: o registro de aceite dos termos nao pode ser alterado.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- 5. RPC: Inicia degustacao unica de 5 minutos apos cadastro completo (CPF + telefone + LGPD)
create or replace function public.start_five_min_trial()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.user_profiles%rowtype;
  v_now timestamptz := now();
  v_exp timestamptz := now() + interval '5 minutes';
begin
  if v_uid is null then
    raise exception 'Nao autenticado.';
  end if;

  select * into v_prof
  from public.user_profiles
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object('started', false, 'reason', 'profile_not_found');
  end if;

  if v_prof.role = 'admin'
     or v_prof.is_master = true
     or (v_prof.access_exempt = true and (v_prof.expires_at is null or v_prof.expires_at > v_now))
     or (v_prof.subscription_status = 'active' and (v_prof.expires_at is null or v_prof.expires_at > v_now)) then
    return jsonb_build_object(
      'started', false,
      'reason', 'already_active',
      'expires_at', v_prof.expires_at
    );
  end if;

  if v_prof.cpf is null
     or v_prof.cpf !~ '^[0-9]{11}$'
     or coalesce(trim(v_prof.phone), '') = ''
     or v_prof.terms_accepted_at is null then
    return jsonb_build_object('started', false, 'reason', 'incomplete_profile');
  end if;

  if v_prof.trial_started_at is not null then
    return jsonb_build_object(
      'started', false,
      'reason', 'already_used',
      'trial_started_at', v_prof.trial_started_at,
      'expires_at', v_prof.expires_at
    );
  end if;

  perform set_config('app.internal_rpc', 'start_five_min_trial', true);

  update public.user_profiles
     set trial_started_at = v_now,
         plan_type = 'trial',
         expires_at = v_exp,
         updated_at = v_now
   where id = v_uid;

  perform set_config('app.internal_rpc', '', true);

  return jsonb_build_object(
    'started', true,
    'trial_started_at', v_now,
    'expires_at', v_exp
  );
end;
$$;

revoke all on function public.start_five_min_trial() from public, anon;
grant execute on function public.start_five_min_trial() to authenticated;

-- 6. RPC: Limpa produtos salvos apos expiracao do trial (preserva user_profiles, CPF e LGPD)
create or replace function public.cleanup_expired_trial_products()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.user_profiles%rowtype;
  v_now timestamptz := now();
  v_deleted integer := 0;
begin
  if v_uid is null then
    raise exception 'Nao autenticado.';
  end if;

  select * into v_prof
  from public.user_profiles
  where id = v_uid;

  if not found then
    return jsonb_build_object('cleaned', false, 'deleted_count', 0, 'reason', 'profile_not_found');
  end if;

  -- Nunca apaga produtos de admin, master, cortesia ativa ou assinante ativo
  if v_prof.role = 'admin'
     or v_prof.is_master = true
     or (v_prof.access_exempt = true and (v_prof.expires_at is null or v_prof.expires_at > v_now))
     or (v_prof.subscription_status = 'active' and (v_prof.expires_at is null or v_prof.expires_at > v_now)) then
    return jsonb_build_object('cleaned', false, 'deleted_count', 0, 'reason', 'active_access');
  end if;

  -- Limpa somente se o trial realmente expirou
  if v_prof.plan_type = 'trial' and v_prof.expires_at is not null and v_prof.expires_at <= v_now then
    delete from public.saved_products where user_id = v_uid;
    get diagnostics v_deleted = row_count;
    return jsonb_build_object('cleaned', true, 'deleted_count', v_deleted);
  end if;

  return jsonb_build_object('cleaned', false, 'deleted_count', 0, 'reason', 'trial_not_expired');
end;
$$;

revoke all on function public.cleanup_expired_trial_products() from public, anon;
grant execute on function public.cleanup_expired_trial_products() to authenticated;

-- 7. Promocao do Admin Master (rsrv.lake@gmail.com)
update public.user_profiles
   set role = 'admin',
       is_master = true,
       subscription_status = 'active',
       updated_at = now()
 where lower(email) = 'rsrv.lake@gmail.com';
