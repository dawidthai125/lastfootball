import { describe, expect, it } from 'vitest';

import { clampShift, incidentsById, parsePlayerLines } from './match-players';

describe('report rating shift (D165)', () => {
  it('keeps one decimal within ±2', () => {
    expect(clampShift(0.34)).toBe(0.3);
    expect(clampShift(-5)).toBe(-2);
    expect(clampShift(3.1)).toBe(2);
  });

  it('survives storage and reaches the squad step, clamped', () => {
    const lines = parsePlayerLines([
      { id: 'a', name: 'A', side: 'home', goals: 1, assists: 0, minutes: 90, ratingShift: 7 },
      { id: 'b', name: 'B', side: 'home', goals: 0, assists: 0, minutes: 90, ratingShift: 'x' },
    ]);
    expect(lines?.[0]?.ratingShift).toBe(2);
    expect(lines?.[1]?.ratingShift).toBeUndefined();
    expect(incidentsById(lines ?? [])?.a?.ratingShift).toBe(2);
  });
});
