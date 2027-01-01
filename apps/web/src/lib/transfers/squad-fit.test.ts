import { describe, expect, it } from 'vitest';

import { squadFit } from '@/lib/transfers/squad-fit';

const own = [
  { name: 'Adam Nowak', role: 'CB', skill: 60 },
  { name: 'Jan Lis', role: 'CB', skill: 50 },
  { name: 'Piotr Wilk', role: 'CB', skill: 80, onLoan: true },
  { name: 'Marek Sowa', role: 'GK', skill: 70 },
];

describe('squad fit', () => {
  it('compares only with players on the position who are here', () => {
    expect(squadFit({ role: 'CB', skill: 64 }, own)).toBe(
      'Wzmocnienie: lepszy o 4 od najlepszego na tej pozycji (Adam Nowak)',
    );
    expect(squadFit({ role: 'ST', skill: 40 }, own)).toBe('Nie masz nikogo na tej pozycji');
  });

  it('says when he would be a reserve or no help', () => {
    expect(squadFit({ role: 'CB', skill: 55 }, own)).toBe('Zmiennik: byłby 2. na 3 na tej pozycji');
    // An equal player does not help either.
    expect(squadFit({ role: 'CB', skill: 50 }, own)).toBe('Nie wzmocni składu: Adam Nowak ma 60');
  });
});
