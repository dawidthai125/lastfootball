import { expect, it } from 'vitest';

import { keep, keptText } from './kept';

it('keeps typed text by field until it is cleared', () => {
  expect(keptText('login.email')).toBe('');
  keep('login.email', 'a@example.com');
  keep('club.name', 'Orzeł');
  expect(keptText('login.email')).toBe('a@example.com');
  keep('login.email', '');
  expect(keptText('login.email')).toBe('');
  expect(keptText('club.name')).toBe('Orzeł');
});
