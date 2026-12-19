import { AsyncLocalStorage } from 'node:async_hooks';

import type { UserResponse } from '@supabase/supabase-js';

/**
 * The signed-in user of one /api/v1 request (D168). `createClient()` reads it, so pages, server
 * actions and the app share the same rules. Pages and actions never have one: they use cookies.
 */
export type ApiSession = {
  readonly accessToken: string;
  /** One check with the auth server per request, shared by every helper that asks. */
  user?: Promise<UserResponse>;
};

const storage = new AsyncLocalStorage<ApiSession>();

export function runWithApiSession<T>(accessToken: string, work: () => Promise<T>): Promise<T> {
  return storage.run({ accessToken }, work);
}

export function currentApiSession(): ApiSession | null {
  return storage.getStore() ?? null;
}
