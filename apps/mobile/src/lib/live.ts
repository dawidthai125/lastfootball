import type { Live, LiveEvent, LiveStats } from './types';

const HEAD = 4;
/** Last item whose tick is not later than `tick`. The list is in order of time. */
function at<T extends { readonly t: number }>(list: readonly T[], tick: number): T | null {
  let found: T | null = null;
  for (const item of list) {
    if (item.t > tick) break;
    found = item;
  }
  return found;
}

export type Spot = { readonly x: number; readonly y: number };

/** Where everybody stands in a frame: index of the player → place, in parts of the pitch. */
export function spotsOf(frame: readonly number[]): ReadonlyMap<number, Spot> {
  const spots = new Map<number, Spot>();
  for (let n = HEAD; n + 2 < frame.length; n += 3) {
    spots.set(frame[n]!, { x: frame[n + 1]! / 1000, y: frame[n + 2]! / 1000 });
  }
  return spots;
}

export const ballOf = (frame: readonly number[]): Spot => ({
  x: (frame[2] ?? 500) / 1000,
  y: (frame[3] ?? 500) / 1000,
});

export const tickOf = (frame: readonly number[] | undefined): number => frame?.[0] ?? 0;
export const minuteOf = (frame: readonly number[] | undefined): number =>
  Math.floor((frame?.[1] ?? 0) / 10);

/** Newest first. */
export function feedAt(live: Live, tick: number): readonly LiveEvent[] {
  return live.events.filter((event) => event.t <= tick).reverse();
}

export function scoreAt(live: Live, tick: number): { home: number; away: number } {
  if (tick >= live.endTick) return live.score;
  const last = at(live.events, tick);
  return last ? { home: last.home, away: last.away } : { home: 0, away: 0 };
}

export const periodAt = (live: Live, tick: number): string => at(live.periods, tick)?.label ?? '';
export const statsAt = (live: Live, tick: number): LiveStats | null =>
  at(live.stats, tick) ?? live.stats[0] ?? null;

/** The frame at which the break starts, or -1 when it has passed or there is none. */
export function breakFrame(live: Live): number {
  const start = live.periods.find((period) => period.label === 'Przerwa');
  return start ? live.frames.findIndex((frame) => tickOf(frame) >= start.t) : -1;
}

/** Talk to the team once: from the break to the 60th minute. */
export function canTalk(live: Live, frame: readonly number[] | undefined): boolean {
  const start = live.periods.find((period) => period.label === 'Przerwa');
  return (
    start !== undefined &&
    tickOf(frame) >= start.t &&
    minuteOf(frame) < 60 &&
    !live.log.some((entry) => entry.c.startsWith('talk-'))
  );
}

export type OnList = Live['players'][number] & { readonly energy: number | null };

/** Who can leave the pitch and who can come on. A player who was taken off does not return. */
export function substitutes(live: Live, frame: readonly number[]) {
  const energy = new Map(statsAt(live, tickOf(frame))?.energy ?? []);
  const on = spotsOf(frame);
  const used = new Set(live.log.flatMap((entry) => (entry.c === 'sub' ? [entry.o, entry.i] : [])));
  const out: OnList[] = [];
  const bench: OnList[] = [];
  live.players.forEach((player, index) => {
    if (player.side !== live.side) return;
    const item = { ...player, energy: energy.get(index) ?? null };
    if (on.has(index)) out.push(item);
    else if (player.bench && !used.has(player.id)) bench.push(item);
  });
  const left = live.subLimit - live.log.filter((entry) => entry.c === 'sub').length;
  return { out, bench, left: Math.max(0, left) };
}
