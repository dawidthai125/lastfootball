import { describe, expect, it } from 'vitest';

import {
  isTicketPrice,
  sellsTickets,
  TICKET_PRICES,
  ticketPriceMood,
  ticketPriceNote,
  ticketPricePercent,
} from '@/lib/stadium/ticket-price';

describe('ticket price', () => {
  it('leaves the usual price as the game was', () => {
    for (const mood of [0, 50, 100]) expect(ticketPricePercent('normal', mood)).toBe(100);
    expect(ticketPriceMood('normal')).toBe(0);
  });

  it('pays more for dear seats only while the fans are patient', () => {
    expect(ticketPricePercent('high', 50)).toBeGreaterThan(100);
    expect(ticketPricePercent('high', 49)).toBeLessThan(100);
  });

  it('has no price that is better in both cash and mood', () => {
    for (const mood of [0, 50, 100])
      for (const a of TICKET_PRICES)
        for (const b of TICKET_PRICES) {
          const richer = ticketPricePercent(a, mood) > ticketPricePercent(b, mood);
          const happier = ticketPriceMood(a) > ticketPriceMood(b);
          if (mood >= 50) expect(richer && happier).toBe(false);
        }
  });

  it('says what will happen', () => {
    expect(ticketPriceNote('high', 60)).toBe('Wpływy +25%, nastrój kibiców −4 po meczu u siebie.');
    expect(ticketPriceNote('high', 20)).toContain('nie chcą płacić więcej');
  });

  it('sells tickets at home in the league only, not in challenges', () => {
    const match = { atHome: true, competition: 'league', matchday: 1 };
    expect(sellsTickets(match)).toBe(true);
    expect(sellsTickets({ ...match, atHome: false })).toBe(false);
    expect(sellsTickets({ ...match, competition: 'challenge' })).toBe(false);
  });

  it('accepts only known prices', () => {
    expect(isTicketPrice('high')).toBe(true);
    expect(isTicketPrice('free')).toBe(false);
  });
});
