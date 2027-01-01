import { describe, expect, it } from 'vitest';

import { parseOurFormation } from '@/lib/match/our-formation';

describe('parseOurFormation', () => {
  it('accepts only the shapes of the engine', () => {
    expect(parseOurFormation('4-3-3')).toBe('4-3-3');
    expect(parseOurFormation(['4-3-3'])).toBe('4-3-3');
    expect(parseOurFormation('4-4-2')).toBe('4-4-2');
    expect(parseOurFormation('5-3-2')).toBe('5-3-2');
    expect(parseOurFormation('3-3-4')).toBe('4-4-2');
    expect(parseOurFormation(undefined, '3-5-2')).toBe('3-5-2');
    expect(parseOurFormation(undefined)).toBe('4-4-2');
  });
});
