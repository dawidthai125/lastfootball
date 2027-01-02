import type { PanelItem, PanelLoader, PanelSection } from '@/lib/api/panels/types';
import { env } from '@/config/env';
import { loadEmailGate } from '@/lib/auth/email-confirm';
import type { ClubDto } from '@/lib/club/types';
import { formatMoney } from '@/lib/finance/format-money';
import { ensureClubFixtures } from '@/lib/fixtures';
import { lastPlayedOf } from '@/lib/fixtures/last-played';
import { challengeBlockReason, matchdayBlockReason } from '@/lib/fixtures/matchday-gate';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveWeekSummary, type WeekSummary } from '@/lib/hub/week-goals';
import { invitePath } from '@/lib/invites/code';
import { loadInvite, type InviteInfo } from '@/lib/invites/store';
import {
  loadReminderState,
  REMINDERS_TEXT,
  type ReminderState,
} from '@/lib/notifications/reminders';
import { listRivalClubs, type RivalClub } from '@/lib/rivals/actions';
import { listClubPlayers } from '@/lib/squad/get-players';
import { repairableProblem } from '@/lib/squad/lineup-problem';
import { resolveStarterPath, STARTER_REWARD, type StarterPath } from '@/lib/starter/steps';
import { loadStarterProgress } from '@/lib/starter/store';
import type { createClient } from '@/lib/supabase/server';

const SITE = 'https://www.lastfootball.pl';

/** On the phone the squad has no button for the best eleven. */
const PHONE_WHY: Partial<Record<StarterPath['steps'][number]['id'], string>> = {
  'match-3': 'Zmęczeni grają słabiej. Przed meczem wystaw wypoczętych w zakładce Skład.',
};

export type StartInput = {
  readonly path: StarterPath | null;
  /** Why the saved line-up may not play, when a change among own players is enough. */
  readonly lineup: string | null;
  /** Today's league or cup match is played. */
  readonly matchDone: boolean;
  /** Today's challenge is played. */
  readonly challengeDone: boolean;
  readonly rivals: readonly RivalClub[];
  /** Names of the clubs with a challenge that waits to be played. */
  readonly open: readonly string[];
  readonly rivalsBlocked: boolean;
  readonly week: WeekSummary | null;
  readonly invite: InviteInfo | null;
  /** E-mail reminders. Null when they cannot be switched on. */
  readonly reminders: ReminderState | null;
  readonly site: string;
};

const pageOf = (id: StarterPath['steps'][number]['id']) =>
  id === 'training' ? 'training' : id === 'intake' ? 'academy' : 'match';

function starterSection(path: StarterPath, matchDone: boolean): PanelSection {
  const later = (id: string) => matchDone && id.startsWith('match-');
  const played = path.steps.filter((s) => s.id.startsWith('match-') && s.done).length;
  // Training opens with the second match.
  const locked = (id: string) => id === 'training' && played < 2;
  const now = path.steps.find((s) => !s.done && !later(s.id) && !locked(s.id));
  const items = path.steps.map((step): PanelItem => {
    const badge = step.done
      ? 'Zrobione'
      : step.id === now?.id
        ? 'Teraz'
        : later(step.id) && step.id === path.steps.find((s) => !s.done && later(s.id))?.id
          ? 'Od jutra'
          : undefined;
    return {
      id: step.id,
      title: step.label,
      detail: PHONE_WHY[step.id] ?? step.why,
      ...(badge ? { badge } : {}),
      ...(step.id === now?.id ? { page: pageOf(step.id) } : {}),
    };
  });
  return {
    title: 'Pierwsze kroki',
    text: path.complete
      ? 'Wszystko zrobione. Nagroda czeka.'
      : `Po wszystkich krokach klub dostanie ${formatMoney(STARTER_REWARD)}.`,
    items,
    ...(path.complete
      ? {
          actions: [
            {
              label: `Odbierz ${formatMoney(STARTER_REWARD)}`,
              name: 'starter-reward' as const,
              fields: {},
              kind: 'primary' as const,
            },
          ],
        }
      : {}),
  };
}

function challengeSection(input: StartInput): PanelSection | null {
  const title = 'Zagraj z innym graczem';
  if (input.rivalsBlocked) {
    return { title, text: 'Potwierdź adres e-mail, żeby wyzwać inny klub.' };
  }
  if (input.challengeDone) {
    return { title, text: 'Wyzwanie na dziś już rozegrane. Następne od jutra.' };
  }
  if (input.open.length > 0) {
    return {
      title,
      text: `Wyzwanie czeka na górze zakładki Mecze. Rywal: ${input.open.join(', ')}.`,
    };
  }
  if (input.rivals.length === 0) return null;
  return {
    title,
    text: 'Jedno wyzwanie dziennie, także po meczu ligowym. Bez nagród i pensji. Energia, kontuzje i kartki liczą się jak w każdym meczu.',
    items: input.rivals.map((rival) => ({
      id: rival.id,
      title: rival.name,
      actions: [
        {
          label: 'Wyzwij',
          name: 'challenge' as const,
          fields: { rivalId: rival.id },
          kind: 'primary' as const,
        },
      ],
    })),
  };
}

function inviteSection(invite: InviteInfo, site: string): PanelSection {
  const url = `${site}${invitePath(invite.code)}`;
  return {
    title: 'Zaproś znajomego',
    text: `Gdy założy klub z twojego linku, od razu czeka was wspólny mecz. ${url}`,
    ...(invite.friends.length > 0
      ? { facts: [['Dołączyli', invite.friends.join(', ')] as const] }
      : {}),
    share: {
      label: 'Wyślij zaproszenie',
      message: 'Zagraj ze mną w Last Football. Po założeniu klubu od razu czeka nasz mecz.',
      url,
    },
  };
}

function reminderSection(state: ReminderState): PanelSection {
  const on = state === 'on';
  return {
    title: 'Przypomnienia e-mail',
    text: on ? 'Włączone. Dostajesz najwyżej dwa dziennie.' : REMINDERS_TEXT,
    actions: [
      {
        label: on ? 'Wyłącz przypomnienia' : 'Włącz przypomnienia',
        name: 'reminders' as const,
        fields: { mode: on ? 'off' : 'on' },
        kind: state === 'ask' ? ('primary' as const) : ('secondary' as const),
      },
    ],
  };
}

/** What to do now. Used by the phone on its first screen and under the decisions. Pure. */
export function startSections(input: StartInput): PanelSection[] {
  const challenge = challengeSection(input);
  return [
    ...(input.lineup
      ? [
          {
            title: 'Skład wymaga zmiany',
            text: `${input.lineup} Asystent może wstawić najlepszych, którzy mogą grać.`,
            actions: [
              {
                label: 'Popraw skład',
                name: 'lineup' as const,
                fields: { mode: 'repair' },
                kind: 'primary' as const,
              },
            ],
          },
        ]
      : []),
    ...(input.path ? [starterSection(input.path, input.matchDone)] : []),
    ...(challenge ? [challenge] : []),
    ...(!input.path && input.week
      ? [
          {
            title: 'Ten tydzień',
            text: `${input.week.todayLine} Do końca tygodnia: ${input.week.daysLeft} ${input.week.daysLeft === 1 ? 'dzień' : 'dni'}.`,
            facts: input.week.goals.map(
              (g) => [g.label, g.done ? 'Zrobione' : `${g.progress} z ${g.target}`] as const,
            ),
          },
        ]
      : []),
    ...(input.reminders === 'ask' ? [reminderSection('ask')] : []),
    ...(input.invite ? [inviteSection(input.invite, input.site)] : []),
    ...(input.reminders && input.reminders !== 'ask' ? [reminderSection(input.reminders)] : []),
  ];
}

export async function loadStartSections(call: {
  readonly club: ClubDto;
  readonly fixtures: readonly FixtureDto[];
  readonly supabase: Awaited<ReturnType<typeof createClient>>;
  readonly hidden: ReadonlySet<string>;
}): Promise<PanelSection[]> {
  const { club, fixtures, supabase, hidden } = call;
  const now = new Date();
  const playing = club.seasonPhase === 'in_season';
  const [progress, last, gate, rivals, invite, rows, reminders] = await Promise.all([
    playing && club.seasonNumber <= 2 ? loadStarterProgress(club.id) : null,
    lastPlayedOf(supabase, club.id, fixtures),
    loadEmailGate(club.ownerId),
    listRivalClubs(),
    loadInvite(club.id),
    playing ? listClubPlayers(club.id) : [],
    loadReminderState(club.ownerId),
  ]);
  return startSections({
    path: resolveStarterPath(progress),
    lineup: repairableProblem(club.id, rows),
    matchDone: matchdayBlockReason(last.match, now) !== null,
    challengeDone: challengeBlockReason(last.challenge, now) !== null,
    rivals: rivals.filter((rival) => !hidden.has(rival.id)),
    open: openChallenges(fixtures, hidden).map((f) => f.opponent.name),
    rivalsBlocked: gate.rivalsBlocked,
    week: playing ? resolveWeekSummary(fixtures, now) : null,
    invite,
    reminders,
    site: env.appUrl ?? SITE,
  });
}

/** Own challenges that wait to be played, oldest first. Hidden clubs are left out. */
export function openChallenges(
  fixtures: readonly FixtureDto[],
  hidden: ReadonlySet<string>,
): FixtureDto[] {
  return fixtures
    .filter(
      (f) =>
        f.competition === 'challenge' && f.status === 'upcoming' && !hidden.has(f.opponentClubId),
    )
    .sort((a, b) => a.matchday - b.matchday);
}

export const startPanel: PanelLoader = async ({ club, supabase, hidden }) => {
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const sections = await loadStartSections({ club, fixtures, supabase, hidden });
  return {
    title: 'Co teraz',
    sections: sections.length ? sections : [{ text: 'Nic tu teraz nie czeka.' }],
  };
};
