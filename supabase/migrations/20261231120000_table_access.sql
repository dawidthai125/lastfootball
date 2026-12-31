-- Table access of the API roles, stated in one place. Same rules as 20261201090000 and
-- 20261204090000 and the later migrations; the row policies stay as they are.
-- Safe to repeat. Run it as supabase_admin, so that the default privileges of both owners change.

-- 1. Start from nothing. This also clears the column grants.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

-- 2. What a signed-in player's session reads. The row policies pick the rows.
grant select on
  public.clubs, public.players, public.fixtures, public.finance_movements,
  public.club_sponsor_contracts, public.club_season_history, public.club_board_task_claims,
  public.club_matches, public.match_player_stats, public.player_season_stats,
  public.match_development_log, public.manager_email_status, public.rival_challenges,
  public.scout_reports, public.scout_shortlist,
  public.transfer_deals, public.transfer_offers, public.transfer_auctions,
  public.transfer_auction_bids,
  public.human_league, public.human_league_seats, public.human_league_history,
  public.infra_meta
to authenticated;

-- 3. What a player's session writes. Everything else goes through the server.
grant update (press_line, press_shape) on public.clubs to authenticated;
grant update (starter, captain, set_piece, shirt_number) on public.players to authenticated;
grant insert on public.transfer_offers to authenticated;
grant insert, delete on public.scout_shortlist to authenticated;

-- 4. Shared matches are read by the server only.
drop policy if exists "human_broadcasts_select" on public.human_broadcasts;

-- 5. A new table starts closed. Its migration grants what players need.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
do $do$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_admin')
    and pg_has_role(current_user, 'supabase_admin', 'member') then
    alter default privileges for role supabase_admin in schema public
      revoke all on tables from anon, authenticated;
    alter default privileges for role supabase_admin in schema public
      revoke all on sequences from anon, authenticated;
  end if;
end;
$do$;
