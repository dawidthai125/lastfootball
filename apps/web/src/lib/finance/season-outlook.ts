import { formatMoney } from '@/lib/finance/format-money';
import { resolveLeagueMatchReward } from '@/lib/finance/resolve-match-reward';
import type { FinanceMovementCategory, FinanceMovementDto } from '@/lib/finance/types';
import type { FixtureDto } from '@/lib/fixtures/types';
import { ticketIncome } from '@/lib/stadium/levels';

/** Fewer league matches than this say nothing about the pace of a club. */
const PACE_MIN_MATCHES = 3;
/** The sponsor pays moments before the new calendar is written. */
const SPONSOR_LEAD_MS = 10 * 60_000;

const GROUPS: readonly (readonly [string, readonly FinanceMovementCategory[]])[] = [
  ['Nagrody za mecze', ['match_reward', 'human_prize']],
  ['Bilety', ['ticket_income']],
  ['Sponsor i zarząd', ['sponsor_base', 'sponsor_bonus', 'board_task', 'email_confirm', 'starter']],
  ['Sprzedaż zawodników', ['transfer_sell']],
  ['Zakup zawodników', ['transfer_buy']],
  ['Pensje', ['wages']],
  ['Akademia', ['academy_build', 'academy_upkeep', 'academy_training']],
  ['Stadion', ['stadium_build']],
  ['Sztab i skauci', ['coach_hire', 'scout_report']],
];

export type SeasonOutlook = {
  /** Money in and out since this season's calendar was written. Empty groups are left out. */
  readonly groups: readonly { readonly label: string; readonly amount: number }[];
  readonly balance: number;
  readonly forecast: {
    readonly matchesLeft: number;
    readonly homeLeft: number;
    /** Wages and the academy for all league matches left. */
    readonly costs: number;
    /** Cash after the season when every match left is lost. Negative: wages will not be paid in full. */
    readonly worst: number;
    /** Cash at this season's own pace, or null before enough matches. */
    readonly pace: number | null;
  } | null;
};

type Played = { readonly home: number; readonly away: number; readonly isHome: boolean };

/**
 * Season summary and a plain forecast of the league matches left. Read only.
 * The cup, transfers, sponsor bonus and board tasks are not guessed.
 */
export function resolveSeasonOutlook(input: {
  readonly cash: number;
  readonly movements: readonly FinanceMovementDto[];
  readonly fixtures: readonly Pick<
    FixtureDto,
    'competition' | 'status' | 'isHome' | 'homeScore' | 'awayScore' | 'createdAt'
  >[];
  /** Squad and staff. */
  readonly wages: number;
  readonly upkeep: number;
  readonly leagueTier: string;
  readonly standsLevel: number;
  /** Percent of the usual gate, from the ticket price. */
  readonly pricePercent: number;
}): SeasonOutlook {
  const league = input.fixtures.filter((f) => f.competition === 'league');
  const start = Math.min(...league.map((f) => Date.parse(f.createdAt)));
  const season = input.movements.filter(
    (m) => Date.parse(m.createdAt) >= start - (m.category === 'sponsor_base' ? SPONSOR_LEAD_MS : 0),
  );
  const groups = GROUPS.map(([label, categories]) => ({
    label,
    amount: season.reduce((sum, m) => (categories.includes(m.category) ? sum + m.amount : sum), 0),
  })).filter((g) => g.amount !== 0);

  const take = (m: Played): number => {
    const reward = resolveLeagueMatchReward({
      homeScore: m.home,
      awayScore: m.away,
      isHome: m.isHome,
      leagueTier: input.leagueTier,
    }).amount;
    if (!m.isHome) return reward;
    return (
      reward +
      ticketIncome({
        standsLevel: input.standsLevel,
        attendance: m.home > m.away ? 'lively' : m.home < m.away ? 'quiet' : 'steady',
        pricePercent: input.pricePercent,
      })
    );
  };

  const left = league.filter((f) => f.status !== 'played');
  const homeLeft = left.filter((f) => f.isHome).length;
  const awayLeft = left.length - homeLeft;
  const played = league.flatMap((f) =>
    f.status === 'played' && f.homeScore != null && f.awayScore != null
      ? [{ home: f.homeScore, away: f.awayScore, isHome: f.isHome }]
      : [],
  );
  const costs = left.length * (input.wages + input.upkeep);
  const lost =
    homeLeft * take({ home: 0, away: 1, isHome: true }) +
    awayLeft * take({ home: 1, away: 0, isHome: false });

  // Every result so far, as if it came at home and away: a short season is not split in two.
  const average = (isHome: boolean) =>
    played.reduce((sum, m) => {
      const ours = m.isHome ? m.home : m.away;
      const theirs = m.isHome ? m.away : m.home;
      return sum + take({ home: isHome ? ours : theirs, away: isHome ? theirs : ours, isHome });
    }, 0) / played.length;

  return {
    groups,
    balance: groups.reduce((sum, g) => sum + g.amount, 0),
    forecast: left.length
      ? {
          matchesLeft: left.length,
          homeLeft,
          costs,
          worst: input.cash + lost - costs,
          pace:
            played.length >= PACE_MIN_MATCHES
              ? Math.round(
                  input.cash + homeLeft * average(true) + awayLeft * average(false) - costs,
                )
              : null,
        }
      : null,
  };
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${formatMoney(n)}`;

/** The same words on the phone and in the browser. */
export function seasonOutlookCopy(outlook: SeasonOutlook): {
  readonly season: readonly (readonly [string, string])[];
  readonly forecast: readonly (readonly [string, string])[];
  readonly text: string | null;
} {
  const f = outlook.forecast;
  return {
    season: outlook.groups.length
      ? [
          ...outlook.groups.map((g) => [g.label, signed(g.amount)] as const),
          ['Bilans sezonu', signed(outlook.balance)] as const,
        ]
      : [],
    forecast: f
      ? [
          ['Mecze ligowe do końca', `${f.matchesLeft}, u siebie ${f.homeLeft}`],
          ['Pensje i akademia do końca', signed(-f.costs)],
          ...(f.pace == null
            ? []
            : [['Kasa przy obecnych wynikach', formatMoney(f.pace)] as const]),
          ['Kasa przy samych porażkach', formatMoney(f.worst)],
        ]
      : [],
    text: !f
      ? null
      : f.worst < 0
        ? 'Przy samych porażkach zabraknie na pensje, a wtedy spada morale. Prognoza nie liczy pucharu, transferów ani premii.'
        : 'Starczy na pensje nawet przy samych porażkach. Prognoza nie liczy pucharu, transferów ani premii.',
  };
}
