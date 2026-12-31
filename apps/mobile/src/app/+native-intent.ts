import { RETURN_URL } from '@/lib/social';

/** The way back from Apple or Google is read by the sign-in itself. It is not a screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (!path.startsWith(RETURN_URL)) return path;
  return initial ? '/' : null;
}
