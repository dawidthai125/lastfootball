import type { Session } from './types';

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** 0 when no answer came. */
    readonly status: number,
  ) {
    super(message);
  }
}

export type SessionStore = {
  load(): Promise<Session | null>;
  save(session: Session | null): Promise<void>;
};

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
type Options = {
  readonly body?: unknown;
  /** Playing a match takes the server longer than other calls. */
  readonly timeoutMs?: number;
  /** Refuse when another account signed in since `epoch()` was read. */
  readonly epoch?: number;
};

type Config = {
  readonly baseUrl: string;
  readonly store: SessionStore;
  readonly onSignedOut: () => void;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

const TIMEOUT_MS = 20_000;
/** Refresh a little early, so a token does not end on the way to the server. */
const EARLY_SECONDS = 60;

const signedOutError = () => new ApiError('unauthorized', 'Zaloguj się ponownie.', 401);

/**
 * The only way the app talks to the game. Sends the session, renews it once for all waiting
 * calls, and forgets it only when the server refuses it, never because of a bad connection.
 */
export function createApi(config: Config) {
  const doFetch = config.fetch ?? fetch;
  const now = config.now ?? Date.now;
  let session: Session | null = null;
  /** Grows with every sign-in and sign-out, so a late answer cannot revive an old session. */
  let epoch = 0;
  let renewing: Promise<void> | null = null;
  /** Writes one after another: the last one decided must be the last one on the disk. */
  let writes: Promise<unknown> = Promise.resolve();

  function setSession(next: Session | null): Promise<void> {
    session = next;
    const write = writes.then(() => config.store.save(next));
    writes = write.catch(() => undefined);
    return write;
  }

  async function send<T>(
    method: Method,
    path: string,
    token: string | null,
    { body, timeoutMs = TIMEOUT_MS }: Options,
  ): Promise<T> {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), timeoutMs);
    try {
      const response = await doFetch(`${config.baseUrl}/api/v1${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        // The session goes in the header only.
        credentials: 'omit',
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: abort.signal,
      });
      const answer = (await response.json().catch(() => null)) as {
        data?: T;
        error?: { code?: string; message?: string };
      } | null;
      if (response.ok && answer && answer.data !== undefined) return answer.data;
      throw new ApiError(
        answer?.error?.code ?? 'server_error',
        answer?.error?.message ?? 'Coś poszło nie tak. Spróbuj ponownie.',
        response.status,
      );
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('offline', 'Brak połączenia z serwerem. Sprawdź internet.', 0);
    } finally {
      clearTimeout(timer);
    }
  }

  async function forget(): Promise<void> {
    epoch += 1;
    await setSession(null).catch(() => undefined);
    config.onSignedOut();
  }

  function renew(): Promise<void> {
    renewing ??= (async () => {
      const before = epoch;
      const refreshToken = session?.refreshToken;
      if (!refreshToken) throw signedOutError();
      try {
        const answer = await send<{ session: Session }>('POST', '/auth/refresh', null, {
          body: { refreshToken },
        });
        if (before !== epoch) throw signedOutError();
        // A failed write must not end a session that works; the next renewal writes again.
        await setSession(answer.session).catch(() => undefined);
      } catch (error) {
        if (before === epoch && error instanceof ApiError && error.status === 401) await forget();
        throw error;
      }
    })().finally(() => {
      renewing = null;
    });
    return renewing;
  }

  async function start(path: string, body: unknown): Promise<void> {
    const answer = await send<{ session: Session }>('POST', path, null, { body });
    epoch += 1;
    await setSession(answer.session);
  }

  async function call<T>(method: Method, path: string, options: Options = {}): Promise<T> {
    const started = options.epoch ?? epoch;
    const token = () => {
      if (!session || started !== epoch) throw signedOutError();
      return session.accessToken;
    };
    token();
    if (session && session.expiresAt - EARLY_SECONDS <= now() / 1000) await renew();
    const used = token();
    try {
      return await send<T>(method, path, used, options);
    } catch (error) {
      // 401 comes before any work on the server, so the same call may go again.
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      if (token() === used) await renew();
      return send<T>(method, path, token(), options);
    }
  }

  return {
    epoch: () => epoch,
    async restore(): Promise<boolean> {
      session = await config.store.load().catch(() => null);
      return session !== null;
    },
    signIn: (email: string, password: string) => start('/auth/login', { email, password }),
    /** After Apple or Google: the one-time code from the browser. */
    signInWithProof: (proof: { readonly code: string; readonly verifier: string }) =>
      start('/auth/social', proof),
    /** The phone forgets the session at once, also when the server cannot be told. */
    async signOut(): Promise<void> {
      const token = session?.accessToken;
      await forget();
      if (token) await send('POST', '/auth/logout', token, {}).catch(() => undefined);
    },
    /** After the account is gone there is nothing to tell the server. */
    forget,
    get: <T>(path: string) => call<T>('GET', path),
    post: <T>(path: string, body: unknown = {}, options: Omit<Options, 'body'> = {}) =>
      call<T>('POST', path, { ...options, body }),
    put: <T>(path: string, body: unknown) => call<T>('PUT', path, { body }),
    del: <T>(path: string, body: unknown = {}) => call<T>('DELETE', path, { body }),
  };
}

export type Api = ReturnType<typeof createApi>;

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Coś poszło nie tak. Spróbuj ponownie.';
}
