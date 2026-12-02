-- D166: a friend who came with an invitation takes a free seat in the inviter's Liga ludzi.
-- Server only. Never fails the sign-up: the answer says what happened.

create or replace function public.invite_seat(
  p_inviter uuid,
  p_club uuid,
  p_name text,
  p_short text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_league integer;
  v_slot integer;
begin
  perform pg_advisory_xact_lock(hashtext('human_league'));

  if p_inviter = p_club then
    return 'self';
  end if;
  if exists (
    select 1 from public.human_league_seats s where s.kind = 'human' and s.ref_id = p_club::text
  ) then
    return 'seated';
  end if;

  select s.league_id into v_league
  from public.human_league_seats s
  join public.human_league l on l.id = s.league_id
  where s.kind = 'human' and s.ref_id = p_inviter::text and not l.frozen;
  if v_league is null then
    return 'no_league';
  end if;

  select min(s.slot) into v_slot
  from public.human_league_seats s
  where s.league_id = v_league and s.kind = 'bot';
  if v_slot is null then
    return 'full';
  end if;

  update public.human_league_seats
  set kind = 'human', ref_id = p_club::text, display_name = p_name, short_name = p_short
  where league_id = v_league and slot = v_slot;
  return 'seated';
end;
$$;

revoke all on function public.invite_seat(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.invite_seat(uuid, uuid, text, text) to service_role;
