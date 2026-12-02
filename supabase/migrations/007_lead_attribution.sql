-- ============================================================================
-- PrecificaMkt — Migration 007: Atribuicao de Leads (first_touch / last_touch)
-- Projeto Supabase: udukxewfrciupopwfosk
-- ============================================================================

-- 1. Validacao deterministica de payloads jsonb de atribuicao (objeto <= 2048 bytes)
create or replace function public.is_valid_touch_json(p jsonb)
returns boolean
language plpgsql
immutable
security invoker
set search_path = public
as $$
begin
  return p is null or (jsonb_typeof(p) = 'object' and pg_column_size(p) <= 2048);
end;
$$;

revoke all on function public.is_valid_touch_json(jsonb) from public, anon;
grant execute on function public.is_valid_touch_json(jsonb) to authenticated;

-- 2. Colunas first_touch e last_touch em user_profiles
alter table public.user_profiles
  add column if not exists first_touch jsonb,
  add column if not exists last_touch jsonb;

alter table public.user_profiles
  drop constraint if exists user_profiles_first_touch_valid_check;

alter table public.user_profiles
  drop constraint if exists user_profiles_last_touch_valid_check;

alter table public.user_profiles
  add constraint user_profiles_first_touch_valid_check
  check (public.is_valid_touch_json(first_touch));

alter table public.user_profiles
  add constraint user_profiles_last_touch_valid_check
  check (public.is_valid_touch_json(last_touch));

-- 3. Atualiza handle_new_user() preservando travas de 003 e gravando first_touch/last_touch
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
  v_ft_raw jsonb;
  v_lt_raw jsonb;
  v_ft jsonb;
  v_lt jsonb;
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

  v_ft_raw := new.raw_user_meta_data->'first_touch';
  v_lt_raw := new.raw_user_meta_data->'last_touch';

  v_ft := case
    when v_ft_raw is not null and jsonb_typeof(v_ft_raw) = 'object' and pg_column_size(v_ft_raw) <= 2048
    then v_ft_raw
    else null
  end;

  v_lt := case
    when v_lt_raw is not null and jsonb_typeof(v_lt_raw) = 'object' and pg_column_size(v_lt_raw) <= 2048
    then v_lt_raw
    else null
  end;

  insert into public.user_profiles (
    id, email, full_name, phone, role, subscription_status,
    cpf, terms_accepted_at, terms_version, first_touch, last_touch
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
    case when v_terms_ok then coalesce(v_terms_ver, '1.0') else null end,
    v_ft,
    v_lt
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.user_profiles.full_name = '' then excluded.full_name else public.user_profiles.full_name end,
        phone = case when public.user_profiles.phone = '' then excluded.phone else public.user_profiles.phone end,
        cpf = coalesce(public.user_profiles.cpf, excluded.cpf),
        terms_accepted_at = coalesce(public.user_profiles.terms_accepted_at, excluded.terms_accepted_at),
        terms_version = coalesce(public.user_profiles.terms_version, excluded.terms_version),
        first_touch = coalesce(public.user_profiles.first_touch, excluded.first_touch),
        last_touch = coalesce(excluded.last_touch, public.user_profiles.last_touch),
        updated_at = now();

  return new;
end;
$$;

-- 4. Atualiza enforce_user_profile_security() preservando 100% das travas de 003 e 005
--    e blindando imutabilidade de first_touch apos preenchido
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

    if not public.is_valid_touch_json(new.first_touch) or not public.is_valid_touch_json(new.last_touch) then
      raise exception 'Dados de atribuicao invalidos.';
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

    if old.first_touch is not null and new.first_touch is distinct from old.first_touch then
      raise exception 'Acesso negado: a origem inicial (first_touch) nao pode ser alterada.';
    end if;

    if not public.is_valid_touch_json(new.first_touch) or not public.is_valid_touch_json(new.last_touch) then
      raise exception 'Dados de atribuicao invalidos.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_user_profile_security() from public, anon, authenticated;
