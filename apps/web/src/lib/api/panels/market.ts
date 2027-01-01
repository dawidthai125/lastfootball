import type { PanelAction, PanelItem, PanelLoader, PanelSection } from '@/lib/api/panels/types';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { resolveTransfersClosedSoftLock } from '@/lib/finance/transfer-entry';
import {
  countPlayedInList,
  ensureClubFixtures,
  listClubFixtures,
  unlockPlayedCount,
} from '@/lib/fixtures';
import { gameDateString } from '@/lib/fixtures/played-unlock';
import { formatMoney } from '@/lib/finance/format-money';
import { resolveHubPhase } from '@/lib/hub';
import { HIDDEN_CLUB } from '@/lib/moderation/hidden-clubs';
import { resolveClubScouting } from '@/lib/scouting';
import { listScoutShortlistIds } from '@/lib/scouting/get-shortlist';
import { loadScoutReports } from '@/lib/scouting/load-reports';
import { SCOUT_REPORT_FEE } from '@/lib/scouting/reveal';
import { listClubPlayers } from '@/lib/squad/get-players';
import { resolveIncomingLoanOffers } from '@/lib/squad/incoming-loan';
import { filterSeniorPlayers } from '@/lib/squad/types';
import { deriveTransferFee, resolveTransferMarket } from '@/lib/transfers';
import { AUCTION_THIN } from '@/lib/transfers/auction';
import { fetchLiveH2hOffers } from '@/lib/transfers/fetch-live-h2h-offers';
import { fetchLiveListings } from '@/lib/transfers/fetch-live-listings';
import { loadOpenAuctions, settleDueAuctions } from '@/lib/transfers/load-auctions';
import { resolveCounterAmount, resolveOfferAmount } from '@/lib/transfers/resolve-negotiation';
import { windowClosesSentence } from '@/lib/transfers/window';

const PRESETS = [
  ['low', 'Niska oferta'],
  ['normal', 'Pełna cena'],
  ['high', 'Wysoka oferta'],
] as const;
/** The label of a player whose ceiling the scout has not seen yet. */
export const HIDDEN_CEILING = 'Sufit ukryty';

const about = (p: {
  pos: string;
  age: number;
  skill: number;
  talents?: readonly string[];
}): string => [p.pos, `${p.age} lat`, `umiejętności ${p.skill}`, ...(p.talents ?? [])].join(' · ');

const timeLeft = (endsAt: string): string => {
  const minutes = Math.max(0, Math.round((new Date(endsAt).getTime() - Date.now()) / 60_000));
  if (minutes < 60) return `koniec za ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `koniec za ${hours} godz.` : `koniec za ${Math.round(hours / 24)} dni`;
};

export const transfersPanel: PanelLoader = async ({ club: first, supabase, hidden }) => {
  // A settled auction changes the cash of the club.
  const club =
    (await settleDueAuctions()) > 0 ? ((await getManagerClub().catch(() => null)) ?? first) : first;
  const [players, liveListings, h2h, auctions, fixtures, bought] = await Promise.all([
    listClubPlayers(club.id),
    fetchLiveListings(supabase, club.id),
    fetchLiveH2hOffers(supabase, club.id),
    loadOpenAuctions(),
    ensureClubFixtures(club.id, { seasonPhase: club.seasonPhase }),
    supabase
      .from('transfer_deals')
      .select('market_id')
      .eq('club_id', club.id)
      .eq('kind', 'buy')
      .not('market_id', 'is', null),
  ]);
  const played = unlockPlayedCount(
    countPlayedInList(fixtures.filter((f) => f.competition === 'league')),
    club.seasonNumber,
  );
  const market = resolveTransferMarket({
    clubId: club.id,
    cashBalance: club.cashBalance,
    transferWindowOpen: club.transferWindowOpen,
    activePlayers: players,
    liveListings,
    incomingLiveOffers: h2h.incoming,
    outgoingLiveOffers: h2h.outgoing,
    boughtMarketIds: new Set(
      ((bought.data ?? []) as { market_id: string }[]).map((row) => row.market_id),
    ),
  });
  const auctionOf = new Map(auctions.map((a) => [a.playerId, a]));
  const clubName = (id: string, label: string) => (hidden.has(id) ? HIDDEN_CLUB.name : label);
  const budget = market.envelopeBalance;

  const money: PanelSection = {
    facts: [
      ['Kasa klubu', market.cashLabel],
      ['Budżet na transfery', market.envelopeLabel],
    ],
  };
  if (!market.windowOpen) {
    const closed = resolveTransfersClosedSoftLock(played);
    return {
      title: 'Transfery',
      note: 'Okno zamknięte',
      sections: [money, { title: closed.title, text: closed.reason }],
    };
  }

  const loans = resolveIncomingLoanOffers({
    clubId: club.id,
    transferWindowOpen: club.transferWindowOpen,
    roster: filterSeniorPlayers(players),
    today: gameDateString(),
  });

  const incoming: PanelItem[] = [
    ...market.incomingLiveOffers.map((offer): PanelItem => {
      const own = market.listedPlayers.find((p) => p.playerId === offer.playerId);
      const fair = own ? deriveTransferFee(own.skill, own.age) : offer.askAtCreate;
      const waiting = offer.phase === 'countered';
      return {
        id: offer.offerId,
        title: offer.playerName,
        detail: `${clubName(offer.buyerClubId, offer.counterpartLabel)} daje ${offer.amountLabel}${waiting ? '. Czekasz na odpowiedź.' : ''}`,
        playerId: offer.playerId,
        actions: waiting
          ? []
          : [
              {
                label: `Przyjmij ${offer.amountLabel}`,
                name: 'accept-live',
                fields: { offerId: offer.offerId },
                confirm: `Sprzedać ${offer.playerName} za ${offer.amountLabel}?`,
              },
              ...(['normal', 'high'] as const).map((preset) => ({
                label: `Zażądaj ${formatMoney(resolveOfferAmount(fair, preset))}`,
                name: 'counter-live' as const,
                fields: { offerId: offer.offerId, preset },
                kind: 'secondary' as const,
              })),
              {
                label: 'Odrzuć',
                name: 'reject-live',
                fields: { offerId: offer.offerId },
                kind: 'danger',
              },
            ],
      };
    }),
    ...market.incomingOffers.map((offer): PanelItem => {
      const base = {
        offerId: offer.offerId,
        ask: String(offer.ask),
        playerId: offer.playerId,
        phase: 'opening',
      };
      return {
        id: offer.offerId,
        title: offer.playerName,
        detail: `${offer.buyerLabel} daje ${offer.amountLabel}`,
        playerId: offer.playerId,
        actions: [
          {
            label: `Przyjmij ${offer.amountLabel}`,
            name: 'answer-offer',
            fields: { ...base, decision: 'accept' },
            confirm: `Sprzedać ${offer.playerName} za ${offer.amountLabel}?`,
          },
          ...(offer.canCounter
            ? [
                {
                  label: 'Zażądaj więcej',
                  name: 'answer-offer' as const,
                  fields: { ...base, decision: 'counter' },
                  kind: 'secondary' as const,
                },
              ]
            : []),
          {
            label: 'Odrzuć',
            name: 'answer-offer',
            fields: { ...base, decision: 'reject' },
            kind: 'danger',
          },
        ],
      };
    }),
  ];

  const outgoing = market.outgoingLiveOffers.map((offer): PanelItem => {
    const countered = offer.phase === 'countered';
    return {
      id: offer.offerId,
      title: offer.playerName,
      detail: countered
        ? `${clubName(offer.sellerClubId, offer.counterpartLabel)} chce ${offer.amountLabel}`
        : `Twoja oferta ${offer.amountLabel}. ${clubName(offer.sellerClubId, offer.counterpartLabel)} jeszcze nie odpowiedział.`,
      actions: [
        ...(countered
          ? [
              {
                label: `Zapłać ${offer.amountLabel}`,
                name: 'accept-live' as const,
                fields: { offerId: offer.offerId },
                confirm: `Kupić ${offer.playerName} za ${offer.amountLabel}?`,
              },
              {
                label: 'Odrzuć',
                name: 'reject-live' as const,
                fields: { offerId: offer.offerId },
                kind: 'danger' as const,
              },
            ]
          : []),
        {
          label: 'Wycofaj ofertę',
          name: 'withdraw-live',
          fields: { offerId: offer.offerId },
          kind: 'secondary',
        },
      ],
    };
  });

  const live = market.liveListings.map((p): PanelItem => {
    const auction = auctionOf.get(p.playerId);
    const can = market.canBuy && p.sellerWindowOpen;
    const floor = auction?.ask ?? p.ask;
    const least =
      auction?.highAmount == null ? floor : Math.max(floor, auction.highAmount + AUCTION_THIN.STEP);
    const leading = auction?.highClubId === club.id;
    const fields = { playerId: p.playerId, sellerClubId: p.sellerClubId };
    return {
      id: p.playerId,
      title: p.playerName,
      detail: [
        about(p),
        clubName(p.sellerClubId, p.sellerClubLabel),
        auction?.highAmount != null
          ? `licytacja: ${formatMoney(auction.highAmount)}, ${timeLeft(auction.endsAt)}`
          : null,
        leading ? 'prowadzisz' : null,
        p.fit,
      ]
        .filter(Boolean)
        .join(' · '),
      badge: p.askLabel,
      actions: [
        ...(auction
          ? []
          : [
              {
                label: `Kup za ${p.askLabel}`,
                name: 'buy-live' as const,
                fields,
                disabled: !can || budget < p.ask,
                confirm: `Kupić ${p.playerName} za ${p.askLabel}?`,
              },
              {
                label: `Zaproponuj ${formatMoney(resolveOfferAmount(p.ask, 'low'))}`,
                name: 'offer-live' as const,
                fields: { ...fields, preset: 'low' },
                kind: 'secondary' as const,
                disabled: !can || budget < resolveOfferAmount(p.ask, 'low'),
              },
            ]),
        {
          label: leading ? 'Prowadzisz licytację' : 'Licytuj',
          name: 'bid',
          fields: { playerId: p.playerId },
          kind: 'secondary',
          disabled: !can || leading || budget < least || auction?.bidsUnknown === true,
          ask: {
            field: 'amount',
            label: 'Twoja kwota',
            initial: String(least),
            hint: `Najmniej ${formatMoney(least)}. Licytacji nie można wycofać.`,
          },
        },
      ],
    };
  });

  const offers = market.listings.map((p): PanelItem => {
    const fields = { marketId: p.marketId, phase: 'opening' };
    const actions: PanelAction[] =
      p.fee === 0
        ? [
            {
              label: 'Podpisz za darmo',
              name: 'buy-player',
              fields: { ...fields, preset: 'normal' },
              disabled: !market.canBuy,
            },
          ]
        : PRESETS.map(([preset, label]) => {
            const price = resolveOfferAmount(p.fee, preset);
            return {
              label: `${label}: ${formatMoney(price)}`,
              name: 'buy-player',
              fields: { ...fields, preset },
              kind: preset === 'normal' ? 'primary' : 'secondary',
              disabled:
                !market.canBuy || budget < (preset === 'low' ? resolveCounterAmount(p.fee) : price),
              ...(preset === 'low' ? {} : { confirm: `Kupić ${p.name} za ${formatMoney(price)}?` }),
            };
          });
    return {
      id: p.marketId,
      title: p.name,
      detail: `${about(p)} · ${p.clubLabel} · ${p.fit}`,
      badge: p.feeLabel,
      actions,
    };
  });

  const sale = [...market.listedPlayers, ...market.sellCandidates.filter((p) => !p.listed)];
  return {
    title: 'Transfery',
    note: ['Okno otwarte.', windowClosesSentence(played, club.seasonPhase === 'offseason')]
      .filter(Boolean)
      .join(' '),
    sections: [
      money,
      ...(incoming.length ? [{ title: 'Oferty za twoich zawodników', items: incoming }] : []),
      ...(outgoing.length ? [{ title: 'Twoje oferty', items: outgoing }] : []),
      ...(loans.length
        ? [
            {
              title: 'Wypożyczenia do klubu',
              items: loans.map((offer) => ({
                id: offer.offerId,
                title: offer.name,
                detail: `${offer.pos} · umiejętności ${offer.skill} · ${offer.partnerLabel} · pensja ${formatMoney(offer.wage)} · do ${offer.until}`,
                actions: [
                  {
                    label: 'Wypożycz',
                    name: 'take-loan' as const,
                    fields: { offerId: offer.offerId },
                  },
                ],
              })),
            },
          ]
        : []),
      {
        title: 'Zawodnicy innych graczy',
        items: live,
        empty: 'Teraz nikt nie wystawił zawodnika.',
      },
      { title: 'Rynek', items: offers, empty: 'Dziś nie ma już ofert.' },
      {
        title: 'Sprzedaż',
        text: 'Wystawionego zawodnika mogą kupić inni gracze.',
        items: sale.map((p): PanelItem => ({
          id: p.playerId,
          title: p.name,
          detail: `${p.pos} · ${p.age} lat · umiejętności ${p.skill}${p.starter ? ' · gra w jedenastce' : ''}`,
          badge: p.feeLabel,
          playerId: p.playerId,
          actions: p.listed
            ? [
                {
                  label: 'Zdejmij z listy',
                  name: 'list-player' as const,
                  fields: { playerId: p.playerId, intent: 'unlist' },
                  kind: 'secondary' as const,
                },
              ]
            : [
                {
                  label: 'Wystaw na listę',
                  name: 'list-player' as const,
                  fields: { playerId: p.playerId, intent: 'list' },
                  disabled: !market.canSell,
                },
                {
                  label: `Sprzedaj za ${p.feeLabel}`,
                  name: 'sell-player' as const,
                  fields: { playerId: p.playerId, ask: String(p.fee) },
                  kind: 'secondary' as const,
                  disabled: !market.canSell,
                  confirm: `Sprzedać ${p.name} za ${p.feeLabel}? Nie da się tego cofnąć.`,
                },
              ],
        })),
        empty: 'Nikogo nie możesz teraz sprzedać.',
      },
    ],
  };
};

export const scoutingPanel: PanelLoader = async ({ club, supabase }) => {
  const [fixtures, players, liveListings, shortlist, revealed] = await Promise.all([
    listClubFixtures(club.id),
    listClubPlayers(club.id),
    fetchLiveListings(supabase, club.id),
    listScoutShortlistIds(club.id),
    loadScoutReports(club.id),
  ]);
  const market = resolveTransferMarket({
    clubId: club.id,
    cashBalance: club.cashBalance,
    transferWindowOpen: club.transferWindowOpen,
    activePlayers: players,
    liveListings,
  });
  const scouting = resolveClubScouting(
    club,
    players,
    market,
    shortlist,
    resolveHubPhase(club, { hasFixtures: fixtures.length > 0 }),
    revealed,
  );
  if (!scouting.unlocked) return { block: 'Skauting otworzy się po pierwszym meczu.' };
  const item = (p: (typeof scouting.candidates)[number]): PanelItem => ({
    id: p.playerId,
    title: p.name,
    detail: `${p.pos} · ${p.age} lat · ${p.potentialLabel}${p.listed ? ' · na sprzedaż' : ''}`,
    ...(p.source === 'own_senior' ? { playerId: p.playerId } : {}),
    actions: [
      ...(p.source === 'market_listed' && p.potentialLabel === HIDDEN_CEILING
        ? [
            {
              label: `Zamów raport za ${formatMoney(SCOUT_REPORT_FEE)}`,
              name: 'scout-report' as const,
              fields: { playerId: p.playerId },
              disabled: club.cashBalance < SCOUT_REPORT_FEE,
            },
          ]
        : []),
      p.onShortlist
        ? {
            label: 'Usuń z obserwowanych',
            name: 'scout-remove',
            fields: { playerId: p.playerId },
            kind: 'secondary',
          }
        : {
            label: 'Obserwuj',
            name: 'scout-add',
            fields: { playerId: p.playerId },
            kind: 'secondary',
            disabled: scouting.shortlistCount >= scouting.maxShortlist,
          },
    ],
  });
  return {
    title: 'Skauting',
    note: `Obserwujesz ${scouting.shortlistCount} z ${scouting.maxShortlist} zawodników.`,
    sections: [
      {
        title: 'Obserwowani',
        items: scouting.shortlist.map(item),
        empty: 'Nikogo jeszcze nie obserwujesz.',
      },
      {
        title: 'Do sprawdzenia',
        items: scouting.candidates.filter((p) => !p.onShortlist).map(item),
        empty: 'Skaut nie ma teraz nowych nazwisk.',
      },
    ],
  };
};
