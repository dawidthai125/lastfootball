import { describe, expect, it } from 'vitest';

import { injuryLeft } from '@/lib/squad/depth';
import { moveStaff, parseStaffLevel, staffPay, staffSpec } from '@/lib/training/staff';

describe('staff levels', () => {
  it('keeps the first level as the game was', () => {
    expect(staffPay(1)).toBe(0);
    expect(staffPay(undefined)).toBe(0);
    expect(staffSpec(1)).toMatchObject({ fee: 0, extraGrowth: 0, injuryCut: 0 });
  });

  it('asks more for a better staff', () => {
    expect(staffPay(3)).toBeGreaterThan(staffPay(2));
    expect(staffSpec(3).extraGrowth).toBeGreaterThan(staffSpec(2).extraGrowth);
  });

  it('moves one step: up for money, down for free', () => {
    expect(moveStaff({ current: 1, next: '2', cash: 40_000 })).toEqual({
      ok: true,
      level: 2,
      fee: 40_000,
    });
    expect(moveStaff({ current: 1, next: '2', cash: 39_999 })).toEqual({
      ok: false,
      reason: 'cash',
    });
    expect(moveStaff({ current: 1, next: '3', cash: 999_999 })).toMatchObject({ ok: false });
    expect(moveStaff({ current: 3, next: '2', cash: 0 })).toEqual({ ok: true, level: 2, fee: 0 });
    expect(moveStaff({ current: 2, next: '2', cash: 0 })).toEqual({ ok: true, level: 2, fee: 0 });
    for (const next of ['', null, '0', '4', '1.5'])
      expect(moveStaff({ current: 1, next, cash: 999_999 }).ok).toBe(false);
  });

  it('reads only known levels', () => {
    expect(parseStaffLevel(3)).toBe(3);
    expect(parseStaffLevel(7)).toBe(1);
  });

  it('shortens an injury on top of the physio', () => {
    expect(injuryLeft(4, false)).toBe(3);
    expect(injuryLeft(4, true, 1)).toBe(1);
    expect(injuryLeft(1, true, 1)).toBe(0);
  });
});
