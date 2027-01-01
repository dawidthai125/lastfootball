-- Price of home tickets (D172). Written by the server only; the owner reads it with his club.
alter table public.clubs
  add column if not exists ticket_price text not null default 'normal'
  check (ticket_price in ('low', 'normal', 'high'));
