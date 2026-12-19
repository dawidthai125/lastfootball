import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api';

import { confirmPurchase } from './confirm';

const google = { store: 'google', purchaseToken: 'token-123' } as const;
const failing = (code: string, status: number) => () =>
  Promise.reject(new ApiError(code, 'Powód', status));

describe('purchase check', () => {
  it('sends each store its own proof and grants only after the server agrees', async () => {
    const send = vi.fn().mockResolvedValue({ owned: true });
    expect(await confirmPurchase(send, google)).toMatchObject({ status: 'entitled' });
    await confirmPurchase(send, { store: 'apple', purchaseToken: 'jws' });
    expect(send.mock.calls.map(([body]) => body)).toEqual([
      { store: 'google', purchaseToken: 'token-123' },
      { store: 'apple', transaction: 'jws' },
    ]);
  });

  it('ends the purchase only on a clear refusal', async () => {
    expect(await confirmPurchase(failing('rejected', 422), google)).toEqual({
      status: 'invalid',
      reason: 'Powód',
    });
    expect(await confirmPurchase(failing('conflict', 409), google)).toEqual({
      status: 'store_pending',
    });
  });

  it.each([
    ['offline', 0],
    ['unauthorized', 401],
    ['rate_limited', 429],
    ['shop_off', 503],
    ['unavailable', 503],
    ['server_error', 500],
  ])('keeps the purchase open after %s', async (code, status) => {
    expect(await confirmPurchase(failing(code, status), google)).toMatchObject({
      status: 'verification_delayed',
    });
  });
});
