import { describe, expect, it } from 'vitest';

import { createRateLimiter } from '@/lib/api/rate-limit';

const RULE = { limit: 2, windowMs: 10_000 };

describe('api rate limit', () => {
  it('refuses after the limit and says how long to wait', () => {
    const limiter = createRateLimiter();
    expect(limiter.take('a', RULE, 0)).toBeNull();
    expect(limiter.take('a', RULE, 4_000)).toBeNull();
    expect(limiter.take('a', RULE, 5_000)).toBe(5);
    expect(limiter.take('b', RULE, 5_000)).toBeNull();
  });

  it('opens again when the oldest call leaves the window, without counting refusals', () => {
    const limiter = createRateLimiter();
    limiter.take('a', RULE, 0);
    limiter.take('a', RULE, 1_000);
    for (let at = 2_000; at < 10_000; at += 1_000) limiter.take('a', RULE, at);
    expect(limiter.take('a', RULE, 10_001)).toBeNull();
  });

  it('keeps its memory bounded and drops the keys unused for longest', () => {
    const limiter = createRateLimiter(2);
    limiter.take('old', RULE, 0);
    limiter.take('old', RULE, 0);
    limiter.take('b', RULE, 1);
    limiter.take('c', RULE, 2);
    expect(limiter.take('b', RULE, 3)).toBeNull();
    expect(limiter.take('old', RULE, 4)).toBeNull();
  });
});
