import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useIsFocused } from 'expo-router';

import { createApi, messageOf } from './api';
import { API_URL } from './config';
import { sessionStore } from './session-store';
import { askProvider } from './social';
import type { Club, Me, SocialProvider } from './types';

let signedOut: () => void = () => undefined;
export const api = createApi({
  baseUrl: API_URL,
  store: sessionStore,
  onSignedOut: () => signedOut(),
});

type Game = {
  readonly status: 'starting' | 'signed_out' | 'signed_in';
  readonly me: Me | null;
  readonly error: string | null;
  /** Reads the account and the club again: after a match, a training, a new club. */
  readonly refresh: () => Promise<void>;
  readonly signIn: (email: string, password: string) => Promise<void>;
  /** Nothing happens when the player closes the window of Apple or Google. */
  readonly signInWith: (provider: SocialProvider) => Promise<void>;
};

const GameContext = createContext<Game | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Game['status']>('starting');
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const epoch = api.epoch();
    setError(null);
    try {
      const next = await api.get<Me>('/me');
      if (epoch === api.epoch()) setMe(next);
    } catch (problem) {
      if (epoch === api.epoch()) setError(messageOf(problem));
    }
  }, []);

  useEffect(() => {
    signedOut = () => {
      setMe(null);
      setError(null);
      setStatus('signed_out');
    };
    void api.restore().then((found) => {
      setStatus(found ? 'signed_in' : 'signed_out');
      if (found) void refresh();
    });
    return () => {
      signedOut = () => undefined;
    };
  }, [refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await api.signIn(email, password);
      setStatus('signed_in');
      await refresh();
    },
    [refresh],
  );

  const signInWith = useCallback(
    async (provider: SocialProvider) => {
      const proof = await askProvider(provider, 'login');
      if (!proof) return;
      await api.signInWithProof(proof);
      setStatus('signed_in');
      await refresh();
    },
    [refresh],
  );

  const value = useMemo(
    () => ({ status, me, error, refresh, signIn, signInWith }),
    [status, me, error, refresh, signIn, signInWith],
  );
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('GameProvider is missing');
  return game;
}

/** For screens that open only when the club exists. During sign-out it is gone for a moment. */
export function useClub(): Club | null {
  return useGame().me?.club ?? null;
}

/**
 * Runs each time the screen comes to the front. Unlike `useFocusEffect` it reads the focus of this
 * render: on iOS that one missed a screen opened by a change of the account step.
 */
export function useOnFront(run: () => unknown) {
  const front = useIsFocused();
  useEffect(() => {
    if (front) run();
  }, [front, run]);
}

/** Loads data each time the screen comes to the front. Old data stays visible meanwhile. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const last = useRef(0);

  const reload = useCallback(async () => {
    const turn = ++last.current;
    setLoading(true);
    try {
      const next = await api.get<T>(path);
      if (turn !== last.current) return;
      setData(next);
      setError(null);
    } catch (problem) {
      if (turn === last.current) setError(messageOf(problem));
    } finally {
      if (turn === last.current) setLoading(false);
    }
  }, [path]);

  useOnFront(reload);

  return { data, error, loading, reload };
}

/** Runs one action at a time and keeps its error for the screen. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const run = useCallback(async (work: () => Promise<void>) => {
    // State comes a moment late: a double tap must not send the same thing twice.
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}
