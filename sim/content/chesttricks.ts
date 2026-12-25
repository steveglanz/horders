/**
 * Batch 20 step 2 (docs/design/loot-chase.md section 54): skill tricks a chest teaches. Three veterans turned down every
 * matched trade ("+2.3% damage, -25 health") and asked for an effect that changes how a button plays. Late heroes hold both
 * of their class's Fusion tricks (content/tricks.ts) by about hour 8, so these are the ones left to find: one of the kinds
 * below on one of the hero's four skills. Like every trick it is learned for good and one is worn at a time, so a find
 * never costs a worn piece and a hero never plays with two. Numbers and names are design calls, open to Steve's veto.
 */
import { ALT_OPTIONS, CLASSES, type AltId } from './classes';
import type { ClassId } from './emberwright';

export type ChestTrickKind = 'indraught' | 'kilnThump' | 'spiltCoals' | 'slipCoat' | 'wetClay' | 'lentHeat' | 'quickDraught' | 'fastBellows' | 'liveWick' | 'spareTaper';
/** A kind on a skill slot (0 to 3): "indraught:2". */
export type ChestTrickId = `${ChestTrickKind}:${number}`;

/** What each does, in the sim (World.chestTrick). */
export const CHEST_TRICK = {
  /** Indraught: small foes within `pullR` of where the skill lands are drawn up to `pull` px in, to `pullTo` px from it. */
  pullR: 220, pull: 110, pullTo: 45,
  /** Kiln Thump: foes within `thumpR` are stunned; elites for less, a boss or a big foe in mid-cast not at all. */
  thumpR: 140, thump: 0.8, thumpBig: 0.3,
  /** Spilt Coals: burning ground of `coalsR`, at `coalsDps` for `coalsTime` s. */
  coalsR: 80, coalsDps: 22, coalsTime: 4,
  /** Slip Coat: a shield of this share of max health. */
  coat: 0.08,
  /** Wet Clay: foes within `clayR` are slowed by `clay` for `clayTime` s (elites and bosses by ALT_KIT.slowBig at most). */
  clayR: 170, clay: 0.4, clayTime: 3,
  /** Lent Heat: another skill pressed within `lentTime` s costs nothing. */
  lentTime: 4,
  /** Quick Draught: Q, E and R (not the one pressed) come back this much sooner. */
  draught: 1.5,
  /** Fast Bellows: the basic attack is this much faster for `bellowsTime` s. */
  bellows: 0.3, bellowsTime: 3,
  /** Live Wick: with a kill, the skill's wait is cut to this share. */
  wick: 0.5,
};

/**
 * `slots`: the skill slots it can sit on, by class (none named: every slot). `text`: what it does; {s} is the skill's name, {r} what the class's skills cost.
 * Left out: a pull that would drag the pack onto a ranged hero, coals where Blink burns already, a stun on the Bulwark's two that stun already, and a kill bonus on a skill that hits nothing
 * or that a kill already brings back.
 */
export const CHEST_TRICKS: Record<ChestTrickKind, { name: string; text: string; slots?: Partial<Record<ClassId, number[]>>; all?: number[] }> = {
  indraught: { name: 'Indraught', text: '{s} pulls small foes in to where it lands.', slots: { emberwright: [2, 3], lumen: [0, 2, 3], slagbinder: [2, 3] } },
  kilnThump: { name: 'Kiln Thump', text: '{s} stuns the foes around where it lands.', slots: { bulwark: [2, 3] } },
  spiltCoals: { name: 'Spilt Coals', text: '{s} leaves burning ground where it lands.', slots: { emberwright: [0, 2, 3] } },
  slipCoat: { name: 'Slip Coat', text: '{s} also shields you for 8% of your health.' },
  wetClay: { name: 'Wet Clay', text: '{s} slows the foes around where it lands for 3s.' },
  lentHeat: { name: 'Lent Heat', text: 'For 4s after {s}, your next other skill costs no {r}.' },
  quickDraught: { name: 'Quick Draught', text: '{s} brings your other skills back 1.5s sooner.' },
  fastBellows: { name: 'Fast Bellows', text: 'For 3s after {s}, you attack 30% faster.' },
  liveWick: { name: 'Live Wick', text: 'If {s} kills, it comes back in half the time.', slots: { emberwright: [0, 2], duskblade: [2], bulwark: [0], lumen: [0], slagbinder: [] } },
  spareTaper: { name: 'Spare Taper', text: '{s} holds a second charge.', all: [1] },
};

export const CHEST_TRICK_KINDS = Object.keys(CHEST_TRICKS) as ChestTrickKind[];

/** Every chest trick a class can learn. */
export function chestTricksOf(cls: ClassId): ChestTrickId[] {
  return CHEST_TRICK_KINDS.flatMap((k) => (CHEST_TRICKS[k].slots?.[cls] ?? CHEST_TRICKS[k].all ?? [0, 1, 2, 3]).map((s): ChestTrickId => `${k}:${s}`));
}

/** Its kind and skill slot; undefined for anything else (a Fusion's id, another version's trick). */
export function chestTrickOf(id: string | undefined): { kind: ChestTrickKind; slot: number } | undefined {
  const m = /^([a-zA-Z]+):([0-3])$/.exec(id ?? '');
  return m && Object.prototype.hasOwnProperty.call(CHEST_TRICKS, m[1]) ? { kind: m[1] as ChestTrickKind, slot: Number(m[2]) } : undefined;
}

/** Its whole line, naming the skill the hero has in that slot now. */
export function chestTrickText(cls: ClassId, id: ChestTrickId, alts: readonly AltId[] = []): string {
  const { kind, slot } = chestTrickOf(id)!;
  // Spare Taper is for the class's own skill: an ability option has no second charge (trickMissing says so).
  const alt = kind === 'spareTaper' ? undefined : ALT_OPTIONS[cls].find((o) => o.slot === slot && alts.includes(o.id));
  return CHEST_TRICKS[kind].text.replace('{s}', alt?.def.name ?? CLASSES[cls].abilities[slot].name).replace('{r}', CLASSES[cls].resource);
}
