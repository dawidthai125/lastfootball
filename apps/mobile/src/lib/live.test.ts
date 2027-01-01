import { describe, expect, it } from 'vitest';

import {
  breakFrame,
  canTalk,
  feedAt,
  minuteOf,
  periodAt,
  scoreAt,
  spotsOf,
  substitutes,
} from './live';
import type { Live } from './types';

const player = (id: string, side: 'home' | 'away', bench = false) => ({
  id,
  name: id,
  number: 1,
  side,
  role: 'CM',
  bench,
});
const event = (t: number, home: number, away: number) => ({
  t,
  minute: '1',
  kind: 'goal',
  text: 'Gol',
  home,
  away,
  highlight: true,
});

const live: Live = {
  side: 'home',
  watchOnly: false,
  home: { name: 'A', shortName: 'A' },
  away: { name: 'B', shortName: 'B' },
  fromTick: 0,
  endTick: 20,
  log: [],
  subLimit: 3,
  statLabels: [],
  players: [player('a', 'home'), player('b', 'away'), player('c', 'home', true)],
  commands: [],
  frames: [
    [0, 0, 500, 500, 0, 250, 100, 1, 750, 900],
    [10, 450, 500, 500, 0, 250, 100, 1, 750, 900],
    [20, 900, 500, 500, 0, 250, 100, 1, 750, 900],
  ],
  periods: [
    { t: 0, label: '1. połowa' },
    { t: 8, label: 'Przerwa' },
    { t: 12, label: '2. połowa' },
  ],
  stats: [{ t: 0, home: [], away: [], energy: [[0, 71]] }],
  events: [event(4, 1, 0), event(15, 1, 1)],
  score: { home: 2, away: 1 },
};

describe('live match', () => {
  it('reads places, minute and period from a frame', () => {
    expect(spotsOf(live.frames[0]!)).toEqual(
      new Map([
        [0, { x: 0.25, y: 0.1 }],
        [1, { x: 0.75, y: 0.9 }],
      ]),
    );
    expect(minuteOf(live.frames[1])).toBe(45);
    expect(periodAt(live, 10)).toBe('Przerwa');
  });

  it('shows no goal and no sentence before its time', () => {
    expect(scoreAt(live, 3)).toEqual({ home: 0, away: 0 });
    expect(scoreAt(live, 14)).toEqual({ home: 1, away: 0 });
    expect(scoreAt(live, 20)).toEqual({ home: 2, away: 1 });
    expect(feedAt(live, 14)).toHaveLength(1);
  });

  it('lets the manager talk once, from the break to the 60th minute', () => {
    expect(breakFrame(live)).toBe(1);
    expect(canTalk(live, live.frames[0])).toBe(false);
    expect(canTalk(live, live.frames[1])).toBe(true);
    expect(canTalk(live, live.frames[2])).toBe(false);
    expect(canTalk({ ...live, log: [{ t: 9, c: 'talk-calm' }] }, live.frames[1])).toBe(false);
  });

  it('offers our players only, and nobody twice', () => {
    const before = substitutes(live, live.frames[0]!);
    expect(before.out.map((p) => [p.id, p.energy])).toEqual([['a', 71]]);
    expect(before.bench.map((p) => p.id)).toEqual(['c']);
    const log = [{ t: 5, c: 'sub', o: 'x', i: 'c' }];
    const after = substitutes({ ...live, log }, live.frames[0]!);
    expect(after.bench).toEqual([]);
    expect(after.left).toBe(2);
  });
});
