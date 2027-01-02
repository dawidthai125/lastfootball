import { APP_STORES, type AppStore } from '@/lib/app-stores';

import './store-links.css';

/** Links to the phone app. `only` leaves the one store that fits the phone. */
export function StoreLinks({ only, className = '' }: { only?: AppStore; className?: string }) {
  const stores: readonly AppStore[] = only ? [only] : ['google', 'apple'];
  return (
    <div className={['lf-stores', className].filter(Boolean).join(' ')}>
      {stores.map((id) => (
        <a
          key={id}
          className="lf-stores__link"
          href={APP_STORES[id].href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="lf-stores__hint">Pobierz z</span>
          {APP_STORES[id].label}
        </a>
      ))}
    </div>
  );
}
