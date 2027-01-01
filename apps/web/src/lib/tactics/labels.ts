import type { PlayerDutyId } from '@lastfootball/lfe';

import type { OpeningMentality } from '@/lib/tactics/club-tactic';

export const MENTALITY_LABEL: Readonly<Record<OpeningMentality, string>> = {
  30: 'Obronnie',
  50: 'Równo',
  70: 'Ofensywnie',
};

/** What the player does, and what it costs. */
export const DUTY_LABEL: Readonly<Record<PlayerDutyId, { name: string; note: string }>> = {
  'gk-sweep': { name: 'Bramkarz-libero', note: 'Więcej piłki, więcej ryzyka za obroną.' },
  'cb-stop': { name: 'Twardy stoper', note: 'Bezpieczniej z tyłu, mniej rozegrania.' },
  'cb-build': { name: 'Rozgrywający stoper', note: 'Więcej piłki, więcej ryzyka.' },
  'fb-up': { name: 'Ofensywny boczny', note: 'Więcej ataków i dośrodkowań, luki z tyłu.' },
  'fb-stay': { name: 'Boczny defensywny', note: 'Bezpieczniej z tyłu, mniej ataków.' },
  'mf-win': { name: 'Odbierający', note: 'Zamyka środek, rzadko strzela.' },
  'mf-play': { name: 'Rozgrywający', note: 'Prowadzi grę i podaje, słabiej broni.' },
  'mf-box': { name: 'Od pola do pola', note: 'Wchodzi pod bramkę, zostawia miejsce.' },
  'w-cross': { name: 'Skrzydłowy', note: 'Więcej ataków i dośrodkowań, mniej celne akcje.' },
  'w-in': { name: 'Schodzący do środka', note: 'Strzela częściej, mniej akcji skrzydłem.' },
  'st-box': { name: 'Lis pola karnego', note: 'Lepiej kończy, mniej pomaga w grze.' },
  'st-target': { name: 'Wieża', note: 'Przytrzymuje piłkę wysoko, gorzej kończy.' },
  'st-false': { name: 'Fałszywa dziewiątka', note: 'Rozgrywa z przodu, rzadziej strzela.' },
};
