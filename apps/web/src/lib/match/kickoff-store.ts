import { parseManagerLog, type ManagerLogEntry } from '@/lib/match/manager-commands';
import {
  hasMatchSeed,
  KICKOFF_VALID_MS,
  readKickoffSnapshot,
  type KickoffSnapshot,
} from '@/lib/match/kickoff-snapshot';
import { newMatchSeed } from '@/lib/match/new-match-seed';
import { tryAdminClient } from '@/lib/supabase/admin';

// Not a 'use server' module on purpose: it takes a club id. Callers authorise the owner first.

type OpenRow = {
  readonly id: string;
  readonly fixture_id: string;
  readonly started_at: string;
  readonly snapshot: unknown;
  readonly progress_tick: number;
  readonly manager_log: unknown;
};

async function readOpenRow(clubId: string): Promise<OpenRow | null | 'error'> {
  const admin = tryAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from('match_kickoffs' as never)
    .select('id, fixture_id, started_at, snapshot, progress_tick, manager_log')
    .eq('club_id', clubId)
    .maybeSingle();
  return error ? 'error' : (data as OpenRow | null);
}

/** The line-up is closed: the match went on, or its seed was already given out. */
function isStarted(row: OpenRow): boolean {
  return row.progress_tick > 0 || hasMatchSeed(row.snapshot);
}

function storedLog(raw: unknown): readonly ManagerLogEntry[] {
  return parseManagerLog(JSON.stringify(raw ?? [])) ?? [];
}

export type MatchEntry =
  /** `replaces` = a copy nobody can go on with. */
  | { readonly kind: 'new'; readonly replaces?: string }
  | {
      readonly kind: 'resume';
      readonly snapshot: KickoffSnapshot;
      readonly tick: number;
      readonly log: readonly ManagerLogEntry[];
    }
  /** Another match of the club went on and is not finished. */
  | { readonly kind: 'other'; readonly fixtureId: string }
  | { readonly kind: 'error' };

/**
 * What entering this match means (D150). A match that went on is never started again, also when
 * one of its players left the club meanwhile (D164).
 */
export async function enterMatch(clubId: string, fixtureId: string): Promise<MatchEntry> {
  const row = await readOpenRow(clubId);
  if (row === 'error') return { kind: 'error' };
  if (!row) return { kind: 'new' };
  if (!isStarted(row)) return { kind: 'new', replaces: row.id };
  const admin = tryAdminClient();
  if (row.fixture_id !== fixtureId) {
    const other = await admin
      ?.from('fixtures')
      .select('status')
      .eq('id', row.fixture_id)
      .eq('club_id', clubId)
      .maybeSingle();
    if (other?.error) return { kind: 'error' };
    return other?.data?.status === 'upcoming'
      ? { kind: 'other', fixtureId: row.fixture_id }
      : { kind: 'new', replaces: row.id };
  }
  const snapshot = readKickoffSnapshot(row.snapshot, fixtureId, clubId);
  if (!snapshot) {
    // Nobody can finish it, so it must not stand in the way of a new start.
    return { kind: 'new', replaces: row.id };
  }
  // The six hours count from the last entry, so a returning player can finish.
  const touched = await admin
    ?.from('match_kickoffs' as never)
    .update({ started_at: new Date().toISOString() } as never)
    .eq('club_id', clubId)
    .eq('fixture_id', fixtureId);
  if (touched?.error) return { kind: 'error' };
  return { kind: 'resume', snapshot, tick: row.progress_tick, log: storedLog(row.manager_log) };
}

/** By its id: a match started meanwhile in another window has a new one and stays. */
export async function dropKickoff(clubId: string, id: string): Promise<boolean> {
  const admin = tryAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from('match_kickoffs' as never)
    .delete()
    .eq('club_id', clubId)
    .eq('id', id);
  return !error;
}

/**
 * Starts a match: closes the line-up and draws the seed, once. One open match per club, so of two
 * windows opened together one starts it and the other gets the same match. The client never names
 * a copy, so it cannot choose between starts or opt out.
 */
export async function startMatch(
  snapshot: KickoffSnapshot,
  replaces: string | undefined,
): Promise<MatchEntry> {
  const admin = tryAdminClient();
  if (!admin) return { kind: 'error' };
  const clubId = snapshot.club.id;
  if (replaces && !(await dropKickoff(clubId, replaces))) return { kind: 'error' };
  const { error } = await admin.from('match_kickoffs' as never).insert({
    club_id: clubId,
    fixture_id: snapshot.fixture.id,
    snapshot: { ...snapshot, fixture: { ...snapshot.fixture, matchSeed: newMatchSeed() } },
  } as never);
  if (error && error.code !== '23505') {
    console.error('startMatch failed', { fixtureId: snapshot.fixture.id, code: error.code });
    return { kind: 'error' };
  }
  // Always read back: what is played is what is stored.
  return enterMatch(clubId, snapshot.fixture.id);
}

/** Open match that went on, or none. `unknown` = a read failed: whoever asks must not act. */
export async function openMatchOf(clubId: string): Promise<string | null> {
  const row = await readOpenRow(clubId);
  if (row === 'error') return 'unknown';
  if (!row || !isStarted(row)) return null;
  const { data, error } =
    (await tryAdminClient()
      ?.from('fixtures')
      .select('status')
      .eq('id', row.fixture_id)
      .eq('club_id', clubId)
      .maybeSingle()) ?? {};
  if (error) return 'unknown';
  return data?.status === 'upcoming' ? row.fixture_id : null;
}

export const OPEN_MATCH_ERROR = 'Masz rozpoczęty mecz. Dokończ go najpierw.';
export const OPEN_MATCH_PLAYER_ERROR =
  'Ten zawodnik gra w rozpoczętym meczu. Najpierw dokończ mecz.';

/** A sale to the AI or a returned loan waits for the end of his match. */
export async function playsInOpenMatch(clubId: string, playerId: string): Promise<boolean> {
  const row = await readOpenRow(clubId);
  if (row === 'error') return true;
  if (!row) return false;
  const snapshot = readKickoffSnapshot(row.snapshot, row.fixture_id, clubId);
  if (![...(snapshot?.ourXi ?? []), ...(snapshot?.ourBench ?? [])].some((p) => p.id === playerId)) {
    return false;
  }
  const open = await openMatchOf(clubId);
  return open === row.fixture_id || open === 'unknown';
}

/** False when the copy is gone, another window is further, or an old decision was changed. */
export async function saveMatchProgress(
  clubId: string,
  fixtureId: string,
  tick: number,
  log: readonly ManagerLogEntry[],
): Promise<boolean> {
  const { data, error } =
    (await tryAdminClient()?.rpc(
      'save_match_progress' as never,
      { p_club_id: clubId, p_fixture_id: fixtureId, p_tick: tick, p_log: log } as never,
    )) ?? {};
  return !error && (data as unknown) === true;
}

export type KickoffLookup =
  | {
      readonly kind: 'found';
      readonly snapshot: KickoffSnapshot;
      readonly tick: number;
      readonly log: readonly ManagerLogEntry[];
    }
  /** Never stored, or another match was opened since: the stored squad counts. */
  | { readonly kind: 'none' }
  /** Another match went on meanwhile. It has to be finished first. */
  | { readonly kind: 'other' }
  | { readonly kind: 'expired' }
  | { readonly kind: 'error' };

export async function loadKickoff(
  fixtureId: string,
  clubId: string,
  now: Date = new Date(),
): Promise<KickoffLookup> {
  const row = await readOpenRow(clubId);
  if (row === 'error') return { kind: 'error' };
  if (!row) return { kind: 'none' };
  if (row.fixture_id !== fixtureId) return { kind: isStarted(row) ? 'other' : 'none' };
  if (now.getTime() - Date.parse(row.started_at) > KICKOFF_VALID_MS) return { kind: 'expired' };
  const snapshot = readKickoffSnapshot(row.snapshot, fixtureId, clubId);
  return snapshot
    ? {
        kind: 'found',
        snapshot,
        tick: row.progress_tick,
        log: storedLog(row.manager_log),
      }
    : { kind: 'error' };
}

/** The settled match is over. A start of another match survives when its line-up is closed. */
export async function clearKickoffs(clubId: string, fixtureId: string): Promise<void> {
  await tryAdminClient()
    ?.from('match_kickoffs' as never)
    .delete()
    .eq('club_id', clubId)
    .or(`fixture_id.eq.${fixtureId},and(progress_tick.eq.0,snapshot->fixture->>matchSeed.is.null)`);
}
