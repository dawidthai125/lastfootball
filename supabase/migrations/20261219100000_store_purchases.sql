-- MOBILE-APP-01: purchases made in the Apple and Google stores. Only adds objects. Server only.
-- A product is owned when the player has an active row for it.

create table if not exists public.store_purchases (
  id bigint generated always as identity primary key,
  -- Null after the account is deleted: the row stays so one purchase cannot be used twice.
  user_id uuid references auth.users (id) on delete set null,
  store text not null check (store in ('apple', 'google')),
  transaction_key text not null check (char_length(transaction_key) between 1 and 2048),
  product_id text not null check (product_id ~ '^[a-z0-9_.]{1,100}$'),
  environment text not null check (environment in ('production', 'sandbox')),
  status text not null check (status in ('active', 'refunded')),
  purchased_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store, transaction_key)
);

create index if not exists store_purchases_user_idx on public.store_purchases (user_id);

alter table public.store_purchases enable row level security;
revoke all on table public.store_purchases from public, anon, authenticated;
grant select on table public.store_purchases to service_role;

-- Records what the store said. Safe to repeat. Answers: granted, refunded, other_account.
create or replace function public.record_store_purchase(
  p_user uuid,
  p_account uuid,
  p_store text,
  p_key text,
  p_product text,
  p_environment text,
  p_status text,
  p_purchased_at timestamptz
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  -- The store remembers which account pressed "buy". Another living account cannot take it over.
  if p_account is not null and p_account <> p_user
    and exists (select 1 from auth.users u where u.id = p_account) then
    return 'other_account';
  end if;

  insert into public.store_purchases
    (user_id, store, transaction_key, product_id, environment, status, purchased_at)
  values (p_user, p_store, p_key, p_product, p_environment, p_status, p_purchased_at)
  on conflict (store, transaction_key) do nothing;

  select s.user_id into v_owner
  from public.store_purchases s
  where s.store = p_store and s.transaction_key = p_key
  for update;

  if v_owner is not null and v_owner <> p_user then
    return 'other_account';
  end if;

  update public.store_purchases s
  set user_id = p_user, status = p_status, updated_at = now()
  where s.store = p_store and s.transaction_key = p_key;

  return case when p_status = 'active' then 'granted' else 'refunded' end;
end;
$$;

-- A refund, or a refund taken back, reported by the store. False when we do not know the purchase.
create or replace function public.set_store_purchase_status(
  p_store text,
  p_key text,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.store_purchases s
  set status = p_status, updated_at = now()
  where s.store = p_store and s.transaction_key = p_key;
  return found;
end;
$$;

revoke all on function public.record_store_purchase(uuid, uuid, text, text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_store_purchase(uuid, uuid, text, text, text, text, text, timestamptz)
  to service_role;
revoke all on function public.set_store_purchase_status(text, text, text)
  from public, anon, authenticated;
grant execute on function public.set_store_purchase_status(text, text, text) to service_role;
