import type { ActionName } from '@/lib/api/action-names';
import type { ClubDto } from '@/lib/club/types';
import type { createClient } from '@/lib/supabase/server';

/**
 * A screen of the phone described by the server: what to show and what can be done there.
 * The phone has one page that draws every panel, so a new rule needs no new app version.
 */
export type PanelAction = {
  readonly label: string;
  readonly name: ActionName;
  readonly fields: Readonly<Record<string, string>>;
  readonly kind?: 'primary' | 'secondary' | 'danger';
  readonly disabled?: boolean;
  /** Asked before it is done. */
  readonly confirm?: string;
  /** A number the manager types in. */
  readonly ask?: {
    readonly field: string;
    readonly label: string;
    readonly initial: string;
    readonly hint?: string;
  };
};

export type PanelItem = {
  readonly id: string;
  readonly title: string;
  readonly detail?: string;
  readonly badge?: string;
  /** Opens the card of an own player. */
  readonly playerId?: string;
  /** Opens a page of the app. Older versions of the app skip it. */
  readonly page?: 'match' | 'training' | 'academy';
  readonly actions?: readonly PanelAction[];
};

export type PanelSection = {
  readonly title?: string;
  readonly text?: string;
  readonly facts?: readonly (readonly [label: string, value: string])[];
  readonly bars?: readonly { readonly label: string; readonly value: number }[];
  readonly items?: readonly PanelItem[];
  readonly actions?: readonly PanelAction[];
  /** Shown instead of an empty list. */
  readonly empty?: string;
  /** Opens the share sheet of the phone. Older versions of the app skip it. */
  readonly share?: { readonly label: string; readonly message: string; readonly url: string };
};

export type Panel = {
  readonly title: string;
  readonly note?: string;
  readonly sections: readonly PanelSection[];
};

export type PanelCall = {
  readonly club: ClubDto;
  readonly supabase: Awaited<ReturnType<typeof createClient>>;
  readonly hidden: ReadonlySet<string>;
  readonly query: URLSearchParams;
};

/** A sentence when the panel cannot be shown now. */
export type PanelLoader = (call: PanelCall) => Promise<Panel | { readonly block: string }>;
