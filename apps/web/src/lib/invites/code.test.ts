import { describe, expect, it } from 'vitest';

import { INVITE_LIMIT, inviteLimitReached, isInviteCode, newInviteCode } from './code';

describe('invitations', () => {
  it('allows 20 friends per club and no more (D166)', () => {
    expect(INVITE_LIMIT).toBe(20);
    expect(inviteLimitReached(19)).toBe(false);
    expect(inviteLimitReached(20)).toBe(true);
  });

  it('makes codes that pass its own check, and refuses odd ones', () => {
    expect(isInviteCode(newInviteCode())).toBe(true);
    expect(isInviteCode('short')).toBe(false);
    expect(isInviteCode('x'.repeat(30))).toBe(false);
    expect(isInviteCode("a'; drop table x;--")).toBe(false);
  });
});
