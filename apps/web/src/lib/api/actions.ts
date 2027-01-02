import { z } from 'zod';

import type { ActionName } from '@/lib/api/action-names';
import type { PanelAction } from '@/lib/api/panels/types';
import {
  declineAcademyIntake,
  intakeAcademyProspect,
  promoteAcademyProspect,
  takeAcademyCandidate,
  trainAcademyJunior,
  upgradeAcademy,
} from '@/lib/academy/actions';
import { collectTaskReward } from '@/lib/board/actions';
import { saveClubLook } from '@/lib/club/actions-look';
import { formatMoney } from '@/lib/finance/format-money';
import { setReminders } from '@/lib/notifications/actions-reminders';
import { addScoutShortlist, removeScoutShortlist } from '@/lib/scouting/actions';
import { buyScoutReport } from '@/lib/scouting/actions-report';
import { createRivalChallenge } from '@/lib/rivals/actions';
import { confirmStartNextSeason } from '@/lib/season/confirm-start-next-season';
import { acceptSponsorRenewal, claimSponsorBonus } from '@/lib/sponsors/actions';
import { claimStarterReward } from '@/lib/starter/actions';
import { autoLineup } from '@/lib/squad/actions-auto-lineup';
import { setClubCaptain } from '@/lib/squad/actions-captain';
import { saveContractTalk } from '@/lib/squad/actions-contract';
import { settleDressingConflict } from '@/lib/squad/actions-dressing-room';
import { callEmergencyJunior } from '@/lib/squad/actions-emergency';
import { acceptIntlCallup } from '@/lib/squad/actions-intl-callup';
import { savePlayerLoan } from '@/lib/squad/actions-loan';
import { acceptIncomingLoan, returnIncomingLoan } from '@/lib/squad/actions-loan-incoming';
import { setClubSetPiece } from '@/lib/squad/actions-set-piece';
import { assignShirtNumber } from '@/lib/squad/actions-shirt';
import { talkWithPlayer } from '@/lib/squad/actions-talk';
import { TALK_TONES } from '@/lib/squad/player-talk';
import { raiseGroundPart } from '@/lib/stadium/actions-build';
import { saveTicketPrice } from '@/lib/stadium/actions-tickets';
import { TICKET_PRICES } from '@/lib/stadium/ticket-price';
import { saveTactic } from '@/lib/tactics/actions';
import { changeStaffLevel } from '@/lib/training/actions-staff';
import { hireClubCoach } from '@/lib/training/actions-coach';
import {
  hireClubAssistant,
  hireClubPhysio,
  runIndividualSession,
  savePressTone,
} from '@/lib/training/actions-depth';
import { savePressLine } from '@/lib/training/actions-press-line';
import { savePressShape } from '@/lib/training/actions-press-shape';
import {
  acceptLiveTransferOffer,
  buyLiveTransferPlayer,
  buyTransferPlayer,
  counterLiveTransferOffer,
  createLiveTransferOffer,
  rejectLiveTransferOffer,
  respondIncomingOffer,
  sellTransferPlayer,
  setTransferListing,
  withdrawLiveTransferOffer,
} from '@/lib/transfers/actions';
import type { TransferActionState } from '@/lib/transfers/action-types';
import { placeAuctionBid } from '@/lib/transfers/actions-auction';

/**
 * Actions of the site that the phone may call. Each one checks the club, the money and the rules
 * by itself; here are only the names, the fields and the sentence after a success.
 */
type Result = { readonly error?: string | null; readonly message?: string } & Record<
  string,
  unknown
>;
export type ActionNext = { readonly text: string; readonly actions: readonly PanelAction[] };
export type ApiAction = {
  readonly fields: z.ZodType<Record<string, string>>;
  readonly run: (form: FormData) => Promise<Result>;
  readonly done: string | ((result: Result) => string);
  /** The other side answered and waits for the next move. */
  readonly next?: (result: Result) => ActionNext | null;
};

const id = z.string().min(1).max(120);
const money = z.string().regex(/^\d{1,10}$/);
const level = z.string().regex(/^\d$/);
const group = z.enum(['attack', 'passing', 'defense', 'physical', 'goalkeeping']);
const preset = z.enum(['low', 'normal', 'high']);
const fields = (shape: z.ZodRawShape) =>
  z.strictObject(shape) as unknown as z.ZodType<Record<string, string>>;
const none = fields({});
const player = fields({ playerId: id });
const offer = fields({ offerId: id });

/** All the shared actions look the same: the last state and a form. */
const act =
  (action: (prev: never, form: FormData) => Promise<unknown>) =>
  async (form: FormData): Promise<Result> =>
    ((await action({} as never, form)) ?? {}) as Result;

function buyNext(result: Result): ActionNext | null {
  const talk = (result as TransferActionState).negotiation;
  if (!talk) return null;
  const base = { marketId: talk.marketId };
  const amount = formatMoney(
    (talk.step === 'final' ? talk.finalAmount : talk.counterAmount) ?? talk.ask,
  );
  const phase = talk.step;
  return {
    text:
      phase === 'final'
        ? `To ostatnie słowo klubu: ${amount}.`
        : `Klub odrzucił ofertę i chce ${amount}.`,
    actions: [
      {
        label: `Zapłać ${amount}`,
        name: 'buy-player',
        fields: { ...base, phase, playerAction: 'accept' },
      },
      ...(phase === 'counter'
        ? [
            {
              label: 'Złóż ostatnią ofertę',
              name: 'buy-player' as const,
              fields: { ...base, phase, playerAction: 'final' },
              kind: 'secondary' as const,
            },
          ]
        : []),
      {
        label: 'Zrezygnuj',
        name: 'buy-player',
        fields: { ...base, phase, playerAction: 'reject' },
        kind: 'danger',
      },
    ],
  };
}

function sellNext(result: Result): ActionNext | null {
  const talk = (result as TransferActionState).sellerNegotiation;
  if (!talk) return null;
  const base = {
    offerId: talk.offerId,
    ask: String(talk.ask),
    playerId: talk.playerId,
    phase: 'counter',
  };
  const amount = formatMoney(talk.counterAmount);
  return {
    text: `Kupujący podnosi ofertę do ${amount}.`,
    actions: [
      {
        label: `Przyjmij ${amount}`,
        name: 'answer-offer',
        fields: { ...base, decision: 'accept' },
      },
      {
        label: 'Odrzuć',
        name: 'answer-offer',
        fields: { ...base, decision: 'reject' },
        kind: 'danger',
      },
    ],
  };
}

export const ACTIONS: Readonly<Record<ActionName, ApiAction>> = {
  'buy-player': {
    fields: z.union([
      fields({ marketId: id, phase: z.literal('opening'), preset }),
      fields({
        marketId: id,
        phase: z.literal('counter'),
        playerAction: z.enum(['accept', 'reject', 'final']),
      }),
      fields({
        marketId: id,
        phase: z.literal('final'),
        playerAction: z.enum(['accept', 'reject']),
      }),
    ]),
    run: act(buyTransferPlayer),
    done: 'Gotowe.',
    next: buyNext,
  },
  'sell-player': {
    fields: fields({ playerId: id, ask: money }),
    run: act(sellTransferPlayer),
    done: 'Zawodnik sprzedany.',
  },
  'answer-offer': {
    fields: fields({
      offerId: id,
      ask: money,
      playerId: id,
      phase: z.enum(['opening', 'counter']),
      decision: z.enum(['accept', 'reject', 'counter']),
    }),
    run: act(respondIncomingOffer),
    done: 'Odpowiedź wysłana.',
    next: sellNext,
  },
  'list-player': {
    fields: fields({ playerId: id, intent: z.enum(['list', 'unlist']) }),
    run: act(setTransferListing),
    done: 'Lista transferowa zmieniona.',
  },
  'buy-live': {
    fields: fields({ playerId: id, sellerClubId: id }),
    run: act(buyLiveTransferPlayer),
    done: 'Zawodnik jest w twoim klubie.',
  },
  'offer-live': {
    fields: fields({ playerId: id, sellerClubId: id, preset }),
    run: act(createLiveTransferOffer),
    done: 'Oferta wysłana.',
  },
  'accept-live': { fields: offer, run: act(acceptLiveTransferOffer), done: 'Transfer zawarty.' },
  'reject-live': { fields: offer, run: act(rejectLiveTransferOffer), done: 'Oferta odrzucona.' },
  'withdraw-live': {
    fields: offer,
    run: act(withdrawLiveTransferOffer),
    done: 'Oferta wycofana.',
  },
  'counter-live': {
    fields: fields({ offerId: id, preset }),
    run: act(counterLiveTransferOffer),
    done: 'Twoja cena wysłana.',
  },
  bid: {
    fields: fields({ playerId: id, amount: money }),
    run: act(placeAuctionBid),
    done: 'Prowadzisz licytację.',
  },
  'take-loan': { fields: offer, run: act(acceptIncomingLoan), done: 'Zawodnik wypożyczony.' },
  'return-loan': { fields: player, run: act(returnIncomingLoan), done: 'Zawodnik odesłany.' },
  'loan-player': {
    fields: fields({ playerId: id, intent: z.enum(['loan', 'recall']) }),
    run: act(savePlayerLoan),
    done: 'Zapisane.',
  },
  contract: {
    fields: fields({ playerId: id, offer: money }),
    run: act(saveContractTalk),
    done: 'Kontrakt przedłużony.',
  },
  captain: { fields: player, run: act(setClubCaptain), done: 'Mamy nowego kapitana.' },
  'set-piece': { fields: player, run: act(setClubSetPiece), done: 'Wykona stałe fragmenty.' },
  'shirt-number': {
    fields: fields({ playerId: id, shirtNumber: z.string().regex(/^[1-9]\d?$/) }),
    run: act(assignShirtNumber),
    done: (r) =>
      typeof r.swappedWith === 'string'
        ? `Numer zamieniony: ${r.swappedWith}.`
        : 'Numer zmieniony.',
  },
  'emergency-junior': {
    fields: none,
    run: async () => (await callEmergencyJunior()) as Result,
    done: (r) => (typeof r.name === 'string' ? `Do kadry dołącza ${r.name}.` : 'Junior dołączył.'),
  },
  lineup: {
    fields: fields({ mode: z.enum(['repair', 'best']) }),
    run: act(autoLineup),
    done: 'Skład zapisany.',
  },
  'dressing-room': {
    fields: fields({ intent: z.enum(['mediate', 'ignore']) }),
    run: act(settleDressingConflict),
    done: 'Sprawa załatwiona.',
  },
  callup: { fields: player, run: act(acceptIntlCallup), done: 'Zawodnik jedzie na kadrę.' },
  'next-season': {
    fields: none,
    run: act(confirmStartNextSeason),
    done: (r) => {
      const farewell = r.farewell as { summary?: string } | null | undefined;
      return ['Nowy sezon rozpoczęty.', farewell?.summary].filter(Boolean).join(' ');
    },
  },
  build: {
    fields: fields({ part: z.enum(['stands', 'pitch', 'training_center']), level }),
    run: act(raiseGroundPart),
    done: 'Rozbudowa gotowa.',
  },
  'ticket-price': {
    fields: fields({ price: z.enum(TICKET_PRICES) }),
    run: act(saveTicketPrice),
    done: 'Ceny biletów zapisane.',
  },
  'academy-invite': { fields: none, run: act(intakeAcademyProspect), done: 'Nabór otwarty.' },
  'academy-take': {
    fields: fields({ seq: z.string().regex(/^\d{1,6}$/), index: level }),
    run: act(takeAcademyCandidate),
    done: 'Junior jest w akademii.',
  },
  'academy-decline': {
    fields: fields({ seq: z.string().regex(/^\d{1,6}$/) }),
    run: act(declineAcademyIntake),
    done: 'Nabór zamknięty.',
  },
  'academy-upgrade': {
    fields: fields({ level: z.string().regex(/^\d{1,2}$/) }),
    run: act(upgradeAcademy),
    done: 'Akademia rozbudowana.',
  },
  'academy-train': {
    fields: fields({ playerId: id, group }),
    run: act(trainAcademyJunior),
    done: 'Trening zrobiony.',
  },
  'academy-promote': {
    fields: player,
    run: act(promoteAcademyProspect),
    done: 'Junior jest w pierwszej drużynie.',
  },
  coach: { fields: fields({ group }), run: act(hireClubCoach), done: 'Trener zatrudniony.' },
  assistant: {
    fields: fields({ group }),
    run: act(hireClubAssistant),
    done: 'Asystent zatrudniony.',
  },
  physio: {
    fields: none,
    run: async () => (await hireClubPhysio()) as Result,
    done: 'Fizjoterapeuta zatrudniony.',
  },
  'staff-level': {
    fields: fields({ level }),
    run: act(changeStaffLevel),
    done: 'Sztab zmieniony.',
  },
  individual: {
    fields: fields({ playerId: id, group }),
    run: act(runIndividualSession),
    done: 'Trening zrobiony.',
  },
  talk: {
    fields: fields({ playerId: id, tone: z.enum(TALK_TONES) }),
    run: act(talkWithPlayer),
    done: (result) => result.message ?? 'Porozmawiałeś z zawodnikiem.',
  },
  'press-tone': {
    fields: fields({ fixtureId: id, tone: z.enum(['praise', 'calm', 'criticize']) }),
    run: act(savePressTone),
    done: 'Drużyna przeczytała twoje słowa.',
  },
  'press-line': {
    fields: fields({ line: z.enum(['high', 'mid', 'low']) }),
    run: act(savePressLine),
    done: 'Linia pressingu zmieniona.',
  },
  'press-shape': {
    fields: fields({ shape: z.enum(['flat', 'left_high', 'right_high', 'split']) }),
    run: act(savePressShape),
    done: 'Kształt pressingu zmieniony.',
  },
  'sponsor-bonus': { fields: none, run: act(claimSponsorBonus), done: 'Premia jest w kasie.' },
  'sponsor-renewal': { fields: none, run: act(acceptSponsorRenewal), done: 'Umowa przedłużona.' },
  'task-reward': {
    fields: fields({ block: z.string().regex(/^\d{1,3}$/) }),
    run: act(collectTaskReward),
    done: 'Nagroda jest w kasie.',
  },
  'starter-reward': {
    fields: none,
    run: act(claimStarterReward),
    done: 'Nagroda jest w kasie klubu.',
  },
  challenge: {
    fields: fields({ rivalId: id }),
    // The site ends this one with a redirect to the match. Here that is a success.
    run: act(createRivalChallenge),
    done: 'Wyzwanie gotowe. Mecz czeka na górze zakładki Mecze.',
  },
  reminders: {
    fields: fields({ mode: z.enum(['on', 'off']) }),
    run: act(setReminders),
    done: 'Zapisano.',
  },
  'scout-report': { fields: player, run: act(buyScoutReport), done: 'Raport gotowy.' },
  'scout-add': { fields: player, run: act(addScoutShortlist), done: 'Dodano do obserwowanych.' },
  'scout-remove': {
    fields: player,
    run: act(removeScoutShortlist),
    done: 'Usunięto z obserwowanych.',
  },
  tactic: {
    fields: z.union([
      fields({ intent: z.literal('save'), tactic: z.string().max(8_000) }),
      fields({
        intent: z.literal('store'),
        tactic: z.string().max(8_000),
        name: z.string().max(60),
      }),
      fields({ intent: z.literal('delete'), name: z.string().max(60) }),
    ]),
    run: act(saveTactic),
    done: 'Taktyka zapisana.',
  },
  look: {
    fields: fields({
      colors: z.string().max(40),
      crest: z.string().max(40),
      kit: z.string().max(40),
    }),
    run: act(saveClubLook),
    done: 'Nowy wygląd zapisany.',
  },
};
