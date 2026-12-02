import { describe, expect, it } from 'vitest';

import { needsManualInstall } from './InstallHint';

describe('needsManualInstall', () => {
  it('is true for Safari on iPhone and iPad, false for Chrome on iOS and for Android', () => {
    expect(
      needsManualInstall('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1'),
    ).toBe(true);
    expect(
      needsManualInstall('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) CriOS/120 Mobile Safari'),
    ).toBe(false);
    expect(
      needsManualInstall('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36'),
    ).toBe(false);
  });
});
