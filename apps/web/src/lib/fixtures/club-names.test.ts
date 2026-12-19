import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { cupGuestsForTier } from '@/lib/cup/cup-guests';
import { OPPONENT_CATALOG } from '@/lib/fixtures/opponent-catalog';

/** First words of names that real Polish clubs play under. */
const REAL =
  /['"`>](Arka|Chemik|Cracovia|GKS|Górnik|Hutnik|Jagiellonia|Korona|Lech|Lechia|Legia|ŁKS|Miedź|Motor|Odra|Piast|Pogoń|Polonia|Portowcy|Radomiak|Raków|Ruch|Stal|Śląsk|Unia|Warta|Widzew|Wisła|Zagłębie|Zawisza)(?: [A-ZĆŁŚŻŹ][a-ząćęłńóśźż]+)?['"`<]/g;

/** The steel colour of the club creator, not a club. */
const NOT_A_CLUB = "lib/club/catalog.ts: 'Stal'";

const SRC = join(__dirname, '../..');

function sources(): readonly string[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
  );
}

describe('names of made-up clubs', () => {
  it('do not sound like real Polish clubs', () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(100);
    const hits = files.flatMap((file) =>
      [...readFileSync(join(SRC, file), 'utf8').matchAll(REAL)].map((m) => `${file}: ${m[0]}`),
    );
    expect(hits.filter((hit) => hit !== NOT_A_CLUB)).toEqual([]);
  });

  it('are unique in the league and the cup', () => {
    const clubs = [
      ...OPPONENT_CATALOG,
      ...(['iv', 'iii', 'ii', 'i'] as const).flatMap((tier) => cupGuestsForTier(tier)),
    ];
    for (const key of ['id', 'name', 'shortName'] as const) {
      expect(new Set(clubs.map((club) => club[key])).size).toBe(clubs.length);
    }
  });
});
