-- ============================================================================
-- PrecificaMkt — Migration 003: Security Hardening (CPF DV, Master, Triggers, Grants)
-- Projeto Supabase: udukxewfrciupopwfosk
-- ============================================================================

-- 1. Validacao matematica deterministica de CPF (modulo 11 + rejeita sequencias repetidas)
create or replace function public.is_valid_cpf(p_cpf text)
returns boolean
language plpgsql
immutable
security invoker
set search_path = public
as $$
declare
  v_sum integer := 0;
  v_d1 integer;
  v_d2 integer;
  i integer;
begin
  if p_cpf is null or p_cpf !~ '^[0-9]{11}$' then
    return false;
  end if;

  if p_cpf ~ '^(\d)\1{10}$' then
    return false;
  end if;

  for i in 1..9 loop
    v_sum := v_sum + substr(p_cpf, i, 1)::integer * (11 - i);
  end loop;
  v_d1 := (v_sum * 10) % 11;
  if v_d1 = 10 then
    v_d1 := 0;
  end if;
  if v_d1 <> substr(p_cpf, 10, 1)::integer then
    return false;
  end if;

  v_sum := 0;
  for i in 1..10 loop
    v_sum := v_sum + substr(p_cpf, i, 1)::integer * (12 - i);
  end loop;
  v_d2 := (v_sum * 10) % 11;
  if v_d2 = 10 then
    v_d2 := 0;
  end if;

  return v_d2 = substr(p_cpf, 11, 1)::integer;
end;
$$;

revoke all on function public.is_valid_cpf(text) from public, anon;
grant execute on function public.is_valid_cpf(text) to authenticated;

-- 2. Substitui constraint de formato por validacao matematica de CPF
alter table public.user_profiles
  drop constraint if exists user_profiles_cpf_format_check;

alter table public.user_profiles
  drop constraint if exists user_profiles_cpf_valid_check;

alter table public.user_profiles
  add constraint user_profiles_cpf_valid_check
  check (cpf is null or public.is_valid_cpf(cpf));

-- 3. Atualiza handle_new_user() para validar CPF matematicamente no signup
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

  if v_cpf_raw <> '' and not public.is_valid_cpf(v_cpf_raw) then
    raise exception 'CPF invalido.';
  end if;

  v_cpf := case when v_cpf_raw <> '' then v_cpf_raw else null end;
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

-- 4. Atualiza start_five_min_trial() para exigir CPF matematicamente valido e retornar server_now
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
    return jsonb_build_object('started', false, 'reason', 'profile_not_found', 'server_now', v_now);
  end if;

  if v_prof.role = 'admin'
     or v_prof.is_master = true
     or (v_prof.access_exempt = true and (v_prof.expires_at is null or v_prof.expires_at > v_now))
     or (v_prof.subscription_status = 'active' and (v_prof.expires_at is null or v_prof.expires_at > v_now)) then
    return jsonb_build_object(
      'started', false,
      'reason', 'already_active',
      'expires_at', v_prof.expires_at,
      'server_now', v_now
    );
  end if;

  if v_prof.cpf is null
     or not public.is_valid_cpf(v_prof.cpf)
     or coalesce(trim(v_prof.phone), '') = ''
     or v_prof.terms_accepted_at is null then
    return jsonb_build_object('started', false, 'reason', 'incomplete_profile', 'server_now', v_now);
  end if;

  if v_prof.trial_started_at is not null then
    return jsonb_build_object(
      'started', false,
      'reason', 'already_used',
      'trial_started_at', v_prof.trial_started_at,
      'expires_at', v_prof.expires_at,
      'server_now', v_now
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
    'expires_at', v_exp,
    'server_now', v_now
  );
end;
$$;

revoke all on function public.start_five_min_trial() from public, anon;
grant execute on function public.start_five_min_trial() to authenticated;

-- 5. Reforca enforce_user_profile_security(): Master imutavel por outros admins + email/terms_version/CPF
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
    if new.cpf is not null and not public.is_valid_cpf(new.cpf) then
      raise exception 'CPF invalido.';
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

-- 6. Revoga EXECUTE de anon/PUBLIC e triggers, e remove grants excessivos nas tabelas
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

revoke all on function public.is_active_subscriber() from public, anon;
grant execute on function public.is_active_subscriber() to authenticated;

revoke all on function public.enforce_user_profile_security() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

do $$
begin
  execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
exception
  when undefined_function or insufficient_privilege then
    null;
end $$;

revoke insert, truncate, trigger, references on public.user_profiles from authenticated;
revoke truncate, trigger, references on public.saved_products from authenticated;
