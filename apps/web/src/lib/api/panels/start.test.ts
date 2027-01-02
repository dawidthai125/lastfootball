import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { startSections, type StartInput } from '@/lib/api/panels/start';
import { resolveStarterPath } from '@/lib/starter/steps';

const path = (played: number, trained = false, intake = false) =>
  resolveStarterPath({ played, trained, intake, claimed: false });
const base: StartInput = {
  path: null,
  lineup: null,
  matchDone: false,
  challengeDone: false,
  rivals: [{ id: 'r-1', name: 'Borek FC', shortName: 'BOR' }],
  open: [],
  rivalsBlocked: false,
  week: null,
  invite: null,
  reminders: null,
  site: 'https://gra.test',
};
const section = (input: Partial<StartInput>, title: string) =>
  startSections({ ...base, ...input }).find((s) => s.title === title);
const badges = (input: Partial<StartInput>) =>
  Object.fromEntries(
    (section(input, 'Pierwsze kroki')?.items ?? []).map((i) => [i.id, i.badge ?? null]),
  );

describe('what to do now', () => {
  it('points at something that can be done today', () => {
    expect(badges({ path: path(0) })).toMatchObject({ 'match-1': 'Teraz', 'match-2': null });
    // The day of the league is used and training is still closed: the intake is left.
    expect(badges({ path: path(1), matchDone: true })).toEqual({
      'match-1': 'Zrobione',
      'match-2': 'Od jutra',
      training: null,
      intake: 'Teraz',
      'match-3': null,
    });
    expect(badges({ path: path(2), matchDone: true }).training).toBe('Teraz');
  });

  it('offers to repair a line-up that may not play, before anything else', () => {
    expect(startSections({ ...base, lineup: 'Powód.' })[0]?.actions?.[0]).toMatchObject({
      name: 'lineup',
      fields: { mode: 'repair' },
    });
    expect(section({}, 'Skład wymaga zmiany')).toBeUndefined();
  });

  it('opens the page of the step for today, and only that one', () => {
    const pages = (input: Partial<StartInput>) =>
      (section(input, 'Pierwsze kroki')?.items ?? []).flatMap((i) => (i.page ? [i.page] : []));
    expect(pages({ path: path(0) })).toEqual(['match']);
    expect(pages({ path: path(1), matchDone: true })).toEqual(['academy']);
    expect(pages({ path: path(2), matchDone: true })).toEqual(['training']);
    expect(pages({ path: path(2, true, true), matchDone: true })).toEqual([]);
  });

  it('gives the reward only after all steps', () => {
    expect(section({ path: path(2, true, true) }, 'Pierwsze kroki')?.actions).toBeUndefined();
    expect(section({ path: path(3, true, true) }, 'Pierwsze kroki')?.actions?.[0]?.name).toBe(
      'starter-reward',
    );
  });

  it('offers one challenge a day and not before the e-mail is confirmed', () => {
    const title = 'Zagraj z innym graczem';
    expect(section({}, title)?.items?.[0]?.actions?.[0]).toMatchObject({
      name: 'challenge',
      fields: { rivalId: 'r-1' },
    });
    for (const input of [
      { challengeDone: true },
      { rivalsBlocked: true },
      { open: ['Borek FC'] },
    ]) {
      expect(section(input, title)?.items).toBeUndefined();
    }
    expect(section({ rivals: [] }, title)).toBeUndefined();
  });

  it('asks about reminders once, later only keeps the switch at the end', () => {
    const title = 'Przypomnienia e-mail';
    expect(section({}, title)).toBeUndefined();
    expect(section({ reminders: 'ask' }, title)?.actions?.[0]).toMatchObject({
      name: 'reminders',
      fields: { mode: 'on' },
      kind: 'primary',
    });
    expect(section({ reminders: 'on' }, title)?.actions?.[0]?.fields).toEqual({ mode: 'off' });
    expect(startSections({ ...base, reminders: 'off' }).at(-1)).toMatchObject({
      title,
      actions: [{ fields: { mode: 'on' }, kind: 'secondary' }],
    });
  });

  it('shares the invitation of the club', () => {
    const invite = { code: 'abcDEF123456', used: 0, friends: [], freeSeats: null };
    expect(section({ invite }, 'Zaproś znajomego')?.share?.url).toBe(
      'https://gra.test/zaproszenie/abcDEF123456',
    );
  });
});
