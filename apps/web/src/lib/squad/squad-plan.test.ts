import { describe, expect, it } from 'vitest';

import { resolveSquadPlan } from '@/lib/squad/squad-plan';
import type { PlayerRowDto } from '@/lib/squad/types';

const player = (id: string, role: string, more: Partial<PlayerRowDto> = {}) =>
  ({
    id,
    name: id,
    role,
    age: 24,
    skill: 60,
    academyTrack: false,
    departedAt: null,
    contractSeason: null,
    ...more,
  }) as PlayerRowDto;

const many = (count: number, role: string) =>
  Array.from({ length: count }, (_, i) => player(`${role}${i}`, role));

const full = [...many(2, 'GK'), ...many(6, 'CB'), ...many(6, 'CM'), ...many(3, 'ST')];

describe('squad plan', () => {
  it('counts only seniors who are here', () => {
    const plan = resolveSquadPlan(
      [
        ...full,
        player('junior', 'ST', { academyTrack: true }),
        player('gone', 'ST', { departedAt: '2026-12-01' }),
        player('lent', 'ST', { onLoan: true }),
      ],
      2,
    );
    expect(plan.lines.map((l) => [l.line, l.count, l.short])).toEqual([
      ['Bramka', 2, 0],
      ['Obrona', 6, 0],
      ['Pomoc', 6, 0],
      ['Atak', 3, 0],
    ]);
    expect(plan.ending).toBe('Nikt');
    expect(plan.advice).toContain('nikomu nie kończy się umowa');
  });

  it('points at the thinnest line first', () => {
    const plan = resolveSquadPlan([...many(1, 'GK'), ...many(6, 'CB'), ...many(3, 'CM')], 1);
    expect(plan.advice).toBe('Najpierw uzupełnij: pomoc. Brakuje 3 do bezpiecznej kadry.');
    expect(plan.lines[3]).toMatchObject({ count: 0, age: 0, skill: 0, best: 'Nikt' });
  });

  it('lists ending contracts of own players, best first, and the old ones', () => {
    const plan = resolveSquadPlan(
      [
        ...full,
        player('now', 'CM', { contractSeason: 2, skill: 70 }),
        player('late', 'CM', { contractSeason: 1, skill: 80, age: 36 }),
        player('next', 'CM', { contractSeason: 3 }),
        player('borrowed', 'CM', { contractSeason: 2, loanedIn: true }),
      ],
      2,
    );
    expect(plan.ending).toBe('late, now');
    expect(plan.fading).toBe('late');
    expect(plan.lines[2]?.best).toBe('late (80)');
  });
});
