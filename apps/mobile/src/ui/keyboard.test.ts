import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Keyboard: {}, Platform: { OS: 'android' } }));

import { columnBeside, coveredBy } from './keyboard';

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

describe('column beside a floating keyboard', () => {
  const landscape = { width: 1200, height: 750 };
  const portrait = { width: 750, height: 1200 };

  it('is the left half in landscape', () => {
    expect(columnBeside(0, landscape)).toBe(600);
    expect(columnBeside(-24, landscape)).toBe(600);
  });

  it('is off for a docked keyboard, in portrait and without a keyboard', () => {
    expect(columnBeside(300, landscape)).toBeNull();
    expect(columnBeside(0, portrait)).toBeNull();
    expect(columnBeside(null, landscape)).toBeNull();
  });
});
