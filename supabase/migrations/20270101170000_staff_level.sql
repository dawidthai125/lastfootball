-- Quality of the whole staff (D173). Written by the server only, in the same row as the cash.
alter table public.clubs
  add column if not exists staff_level smallint not null default 1
  check (staff_level between 1 and 3);
