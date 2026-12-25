/**
 * The town of Wick, the hub as one scene (docs/design/town.md, roadmap "Next batch" step 7).
 *
 * One 192x240 pixel scene of Wick at night, painted by client/townscene.ts and scaled so an art pixel is a whole number
 * of the screen's own pixels. A building is dark until its system unlocks; then its windows light, its people come out and
 * the hub puts a name plate over it. The checks are the ones today's tabs and chips use, so no unlock trigger and no save
 * field changes. This file says what is lit, where to tap and what is said.
 *
 * Kept free of the DOM so tests can check the lit set; the hub owns the canvas, the plates and the timers.
 */
import { HeroProfile } from '../sim/hero';
import { savedRuns } from '../sim/hero';
import { boardOpen, NOTICE_BOARD_RUNS } from '../sim/noticeboard';
import { bossesFelled, JOURNAL_BOSSES, journalOpen } from '../sim/journal';
import { homeHub } from './opening';
import { SCENE_H, SCENE_W } from './townscene';
import type { ClassId } from '../sim/content/emberwright';

export const TOWN_W = SCENE_W;
export const TOWN_H = SCENE_H;

export type Building = 'forge' | 'trade' | 'long' | 'board' | 'journal';
export const BUILDINGS: readonly Building[] = ['forge', 'trade', 'long', 'board', 'journal'];
export const BUILDING_NAME: Record<Building, string> = {
  forge: 'Forge', trade: 'Trade Hall', long: 'Long Hall', board: 'Notice Board', journal: 'Journal',
};
/** Clarity pass (12 Dec, kid playtest): what each building is for, in two or three plain words under its name. */
export const BUILDING_DOES: Record<Building, string> = {
  forge: 'Upgrade gear', trade: 'Classes & talents', long: 'Play with friends', board: 'Daily runs', journal: 'Your records',
};

/** Hearth size by the hero's top tier (world.md: it burns brighter as embers come home): 1-3, 4-6, 7-9, 10 and up. */
export type Heat = 1 | 2 | 3 | 4;
export function hearthHeat(maxTier: number): Heat {
  return maxTier >= 10 ? 4 : maxTier >= 7 ? 3 : maxTier >= 4 ? 2 : 1;
}

export interface TownState {
  lit: Record<Building, boolean>;
  /** 0 is the title's town (client/wakescene.ts): one coal left. */
  heat: Heat | 0;
  /** Your hero, who stands at the Hearth in their trade's cloth. */
  cls?: ClassId;
}

/**
 * Which buildings are lit. Same moments as today's tabs and chips (town.md "The buildings"): the Forge from the first
 * hub visit (the hub is never shown before the opening), the Trade Hall and Long Hall when the home hub ends (the
 * Hero and Group tabs), the Notice Board at 3 finished delves, the Journal at a second boss felled.
 */
export function townState(h: HeroProfile): TownState {
  const wide = !homeHub(h);
  return {
    lit: { forge: true, trade: wide, long: wide, board: boardOpen(h), journal: journalOpen(h) },
    heat: hearthHeat(h.maxTier ?? 1),
    cls: h.cls,
  };
}

/**
 * Batch 15 step 13d (panel: the new player tapped the place pill twice, the kid tapped the board and the houses, and
 * nothing happened). A dark building still looks like a house you can tap, so a tap on one gets the Hearthkeeper's
 * line on when it opens, as the hero chip does on the home hub (batch 14 fix 7g). Her voice: no "!", 15 words at most.
 */
export function darkLine(b: Building, h: HeroProfile): string {
  if (b === 'board') {
    const n = Math.max(1, NOTICE_BOARD_RUNS - savedRuns(h));
    return `The Notice Board opens after ${n} more ${n === 1 ? 'delve' : 'delves'}. It posts daily runs.`;
  }
  if (b === 'journal') {
    const n = Math.max(1, JOURNAL_BOSSES - bossesFelled(h).length);
    return `The Journal opens when you fell ${n === 1 ? 'one more boss' : `${n} more bosses`}.`;
  }
  if (b === 'trade') return 'The Trade Hall opens after your next delve, with the other classes.';
  if (b === 'long') return 'The Long Hall opens after your next delve. Friends delve with you there.';
  return 'The Forge is open. Tap its sign.';
}
/** The Hearthkeeper's answers on the home hub, where the place pill and the Hearth don't open the Delve sheet yet. */
export const HOME_TAP_LINES = {
  pill: 'More places and tiers open after your next delve. Tap Delve to go down.',
  hearth: 'The Hearth picks your delve once Wick wakes. For now, tap Delve.',
};

/** Each building's logical rect (the tap area) and where its name plate's top-centre sits. */
export interface Spot { x: number; y: number; w: number; h: number; px: number; py: number }
export const TOWN_SPOTS: Record<Building, Spot> = {
  long: { x: 66, y: 25, w: 66, h: 77, px: 95, py: 97 },
  trade: { x: 0, y: 40, w: 66, h: 66, px: 32, py: 119 },
  journal: { x: 145, y: 25, w: 47, h: 100, px: 167, py: 124 },
  forge: { x: 0, y: 107, w: 68, h: 77, px: 34, py: 186 },
  board: { x: 134, y: 148, w: 54, h: 44, px: 159, py: 186 },
};
/**
 * Under x2 (320-360 px phones) the plates stand closer together than they are wide, so the Long Hall's touched the Trade
 * Hall's (14 Dec phone panel, 320x568). Lift it this many logical px there only.
 */
/** Below this scale the plates are tight: one line each. */
export const TIGHT = 2;
export const TIGHT_LIFT: Partial<Record<Building, number>> = { long: 9, journal: 2 };
/** Batch 16 step 5zzzzzp (both small phones: signs "thin strips to hit with my thumb"): taller signs there (townhand.css), so the Hearth's steps up from the row under it. */
const HEARTH_LIFT = 7;
/** Top of the Hearth's plate in CSS px at scale s. */
export const hearthTop = (s: number): number => (HEARTH_PLATE.py - (s < TIGHT ? HEARTH_LIFT : 0)) * s;
/** Top of a building's plate in CSS px at scale s. */
export function plateTop(b: Building, s: number): number {
  return (TOWN_SPOTS[b].py - (s < TIGHT ? TIGHT_LIFT[b] ?? 0 : 0)) * s;
}
/** The Hearthkeeper's head, for the speech bubble's pointer, and the Hearth's centre. */
export const KEEPER_AT = { x: 123, y: 140 };
export const HEARTH_AT = { x: 96, y: 158 };
/**
 * The Hearth's own plate (Steve 14 Dec on his iPhone: "There's no way of knowing you can tap the middle of the town").
 * Tapping the Hearth opens the Delve sheet, but only the buildings had plates. Same plate look as a building, on the
 * Hearth's stone ring under the flames. Not on the home hub, where the Hearth
 * does nothing yet (the Delve button is the one way down).
 */
export const HEARTH_PLATE = { px: 95, py: 161, name: 'Hearth', does: 'Pick a delve' };

/**
 * Batch 16 step 5zd (small phone panel, 20 Dec, 320x568 with Large text): a two-row Hearthkeeper line or a "New" place
 * pill makes the foot taller, and the plates sat on each other when the scene dropped a size. On a phone the
 * scene may lose up to this many logical px of night sky off its top (the Long Hall's roof starts at y 25, its flag above
 * it) to keep the bigger scale; the sky runs on behind the top bar, so nothing is cut.
 */
export const SKY_CROP = 60;
/** Batch 17 step 6: an upright phone may also lose this many logical px of width (half each side, bare ground and an
 * eave), so a 375 px phone gets the same scene as a 390 one. */
export const SIDE_CROP = 6;
/**
 * The largest scale that fits the scene in a box and lands every art pixel on a whole number of the screen's own pixels:
 * a phone with 2 or 3 of those to a CSS px can stand between whole numbers and stay as sharp (390x844 gives x2, 320x568
 * at 2 gives x1.5). `crop`: logical px of sky the box may cut off the scene's top, `side` of its width (SKY_CROP and
 * SIDE_CROP on an upright phone, 0 elsewhere).
 */
export function townScale(boxW: number, boxH: number, crop = 0, side = 0, dpr = 1): number {
  const k = Math.max(1, dpr);
  return Math.max(1, Math.floor(Math.min(boxW / (TOWN_W - side), boxH / (TOWN_H - crop)) * k + 1e-6) / k);
}

/**
 * First light (town.md): a building's windows light one by one over ~0.6 s the first visit after its trigger. The
 * hub redraws the base with that building dark until `t` reaches 1; this returns the state for a moment `t` in 0..1
 * (dark before the halfway point, lit after, so the swap reads as the lights coming on).
 */
export function lightingState(st: TownState, b: Building, t: number): TownState {
  if (t >= 0.5) return st;
  return { ...st, lit: { ...st.lit, [b]: false } };
}

/** localStorage key per building for the first-light beat (one each, like BOARD_READ_KEY / JOURNAL_READ_KEY). */
export const litKey = (b: Building): string => `wick.lit.${b}`;

