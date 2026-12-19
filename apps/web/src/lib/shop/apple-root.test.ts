import { createHash, X509Certificate } from 'node:crypto';

import {
  Environment,
  SignedDataVerifier,
  VerificationException,
} from '@apple/app-store-server-library';
import { SignJWT, generateKeyPair } from 'jose';
import { expect, it } from 'vitest';

import { APPLE_ROOT_G3 } from '@/lib/shop/apple-root';

it('holds the genuine Apple root certificate', () => {
  expect(createHash('sha256').update(APPLE_ROOT_G3).digest('hex')).toBe(
    '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179',
  );
  expect(new X509Certificate(APPLE_ROOT_G3).subject).toContain('Apple Root CA - G3');
});

it('the real verifier refuses a text signed by somebody else', async () => {
  const { privateKey } = await generateKeyPair('ES256');
  const root = APPLE_ROOT_G3.toString('base64');
  const forged = await new SignJWT({ transactionId: '1', bundleId: 'test.app' })
    .setProtectedHeader({ alg: 'ES256', x5c: [root, root, root] })
    .sign(privateKey);
  const verifier = new SignedDataVerifier([APPLE_ROOT_G3], false, Environment.SANDBOX, 'test.app');
  await expect(verifier.verifyAndDecodeTransaction(forged)).rejects.toBeInstanceOf(
    VerificationException,
  );
});
