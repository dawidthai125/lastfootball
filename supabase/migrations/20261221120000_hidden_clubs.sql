-- MOBILE-APP-01: a player can hide the name of another player's club. Only adds objects. Server only.
-- No reference to clubs: the name stays in old matches also after that club is gone.

create table if not exists public.hidden_clubs (
  user_id uuid not null references auth.users (id) on delete cascade,
  club_id uuid not null,
  -- As seen when it was hidden, for the list where the player can show it again.
  club_name text not null check (char_length(club_name) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, club_id)
);

alter table public.hidden_clubs enable row level security;
revoke all on table public.hidden_clubs from public, anon, authenticated, service_role;
grant select, insert, delete on table public.hidden_clubs to service_role;
