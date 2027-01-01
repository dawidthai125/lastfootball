import type { PlayerRowDto } from '@/lib/squad/types';

type Candidate = { readonly role: string; readonly skill: number };

/** Pure: where a player from the market would stand among our players on the same position. */
export function squadFit(
  candidate: Candidate,
  seniors: readonly Pick<PlayerRowDto, 'name' | 'role' | 'skill' | 'onLoan'>[],
): string {
  const rivals = seniors
    .filter((p) => p.role === candidate.role && p.onLoan !== true)
    .sort((a, b) => b.skill - a.skill);
  const best = rivals[0];
  if (!best) return 'Nie masz nikogo na tej pozycji';
  if (candidate.skill > best.skill) {
    return `Wzmocnienie: lepszy o ${candidate.skill - best.skill} od najlepszego na tej pozycji (${best.name})`;
  }
  const ahead = rivals.filter((p) => p.skill >= candidate.skill).length;
  return ahead === rivals.length
    ? `Nie wzmocni składu: ${best.name} ma ${best.skill}`
    : `Zmiennik: byłby ${ahead + 1}. na ${rivals.length + 1} na tej pozycji`;
}
