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
  readonly cashBalance: number;
  readonly seasonNumber: number;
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
