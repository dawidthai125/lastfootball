-- Tactics of a club (D170) and the look of its shirt (D171). Only adds objects.

-- Server only: a rival's tactic must not be readable. No player session reads or writes it.
create table if not exists public.club_tactics (
  club_id uuid primary key references public.clubs (id) on delete cascade,
  current jsonb not null default '{}'::jsonb check (pg_column_size(current) < 16000),
  saved jsonb not null default '[]'::jsonb check (pg_column_size(saved) < 64000),
  updated_at timestamptz not null default now()
);
alter table public.club_tactics enable row level security;
revoke all on public.club_tactics from public, anon, authenticated;
grant select, insert, update, delete on public.club_tactics to service_role;

-- Written by the server like the rest of the club; the owner reads it with his club.
alter table public.clubs
  add column if not exists kit_pattern text not null default 'plain'
  check (kit_pattern ~ '^[a-z-]{1,20}$');
