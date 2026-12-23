/**
 * The Forge: the first use for embers. Upgrade raises an item's level and
 * rescales its stats; Temper rerolls its weakest bonus stat. Pure functions
 * over the hero, seeded from the hero's forge counter so a server can re-check
 * every result the same way it re-checks loot.
 */
import { Rng } from './rng';
import { heroMaxLevel, type HeroProfile } from './hero';
import { MAX_TIER } from './content/scaling';
import { AMULET, AmuletBuff, Item, RING, Rarity, SLOT_MAIN, STATS, Stat, amuletBuff, amuletTemper } from './content/items';
import { KEYS, keyIlvl } from './content/keys';

/**
 * Forge cap: the best item level the hero can currently find (hero level plus
 * the highest tier unlocked) plus one. So the Forge keeps a favourite item
 * level with fresh drops, and slightly ahead, but never runs away from them.
 */
export const FORGE_LEVEL_LEAD = 1;

const RARITY_COST: Record<Rarity, number> = { common: 0.5, uncommon: 0.75, rare: 1, epic: 1.5, legendary: 1.75, mythic: 2 };

/** Embers to raise an item by one level. */
export function upgradeCost(it: Item): number {
  return Math.ceil((4 + it.ilvl * 1.5) * RARITY_COST[it.rarity]);
}

/** Embers to temper an item (reroll its weakest bonus stat). */
export function temperCost(it: Item): number {
  return Math.ceil((6 + it.ilvl) * RARITY_COST[it.rarity]);
}

export function maxForgeLevel(h: HeroProfile): number {
  return h.level + Math.max(0, h.maxTier - 1) + FORGE_LEVEL_LEAD + keyForgeLead(h);
}

/**
 * Batch 6 fix step 6a: the best Delver's Key this hero has won (any place) raises the Forge cap by as many item levels
 * as a key run of that level adds to its loot, so the Forge keeps pace with Key drops past the level and tier caps.
 * Fix step 6e: the best Keys won in the other places add one more level per 10 of their Key levels together
 * (KEYS.otherForgePerLevel), so a Key or built-up-fire win away from the top Key still feeds the Forge it pays.
 */
export function keyForgeLead(h: Pick<HeroProfile, 'keyBest'>): number {
  const bests = Object.values(h.keyBest ?? {}).map((n) => Math.max(0, Math.floor(n ?? 0))).sort((a, b) => b - a);
  const others = bests.slice(1).reduce((a, n) => a + n, 0);
  return keyIlvl(bests[0] ?? 0) + Math.floor(others * KEYS.otherForgePerLevel);
}

/**
 * Batch 7 fix step 5b: Refire, the ember sink past the caps. The 20-hour run held 109,310 embers by hour 20: once the
 * Key ladder stops, the Forge cap stops and Key wins (8 embers a level) pay into nothing. A hero who has beaten tier 15
 * may Refire a worn or carried piece one item level past the Forge cap. Each level over the cap
 * costs a quarter Upgrade more than the last (1.25 Upgrades, then 1.5, 1.75, ...), so gear keeps climbing in sight
 * but slows as a piece goes further over (pastcaps at Key +99: about 2 gear an hour, embers held under ~1,100), and
 * a new best Key that lifts the cap makes the pieces over it cheap again. See docs/design/keys.md "Refire".
 */
export const REFIRE: { step: number } = {
  /** Extra Upgrades' worth per level over the cap: cost = upgradeCost x (1 + step x levels over, counting this one). */
  step: 0.25,
};

/**
 * Refire is open: tier 15 beaten, at any level. Batch 17 step 12g (23 Dec 2026): it also waited for level 20, 3 to 4 hours
 * after the first tier 15 win, so every worn piece sat at the cap and embers piled up (1,663 on one 20-hour run). A level
 * still lifts the cap by one, which makes the pieces over it cheaper again. Design call, open to Steve's veto.
 */
export function refireOpen(h: Pick<HeroProfile, 'maxTier'>): boolean {
  return h.maxTier > MAX_TIER;
}

/**
 * Past the caps: level cap reached and tier 15 beaten. What a won Key adds there (the sure piece, KEYS.lootOver, and the
 * effects) and a plain win's Forge pay (KEYS.plainShare) wait for this: until then levels still come, and embers do not
 * run short.
 */
export function pastCaps(h: Pick<HeroProfile, 'level' | 'maxTier'>): boolean {
  return h.level >= heroMaxLevel() && refireOpen(h);
}

/** Levels this item's next raise would sit over the Forge cap (0 below the cap: a plain Upgrade). */
export function refireOver(h: HeroProfile, it: Item): number {
  return Math.max(0, it.ilvl + 1 - maxForgeLevel(h));
}

/** Embers for the item's next raise: a plain Upgrade below the cap, a Refire over it. */
export function forgeCost(h: HeroProfile, it: Item): number {
  return Math.ceil(upgradeCost(it) * (1 + REFIRE.step * refireOver(h, it)));
}

/** `equipFirst`: refused because Equip already gives the piece this level for free (forgeCarry). */
export type ForgeCheck = { ok: true; cost: number; refire?: boolean } | { ok: false; cost: number; reason: string; refire?: boolean; equipFirst?: boolean };

/** Batch 16 step 5zzzd: why a spare piece can't be raised yet (the button's tip, and a line under it). */
export const EQUIP_FIRST = 'Equip it before you Upgrade it: your Forge levels carry over, so an Upgrade now would be wasted';

export function canUpgrade(h: HeroProfile, it: Item): ForgeCheck {
  const over = refireOver(h, it);
  const cost = forgeCost(h, it);
  // Batch 16 step 5zzzd: while a spare piece would take over Forge levels from the worn one, a paid level only takes the
  // place of a free one: it goes on at the same item level either way. So Equip comes first, and no embers are lost.
  if (forgeCarry(h, it) > 0) return { ok: false, cost, equipFirst: true, reason: EQUIP_FIRST };
  if (over > 0 && !refireOpen(h)) return { ok: false, cost: upgradeCost(it), reason: `Item level is capped at ${maxForgeLevel(h)}. Level up or open a higher tier to raise it` };
  if (over > 0) return h.embers < cost ? { ok: false, cost, refire: true, reason: `Refire needs ${cost} embers` } : { ok: true, cost, refire: true };
  if (h.embers < cost) return { ok: false, cost, reason: `Needs ${cost} embers` };
  return { ok: true, cost };
}

export function canTemper(h: HeroProfile, it: Item): ForgeCheck {
  const cost = temperCost(it);
  if (it.stats.length < 2 && !amuletTemper(it)) return { ok: false, cost, reason: 'Common items have no bonus stat to temper' };
  if (h.embers < cost) return { ok: false, cost, reason: `Needs ${cost} embers` };
  return { ok: true, cost };
}

/** Stat value per level the same way loot rolls it (item level + 5 base). */
function base(ilvl: number): number {
  return ilvl + 5;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/** The item's stats one item level up, as an Upgrade or Refire would set them (the item is not changed). */
export function raisedStats(it: Item): Item['stats'] {
  const ratio = base(it.ilvl + 1) / base(it.ilvl);
  const main = SLOT_MAIN[it.slot];
  return it.stats.map((s, k) =>
    k === 0 && s.stat === main
      ? { stat: s.stat, value: round1(STATS[main].perLevel * base(it.ilvl + 1) * 1.6 * (it.strong ? RING.stats : 1)) }
      : { stat: s.stat, value: round1(s.value * ratio) });
}

/**
 * Batch 16 step 5h (min-maxer: "show +X% damage on the Refire button before I pay"): what the next Upgrade or Refire
 * adds, stat by stat, in the item card's words ("+0.5% damage, +4 health"). '' when nothing would change.
 * Batch 16 step 5zzv (5zzu's words; both Key testers: crit at 228.7%, "past 100% adds nothing", yet Refire led with
 * "+0.8% crit chance"): with `critFull` (statsheet.ts critFull) crit is left out, and a raise of nothing else says so.
 */
export function upgradeGain(it: Item, critFull = false): string {
  const next = raisedStats(it);
  const text = next.map((s, k) => {
    if (critFull && s.stat === 'crit') return '';
    const d = round1(s.value - it.stats[k].value);
    const text = d > 0 ? STATS[s.stat].format(d) : '';
    return /^\+0(\.0)?%? /.test(text) ? '' : text;
  }).filter(Boolean).join(', ');
  return text || !critFull || !it.stats.some((s) => s.stat === 'crit') ? text : CRIT_FULL_GAIN;
}
/** What a raise that only adds crit says once every hit already crits. */
export const CRIT_FULL_GAIN = 'nothing more, every hit already crits';

/** Raises the item one level. Returns false (and changes nothing) if not allowed. */
export function upgradeItem(h: HeroProfile, itemId: string): boolean {
  const it = h.inventory.find((i) => i.id === itemId);
  if (!it) return false;
  const check = canUpgrade(h, it);
  if (!check.ok) return false;
  it.stats = raisedStats(it);
  it.ilvl++;
  it.forged = (it.forged ?? 0) + 1;
  h.embers -= check.cost;
  h.forged = (h.forged ?? 0) + 1;
  return true;
}

/**
 * Batch L step L2 (loot-chase.md 2d): Forge levels move to the new piece. A piece put on in a slot keeps the higher of
 * its own Forge levels and those of the piece it replaces there, so a fresh drop is never a step back from a Forged
 * piece and the Forge never makes loot pointless. The rise stops at the highest of the piece's own item level, the old
 * piece's and the Forge cap (maxForgeLevel), so it never lifts a piece past what the old one reached. The old piece
 * keeps its own levels (only one piece a slot is worn, so nothing doubles). Free, no embers.
 * Returns the item levels `it` would gain if worn now (0 when it is already worn or the slot's piece has fewer).
 */
export function forgeCarry(h: HeroProfile, it: Item): number {
  const wornId = h.equipped[it.slot];
  if (!wornId || wornId === it.id) return 0;
  const old = h.inventory.find((i) => i.id === wornId);
  if (!old) return 0;
  const want = (old.forged ?? 0) - (it.forged ?? 0);
  if (want <= 0) return 0;
  const top = Math.max(it.ilvl, old.ilvl, maxForgeLevel(h));
  return Math.max(0, Math.min(want, top - it.ilvl));
}

function wornForged(h: HeroProfile, it: Item): number {
  const old = h.inventory.find((i) => i.id === h.equipped[it.slot]);
  return old && old.id !== it.id ? old.forged ?? 0 : 0;
}

/** `it` as it would be worn: a copy raised by forgeCarry's levels (`it` itself when there are none). */
export function asWorn(h: HeroProfile, it: Item): Item {
  const n = forgeCarry(h, it);
  if (!n && wornForged(h, it) <= (it.forged ?? 0)) return it;
  const out: Item = { ...it, stats: it.stats.map((s) => ({ ...s })) };
  for (let k = 0; k < n; k++) { out.stats = raisedStats(out); out.ilvl++; }
  // The slot's Forge levels go on with it in full, even when the rise stopped short, so the next piece carries them too.
  out.forged = Math.max(it.forged ?? 0, wornForged(h, it));
  return out;
}

/** Puts forgeCarry's levels on `it` in place (equip calls it just before the piece goes on). */
export function carryForge(h: HeroProfile, it: Item): number {
  const raised = asWorn(h, it);
  if (raised === it) return 0;
  const n = raised.ilvl - it.ilvl;
  // (n can be 0: the piece already sat at the old one's level, but it still takes the slot's Forge levels to pass on.)
  it.stats = raised.stats;
  it.ilvl = raised.ilvl;
  it.forged = raised.forged;
  return n;
}

/** Which of `it`'s stats a Temper rerolls: the weakest bonus stat relative to what an average roll would give (index). */
function temperSlot(it: Item): number {
  let worst = 1;
  let worstShare = Infinity;
  for (let k = 1; k < it.stats.length; k++) {
    const s = it.stats[k];
    const share = s.value / (STATS[s.stat].perLevel * base(it.ilvl) * 0.95);
    if (share < worstShare) { worstShare = share; worst = k; }
  }
  return worst;
}

/**
 * Batch 16 step 5n (min-maxer, 20 Dec panel: "Temper doesn't say which stat it rerolls"): the stat a Temper would
 * reroll now, or undefined when the item has no bonus stat.
 */
export function temperTarget(it: Item): { stat: Stat; value: number } | undefined {
  // Batch L step L4: an amulet's Temper rerolls its skill buff, not a stat.
  return it.stats.length > 1 && !amuletTemper(it) ? it.stats[temperSlot(it)] : undefined;
}

/**
 * Rerolls the weakest bonus stat (by its share of a fresh roll's average)
 * into a different stat the item doesn't have, at the item's level.
 */
export function temperItem(h: HeroProfile, itemId: string): { from: Stat; to: Stat } | null {
  const it = h.inventory.find((i) => i.id === itemId);
  if (!it) return null;
  const check = canTemper(h, it);
  if (!check.ok) return null;
  const rng = new Rng((hashId(it.id) * 2654435761) ^ ((h.forged ?? 0) + 1) * 40503);
  // Batch L step L4: on an amulet a Temper rerolls the skill buff instead (temperAmulet); its stats stay.
  if (amuletTemper(it)) return null;
  const worst = temperSlot(it);
  const have = new Set(it.stats.map((s) => s.stat));
  const pool = (Object.keys(STATS) as Stat[]).filter((s) => !have.has(s));
  if (!pool.length) return null;
  const from = it.stats[worst].stat;
  const to = pool[rng.int(pool.length)];
  // Batch L step L3: a strong ring's new stat keeps its RING.stats share.
  it.stats[worst] = { stat: to, value: round1(STATS[to].perLevel * base(it.ilvl) * rng.range(0.85, 1.2) * (it.strong ? RING.stats : 1)) };
  h.embers -= check.cost;
  h.forged = (h.forged ?? 0) + 1;
  return { from, to };
}

function hashId(id: string): number {
  let x = 2166136261;
  for (let i = 0; i < id.length; i++) x = Math.imul(x ^ id.charCodeAt(i), 16777619);
  return x >>> 0;
}

/**
 * Batch L step L4 (loot-chase.md 2f): Temper on a Rare-or-better amulet rerolls its skill buff: any of the AMULET.buffs
 * (the same one can come back), at a fresh percent inside the amulet's rarity band. Seeded like a stat Temper, so a
 * server can re-check it. An amulet found before L4 has no buff yet; its first Temper rolls one. Returns the buff
 * before (if any) and after, or null when it can't be done.
 */
export function temperAmulet(h: HeroProfile, itemId: string): { from?: AmuletBuff; to: AmuletBuff } | null {
  const it = h.inventory.find((i) => i.id === itemId);
  if (!it) return null;
  const from = amuletBuff(it);
  const band = AMULET.pct[it.rarity];
  if (!amuletTemper(it) || !band) return null;
  const check = canTemper(h, it);
  if (!check.ok) return null;
  const rng = new Rng((hashId(it.id) * 2654435761) ^ ((h.forged ?? 0) + 1) * 40503);
  const b = AMULET.buffs[rng.int(AMULET.buffs.length)];
  const to: AmuletBuff = { slot: b.slot, kind: b.kind, pct: band[0] + rng.int(band[1] - band[0] + 1) };
  it.amulet = to;
  h.embers -= check.cost;
  h.forged = (h.forged ?? 0) + 1;
  return { from, to };
}
