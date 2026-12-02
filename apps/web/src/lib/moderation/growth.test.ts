import { describe, expect, it } from 'vitest';

import { growthFrom } from './growth';

const DAY = 86_400_000;
const now = Date.parse('2026-12-10T12:00:00Z');
const ago = (days: number) => new Date(now - days * DAY).toISOString();

describe('growthFrom', () => {
  it('counts founding, first match, activity and D7 return', () => {
    const clubs = [
      { id: 'a', created_at: ago(20), first_match_completed_at: ago(20) },
      { id: 'b', created_at: ago(10), first_match_completed_at: ago(10) },
      { id: 'c', created_at: ago(2), first_match_completed_at: null },
    ];
    const played = [
      { club_id: 'a', played_at: ago(1) },
      { club_id: 'b', played_at: ago(9) },
    ];
    const g = growthFrom(clubs, played, now);
    expect(g).toMatchObject({ clubs: 3, firstMatchDone: 2, new7d: 1, new30d: 3 });
    expect(g.active3d).toBe(1);
    expect(g.active7d).toBe(1);
    expect(g.d7Eligible).toBe(2);
    expect(g.d7Returned).toBe(1);
  });

  it('handles an empty game', () => {
    expect(growthFrom([], [], now).clubs).toBe(0);
  });
});
