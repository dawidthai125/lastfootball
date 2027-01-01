export type RateRule = { readonly limit: number; readonly windowMs: number };

const MINUTE = 60_000;

export const API_LIMITS = {
  /** Every call from one address, before anything is read. */
  address: { limit: 300, windowMs: 5 * MINUTE },
  /** Sign-in, site and app together (login-throttle.ts). All three share one window. */
  loginAddress: { limit: 60, windowMs: 15 * MINUTE },
  /** One address guessing one account. */
  loginPair: { limit: 8, windowMs: 15 * MINUTE },
  /** Many addresses guessing one account. High, so nobody locks another player out easily. */
  loginAccount: { limit: 40, windowMs: 15 * MINUTE },
  refresh: { limit: 30, windowMs: 5 * MINUTE },
  read: { limit: 120, windowMs: MINUTE },
  write: { limit: 20, windowMs: MINUTE },
  /** A match led from the phone: orders and how far it is. */
  live: { limit: 40, windowMs: MINUTE },
  deleteAccount: { limit: 5, windowMs: 15 * MINUTE },
} as const satisfies Record<string, RateRule>;

const MAX_KEYS = 20_000;

/**
 * Sliding window in the memory of the one web process. A restart clears it, and a second
 * process would need a shared store.
 */
export function createRateLimiter(maxKeys = MAX_KEYS) {
  const hits = new Map<string, { times: number[]; windowMs: number }>();

  return {
    /** Seconds to wait, or null when the call may go on. A refused call is not counted. */
    take(key: string, rule: RateRule, now = Date.now()): number | null {
      const times = (hits.get(key)?.times ?? []).filter((at) => at > now - rule.windowMs);
      hits.delete(key);
      hits.set(key, { times, windowMs: rule.windowMs });
      if (times.length >= rule.limit) {
        return Math.max(1, Math.ceil((times[0]! + rule.windowMs - now) / 1000));
      }
      times.push(now);
      if (hits.size > maxKeys) {
        for (const [other, entry] of hits) {
          if ((entry.times.at(-1) ?? 0) <= now - entry.windowMs) hits.delete(other);
        }
        // Still full: the keys used longest ago go first.
        for (const other of hits.keys()) {
          if (hits.size <= maxKeys) break;
          hits.delete(other);
        }
      }
      return null;
    },
    clear: () => hits.clear(),
  };
}

export const apiLimiter = createRateLimiter();
