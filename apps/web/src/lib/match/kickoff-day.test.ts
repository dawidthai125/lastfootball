import { describe, expect, it } from 'vitest';

import { kickoffDay } from '@/lib/match/kickoff-day';

describe('kickoffDay', () => {
  it('keeps yesterday only just after Polish midnight', () => {
    // 00:04 in Warsaw (CET = UTC+1)
    expect(kickoffDay('2026-11-23', new Date('2026-11-23T23:04:00Z'))).toBe('2026-11-23');
    expect(kickoffDay('2026-11-23', new Date('2026-11-24T00:00:00Z'))).toBe('2026-11-24');
  });

  it('ignores any other claim', () => {
    const now = new Date('2026-11-23T23:04:00Z');
    expect(kickoffDay('2026-11-20', now)).toBe('2026-11-24');
    expect(kickoffDay('2026-12-24', now)).toBe('2026-11-24');
    expect(kickoffDay(null, now)).toBe('2026-11-24');
  });
});
