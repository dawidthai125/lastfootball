'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';

const DISMISSED = 'lf-install-dismissed';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/** Is it a phone browser that cannot offer the install prompt itself (Safari on iOS)? */
export function needsManualInstall(userAgent: string): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) && !/CriOS|FxiOS|EdgiOS/.test(userAgent);
}

/** Offers to install the game like an app (D167). Hidden once installed or dismissed. */
export function InstallHint() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [manual, setManual] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const installed =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED) === '1';
    } catch {
      dismissed = false;
    }
    if (installed || dismissed) return;
    if (needsManualInstall(navigator.userAgent)) {
      setManual(true);
      setHidden(false);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (hidden || (!event && !manual)) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED, '1');
    } catch {
      // The hint just comes back next time.
    }
    setHidden(true);
  }

  async function install() {
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') setHidden(true);
    setEvent(null);
  }

  return (
    <Panel title="Zainstaluj jak aplikację" className="mt-3">
      <p style={{ margin: '0 0 var(--lf-space-2)' }}>
        {event
          ? 'Ikona na ekranie głównym i gra w osobnym oknie, bez paska przeglądarki.'
          : 'W Safari: Udostępnij, potem „Dodaj do ekranu początkowego”.'}
      </p>
      {event ? (
        <Button variant="primary" size="md" onClick={() => void install()}>
          Zainstaluj
        </Button>
      ) : null}{' '}
      <Button variant="ghost" size="md" onClick={dismiss}>
        Nie teraz
      </Button>
    </Panel>
  );
}
