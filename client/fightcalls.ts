/**
 * What a fight says out loud outside the opening (Steve, 23 Dec 2026: "Some things need to remain a mystery"): the name of
 * a boss's move or stage, and at most a fact with it (who it is on). Never the answer: the marks on the floor, the cast bar
 * and the loss teach that. No DOM here, so tests can read it. Names open to Steve's veto (docs/design/mystery.md).
 */
import type { World } from '../sim/world';
import { shown } from './downline';

/** A boss's cast -> its warning's title. A cast not listed is named by the cast bar alone. */
export const WARNED: Record<string, string> = {
  Glare: 'Glare!',
  Brand: 'Branded!',
  'Twin Brand': 'Twin Brand!',
  'Fire Rings': 'Fire Rings',
  'Choir of Iron': 'Choir of Iron!',
  Snuff: 'Snuff!',
  'Long Night': 'The Long Night!',
  'Dark Call': 'Dark Call!',
  'Snuffer Tide': 'Snuffer Tide!',
  'Thin Ice': 'Thin Ice!',
  'The Ebb': 'The Ebb!',
  Sink: 'Sink!',
  'Call the Shoal': 'Call the Shoal!',
  'The Pour': 'The Pour!',
  'Crucible Vents': 'Crucible Vents!',
  'Cinder Marks': 'Cinder Marks!',
  'Last Ember': 'Last Ember!',
  Wheel: 'Wheel!',
  'Pour Out': 'Pour Out!',
  'Last Word': 'Last Word!',
  'Last Meal': 'Last Meal!',
};

/** The blows that pick one hero -> which. */
export const TANK_BLOWS: Record<string, (w: World) => number> = {
  Anvilfall: (w) => w.anvilfallTarget,
  Stamp: (w) => w.stampOn,
  'Ladle Pour': (w) => w.ladlePourTarget,
  'Bellow Slam': (w) => w.bellowSlamTarget,
};

/** Whom a blow is on: "On you", "On Brenna". Alone, it can only be you, so it says nothing. */
export function onWhom(w: Pick<World, 'heroes' | 'acting'>, target: number): string {
  if (w.heroes.length < 2 || !w.heroes[target]) return '';
  return target === w.acting ? 'On you' : `On ${shown(w.heroes[target].name)}`;
}

/** Each place's boss stages by name; a list by the boss's version where its phase 2 is that version's own. */
const PHASES: Record<string, { 2: string | Record<string, string>; 3?: string | Record<string, string> }> = {
  glarewell: { 2: { glint: 'Phase 2: Glintfall', walk: 'Phase 2: Carried Light', '': 'Phase 2: Twin Brand' }, 3: 'Phase 3: The pillars fall' },
  crucible: { 2: { brim: 'Phase 2: The Brimming', flow: 'Phase 2: The Overflow', '': 'Phase 2: The Pour' }, 3: 'Phase 3: Last Ember' },
  foundry: { 2: { tide: 'Phase 2: Sluicetide', '': 'Phase 2: Rising Water' }, 3: 'Phase 3: Overpressure' },
  wrackline: { 2: { outsurge: 'Phase 2: The Outsurge', whirl: 'Phase 2: The Whirl', '': 'Phase 2: Riptide' } },
  smeltery: { 2: { shift: 'Phase 2: Plate Shift', mill: 'Phase 2: Millstone', '': 'Phase 2: Wheel' }, 3: 'Phase 3: Meltdown' },
  flue: { 2: 'Phase 2: Edict', 3: 'Phase 3: Abdication' },
  hoard: { 2: 'Phase 2: Swallow', 3: { bank: 'Phase 3: Banked Coals', inhale: 'Phase 3: Inhale', '': 'Phase 3: Ember Feast' } },
};

/** The stages that move the floor under you at once: a slim warning line, not the banner over it. */
export const PHASE_WARN = /^Stage \d: (The belt|Full speed|Twofold|The slag bursts)$/;

/** The banner for a boss's new stage, or '' where something else already says it. */
export function phaseName(w: Pick<World, 'bossIndex' | 'enemies' | 'dungeonId' | 'osStage' | 'ysStage' | 'ondrelStage' | 'kmOpen' | 'kmStage' | 'bossVariant'>, phase: number): string {
  // QA, 25 Nov: a world boss's Shadow fights as the Kiln Mother does in every dungeon, so it has its own stages.
  if (w.bossIndex >= 0 && w.enemies[w.bossIndex]?.kind === 'worldShadow') return phase === 2 ? 'Phase 2: Censers' : 'Phase 3: The kiln cracks';
  if (w.dungeonId === 'pressworks' && w.osStage > 0) return phase === 2 ? 'Stage 2: The belt' : 'Stage 3: Full speed';
  if (w.dungeonId === 'ashvents' && w.ysStage > 0) return phase === 2 ? 'Stage 2: Twofold' : '';
  if (w.dungeonId === 'hammerdeep' && w.ondrelStage > 0) return phase === 2 ? 'Stage 2: Burning slag' : 'Stage 3: The slag bursts';
  // The Coldmarrow's Thin Ice has its own banner when the first cracks open.
  if (w.dungeonId === 'coldmarrow') return '';
  const p = PHASES[w.dungeonId]?.[phase === 2 ? 2 : 3];
  if (p) return typeof p === 'string' ? p : p[w.bossVariant] ?? p[''];
  // The opening's short Kiln Mother (opening.md): her stage-change line is the banner (a bossSay), no stage title.
  if (w.kmOpen) return '';
  if (w.kmStage) return phase === 2 ? 'Stage 2: Into the kiln' : 'Stage 3: The last fire';
  return phase === 2 ? 'Phase 2: Ember Acolytes' : 'Phase 3: The kiln cracks';
}
