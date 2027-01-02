import Link from 'next/link';
import Image from 'next/image';

import { AtmosphereLayer, ClubCrest } from '@/components/assets';
import { SeasonFarewellHost } from '@/components/season/SeasonFarewellHost';
import { SeasonReportView } from '@/components/season/SeasonReportView';
import type { ClubDto } from '@/lib/club/types';
import { kickoffBlockReason } from '@/lib/fixtures/kickoff-gate';
import { gameDateString } from '@/lib/fixtures/played-unlock';
import type { FixtureDto } from '@/lib/fixtures/types';
import {
  buildLastMatchStrip,
  newestPlayed,
  buildLightStatus,
  buildWelcomeMessage,
  resolveClubDailyGoal,
  resolveHubPhase,
  resolveHubSession,
  resolvePrimaryCta,
  resolveSecondaryCtas,
  type ClubDailyGoalDto,
  type HubCupLink,
  type HubCta,
  type HubSession,
  type LastMatchStripModel,
} from '@/lib/hub';
import type { DeparturePreview, RetirementFarewell } from '@/lib/season/departure';
import { SEASON_GOAL_LABEL } from '@/lib/season/season-goal';
import type { SeasonReportDto } from '@/lib/season/types';
import { StarterPathPanel } from '@/components/starter/StarterPathPanel';
import { WeekPanel } from '@/components/hub/WeekPanel';
import { ReminderOffer } from '@/components/notifications/ReminderOffer';
import { InstallHint } from '@/components/pwa/InstallHint';
import type { WeekSummary } from '@/lib/hub/week-goals';
import type { StarterPath } from '@/lib/starter/steps';
import { UI_COPY } from '@/lib/ui/copy';

import './hub-decision.css';

/**
 * Decision Hub — LFE-UI-IMPL-01 / Hi-Fi HF-HUB-01|02|04 · LFE-DAILY-01 · LFE-SEASON-END-01.
 * Hero → Decision → Primary → Daily Goal (suggestion) → Secondary≤5 → Context.
 * Unlock via resolveNavAccess — no new domain rules.
 */
export function EarlyClubHub({
  fixtures = [],
  club,
  nextFixture = null,
  lastPlayedFixture = null,
  hasFixtures = false,
  leaguePositionLabel = null,
  cashLabel = null,
  trainingUnlocked = false,
  playedCount = 0,
  todayUtc = gameDateString(),
  seasonReport = null,
  departurePreview = null,
  retirementFarewell = null,
  cupLink = null,
  matchesBlocked = false,
  lastPlayedAt,
  starterPath = null,
  week = null,
  fanLabel = null,
  seasonGoalLine = null,
  wageNote = null,
  dressingConflict = false,
  lineupBlocked = false,
  intlCallup = false,
  reminderText = null,
}: {
  club: ClubDto;
  nextFixture?: FixtureDto | null;
  lastPlayedFixture?: FixtureDto | null;
  hasFixtures?: boolean;
  leaguePositionLabel?: string | null;
  cashLabel?: string | null;
  trainingUnlocked?: boolean;
  /** Mid-season season-goal track (resolveSeasonGoalProgressLine). */
  seasonGoalLine?: string | null;
  /** Unpaid wages or a short runway — ClubFinanceDto.wageNote. */
  wageNote?: string | null;
  /** League fixtures already played (countPlayedInList). Copy only — not an unlock. */
  playedCount?: number;
  /** Injected UTC day for Daily Goal determinism (tests / page). */
  todayUtc?: string;
  /** Offseason read-only report (D84 · D86); null outside OFFSEASON. */
  seasonReport?: SeasonReportDto | null;
  /** Offseason foreshadow of Confirm N+1 departure; null outside OFFSEASON. */
  departurePreview?: DeparturePreview | null;
  /** Post–Confirm Thin farewell (LFE-RETIREMENT-01); in_season flash. */
  retirementFarewell?: RetirementFarewell | null;
  /** Due national-cup tie. Does not replace the league primary action. */
  cupLink?: HubCupLink | null;
  /** loadEmailGate().matchesBlocked — blocks the next kickoff after the deadline. */
  matchesBlocked?: boolean;
  /** All matches of the season, for the last-match strip. */
  fixtures?: readonly FixtureDto[];
  /** Newest played_at across competitions. Omitted falls back to the last league fixture. */
  lastPlayedAt?: string | null;
  starterPath?: StarterPath | null;
  /** Goals of the week, shown when the first steps are done (D167). */
  week?: WeekSummary | null;
  /** Fan mood sentence. Omitted when the column is missing. */
  fanLabel?: string | null;
  /** Starting XI cannot play → Daily Goal to the XI screen. */
  lineupBlocked?: boolean;
  /** Pending dressing conflict → Daily Goal /messages. */
  dressingConflict?: boolean;
  /** Pending intl call-up → Daily Goal /messages. */
  intlCallup?: boolean;
  /** Set when the manager has not chosen yet about e-mail reminders (D183). */
  reminderText?: string | null;
}) {
  const phase = resolveHubPhase(club, { hasFixtures });
  const session = resolveHubSession(phase, nextFixture, lastPlayedFixture);
  const now = new Date();
  const primary = resolvePrimaryCta(phase, session, {
    nextFixture,
    lastPlayedFixture,
    hasFixtures,
    matchesBlocked,
    lastPlayedAt,
    now,
  });
  const dailyGoal = resolveClubDailyGoal({
    phase,
    session,
    primary,
    nextFixture,
    lastPlayedFixture,
    hasFixtures,
    trainingUnlocked,
    lastTrainingOn: club.lastTrainingOn,
    todayUtc,
    matchesBlocked,
    lastPlayedAt,
    now,
    lineupBlocked,
    dressingConflict,
    intlCallup,
  });
  const secondary = resolveSecondaryCtas(phase, {
    hasFixtures,
    trainingUnlocked,
    transferWindowOpen: club.transferWindowOpen,
    playedCount,
  }).slice(0, 5);
  const lastMatch = buildLastMatchStrip(club, newestPlayed(fixtures, lastPlayedFixture));
  const status = buildLightStatus(club, nextFixture, leaguePositionLabel, cashLabel);
  const kickoffSentence = kickoffBlockReason({
    matchesBlocked,
    competition: nextFixture?.competition,
    lastPlayedAt: lastPlayedAt !== undefined ? lastPlayedAt : lastPlayedFixture?.playedAt,
    now,
  });
  const message =
    phase === 'OFFSEASON'
      ? {
          from: 'Zarząd',
          subject: `${status.seasonLabel} zamknięty`,
          body: 'Sezon ligowy dobiegł końca. Przejrzyj raport i potwierdź start kolejnego sezonu.',
        }
      : buildWelcomeMessage(club, nextFixture, kickoffSentence);
  const event =
    phase === 'OFFSEASON'
      ? {
          eyebrow: 'Przerwa międzysezonowa',
          title: 'Sezon zakończony',
          meta: `${status.league} · ${status.seasonLabel}`,
          detail: 'Brak meczów ligowych do czasu potwierdzenia nowego sezonu.',
          scoreHref: null,
          scoreNote: null,
        }
      : resolveDecisionEvent({
          club,
          session,
          nextFixture,
          lastMatch,
          dayLabel: status.dayLabel,
          league: status.league,
        });

  return (
    <div
      className="lf-hub"
      data-hub-phase={phase}
      data-hub-session={session}
      data-lf-impl="LFE-UI-IMPL-06A"
      data-lf-daily="LFE-DAILY-01"
      data-lf-season={phase === 'OFFSEASON' ? 'LFE-SEASON-END-01' : undefined}
    >
      <LocationHero session={session} />

      <div className="lf-hub__decision-stage">
        <AtmosphereLayer
          className="lf-hub__decision lf-motion-enter"
          aria-label={event.eyebrow}
          layers={['vignette', 'grain']}
        >
          <p className="lf-hub__decision-eyebrow">{event.eyebrow}</p>
          <h1 className="lf-hub__decision-title">
            {event.scoreHref ? <Link href={event.scoreHref}>{event.title}</Link> : event.title}
          </h1>
          <p className="lf-hub__decision-meta">{event.meta}</p>
          {event.detail ? <p className="lf-hub__decision-detail">{event.detail}</p> : null}
          {event.scoreNote ? <p className="lf-hub__decision-detail">{event.scoreNote}</p> : null}
        </AtmosphereLayer>

        {seasonReport ? (
          <SeasonReportView report={seasonReport} departure={departurePreview} />
        ) : null}

        <SeasonFarewellHost
          showConfirm={phase === 'OFFSEASON' && primary.id === 'prepare-next-season'}
          confirmLabel={primary.label}
          serverFarewell={retirementFarewell}
        />
        {phase === 'OFFSEASON' && primary.id === 'prepare-next-season' ? null : (
          <PrimaryCta cta={primary} />
        )}
        {cupLink ? (
          <Link href={cupLink.href} className="lf-hub__secondary-item" data-hub-cup="due">
            {cupLink.label}
          </Link>
        ) : null}
        <DailyGoalSuggestion goal={dailyGoal} />
        {phase === 'SEASON' || phase === 'OFFSEASON' ? (
          <p className="lf-hub__daily" data-season-goal="top-half">
            {seasonGoalLine ?? SEASON_GOAL_LABEL}
          </p>
        ) : null}
        {wageNote ? (
          <p className="lf-hub__daily" data-wage-note="">
            {wageNote}
          </p>
        ) : null}
        {club.seasonGoalNote ? (
          <p className="lf-hub__daily" data-season-goal-note="">
            {club.seasonGoalPaidFor ? `Sezon ${club.seasonGoalPaidFor}: ` : 'Poprzedni sezon: '}
            {club.seasonGoalNote}
          </p>
        ) : null}
      </div>

      {starterPath ? <StarterPathPanel path={starterPath} /> : null}
      {!starterPath && week ? <WeekPanel week={week} /> : null}
      {reminderText ? <ReminderOffer text={reminderText} /> : null}
      <InstallHint />

      <div className="lf-hub__body">
        {event.scoreHref ? null : <LastMatchStrip model={lastMatch} />}
        <ClubIdentity club={club} status={status} />
        <div className="lf-hub__actions">
          <SecondaryRow actions={secondary} />
          <LightStatus status={status} fanLabel={fanLabel} />
        </div>
      </div>

      <WelcomeMessage message={message} />
    </div>
  );
}

function LocationHero({ session }: { session: HubSession }) {
  const matchday = session === 'matchday';
  return (
    <div
      className={matchday ? 'lf-hub__hero lf-hub__hero--matchday' : 'lf-hub__hero'}
      data-wa="HERO-001"
      aria-hidden
    >
      <Image
        className="lf-hub__hero-img lf-hub__hero-img--desktop"
        src="/assets/world-art/hero-001-office-night.png"
        alt=""
        fill
        sizes="(max-width: 767px) 0px, 100vw"
        priority
      />
      <Image
        className="lf-hub__hero-img lf-hub__hero-img--mobile"
        src="/assets/world-art/hero-001-office-mobile.png"
        alt=""
        fill
        sizes="(min-width: 768px) 0px, 100vw"
        priority
      />
      <div className="lf-hub__hero-veil" />
    </div>
  );
}

type DecisionBannerProps = {
  club: ClubDto;
  session: HubSession;
  nextFixture: FixtureDto | null;
  lastMatch: LastMatchStripModel;
  dayLabel: string;
  league: string;
};

function resolveDecisionEvent({
  club,
  session,
  nextFixture,
  lastMatch,
  dayLabel,
  league,
}: DecisionBannerProps): {
  eyebrow: string;
  title: string;
  meta: string;
  detail: string | null;
  /** Headline is the played score. The body strip stays hidden so the score is not repeated. */
  scoreHref: string | null;
  scoreNote: string | null;
} {
  if (session === 'matchday' && nextFixture) {
    const venue = nextFixture.isHome ? 'U siebie' : 'Wyjazd';
    return {
      eyebrow: 'Najbliższy mecz',
      title: `${club.shortName} vs ${nextFixture.opponent.shortName}`,
      meta: `Kolejka ${nextFixture.matchday} · ${league} · ${venue}`,
      detail: nextFixture.opponent.name,
      scoreHref: null,
      scoreNote: null,
    };
  }

  if (session === 'post_match') {
    return {
      eyebrow: lastMatch.title,
      title: lastMatch.detail,
      meta: `${league} · ${dayLabel}`,
      detail: null,
      scoreHref: lastMatch.href,
      scoreNote: lastMatch.note,
    };
  }

  if (nextFixture) {
    const venue = nextFixture.isHome ? 'U siebie' : 'Wyjazd';
    return {
      eyebrow: 'Nadchodzące wydarzenie',
      title: `vs ${nextFixture.opponent.name}`,
      meta: `Kolejka ${nextFixture.matchday} · ${league} · ${venue}`,
      detail: null,
      scoreHref: null,
      scoreNote: null,
    };
  }

  return {
    eyebrow: lastMatch.title,
    title: lastMatch.detail,
    meta: `${league} · ${dayLabel}`,
    detail: null,
    scoreHref: lastMatch.href,
    scoreNote: lastMatch.note,
  };
}

function LastMatchStrip({ model }: { model: LastMatchStripModel }) {
  if (!model.href) return null;
  return (
    <section className="lf-hub__last" aria-label={model.title} data-last-match="">
      <p className="lf-hub__last-label">{model.title}</p>
      <Link href={model.href} className="lf-hub__last-score">
        {model.detail}
      </Link>
      {model.note ? <p className="lf-hub__last-note">{model.note}</p> : null}
    </section>
  );
}

function ClubIdentity({
  club,
  status,
}: {
  club: ClubDto;
  status: ReturnType<typeof buildLightStatus>;
}) {
  return (
    <div className="lf-hub__club" aria-label="Twój klub">
      <ClubCrest
        shortName={club.shortName}
        clubName={club.name}
        crestTemplateId={club.crestTemplateId}
        accentColor={club.primaryColor}
        secondaryColor={club.secondaryColor}
        size="md"
      />
      <div className="lf-hub__club-text">
        <p className="lf-hub__club-label">Twój klub</p>
        <p className="lf-hub__club-name">{club.name}</p>
        <p className="lf-hub__club-meta">
          {status.league} · {status.dayLabel} · {status.seasonLabel}
        </p>
      </div>
    </div>
  );
}

function PrimaryCta({ cta }: { cta: HubCta }) {
  return (
    <div className="lf-hub__primary-wrap">
      <Link
        href={cta.href}
        data-hub-primary-cta={cta.id}
        className="lf-hub__primary lf-motion-press"
      >
        {cta.label}
      </Link>
    </div>
  );
}

/** Information Thin — suggestion only; never styled as Primary (LFE-DAILY-01). */
function DailyGoalSuggestion({ goal }: { goal: ClubDailyGoalDto | null }) {
  if (!goal) return null;
  return (
    <p
      className="lf-hub__daily"
      data-daily-kind={goal.kind}
      data-daily-synced={goal.syncedWithPrimary}
    >
      <span className="lf-hub__daily-eyebrow">{UI_COPY.dailyGoalEyebrow}</span>
      <Link href={goal.href} className="lf-hub__daily-link">
        {goal.label}
      </Link>
    </p>
  );
}

function SecondaryRow({ actions }: { actions: HubCta[] }) {
  if (actions.length === 0) return null;
  return (
    <nav className="lf-hub__secondary" aria-label="Akcje dodatkowe">
      {actions.map((cta) =>
        cta.access === 'soft_locked' ? (
          <span
            key={cta.id}
            className="lf-hub__secondary-item lf-hub__secondary-item--locked"
            title="Niedostępne w tej fazie"
          >
            {cta.label.includes(' · ')
              ? cta.label
              : `${cta.label} · ${UI_COPY.softLockUnavailable}`}
          </span>
        ) : (
          <Link key={cta.id} href={cta.href} className="lf-hub__secondary-item">
            {cta.label}
          </Link>
        ),
      )}
    </nav>
  );
}

function LightStatus({
  status,
  fanLabel,
}: {
  status: ReturnType<typeof buildLightStatus>;
  fanLabel?: string | null;
}) {
  const parts = [
    status.clubLevelLabel,
    status.league,
    status.leaguePositionLabel,
    status.cashLabel,
    fanLabel,
    status.stadium,
  ].filter((v): v is string => Boolean(v));

  return (
    <p className="lf-hub__status" aria-label="Status klubu">
      {parts.join(' · ')}
    </p>
  );
}

function WelcomeMessage({ message }: { message: ReturnType<typeof buildWelcomeMessage> }) {
  return (
    <section className="lf-hub__message" aria-label="Wiadomość">
      <p className="lf-hub__message-from">Wiadomość · {message.from}</p>
      <h2 className="lf-hub__message-subject">{message.subject}</h2>
      <p className="lf-hub__message-body">{message.body}</p>
    </section>
  );
}
