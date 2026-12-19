import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Keyboard: {}, Platform: { OS: 'android' } }));

import { coveredBy } from './keyboard';

describe('space for the keyboard', () => {
  it('is the covered part of the page, also above a tab bar', () => {
    expect(coveredBy({ y: 0, height: 900 }, 560)).toBe(340);
    expect(coveredBy({ y: 100, height: 720 }, 560)).toBe(260);
  });

  it('is zero when the system made the page smaller or the keyboard floats', () => {
    expect(coveredBy({ y: 0, height: 560 }, 560)).toBe(0);
    expect(coveredBy({ y: 0, height: 900 }, 900)).toBe(0);
    expect(coveredBy({ y: 0, height: 900 }, 0)).toBe(0);
  });
});
