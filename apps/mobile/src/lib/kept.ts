import { useCallback, useState } from 'react';

/**
 * Typed text that outlives its screen, in memory only: never on the device, gone with the app.
 * Android builds every screen again when the text size changes in the system settings.
 * Not for passwords.
 */
const kept = new Map<string, string>();

export function keep(key: string, text: string): void {
  if (text) kept.set(key, text);
  else kept.delete(key);
}

export function keptText(key: string): string {
  return kept.get(key) ?? '';
}

/** Like `useState('')`, but a rebuilt screen starts with the text typed before. */
export function useKept(key: string) {
  const [text, setText] = useState(() => keptText(key));
  const change = useCallback(
    (next: string) => {
      keep(key, next);
      setText(next);
    },
    [key],
  );
  return [text, change] as const;
}
