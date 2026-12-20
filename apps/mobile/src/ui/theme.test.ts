import { describe, expect, it } from 'vitest';

import { columnWidth } from './theme';

describe('column of short texts', () => {
  it('keeps its width at the usual size and grows with bigger text', () => {
    expect(columnWidth(36, 24, 1)).toBe(36);
    expect(columnWidth(36, 24, 2)).toBe(48);
    expect(columnWidth(40, 30, 1.3)).toBe(40);
    expect(columnWidth(40, 30, 2)).toBe(60);
  });
});
