/**
 * Batch 16 step 5zzzzx (Steve's pick, 24 Dec 2026: "Change how a skill plays"): skill tricks. Won Delver's Keys past the
 * caps teach a class's two for good (sim/keyfx.ts), and a hero wears one at a time. A trick is a Fusion's own effect
 * (FUSIONS) without its two Sparks, so every one changes a pressed skill. The worn one's Fusion card stays out of the
 * run's drafts, as it would add nothing. See docs/design/loot-chase.md section 45.
 */
import { FUSIONS, TALENTS, type ClassId, type TalentId } from './emberwright';
import { ALT_OPTIONS, CLASSES, type AltId } from './classes';
import { CHEST_TRICKS, chestTrickOf, chestTrickText, chestTricksOf, type ChestTrickId } from './chesttricks';

/** A trick a hero can know: a Fusion's effect (won Keys teach it) or a chest's (content/chesttricks.ts). */
export type TrickId = TalentId | ChestTrickId;

/** `short`: the chest card's line. `text`: its whole line, where the Fusion's own names a Spark the trick doesn't have. `needs`: the skill slots it plays on; with one swapped for an ability option it does nothing. */
export const TRICKS: Partial<Record<TalentId, { short: string; text?: string; needs: number[] }>> = {
  brushFire: { short: 'Flame Wave sets foes burning', needs: [0] },
  pokerStep: { short: 'Blink stabs foes on your path', text: 'Blink stabs every foe on your path.', needs: [1] },
  redSpill: { short: 'Execution spreads the bleed', needs: [2] },
  shearSpin: { short: 'Rending Dash ends in a full spin', needs: [0] },
  rimRush: { short: 'Charge readies a double Rim Smash', needs: [0, 1] },
  spikeBloom: { short: 'Anvil Skin throws out spikes', needs: [2] },
  noonFlash: { short: 'Radiant Burst fires a sunbeam', needs: [0] },
  lampWalk: { short: 'Radiant Burst moves Sanctuary', needs: [0, 2] },
  crackLine: { short: 'Charged shots leave foes Brittle', needs: [] },
  hotCoat: { short: 'Molten Plating fires your cannon', needs: [0] },
};

/** A trick's name. */
export const trickName = (id: TrickId): string => { const c = chestTrickOf(id); return c ? CHEST_TRICKS[c.kind].name : TALENTS[id as TalentId].name; };

/** A trick's whole line. A chest's names the skill it sits on, so it needs the class. */
export function trickText(id: TrickId, cls: ClassId = 'emberwright', alts: readonly AltId[] = []): string {
  return chestTrickOf(id) ? chestTrickText(cls, id as ChestTrickId, alts) : TRICKS[id as TalentId]?.text ?? TALENTS[id as TalentId].text;
}

/** The line on its card and its button. */
export const trickShort = (id: TrickId, cls: ClassId, alts: readonly AltId[] = []): string => TRICKS[id as TalentId]?.short ?? trickText(id, cls, alts).replace(/\.$/, '');

/** The skill an ability option has swapped out from under this trick, by name; undefined when the trick works. */
export function trickMissing(cls: ClassId, id: TrickId, alts: readonly AltId[] = []): string | undefined {
  const c = chestTrickOf(id);
  const slot = (c ? (c.kind === 'spareTaper' ? [c.slot] : []) : TRICKS[id as TalentId]?.needs ?? []).find((s) => ALT_OPTIONS[cls].some((o) => o.slot === s && alts.includes(o.id)));
  return slot === undefined ? undefined : CLASSES[cls].abilities[slot].name;
}

/** The trick a run gives its hero: this class's own, and only with the skills it plays on. */
export function trickFor(cls: ClassId, id: string | undefined, alts?: readonly AltId[]): TrickId | undefined {
  return [...FUSIONS[cls], ...chestTricksOf(cls)].find((f) => f === id && !trickMissing(cls, f, alts));
}
