/** Answers of `/api/v1`. The server owns the shapes: `apps/web/src/lib/api/view.ts`. */

export type Session = {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** Seconds since 1970. */
  readonly expiresAt: number;
};

export type Club = {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly crestTemplateId: string;
  /** Drawn crest of the pack. Null = one of the crests in the app. */
  readonly crestSvg: string | null;
  readonly kitSvg: string;
  readonly kitPattern: string;
  readonly cashBalance: number;
  readonly seasonNumber: number;
  readonly seasonPhase: 'in_season' | 'offseason';
  readonly leagueLabel: string;
};

export type SocialProvider = 'apple' | 'google';

export type Me = {
  readonly email: string | null;
  readonly emailConfirmed: boolean;
  /** Can confirm the deletion of the account instead of the password. */
  readonly linked: readonly SocialProvider[];
  readonly matchesBlocked: boolean;
  readonly step: 'create_club' | 'first_match' | 'ready';
  readonly club: Club | null;
};

export type ClubOptions = {
  readonly colors: readonly {
    readonly id: string;
    readonly label: string;
    readonly primary: string;
    readonly secondary: string;
  }[];
  readonly crests: readonly { readonly id: string; readonly label: string }[];
};

export type Player = {
  readonly id: string;
  readonly name: string;
  readonly shirtNumber: number;
  readonly position: string;
  readonly age: number;
  readonly skill: number;
  readonly form: number;
  readonly energy: number;
  readonly status: 'READY' | 'INJURED' | 'SUSPENDED' | 'TIRED' | 'DEPARTED';
  readonly injuryMatches: number;
  readonly suspensionMatches: number;
  readonly onLoan: boolean;
  readonly starter: boolean;
  readonly captain: boolean;
  readonly morale: number | null;
};

export type Squad = { readonly players: readonly Player[]; readonly lineupProblem: string | null };

export type Match = {
  readonly id: string;
  readonly round: string;
  readonly competitionLabel: string;
  readonly opponent: {
    readonly name: string;
    readonly shortName: string;
    /** Only for a club of another player: it can be reported and hidden. */
    readonly playerClubId: string | null;
    readonly hidden: boolean;
  };
  readonly isHome: boolean;
  readonly stadium: string;
  readonly status: string;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly note: string | null;
};

export type Matches = {
  readonly matches: readonly Match[];
  readonly nextMatchId: string | null;
  readonly nextMatchBlock: string | null;
};

export type HiddenClubs = {
  readonly clubs: readonly { readonly id: string; readonly name: string }[];
};

export type PlayResult = {
  readonly score: { readonly home: number; readonly away: number } | null;
  readonly isHome?: boolean;
};

export type TableRow = {
  readonly position: number;
  readonly name: string;
  readonly played: number;
  readonly goalDifference: number;
  readonly points: number;
  readonly isMine: boolean;
};

export type Table = {
  readonly leagueLabel: string;
  readonly seasonLabel: string;
  readonly rows: readonly TableRow[];
};

export type Choice = { readonly id: string; readonly label: string; readonly description: string };

export type Training = {
  readonly canTrain: boolean;
  readonly lockReason: 'not_unlocked' | 'already_trained_today' | 'squad_unavailable' | null;
  readonly playedCount: number;
  readonly playedRequired: number;
  readonly readiness: {
    readonly ready: number;
    readonly tired: number;
    readonly injured: number;
    readonly suspended: number;
  };
  readonly focuses: readonly Choice[];
  readonly intensities: readonly Choice[];
  readonly defaults: { readonly focusId: string; readonly intensityId: string };
};

export type Shop = {
  readonly stores: { readonly apple: boolean; readonly google: boolean };
  readonly accountToken: string;
  readonly products: readonly {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly onSale: boolean;
    readonly owned: boolean;
  }[];
};

/** A screen described by the server: `apps/web/src/lib/api/panels/types.ts`. */
export type PanelAction = {
  readonly label: string;
  readonly name: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly kind?: 'primary' | 'secondary' | 'danger';
  readonly disabled?: boolean;
  readonly confirm?: string;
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
  readonly playerId?: string;
  readonly page?: string;
  readonly actions?: readonly PanelAction[];
};

export type PanelSection = {
  readonly title?: string;
  readonly text?: string;
  readonly facts?: readonly (readonly [label: string, value: string])[];
  readonly bars?: readonly { readonly label: string; readonly value: number }[];
  readonly items?: readonly PanelItem[];
  readonly actions?: readonly PanelAction[];
  readonly empty?: string;
  readonly share?: { readonly label: string; readonly message: string; readonly url: string };
};

export type Panel = {
  readonly title: string;
  readonly note?: string;
  readonly sections: readonly PanelSection[];
};

export type ActionAnswer = {
  readonly message: string;
  readonly next: { readonly text: string; readonly actions: readonly PanelAction[] } | null;
};

export type Tactic = {
  readonly formation: string;
  readonly mentality: number;
  /** Player id → duty id. */
  readonly roles: Readonly<Record<string, string>>;
};

export type Slot = {
  readonly playerId: string;
  readonly role: string;
  readonly label: string;
  /** Percent of the pitch; the own goal is at the bottom. */
  readonly left: number;
  readonly top: number;
  readonly outOfPosition: boolean;
};

export type Tactics = {
  readonly current: Tactic;
  readonly saved: readonly { readonly name: string; readonly tactic: Tactic }[];
  readonly slots: number;
  readonly nameMax: number;
  readonly mentalities: readonly { readonly value: number; readonly label: string }[];
  readonly duties: readonly {
    readonly id: string;
    readonly name: string;
    readonly note: string;
    readonly roles: readonly string[];
  }[];
  readonly starters: readonly {
    readonly id: string;
    readonly name: string;
    readonly number: number;
  }[];
  readonly formations: readonly { readonly code: string; readonly slots: readonly Slot[] }[];
};

export type Look = {
  readonly current: { readonly colors: string; readonly crest: string; readonly kit: string };
  readonly colors: readonly {
    readonly id: string;
    readonly label: string;
    readonly primary: string;
    readonly secondary: string;
    readonly locked: boolean;
  }[];
  readonly crests: readonly {
    readonly id: string;
    readonly label: string;
    readonly locked: boolean;
    readonly svg: string | null;
  }[];
  readonly kits: readonly {
    readonly id: string;
    readonly label: string;
    readonly locked: boolean;
    readonly svg: string;
  }[];
};

/** One decision of the manager: tick, command, player out, player in. */
export type LogEntry = {
  readonly t: number;
  readonly c: string;
  readonly o?: string;
  readonly i?: string;
};

export type LiveEvent = {
  readonly t: number;
  readonly minute: string;
  readonly kind: string;
  readonly text: string;
  readonly home: number;
  readonly away: number;
  readonly highlight: boolean;
};

export type LiveStats = {
  readonly t: number;
  readonly home: readonly number[];
  readonly away: readonly number[];
  readonly energy: readonly (readonly [index: number, energy: number])[];
};

export type Live = {
  readonly side: 'home' | 'away';
  readonly watchOnly: boolean;
  readonly home: { readonly name: string; readonly shortName: string };
  readonly away: { readonly name: string; readonly shortName: string };
  readonly fromTick: number;
  readonly endTick: number;
  readonly log: readonly LogEntry[];
  readonly subLimit: number;
  readonly statLabels: readonly string[];
  readonly players: readonly {
    readonly id: string;
    readonly name: string;
    readonly number: number;
    readonly side: 'home' | 'away';
    readonly role: string;
    readonly bench: boolean;
  }[];
  readonly commands: readonly { readonly id: string; readonly label: string }[];
  /** [tick, minute×10, ball x‰, ball y‰, then player index, x‰, y‰ for everybody on the pitch] */
  readonly frames: readonly (readonly number[])[];
  readonly periods: readonly { readonly t: number; readonly label: string }[];
  readonly stats: readonly LiveStats[];
  readonly events: readonly LiveEvent[];
  readonly score: { readonly home: number; readonly away: number };
};
