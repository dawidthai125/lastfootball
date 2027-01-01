import { isCupFinal } from '@/lib/cup/matchdays';

/** What a seat costs at home. A choice, not an advantage: cheap pays in mood, dear pays in cash. */
export const TICKET_PRICES = ['low', 'normal', 'high'] as const;
export type TicketPrice = (typeof TICKET_PRICES)[number];

export const TICKET_PRICE_LABEL: Record<TicketPrice, string> = {
  low: 'Tanie',
  normal: 'Zwykłe',
  high: 'Drogie',
};

/** Below this mood the fans do not pay more. Same line as „Spokojni” in the fan labels. */
const PATIENT_MOOD = 50;

export function isTicketPrice(value: unknown): value is TicketPrice {
  return (TICKET_PRICES as readonly unknown[]).includes(value);
}

/** Challenges are always at home and repeatable, and the cup final is neutral: no tickets. */
export function sellsTickets(fixture: {
  readonly atHome: boolean;
  readonly competition: string;
  readonly matchday: number;
}): boolean {
  return fixture.atHome && fixture.competition !== 'challenge' && !isCupFinal(fixture);
}

/** Percent of the usual gate. */
export function ticketPricePercent(price: TicketPrice, fanMood: number): number {
  if (price === 'low') return 80;
  if (price === 'normal') return 100;
  return fanMood >= PATIENT_MOOD ? 125 : 85;
}

/** Added to the fan mood after a home match with tickets. */
export function ticketPriceMood(price: TicketPrice): number {
  return price === 'low' ? 2 : price === 'high' ? -4 : 0;
}

export function ticketPriceNote(price: TicketPrice, fanMood: number): string {
  if (price === 'normal') return 'Zwykłe wpływy, nastrój kibiców bez zmian.';
  const income = ticketPricePercent(price, fanMood) - 100;
  const mood = ticketPriceMood(price);
  const sign = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
  const base = `Wpływy ${sign(income)}%, nastrój kibiców ${sign(mood)} po meczu u siebie.`;
  return price === 'high' && income < 0
    ? `${base} Kibice są niezadowoleni i nie chcą płacić więcej.`
    : base;
}
