import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** Fake stores and a fake database. No real purchase, no key of a real account. */
const world = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  openFor: ['all'] as string[],
  users: {} as Record<string, string>,
  google: {} as Record<string, Record<string, unknown>>,
  googleDown: false,
  acknowledged: [] as string[],
  certs: [] as unknown[],
  apple: {} as Record<string, Record<string, unknown>>,
  appleDown: false,
  rows: [] as { user: string | null; key: string; product: string; status: string }[],
}));

vi.mock('@/config/env', () => ({
  env: {
    isSupabaseConfigured: true,
    supabaseUrl: 'http://db.test',
    supabaseAnonKey: 'anon',
    supabaseServiceRoleKey: 'service',
    get appleStore() {
      return world.env.apple ?? null;
    },
    get googleStore() {
      return world.env.google ?? null;
    },
    get shopOpenFor() {
      return world.openFor;
    },
  },
}));

/** Signed texts in these tests are `environment:transaction number`. Anything else is forged. */
vi.mock('@apple/app-store-server-library', async (original) => {
  const real = await original<typeof import('@apple/app-store-server-library')>();
  class Verifier {
    constructor(
      _roots: unknown,
      _online: boolean,
      private readonly environment: string,
    ) {}
    private open(signed: string): string {
      const [environment, id] = signed.split(':');
      if (!id) throw new real.VerificationException(real.VerificationStatus.VERIFICATION_FAILURE);
      if (environment !== this.environment) {
        throw new real.VerificationException(real.VerificationStatus.INVALID_ENVIRONMENT);
      }
      return id;
    }
    async verifyAndDecodeTransaction(signed: string) {
      const id = this.open(signed);
      return { transactionId: id, originalTransactionId: id, ...world.apple[id] };
    }
    async verifyAndDecodeNotification(signed: string) {
      const id = this.open(signed);
      return id.startsWith('test')
        ? { notificationType: 'TEST' }
        : { notificationType: 'REFUND', data: { signedTransactionInfo: signed } };
    }
  }
  class Client {
    constructor(
      _key: string,
      _id: string,
      _issuer: string,
      _bundle: string,
      private readonly environment: string,
    ) {}
    async getTransactionInfo(id: string) {
      if (world.appleDown) throw new real.APIException(500);
      if (!world.apple[id]) throw new real.APIException(404);
      return { signedTransactionInfo: `${this.environment}:${id}` };
    }
  }
  return { ...real, SignedDataVerifier: Verifier, AppStoreServerAPIClient: Client };
});

import { SHOP_PRODUCTS } from '@/lib/shop/catalog';
import { POST as appleNote } from '@/app/api/v1/purchases/notifications/apple/route';
import { POST as googleNote } from '@/app/api/v1/purchases/notifications/google/route';
import { POST as verify } from '@/app/api/v1/purchases/verify/route';
import { GET as shop } from '@/app/api/v1/shop/route';
import { apiLimiter } from '@/lib/api/rate-limit';
import { forgetGoogleToken } from '@/lib/shop/google';

const ANNA = 'token-anna-000000000000';
const BOREK = 'token-borek-00000000000';
const ANNA_ID = '11111111-1111-4111-8111-111111111111';
const BOREK_ID = '22222222-2222-4222-8222-222222222222';
const BADGE = 'supporter_badge';

const push = await generateKeyPair('RS256', { extractable: true });
const service = await generateKeyPair('RS256', { extractable: true });

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** The same rules as `record_store_purchase`; the real function is checked on a real database. */
function record(p: Record<string, string | null>): string {
  const living = Object.values(world.users);
  if (p.p_account && p.p_account !== p.p_user && living.includes(p.p_account)) {
    return 'other_account';
  }
  let row = world.rows.find((r) => r.key === `${p.p_store}:${p.p_key}`);
  if (!row) {
    row = { user: p.p_user!, key: `${p.p_store}:${p.p_key}`, product: p.p_product!, status: '' };
    world.rows.push(row);
  }
  if (row.user && row.user !== p.p_user) return 'other_account';
  row.user = p.p_user!;
  row.status = p.p_status!;
  return row.status === 'active' ? 'granted' : 'refunded';
}

async function network(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.host === 'db.test') {
    if (url.pathname === '/auth/v1/user') {
      const id = world.users[request.headers.get('authorization')!.slice(7)];
      return id ? reply({ id, email: 'x@example.com' }) : reply({ msg: 'bad jwt' }, 403);
    }
    if (url.pathname === '/rest/v1/rpc/record_store_purchase') {
      return reply(record(await request.json()));
    }
    if (url.pathname === '/rest/v1/rpc/set_store_purchase_status') {
      const p = (await request.json()) as Record<string, string>;
      const row = world.rows.find((r) => r.key === `${p.p_store}:${p.p_key}`);
      if (row) row.status = p.p_status!;
      return reply(Boolean(row));
    }
    const user = url.searchParams.get('user_id')?.slice(3);
    return reply(
      world.rows
        .filter((r) => r.user === user && r.status === 'active')
        .map((r) => ({ product_id: r.product })),
    );
  }
  if (url.host === 'oauth2.googleapis.com') return reply({ access_token: 'g', expires_in: 3600 });
  if (url.pathname === '/oauth2/v3/certs') return reply({ keys: world.certs });
  if (url.host === 'androidpublisher.googleapis.com') {
    if (world.googleDown) return reply({}, 503);
    const token = url.pathname.split('/').at(-1)!;
    if (token.endsWith(':acknowledge')) {
      world.acknowledged.push(token.replace(':acknowledge', ''));
      return reply({});
    }
    return world.google[token] ? reply(world.google[token]) : reply({}, 404);
  }
  throw new Error(`unexpected call: ${url.host}`);
}

const googlePurchase = (over: Record<string, unknown> = {}) => ({
  productLineItem: [{ productId: BADGE, productOfferDetails: { refundableQuantity: 1 } }],
  purchaseStateContext: { purchaseState: 'PURCHASED' },
  purchaseCompletionTime: '2026-12-19T10:00:00Z',
  acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
  ...over,
});
const applePurchase = (over: Record<string, unknown> = {}) => ({
  productId: BADGE,
  purchaseDate: 1_797_000_000_000,
  ...over,
});

type Handler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
) => Promise<Response>;

async function call(handler: Handler, token: string | null, body?: unknown, query = '') {
  const response = await handler(
    new Request(`http://app.test/api/v1/x${query}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({}) },
  );
  const json = (await response.json()) as {
    data?: Record<string, unknown>;
    error?: { code: string; message: string };
  };
  return { status: response.status, ...json };
}

const byGoogle = (purchaseToken: string) => ({ store: 'google', purchaseToken });
const byApple = (transaction: string) => ({ store: 'apple', transaction });
const APPLE_TX = 'Production:2000000000000001';
const GOOGLE_TX = 'google-token-0001';
const owned = async (token: string) => {
  const answer = await call(shop, token);
  return (answer.data?.products as { id: string; owned: boolean }[])
    .filter((p) => p.owned)
    .map((p) => p.id);
};

async function googleMessage(
  purchaseToken: string,
  options: { email?: string; audience?: string; packageName?: string; key?: CryptoKey } = {},
) {
  const token = await new SignJWT({
    email: options.email ?? 'push@example.test',
    email_verified: true,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer('https://accounts.google.com')
    .setAudience(options.audience ?? 'https://app.test/push')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(options.key ?? push.privateKey);
  const note = {
    packageName: options.packageName ?? 'test.app',
    voidedPurchaseNotification: { purchaseToken },
  };
  const data = Buffer.from(JSON.stringify(note)).toString('base64');
  return call(googleNote, token, { message: { data } });
}

beforeAll(async () => {
  world.certs = [{ ...(await exportJWK(push.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }];
});

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(network));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  apiLimiter.clear();
  forgetGoogleToken();
  Object.assign(world, {
    env: {
      apple: { key: 'k', keyId: 'id', issuerId: 'iss', bundleId: 'test.app', appId: 1 },
      google: {
        packageName: 'test.app',
        clientEmail: 'server@example.test',
        privateKey: await exportPKCS8(service.privateKey),
        pushAudience: 'https://app.test/push',
        pushEmail: 'push@example.test',
      },
    },
    openFor: ['all'],
    users: { [ANNA]: ANNA_ID, [BOREK]: BOREK_ID },
    google: { [GOOGLE_TX]: googlePurchase({ obfuscatedExternalAccountId: ANNA_ID }) },
    apple: { '2000000000000001': applePurchase({ appAccountToken: ANNA_ID }) },
    googleDown: false,
    appleDown: false,
    acknowledged: [],
    rows: [],
  });
});

describe('purchases while the stores are not set up', () => {
  it('answers "off" and sells nothing', async () => {
    world.env = {};
    expect((await call(shop, ANNA)).data).toMatchObject({
      stores: { apple: false, google: false },
      products: [],
    });
    expect((await call(verify, ANNA, byGoogle(GOOGLE_TX))).error?.code).toBe('shop_off');
    expect((await call(verify, ANNA, byApple(APPLE_TX))).error?.code).toBe('shop_off');
    expect((await call(appleNote, null, { signedPayload: 'x'.repeat(30) })).status).toBe(503);
    expect((await googleMessage(GOOGLE_TX)).status).toBe(503);
    expect(world.rows).toEqual([]);
  });

  it('needs a signed-in player', async () => {
    expect((await call(shop, null)).status).toBe(401);
    expect((await call(verify, null, byGoogle(GOOGLE_TX))).status).toBe(401);
  });
});

describe('before the launch', () => {
  it.each([
    ['nobody is on the list', []],
    ['only another account is on the list', [BOREK_ID]],
  ])('hides the products when %s', async (_name, list) => {
    world.openFor = list;
    expect((await call(shop, ANNA)).data).toMatchObject({
      stores: { apple: false, google: false },
      products: [],
    });
    expect((await call(verify, ANNA, byGoogle(GOOGLE_TX))).error?.code).toBe('shop_off');
    expect((await call(verify, ANNA, byApple(APPLE_TX))).error?.code).toBe('shop_off');
    expect(world.rows).toEqual([]);
  });

  it('sells to a test account', async () => {
    world.openFor = [ANNA_ID];
    expect((await call(shop, ANNA)).data).toMatchObject({
      stores: { apple: true, google: true },
      products: SHOP_PRODUCTS.filter((p) => p.since === 1).map((p) => ({
        id: p.id,
        onSale: true,
        owned: false,
      })),
    });
    const newer = await call(shop, ANNA, undefined, '?catalog=2');
    expect((newer.data as { products: unknown[] }).products).toHaveLength(SHOP_PRODUCTS.length);
    expect((await call(verify, ANNA, byApple(APPLE_TX))).status).toBe(200);
  });
});

describe.each([
  ['google', byGoogle(GOOGLE_TX)],
  ['apple', byApple(APPLE_TX)],
] as const)('a purchase in %s', (store, proof) => {
  it('gives the product once, also when repeated at the same time', async () => {
    const answers = await Promise.all([1, 2, 3].map(() => call(verify, ANNA, proof)));
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200]);
    expect(world.rows).toHaveLength(1);
    expect(await owned(ANNA)).toEqual([BADGE]);
    expect(await owned(BOREK)).toEqual([]);
  });

  it('does not let another account use it', async () => {
    expect((await call(verify, BOREK, proof)).status).toBe(422);
    await call(verify, ANNA, proof);
    expect((await call(verify, BOREK, proof)).error?.message).toContain('innego konta');
    expect(await owned(BOREK)).toEqual([]);
  });

  it('can be restored on a new account after the old one was deleted', async () => {
    await call(verify, ANNA, proof);
    delete world.users[ANNA];
    world.rows[0]!.user = null;
    expect((await call(verify, BOREK, proof)).status).toBe(200);
    expect(await owned(BOREK)).toEqual([BADGE]);
  });

  it('refuses a refunded purchase, even with an old proof', async () => {
    await call(verify, ANNA, proof);
    world.google[GOOGLE_TX] = googlePurchase({
      productLineItem: [{ productId: BADGE, productOfferDetails: { refundableQuantity: 0 } }],
    });
    world.apple['2000000000000001'] = applePurchase({ revocationDate: 1_797_100_000_000 });
    expect((await call(verify, ANNA, proof)).error?.message).toContain('zwrócony');
    expect(await owned(ANNA)).toEqual([]);
  });

  it('gives nothing when the store is down, and asks to try again', async () => {
    world.googleDown = true;
    world.appleDown = true;
    expect((await call(verify, ANNA, proof)).status).toBe(503);
    expect(world.rows).toEqual([]);
  });

  it('refuses a product that the game does not sell', async () => {
    world.google[GOOGLE_TX] = googlePurchase({
      productLineItem: [{ productId: 'million_cash' }],
    });
    world.apple['2000000000000001'] = applePurchase({ productId: 'million_cash' });
    expect((await call(verify, ANNA, proof)).status).toBe(422);
    expect(world.rows).toEqual([]);
  });

  it(`refuses a made-up ${store} proof`, async () => {
    const fake = store === 'google' ? byGoogle('made-up-token') : byApple('x'.repeat(40));
    expect((await call(verify, ANNA, fake)).status).toBe(422);
    expect(world.rows).toEqual([]);
  });
});

describe('Google', () => {
  it('confirms the purchase to Google once', async () => {
    await call(verify, ANNA, byGoogle(GOOGLE_TX));
    expect(world.acknowledged).toEqual([GOOGLE_TX]);
    world.google[GOOGLE_TX] = googlePurchase({
      acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
    });
    await call(verify, ANNA, byGoogle(GOOGLE_TX));
    expect(world.acknowledged).toEqual([GOOGLE_TX]);
  });

  it('waits for a payment that is not finished', async () => {
    world.google[GOOGLE_TX] = googlePurchase({
      purchaseStateContext: { purchaseState: 'PENDING' },
      productLineItem: [{ productId: BADGE }],
    });
    expect((await call(verify, ANNA, byGoogle(GOOGLE_TX))).status).toBe(409);
    expect(world.rows).toEqual([]);
    expect(world.acknowledged).toEqual([]);
  });

  it('takes the product back after a refund message', async () => {
    await call(verify, ANNA, byGoogle(GOOGLE_TX));
    world.google[GOOGLE_TX] = googlePurchase({
      purchaseStateContext: { purchaseState: 'CANCELLED' },
    });
    expect((await googleMessage(GOOGLE_TX)).status).toBe(200);
    expect(await owned(ANNA)).toEqual([]);
  });

  it('does not believe the message alone, and ignores strangers', async () => {
    await call(verify, ANNA, byGoogle(GOOGLE_TX));
    // The store still says "purchased".
    expect((await googleMessage(GOOGLE_TX)).status).toBe(200);
    const other = await generateKeyPair('RS256');
    expect((await googleMessage(GOOGLE_TX, { key: other.privateKey })).status).toBe(401);
    expect((await googleMessage(GOOGLE_TX, { email: 'obcy@example.test' })).status).toBe(401);
    expect((await googleMessage(GOOGLE_TX, { audience: 'https://inny.test' })).status).toBe(401);
    expect((await call(googleNote, null, { message: { data: 'e30=' } })).status).toBe(401);
    expect((await googleMessage(GOOGLE_TX, { packageName: 'inna.app' })).status).toBe(200);
    expect(await owned(ANNA)).toEqual([BADGE]);
  });

  it('asks Google to repeat a message when the store is down', async () => {
    world.googleDown = true;
    expect((await googleMessage(GOOGLE_TX)).status).toBe(503);
  });
});

describe('Apple', () => {
  it('accepts a sandbox purchase, which App Review needs', async () => {
    const answer = await call(verify, ANNA, byApple('Sandbox:2000000000000001'));
    expect(answer.status).toBe(200);
  });

  it('follows a refund and a refund taken back', async () => {
    await call(verify, ANNA, byApple(APPLE_TX));
    world.apple['2000000000000001'] = applePurchase({ revocationDate: 1_797_100_000_000 });
    expect((await call(appleNote, null, { signedPayload: APPLE_TX })).status).toBe(200);
    expect(await owned(ANNA)).toEqual([]);
    world.apple['2000000000000001'] = applePurchase();
    await call(appleNote, null, { signedPayload: APPLE_TX });
    expect(await owned(ANNA)).toEqual([BADGE]);
  });

  it('answers a test message and refuses a forged one', async () => {
    const test = await call(appleNote, null, { signedPayload: 'Sandbox:test-000000000000' });
    expect(test.status).toBe(200);
    const forged = await call(appleNote, null, { signedPayload: 'x'.repeat(40) });
    expect(forged.status).toBe(401);
  });
});
