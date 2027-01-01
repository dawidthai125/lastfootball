import { describe, expect, it } from 'vitest';

import { aiTactic, readSavedTactics, readTactic } from '@/lib/tactics/club-tactic';

describe('club tactic', () => {
  it('falls back to the default on broken data', () => {
    for (const raw of [null, 'x', [], { formation: '9-9-9', mentality: 99, roles: 'x' }]) {
      expect(readTactic(raw)).toEqual({ formation: '4-4-2', mentality: 50, roles: {} });
    }
  });

  it('keeps known roles only', () => {
    const raw = { formation: '3-5-2', mentality: 70, roles: { a: 'fb-up', b: 'wizard', c: 7 } };
    expect(readTactic(raw)).toEqual({
      formation: '3-5-2',
      mentality: 70,
      roles: { a: 'fb-up' },
    });
  });

  it('cleans names and limits the list', () => {
    const list = Array.from({ length: 9 }, (_, n) => ({ name: ` <T>  ${n} `, tactic: {} }));
    const saved = readSavedTactics([{ name: ' ' }, ...list]);
    expect(saved).toHaveLength(6);
    expect(saved[0]?.name).toBe('T 0');
  });

  it('gives a computer club the same shape every time', () => {
    expect(aiTactic('opp-stal-brzeg')).toEqual(aiTactic('opp-stal-brzeg'));
  });
});
