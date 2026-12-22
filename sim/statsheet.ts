/**
 * Batch 16 step 5h (19 Dec panel, min-maxer Clarity 5: "no stat sheet anywhere: damage, crit, attack speed, health"):
 * the hero's numbers as they walk into a delve, each with where it comes from (class, gear, talents). Pure: it reads
 * the same loadout and tree points the sim reads (sim/world.ts dmgMult, critChance, volleyCooldown, moveSpeed,
 * pickupRadius and the start-of-run health), so the sheet and the fight can't drift apart without a test failing.
 *
 * What it leaves out on purpose (all change inside a delve, not before it): Run level growth, Sparks, the Relic,
 * Grit, Omens, set bonuses, Treasure rules and the tree's conditional nodes ("while above half health" and the like).
 * The sheet's foot line says so.
 */
import { CLASSES, SLAG_GUNNER } from './content/classes';
import type { ClassId } from './content/emberwright';
import { TREE, TREE_NODES, type TreeNodeId } from './content/trees';
import type { Item } from './content/items';
import { HeroProfile, loadoutFrom, equippedItems } from './hero';
import { SLAG_KIT } from './world';

export type SheetStat = 'health' | 'damage' | 'haste' | 'crit' | 'speed' | 'reach';

export interface SheetPart {
  from: 'Class' | 'Base' | 'Gear' | 'Talents';
  /** Shown as written ("120", "+12.5%"). */
  text: string;
  value: number;
}

export interface SheetRow {
  id: SheetStat;
  name: string;
  /** The total as shown ("349", "+24.5%", "9.0%"). */
  total: string;
  /** The total as a number: health in points, the rest in percent. */
  value: number;
  parts: SheetPart[];
  /** One short line on what the number does, for the row's tip. */
  does: string;
}

/** Crit chance every hero starts with (sim/world.ts critChance). */
export const BASE_CRIT = 0.05;
/** A crit's multiplier with no keystone (sim/world.ts damageEnemy). */
export const CRIT_MULT = 2;
/** Damage growth per Run level inside a delve (sim/world.ts dmgMult: 1 + 0.03 x (run level - 1)). */
export const RUN_LEVEL_DMG = 0.03;

/** The tree node that speeds each class's basic attack, and its step per point (sim/world.ts cooldown getters). */
const HASTE_NODE: Partial<Record<ClassId, { id: TreeNodeId; step: number }>> = {
  emberwright: { id: 'brisk', step: TREE.briskHaste },
  duskblade: { id: 'pace', step: TREE.paceHaste },
  lumen: { id: 'lilt', step: TREE.liltHaste },
  slagbinder: { id: 'reload', step: TREE.reloadHaste },
};
/** Crit chance per point, by node (sim/world.ts critChance). */
const CRIT_NODES: { id: TreeNodeId; step: number }[] = [
  { id: 'whet', step: TREE.whetCrit },
  { id: 'spark', step: TREE.sparkCrit },
  { id: 'dazzle', step: TREE.dazzleCrit },
];
/** Keystones that raise a crit's multiplier (sim/world.ts damageEnemy). */
const CRIT_KEYS: { id: TreeNodeId; step: number }[] = [
  { id: 'glint', step: TREE.glintCrit },
  { id: 'noonday', step: TREE.noondayCrit },
];

const pct = (x: number) => `${x >= 0 ? '+' : ''}${(Math.round(x * 10) / 10).toFixed(1)}%`;
const r1 = (x: number) => Math.round(x * 10) / 10;

/** The crit multiplier this hero's tree gives (2, or 2.2 with Glint or Noonday). */
export function critMult(h: Pick<HeroProfile, 'passives'>): number {
  return CRIT_MULT + CRIT_KEYS.reduce((a, k) => a + k.step * (h.passives[k.id] ?? 0), 0);
}

/**
 * A class's own health, before gear and the tree. The Slagbinder plays as the gunner (SLAG_GUNNER), who carries less
 * (sim/world.ts SLAG_KIT.gunnerHp).
 */
export function classHp(cls: ClassId): number {
  return CLASSES[cls].baseHp - (cls === 'slagbinder' && SLAG_GUNNER ? SLAG_KIT.gunnerHp : 0);
}

/** The hero's stat sheet, in the order the Hero tab lists it. */
export function heroSheet(h: HeroProfile): SheetRow[] {
  const cls: ClassId = h.cls ?? 'emberwright';
  const items = equippedItems(h);
  const lo = loadoutFrom(h.passives, items);
  const gearOnly = loadoutFrom({}, items);
  const pts = (id: TreeNodeId) => (TREE_NODES[id]?.cls === cls ? h.passives[id] ?? 0 : 0);
  const row = (id: SheetStat, name: string, value: number, total: string, does: string, parts: SheetPart[]): SheetRow =>
    ({ id, name, value, total, does, parts: parts.filter((p) => p.from === 'Class' || p.from === 'Base' || p.value !== 0) });

  // Health: the class's base plus every health point gear and the tree give (the run starts at full).
  const base = classHp(cls);
  const talentHp = loadoutFrom(h.passives, []).maxHpBonus;
  const gearHp = lo.maxHpBonus - talentHp;
  const hp = base + lo.maxHpBonus;
  // Damage: the loadout's multiplier (gear Power, and old Might points) over every hit.
  const dmg = (lo.dmgMult - 1) * 100;
  const gearDmg = (gearOnly.dmgMult - 1) * 100;
  // Attack speed: gear Haste (and old Alacrity points) times the class's tree node for its basic attack.
  const hn = HASTE_NODE[cls];
  const treeHaste = hn ? hn.step * pts(hn.id) : 0;
  const haste = (lo.hasteMult * (1 + treeHaste) - 1) * 100;
  const gearHaste = (gearOnly.hasteMult - 1) * 100;
  // Crit: 5% for everyone, gear Precision, and the tree's crit nodes; a crit hits for 2x (2.2x with a keystone).
  const treeCrit = CRIT_NODES.reduce((a, n) => a + n.step * pts(n.id), 0) * 100;
  const gearCrit = lo.critBonus * 100;
  const crit = BASE_CRIT * 100 + gearCrit + treeCrit;
  // Move speed and pickup range: gear Swiftness and Reach, and the Bulwark's Stride.
  const speed = (lo.speedMult - 1) * 100;
  const gearSpeed = (gearOnly.speedMult - 1) * 100;
  const reach = (lo.pickupMult - 1) * 100;

  return [
    row('health', 'Health', hp, String(hp), 'Health you start each delve with.', [
      { from: 'Class', text: String(base), value: base },
      { from: 'Gear', text: `+${gearHp}`, value: gearHp },
      { from: 'Talents', text: `+${talentHp}`, value: talentHp },
    ]),
    row('damage', 'Damage', r1(dmg), pct(dmg), 'More damage on every hit you deal.', [
      { from: 'Gear', text: pct(gearDmg), value: r1(gearDmg) },
      { from: 'Talents', text: pct(dmg - gearDmg), value: r1(dmg - gearDmg) },
    ]),
    row('haste', 'Attack speed', r1(haste), pct(haste), cls === 'slagbinder' ? 'Your attack and Cannon come round faster.' : 'Your attack comes round faster.', [
      { from: 'Gear', text: pct(gearHaste), value: r1(gearHaste) },
      { from: 'Talents', text: pct(haste - gearHaste), value: r1(haste - gearHaste) },
    ]),
    row('crit', 'Crit chance', r1(crit), `${(Math.round(crit * 10) / 10).toFixed(1)}%`, `Chance a hit lands as a crit, for ${critMult(h).toFixed(1).replace(/\.0$/, '')} times the damage.${crit >= 100 ? ' At 100% every hit already crits, so more adds nothing.' : ''}`, [
      { from: 'Base', text: `${BASE_CRIT * 100}%`, value: BASE_CRIT * 100 },
      { from: 'Gear', text: pct(gearCrit), value: r1(gearCrit) },
      { from: 'Talents', text: pct(treeCrit), value: r1(treeCrit) },
    ]),
    row('speed', 'Move speed', r1(speed), pct(speed), 'How fast you walk, over your class\'s own pace.', [
      { from: 'Gear', text: pct(gearSpeed), value: r1(gearSpeed) },
      { from: 'Talents', text: pct(speed - gearSpeed), value: r1(speed - gearSpeed) },
    ]),
    row('reach', 'Pickup range', r1(reach), pct(reach), 'How far away dropped XP flies to you.', [
      { from: 'Gear', text: pct(reach), value: r1(reach) },
    ]),
  ];
}

/** True when every hit of this hero already crits (100% or more) with `it` worn in its slot, so more crit adds nothing. */
export function critFull(h: HeroProfile, it: Item): boolean {
  const worn = { ...h, equipped: { ...h.equipped, [it.slot]: it.id } };
  return (heroSheet(worn).find((r) => r.id === 'crit')?.value ?? 0) >= 100;
}

/** The sheet's foot line: what grows inside a delve and isn't counted above. */
export const SHEET_FOOT = `In a delve: +${RUN_LEVEL_DMG * 100}% damage each Run level, and Sparks, your Relic, sets and Treasures add more.`;
