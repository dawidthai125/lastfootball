import { tryAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { env } from '@/config/env';
import { isCupFinal } from '@/lib/cup/matchdays';
import { mapFixtureRow } from '@/lib/fixtures/map-fixture';
import { humanRoundFromFixture, humanSeasonFromFixture } from '@/lib/league/human-league';
import type { FixtureDto, FixtureRow } from '@/lib/fixtures/types';
import { clampStyle } from '@/lib/training/style';

async function withChallengeNames(clubId: string, fixtures: FixtureDto[]): Promise<FixtureDto[]> {
  if (!fixtures.some((fixture) => fixture.competition === 'challenge')) return fixtures;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('rival_challenges')
    .select('fixture_id, rival_name, rival_short')
    .eq('challenger_club_id', clubId);
  if (error || !data) return fixtures;
  const rows = data as unknown as {
    fixture_id: string | null;
    rival_name: string;
    rival_short: string;
  }[];
  const names = new Map(
    rows.flatMap((row) =>
      row.fixture_id
        ? [[row.fixture_id, { name: row.rival_name, shortName: row.rival_short }] as const]
        : [],
    ),
  );
  return fixtures.map((fixture) => {
    const rival = names.get(fixture.id);
    if (!rival) return fixture;
    return {
      ...fixture,
      opponent: { id: fixture.opponentClubId, name: rival.name, shortName: rival.shortName },
    };
  });
}

/**
 * Shared matches are read by the server only. The fixtures come from the player's own session, so
 * a human fixture in the list proves that the club is theirs.
 */
async function withHumanNames(clubId: string, fixtures: FixtureDto[]): Promise<FixtureDto[]> {
  if (!fixtures.some((fixture) => fixture.competition === 'human')) return fixtures;
  const admin = tryAdminClient();
  if (!admin) return fixtures;
  const { data, error } = await admin
    .from('human_broadcasts')
    .select(
      'season, matchday, home_id, away_id, home_name, away_name, home_short, away_short, seed',
    )
    .or(`home_id.eq.${clubId},away_id.eq.${clubId}`);
  if (error || !data) return fixtures;
  const rows = data as {
    season: number;
    matchday: number;
    home_id: string;
    away_id: string;
    home_name: string;
    away_name: string;
    home_short: string;
    away_short: string;
    seed: string;
  }[];
  return fixtures.map((fixture) => {
    if (fixture.competition !== 'human') return fixture;
    const round = humanRoundFromFixture(fixture.matchday);
    const row = rows.find(
      (item) => item.matchday === round && item.season === humanSeasonFromFixture(fixture.matchday),
    );
    if (!row) return fixture;
    const home = row.home_id === clubId;
    return {
      ...fixture,
      sharedSeed: Number(row.seed),
      opponent: {
        id: fixture.opponentClubId,
        name: home ? row.away_name : row.home_name,
        shortName: home ? row.away_short : row.home_short,
      },
    };
  });
}

const FIXTURE_SELECT =
  'id, club_id, matchday, competition, opponent_club_id, is_home, status, home_score, away_score, played_at, created_at, match_note';

const CLUB_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function homeClubId(viewerClubId: string, fixture: FixtureDto): string | null {
  const id = fixture.isHome ? viewerClubId : fixture.opponentClubId;
  return CLUB_UUID.test(id) ? id : null;
}

/** Home pitch and stands for the match ground. A missing column leaves fixtures unchanged. */
async function attachHomeGround(
  viewerClubId: string,
  fixtures: FixtureDto[],
): Promise<FixtureDto[]> {
  const ids = [
    ...new Set(
      fixtures
        .map((fixture) => homeClubId(viewerClubId, fixture))
        .filter((id): id is string => id != null),
    ),
  ];
  if (ids.length === 0) return fixtures;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('clubs')
    .select('id, pitch_level, stands_level')
    .in('id', ids);
  if (error || !data) return fixtures;
  const levels = new Map(
    (data as { id: string; pitch_level: number; stands_level: number }[]).map((row) => [
      row.id,
      {
        pitch: Math.max(0, Math.min(3, Math.trunc(row.pitch_level ?? 0))),
        stands: Math.max(0, Math.min(3, Math.trunc(row.stands_level ?? 0))),
      },
    ]),
  );
  // Separate read: a missing mood must not hide the pitch, which the match uses.
  const mood = await supabase.from('clubs').select('id, fan_mood').in('id', ids);
  const moods =
    mood.error || !mood.data
      ? new Map<string, number>()
      : new Map(
          (mood.data as { id: string; fan_mood: number }[]).map((row) => [row.id, row.fan_mood]),
        );
  return fixtures.map((fixture) => {
    const id = homeClubId(viewerClubId, fixture);
    const ground = id ? levels.get(id) : undefined;
    if (!id || !ground) return fixture;
    return {
      ...fixture,
      // The cup final is on neutral ground (GDD 11.7).
      homePitchLevel: isCupFinal(fixture) ? 0 : ground.pitch,
      homeStandsLevel: ground.stands,
      homeFanMood: moods.get(id),
    };
  });
}

/** Pressing habit. A missing column leaves the fixture unchanged. */
async function attachClubStyle(
  viewerClubId: string,
  fixtures: FixtureDto[],
): Promise<FixtureDto[]> {
  const ids = [
    ...new Set(
      [
        ...fixtures.map((fixture) => homeClubId(viewerClubId, fixture)),
        CLUB_UUID.test(viewerClubId) ? viewerClubId : null,
      ].filter((id): id is string => id != null),
    ),
  ];
  if (ids.length === 0) return fixtures;
  const supabase = await createClient();
  const { data, error } = await supabase.from('clubs').select('id, style_pressing').in('id', ids);
  if (error || !data) return fixtures;
  const points = new Map(
    (data as { id: string; style_pressing: number }[]).map((row) => [
      row.id,
      clampStyle(row.style_pressing ?? 0),
    ]),
  );
  const tempo = await supabase.from('clubs').select('id, style_tempo').in('id', ids);
  const tempoPoints =
    tempo.error || !tempo.data
      ? new Map<string, number>()
      : new Map(
          (tempo.data as { id: string; style_tempo: number }[]).map((row) => [
            row.id,
            clampStyle(row.style_tempo ?? 0),
          ]),
        );
  const width = await supabase.from('clubs').select('id, style_width').in('id', ids);
  const widthPoints =
    width.error || !width.data
      ? new Map<string, number>()
      : new Map(
          (width.data as { id: string; style_width: number }[]).map((row) => [
            row.id,
            clampStyle(row.style_width ?? 0),
          ]),
        );
  const press = await supabase.from('clubs').select('id, press_line, press_shape').in('id', ids);
  const lines =
    press.error || !press.data
      ? new Map<string, string>()
      : new Map(
          (press.data as { id: string; press_line: string }[]).map((row) => [
            row.id,
            row.press_line === 'high' || row.press_line === 'low' ? row.press_line : 'mid',
          ]),
        );
  const shapes =
    press.error || !press.data
      ? new Map<string, string>()
      : new Map(
          (
            press.data as {
              id: string;
              press_shape: string | null;
            }[]
          ).map((row) => [
            row.id,
            row.press_shape === 'left_high' ||
            row.press_shape === 'right_high' ||
            row.press_shape === 'split'
              ? row.press_shape
              : 'flat',
          ]),
        );
  return fixtures.map((fixture) => {
    const homeId = homeClubId(viewerClubId, fixture);
    return {
      ...fixture,
      homeStylePressing: homeId ? (points.get(homeId) ?? 0) : 0,
      viewerStylePressing: points.get(viewerClubId) ?? 0,
      homeStyleTempo: homeId ? (tempoPoints.get(homeId) ?? 0) : 0,
      viewerStyleTempo: tempoPoints.get(viewerClubId) ?? 0,
      homeStyleWidth: homeId ? (widthPoints.get(homeId) ?? 0) : 0,
      viewerStyleWidth: widthPoints.get(viewerClubId) ?? 0,
      homePressLine: homeId ? (lines.get(homeId) ?? 'mid') : 'mid',
      viewerPressLine: lines.get(viewerClubId) ?? 'mid',
      homePressShape: homeId ? (shapes.get(homeId) ?? 'flat') : 'flat',
      viewerPressShape: shapes.get(viewerClubId) ?? 'flat',
    };
  });
}

async function withGround(viewerClubId: string, fixtures: FixtureDto[]): Promise<FixtureDto[]> {
  return attachClubStyle(viewerClubId, await attachHomeGround(viewerClubId, fixtures));
}

export async function listClubFixtures(clubId: string): Promise<FixtureDto[]> {
  if (!env.isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('fixtures')
    .select(FIXTURE_SELECT)
    .eq('club_id', clubId)
    .order('matchday', { ascending: true });

  if (error || !data) return [];
  return withGround(
    clubId,
    await withHumanNames(
      clubId,
      await withChallengeNames(clubId, (data as FixtureRow[]).map(mapFixtureRow)),
    ),
  );
}

export async function getFixtureByIdForClub(
  clubId: string,
  fixtureId: string,
): Promise<FixtureDto | null> {
  if (!env.isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('fixtures')
    .select(FIXTURE_SELECT)
    .eq('club_id', clubId)
    .eq('id', fixtureId)
    .maybeSingle();

  if (error || !data) return null;
  const [dto] = await withGround(
    clubId,
    await withHumanNames(
      clubId,
      await withChallengeNames(clubId, [mapFixtureRow(data as FixtureRow)]),
    ),
  );
  return dto ?? null;
}

/** Sole resolver for Hub / Primary CTA next match. */
export async function getNextFixture(clubId: string): Promise<FixtureDto | null> {
  if (!env.isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('fixtures')
    .select(FIXTURE_SELECT)
    .eq('club_id', clubId)
    .eq('competition', 'league')
    .eq('status', 'upcoming')
    .order('matchday', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const [dto] = await withGround(clubId, [mapFixtureRow(data as FixtureRow)]);
  return dto ?? null;
}

export async function getLastPlayedFixture(clubId: string): Promise<FixtureDto | null> {
  if (!env.isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('fixtures')
    .select(FIXTURE_SELECT)
    .eq('club_id', clubId)
    .eq('competition', 'league')
    .eq('status', 'played')
    .order('matchday', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const [dto] = await withGround(clubId, [mapFixtureRow(data as FixtureRow)]);
  return dto ?? null;
}
