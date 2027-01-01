import { describe, expect, it } from 'vitest';

import {
  assignPlayersToSlots,
  createBench,
  createKickoffCommand,
  createLineup,
  createMatch,
  createPlayer,
  createTeamTalkCommand,
  DEFAULT_PLAYER_SKILLS,
  FORMATION_CODES,
  formationByCode,
  PLAYER_DUTIES,
  positionLoss,
  type FormationCode,
  type MatchInput,
  type PitchRole,
} from '../index';

import { buildMatchAiContext } from './context';
import { decideAction } from './decide';

const ids = (side: string) => Array.from({ length: 11 }, (_, n) => `${side}-${n}`);

function config(
  over: Partial<MatchInput> = {},
  shape: FormationCode = '4-4-2',
  natural?: readonly PitchRole[],
): MatchInput {
  const team = (side: 'home' | 'away', code: FormationCode) =>
    formationByCode(code).slots.map((slot, n) =>
      createPlayer({
        id: `${side}-${n}`,
        teamId: side,
        side,
        name: `${side} ${n}`,
        shirtNumber: n + 1,
        preferredRole: side === 'home' && natural ? natural[n]! : slot.role,
        skills: DEFAULT_PLAYER_SKILLS,
      }),
    );
  return {
    seed: 7,
    homeTeamId: 'home',
    awayTeamId: 'away',
    homeLineup: createLineup({ side: 'home', formationCode: shape, playerIds: ids('home') }),
    awayLineup: createLineup({ side: 'away', formationCode: '4-4-2', playerIds: ids('away') }),
    homeBench: createBench('home', []),
    awayBench: createBench('away', []),
    players: [...team('home', shape), ...team('away', '4-4-2')],
    rules: { autoSides: ['away'], depth: true },
    settings: { halfDurationMs: 45_000, halfTimeDurationMs: 3_000 },
    ...over,
  };
}

const contextOf = (input: MatchInput) => buildMatchAiContext(createMatch(input).getMatchState());

describe('tactical depth', () => {
  it('has eleven different places with one goalkeeper in every shape', () => {
    for (const code of FORMATION_CODES) {
      const { slots } = formationByCode(code);
      expect(slots.map((s) => s.slotIndex)).toEqual(Array.from({ length: 11 }, (_, n) => n));
      expect(slots.filter((s) => s.role === 'GK')).toHaveLength(1);
      expect(new Set(slots.map((s) => `${s.anchor.x}:${s.anchor.y}`)).size).toBe(11);
      const lines = code.split('-').reduce((sum, n) => sum + Number(n), 0);
      expect(lines).toBe(10);
    }
  });

  it('costs ability to play out of position, only with depth', () => {
    const wrong: PitchRole[] = ['GK', 'ST', 'ST', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'CB', 'CB'];
    const right = contextOf(config()).home.strength;
    expect(contextOf(config({}, '4-4-2', wrong)).home.strength).toBeLessThan(right);
    const flat = { rules: { autoSides: ['away' as const] } };
    expect(contextOf(config(flat, '4-4-2', wrong)).home.strength).toBe(right);
  });

  it('puts players where they lose the least', () => {
    const roles: PitchRole[] = ['CB', 'GK', 'RB', 'CB', 'LB', 'RM', 'CM', 'CM', 'LM', 'ST', 'ST'];
    for (const code of FORMATION_CODES) {
      const ordered = assignPlayersToSlots(
        roles.map((role) => ({ role })),
        code,
      );
      expect(ordered).toHaveLength(11);
      expect(ordered[0]!.role).toBe('GK');
      const loss = formationByCode(code).slots.reduce(
        (sum, slot, n) => sum + positionLoss(slot.role, ordered[n]!.role),
        0,
      );
      expect(loss).toBeLessThan(0.35);
    }
  });

  it('gives the other side its own tactics', () => {
    const rival = { rivalTactics: { mentality: 70, pressing: 60 } };
    const context = contextOf(config(rival));
    expect(context.away.tactics.mentality).toBe(70);
    expect(context.home.tactics.mentality).toBe(50);
    expect(decideAction(context, 'home').attackChance).toBeGreaterThan(
      decideAction(contextOf(config()), 'home').attackChance,
    );
  });

  it('works every duty from its own place and no other', () => {
    const duty = (playerId: string, id: string) =>
      contextOf(config({ duties: { [playerId]: id } }));
    const none = contextOf(config()).home.edges!;
    expect(duty('home-9', 'st-box').home.edges!.finish).toBeGreaterThan(none.finish);
    expect(duty('home-2', 'cb-stop').home.edges!.risk).toBeLessThan(none.risk);
    expect(duty('home-2', 'st-box').home.edges).toEqual(none);
    expect(duty('home-2', 'toString').home.edges).toEqual(none);
    for (const { effect } of Object.values(PLAYER_DUTIES)) {
      const e = { attack: 0, finish: 0, hold: 0, risk: 0, ...effect };
      // No duty is free: each one takes something away.
      expect(e.attack < 0 || e.finish < 0 || e.hold < 0 || e.risk > 0).toBe(true);
    }
  });

  it('takes one half-time talk, in the break, by the score', () => {
    const session = createMatch(config());
    session.start();
    session.step();
    session.dispatch(createKickoffCommand({ tick: session.context().tick, source: 'system' }));
    const talk = () =>
      session.dispatch(
        createTeamTalkCommand({ tick: session.context().tick, side: 'home', tone: 'calm' }),
      ).ok;
    expect(talk()).toBe(false);
    for (let n = 0; n < 4000 && session.getMatchState().phase !== 'HALF_TIME'; n += 1) {
      session.step();
    }
    const before = buildMatchAiContext(session.getMatchState()).home.morale;
    expect(talk()).toBe(true);
    expect(buildMatchAiContext(session.getMatchState()).home.morale).toBe(before + 5);
    expect(talk()).toBe(false);
  });

  it('keeps goals in range for every pair of shapes', () => {
    const rate = (code: FormationCode) => {
      const context = contextOf(config({}, code));
      const of = (side: 'home' | 'away') => {
        const d = decideAction(context, side);
        return d.attackChance * d.shotChance * d.onTargetChance * d.goalChance;
      };
      return of('home') / of('away');
    };
    const base = rate('4-4-2');
    for (const code of FORMATION_CODES) {
      expect(rate(code) / base).toBeGreaterThan(0.93);
      expect(rate(code) / base).toBeLessThan(1.07);
    }
  });
});
