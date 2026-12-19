import {
  APIException,
  AppStoreServerAPIClient,
  Environment,
  type JWSTransactionDecodedPayload,
  SignedDataVerifier,
  VerificationException,
  VerificationStatus,
} from '@apple/app-store-server-library';

import { env } from '@/config/env';
import { APPLE_ROOT_G3 } from '@/lib/shop/apple-root';
import { accountIdOf, type StoreAnswer } from '@/lib/shop/types';

type Settings = NonNullable<typeof env.appleStore>;
type Refusal = 'invalid' | 'unavailable';

const ENVIRONMENTS = [Environment.PRODUCTION, Environment.SANDBOX] as const;

function verifierFor(settings: Settings, environment: Environment): SignedDataVerifier {
  return new SignedDataVerifier(
    [APPLE_ROOT_G3],
    true,
    environment,
    settings.bundleId,
    environment === Environment.PRODUCTION ? settings.appId : undefined,
  );
}

/** Reads signed data from Apple. App Review buys in the sandbox, so both worlds are checked. */
async function readSigned<T>(
  settings: Settings,
  read: (verifier: SignedDataVerifier) => Promise<T>,
): Promise<{ value: T; environment: Environment } | Refusal> {
  let refusal: Refusal = 'invalid';
  for (const environment of ENVIRONMENTS) {
    try {
      return { value: await read(verifierFor(settings, environment)), environment };
    } catch (error) {
      if (!(error instanceof VerificationException)) throw error;
      if (error.status === VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) {
        refusal = 'unavailable';
      }
    }
  }
  return refusal;
}

function toPurchase(payload: JWSTransactionDecodedPayload, environment: Environment): StoreAnswer {
  const key = payload.originalTransactionId;
  if (!key || !payload.productId || !payload.purchaseDate) return 'invalid';
  return {
    store: 'apple',
    key,
    productId: payload.productId,
    environment: environment === Environment.PRODUCTION ? 'production' : 'sandbox',
    accountId: accountIdOf(payload.appAccountToken),
    purchasedAt: new Date(payload.purchaseDate).toISOString(),
    status: payload.revocationDate ? 'refunded' : 'active',
  };
}

/**
 * The signed text proves the purchase existed, but an old copy does not show a later refund.
 * So its number is looked up at Apple, and that answer counts.
 */
export async function readAppleTransaction(signed: string): Promise<StoreAnswer> {
  const settings = env.appleStore;
  if (!settings) return 'unavailable';
  const claim = await readSigned(settings, (v) => v.verifyAndDecodeTransaction(signed));
  if (typeof claim === 'string') return claim;
  const id = claim.value.transactionId;
  if (!id) return 'invalid';

  const client = new AppStoreServerAPIClient(
    settings.key,
    settings.keyId,
    settings.issuerId,
    settings.bundleId,
    claim.environment,
  );
  let current: string | undefined;
  try {
    current = (await client.getTransactionInfo(id)).signedTransactionInfo;
  } catch (error) {
    return error instanceof APIException && error.httpStatusCode === 404
      ? 'invalid'
      : 'unavailable';
  }
  if (!current) return 'unavailable';
  try {
    const verifier = verifierFor(settings, claim.environment);
    return toPurchase(await verifier.verifyAndDecodeTransaction(current), claim.environment);
  } catch {
    return 'unavailable';
  }
}

/** A message from Apple. `ignored`: genuine, but not about one purchase (for example a test). */
export async function readAppleNotification(signed: string): Promise<StoreAnswer | 'ignored'> {
  const settings = env.appleStore;
  if (!settings) return 'unavailable';
  const note = await readSigned(settings, (v) => v.verifyAndDecodeNotification(signed));
  if (typeof note === 'string') return note;
  const transaction = note.value.data?.signedTransactionInfo;
  return transaction ? readAppleTransaction(transaction) : 'ignored';
}
