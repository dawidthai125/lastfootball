-- Sign-in with Apple and Google. Only adds objects. Server only: no player session reads them.

-- Which Apple or Google account belongs to which game account. The provider's own id decides,
-- never the e-mail. `refresh_token` (Apple) is kept only to withdraw the access with the account.
create table if not exists public.manager_identities (
  provider text not null check (provider in ('apple', 'google')),
  subject text not null check (char_length(subject) between 1 and 255),
  user_id uuid not null references auth.users (id) on delete cascade,
  refresh_token text,
  created_at timestamptz not null default now(),
  primary key (provider, subject),
  unique (user_id, provider)
);

-- One-time codes, stored as hashes: a finished sign-in handed over to the phone app, or a fresh
-- confirmation before the account is deleted. `challenge` binds the code to the app that asked.
create table if not exists public.sign_in_handoffs (
  code_hash text primary key check (char_length(code_hash) = 64),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('login', 'delete')),
  challenge text,
  expires_at timestamptz not null
);
create index if not exists sign_in_handoffs_user_idx on public.sign_in_handoffs (user_id);

alter table public.manager_identities enable row level security;
alter table public.sign_in_handoffs enable row level security;
revoke all on public.manager_identities, public.sign_in_handoffs from public, anon, authenticated;
grant select, insert, update, delete on public.manager_identities, public.sign_in_handoffs
  to service_role;

-- The account of this Apple or Google id, or else the account with this e-mail.
create or replace function public.find_social_account(
  p_provider text,
  p_subject text,
  p_email text
)
returns table (user_id uuid, linked boolean, email text, proof text)
language sql
stable
security definer
set search_path = ''
as $$
  with found as (
    select i.user_id as id, true as linked
      from public.manager_identities i
      where i.provider = p_provider and i.subject = p_subject
    union all
    select u.id, false
      from auth.users u
      where lower(u.email) = lower(p_email) and not u.is_sso_user
    order by linked desc
    limit 1
  )
  select f.id, f.linked, u.email::text, s.confirmed_email_hash
    from found f
    join auth.users u on u.id = f.id
    left join public.manager_email_status s on s.user_id = f.id;
$$;

revoke all on function public.find_social_account(text, text, text)
  from public, anon, authenticated;
grant execute on function public.find_social_account(text, text, text) to service_role;

select cron.schedule(
  'lf-handoff-cleanup',
  '35 * * * *',
  $job$delete from public.sign_in_handoffs where expires_at < now()$job$
);

notify pgrst, 'reload schema';
