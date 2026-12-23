/**
 * Which picture stands for what: every Omen, Heat, class, set, Mythic, medal and talent branch names its hand-pixeled icon
 * (client/pixicons.ts) and its colour. The one-stroke line glyphs (glyph()) are left only on the action bar's ability, option
 * and Roll buttons, which roleicons.ts replaces.
 */
import type { OmenId } from '../sim/content/omens';
import type { HeatId } from '../sim/content/heat';
import type { Branch, ClassId } from '../sim/content/emberwright';
import type { AltId } from '../sim/content/classes';
import type { SetId } from '../sim/content/sets';
import type { MythicId, WeaponFxId } from '../sim/content/items';
import { pix, pixFit, type PixId } from './pixicons';

export const OMEN_ICON: Record<OmenId, { color: string; px: PixId }> = {
  kindledDead: { color: '#ff8a3d', px: 'tombFlame' },
  sharedPain: { color: '#ff3b6b', px: 'sharedHearts' },
  quickened: { color: '#ffc861', px: 'chevrons' },
  warded: { color: '#8fd8ff', px: 'shieldRune' },
  volatileGround: { color: '#ff7a1f', px: 'eruption' },
  // CP5: a burst inside a ring (a circle that bursts twice).
  twiceFired: { color: '#ff6a3d', px: 'twiceFired' },
  // A tall shield with two small foes sheltering behind it.
  closeRanks: { color: '#8fd8ff', px: 'closeRanks' },
  // A chain snapped in two.
  offTheLeash: { color: '#ff3b6b', px: 'snappedChain' },
};

/** Each class's colour and a glyph for its card (from the design's ability set). */
export const CLASS_ICON: Record<ClassId, { color: string; px: PixId }> = {
  emberwright: { color: '#ff8a3d', px: 'flame' },
  duskblade: { color: '#ff4f7a', px: 'daggers' },
  bulwark: { color: '#d6dde4', px: 'shieldBoss' },
  lumen: { color: '#ffc861', px: 'halo' },
  // Slagbinder: a ladle pouring a drop.
  slagbinder: { color: '#ff9b4a', px: 'ladle' },
};

export function glyph(d: string, size = 24): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** A tinted tile holding an Omen glyph. */
export function omenTile(id: OmenId, size = 36): string {
  const o = OMEN_ICON[id];
  return `<span class="gtile" style="--gc:${o.color};width:${size}px;height:${size}px">${pix(o.px, pixFit(size))}</span>`;
}

/** Phase 14 X6: one glyph per Heat, for the hub's Heat chip (tinted like the Omen tiles). */
export const HEAT_ICON: Record<HeatId, { color: string; px: PixId }> = {
  // Stone Floor: a cut stone with a crack.
  stoneFloor: { color: '#c8b8a8', px: 'crackedStone' },
  // Vent Floor: a vent mouth with a plume.
  ventFloor: { color: '#ff8a3d', px: 'ventSteam' },
  // Quick Study: an open book.
  quickStudy: { color: '#8fd8ff', px: 'book' },
  // Rich Haul: a stack of coins.
  richHaul: { color: '#ffc861', px: 'coins' },
  // Thick Steam: three plumes.
  thickSteam: { color: '#d6dde4', px: 'steam' },
  // High Sun: a sun with rays.
  highSun: { color: '#ffe08a', px: 'sun' },
  // Bright Coal: a lump of coal under arcs of light.
  brightCoal: { color: '#ff6a1f', px: 'coal' },
  // Slack Water: still water, one slow wave.
  slackWater: { color: '#6fd0c8', px: 'stillWater' },
};

/** Phase 15 Y6: the named-foe traits, in the same colours and shapes as their badges over a marked foe (GameScene affixBadge). */
export const AFFIX_ICON: Record<string, { color: string; px: PixId }> = {
  Swift: { color: '#e8f4ff', px: 'chevrons' },
  Warded: { color: '#cfe6ff', px: 'shieldRune' },
  Vengeful: { color: '#ff3b6b', px: 'burst' },
  Brood: { color: '#d8c89a', px: 'eggs' },
  Smoldering: { color: '#ff6a1f', px: 'embers' },
};

/** Phase 15 Y6: the arena events, in their warning colours (GameScene arenaEventDraw). */
export const EVENT_ICON: Record<string, { color: string; px: PixId }> = {
  // Cave-in: a rock falling, with grit above it.
  caveIn: { color: '#c8bcb4', px: 'fallingRock' },
  // Vent Surge: a vent throwing up three jets.
  ventSurge: { color: '#ff8a3d', px: 'jets' },
  // Cold Snap: a snowflake.
  coldSnap: { color: '#bfe4ff', px: 'snowflake' },
  // High Water: three rising waves.
  highWater: { color: '#6fd0c8', px: 'waves' },
};

/** Phase 15 Y6: the wave shapes, in the amber of their floor marks (GameScene waveDraw). */
export const WAVE_ICON: Record<string, { color: string; px: PixId }> = {
  // Pincer: chevrons pressing in from both sides.
  pincer: { color: '#ffb35c', px: 'pincer' },
  // Surrounded: a dashed ring closing on a point.
  ring: { color: '#ffb35c', px: 'surround' },
  // More Coming: a gate in the wall with a chevron coming through.
  reinforce: { color: '#ffb35c', px: 'gate' },
};
/** Phase 15 Y10: the dungeon's reactions, in its deep amber (the stirred elite's rune ring). */
export const STIR_ICON: Record<string, { color: string; px: PixId }> = {
  // Another joins: a figure with a plus.
  elite: { color: '#ff8a3d', px: 'joiner' },
  // A named foe: the named-foe blue diamond.
  named: { color: '#5aa9ff', px: 'diamond' },
  // The ground answers: a cracked floor.
  event: { color: '#ff8a3d', px: 'crackedFloor' },
  // They close in: the pincer's chevrons.
  wave: { color: '#ff8a3d', px: 'pincer' },
};

/** Phase 15 Y6: a boss version (a crown). */
export const BOSS_VERSION_ICON: { color: string; px: PixId } = { color: '#ffc861', px: 'crown' };

/** Phase 15 Y6: a Seen log entry's glyph and colour by kind and id (null when it has none, so it shows no glyph). */
export function seenIcon(kind: string, id: string): { color: string; px: PixId } | null {
  if (kind === 'boss') return BOSS_VERSION_ICON;
  if (kind === 'mark') return AFFIX_ICON[id] ?? null;
  if (kind === 'event') return EVENT_ICON[id] ?? null;
  if (kind === 'wave') return WAVE_ICON[id] ?? null;
  if (kind === 'stir') return STIR_ICON[id] ?? null;
  if (kind === 'heat') return (HEAT_ICON as Record<string, { color: string; px: PixId }>)[id] ?? null;
  return null;
}

/** A tinted tile holding a Heat glyph. */
export function heatTile(id: HeatId, size = 36): string {
  const o = HEAT_ICON[id];
  return `<span class="gtile" style="--gc:${o.color};width:${size}px;height:${size}px">${pix(o.px, pixFit(size))}</span>`;
}

/** The interrupt family: a cast ring cut open by a slash at the top right. Every F ability carries it. */
const CUT = 'M17.7 6.3A8 8 0 1 1 13.5 4.1 M14.5 2.5l7 7';

/**
 * Action-bar glyphs per class, in slot order Q, E, R, F (the order of CLASSES[cls].abilities).
 * Names follow the skills team's map, /mnt/project-files/horders/skills/ability-icons.md.
 */
/**
 * Ability-option glyphs (ALT_ABILITIES in sim/content/classes.ts), shown in the swapped slot.
 */
export const ALT_GLYPH: Record<AltId, string> = {
  // Ember Mantle: a hero wrapped in flame tongues (Quench already owns the drop in a ring).
  emberWard: 'M12 9.5a2.3 2.3 0 1 1 0 4.6a2.3 2.3 0 1 1 0-4.6Z M8.2 20.5c.7-2.4 2-3.6 3.8-3.6s3.1 1.2 3.8 3.6 M5 19C2.2 14.8 3 9 7.6 4.6c-.2 2.2.4 3.7 1.8 4.6 M19 19c2.8-4.2 2-10-2.6-14.4.2 2.2-.4 3.7-1.8 4.6',
  // Hamstring: a blade cuts through the stride, so the arrow of movement is broken.
  hamstring: 'M2.5 15.5h5 M14 15.5h4.5 M16.5 12.5l3 3-3 3 M16.5 2.5 10 17.5 M7.6 16.2l5 2.2 M10.1 17.3 9 20.5',
  // Muster: a war banner, with the call ringing out from it.
  muster: 'M5 21.5V2.5 M5 3.5h12l-3 4 3 4H5 M17 15.5a3.5 3.5 0 0 1 0 5 M20 13a7 7 0 0 1 0 10',
  // Glow Pool: a pool with a mending cross rising from it.
  glowPool: 'M3.5 17.5c0 2.6 17 2.6 17 0s-17-2.6-17 0Z M12 4v8 M8 8h8 M6 12.5v.01 M18 12.5v.01',
  // Cinder Sump: a molten pit with bubbles breaking.
  cinderSump: 'M3 16.5c0 2.8 18 2.8 18 0s-18-2.8-18 0Z M8.5 9a1.7 1.7 0 1 1 0 3.4a1.7 1.7 0 1 1 0-3.4Z M15 4a2.3 2.3 0 1 1 0 4.6a2.3 2.3 0 1 1 0-4.6Z M14 12.5v.01',
  // Wide Cut: two blade crescents sweeping round the hero (26 Nov: the arrowed version read as a reload button).
  wideCut: 'M3.5 11.5A8.5 8.5 0 0 1 18.5 6A10.5 10.5 0 0 0 3.5 11.5Z M20.5 12.5A8.5 8.5 0 0 1 5.5 18A10.5 10.5 0 0 0 20.5 12.5Z M12 10.5a1.5 1.5 0 1 1 0 3a1.5 1.5 0 1 1 0-3Z',
  // Quicken: a blade with speed lines trailing behind it.
  quicken: 'M20.5 3.5 10 14 M10 14l-1.5 3.5L12 16 M7.5 12.5l4 4 M2.5 9.5h5 M3.5 13.5h3 M5.5 5.5h6',
  // Clout: a mace head coming down, with an impact burst under it.
  clout: 'M14 3.5l6.5 6.5 M15.5 8.5 7 17 M12.5 4.5l7 7-2.5 2.5-7-7Z M3.5 20.5l2-2 M2.5 16.5h3 M7.5 21.5v-3',
  // Gather: arrows from every side drawn in to a shield at the centre.
  gather: 'M12 8.5l3 1.2v2.3c0 2-1.3 3.3-3 4c-1.7-.7-3-2-3-4V9.7Z M2.5 12h4 M4.5 10l2 2-2 2 M21.5 12h-4 M19.5 10l-2 2 2 2 M12 2.5v3 M10.5 4l1.5 1.5L13.5 4 M12 21.5v-2.5',
  // Sunlance: a long spear of light with a four-point star at its tip.
  sunlance: 'M3.5 20.5l10.6-10.6 M5.6 15.6l2.8 2.8 M17.5 2.5l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z',
  // Canopy: a dome of light over the ground, with rays above it.
  canopy: 'M3.5 18.5a8.5 8.5 0 0 1 17 0Z M2.5 18.5h19 M12 3.5v3 M5.6 6.1l1.8 1.8 M18.4 6.1l-1.8 1.8',
  // Slag Spray: a cannon mouth throwing a fan of slag, a drop at the end of each streak.
  slagSpray: 'M2.5 10h5v4h-5Z M7.5 9h2.5v6H7.5 M12.5 12h6 M12.5 10.2l5.5-3.4 M12.5 13.8l5.5 3.4 M21.5 12h.01 M20.5 5.5h.01 M20.5 18.5h.01',
  // Slag Mortar: a shell arcing down onto a burst.
  slagMortar: 'M3.5 19c3-11 10-14 14-11 M17.5 8l-2.5-.5 M17.5 8l.2 2.5 M12 20.5h9 M16.5 20.5l-2-3 M16.5 20.5l2-3 M16.5 20.5v-4',
  // Ember Dart: a slim dart in flight with a flame trailing off its tail.
  emberDart: 'M20.5 3.5 11 13 M20.5 3.5l-5.5 1.2 M20.5 3.5l-1.2 5.5 M11 13c-2.5-.5-4.5.5-5.5 2.5 1.5-.3 2.5.2 3 1-1.5.8-2.5 2.2-2.8 4.5 2.3-.3 3.7-1.3 4.5-2.8.8.5 1.3 1.5 1 3 2-1 3-3 2.5-5.5Z',
  // White Heat: a flame inside a jagged burst (26 Nov: the rayed sun read as a brightness setting).
  whiteHeat: 'M12.0 2.0 14.4 6.3 19.1 4.9 17.7 9.6 22.0 12.0 17.7 14.4 19.1 19.1 14.4 17.7 12.0 22.0 9.6 17.7 4.9 19.1 6.3 14.4 2.0 12.0 6.3 9.6 4.9 4.9 9.6 6.3Z M12.3 8c.3 1.7 2.4 2.6 2.4 5a2.7 2.7 0 0 1-5.4 0c0-1.2.6-2.1 1.3-2.7.1 1 .5 1.5 1.1 1.7-.3-1.5-.1-2.8.6-4Z',
};

export const ABILITY_GLYPH: Record<ClassId, string[]> = {
  emberwright: [
    // Flame Wave: a cone of fire fanning out from one point.
    'M3 12 17 4 M3 12 17 20 M17 4l3 2.5-1.8 2.2 3 2.3-3 2.3 1.8 2.2-3 2.5 M9 12h3',
    // Blink: a flame left behind, a gap, and a spark further on.
    'M4.5 15.5c0-2 2-3 2-5.5 1.6 1.4 2.6 3.2 2.6 5.5a2.3 2.3 0 0 1-4.6 0Z M11.5 13h1 M14.5 13h1 M20 8v8 M16.5 12h7',
    // Combustion: a burst inside a ring.
    'M12 6.5l1.6 3.9 3.9 1.6-3.9 1.6-1.6 3.9-1.6-3.9L6.5 12l3.9-1.6Z M12 2.5a9.5 9.5 0 1 1 0 19a9.5 9.5 0 1 1 0-19Z',
    // Quench: a droplet inside the cut cast ring.
    'M12 8.5c1.8 2.6 2.8 4 2.8 5.4a2.8 2.8 0 0 1-5.6 0c0-1.4 1-2.8 2.8-5.4Z ' + CUT,
  ],
  duskblade: [
    // Rending Dash: speed lines, a blade out front, blood drops trailing.
    'M2.5 9h5 M2 13h4 M7 17 19 5 M19 5l-.8 4 M19 5l-4 .8 M10.5 20.5h.01 M14 19h.01',
    // Sidestep: a dotted afterimage beside a solid figure, with a side arrow.
    'M7 5h.01 M7 9h.01 M7 13h.01 M7 17h.01 M14 4.5a2 2 0 1 1 0 4a2 2 0 1 1 0-4Z M14 11v9 M18 14h4 M20 12l2 2-2 2',
    // Execution: a heavy downward blade over a half-empty health bar.
    'M12 2v10 M9 9.5 12 14l3-4.5 M3.5 17.5h17v4h-17Z M5.5 19.5h6',
    // Kick: a heel strike inside the cut cast ring.
    'M9.5 8h2.6v4.4l3.4 1.7v2.3h-6Z ' + CUT,
  ],
  bulwark: [
    // Rim Smash: a shield with impact lines (from the design set).
    'M10 5 4 7v5c0 3 2 6 6 8 4-2 6-5 6-8V7Z M19 6l3-2 M20 11h3 M19 16l3 2',
    // Charge: a shield moving forward into an impact star.
    'M14 5 9 7v5c0 3 2 6 5 7.5 3-1.5 5-4.5 5-7.5V7Z M2 9h4 M3 13h3.5 M2 17h4 M21.5 3l1 1 M22.5 8h.01',
    // Anvil Skin: a braced tower shield, blows bouncing back off it.
    'M12 5 6.5 7.2v5c0 3.3 2.4 5.7 5.5 7.1 3.1-1.4 5.5-3.8 5.5-7.1v-5Z M12 8.5v7.5 M3 8.5a9 9 0 0 0 0 8 M21 8.5a9 9 0 0 1 0 8',
    // Shield Toss: a small shield inside the cut cast ring.
    'M12 8.5 9 9.7v2.4c0 1.8 1.3 3.1 3 3.9 1.7-.8 3-2.1 3-3.9V9.7Z ' + CUT,
  ],
  lumen: [
    // Radiant Burst: a sun pulse with a plus at its heart.
    'M12 7.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9Z M12 10.5v3 M10.5 12h3 M12 1.5V4 M12 20v2.5 M1.5 12H4 M20 12h2.5 M4.6 4.6l1.8 1.8 M17.6 17.6l1.8 1.8 M19.4 4.6l-1.8 1.8 M6.4 17.6l-1.8 1.8',
    // Glimmer Step: a light streak with sparkles at both ends.
    'M9 15 15 9 M5.5 14.5v6 M2.5 17.5h6 M18.5 3.5v6 M15.5 6.5h6',
    // Sanctuary: hallowed ground with rising light (from the design set).
    'M3 19a9 9 0 0 1 18 0Z M12 6V3 M6 9 4 7 M18 9l2-2',
    // Hush: a muted sound wave inside the cut cast ring.
    'M7.5 12.5q1.1-2 2.2 0t2.2 0 2.2 0 2.2 0 ' + CUT,
  ],
  // Slagbinder (Molten Plating, Recoil, Cooling Shell, Clinker).
  slagbinder: [
    // Molten Plating: a plate with a molten drop held in it.
    'M12 3 5 6v5.5c0 4 3 7 7 8.5 4-1.5 7-4.5 7-8.5V6Z M9 8.5h6 M12 11c1.1 1.4 1.7 2.3 1.7 3.2a1.7 1.7 0 0 1-3.4 0c0-.9.6-1.8 1.7-3.2Z',
    // Recoil: the cannon fires to the right and its kick throws you back in an arc to the left.
    'M10.5 14.5l8.5-3.2 1.1 3-8.5 3.2Z M22 9.5l1.5-1.2 M22.5 13h1.5 M12.5 19a1.5 1.5 0 1 1 0 .1 M10 12.5C8.5 7 5.5 5.5 3 6.5 M3 6.5l3.2-.6 M3 6.5l.4 3.2 M2.5 21.5h19',
    // Cooling Shell: a dome over a hero, cold rising off it.
    'M3 20a9 9 0 0 1 18 0Z M12 13.5a1.8 1.8 0 1 1 0 3.6a1.8 1.8 0 1 1 0-3.6Z M12 5.5V2.5 M6.6 7.4 5 5.8 M17.4 7.4 19 5.8',
    // Clinker: a slag lump inside the cut cast ring.
    'M9.5 11l3-1.8 2.6 1.6-.4 3.1-3 1.5-2.6-1.6Z ' + CUT,
  ],
};

/** Slot 3 (F) is every class's interrupt. */
export const INTERRUPT_SLOT = 3;
/** The dodge roll's button (1.0 CP2 grey box): a body tucked into a curl, with the way it goes. */
export const ROLL_GLYPH = 'M7 16a5 5 0 1 1 7.5 2.3 M14.5 18.3 12 21 M14.5 18.3 17.6 19.4 M15 6h6 M18 3l3 3-3 3';

/**
 * Season glows whose colours sit close to another glow's get a mark of their own, so they part by shape
 * as well as colour (colourblind players, and a near-white glow on a pale floor): 'double' adds an inner
 * ring, 'edge' a dark outline, 'facet' six crystal points on the ring, 'crack' a ring broken by dark seams.
 * The Deep Bellows' three warm glows: Bellows Orange plain, Kiln Red double, White Heat edged. The Cold Hearth's:
 * Rime Blue faceted (apart from the Hollow Tide's Tide Silver), Coal Glow cracked (apart from Bellows Orange) and
 * Frostbite edged (a near-white, like White Heat). The swatches in the hub carry the same marks.
 */
export const GLOW_MARK: Record<string, GlowMark> = { kilnRed: 'double', whiteHeat: 'edge', rimeBlue: 'facet', coalGlow: 'crack', frostbite: 'edge' };
export type GlowMark = 'double' | 'edge' | 'facet' | 'crack';
/** The swatch class for a glow's mark ('' for none). */
export const glowMarkClass = (id: string): string => (GLOW_MARK[id] ? ` m-${GLOW_MARK[id]}` : '');

/** Verb sets share one teal so a set piece reads at a glance; the glyph names the dungeon's verb. */
export const SET_COLOR = '#5fe0c8';
export const SET_ICON: Record<SetId, PixId> = {
  // Kilnstopper (interrupt): a kiln dome split by a crack.
  kilnbreaker: 'kilnCracked',
  // Tidewalker (keep moving): a boot stepping over a wave.
  tidewalker: 'bootWave',
  // Glarewarden (step out): a watching eye and a step to the side.
  glarewarden: 'eyeStep',
  // Hearthkeeper (keep the flame): a flame cupped in two hands.
  hearthkeeper: 'cuppedFlame',
  // Wrackrider (stand fast): a mooring bollard on the quay with a rope made fast, over a wave.
  // (An anchor would read better, but Anchored Dawn's talent already uses one.)
  wrackrider: 'bollard',
  // Deepguard (stay close): a shield inside a broken ring, the reach you have to stay within.
  // (Two shields side by side read as a pair of items, not as standing together.)
  deepguard: 'shieldReach',
  // Ventwalker (split up): one path forking to two vent circles, one hero to each.
  ventwalker: 'fork',
  // Kinbound (cover each other): two arrows turning round a heal, each hero covering the other in turn.
  // (Linked rings read as a chain or a link icon.)
  kinbound: 'turns',
  // Relayer (take turns): two press plates, one down on the floor and one raised with an arrow under it,
  // the next to come down. (Arrows chasing round a circle read as Kinbound or as a refresh button.)
  relay: 'twoPresses',
  // Crawsplitter (break them free): a hero's head bursting up out of the Craw, its shell split along a jagged rim.
  // (A whole figure standing in the shell read as an anchor, which Anchored Dawn's talent already uses.)
  crawsplitter: 'burstOut',
  // Platewalker (get behind him): a riveted plate, and a path curling round its edge to come in behind it.
  // (An arrow circling a round body read as a refresh button.)
  platewalker: 'aroundPlate',
  // Handover (pass it on): the Decree's eight-sided seal thrown in an arc from one open hand to the other.
  // (A seal sitting between two flat arms read as a person, or a map pin.)
  handover: 'passSeal',
};

/** Mythics share the Mythic rarity colour; the glyph names the effect (P4 Collection tiles). */
export const MYTHIC_ICON: Record<MythicId, PixId> = {
  // Phoenix Feather (rise again): a quill with its barbs.
  phoenixFeather: 'feather',
  // Giant's Bane (elites and bosses): crosshairs on a big target.
  giantsBane: 'crosshair',
  // Glutton's Gem (experience): a cut gem.
  gluttonsGem: 'gem',
  // Splitting Cinders (extra damage to a nearby foe): an ember cracking into two halves.
  splittingCinders: 'splitEmber',
  // Wanderer's Wake (Blink burns its path): a dashed trail ending in a flame.
  wanderersWake: 'trail',
  // Banked Heart (Combustion, Heat back): a heart holding a flame.
  bankedHeart: 'flameHeart',
  // Mirrorstep (an afterimage): a step to each side of a mirror line.
  mirrorstep: 'mirrorArrows',
  // Red Ledger (Execution): a ledger with a tally struck through.
  redLedger: 'ledger',
  // Tethered Shield (Shield Toss, Charge): a shield on a chain.
  tetheredShield: 'chainShield',
  // Ringwall Vow (guard every side): a ring of wall around a keep.
  ringwallVow: 'ringwall',
  // Anchored Dawn (Sanctuary stays put): an anchor.
  anchoredDawn: 'anchor',
  // Eclipse Glass (more burst, less heal): a sun with the shadow crossing it.
  eclipseGlass: 'eclipse',
  // Shared Melt (Slagbinder): a core with a fire burning inside.
  moltenCore: 'meltCore',
  // Clinker Crown (Slagbinder): a crown of clinker with a glowing stone.
  clinkerCrown: 'clinkerCrown',
  // Batch 7 step 1, the later places' Treasure rules. Vent-Keeper's Ring (a filled gold circle shields): a shield in a ring.
  ventWard: 'wardRing',
  // Pressman's Apron (your turn under the Downstroke heals): a press plate over a head.
  pressTurn: 'pressHead',
  // Ladle Rag (Ladle Burn burns less): a ladle and a cool drop.
  ladleCool: 'coolLadle',
  // Pourer's Visor (less damage in front of the Colossus): a visor with its slit.
  frontGuard: 'visor',
  // Sweep's Ring (passing a Decree heals): a writ handed on.
  decreeRelief: 'writ',
  // Anvil-Struck Helm (Anvilfall hits less): an anvil under a falling point.
  anvilBrace: 'anvilUnder',
  // Uncle Glut's Swallowed Ring (spat out heals): the gold ring coming out of the Craw.
  crawExit: 'wayOut',
};

/** Class weapon effects, coloured by their class (P4 Collection tiles). The two cast-hitters wear the interrupt cut. */
export const WEAPON_FX_ICON: Record<WeaponFxId, PixId> = {
  // Piercing Cinders: an orb with a shot through it.
  piercingCinders: 'pierce',
  // Banked Flame: small orbs, then a big one.
  bankedFlame: 'threeFlames',
  // Cast-Cutter: the interrupt cut.
  castCutter: 'castCutter',
  // Worrying Edge: cuts side by side, one more each time.
  worryingEdge: 'edges',
  // Rallying Sweep: a sweeping arc with Resolve rising.
  rallyingSweep: 'rally',
  // Warding Sweep: a sweeping arc over a shield.
  wardingSweep: 'wardArc',
  // Tender Light: a heart with a mending cross.
  tenderLight: 'mendHeart',
  // Rebuking Light: a sun inside the interrupt cut.
  rebukingLight: 'sunCut',
  // Clinging Slag (Slagbinder): a glob of slag dripping.
  clingingSlag: 'slagDrip',
  // Tempered Lob (Slagbinder): a glob lobbed on a high arc.
  temperedLob: 'lob',
};

/** The Collection book: an open book. */
export const BOOK_ICON: PixId = 'book';

/** P6: the Achievements button's crest, a medal on its ribbon. */
export const MEDAL_ICON: PixId = 'medal';

/**
 * P6: a medal glyph per achievement (ACHIEVEMENTS in sim/content/achievements.ts, by id), in its
 * dungeon's or deed's colour. A new achievement needs an entry here; unknown ids fall back to the medal.
 */
export const ACHIEVEMENT_ICON: Record<string, { color: string; px: PixId }> = {
  // Kiln-Opener: the kiln's dome with its fire.
  'boss:kiln': { color: '#ff8a3d', px: 'kiln' },
  // Floodwalker: rising above the flood.
  'boss:foundry': { color: '#5fc8e8', px: 'overFlood' },
  // Seldom Seen: the glare above, a ledge of shadow below.
  'boss:glarewell': { color: '#ffd76a', px: 'glareLedge' },
  // Still Warm: a snowflake.
  'boss:coldmarrow': { color: '#bfe4ff', px: 'snowflake' },
  // Slightly Dented: a cracked anvil.
  'boss:hammerdeep': { color: '#c9b8a6', px: 'anvilCracked' },
  // Twice-Burned: the twofold flame.
  'boss:ashvents': { color: '#ff7a8a', px: 'twinFlames' },
  // Slag-Skimmer: Grandmother Slag's crucible, still steaming.
  'boss:crucible': { color: '#ff9b4a', px: 'pot' },
  // Unstamped: Oskel's press plate broken in two, the halves tipping apart over the floor. Brass, the Pressworks' colour.
  // Spat Out: Old Vorhulm's Craw split down the middle, its embers spilling out of the gap. Deep ember red, apart from the Crucible's orange.
  'boss:hoard': { color: '#ff5a2a', px: 'splitShell' },
  // Raid 3, the Smeltery ("get behind him"): his riveted front plate, and an arrow going round it to his back.
  'boss:smeltery': { color: '#ffb35c', px: 'aroundPlate' },
  'boss:pressworks': { color: '#c8c27a', px: 'brokenPlate' },
  // The Wrackline (High and Dry): Hessa's drain, a whirlpool over a wave. Seafoam, so it stays clear of the Foundry's blue.
  'boss:wrackline': { color: '#6fe0b0', px: 'whirlpool' },
  // The Flue: the chimney itself, its fire lit (it had no medal of its own and fell back to the plain one).
  'boss:flue': { color: '#ff8a5c', px: 'chimney' },
  // Many Hands: five heroes joined in a ring.
  classes: { color: '#e8d9a8', px: 'fiveHeroes' },
  // Quencher: a drop, and the cast it cut.
  'interrupts:1': { color: '#8fd8ff', px: 'dropCut' },
  // Spellsnuffer: a rune ring split by a strike.
  'interrupts:2': { color: '#8fd8ff', px: 'runeSplit' },
  // Name-Taker: a named foe's crown, cracked.
  named: { color: '#d8a8ff', px: 'crownCracked' },
  // Board Regular (was Bountysworn): a sealed scroll off the Notice Board.
  bounties: { color: '#ffc861', px: 'scroll' },
  // Keybearer: a Delver's Key.
  'keys:1': { color: '#b48cff', px: 'key' },
  // Lock-Turner: the lock, sprung open.
  'keys:2': { color: '#b48cff', px: 'lockOpen' },
};

/** A medal tile for an achievement: lit when done, dim until then. */
export function medalTile(id: string, done: boolean, size = 34): string {
  const ic = ACHIEVEMENT_ICON[id] ?? { color: '#ffc861', px: MEDAL_ICON };
  return `<span class="medal${done ? ' won' : ''}" style="--gc:${ic.color};width:${size}px;height:${size}px">${pix(ic.px, pixFit(size * 0.9))}${done ? '<i class="tick" aria-hidden="true"></i>' : ''}</span>`;
}

/**
 * Talent cards: one glyph per talent branch (Branch in sim/content/emberwright.ts), drawn in the
 * branch colour on the draft card. A new talent picks up its branch's icon; a new branch needs
 * an entry here. Capstones show the same glyph inside a ring.
 */
export const BRANCH_ICON: Record<Branch, PixId> = {
  // Emberwright
  wildfire: 'flame',
  kindling: 'campfire',
  ashguard: 'shieldFlame',
  // Duskblade
  bloodletting: 'bloodBlade',
  tempo: 'stopwatch',
  guard: 'daggers',
  // Bulwark
  bastion: 'towerShield',
  retribution: 'shieldBolt',
  vanguard: 'charge',
  // Lumen
  dawn: 'sunrise',
  grace: 'mendHeart',
  choir: 'notes',
  // Slagbinder
  forge: 'anvil',
  clinker: 'clinkers',
  crust: 'crust',
  general: 'star',
};

/** Fill with bots (sim/content/botfill): a bot ally's mark, a little construct head, worn beside its name in the
 * party frames and over its head in a run, so a stand-in reads at a glance without a word after every name. */
export const BOT_ICON: PixId = 'bot';

/** The same mark for the 8 px corner badge on a class tile: no room for an ink line. */
export const BOT_BADGE: PixId = 'botBadge';

/** Whether hero `j` is a Fill with bots stand-in: bots join after everyone else (World's constructor). */
export function isBotAlly(w: { fillBots: number; heroes: readonly unknown[] }, j: number): boolean {
  return w.fillBots > 0 && j >= w.heroes.length - w.fillBots;
}

/** A bot's name as it is shown next to its mark (main.ts names it "Brenna (bot)"; the mark says the rest). */
export function botName(name: string): string {
  return name.replace(/ \(bot\)$/, '');
}

/** The glyph tile on a talent card; a capstone's sits inside a ring, a deep card's (C5) in a double frame, and a
 * party card (a deep card offered only in a party) adds a two-hero badge on its corner. */
export function talentTile(branch: Branch, color: string, capstone = false, size = 34, deep = false, party = false): string {
  return `<span class="gtile tglyph${capstone ? ' cap' : deep ? ' deep' : ''}" style="--gc:${color};width:${size}px;height:${size}px">${pix(BRANCH_ICON[branch], pixFit(size))}`
    + `${party ? `<span class="pbadge" aria-hidden="true">${pix('partyBadge', 14)}</span>` : ''}</span>`;
}
