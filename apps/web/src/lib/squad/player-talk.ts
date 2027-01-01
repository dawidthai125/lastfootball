import type { Personality } from '@/lib/squad/depth';
import { MORALE_ATTENTION } from '@/lib/squad/morale-hint';

/** What the manager says to one player. Once a day for the whole club (D176). */
export const TALK_TONES = ['praise', 'criticize', 'support'] as const;
export type TalkTone = (typeof TALK_TONES)[number];

export const TALK_LABEL: Record<TalkTone, string> = {
  praise: 'Pochwal formę',
  criticize: 'Skrytykuj formę',
  support: 'Wesprzyj',
};

export const TALK_HINT =
  'Jedna rozmowa dziennie w całym klubie. Pochwała działa, gdy forma jest dobra. Krytyka pomaga, gdy forma jest słaba, ale wybuchowy się obrazi. Wsparcie pomaga najbardziej przy niskim morale.';
export const TALK_TAKEN = 'Dziś już rozmawiałeś z zawodnikiem. Następna rozmowa jutro.';

/** Praise below this form is not earned. */
const GOOD_FORM = 60;
/** Criticism from this form up is unfair. */
const POOR_FORM = 50;

export function isTalkTone(value: unknown): value is TalkTone {
  return (TALK_TONES as readonly unknown[]).includes(value);
}

/** Morale change and the answer of the player. */
export function talkToPlayer(
  tone: TalkTone,
  player: { readonly form: number; readonly morale: number; readonly personality: Personality },
): { readonly delta: number; readonly answer: string } {
  const hot = player.personality === 'wybuchowy';
  if (tone === 'praise') {
    return player.form >= GOOD_FORM
      ? { delta: hot ? 5 : 4, answer: 'Cieszy się, że to widzisz.' }
      : { delta: 0, answer: 'Nie wierzy w pochwałę. Wie, że gra słabo.' };
  }
  if (tone === 'criticize') {
    if (player.form >= POOR_FORM) {
      return { delta: hot ? -6 : -3, answer: 'Uważa, że krytyka jest niesprawiedliwa.' };
    }
    if (hot) return { delta: -4, answer: 'Trzasnął drzwiami.' };
    return {
      delta: player.personality === 'lider' ? 4 : 2,
      answer: 'Przyjął to i chce się poprawić.',
    };
  }
  return player.morale < MORALE_ATTENTION
    ? { delta: 5, answer: 'Potrzebował tej rozmowy.' }
    : { delta: 1, answer: 'Podziękował. Czuje się dobrze.' };
}

/** "Cieszy się, że to widzisz. Morale +4." */
export function talkMessage(answer: string, change: number): string {
  if (change === 0) return `${answer} Morale bez zmian.`;
  return `${answer} Morale ${change > 0 ? '+' : '−'}${Math.abs(change)}.`;
}
