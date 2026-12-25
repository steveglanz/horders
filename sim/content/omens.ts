/**
 * Omens: tier modifiers that change how fights play, not just their numbers.
 * From tier 3 every fight carries Omens from a weekly rotation, so the tier
 * ladder plays differently each week. Each one asks for a different reaction.
 */
import { Rng } from '../rng';

export type OmenId = 'kindledDead' | 'sharedPain' | 'quickened' | 'warded' | 'volatileGround' | 'twiceFired' | 'closeRanks' | 'offTheLeash';

export interface OmenDef {
  id: OmenId;
  name: string;
  /** What it does, shown in the hub and the run HUD. */
  text: string;
  /** Batch 18 step 13: the same in a few words, for the Omens and Dares sheets; a tap there shows `text`. Open to Steve's veto. */
  short: string;
  /** What the player should do about it, shown as a tip. */
  tip: string;
  /**
   * Batch 16 step 5zj (5zf panel, 3 testers: "Kindled Dead!" over the hero named an Omen, not what hit them): what this
   * Omen's own mark is called when it hits, over the hero and on the loss screen. Its text says the same words, so the
   * Omen chip's tip ties the hit to the Omen. Words open to Steve's veto.
   */
  hit?: string;
}

// 13 Dec 2026 clarity pass 7 (kid playtest): no RPG words on screen. Elites and named foes are 'tough foes (gold or blue
// bar)': client NAME_COLOR elite gold, rare/named blue; the Omens check rank !== 'normal'; Volatile Ground -> Bursting Floor, Close Ranks -> Guarded Pack (ids unchanged).
export const OMENS: Record<OmenId, OmenDef> = {
  kindledDead: { id: 'kindledDead', name: 'Kindled Dead', short: 'Tough foes leave fire behind.', text: 'Tough foes (gold or blue health bar) leave a Fire Circle where they die.', tip: 'Step away after a kill.', hit: 'Fire Circle' },
  sharedPain: { id: 'sharedPain', name: 'Shared Pain', short: 'Tough foes heal when one dies.', text: 'When a tough foe (gold or blue bar) dies, the other tough foes heal 15%. Bosses never do.', tip: 'Wear packs down together.' },
  quickened: { id: 'quickened', name: 'Quickened', short: 'Foes cast faster.', text: 'Foe casts are 30% faster.', tip: 'Quench sooner.' },
  warded: { id: 'warded', name: 'Warded', short: 'Foes shield themselves once.', text: 'Foes (not bosses) get a shield worth 20% of their health the first time they drop below half.', tip: 'Save a big hit for the shield.' },
  volatileGround: { id: 'volatileGround', name: 'Bursting Floor', short: 'The floor bursts under you.', text: 'Every 15 seconds the floor bursts under you.', tip: 'Keep moving.' },
  // CP5 (29 Nov 2026, docs/design/omens.md): three more, each asking for a reaction the first five don't.
  twiceFired: { id: 'twiceFired', name: 'Twice Fired', short: 'Red circles burst twice.', text: 'Every red circle a foe casts bursts again a second later.', tip: "Don't step back in." },
  closeRanks: { id: 'closeRanks', name: 'Guarded Pack', short: 'Tough foes guard the rest.', text: 'While a tough foe (gold or blue bar) lives, the plain foes with it take half damage.', tip: 'Kill the tough foe first.' },
  offTheLeash: { id: 'offTheLeash', name: 'Off the Leash', short: 'Chasing foes lunge.', text: 'Every foe that chases you can lunge down a red lane.', tip: 'Roll off the red lane.' },
};

export const OMEN_IDS = Object.keys(OMENS) as OmenId[];

/** Omen tuning, kept here so balance changes are data changes. */
export const OMEN_TUNING = {
  kindledRadius: 90,
  kindledDelay: 1.1,
  kindledDamage: 35,
  /**
   * 25 Dec 2026: alone, one Fire Circle never costs more than this share of max health (Keys too since batch 20
   * step 1: at Key +20 to +50 circles were the rooms' biggest killer). The 35 was set before
   * HARDER (12 Dec) made every hit land up to 2.2 times as hard; it had grown to 27-46% of max health a circle for every class
   * but the Emberwright, and a week with this Omen cut casual wins at Coldmarrow tier 7 from 78 to 22 of 80.
   */
  kindledShare: 0.15,
  sharedPainHeal: 0.15,
  quickenedCast: 0.7,
  /**
   * Batch 15 step 9 (polish.md F1): Quickened never takes a cast under this (client/style.ts MIN_WARNING_SEC, 0.8 s):
   * a 1 s Searing Look or Chomp, which hits with no red mark of its own, fell to 0.7 s. A cast already shorter keeps its length.
   */
  quickenedFloor: 0.8,
  wardShare: 0.2,
  volatileEvery: 15,
  volatileRadius: 70,
  volatileDelay: 1.8,
  volatileDamage: 16,
  /** Twice Fired: the second burst comes this long after the first lands (at least the 0.8 s warning rule), at this share of its damage. */
  twiceDelay: 1,
  twiceDamage: 0.6,
  /** Close Ranks: damage a plain foe takes while an elite or named foe in the fight lives. */
  closeRanksTaken: 0.5,
  /** Extra loot luck per active Omen. */
  luckPerOmen: 0.08,
  /** Extra loot luck while a world boss lives and adds its Omen. */
  bossOmenLuck: 0.15,
};

/** The first tier that carries Omens. */
export const OMEN_FROM_TIER = 3;

/**
 * Whether a delve at this tier takes the world boss's Omen. From the first Omen tier only (first hour, batch 3 step 8,
 * 14 Dec 2026): the Delve sheet says "From tier 3, fights carry Omens", and at tier 2 the boss's Omen chip came with the
 * Foundry, the tier row and the Heat on the same first visit (tools/firsthour.cjs: one screen, too many new things).
 */
export function bossOmenAt(tier: number): boolean {
  return tier >= OMEN_FROM_TIER;
}

/**
 * How many Omens a tier carries: one more at tiers 3, 6, 9, 12 and 15 (CP5 tier rules, docs/design/tier-rules.md).
 * The tiers in between add a fixed rule instead (sim/content/tierrules.ts).
 */
export const OMEN_TIERS = [3, 6, 9, 12, 15];
export function omenCount(tier: number): number {
  return OMEN_TIERS.filter((t) => tier >= t).length;
}

/**
 * This week's Omen order, a fixed shuffle seeded by the week number. A tier
 * takes the first `omenCount(tier)`, so higher tiers add to lower ones rather
 * than replacing them. Pure: the client passes the week, the sim never reads
 * the clock.
 */
export function omensFor(tier: number, week: number): OmenId[] {
  return omenOrder(week).slice(0, omenCount(tier));
}

/** The week's full Omen order (omensFor takes a prefix of it; keys take a longer one). */
export function omenOrder(week: number): OmenId[] {
  const order = [...OMEN_IDS];
  const rng = new Rng(((week | 0) * 2654435761) ^ 0x51ed270b);
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Week number used for the rotation (weeks since 1 Jan 1970, a Thursday). */
export function weekOf(ms: number): number {
  return Math.floor(ms / (7 * 24 * 3600 * 1000));
}

/**
 * Batch 14 fix 7e (all-8 panel, 18 Dec 2026: three testers saw "one more Omen, 5 in all" beside a "6 Omens" chip and a
 * Key sheet's "8 Omens"). Where a delve's Omens come from, so every screen counts the same list and can say what the
 * extra ones are: the tier's (`omenCount`), the Key's extras (`keyOmens` past the tier's), and the living world boss's,
 * which the run adds unless the week already has it (World, same rule as the hub's chip).
 */
export interface OmenMakeup {
  /** Every Omen the delve carries, in the order the run's chips show them. */
  all: OmenId[];
  fromTier: number;
  fromKey: number;
  /** The world boss's Omen when it adds one the list didn't have. */
  boss?: OmenId;
}

export function omenMakeup(tier: number, omens: OmenId[], boss?: OmenId): OmenMakeup {
  const fromTier = Math.min(omenCount(tier), omens.length);
  const extra = boss && !omens.includes(boss) ? boss : undefined;
  return { all: extra ? [...omens, extra] : omens, fromTier, fromKey: omens.length - fromTier, boss: extra };
}

/** The tier row's Omen words for an Omen tier: the count matches the Omens chip (world boss's included). */
export function tierOmenWords(tier: number, m: OmenMakeup): string {
  const boss = m.boss ? ` with the world boss's ${OMENS[m.boss].name}` : '';
  if (tier === OMEN_FROM_TIER) return m.boss ? `its first Omen, ${m.all.length} in all${boss}.` : 'its first Omen.';
  return `one more Omen, ${m.all.length} in all${boss}.`;
}

/** The Key sheet's line under its count when the Omens come from more than the tier: "5 from tier 15, 2 for Key +11, Warded from the world boss." */
export function keyOmenWords(tier: number, keyLevel: number, m: OmenMakeup): string {
  if (!m.fromKey && !m.boss) return '';
  const parts = [`${m.fromTier} from tier ${tier}`];
  if (m.fromKey) parts.push(`${m.fromKey} for Key +${keyLevel}`);
  if (m.boss) parts.push(`${OMENS[m.boss].name} from the world boss`);
  return `${parts.join(', ')}.`;
}
