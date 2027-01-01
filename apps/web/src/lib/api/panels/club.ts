import type { PanelAction, PanelLoader } from '@/lib/api/panels/types';
import { HIDDEN_CEILING } from '@/lib/api/panels/market';
import { resolveClubAcademy } from '@/lib/academy';
import { JUNIOR_TRAINING } from '@/lib/academy/levels';
import { loadAcademyUpkeep } from '@/lib/academy/read-level';
import { loadAcademyRecords } from '@/lib/academy/store';
import { loadBoardState } from '@/lib/board/load-board-state';
import type { BoardTaskDto } from '@/lib/board/tasks';
import { fanMoodLabel } from '@/lib/club/fans';
import { readClubBuild } from '@/lib/club/read-build';
import { resolveClubFinance } from '@/lib/finance';
import { formatMoney } from '@/lib/finance/format-money';
import { listClubFinanceMovements, SEASON_MOVEMENTS } from '@/lib/finance/get-movements';
import { resolveSeasonOutlook, seasonOutlookCopy } from '@/lib/finance/season-outlook';
import { ensureClubFixtures, listClubFixtures } from '@/lib/fixtures';
import { gameDateString } from '@/lib/fixtures/played-unlock';
import { resolveHubPhase } from '@/lib/hub';
import { resolveLeagueTable } from '@/lib/league/resolve-league-table';
import { loadScoutReports } from '@/lib/scouting/load-reports';
import { SCOUT_REPORT_FEE } from '@/lib/scouting/reveal';
import { resolveClubSponsors } from '@/lib/sponsors';
import { ensureClubSponsorContract } from '@/lib/sponsors/get-contract';
import { listClubPlayers } from '@/lib/squad/get-players';
import { matchWageDue } from '@/lib/squad/truth';
import { filterSeniorPlayers } from '@/lib/squad/types';
import {
  STADIUM_MAX_LEVEL,
  STADIUM_UPGRADE_COST,
  stadiumLook,
  stadiumSeatLabel,
  type StadiumPart,
} from '@/lib/stadium/levels';
import {
  TICKET_PRICE_LABEL,
  TICKET_PRICES,
  ticketPriceNote,
  ticketPricePercent,
} from '@/lib/stadium/ticket-price';
import { partDetail } from '@/lib/stadium/part-detail';
import { parseStaffLevel, STAFF_LEVELS, staffPay, staffSpec } from '@/lib/training/staff';
import { tryAdminClient } from '@/lib/supabase/admin';
import { COACH_GROUP_LABEL, COACH_GROUPS, COACH_THIN, type CoachGroup } from '@/lib/training/coach';
import {
  isPressLine,
  isPressShape,
  pressLineLabel,
  pressShapeLabel,
} from '@/lib/training/press-line';

const days = (n: number) => (n === 1 ? '1 dzień' : `${n} dni`);

export const academyPanel: PanelLoader = async ({ club }) => {
  const admin = tryAdminClient();
  const [fixtures, rows, revealed, records] = await Promise.all([
    listClubFixtures(club.id),
    listClubPlayers(club.id),
    loadScoutReports(club.id),
    // The club comes from the signed-in owner.
    admin ? loadAcademyRecords(admin, club.id, new Date()) : null,
  ]);
  const academy = resolveClubAcademy(
    club,
    rows,
    resolveHubPhase(club, { hasFixtures: fixtures.length > 0 }),
    revealed,
    records?.status === 'ok'
      ? {
          levels: true,
          level: records.level,
          offer: records.open,
          waitDays: records.waitDays,
          cash: club.cashBalance,
          seasonNumber: club.seasonNumber,
          today: gameDateString(),
        }
      : undefined,
  );
  if (!academy.unlocked) return { block: 'Akademia otworzy się po pierwszym meczu.' };
  const { upgrade, offer } = academy;
  return {
    title: 'Akademia',
    note: `Teraz: ${academy.summary.charAt(0).toLowerCase()}${academy.summary.slice(1)}`,
    sections: [
      {
        facts: [
          ...(academy.hasLevels ? [['Poziom', String(academy.level)] as const] : []),
          ['Juniorzy', `${academy.prospectCount} z ${academy.maxProspects}`],
          ['Kasa klubu', formatMoney(club.cashBalance)],
        ],
        ...(upgrade
          ? {
              text: `Po rozbudowie: ${upgrade.effects.charAt(0).toLowerCase()}${upgrade.effects.slice(1)}`,
              actions: [
                {
                  label: `Rozbuduj za ${formatMoney(upgrade.cost)}`,
                  name: 'academy-upgrade' as const,
                  fields: { level: String(academy.level) },
                  disabled: !upgrade.affordable,
                  confirm: `Rozbudować akademię za ${formatMoney(upgrade.cost)}?`,
                },
              ],
            }
          : {}),
      },
      offer
        ? {
            title: 'Wybierz jednego kandydata',
            items: offer.candidates.map((c) => ({
              id: String(c.index),
              title: c.name,
              detail: `${c.pos} · ${c.age} lat · ${c.potentialLabel}`,
              actions: [
                {
                  label: 'Weź do akademii',
                  name: 'academy-take' as const,
                  fields: { seq: String(offer.seq), index: String(c.index) },
                },
              ],
            })),
            actions: [
              {
                label: 'Odpraw wszystkich',
                name: 'academy-decline',
                fields: { seq: String(offer.seq) },
                kind: 'danger',
                confirm: 'Odprawić wszystkich kandydatów?',
              },
            ],
          }
        : {
            title: 'Nabór',
            text:
              academy.intakeBlockedReason === 'waiting'
                ? `Następny nabór za ${days(academy.waitDays)}.`
                : academy.intakeBlockedReason === 'slots_full'
                  ? 'Akademia jest pełna. Przenieś kogoś do kadry.'
                  : academy.intakeBlockedReason === 'not_season'
                    ? 'Nabór działa w trakcie sezonu.'
                    : 'Zaproś nowych juniorów na test.',
            actions: [
              {
                label: 'Przeprowadź nabór',
                name: 'academy-invite',
                fields: {},
                disabled: !academy.canIntake,
              },
            ],
          },
      {
        title: 'Juniorzy',
        empty: 'Akademia jest pusta.',
        items: academy.prospects.map((p) => ({
          id: p.id,
          title: p.name,
          detail: [
            p.pos,
            `${p.age} lat`,
            p.potentialLabel,
            p.careerPhaseLabel,
            ...(academy.hasLevels
              ? [`trening ${p.seasonGain} z ${JUNIOR_TRAINING.SEASON_GAIN} w sezonie`]
              : []),
            ...(p.trainingBlock ? [p.trainingBlock] : []),
            ...(p.lastSeason ? ['ostatni sezon w akademii'] : []),
          ].join(' · '),
          actions: [
            ...(academy.hasLevels && !p.trainingBlock
              ? COACH_GROUPS.filter(
                  (g) => (g === 'goalkeeping') === (p.pos === 'BR') || g === 'physical',
                ).map((group): PanelAction => ({
                  label: `${COACH_GROUP_LABEL[group]} +1 · ${formatMoney(JUNIOR_TRAINING.COST)}`,
                  name: 'academy-train',
                  fields: { playerId: p.id, group },
                  kind: 'secondary',
                  disabled: club.cashBalance < JUNIOR_TRAINING.COST,
                }))
              : []),
            ...(p.potentialLabel === HIDDEN_CEILING
              ? [
                  {
                    label: `Raport skauta za ${formatMoney(SCOUT_REPORT_FEE)}`,
                    name: 'scout-report' as const,
                    fields: { playerId: p.id },
                    kind: 'secondary' as const,
                    disabled: club.cashBalance < SCOUT_REPORT_FEE,
                  },
                ]
              : []),
            {
              label: 'Przenieś do kadry',
              name: 'academy-promote',
              fields: { playerId: p.id },
              disabled: !academy.canPromote,
              confirm: `Przenieść ${p.name} do pierwszej drużyny?`,
            },
          ],
        })),
      },
    ],
  };
};

const PARTS: readonly (readonly [StadiumPart, string])[] = [
  ['stands', 'Trybuny'],
  ['pitch', 'Murawa'],
  ['training_center', 'Ośrodek treningowy'],
];

export const stadiumPanel: PanelLoader = async ({ club, supabase }) => {
  const { levels, readFailed, ticketPrice, fanMood } = await readClubBuild(supabase, club.id);
  if (readFailed) return { block: 'Nie udało się odczytać stadionu. Spróbuj ponownie.' };
  return {
    title: 'Stadion',
    note: stadiumLook(levels).stands,
    sections: [
      {
        facts: [
          ['Miejsca', stadiumSeatLabel(levels.stands)],
          ['Kasa klubu', formatMoney(club.cashBalance)],
        ],
      },
      {
        title: 'Ceny biletów',
        facts: [['Kibice', `${fanMoodLabel(fanMood)} (${fanMood} ze 100)`]],
        items: TICKET_PRICES.map((price) => ({
          id: price,
          title: TICKET_PRICE_LABEL[price],
          detail: ticketPriceNote(price, fanMood),
          ...(price === ticketPrice ? { badge: 'Wybrane' } : {}),
          actions:
            price === ticketPrice
              ? []
              : [
                  {
                    label: 'Wybierz',
                    name: 'ticket-price' as const,
                    fields: { price },
                    kind: 'secondary' as const,
                  },
                ],
        })),
      },
      {
        title: 'Rozbudowa',
        items: PARTS.map(([part, title]) => {
          const level = part === 'training_center' ? levels.trainingCenter : levels[part];
          const cost = STADIUM_UPGRADE_COST[part][level];
          const open = level < STADIUM_MAX_LEVEL && cost != null;
          return {
            id: part,
            title,
            detail: partDetail(part, level),
            badge: `${level} z ${STADIUM_MAX_LEVEL}`,
            actions: open
              ? [
                  {
                    label: `Rozbuduj za ${formatMoney(cost)}`,
                    name: 'build' as const,
                    fields: { part, level: String(level) },
                    disabled: club.cashBalance < cost,
                    confirm: `Wydać ${formatMoney(cost)} na rozbudowę: ${title}?`,
                  },
                ]
              : [],
          };
        }),
      },
    ],
  };
};

const TONES = [
  ['praise', 'Pochwal drużynę'],
  ['calm', 'Odpowiedz spokojnie'],
  ['criticize', 'Skrytykuj drużynę'],
] as const;

export const staffPanel: PanelLoader = async ({ club, supabase }) => {
  const [build, rows, pressRow, styleRow] = await Promise.all([
    readClubBuild(supabase, club.id),
    listClubPlayers(club.id),
    supabase
      .from('fixtures')
      .select('id, press_tone')
      .eq('club_id', club.id)
      .eq('status', 'played')
      .order('played_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('clubs').select('press_line, press_shape').eq('id', club.id).maybeSingle(),
  ]);
  if (build.readFailed) return { block: 'Nie udało się odczytać sztabu. Spróbuj ponownie.' };
  const staffLevel = parseStaffLevel(build.staffLevel);
  const poor = club.cashBalance < COACH_THIN.HIRE_FEE;
  const fee = formatMoney(COACH_THIN.HIRE_FEE);
  const press = pressRow.data as { id: string; press_tone: string | null } | null;
  const style = styleRow.data as { press_line?: string; press_shape?: string } | null;
  const line = isPressLine(style?.press_line ?? '') ? style!.press_line! : 'mid';
  const shape = isPressShape(style?.press_shape ?? '') ? style!.press_shape! : 'flat';
  const hire = (name: 'coach' | 'assistant', current: CoachGroup | null): PanelAction[] =>
    COACH_GROUPS.filter((group) => group !== current).map((group) => ({
      label: `${COACH_GROUP_LABEL[group]} · ${fee}`,
      name,
      fields: { group },
      kind: 'secondary',
      disabled: poor,
      confirm: `Zatrudnić za ${fee}? Specjalność: ${COACH_GROUP_LABEL[group]}.`,
    }));
  return {
    title: 'Sztab i styl gry',
    sections: [
      { facts: [['Kasa klubu', formatMoney(club.cashBalance)]] },
      {
        title: 'Linia pressingu',
        text: `Teraz: ${pressLineLabel(line)}. Wyższa linia to więcej odbiorów i szybsze zmęczenie.`,
        actions: (['high', 'mid', 'low'] as const)
          .filter((value) => value !== line)
          .map((value) => ({
            label: pressLineLabel(value),
            name: 'press-line' as const,
            fields: { line: value },
            kind: 'secondary' as const,
          })),
      },
      {
        title: 'Kształt pressingu',
        text: `Teraz: ${pressShapeLabel(shape)}.`,
        actions: (['flat', 'left_high', 'right_high', 'split'] as const)
          .filter((value) => value !== shape)
          .map((value) => ({
            label: pressShapeLabel(value),
            name: 'press-shape' as const,
            fields: { shape: value },
            kind: 'secondary' as const,
          })),
      },
      ...(press
        ? [
            {
              title: 'Konferencja po meczu',
              text: press.press_tone
                ? 'Rozmowa po ostatnim meczu już się odbyła.'
                : 'Twoje słowa zmienią morale drużyny.',
              actions: press.press_tone
                ? []
                : TONES.map(([tone, label]) => ({
                    label,
                    name: 'press-tone' as const,
                    fields: { fixtureId: press.id, tone },
                    kind: 'secondary' as const,
                  })),
            },
          ]
        : []),
      {
        title: 'Poziom sztabu',
        text: 'Opłata za zatrudnienie nie wraca. Pensje sztabu schodzą razem z pensjami zawodników.',
        items: STAFF_LEVELS.map((level) => {
          const spec = staffSpec(level);
          const up = level > staffLevel;
          const price = formatMoney(spec.fee);
          return {
            id: String(level),
            title: spec.label,
            detail: `${spec.effect}${spec.pay > 0 ? ` Pensja: ${formatMoney(spec.pay)} za mecz.` : ''}`,
            ...(level === staffLevel ? { badge: 'Teraz' } : {}),
            actions:
              Math.abs(level - staffLevel) === 1
                ? [
                    {
                      label: up ? `Zatrudnij za ${price}` : 'Wróć do tego poziomu',
                      name: 'staff-level' as const,
                      fields: { level: String(level) },
                      kind: 'secondary' as const,
                      disabled: up && club.cashBalance < spec.fee,
                      confirm: up
                        ? `Zatrudnić sztab: ${spec.label}? Koszt ${price} i ${formatMoney(spec.pay)} za każdy mecz.`
                        : `Wrócić do poziomu: ${spec.label}? Opłata za lepszy sztab nie wróci.`,
                    },
                  ]
                : [],
          };
        }),
      },
      {
        title: 'Trener',
        text: build.coachGroup
          ? `Specjalność: ${COACH_GROUP_LABEL[build.coachGroup]}. Trening tej grupy daje więcej.`
          : 'Trening jego grupy daje więcej. Wybierz specjalność.',
        actions: hire('coach', build.coachGroup),
      },
      {
        title: 'Asystent',
        text: build.assistantGroup
          ? `Podnosi grupę: ${COACH_GROUP_LABEL[build.assistantGroup]}, jeśli to nie grupa trenera.`
          : 'Podnosi jedną grupę, inną niż trener.',
        actions: hire('assistant', build.assistantGroup),
      },
      {
        title: 'Fizjoterapeuta',
        text: build.physio
          ? 'Pracuje w klubie. Skraca kontuzję o jeden mecz.'
          : 'Skraca kontuzję o jeden mecz.',
        actions: build.physio
          ? []
          : [
              {
                label: `Zatrudnij za ${fee}`,
                name: 'physio',
                fields: {},
                disabled: poor,
                confirm: `Zatrudnić fizjoterapeutę za ${fee}?`,
              },
            ],
      },
      {
        title: 'Trening indywidualny',
        text: 'Jeden zawodnik dziennie. Kosztuje 8 energii. Wybierz zawodnika, resztę zrobisz na jego karcie.',
        items: filterSeniorPlayers(rows)
          .filter((p) => p.status !== 'INJURED' && p.onLoan !== true)
          .map((p) => ({
            id: p.id,
            title: p.name,
            detail: `${p.pos} · energia ${p.energy ?? 80}`,
            playerId: p.id,
          })),
      },
    ],
  };
};

export const financePanel: PanelLoader = async ({ club, supabase }) => {
  const [movements, players, upkeep, fixtures, build] = await Promise.all([
    listClubFinanceMovements(club.id, SEASON_MOVEMENTS),
    listClubPlayers(club.id),
    loadAcademyUpkeep(supabase, club.id),
    listClubFixtures(club.id),
    readClubBuild(supabase, club.id),
  ]);
  const wages = matchWageDue(filterSeniorPlayers(players)) + staffPay(club.staffLevel);
  const finance = resolveClubFinance(club, movements, wages, upkeep);
  const outlook = seasonOutlookCopy(
    resolveSeasonOutlook({
      cash: club.cashBalance,
      movements,
      fixtures,
      wages,
      upkeep,
      leagueTier: club.leagueTier,
      standsLevel: build.levels.stands,
      pricePercent: ticketPricePercent(build.ticketPrice, build.fanMood),
    }),
  );
  return {
    title: 'Finanse',
    ...(finance.wageNote ? { note: finance.wageNote } : {}),
    sections: [
      {
        facts: [
          ['Kasa klubu', finance.cashLabel],
          ['Budżet na transfery', finance.envelopeLabel],
          ['Pensje za mecz (ze sztabem)', formatMoney(wages)],
          ['Akademia za mecz', formatMoney(upkeep)],
        ],
      },
      ...(outlook.text
        ? [{ title: 'Prognoza do końca sezonu', text: outlook.text, facts: outlook.forecast }]
        : []),
      ...(outlook.season.length ? [{ title: 'Ten sezon', facts: outlook.season }] : []),
      {
        title: 'Ostatnie operacje',
        empty: 'Nie ma jeszcze żadnych operacji.',
        items: finance.recentMovements.map((m) => ({
          id: m.id,
          title: m.label,
          detail: new Date(m.createdAt).toLocaleDateString('pl-PL', { timeZone: 'Europe/Warsaw' }),
          badge: `${m.amount > 0 ? '+' : ''}${formatMoney(m.amount)}`,
        })),
      },
    ],
  };
};

export const sponsorsPanel: PanelLoader = async ({ club }) => {
  const contract = await ensureClubSponsorContract(club.id, club.seasonNumber);
  if (!contract) return { block: 'Nie udało się wczytać umowy ze sponsorem. Spróbuj później.' };
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const table = resolveLeagueTable(club, fixtures);
  const row = table.rows.find((r) => r.isPlayer);
  const sponsors = resolveClubSponsors({
    contract,
    seasonPhase: club.seasonPhase,
    playerPosition: row?.position ?? null,
    tableSize: table.rows.length,
    leaguePlayed: row?.played ?? 0,
  });
  return {
    title: 'Sponsorzy',
    note: `${sponsors.brandName} · ${sponsors.seasonLabel}`,
    sections: [
      {
        facts: [
          ['Wypłata za sezon', sponsors.basePayoutLabel],
          ['Premia za cel', sponsors.bonusLabel],
          ['Cel', sponsors.goal.label],
          ['Postęp', sponsors.goal.progressLabel],
        ],
        actions:
          sponsors.bonusState === 'claimed'
            ? []
            : [
                {
                  label: 'Odbierz premię',
                  name: 'sponsor-bonus',
                  fields: {},
                  disabled: sponsors.bonusState !== 'claimable',
                },
              ],
        ...(sponsors.bonusState === 'claimed' ? { text: 'Premia odebrana.' } : {}),
      },
      ...(sponsors.renewal
        ? [
            {
              title: 'Nowa umowa',
              text: sponsors.renewal.summaryLabel,
              actions: sponsors.renewal.accepted
                ? []
                : [{ label: 'Przedłuż umowę', name: 'sponsor-renewal' as const, fields: {} }],
            },
          ]
        : []),
    ],
  };
};

const TASK_STATE: Readonly<Record<BoardTaskDto['state'], string>> = {
  upcoming: 'Wkrótce',
  active: 'W toku',
  done: 'Wykonane',
  failed: 'Nieudane',
  claimed: 'Odebrane',
};

export const boardPanel: PanelLoader = async ({ club }) => {
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const board = await loadBoardState(club, fixtures);
  if (!board) return { block: 'Nie udało się wczytać zadań zarządu. Spróbuj później.' };
  return {
    title: 'Zarząd',
    note: `Premia u sponsorów za prestiż: ${board.prestige.sponsorLabel}`,
    sections: [
      {
        title: 'Prestiż klubu',
        bars: [{ label: board.prestige.band, value: board.prestige.value }],
        facts: board.prestige.sources.map((s) => [s.label, s.pointsLabel] as const),
      },
      {
        title: 'Zadania na sezon',
        empty: 'Zarząd nie ma teraz zadań.',
        items: board.tasks.map((task) => ({
          id: String(task.block),
          title: task.title,
          detail: `${task.matchdaysLabel} · ${task.progress} z ${task.target} · nagroda ${task.rewardLabel}`,
          badge: TASK_STATE[task.state],
          actions:
            task.state === 'done'
              ? [
                  {
                    label: `Odbierz ${task.rewardLabel}`,
                    name: 'task-reward' as const,
                    fields: { block: String(task.block) },
                  },
                ]
              : [],
        })),
      },
    ],
  };
};
