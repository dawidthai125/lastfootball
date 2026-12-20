-- Game day = Polish calendar day (Europe/Warsaw): daily limits reset at local midnight,
-- matching the app's gameDateString(). Only the time zone changes in these bodies.

CREATE OR REPLACE FUNCTION public.lf_stamp_energy()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.energy_on := (now() at time zone 'Europe/Warsaw')::date;
  return new;
end;
$function$

;

CREATE OR REPLACE FUNCTION public.rival_match_squad(p_club_id uuid)
 RETURNS TABLE(id text, name text, shirt_number integer, pos text, role text, starter boolean, captain boolean, age integer, skill integer, status text, attr_attack integer, attr_passing integer, attr_defense integer, attr_physical integer, attr_goalkeeping integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
      select p.id, p.name, p.shirt_number, p.pos, p.role, p.starter, p.captain, p.age, p.skill,
        public.lf_status_today(p.status, p.injury_matches, p.suspension_matches, p.absence_on),
        p.attr_attack, p.attr_passing, p.attr_defense, p.attr_physical, p.attr_goalkeeping
      from public.players p
      where p.club_id = p_club_id
        and p.departed_at is null
        and coalesce(p.academy_track, false) = false
        and not p.on_loan
        and (p.intl_absent_until is null or p.intl_absent_until < (now() at time zone 'Europe/Warsaw')::date)
        and exists (
          select 1
          from public.rival_challenges rc
          join public.clubs me on me.id = rc.challenger_club_id
          where me.owner_id = (select auth.uid())
            and rc.rival_club_id = p_club_id
            and rc.status = 'open'
        );
    $function$

;

CREATE OR REPLACE FUNCTION public.train_academy_junior(p_club_id uuid, p_player_id text, p_group text, p_cost integer, p_max_gain integer, p_max_age integer, p_label text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_today date := (now() at time zone 'Europe/Warsaw')::date;
  v_cash integer;
  v_season integer;
  v_player public.players%rowtype;
  v_value integer;
  v_gain integer;
begin
  if p_cost is null or p_cost < 0 or p_max_gain is null or p_max_age is null then
    raise exception 'academy training out of range';
  end if;
  if p_group is null
    or p_group not in ('attack', 'passing', 'defense', 'physical', 'goalkeeping')
  then
    return jsonb_build_object('ok', false, 'reason', 'group');
  end if;
  select cash_balance, season_number into v_cash, v_season
  from public.clubs where id = p_club_id for update;
  if not found then
    raise exception 'club not found';
  end if;
  if exists (
    select 1 from public.players where club_id = p_club_id and academy_trained_on = v_today
  ) then
    return jsonb_build_object('ok', false, 'reason', 'today');
  end if;

  select * into v_player from public.players
  where id = p_player_id and club_id = p_club_id and academy_track and departed_at is null
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'player');
  end if;
  if v_player.age > p_max_age then
    return jsonb_build_object('ok', false, 'reason', 'age');
  end if;
  v_gain := case
    when v_player.academy_gain_season is not distinct from v_season then v_player.academy_gain
    else 0
  end;
  if v_gain >= p_max_gain then
    return jsonb_build_object('ok', false, 'reason', 'season');
  end if;
  v_value := coalesce(
    case p_group
      when 'attack' then v_player.attr_attack
      when 'passing' then v_player.attr_passing
      when 'defense' then v_player.attr_defense
      when 'physical' then v_player.attr_physical
      else v_player.attr_goalkeeping
    end,
    v_player.skill
  ) + 1;
  if v_value > least(99, v_player.potential) then
    return jsonb_build_object('ok', false, 'reason', 'potential');
  end if;
  if v_cash < p_cost then
    return jsonb_build_object('ok', false, 'reason', 'cash');
  end if;

  update public.players
  set attr_attack = case when p_group = 'attack' then v_value else attr_attack end,
      attr_passing = case when p_group = 'passing' then v_value else attr_passing end,
      attr_defense = case when p_group = 'defense' then v_value else attr_defense end,
      attr_physical = case when p_group = 'physical' then v_value else attr_physical end,
      attr_goalkeeping = case when p_group = 'goalkeeping' then v_value else attr_goalkeeping end,
      academy_trained_on = v_today,
      academy_gain = v_gain + 1,
      academy_gain_season = v_season
  where id = p_player_id;
  update public.clubs set cash_balance = cash_balance - p_cost where id = p_club_id;
  insert into public.finance_movements (club_id, category, label, amount)
  values (p_club_id, 'academy_training', p_label, -p_cost);
  return jsonb_build_object('ok', true, 'name', v_player.name, 'gain', v_gain + 1);
end;
$function$

;

CREATE OR REPLACE FUNCTION public.call_emergency_junior(p_club_id uuid, p_player jsonb, p_max_roster integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_season integer;
  v_seniors integer;
  v_free integer;
  v_keepers integer;
  v_away integer;
  v_shirt integer;
  v_prefix text := 'e-' || replace(p_club_id::text, '-', '') || '-';
  v_id text;
  v_pos text := p_player ->> 'pos';
  v_role text := p_player ->> 'role';
begin
  if p_max_roster is null or v_pos is null or v_role is null then
    raise exception 'emergency junior out of range';
  end if;
  select season_number into v_season from public.clubs where id = p_club_id for update;
  if not found then
    raise exception 'club not found';
  end if;

  -- Own players out on loan count as available: the manager can call them back.
  select count(*),
    count(*) filter (where p.fit),
    count(*) filter (where p.fit and p.pos = 'BR'),
    count(*) filter (where p.fit and p.on_loan)
  into v_seniors, v_free, v_keepers, v_away
  from (
    select q.pos, q.on_loan,
      public.lf_status_today(q.status, q.injury_matches, q.suspension_matches, q.absence_on)
        in ('READY', 'TIRED')
      and (q.intl_absent_until is null
        or q.intl_absent_until < (now() at time zone 'Europe/Warsaw')::date) as fit
    from public.players q
    where q.club_id = p_club_id and q.departed_at is null and not q.academy_track
  ) p;
  if v_free >= 11 and v_keepers > 0 then
    return jsonb_build_object(
      'ok', false, 'reason', case when v_away > 0 then 'recall' else 'not_needed' end
    );
  end if;
  if v_seniors >= p_max_roster then
    return jsonb_build_object('ok', false, 'reason', 'roster');
  end if;
  if v_keepers = 0 then
    v_pos := 'BR';
    v_role := 'GK';
  elsif v_pos = 'BR' or v_role = 'GK' then
    v_pos := 'ŚP';
    v_role := 'CM';
  end if;

  select n into v_shirt
  from generate_series(1, 99) as n
  where not exists (
    select 1 from public.players p
    where p.club_id = p_club_id and p.shirt_number = n and p.departed_at is null
  )
  order by (n < 40), n
  limit 1;
  if v_shirt is null then
    return jsonb_build_object('ok', false, 'reason', 'shirt');
  end if;
  select v_prefix || (count(*) + 1) into v_id
  from public.players p where starts_with(p.id, v_prefix);

  insert into public.players (
    id, club_id, name, shirt_number, pos, role, starter, captain, age, skill, potential, status,
    nationality, origin, joined_at, version, wage, contract_season
  ) values (
    v_id, p_club_id, p_player ->> 'name', v_shirt, v_pos, v_role, false, false,
    (p_player ->> 'age')::integer, (p_player ->> 'skill')::integer,
    (p_player ->> 'potential')::integer, 'READY', 'POL', 'emergency', now(), 1,
    (p_player ->> 'wage')::integer, coalesce(v_season, 1)
  );
  return jsonb_build_object('ok', true, 'name', p_player ->> 'name', 'pos', v_pos);
end;
$function$

;

CREATE OR REPLACE FUNCTION public.human_active_clubs(p_since timestamp with time zone)
 RETURNS TABLE(id uuid, name text, short_name text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.name, c.short_name, c.created_at
  from public.clubs c
  where c.owner_id is not null
    and not exists (select 1 from public.blocked_accounts b where b.user_id = c.owner_id)
    and (
      c.created_at >= p_since
      or c.last_training_on >= (p_since at time zone 'Europe/Warsaw')::date
      or exists (
        select 1 from public.club_matches m
        where m.club_id = c.id and m.played_at >= p_since
      )
      or exists (
        select 1 from public.fixtures f
        where f.club_id = c.id and f.status = 'played' and f.played_at >= p_since
      )
    );
$function$

;

CREATE OR REPLACE FUNCTION public.human_league_clubs(p_since timestamp with time zone)
 RETURNS TABLE(id uuid, name text, short_name text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.name, c.short_name, c.created_at
  from public.clubs c
  where c.created_at >= p_since
    or c.last_training_on >= (p_since at time zone 'Europe/Warsaw')::date
    or exists (
      select 1 from public.fixtures f
      where f.club_id = c.id and f.status = 'played' and f.played_at >= p_since
    )
  order by c.created_at, c.id
  limit 12
$function$

;

CREATE OR REPLACE FUNCTION public.human_league_sync(p_since timestamp with time zone, p_today date, p_start date, p_bots jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_row record;
  v_bot jsonb;
  v_slot integer;
  v_league integer;
  v_waiting uuid[] := '{}';
  v_id integer;
  v_n integer;
begin
  perform pg_advisory_xact_lock(hashtext('human_league'));
  if jsonb_array_length(p_bots) < 11 then
    raise exception 'not enough bots';
  end if;

  create temporary table if not exists lf_active (
    id text primary key, name text, short_name text, created_at timestamptz
  ) on commit drop;
  delete from pg_temp.lf_active where true;
  insert into pg_temp.lf_active
  select a.id::text, a.name, a.short_name, a.created_at from public.human_active_clubs(p_since) a;

  -- lf_first_day: nobody came to it, or too long ago. The league starts again.
  update public.human_league l set season_key = p_start
  where not l.frozen and l.season_key < p_today and (
    l.season_key < p_today - 3
    or not exists (
      select 1 from public.human_league_seats s
      join public.human_active_clubs(
        -- The day the start was announced.
        (l.season_key - 1)::timestamp at time zone 'Europe/Warsaw'
      ) a on a.id::text = s.ref_id
      where s.league_id = l.id and s.kind = 'human'
    )
  );

  -- A league without one active club closes.
  delete from public.human_league l
  where not l.frozen and not exists (
    select 1 from public.human_league_seats s
    join pg_temp.lf_active a on a.id = s.ref_id
    where s.league_id = l.id and s.kind = 'human'
  );
  -- Places of inactive clubs go to bots.
  for v_row in
    select s.league_id, s.slot
    from public.human_league_seats s
    join public.human_league l on l.id = s.league_id
    where not l.frozen and s.kind = 'human'
      and not exists (select 1 from pg_temp.lf_active a where a.id = s.ref_id)
    order by s.league_id, s.slot
  loop
    select b into v_bot
    from jsonb_array_elements(p_bots) b
    where not exists (
      select 1 from public.human_league_seats x
      where x.league_id = v_row.league_id and x.ref_id = b ->> 'id'
    )
    limit 1;
    update public.human_league_seats
    set kind = 'bot', ref_id = v_bot ->> 'id', display_name = v_bot ->> 'name',
        short_name = v_bot ->> 'shortName'
    where league_id = v_row.league_id and slot = v_row.slot;
  end loop;

  -- Two half-empty leagues become one while both are still open.
  for v_row in
    select l.id, (
      select count(*) from public.human_league_seats s
      where s.league_id = l.id and s.kind = 'human'
    ) as clubs
    from public.human_league l
    where not l.frozen
    order by l.id desc
  loop
    if v_row.clubs <= (
      select count(*) from public.human_league_seats s
      join public.human_league l on l.id = s.league_id
      where not l.frozen and l.id < v_row.id and s.kind = 'bot'
    ) then
      delete from public.human_league where id = v_row.id;
    end if;
  end loop;

  -- Oldest club first, into the fullest open league.
  for v_row in
    select a.* from pg_temp.lf_active a
    where not exists (
      select 1 from public.human_league_seats s where s.kind = 'human' and s.ref_id = a.id
    )
    order by a.created_at, a.id
  loop
    v_league := null;
    select s.league_id, min(s.slot) into v_league, v_slot
    from public.human_league_seats s
    join public.human_league l on l.id = s.league_id
    where not l.frozen and s.kind = 'bot'
    group by s.league_id
    order by count(*), s.league_id
    limit 1;
    if v_league is null then
      v_waiting := v_waiting || v_row.id::uuid;
    else
      update public.human_league_seats
      set kind = 'human', ref_id = v_row.id, display_name = v_row.name,
          short_name = v_row.short_name
      where league_id = v_league and slot = v_slot;
    end if;
  end loop;

  -- The others started on their day.
  update public.human_league set frozen = true where not frozen and season_key < p_today;

  -- A new league from two waiting clubs, or from one when there is no league at all.
  while cardinality(v_waiting) >= 2
    or (cardinality(v_waiting) = 1 and not exists (select 1 from public.human_league))
  loop
    select min(n) into v_id
    from generate_series(1, (select count(*)::integer + 1 from public.human_league)) n
    where not exists (select 1 from public.human_league l where l.id = n);
    insert into public.human_league (id, season_key, season_number, cycle, frozen)
    values (
      v_id,
      p_start,
      greatest(
        coalesce((select max(season_number) from public.human_league), 0),
        coalesce((select max(season) from public.human_league_history), 0),
        coalesce((select max(season) from public.human_broadcasts), 0)
      ) + 1,
      coalesce(
        (select max(h.cycle) from public.human_league_history h where h.league_id = v_id), 0
      ) + 1,
      false
    );
    v_n := least(12, cardinality(v_waiting));
    insert into public.human_league_seats (league_id, slot, kind, ref_id, display_name, short_name)
    select v_id, w.n - 1, 'human', a.id, a.name, a.short_name
    from unnest(v_waiting[1:v_n]) with ordinality w(club, n)
    join pg_temp.lf_active a on a.id = w.club::text;
    insert into public.human_league_seats (league_id, slot, kind, ref_id, display_name, short_name)
    select v_id, v_n + b.n - 1, 'bot', b.bot ->> 'id', b.bot ->> 'name', b.bot ->> 'shortName'
    from jsonb_array_elements(p_bots) with ordinality b(bot, n)
    where b.n <= 12 - v_n;
    v_waiting := v_waiting[v_n + 1:];
  end loop;
end;
$function$

;

