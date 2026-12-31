-- On 2026-12-14 a security pass closed 69 functions by hand. The site calls ten of them with the
-- manager's own session, so they stay open to signed-in managers. Do not close them again.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in (
        'buy_scout_report', 'complete_live_h2h_transfer', 'counter_live_transfer_offer',
        'list_live_transfer_listings', 'list_rival_clubs', 'place_auction_bid',
        'reject_transfer_offer', 'rival_match_squad', 'unlist_transfer_player',
        'withdraw_transfer_offer'
      )
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;

-- An auction ends by itself (D153). The seller neither ends it nor takes it back.
revoke execute on function public.complete_auction_transfer(text) from public, anon, authenticated;
revoke execute on function public.withdraw_auction(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
