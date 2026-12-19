import { describe, expect, it } from 'vitest';

import { matchesWord, money, outcomeOf, playerNote, sides, trainingLock } from './format';
import { sameLineup, startersOf, toggleStarter } from './lineup';
import type { Club, Match, Player, Training } from './types';

const player = (id: string, over: Partial<Player> = {}): Player => ({
  id,
  name: id,
  shirtNumber: 1,
  position: 'BR',
  age: 20,
  skill: 50,
  form: 50,
  energy: 90,
  status: 'READY',
  injuryMatches: 0,
  suspensionMatches: 0,
  onLoan: false,
  starter: false,
  captain: false,
  ...over,
});

describe('line-up choice', () => {
  const eleven = new Set(Array.from({ length: 11 }, (_, i) => `p${i}`));

  it('swaps a player only after a place is free', () => {
    const sub = player('sub');
    expect(toggleStarter(eleven, sub)).toBe(eleven);
    const ten = toggleStarter(eleven, player('p0'));
    expect(ten.size).toBe(10);
    const next = toggleStarter(ten, sub);
    expect(next.has('sub')).toBe(true);
    expect(sameLineup(next, eleven)).toBe(false);
  });

  it.each([{ status: 'INJURED' }, { status: 'SUSPENDED' }, { onLoan: true }] as const)(
    'lets %o out, but not in',
    (state) => {
      const out = player('p0', state);
      expect(toggleStarter(new Set(), out).size).toBe(0);
      expect(toggleStarter(eleven, out).size).toBe(10);
    },
  );

  it('reads the saved eleven', () => {
    expect([...startersOf([player('a', { starter: true }), player('b')])]).toEqual(['a']);
  });
});

describe('texts', () => {
  it('money, results and Polish plurals', () => {
    expect(money(1234567)).toBe('1\u00a0234\u00a0567\u00a0€');
    expect(money(-950)).toBe('−950\u00a0€');
    expect([outcomeOf(2, 1, true), outcomeOf(2, 1, false), outcomeOf(1, 1, false)]).toEqual([
      'win',
      'loss',
      'draw',
    ]);
    expect([1, 2, 5, 12, 22].map(matchesWord)).toEqual([
      'mecz',
      'mecze',
      'meczów',
      'meczów',
      'mecze',
    ]);
    expect(playerNote(player('a', { status: 'INJURED', injuryMatches: 2 }))).toBe(
      'Kontuzja (2 mecze)',
    );
  });

  it('puts the home club first', () => {
    const club = { name: 'Nasi' } as Club;
    const match = { isHome: false, opponent: { name: 'Oni', shortName: 'ONI' } } as Match;
    expect(sides(match, club)).toEqual(['Oni', 'Nasi']);
  });

  it('says why a training is closed', () => {
    const base = { canTrain: false, playedCount: 1, playedRequired: 2 } as Training;
    expect(trainingLock({ ...base, lockReason: 'not_unlocked' })).toContain('Brakuje: 1');
    expect(trainingLock({ ...base, lockReason: 'already_trained_today' })).toContain('jutro');
    expect(trainingLock({ ...base, canTrain: true, lockReason: null })).toBeNull();
  });
});
