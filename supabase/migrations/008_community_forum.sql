-- ============================================================================
-- PrecificaMkt — Migration 008: Comunidade de Alunos Moderada
-- Projeto Supabase: udukxewfrciupopwfosk
-- ============================================================================

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  category text not null check (category in ('duvidas', 'taxas', 'dicas', 'avisos')),
  title text not null check (char_length(trim(title)) between 3 and 140),
  body text not null check (char_length(trim(body)) between 3 and 3000),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_role text not null default 'customer' check (author_role in ('customer', 'admin')),
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_community_posts_feed
  on public.community_posts (is_pinned desc, created_at desc);

create index if not exists idx_community_posts_category_feed
  on public.community_posts (category, is_pinned desc, created_at desc);

create index if not exists idx_community_posts_user_id
  on public.community_posts (user_id);

create index if not exists idx_community_replies_post_created
  on public.community_replies (post_id, created_at asc);

create index if not exists idx_community_replies_user_id
  on public.community_replies (user_id);

-- Helper interno: extrai apenas o primeiro nome seguro (nunca e-mail/CPF/telefone)
create or replace function public.sanitize_community_first_name(p_raw text, p_user_id uuid, p_is_admin boolean)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_candidate text;
  v_profile_name text;
begin
  v_candidate := trim(coalesce(p_raw, ''));
  if v_candidate = '' or v_candidate ~ '@' or v_candidate ~ '[0-9]{4,}' then
    select trim(coalesce(full_name, ''))
      into v_profile_name
      from public.user_profiles
     where id = p_user_id;
    v_candidate := trim(coalesce(v_profile_name, ''));
  end if;

  if v_candidate = '' or v_candidate ~ '@' or v_candidate ~ '[0-9]{4,}' then
    return case when p_is_admin then 'Instrutor' else 'Vendedor' end;
  end if;

  v_candidate := split_part(regexp_replace(v_candidate, '\s+', ' ', 'g'), ' ', 1);
  if v_candidate = '' then
    return case when p_is_admin then 'Instrutor' else 'Vendedor' end;
  end if;

  return left(v_candidate, 30);
end;
$$;

revoke all on function public.sanitize_community_first_name(text, uuid, boolean) from public, anon;
grant execute on function public.sanitize_community_first_name(text, uuid, boolean) to authenticated;

create or replace function public.enforce_community_post_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean;
begin
  v_is_admin := (public.current_user_role() = 'admin');
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  if not v_is_admin then
    new.is_pinned := false;
  end if;
  new.title := trim(coalesce(new.title, ''));
  new.body := trim(coalesce(new.body, ''));
  new.author_name := public.sanitize_community_first_name(new.author_name, new.user_id, v_is_admin);
  return new;
end;
$$;

drop trigger if exists trg_community_posts_guard on public.community_posts;
create trigger trg_community_posts_guard
  before insert on public.community_posts
  for each row execute function public.enforce_community_post_guard();

create or replace function public.enforce_community_reply_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean;
begin
  v_is_admin := (public.current_user_role() = 'admin');
  if auth.uid() is not null then
    new.user_id := auth.uid();
  end if;
  new.author_role := case when v_is_admin then 'admin' else 'customer' end;
  new.body := trim(coalesce(new.body, ''));
  new.author_name := public.sanitize_community_first_name(new.author_name, new.user_id, v_is_admin);
  return new;
end;
$$;

drop trigger if exists trg_community_replies_guard on public.community_replies;
create trigger trg_community_replies_guard
  before insert on public.community_replies
  for each row execute function public.enforce_community_reply_guard();

-- Grants & RLS estrito
revoke all on table public.community_posts from public, anon;
revoke all on table public.community_replies from public, anon;

grant select, insert, update, delete on table public.community_posts to authenticated;
grant select, insert, delete on table public.community_replies to authenticated;

alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;

drop policy if exists community_posts_select_subscriber on public.community_posts;
create policy community_posts_select_subscriber
  on public.community_posts
  for select
  to authenticated
  using (public.is_active_subscriber());

drop policy if exists community_posts_insert_subscriber on public.community_posts;
create policy community_posts_insert_subscriber
  on public.community_posts
  for insert
  to authenticated
  with check (
    public.is_active_subscriber()
    and user_id = auth.uid()
    and (is_pinned = false or public.current_user_role() = 'admin')
  );

drop policy if exists community_posts_update_admin on public.community_posts;
create policy community_posts_update_admin
  on public.community_posts
  for update
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

drop policy if exists community_posts_delete_owner_or_admin on public.community_posts;
create policy community_posts_delete_owner_or_admin
  on public.community_posts
  for delete
  to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

drop policy if exists community_replies_select_subscriber on public.community_replies;
create policy community_replies_select_subscriber
  on public.community_replies
  for select
  to authenticated
  using (public.is_active_subscriber());

drop policy if exists community_replies_insert_subscriber on public.community_replies;
create policy community_replies_insert_subscriber
  on public.community_replies
  for insert
  to authenticated
  with check (
    public.is_active_subscriber()
    and user_id = auth.uid()
    and (author_role = 'customer' or public.current_user_role() = 'admin')
  );

drop policy if exists community_replies_delete_owner_or_admin on public.community_replies;
create policy community_replies_delete_owner_or_admin
  on public.community_replies
  for delete
  to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');
