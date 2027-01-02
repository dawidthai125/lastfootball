'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { StoreLinks } from '@/components/shop/StoreLinks';
import { phoneStore, type AppStore } from '@/lib/app-stores';

const DISMISSED = 'lf-install-dismissed';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/**
 * Phones get the store app, computers the browser install (D167, D180).
 * Hidden once installed or dismissed.
 */
export function InstallHint() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [store, setStore] = useState<AppStore | null>(null);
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
    const phone = phoneStore(navigator.userAgent);
    if (phone) {
      setStore(phone);
      setHidden(false);
      return;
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

  if (hidden || (!event && !store)) return null;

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
    <Panel title={store ? 'Graj w aplikacji' : 'Zainstaluj jak aplikację'} className="mt-3">
      <p style={{ margin: '0 0 var(--lf-space-2)' }}>
        {store
          ? 'Ten sam klub i to samo konto, w aplikacji na telefon.'
          : 'Ikona na pulpicie i gra w osobnym oknie, bez paska przeglądarki.'}
      </p>
      {store ? <StoreLinks only={store} className="mb-2" /> : null}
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
