import { describe, expect, it } from 'vitest';

import { talkMessage, talkToPlayer, TALK_TONES } from '@/lib/squad/player-talk';

const of = (
  form: number,
  morale = 60,
  personality: 'spokojny' | 'lider' | 'wybuchowy' = 'spokojny',
) => ({ form, morale, personality });

describe('talk with a player', () => {
  it('praise works only when it is earned', () => {
    expect(talkToPlayer('praise', of(60)).delta).toBe(4);
    expect(talkToPlayer('praise', of(59)).delta).toBe(0);
  });

  it('criticism helps a calm player in poor form and hurts when unfair or explosive', () => {
    expect(talkToPlayer('criticize', of(49)).delta).toBe(2);
    expect(talkToPlayer('criticize', of(49, 60, 'lider')).delta).toBe(4);
    expect(talkToPlayer('criticize', of(49, 60, 'wybuchowy')).delta).toBe(-4);
    expect(talkToPlayer('criticize', of(50)).delta).toBe(-3);
  });

  it('support is for low morale', () => {
    expect(talkToPlayer('support', of(60, 44)).delta).toBe(5);
    expect(talkToPlayer('support', of(60, 45)).delta).toBe(1);
  });

  it('stays in the range the database accepts', () => {
    for (const tone of TALK_TONES)
      for (const p of ['spokojny', 'lider', 'wybuchowy'] as const)
        for (const form of [0, 50, 100])
          expect(Math.abs(talkToPlayer(tone, of(form, 20, p)).delta)).toBeLessThanOrEqual(10);
  });

  it('says what changed', () => {
    expect(talkMessage('Dobrze.', 0)).toBe('Dobrze. Morale bez zmian.');
    expect(talkMessage('Dobrze.', -3)).toBe('Dobrze. Morale −3.');
  });
});
