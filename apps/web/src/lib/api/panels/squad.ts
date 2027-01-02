import { loadSeasonHistory } from '@/lib/board/store';
import { loadStartSections } from '@/lib/api/panels/start';
import type { PanelAction, PanelLoader, PanelSection } from '@/lib/api/panels/types';
import { formatMoney } from '@/lib/finance/format-money';
import {
  countPlayedInList,
  ensureClubFixtures,
  gameDateString,
  hasPlayedUnlock,
  unlockPlayedCount,
} from '@/lib/fixtures';
import { resolveLeagueTable } from '@/lib/league/resolve-league-table';
import { loadRivalReport } from '@/lib/match/load-rival-report';
import { HIDDEN_CLUB, listHiddenClubs } from '@/lib/moderation/hidden-clubs';
import { closeSeasonIfComplete, resolveDeparturePreview, resolveSeasonReport } from '@/lib/season';
import { contractPreview } from '@/lib/season/contract-expiry';
import { ownerPerks } from '@/lib/shop/perks';
import { getSquadPlayerById, resolveClubSquad, SquadUnavailableError } from '@/lib/squad';
import {
  contractTalkOpen,
  demandWage,
  isTalkPersonality,
  renewedContractSeason,
} from '@/lib/squad/contract-talk';
import { TALK_HINT, TALK_LABEL, TALK_TAKEN, TALK_TONES } from '@/lib/squad/player-talk';
import { isPersonality, personalityLabel } from '@/lib/squad/depth';
import { resolveDressingConflict } from '@/lib/squad/dressing-room';
import { emergencyNeed } from '@/lib/squad/emergency-junior';
import { listClubPlayers } from '@/lib/squad/get-players';
import { resolveIntlCallup } from '@/lib/squad/intl-callup';
import { resolveSquadPlan } from '@/lib/squad/squad-plan';
import { captainLabel, TALENTS } from '@/lib/squad/talents';
import { playerStatusLabel } from '@/lib/squad/types';
import { recordRows } from '@/lib/stats/record-rows';
import { resolveClubRecords } from '@/lib/stats/records';
import { resolveTeamReport } from '@/lib/stats/report';
import { resolveLeagueScorers } from '@/lib/stats/scorers';
import {
  loadBestMatch,
  loadClubMatches,
  loadHumanAwards,
  loadPlayerTotals,
  loadStoredLines,
} from '@/lib/stats/store';
import { sumByPlayer } from '@/lib/stats/totals';
import { resolveTrophies } from '@/lib/stats/trophies';
import { COACH_GROUP_LABEL, COACH_GROUPS } from '@/lib/training/coach';
import { TRAINING_THIN } from '@/lib/training/types';

/** Same as on the site: below this a player does not want to talk. */
const TALK_MORALE = 40;

export const playerPanel: PanelLoader = async ({ club, query, supabase }) => {
  const rows = await listClubPlayers(club.id);
  const id = query.get('id') ?? '';
  let player;
  try {
    player = getSquadPlayerById(resolveClubSquad(club, rows), id);
  } catch (error) {
    if (error instanceof SquadUnavailableError) return { block: error.message };
    throw error;
  }
  const row = rows.find((r) => r.id === id);
  if (!player || !row) return { block: 'Tego zawodnika nie ma już w klubie.' };

  const totals = await loadPlayerTotals(club.id, { playerId: player.id });
  const all = totals ? sumByPlayer(totals)[0] : undefined;
  const now = totals
    ? sumByPlayer(totals.filter((t) => t.season === club.seasonNumber))[0]
    : undefined;
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const played = unlockPlayedCount(
    countPlayedInList(fixtures.filter((f) => f.competition === 'league')),
    club.seasonNumber,
  );
  const training = hasPlayedUnlock(played, TRAINING_THIN.UNLOCK_AFTER_PLAYED);
  const fields = { playerId: player.id };
  const keeper = player.position === 'BR';
  const busy = player.onLoan === true || player.loanedIn === true || player.emergency === true;
  const listed = row.transferListedAt != null;
  const morale = player.morale ?? 60;
  const mood = isTalkPersonality(player.personality ?? '') ? player.personality : 'spokojny';
  const demand = demandWage(player.contract.wage, mood as Parameters<typeof demandWage>[1]);
  const until = renewedContractSeason(club.seasonNumber);

  const { data: talk } = await supabase
    .from('clubs')
    .select('last_talk_on')
    .eq('id', club.id)
    .maybeSingle();
  const lastTalk = (talk as { last_talk_on: string | null } | null)?.last_talk_on ?? '';
  const talked = lastTalk >= gameDateString();

  const roles: PanelAction[] = [
    ...(!player.captain && !player.onLoan
      ? [{ label: 'Opaska kapitana', name: 'captain' as const, fields, kind: 'secondary' as const }]
      : []),
    ...(!keeper && !player.setPiece && !player.onLoan
      ? [
          {
            label: 'Stałe fragmenty',
            name: 'set-piece' as const,
            fields,
            kind: 'secondary' as const,
          },
        ]
      : []),
    {
      label: 'Zmień numer',
      name: 'shirt-number',
      fields,
      kind: 'secondary',
      ask: {
        field: 'shirtNumber',
        label: 'Numer od 1 do 99',
        initial: String(player.shirtNumber),
        hint: 'Jeśli numer jest zajęty, zawodnicy się zamienią.',
      },
    },
  ];

  const contract: PanelSection = {
    title: 'Kontrakt',
    facts: [
      ['Pensja za mecz', formatMoney(player.contract.wage)],
      ['Umowa', player.contract.until],
      ...(player.contract.clause > 0
        ? [['Klauzula', formatMoney(player.contract.clause)] as const]
        : []),
    ],
    ...(busy
      ? {}
      : !contractTalkOpen(player.contract.season ?? null, club.seasonNumber)
        ? { text: 'Rozmowa będzie możliwa w dwóch ostatnich sezonach kontraktu.' }
        : morale < TALK_MORALE
          ? { text: 'Nie chce teraz rozmawiać. Najpierw popraw jego morale.' }
          : {
              actions: [
                {
                  label: `Przedłuż do sezonu ${until}`,
                  name: 'contract' as const,
                  fields,
                  ask: {
                    field: 'offer',
                    label: 'Nowa pensja za mecz',
                    initial: String(demand),
                    hint: `Zawodnik chce najmniej ${formatMoney(demand)}.`,
                  },
                },
              ],
            }),
  };

  const moves: PanelAction[] = player.loanedIn
    ? [
        {
          label: 'Odeślij wypożyczenie',
          name: 'return-loan',
          fields,
          kind: 'danger',
          confirm: `Odesłać ${player.name} do jego klubu?`,
        },
      ]
    : player.onLoan
      ? [
          {
            label: 'Ściągnij z wypożyczenia',
            name: 'loan-player',
            fields: { ...fields, intent: 'recall' },
          },
        ]
      : player.emergency
        ? []
        : [
            ...(!keeper && !player.starter
              ? [
                  {
                    label: 'Wypożycz na 120 dni',
                    name: 'loan-player' as const,
                    fields: { ...fields, intent: 'loan' },
                    kind: 'secondary' as const,
                    confirm: `Wypożyczyć ${player.name} na 120 dni? Nie będzie grał u ciebie.`,
                  },
                ]
              : []),
            {
              label: listed ? 'Zdejmij z listy transferowej' : 'Wystaw na listę transferową',
              name: 'list-player',
              fields: { ...fields, intent: listed ? 'unlist' : 'list' },
              kind: 'secondary',
              disabled: !listed && !club.transferWindowOpen,
            },
          ];

  const talents = (player.talents ?? []).map((t) => TALENTS[t]);
  return {
    title: player.name,
    note: [
      player.position,
      `nr ${player.shirtNumber}`,
      `${player.age} lat`,
      player.captain ? 'kapitan' : null,
      player.setPiece ? 'stałe fragmenty' : null,
    ]
      .filter(Boolean)
      .join(' · '),
    sections: [
      {
        facts: [
          ['Umiejętności', String(player.skill)],
          ['Potencjał', player.potentialLabel],
          ['Etap kariery', player.careerPhaseLabel],
          [
            'Stan',
            playerStatusLabel(player.status, player.suspensionMatches, player.injuryMatches),
          ],
        ],
        bars: [
          { label: 'Energia', value: player.energy },
          { label: 'Forma', value: player.form },
          { label: 'Morale', value: morale },
        ],
      },
      { title: 'Atrybuty', bars: player.attributes },
      ...(talents.length
        ? [{ title: 'Talenty', facts: talents.map((t) => [t.label, t.effect] as const) }]
        : []),
      {
        title: 'Charakter i rola',
        facts: [
          [
            'Osobowość',
            personalityLabel(isPersonality(player.personality) ? player.personality : 'spokojny'),
          ],
          ['Jako kapitan', captainLabel(player.leadership ?? 50)],
        ],
        actions: roles,
      },
      ...(player.onLoan
        ? []
        : [
            {
              title: 'Rozmowa',
              text: talked ? TALK_TAKEN : TALK_HINT,
              actions: talked
                ? []
                : TALK_TONES.map((tone) => ({
                    label: TALK_LABEL[tone],
                    name: 'talk' as const,
                    fields: { ...fields, tone },
                    kind: 'secondary' as const,
                  })),
            },
          ]),
      contract,
      ...(moves.length || player.onLoan || player.loanedIn
        ? [
            {
              title: 'Transfer i wypożyczenie',
              ...(player.onLoan ? { text: 'Gra teraz na wypożyczeniu.' } : {}),
              actions: moves,
            },
          ]
        : []),
      ...(busy || player.status === 'INJURED'
        ? []
        : [
            {
              title: 'Trening indywidualny',
              text: training
                ? 'Jeden zawodnik dziennie. Kosztuje 8 energii.'
                : `Odblokuje się po rozegraniu meczów ligowych: ${played} z ${TRAINING_THIN.UNLOCK_AFTER_PLAYED}.`,
              actions: (training ? COACH_GROUPS : [])
                .filter((g) => (g === 'goalkeeping') === keeper || g === 'physical')
                .map((group) => ({
                  label: COACH_GROUP_LABEL[group],
                  name: 'individual' as const,
                  fields: { ...fields, group },
                  kind: 'secondary' as const,
                  disabled: player.energy < 8,
                })),
            },
          ]),
      {
        title: 'Statystyki',
        facts: [
          ['Mecze w sezonie', String(now?.matches ?? 0)],
          ['Gole w sezonie', String(now?.goals ?? 0)],
          ['Asysty w sezonie', String(now?.assists ?? 0)],
          ['Gole w klubie', String(all?.goals ?? 0)],
        ],
        ...(player.history.length
          ? { items: player.history.map((line, i) => ({ id: String(i), title: line })) }
          : {}),
      },
    ],
  };
};

/** The end of a season, and everything in the team that waits for a decision. */
export const seasonPanel: PanelLoader = async ({ club: first, supabase, hidden }) => {
  let club = first;
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  if (club.seasonPhase === 'in_season' && (await closeSeasonIfComplete(club.id, fixtures))) {
    club = { ...club, seasonPhase: 'offseason' };
  }
  const players = await listClubPlayers(club.id);
  const today = gameDateString();
  const sections: PanelSection[] = [];

  if (club.seasonPhase === 'offseason') {
    const report = resolveSeasonReport(
      resolveLeagueTable(club, fixtures),
      club.seasonNumber,
      club.leagueTier,
    );
    const leaving = resolveDeparturePreview(
      players.map((p) => ({
        id: p.id,
        name: p.name,
        age: p.age,
        skill: p.skill,
        academyTrack: Boolean(p.academyTrack),
        departed: p.departedAt != null || p.status === 'DEPARTED',
        goalkeeper: p.pos === 'BR',
      })),
    );
    const contracts = contractPreview(
      players.filter((p) => p.id !== leaving.retire?.id),
      club.seasonNumber,
    );
    sections.push(
      {
        title: `${report?.seasonLabel ?? 'Sezon'} zakończony`,
        ...(report ? { text: `${report.zoneLabel}. ${report.promotionLabel}` } : {}),
        facts: !report
          ? []
          : [
              ['Liga', report.leagueLabel],
              ['Miejsce', `${report.position} z ${report.tableSize}`],
              ['Punkty', String(report.points)],
              ['Bilans', `${report.won}-${report.drawn}-${report.lost}`],
              ['Bramki', `${report.goalsFor}:${report.goalsAgainst}`],
            ],
      },
      {
        title: 'Przed nowym sezonem',
        text: [leaving.summary, contracts].filter(Boolean).join(' '),
        actions: [
          {
            label: 'Zacznij nowy sezon',
            name: 'next-season',
            fields: {},
            confirm: 'Zacząć nowy sezon? Do starego już nie wrócisz.',
          },
        ],
      },
    );
  }

  const conflict = resolveDressingConflict(
    players.map((p) => ({
      id: p.id,
      name: p.name,
      starter: p.starter,
      morale: typeof p.morale === 'number' ? p.morale : 60,
      personality: isPersonality(p.personality) ? p.personality : 'spokojny',
    })),
  );
  if (conflict) {
    sections.push({
      title: 'Kłótnia w szatni',
      text: conflict.subject,
      actions: [
        { label: 'Pogódź ich', name: 'dressing-room', fields: { intent: 'mediate' } },
        {
          label: 'Nie mieszaj się',
          name: 'dressing-room',
          fields: { intent: 'ignore' },
          kind: 'secondary',
        },
      ],
    });
  }
  const callup = resolveIntlCallup({
    clubId: club.id,
    today,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      skill: p.skill,
      nationality: p.nationality,
      starter: p.starter,
      onLoan: p.onLoan === true,
      loanedIn: p.loanedIn === true,
      intlAbsentUntil: p.intlAbsentUntil ?? null,
    })),
    alreadyAbsentIds: players
      .filter((p) => p.intlAbsentUntil && p.intlAbsentUntil >= today)
      .map((p) => p.id),
  });
  if (callup) {
    sections.push({
      title: 'Powołanie do kadry',
      text: `${callup.subject}. Nie zagra do ${callup.until}.`,
      actions: [
        {
          label: `Puść: ${callup.playerName}`,
          name: 'callup',
          fields: { playerId: callup.playerId },
        },
      ],
    });
  }
  let squad;
  try {
    squad = resolveClubSquad(club, players).players;
  } catch (error) {
    if (!(error instanceof SquadUnavailableError)) throw error;
  }
  const need = squad ? emergencyNeed(squad, today) : null;
  if (need) {
    sections.push({
      title: 'Brakuje ludzi do gry',
      text:
        need === 'recall'
          ? 'Ściągnij zawodnika z wypożyczenia. Zrobisz to na jego karcie.'
          : 'Nie masz jedenastu zdrowych zawodników. Możesz wziąć juniora na najbliższe mecze.',
      actions:
        need === 'recall' ? [] : [{ label: 'Weź juniora', name: 'emergency-junior', fields: {} }],
    });
  }
  if (!sections.length) {
    sections.push({ text: 'Nic teraz nie czeka na twoją decyzję.' });
  }
  // The versions already on the phones open this page from the first screen.
  sections.push(...(await loadStartSections({ club, fixtures, supabase, hidden })));
  return { title: 'Decyzje', sections };
};

export const reportPanel: PanelLoader = async ({ club, supabase }) => {
  const fixtures = await ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase });
  const league = fixtures.filter((f) => f.competition === 'league' && f.status === 'played');
  const [allTotals, stored, perks, matches, history, human, bestMatch, rows] = await Promise.all([
    loadPlayerTotals(club.id),
    loadStoredLines(
      club.id,
      league.map((f) => f.id),
    ),
    ownerPerks(club.ownerId),
    loadClubMatches(club.id),
    loadSeasonHistory(supabase, club.id),
    loadHumanAwards(club.id),
    loadBestMatch(club.id),
    listClubPlayers(club.id),
  ]);
  const plan = resolveSquadPlan(rows, club.seasonNumber);
  const squad = sumByPlayer((allTotals ?? []).filter((t) => t.season === club.seasonNumber));
  const hidden = (await listHiddenClubs(club.ownerId).catch(() => null)) ?? [];
  const mask = (text: string) =>
    hidden.reduce((out, h) => (h.name ? out.replaceAll(h.name, HIDDEN_CLUB.name) : out), text);
  const records = recordRows({
    records: matches ? resolveClubRecords(matches) : null,
    players: allTotals ? sumByPlayer(allTotals) : null,
    bestMatch,
  });
  const next = fixtures
    .filter(
      (f) => f.status === 'upcoming' && (f.competition === 'league' || f.competition === 'cup'),
    )
    .sort((a, b) => Number(b.competition === 'cup') - Number(a.competition === 'cup'))[0];
  const rival = next ? await loadRivalReport(club, next, fixtures).catch(() => null) : null;
  const sections: PanelSection[] = [
    ...(rival
      ? [
          {
            title: `Najbliższy rywal: ${rival.name}`,
            facts: [
              ['Ustawienie', rival.formation],
              ...(rival.table ? [['W tabeli', rival.table] as const] : []),
              ...(rival.form ? [['Forma, od najstarszego', rival.form] as const] : []),
              ...rival.lines.map((l) => [l.line, `my ${l.ours}, oni ${l.theirs}`] as const),
              ['Najlepszy zawodnik', rival.star],
              ['Najsłabsza linia', rival.weakest],
            ] as const,
          },
        ]
      : []),
    {
      title: 'Plan kadry',
      text: plan.advice,
      facts: [
        ...plan.lines.map(
          (l) =>
            [
              l.line,
              `${l.count} zaw. · średnia ${l.skill} · wiek ${l.age} · najlepszy ${l.best}`,
            ] as const,
        ),
        ['Umowa do końca sezonu', plan.ending],
        ['Po sezonie osłabną z wiekiem', plan.fading],
      ],
    },
    {
      title: 'Twoi zawodnicy',
      empty: 'Gole i asysty pojawią się po najbliższym meczu.',
      items: squad.map((p) => ({
        id: p.playerId,
        title: p.name,
        detail: `mecze ${p.matches} · gole ${p.goals} · asysty ${p.assists}`,
      })),
    },
    {
      title: 'Król strzelców ligi',
      empty: 'Nikt jeszcze nie strzelił gola.',
      items: (stored ? resolveLeagueScorers(club, fixtures, stored) : []).map((s, i) => ({
        id: String(i),
        title: s.name,
        detail: s.teamName,
        badge: String(s.goals),
      })),
    },
    {
      title: 'Gablota',
      empty: history
        ? 'Gablota jest pusta. Trafią tu mistrzostwa, awanse, puchary i podium Ligi ludzi.'
        : 'Nie udało się wczytać trofeów.',
      items: (history ? resolveTrophies({ history, human }) : []).map((t) => ({
        id: t.id,
        title: t.title,
        detail: t.detail,
      })),
    },
    {
      title: 'Rekordy klubu',
      ...(records.length
        ? { facts: records.map(([label, value]) => [label, mask(value)] as const) }
        : {
            text:
              matches && allTotals
                ? 'Rekordy pojawią się po pierwszym meczu ligowym.'
                : 'Nie udało się wczytać rekordów.',
          }),
    },
  ];
  if (!perks.managerPlus) {
    sections.push({
      title: 'Raport drużyny',
      text: 'Bilans u siebie i na wyjeździe, forma i udział zawodników w golach. To część pakietu Menedżer Plus ze sklepu.',
    });
    return { title: 'Statystyki', sections };
  }
  if (!matches) {
    sections.push({ title: 'Raport drużyny', text: 'Nie udało się wczytać raportu.' });
    return { title: 'Statystyki', sections };
  }
  const report = resolveTeamReport(matches, club.seasonNumber, squad);
  sections.push(
    {
      title: 'Raport drużyny',
      facts: [
        ['Forma, od najstarszego', report.form || 'Brak meczów'],
        ...(report.bestWin ? [['Najwyższa wygrana', mask(report.bestWin)] as const] : []),
        ...(report.worstLoss ? [['Najwyższa porażka', mask(report.worstLoss)] as const] : []),
      ],
      items: report.lines.map((l) => ({
        id: l.label,
        title: l.label,
        detail: `mecze ${l.played} · bilans ${l.won}-${l.drawn}-${l.lost} · bramki ${l.scored}:${l.conceded} · czyste konta ${l.cleanSheets} · bez gola ${l.blanks}`,
        badge: `${l.perMatch} pkt`,
      })),
    },
    {
      title: 'Udział w golach',
      // The phone shows "empty" whenever there are no items, also under bars.
      ...(report.shares.length
        ? { bars: report.shares.map((s) => ({ label: s.name, value: s.percent })) }
        : { empty: 'Drużyna nie strzeliła jeszcze gola.' }),
    },
  );
  return { title: 'Statystyki', sections };
};
