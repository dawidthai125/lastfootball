import type { FormationCode, MatchSession } from '@lastfootball/lfe';

import type { ClubDto } from '@/lib/club/types';
import { createSessionFromLeagueFixture, type MatchExtra } from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { parseOurFormation } from '@/lib/match/our-formation';
import { readTactic, type ClubTactic } from '@/lib/tactics/club-tactic';
import type { RosterPlayerSeed } from '@/lib/squad/seed-roster';

/** Everything createSessionFromLeagueFixture reads (D130). Stored by the server only. */
export type KickoffSnapshot = {
  readonly club: ClubDto;
  readonly fixture: FixtureDto;
  readonly ourXi: readonly RosterPlayerSeed[];
  readonly ourBench: readonly RosterPlayerSeed[];
  readonly formation: FormationCode;
  readonly theirXi: readonly RosterPlayerSeed[] | null;
  readonly theirBench?: readonly RosterPlayerSeed[] | null;
  readonly ourTactic?: ClubTactic | null;
  readonly theirTactic?: ClubTactic | null;
  /** 3 = tactical depth (D170) · 2 = full match rules (D151). Absent = opened before them. */
  readonly rules?: number;
};

export const MATCH_RULES_VERSION = 3;

/** What the engine gets for a match started under these rules. */
export function snapshotExtra(s: KickoffSnapshot): MatchExtra {
  return {
    theirBench: s.theirBench ?? null,
    fullRules: (s.rules ?? 1) >= 2,
    depth: (s.rules ?? 1) >= 3,
    ourTactic: s.ourTactic ?? null,
    theirTactic: s.theirTactic ?? null,
  };
}

/** A started match can be finished for this long; later the stored squad counts again. */
export const KICKOFF_VALID_MS = 6 * 60 * 60 * 1000;

function isRoster(value: unknown): value is readonly RosterPlayerSeed[] {
  return (
    Array.isArray(value) &&
    value.every(
      (p) => typeof p === 'object' && p !== null && typeof (p as { id?: unknown }).id === 'string',
    )
  );
}

/** Row JSON → snapshot of this fixture, or null when it is not usable. */
export function readKickoffSnapshot(
  raw: unknown,
  fixtureId: string,
  clubId: string,
): KickoffSnapshot | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Partial<KickoffSnapshot>;
  if (s.club?.id !== clubId || s.fixture?.id !== fixtureId) return null;
  if (!isRoster(s.ourXi) || s.ourXi.length !== 11 || !isRoster(s.ourBench)) return null;
  if (s.theirXi != null && !isRoster(s.theirXi)) return null;
  if (s.theirBench != null && !isRoster(s.theirBench)) return null;
  return {
    club: s.club,
    fixture: s.fixture,
    ourXi: s.ourXi,
    ourBench: s.ourBench,
    formation: parseOurFormation(s.formation),
    theirXi: s.theirXi ?? null,
    theirBench: s.theirBench ?? null,
    ourTactic: s.ourTactic ? readTactic(s.ourTactic) : null,
    theirTactic: s.theirTactic ? readTactic(s.theirTactic) : null,
    rules: s.rules === 3 || s.rules === 2 ? s.rules : 1,
  };
}

/** Its line-up and seed are fixed, so it is only ever resumed. */
export function hasMatchSeed(raw: unknown): boolean {
  const fixture = (raw as { fixture?: { matchSeed?: unknown } | null } | null)?.fixture;
  return typeof fixture?.matchSeed === 'number';
}

export function sessionFromKickoff(s: KickoffSnapshot): MatchSession {
  return createSessionFromLeagueFixture(
    s.club,
    s.fixture,
    s.ourXi,
    s.ourBench,
    s.formation,
    s.theirXi,
    snapshotExtra(s),
  );
}
