export type NavItem = {
  id: string;
  href: string;
  label: string;
  shortLabel: string;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

/** IA-01 navigation map — groups and labels. Routes map to existing or stub pages. */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'start',
    label: 'Start',
    items: [{ id: 'panel', href: '/hub', label: 'Hub', shortLabel: 'H' }],
  },
  {
    id: 'club',
    label: 'Klub',
    items: [
      { id: 'club', href: '/club', label: 'Klub', shortLabel: 'K' },
      { id: 'squad', href: '/squad', label: 'Kadra', shortLabel: 'Kd' },
      { id: 'tactics', href: '/tactics', label: 'Taktyka', shortLabel: 'Ta' },
      { id: 'stadium', href: '/stadium', label: 'Stadion', shortLabel: 'S' },
    ],
  },
  {
    id: 'competitions',
    label: 'Rozgrywki',
    items: [
      { id: 'league', href: '/league', label: 'Liga', shortLabel: 'L' },
      { id: 'cup', href: '/cup', label: 'Puchar', shortLabel: 'Pu' },
      { id: 'stats', href: '/stats', label: 'Statystyki', shortLabel: 'St' },
      { id: 'rankings', href: '/rankings', label: 'Ranking', shortLabel: 'R' },
      { id: 'matches', href: '/matches', label: 'Terminarz', shortLabel: 'T' },
      { id: 'rivals', href: '/rivals', label: 'Rywalizacja', shortLabel: 'Rw' },
    ],
  },
  {
    id: 'development',
    label: 'Rozwój',
    items: [
      { id: 'training', href: '/training', label: 'Trening', shortLabel: 'Tr' },
      { id: 'academy', href: '/academy', label: 'Akademia', shortLabel: 'A' },
    ],
  },
  {
    id: 'market',
    label: 'Rynek',
    items: [
      { id: 'scouting', href: '/scouting', label: 'Skauting', shortLabel: 'Sk' },
      { id: 'transfers', href: '/transfers', label: 'Transfery', shortLabel: 'Tf' },
    ],
  },
  {
    id: 'operations',
    label: 'Operacje',
    items: [
      { id: 'finance', href: '/finance', label: 'Finanse', shortLabel: 'F' },
      { id: 'sponsors', href: '/sponsors', label: 'Sponsorzy', shortLabel: 'Sp' },
      { id: 'board', href: '/board', label: 'Zarząd', shortLabel: 'Z' },
    ],
  },
  {
    id: 'comms',
    label: 'Komunikacja',
    items: [{ id: 'messages', href: '/messages', label: 'Wiadomości', shortLabel: 'W' }],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'achievements', href: '/achievements', label: 'Gablota', shortLabel: 'G' },
      { id: 'shop', href: '/shop', label: 'Sklep', shortLabel: 'Sk' },
      { id: 'profile', href: '/profile', label: 'Profil', shortLabel: 'Pr' },
      { id: 'settings', href: '/settings', label: 'Ustawienia', shortLabel: 'U' },
      { id: 'help', href: '/jak-grac', label: 'Jak grać', shortLabel: '?' },
    ],
  },
];

export const DEV_NAV: NavItem[] = [
  { id: 'status', href: '/status', label: 'Status silnika', shortLabel: 'St' },
];

/** Flat list for mobile nav */
export const FLAT_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
