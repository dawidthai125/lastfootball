-- Shared count of sign-in attempts. Only adds objects. Server only: hashes, no e-mail or address.
-- Limits are arguments so the app (login-throttle.ts) stays the source of the numbers.

create table if not exists public.login_attempt_log (
  id uuid primary key default gen_random_uuid(),
  account_bucket text not null check (char_length(account_bucket) between 8 and 80),
  ip_bucket text not null check (char_length(ip_bucket) between 8 and 80),
  created_at timestamptz not null default now()
);

create index if not exists login_attempt_log_account_idx
  on public.login_attempt_log (account_bucket, created_at desc);
create index if not exists login_attempt_log_ip_idx
  on public.login_attempt_log (ip_bucket, created_at desc);
create index if not exists login_attempt_log_created_idx
  on public.login_attempt_log (created_at);

-- Reached only through the two functions below.
alter table public.login_attempt_log enable row level security;
revoke all on table public.login_attempt_log from public, anon, authenticated, service_role;

-- Counts the attempt before the password is checked, so parallel ones cannot slip past.
-- Answers {"id": ...} or {"wait": seconds}. A refused attempt is not counted.
create or replace function public.take_login_slot(
  p_account text,
  p_ip text,
  p_pair_limit integer,
  p_account_limit integer,
  p_ip_limit integer,
  p_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window interval := make_interval(secs => p_window_seconds);
  v_now timestamptz;
  v_full timestamptz;
  v_id uuid;
begin
  -- Always in this order, so two attempts never wait for each other.
  perform pg_advisory_xact_lock(hashtext('login_account'), hashtext(p_account));
  perform pg_advisory_xact_lock(hashtext('login_ip'), hashtext(p_ip));
  v_now := clock_timestamp();
  -- The attempt that has to leave the window before the next one may come.
  v_full := greatest(
    (select created_at from public.login_attempt_log
      where account_bucket = p_account and ip_bucket = p_ip and created_at > v_now - v_window
      order by created_at desc offset p_pair_limit - 1 limit 1),
    (select created_at from public.login_attempt_log
      where account_bucket = p_account and created_at > v_now - v_window
      order by created_at desc offset p_account_limit - 1 limit 1),
    (select created_at from public.login_attempt_log
      where ip_bucket = p_ip and created_at > v_now - v_window
      order by created_at desc offset p_ip_limit - 1 limit 1)
  );
  if v_full is not null then
    return jsonb_build_object(
      'wait', greatest(1, ceil(extract(epoch from v_full + v_window - v_now)))::integer
    );
  end if;
  insert into public.login_attempt_log (account_bucket, ip_bucket, created_at)
    values (p_account, p_ip, v_now) returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

-- The password was right: the account starts from zero. Without an account only this attempt is
-- given back, for a check that never took place.
create or replace function public.release_login_slot(p_id uuid, p_account text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.login_attempt_log where id = p_id or account_bucket = p_account;
$$;

revoke all on function
  public.take_login_slot(text, text, integer, integer, integer, integer),
  public.release_login_slot(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.take_login_slot(text, text, integer, integer, integer, integer),
  public.release_login_slot(uuid, text)
  to service_role;

select cron.schedule(
  'lf-login-cleanup',
  '20 * * * *',
  $job$delete from public.login_attempt_log where created_at < now() - interval '1 day'$job$
);

notify pgrst, 'reload schema';
