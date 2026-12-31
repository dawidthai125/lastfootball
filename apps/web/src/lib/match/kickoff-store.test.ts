import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown>;
let kickoff: Row | null = null;
let fixtureStatus = 'upcoming';
let nextId = 0;
let insertFails = false;
/** Another window that starts the match between the read and the insert of this one. */
let beforeInsert: (() => void) | null = null;
let orFilter = '';

/** match_kickoffs with its one row per club, filtered like the real table. */
vi.mock('@/lib/supabase/admin', () => ({
  tryAdminClient: () => ({
    from: (table: string) => {
      const wanted: Row = {};
      let write: ((row: Row) => Row | null) | null = null;
      const hit = () =>
        kickoff && Object.entries(wanted).every(([key, value]) => kickoff![key] === value);
      const chain = {
        select: () => chain,
        eq: (key: string, value: unknown) => {
          wanted[key] = value;
          return chain;
        },
        or: (filter: string) => {
          orFilter = filter;
          return chain;
        },
        maybeSingle: async () => ({
          data: table === 'fixtures' ? { status: fixtureStatus } : hit() ? kickoff : null,
          error: null,
        }),
        delete: () => {
          write = () => null;
          return chain;
        },
        update: (values: Row) => {
          write = (row) => ({ ...row, ...values });
          return chain;
        },
        insert: async (values: Row) => {
          beforeInsert?.();
          if (insertFails) return { error: { code: '08006' } };
          if (kickoff) return { error: { code: '23505' } };
          kickoff = JSON.parse(
            JSON.stringify({
              id: `row-${++nextId}`,
              started_at: new Date().toISOString(),
              progress_tick: 0,
              manager_log: [],
              ...values,
            }),
          ) as Row;
          return { error: null };
        },
        then: (done: (value: unknown) => unknown) => {
          if (write && hit()) kickoff = write(kickoff!);
          return done({ error: null });
        },
      };
      return chain;
    },
  }),
}));

import type { KickoffSnapshot } from '@/lib/match/kickoff-snapshot';
import {
  clearKickoffs,
  dropKickoff,
  enterMatch,
  loadKickoff,
  openMatchOf,
  playsInOpenMatch,
  startMatch,
} from '@/lib/match/kickoff-store';

const squad = Array.from({ length: 13 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));

function snapshotOf(fixtureId: string, from = 0): KickoffSnapshot {
  return {
    club: { id: 'c1' },
    fixture: { id: fixtureId },
    ourXi: squad.slice(from, from + 11),
    ourBench: squad.slice(11, 12),
    formation: '4-4-2',
    theirXi: null,
  } as unknown as KickoffSnapshot;
}

function oldRow(tick: number): Row {
  return {
    id: 'old',
    club_id: 'c1',
    fixture_id: 'f1',
    started_at: new Date().toISOString(),
    progress_tick: tick,
    manager_log: [],
    snapshot: snapshotOf('f1'),
  };
}

const seedOf = (entry: { kind: string; snapshot?: KickoffSnapshot }) =>
  entry.snapshot?.fixture.matchSeed;

beforeEach(() => {
  fixtureStatus = 'upcoming';
  insertFails = false;
  beforeInsert = null;
  kickoff = oldRow(1700);
});

describe('a match that went on', () => {
  it('goes on with the squad it started with, whoever is in the club now (D164)', async () => {
    const entry = await enterMatch('c1', 'f1');
    expect(entry).toMatchObject({ kind: 'resume', tick: 1700 });
    expect(entry.kind === 'resume' && entry.snapshot.ourBench.map((p) => p.id)).toEqual(['p11']);
    expect(kickoff?.id).toBe('old');
  });

  it('keeps the seed it started with when none was stored', async () => {
    expect(seedOf(await enterMatch('c1', 'f1'))).toBeUndefined();
  });

  it('is replaced only when its copy cannot be read', async () => {
    kickoff = { ...oldRow(1700), snapshot: {} };
    expect(await enterMatch('c1', 'f1')).toEqual({ kind: 'new', replaces: 'old' });
  });

  it('keeps its players until it is finished', async () => {
    expect(await playsInOpenMatch('c1', 'p0')).toBe(true);
    expect(await playsInOpenMatch('c1', 'p11')).toBe(true);
    expect(await playsInOpenMatch('c1', 'p12')).toBe(false);
    fixtureStatus = 'played';
    expect(await playsInOpenMatch('c1', 'p0')).toBe(false);
    kickoff = null;
    expect(await playsInOpenMatch('c1', 'p0')).toBe(false);
  });
});

describe('the start of a match', () => {
  beforeEach(() => {
    kickoff = null;
  });

  it('stores one seed, and every return gets the same one', async () => {
    expect(await enterMatch('c1', 'f1')).toEqual({ kind: 'new' });
    const first = await startMatch(snapshotOf('f1'), undefined);
    const seed = seedOf(first);
    expect(first).toMatchObject({ kind: 'resume', tick: 0, log: [] });
    expect(Number.isInteger(seed) && seed! >= 0 && seed! < 2 ** 32).toBe(true);
    // Refreshed, left and opened again, before the first saved progress.
    expect(seedOf(await enterMatch('c1', 'f1'))).toBe(seed);
    expect(seedOf(await enterMatch('c1', 'f1'))).toBe(seed);
    // The server counts the result on the stored one.
    expect(seedOf(await loadKickoff('f1', 'c1'))).toBe(seed);
  });

  it('draws another seed for another start', async () => {
    const seeds = new Set<number | undefined>();
    for (let i = 0; i < 5; i += 1) {
      kickoff = null;
      seeds.add(seedOf(await startMatch(snapshotOf('f1'), undefined)));
    }
    expect(seeds.size).toBeGreaterThan(1);
  });

  it('never takes a seed that came with the fixture', async () => {
    const given = snapshotOf('f1');
    const entry = await startMatch(
      { ...given, fixture: { ...given.fixture, matchSeed: -1 } },
      undefined,
    );
    expect(seedOf(entry)).toBeGreaterThanOrEqual(0);
  });

  it('is one for two windows, with the line-up of the first', async () => {
    beforeInsert = () => {
      kickoff = {
        ...oldRow(0),
        id: 'theirs',
        snapshot: { ...snapshotOf('f1'), fixture: { id: 'f1', matchSeed: 42 } },
      };
    };
    const entry = await startMatch(snapshotOf('f1', 1), undefined);
    expect(seedOf(entry)).toBe(42);
    expect(entry.kind === 'resume' && entry.snapshot.ourXi[0]?.id).toBe('p0');
  });

  it('replaces an old copy that never went on, and only that one', async () => {
    kickoff = oldRow(0);
    const entry = await enterMatch('c1', 'f1');
    expect(entry).toEqual({ kind: 'new', replaces: 'old' });
    const seed = seedOf(await startMatch(snapshotOf('f1'), 'old'));
    // A second window that read the old copy too.
    expect(seedOf(await startMatch(snapshotOf('f1'), 'old'))).toBe(seed);
    await dropKickoff('c1', 'old');
    expect(seedOf(await enterMatch('c1', 'f1'))).toBe(seed);
  });

  it('closes the club for another match until this one is over', async () => {
    await startMatch(snapshotOf('f1'), undefined);
    expect(await openMatchOf('c1')).toBe('f1');
    expect(await enterMatch('c1', 'f2')).toEqual({ kind: 'other', fixtureId: 'f1' });
    expect(await startMatch(snapshotOf('f2'), undefined)).toEqual({
      kind: 'other',
      fixtureId: 'f1',
    });
    expect(await loadKickoff('f2', 'c1')).toEqual({ kind: 'other' });
    await clearKickoffs('c1', 'f2');
    expect(orFilter).toBe(
      'fixture_id.eq.f2,and(progress_tick.eq.0,snapshot->fixture->>matchSeed.is.null)',
    );
    fixtureStatus = 'played';
    expect(await enterMatch('c1', 'f2')).toMatchObject({ kind: 'new' });
  });

  it('does not begin when it could not be stored', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    insertFails = true;
    expect(await startMatch(snapshotOf('f1'), undefined)).toEqual({ kind: 'error' });
    expect(kickoff).toBeNull();
    log.mockRestore();
  });
});
