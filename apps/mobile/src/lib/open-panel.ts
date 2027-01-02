import { router } from 'expo-router';

export type PanelName =
  | 'transfers'
  | 'scouting'
  | 'academy'
  | 'stadium'
  | 'staff'
  | 'finance'
  | 'sponsors'
  | 'board'
  | 'player'
  | 'season'
  | 'report'
  | 'start';

/** Opens a screen that the server describes. `id` is for the card of one player. */
export function openPanel(name: PanelName, id?: string) {
  router.push({ pathname: '/panel/[name]', params: id ? { name, id } : { name } });
}
