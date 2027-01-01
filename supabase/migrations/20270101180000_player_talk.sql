-- One talk with one player a day (D176). The day and the morale land together, server only.
alter table public.clubs add column if not exists last_talk_on date;

create or replace function public.talk_player(
  p_club_id uuid,
  p_player_id text,
  p_today date,
  p_delta integer
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_today is null or p_delta is null or abs(p_delta) > 10 then
    raise exception 'talk out of range';
  end if;
  perform 1 from public.clubs where id = p_club_id for update;
  if exists (select 1 from public.clubs where id = p_club_id and last_talk_on >= p_today) then
    return 'today';
  end if;
  update public.players
  set morale = greatest(0, least(100, morale + p_delta))
  where id = p_player_id and club_id = p_club_id and departed_at is null
    and not academy_track and on_loan is not true;
  if not found then
    return 'none';
  end if;
  update public.clubs set last_talk_on = p_today where id = p_club_id;
  return 'ok';
end;
$$;

revoke all on function public.talk_player(uuid, text, date, integer) from public, anon, authenticated;
grant execute on function public.talk_player(uuid, text, date, integer) to service_role;
