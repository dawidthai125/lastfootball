import type { ClubTactic } from '@/lib/tactics/club-tactic';
import { loadTacticOrDefault } from '@/lib/tactics/store';
import { createClient } from '@/lib/supabase/server';
import {
  resolveMatchBench,
  resolveStartingXi,
  SquadUnavailableError,
  type RosterPlayerSeed,
} from '@/lib/squad';
import { repairLineup } from '@/lib/squad/lineup-problem';
import type { PlayerRowDto, PlayerStatus } from '@/lib/squad/types';

const STATUSES: readonly PlayerStatus[] = ['READY', 'INJURED', 'SUSPENDED', 'TIRED', 'DEPARTED'];

function asStatus(raw: string): PlayerStatus {
  return (STATUSES as readonly string[]).includes(raw) ? (raw as PlayerStatus) : 'READY';
}

/** Starting XI and bench of a rival, only while our challenge against them is open. */
export async function loadRivalSquad(rivalClubId: string): Promise<{
  xi: readonly RosterPlayerSeed[];
  bench: readonly RosterPlayerSeed[];
  tactic: ClubTactic;
} | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('rival_match_squad', {
    p_club_id: rivalClubId,
  } as never);
  const squad = data as
    | {
        id: string;
        name: string;
        shirt_number: number;
        pos: string;
        role: string;
        starter: boolean;
        captain: boolean;
        age: number;
        skill: number;
        status: string;
        attr_attack: number;
        attr_passing: number;
        attr_defense: number;
        attr_physical: number;
        attr_goalkeeping: number;
      }[]
    | null;
  if (error || !squad || squad.length === 0) return null;

  const rows: PlayerRowDto[] = squad.map((row) => ({
    id: row.id,
    clubId: rivalClubId,
    name: row.name,
    shirtNumber: row.shirt_number,
    pos: row.pos,
    role: row.role,
    starter: row.starter,
    captain: row.captain,
    age: row.age,
    skill: row.skill,
    potential: Math.max(row.skill, 1),
    status: asStatus(row.status),
    nationality: 'POL',
    version: 1,
    departedAt: null,
    transferListedAt: null,
    academyTrack: false,
    promotedAt: null,
    groups: {
      attack: row.attr_attack,
      passing: row.attr_passing,
      defense: row.attr_defense,
      physical: row.attr_physical,
      goalkeeping: row.attr_goalkeeping,
    },
  }));

  // The rival is not here to fix an injured starter, so he is replaced for this match.
  const squadRows = repairLineup(rivalClubId, rows);
  try {
    return {
      xi: resolveStartingXi(squadRows),
      bench: resolveMatchBench(squadRows),
      tactic: await loadTacticOrDefault(rivalClubId),
    };
  } catch (problem) {
    if (problem instanceof SquadUnavailableError) return null;
    throw problem;
  }
}
