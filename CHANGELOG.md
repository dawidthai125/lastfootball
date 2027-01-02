# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added (e-mail reminders in one tap, guide)

- The hub asks once after the first match whether to send e-mail reminders, the phone API has the same switch, also in the installed versions · still off until the player turns them on · the guide ends with sign-up and store links · readable button on the terms, privacy and guide pages · true text about free seats on the invitation panel · no migration

### Changed (first match and line-up)

- New club: the first match starts with one tap, the line-up is an optional stop · an injured or banned player in the line-up can be replaced with one tap in the phone app, also in the installed versions under the decisions · the next app version picks the best eleven too · no migration

### Fixed (links from e-mails and invitations)

- Invitation links and the links from e-mails led to the inner address of the server instead of the site · redirects now use the public address · no migration

### Added (what to do now, phone app)

- Phone API: first steps with their reward, one challenge a day to a club of another player, goals of the week and the invitation · they come under the decisions, so the apps already installed show them too · when the league is done for today, an open challenge is the next match · the next app version shows them on its first screen and shares the invitation · no migration

### Added (shop page and store links)

- Page `/shop` with the add-ons and what the account has · locked crests, shirts and colours can be tried on · links to Google Play and App Store on the landing page, in the shop and on phones in the hub · real game screens on the landing page · `robots.txt`, `sitemap.xml`, canonical address and search data · help gives midnight as the start of the training day · no migration

### Added (MOBILE-APP-01, sign-in)

- Phone app: sign-in and sign-up with Apple and Google · an account without a password is deleted after the same confirmation · version 1.0.1, Android version code 8

### Added (sign-in)

- Sign-in and sign-up with Apple and Google on the site and, through `/api/v1`, for the phone app · account deletion can be confirmed the same way · migration `20261231150000_social_sign_in.sql` before the deploy · each button shows once its keys are set

### Changed (database access)

- Table rights of the player roles are listed in one migration, and new tables start closed · names of shared matches are read by the server · migration `20261231120000_table_access.sql` right after the deploy

### Changed (sign-in)

- Sign-in on the site and in the phone app shares one count of attempts, kept in the database · migration `20261231090000_login_attempts.sql` before the deploy

### Changed (match start)

- A match is stored with its closed line-up and its own seed when it is opened, and every return goes on with the same match · matches already in progress are not touched · player leagues get one stored seed per shared match · no migration

### Fixed (MOBILE-APP-01, first match)

- Phone app on iPhone: the club screen showed no next match right after the first match, until the screen was opened again · found in the iPhone simulator

### Added (MOBILE-APP-01, report and hide)

- Phone app: report or hide the club of another player from the match list, the match and the club screen · list of hidden clubs with undo · migration `20261221120000_hidden_clubs.sql` before the deploy
- Codemagic: workflow for a simulator build, no signing and no store

### Added (MOBILE-APP-01, stage 3)

- Phone app in `apps/mobile` (Expo): sign-in, club, squad, matches, table, training, shop, account deletion · not in the stores · screens in `docs/implementation/mobile-screens/`
- `/api/v1`: the first match answers with its score

### Added (MOBILE-APP-01, stage 2)

- Store purchases on the server: check, restore, refunds from Apple and Google · migration `20261219100000_store_purchases.sql` · off until the store keys are set

### Added (MOBILE-APP-01, stage 1)

- `/api/v1` for the phone app: session, club, squad, matches, table, training, account deletion · same server actions as the site · PLAN `MOBILE-APP-01-PLAN.md`

### Security

- Sign-up and password-reset limits use the address written by our proxy, not a header the caller can set

### Docs (LFE-NOTIFICATIONS-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · INVITATIONS · MESSAGES · HUB · MODULE_MAP · D125 · Presentation tip `54ae7b3` · next **Owner GO → Canvas REUSE / ACADEMY-02 / Retirement / §22 push / Prime**
- Kontrakt: Invitation Layer composition · sessionStorage dismiss · Overlay → messages

### Added (shipped on `main` — LFE-NOTIFICATIONS-01)

- In-App Invitation Layer · `resolveClubInvitations` · PLAN `LFE-NOTIFICATIONS-01-PLAN.md` · D125 · feat `54ae7b3`

### Docs (LFE-CAREER-DECLINE-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · PLAYERS · match stack · Domain tip `3c01baa` · next **Owner GO → §22 / Youth Depth / Retirement / Prime**
- Kontrakt: Career Phase derive · Growth Gate · banded age regress · D124

### Added (shipped on `main` — LFE-CAREER-DECLINE-01)

- Career Phase + Growth Gate + banded seasonal regress · PLAN `LFE-CAREER-DECLINE-01-PLAN.md` · D124

### Docs (LFE-LEAGUE-WORLD-02 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · PLAYERS · match stack · Domain tip `843bcfd` · next **Owner GO → §22 / Career Decline**
- Kontrakt: League Strength Profile · skill→MatchSession Thin Adapter · D123 supersedes D92

### Added (shipped on `main` — LFE-LEAGUE-WORLD-02)

- Tier-aware AI strength bands + player skill map into league MatchSession · PLAN `LFE-LEAGUE-WORLD-02-PLAN.md` · D123

### Docs (LFE-AGE-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · PLAYERS · Season End H-AGE · Domain tip `6a54722` · next **Owner GO → League World / §22 / Career Decline**
- Kontrakt: Season Age++ Thin · H-AGE · Confirm N+1 · D122 · REUSE `applySeasonAgeEffects`

### Added (shipped on `main` — LFE-AGE-01)

- Season Age++ wire at Confirm N+1 · soft skill regress @32 · PLAN `LFE-AGE-01-PLAN.md` · D122

### Docs (LFE-RATINGS-V2 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · match stack · Domain tip `962f0a8` · next **Owner GO → §22 push / `/advanced`**
- Kontrakt: assists / minutesPlayed Thin · Ratings formula v2 · bez PUBLIC surface / migracji · D119–D121 nienaruszone

### Added (shipped on `main` — LFE-RATINGS-V2)

- Player Match Data assists + minutesPlayed · Post Match ratings v2 · PLAN `LFE-RATINGS-V2-PLAN.md`

### Docs (LFE-PUBLIC-API-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D119–D121 · Domain tip `ce00327` · next **Owner GO → Ratings v2**
- Kontrakt: root PUBLIC only · `/testing` barrel · `/advanced` defer · SemVer bez bump (`0.9.1-match-ai01`)

### Added (shipped on `main` — LFE-PUBLIC-API-01)

- LFE PUBLIC allowlist + gate · `testing.ts` barrel · package `exports["./testing"]` · TD surface cleanup CLOSED

### Docs (LFE-TRANSFERS-10 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D116–D118 · Domain tip `9424dd8` · next **Owner GO → Zawężenie LFE PUBLIC exports**
- Kontrakt: actions organizational split · `displayPos` sole helper · Single Settlement Path nienaruszony

### Added (shipped on `main` — LFE-TRANSFERS-10)

- Transfer actions modules + barrel · `display-pos.ts` · TD-03+ CLOSED

### Docs (LFE-STADIUM-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D109–D115 · Domain tip `82a164d` · next **Owner GO → TD-03+**
- Kontrakt: `resolveClubStadium` · Information Thin · no persist · no Ticket Economy · unlock `/stadium`

### Added (shipped on `main` — LFE-STADIUM-01)

- Stadium Information Thin · `resolveClubStadium` · StadiumView · unlock `/stadium` SEASON+OFFSEASON

### Docs (LFE-BOARD-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D102–D108 · Domain tip `75c190d` · next **Owner GO → STADIUM-01**
- Kontrakt: `resolveClubBoard` · Information Thin · no persist · H-BOARD non-blocking · unlock `/board`

### Added (shipped on `main` — LFE-BOARD-01)

- Board Information Thin · `resolveClubBoard` · BoardView · unlock `/board` SEASON+OFFSEASON

### Docs (LFE-SPONSORS-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D95–D101 · Domain tip `17eb8ba` · next **Owner GO → BOARD-01**
- Kontrakt: `club_sponsor_contracts` · ledger · H-SPONSORS non-blocking · Confirm base payout

### Added (shipped on `main` — LFE-SPONSORS-01)

- Sponsors Thin · `resolveClubSponsors` · claim/renew · Confirm N+1 base payout · unlock `/sponsors`

### Docs (LFE-PROMOTION-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D88–D94 · Domain tip `fa06c53` · next **Owner GO → SPONSORS-01**
- Kontrakt: `league_tier` · outcome derive · Confirm mutation · same AI world (D92)

### Added (shipped on `main` — LFE-PROMOTION-01)

- Promotion Thin · `clubs.league_tier` · season report outcome · Confirm N+1 tier apply

### Docs (AI HANDOFF)

- Cold-start docs sync · kolejka Promotion→Sponsors→Board→Stadium · HANDOFF §12–§13

### Docs (LFE-SEASON-END-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D78–D87 · Domain tip `024e827` · next **Owner GO**
- Kontrakt kodu: OFFSEASON persist · report read-only · Confirm N+1 · `planClubFixtures` only

### Added (shipped on `main` — LFE-SEASON-END-01)

- Season End Thin lifecycle · `season_number` / `season_phase` · `resolveSeasonReport` · Confirm N+1

### Docs (LFE-LEAGUE-04 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D28 · Domain tip `9027baf` · next **Transfers hardening READY FOR AUDIT**
- Kontrakt: `LEAGUE_FIXTURE_COUNT=22` · double RR · top-up MD12–22 · MD1–11 immutable

### Added (shipped on `main` — LFE-LEAGUE-04)

- Full 22-fixture season · `planClubFixtures` return legs · AI↔AI double RR derive

### Docs (LFE-RANKING-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D27 · Domain tip `bf86749` · next **Full 22-fixture season READY FOR AUDIT**
- Kontrakt: `resolveClubRanking` table input · własny DTO · bez ELO/points surface · UI_COPY pasma (D29)

### Added (shipped on `main` — LFE-RANKING-01)

- `resolveClubRanking` · `/rankings` UI · nav open EARLY_CLUB · derive from `resolveLeagueTable`

### Docs (LFE-ACHIEVEMENTS-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D26 · Domain tip `3915be9` · next **LFE-RANKING-01 READY FOR AUDIT**
- Kontrakt: `resolveClubAchievements` derive · immutable history · brak XP / score / ekonomii

### Added (shipped on `main` — LFE-ACHIEVEMENTS-01)

- `resolveClubAchievements` · `/achievements` UI · derive milestone history from domain facts

### Docs (LFE-DAILY-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D25 · Domain tip `73e1361` · next **LFE-ACHIEVEMENTS-01 READY FOR AUDIT**
- Kontrakt: `resolveClubDailyGoal` derive only · Primary CTA nadrzędny · brak persist / Quest Engine / ekonomii

### Added (shipped on `main` — LFE-DAILY-01)

- `resolveClubDailyGoal` · Hub suggestion under Primary · REUSE Hub/fixtures/training UTC

### Docs (AI-DOCS-HARDENING-01 CLOSE)

- ARCHITECTURAL_DECISIONS · MODULE_MAP Academy/Scouting · D24 · pełny CLOSE path · tip `3c6f757`

### Docs (LFE-SCOUTING-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · Domain tip `93fd6d5` · next **LFE-DAILY-01 READY FOR AUDIT**
- Kontrakt: `scout_shortlist` = wyłącznie `(club_id, player_id)` → `players.id`; shortlista bez wpływu na AI/rynek/transfery/potencjał/symulację

### Added (shipped on `main` — LFE-SCOUTING-01)

- `resolveClubScouting` · `scout_shortlist` · `/scouting` UI · REUSE market + potential · private shortlist

### Docs (GDD-22 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · tip `f871ca8` · content `09b85e7` · next **LFE-SCOUTING-01 READY FOR AUDIT**

### Docs (GDD-21 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · tip `c24efef` · content `bf07a44` · next **GDD-22 READY FOR AUDIT**

### Docs (LFE-ACADEMY-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · D23 · tip Domain `9c6fe86` · next **M2.5**

### Added (shipped on `main` — LFE-ACADEMY-01)

- `academy_track` / `promoted_at` · `resolveClubAcademy` · Intake/Promote · `/academy` UI · senior filters

### Docs (GDD-19 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · tip `2c619ca` · next EPIC = **GDD-21 READY FOR AUDIT**

### Docs (GDD-18 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · tip `4dedd71` · next EPIC = **GDD-19 READY FOR AUDIT**

### Docs (LFE-UI-MOTION-01 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · presentation tip `9fd14fc` · next EPIC = GDD-17+

### Added (shipped on `main` — LFE-UI-MOTION-01)

- Shared `motion.css` · Hub enter/press · Match Goal/Final overlay · Guide §8

### Docs (GDD-17 CLOSE)

- Sync HANDOFF · CURRENT_BASELINE · PROJECT_STATUS · ROADMAP · tip `2595cc9` · next EPIC = LFE-UI-MOTION-01 / GDD-17+

### Docs (GDD-16 FIX CLOSE)

- Prettier GDD §16 / ROADMAP · sync HANDOFF · tip `4805f7e` · next EPIC = GDD-17

### Docs (LFE-PLAYERS-02 CLOSE)

- Sync D22 · PLAYERS.md · TRAINING.md · ROADMAP · CURRENT_BASELINE · PROJECT_STATUS · HANDOFF · CHANGELOG
- Domain feature baseline → `cd222ba` (Player Development Thin)
- Documentation tip → `fa0848b` (superseded by GDD-16 tip `4805f7e`)
- Operacyjne: migracja `players.potential` + RPC `apply_match_development` na prod

### Added (shipped on `main` — LFE-PLAYERS-02)

- `players.potential` SSOT (wariant B: max(skill, seeded)); UI pasma only
- Match development PRIMARY: +1 · K_MATCH=5 · starters · atomic RPC `apply_match_development`
- Training-02 ceiling vs potential; age hook only (no auto age++)
- Transfer fee unchanged (`deriveTransferFee(skill, age)`)

### Docs (LFE-TRAINING-02 CLOSE)

- Sync D21 · TRAINING.md · ROADMAP · CURRENT_BASELINE · PROJECT_STATUS · HANDOFF · CHANGELOG
- Domain feature baseline → `5e6c2ad` (Training Depth)
- Operacyjne: Migracja Supabase RPC `complete_training_session` musi zostać zastosowana na środowisku produkcyjnym

### Added (shipped on `main` — LFE-TRAINING-02)

- Training Depth: skill progression Thin on `players.skill` (anti-farm: +1 / K=3 / ceiling ≥85 high-only)
- Atomic RPC `complete_training_session` (status + skill + `last_training_on`)
- XI Gate: INJURED/SUSPENDED hard block; TIRED warning ≥4; kick-off hard fail (no LFE coupling)
- Session feedback: trained · tired · regenerated · +skill

### Docs (LFE-HANDOFF-01)

- Master handoff AI: `docs/AI/PROJECT_HANDOFF.md` (15 sekcji · cold start &lt; 5 min)
- Sync baseline / status / roadmap / EPIC index / README / AGENTS po Landing · Branding · Auth UX
- Presentation tip pinned: `9dc834a` (LFE-AUTH-UX-01); Production UI P0 `54d0724`; Domain TRANSFERS-08 (superseded by TRAINING-02)

### Added (shipped on `main` — LFE-AUTH-UX-01)

- Auth UX redesign: Login Modal na Landing (blur · ESC · outside · focus trap)
- Premium marketing header (wyższy · większe logo · mocniejsze CTA Zaloguj)
- `/login` i `/register` jako AuthStage z Tunnel hero — spójne z Landing / Night Pitch Office
- Presentation-only: bez zmian logiki auth · tokenów · World Art · brandingu

### Added (shipped on `main` — LFE-BRANDING-01B)

- Brand refresh K1+K3: geometryczny monogram LF + wordmark `LASTFOOTBALL` (bez spacji)
- Pełny pakiet logo: `logo*.svg`, `monogram.svg`, `favicon.svg/.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `social-preview.png`
- Wdrożenie brandingu w Landing/Header/Auth/Hub/Nav + metadata (`icons`, OpenGraph, Twitter) + `manifest.ts`
- Usunięcie legacy „złotego CSS-kwadratu” z chrome marketingowego

### Docs (AI-DOCS-SYNC-01)

- ROADMAP / CHANGELOG sync: UI Evolution 01–02 · DOCS-UX-03
- CURRENT_BASELINE documentation tip `4a0b3ee` (feature hash unchanged)
- PROJECT_STATUS = canonical project status; handoff aliases

### Docs (LFE-DOCS-UX-03)

- UI Presentation Contract in `UI_DESIGN_GUIDE` §16; postmortem REFERENCE
- HUB daily-loop docs sync; AI Presentation Pattern

### Docs (LFE-UI-EVOLUTION-01 / 02)

- Decision-first Hub → Finance screens; daily manager loop (presentation only)

### Docs (AI-DOCS-CONSOLIDATION-02)

- AI Quick Start · Module Map · EPIC Index · Transfer Architecture
- Stale baseline pointers synced to CURRENT_BASELINE (feature hash unchanged: 9b1c575)

### Added (shipped on `main` — LFE-TRANSFERS-08)

- Live H2H Counter Offers: 1× seller→buyer; Accept after Counter = buyer
- `opening_amount` immutable; settle @ `current_amount` only; Counter RPC FOR UPDATE
- No escrow / timeout / AI H2H / completeLiveTransfer()

### Added (shipped on `main` — LFE-TRANSFERS-07)

- Live H2H Pending Offers: `transfer_offers`; Create / Accept / Reject / Withdraw
- Instant Buy (06) parallel; Accept/Instant/Unlist supersede pending in same TX
- Settlement only via `completeTransferBuy` / `completeTransferSell`; no escrow / timeout / AI pending

### Added (shipped on `main` — LFE-TRANSFERS-04)

- Player transfer listing: `players.transfer_listed_at`; List/Unlist idempotent
- Incoming offers only for listed players; shared `isTransferSellEligible`
- `completeTransferSell` clears listing; ask = deriveTransferFee only

### Added (shipped on `main` — LFE-TRANSFERS-03)

- Derived AI incoming offers Thin: `resolveIncomingOffers` (pure; 100% ask; Accept/Reject)
- Accept settles via `completeTransferSell` only; no migrations / pending / inbox
- Stable offer ids `in-{clubTag}-{playerId}`

### Added (shipped on `main` — LFE-TRANSFERS-02-N1)

- Stateless buy negotiation Thin: `resolveNegotiationStep` (pure; Low 90% / Normal 100% / High 110%; Counter 95%)
- One counter only; no pending DB / timeouts / migrations
- `completeTransferBuy(agreedAmount)` with full revalidation vs ask + envelope
- Sell remains instant at fee

### Docs (LFE-TRAINING-01 CLOSE)

- Status / baseline sync: LFE-TRAINING-01 CLOSED · prod `10de062` · D21 · `platform/TRAINING.md`

### Added (shipped on `main` — LFE-TRAINING-01)

- Team training Thin Slice: `resolveClubTraining()` sole UI contract; no training mocks
- `clubs.last_training_on` SSOT (UTC date); 1 session / calendar day
- Status-only effects on `players` (no skill / roster size changes); no LFE changes
- Shared played unlock helper (`hasPlayedUnlock`) reused by Transfers ensure
- Nav Training open on SEASON when played ≥ 2

### Docs (AI-DOCS-HYGIENE-01)

- Documentation hygiene: principles, patterns, engineering guide, split platform docs, unified workflow (+CI), README sync

### Added (shipped on `main` — LFE-TRANSFERS-01)

- Transfer Thin Slice: `resolveTransferMarket()` sole UI contract; no market mocks
- `clubs.transfer_window_open` SSOT; unlock after 2 played fixtures (Thin vs GDD K11)
- Atomic buy/sell on `players` + `cash_balance` + `finance_movements` + `transfer_deals`
- Buy ids `t-{tag}-…`; sell = `DEPARTED` + `departed_at` (no delete); fee = derive
- Catalogue via `seedTransferCatalogue()`; cash-only (no envelope / negotiation)

### Docs (LFE-PLAYERS-01 CLOSE)

- Status / baseline sync: LFE-PLAYERS-01 CLOSED · prod `0b960b5` · D19

### Added (shipped on `main` — LFE-PLAYERS-01)

- Club roster SSOT (`players` table) + RLS + starter backfill
- `resolveClubSquad(club, rows)` → `SquadDto` (sole UI contract; no runtime seed fallback)
- Deterministic ids `s-{tag}-…`; `version` default `1`; status `READY|INJURED|SUSPENDED|TIRED`
- Seed only for create/backfill/tests; AI bots via `seedBotSquad` / `seedOpponentSquad`
- First Match + league XI from DB; `/squad` + `/players/[id]` from resolver

### Added (shipped on `main` — LFE-ECONOMY-01)

- Club cash SSOT (`clubs.cash_balance`) + `finance_movements` ledger
- `resolveClubFinance()` → `ClubFinanceDto` (sole UI contract)
- Seed on club create; match reward on first `completeFixture` → `played`
- `/finance` without mocks; Finanse unlock + Hub cash chip on `SEASON`
- Temporary Thin constants pending GDD §26 (`ECONOMY_THIN`)

### Added (shipped on `main` — LFE-LEAGUE-02)

- League table pure derive (`resolveLeagueTable` → `LeagueTableDto`)
- Hub phase `SEASON` (S1) + Nav Liga unlock + position chip
- `/league` fed exclusively by resolver (no standings DB / mock)

### Added (shipped on `main` — LFE-LEAGUE-01)

- Fixtures SSOT (`fixtures` table + RLS + `opponent_club_id`)
- Next-match Hub Primary CTA + Match Pipeline reuse + `completeFixture`
- Squad SSOT (`resolveClubSquad`) replacing product use of `@/data/squad`

> Pełna chronologia: [`docs/CHANGELOG.md`](./docs/CHANGELOG.md).

## [0.1.0] - 2026-07-23

### Added

- Public UI baseline (LFE-UI-IMPL-01…05): App Shell, Design Tokens, Panel, Kadra, Zawodnik, Terminarz, Pre Match, Live Match foundation
- IA navigation map and stub routes for remaining club modules
- Verification captures under `docs/verification/`

### Notes (0.1.0 baseline)

- W momencie tagu 0.1.0: brak pełnego Canvas/post-match w tym wpisie Keep-a-Changelog.
- **Aktualnie na `main`:** Canvas · Replay · Post Match · Live Bridge · Player Match Data — patrz `docs/CHANGELOG.md` / `docs/AI-HANDOFF.md`.

## [0.0.1] - 2026-07-21

### Added

- Initial monorepo scaffold
