import type { FormationCode, Lineup, MatchState, PitchRole } from '../../match/domain';
import {
  assignPlayersToSlots,
  createMatchTactics,
  FORMATION_CODES,
  formationByCode,
  orderPlayersByRole,
} from '../../match/domain';
import { applySubstitution, freshBench } from '../../match/engine/substitution';
import type { CommandHandler, CommandValidator, ValidationError } from '../types';

import type {
  ChangeFormationCommand,
  ChangeTacticsCommand,
  SetMentalityCommand,
  SetPlayerInstructionCommand,
  SetPressingCommand,
  SetTempoCommand,
  SetWidthCommand,
  SubstitutePlayerCommand,
  TeamTalkCommand,
  TeamTalkTone,
} from './tactical-commands';

const requireMatchState: CommandValidator = (_command, ctx) => {
  if (!ctx.getMatchState()) {
    return [
      {
        code: 'NO_MATCH_STATE',
        message: 'MatchState is not bound',
      },
    ];
  }
  return [];
};

function requireNotFinished(command: { type: string }, ctx: Parameters<CommandValidator>[1]) {
  const errors: ValidationError[] = [];
  if (ctx.world.match.status === 'finished') {
    errors.push({
      code: 'MATCH_FINISHED',
      message: `Cannot apply ${command.type} — match already finished`,
    });
  }
  return errors;
}

function requireOwningSide(
  command: { type: string; payload?: { side?: 'home' | 'away' } },
  ctx: Parameters<CommandValidator>[1],
) {
  const side = command.payload?.side;
  if (!side) return [];
  const owner = ctx.getMatchState()?.tacticsSide ?? 'home';
  if (side === owner) return [];
  return [
    {
      code: 'TACTICS_SIDE',
      message: `Cannot apply ${command.type} for ${side} — tactics belong to ${owner}`,
    },
  ];
}

function patchTactics(state: MatchState, patch: Partial<MatchState['tactics']>): MatchState {
  return Object.freeze({
    ...state,
    tactics: createMatchTactics({
      ...state.tactics,
      ...patch,
      playerInstructions: {
        ...state.tactics.playerInstructions,
        ...(patch.playerInstructions ?? {}),
      },
    }),
  });
}

export const changeTacticsHandler: CommandHandler<ChangeTacticsCommand> = {
  type: 'ChangeTactics',
  validate(command, ctx) {
    return [...requireMatchState(command, ctx), ...requireNotFinished(command, ctx)];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const p = command.payload ?? {};
    const next = patchTactics(state, {
      mentality: p.mentality ?? state.tactics.mentality,
      pressing: p.pressing ?? state.tactics.pressing,
      tempo: p.tempo ?? state.tactics.tempo,
      width: p.width ?? state.tactics.width,
      styleLabel: p.styleLabel ?? state.tactics.styleLabel,
    });
    ctx.setMatchState(next);
    ctx.recordEvent('SYSTEM', {
      kind: 'tactics_change',
      commandId: command.id,
      tactics: next.tactics,
    });
  },
};

export const setPressingHandler: CommandHandler<SetPressingCommand> = {
  type: 'SetPressing',
  validate(command, ctx) {
    return [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const value = command.payload!.value;
    ctx.setMatchState(patchTactics(state, { pressing: value }));
    ctx.recordEvent('SYSTEM', {
      kind: 'pressing',
      value,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const setTempoHandler: CommandHandler<SetTempoCommand> = {
  type: 'SetTempo',
  validate(command, ctx) {
    return [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const value = command.payload!.value;
    ctx.setMatchState(patchTactics(state, { tempo: value }));
    ctx.recordEvent('SYSTEM', {
      kind: 'tempo',
      value,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const setWidthHandler: CommandHandler<SetWidthCommand> = {
  type: 'SetWidth',
  validate(command, ctx) {
    return [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const value = command.payload!.value;
    ctx.setMatchState(patchTactics(state, { width: value }));
    ctx.recordEvent('SYSTEM', {
      kind: 'width',
      value,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const setMentalityHandler: CommandHandler<SetMentalityCommand> = {
  type: 'SetMentality',
  validate(command, ctx) {
    return [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const value = command.payload!.value;
    ctx.setMatchState(patchTactics(state, { mentality: value }));
    ctx.recordEvent('SYSTEM', {
      kind: 'mentality',
      value,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const setPlayerInstructionHandler: CommandHandler<SetPlayerInstructionCommand> = {
  type: 'SetPlayerInstruction',
  validate(command, ctx) {
    return [...requireMatchState(command, ctx), ...requireNotFinished(command, ctx)];
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const { playerId, instruction } = command.payload!;
    ctx.setMatchState(
      patchTactics(state, {
        playerInstructions: {
          ...state.tactics.playerInstructions,
          [playerId]: instruction,
        },
      }),
    );
    ctx.recordEvent('SYSTEM', {
      kind: 'player_instruction',
      playerId,
      instruction,
      commandId: command.id,
    });
  },
};

function lineupWithFormation(
  lineup: Lineup,
  formationCode: FormationCode,
  roster: readonly { id: string; preferredRole: PitchRole }[],
  order: typeof orderPlayersByRole,
): Lineup {
  const formation = formationByCode(formationCode);
  const byId = new Map(roster.map((player) => [player.id, player.preferredRole]));
  const current = [...lineup.slots].sort((a, b) => a.slotIndex - b.slotIndex);
  const ordered = order(
    current.map((slot) => ({
      id: slot.playerId,
      role: byId.get(slot.playerId) ?? slot.role,
    })),
    formationCode,
  );
  // Men down: the open places are up front, the back line stays whole.
  const slots = formation.slots.slice(0, ordered.length).map((slot, index) =>
    Object.freeze({
      slotIndex: slot.slotIndex,
      role: slot.role,
      playerId: ordered[index]!.id,
    }),
  );
  return Object.freeze({
    ...lineup,
    formationCode,
    formation,
    slots: Object.freeze(slots),
  });
}

export const changeFormationHandler: CommandHandler<ChangeFormationCommand> = {
  type: 'ChangeFormation',
  validate(command, ctx) {
    const errors = [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
    const code = command.payload?.formationCode;
    if (!code || !(FORMATION_CODES as readonly string[]).includes(code)) {
      errors.push({
        code: 'UNKNOWN_FORMATION',
        message: `Formation must be one of ${FORMATION_CODES.join(', ')}`,
        field: 'payload.formationCode',
      });
    }
    return errors;
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const { side } = command.payload!;
    const formationCode = command.payload!.formationCode as FormationCode;
    const lineup = side === 'home' ? state.homeLineup : state.awayLineup;
    const nextLineup = lineupWithFormation(
      lineup,
      formationCode,
      state.players,
      state.rules?.depth ? assignPlayersToSlots : orderPlayersByRole,
    );
    const withLineup = Object.freeze({
      ...state,
      homeLineup: side === 'home' ? nextLineup : state.homeLineup,
      awayLineup: side === 'away' ? nextLineup : state.awayLineup,
    });
    const next =
      side === withLineup.tacticsSide ? patchTactics(withLineup, { formationCode }) : withLineup;
    ctx.setMatchState(next);
    ctx.recordEvent('FORMATION_CHANGE', {
      side,
      formationCode,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

/** Morale points by the score of the speaking side: behind, level, ahead. */
const TALK_POINTS: Readonly<Record<TeamTalkTone, readonly [number, number, number]>> = {
  praise: [-9, 4, 12],
  demand: [12, 6, -6],
  calm: [5, 5, 5],
};

/** The words still count this long after the break. */
const TALK_UNTIL_MINUTE = 60;

export const teamTalkHandler: CommandHandler<TeamTalkCommand> = {
  type: 'TeamTalk',
  validate(command, ctx) {
    const errors = [
      ...requireMatchState(command, ctx),
      ...requireNotFinished(command, ctx),
      ...requireOwningSide(command, ctx),
    ];
    const state = ctx.getMatchState();
    const payload = command.payload;
    if (!state) return errors;
    if (!payload || !Object.hasOwn(TALK_POINTS, payload.tone)) {
      errors.push({ code: 'UNKNOWN_TONE', message: 'Unknown tone', field: 'payload.tone' });
      return errors;
    }
    const open =
      state.phase === 'HALF_TIME' ||
      (state.phase === 'SECOND_HALF' && state.clock.displayMinute < TALK_UNTIL_MINUTE);
    if (!open) errors.push({ code: 'TALK_CLOSED', message: 'The talk belongs to the break' });
    if (state.teamTalks?.[payload.side] !== undefined) {
      errors.push({ code: 'TALK_DONE', message: 'The manager has already spoken' });
    }
    return errors;
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const { side, tone } = command.payload!;
    const lead = (state.score.home - state.score.away) * (side === 'home' ? 1 : -1);
    const points = TALK_POINTS[tone][lead < 0 ? 0 : lead === 0 ? 1 : 2];
    ctx.setMatchState(
      Object.freeze({
        ...state,
        teamTalks: Object.freeze({ ...state.teamTalks, [side]: points }),
      }),
    );
    ctx.recordEvent('SYSTEM', {
      kind: 'team_talk',
      side,
      tone,
      points,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const substitutePlayerHandler: CommandHandler<SubstitutePlayerCommand> = {
  type: 'SubstitutePlayer',
  validate(command, ctx) {
    const errors = [...requireMatchState(command, ctx), ...requireNotFinished(command, ctx)];
    const state = ctx.getMatchState();
    const p = command.payload;
    if (!state || !p) return errors;

    const lineup = p.side === 'home' ? state.homeLineup : state.awayLineup;
    const bench = p.side === 'home' ? state.homeBench : state.awayBench;
    const outOnPitch = lineup.slots.some((s) => s.playerId === p.playerOutId);
    const inOnBench = bench.playerIds.includes(p.playerInId);
    if (!outOnPitch) {
      errors.push({
        code: 'PLAYER_NOT_ON_PITCH',
        message: 'playerOutId must be in the starting lineup',
        field: 'payload.playerOutId',
      });
    }
    if (!inOnBench) {
      errors.push({
        code: 'PLAYER_NOT_ON_BENCH',
        message: 'playerInId must be on the bench',
        field: 'payload.playerInId',
      });
    } else if (state.rules && !freshBench(state, p.side).includes(p.playerInId)) {
      errors.push({
        code: 'PLAYER_LEFT_PITCH',
        message: 'A player who left the pitch cannot return',
        field: 'payload.playerInId',
      });
    }
    return errors;
  },
  execute(command, ctx) {
    const state = ctx.getMatchState()!;
    const { side, playerOutId, playerInId } = command.payload!;
    const next = applySubstitution(state, {
      id: `sub-${command.id}`,
      side,
      playerOutId,
      playerInId,
      tick: command.tick,
      reason: 'tactical',
    });
    ctx.setMatchState(next);
    ctx.recordEvent('SUBSTITUTION', {
      side,
      playerOutId,
      playerInId,
      commandId: command.id,
      minute: state.clock.displayMinute,
    });
  },
};

export const TACTICAL_COMMAND_HANDLERS = [
  changeTacticsHandler,
  setPressingHandler,
  setTempoHandler,
  setWidthHandler,
  setMentalityHandler,
  setPlayerInstructionHandler,
  changeFormationHandler,
  teamTalkHandler,
  substitutePlayerHandler,
] as const;
