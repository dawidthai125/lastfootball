import {
  academyPanel,
  boardPanel,
  financePanel,
  sponsorsPanel,
  stadiumPanel,
  staffPanel,
} from '@/lib/api/panels/club';
import { scoutingPanel, transfersPanel } from '@/lib/api/panels/market';
import { playerPanel, reportPanel, seasonPanel } from '@/lib/api/panels/squad';
import { startPanel } from '@/lib/api/panels/start';
import type { PanelLoader } from '@/lib/api/panels/types';

export const PANELS: ReadonlyMap<string, PanelLoader> = new Map([
  ['transfers', transfersPanel],
  ['scouting', scoutingPanel],
  ['academy', academyPanel],
  ['stadium', stadiumPanel],
  ['staff', staffPanel],
  ['finance', financePanel],
  ['sponsors', sponsorsPanel],
  ['board', boardPanel],
  ['player', playerPanel],
  ['season', seasonPanel],
  ['report', reportPanel],
  ['start', startPanel],
]);
