/**
 * Batch 16 step 5zzzn (5zzzm panel, veteran: Heir's Prism "rank 3 of 3 · 22% to a nearby foe" over "15% extra damage to
 * a nearby foe"): what a Treasure's rule does, with the number the fight uses at its rank (treasureValue). Everything
 * that prints a Mythic power, a weapon effect or a set bonus a hero may hold as a Treasure reads it from here; the texts
 * in items.ts and sets.ts are rank 1's.
 */
import { MYTHICS, MythicId, TreasureRule, WEAPON_FX, WeaponFxId, ruleId, treasureOfRule, treasureValue } from './items';
import { SETS, SetId } from './sets';

/** A number as the texts write it: at most two decimals, no trailing zeros. */
const num = (v: number) => String(Math.round(v * 100) / 100);
const pct = (v: number) => `${num(v * 100)}%`;

/** For each rule: the words of its rank 1 text that carry its main number, and the same words at another number. */
export const RANK_WORDS: Record<MythicId | WeaponFxId, [string, (v: number) => string]> = {
  phoenixFeather: ['half health', (v) => `${pct(v)} health`],
  giantsBane: ['+30% damage', (v) => `+${pct(v - 1)} damage`],
  gluttonsGem: ['+25%', (v) => `+${pct(v)}`],
  splittingCinders: ['15%', pct],
  wanderersWake: ['50% sooner', (v) => `${pct(1 - v)} sooner`],
  bankedHeart: ['15 Heat', (v) => `${num(v)} Heat`],
  mirrorstep: ['half damage', (v) => `${pct(v)} damage`],
  redLedger: ['below 50% health', (v) => `below ${pct(v)} health`],
  tetheredShield: ['for 4s', (v) => `for ${num(v)}s`],
  ringwallVow: ['for 20%', (v) => `for ${pct(v)}`],
  anchoredDawn: ['50% longer', (v) => `${pct(v - 1)} longer`],
  eclipseGlass: ['40% more damage', (v) => `${pct(v - 1)} more damage`],
  moltenCore: ['half of it', (v) => `${pct(v)} of it`],
  clinkerCrown: ['twice as long', (v) => `${num(v)} times as long`],
  ventWard: ['8%', pct],
  pressTurn: ['6%', pct],
  ladleCool: ['30%', pct],
  frontGuard: ['6%', pct],
  decreeRelief: ['8%', pct],
  anvilBrace: ['15%', pct],
  crawExit: ['20%', pct],
  piercingCinders: ['first small foe they hit', (v) => `first ${num(v)} small foes they hit`],
  bankedFlame: ['2.5 times', (v) => `${num(v)} times`],
  castCutter: ['35%', (v) => pct(v - 1)],
  worryingEdge: ['2.5%', pct],
  rallyingSweep: ['2 more Resolve', (v) => `${num(v)} more Resolve`],
  wardingSweep: ['1.5%', pct],
  tenderLight: ['is doubled', (v) => `is ${num(v)} times as big`],
  rebukingLight: ['25%', (v) => pct(v - 1)],
  clingingSlag: ['6 a second', (v) => `${num(v)} a second`],
  temperedLob: ['3 more Slag', (v) => `${num(v)} more Slag`],
};

/** A Mythic power's or weapon effect's text at a Treasure rank (1: today's, and a plain piece's). */
export function effectText(id: MythicId | WeaponFxId, rank = 1): string {
  const text = id in MYTHICS ? MYTHICS[id as MythicId].text : WEAPON_FX[id as WeaponFxId].text;
  const v = treasureOfRule(id) ? treasureValue(id, rank) : undefined;
  if (v === undefined || v === treasureValue(id, 1)) return text;
  const [words, at] = RANK_WORDS[id];
  return text.replace(words, at(v));
}

/** A set's share, as its live chip says it: "+10%", "+12.5%" with a rank 3 Treasure of the set worn. */
export function setShare(set: SetId, base: number, rank = 1): string {
  return `+${pct(base * treasureValue(set, rank))}`;
}

/**
 * A set bonus (0: 2 pieces, 1: 3 pieces) at a Treasure rank: every share in it grows with the rank, except where the
 * bonus also acts on an ally, who gets it at their own rank (SetDef.top writes that line out).
 */
export function setBonusText(set: SetId, piece: 0 | 1, rank = 1): string {
  const k = treasureValue(set, rank);
  const text = SETS[set].bonus[piece];
  if (k === 1) return text;
  return SETS[set].top?.[piece] ?? text.replace(/(\d+(?:\.\d+)?)%/g, (_, n) => `${num(Number(n) * k)}%`);
}

/** A Treasure rule's whole text at a rank: the Journal's page. */
export function ruleText(rule: TreasureRule, rank = 1): string {
  if ('set' in rule) return `2 pieces: ${setBonusText(rule.set, 0, rank)} 3 pieces: ${setBonusText(rule.set, 1, rank)}`;
  return effectText(ruleId(rule) as MythicId | WeaponFxId, rank);
}
