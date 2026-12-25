/**
 * Batch 19 step 6 (25 Dec 2026, both veterans of the 5zzzzzv panel: "fewer drops, and each one a real question against what
 * I wear"): what a won delve's chest holds for a hero past the caps. Over hours 10 to 20 no piece found was ever better than
 * the worn one, nor a trade for it, so:
 * - the chest brings one rival, a piece at the item level worn in its slot that is better or a trade (wearVerdict), and
 *   gives something a player can feel (RIVAL.min);
 * - every other find that is weaker than the worn piece breaks down for its embers, so nothing dead reaches the Bags.
 * Design call, open to Steve's veto. docs/design/loot-chase.md section 51.
 */
import { Rng } from './rng';
import { classHp } from './statsheet';
import { equippedItems, gearPower, heroScore, keyLevelOf, loadoutFrom, makeItem, statsAt, wearVerdict, equipPreview, type HeroProfile, type RunChest } from './hero';
import { pastCaps } from './forge';
import { keyPieceShare } from './content/keys';
import { RARITY, SLOTS, TREASURES, TREASURE_MAX_RANK, type Item, type Slot } from './content/items';
import type { RunSummary } from './world';

export const RIVAL = {
  /** false: chests past the caps as before batch 19 step 6. */
  on: true,
  /** The least a rival gives, in percent of damage or of max health, or points of move speed (or it changes an effect). */
  min: 2,
  /** How far under the worn piece's score one may sit and still be a trade. Without it a hero who takes the trades wears the best rolls there are within a few hours, and nothing beats those. */
  near: 0.03,
  /** Rolls tried for each spare Treasure, and for a plain piece of the slot. */
  rolls: 24,
  plainRolls: 40,
};

/** Whether this win's chest holds a rival: past the caps, any chest but a Wooden one; a lower picked Key has it as often as its sure piece. */
export function rivalDue(hero: HeroProfile, seed: number, s: RunSummary, chest: RunChest | undefined, ownKey: number): boolean {
  if (!RIVAL.on || !chest || !s.victory || s.bounty !== undefined || !pastCaps(hero) || chest.kind === 'wooden') return false;
  const share = s.keyLevel ? keyPieceShare(s.keyLevel, ownKey || keyLevelOf(hero, s.dungeon ?? 'kiln')) : 1;
  return share >= 1 || new Rng(seed ^ 0x21a7c3d).next() < share;
}

/** Whether putting `it` on is a real question: better or a trade, for a gain a player can feel. */
function realQuestion(hero: HeroProfile, it: Item): boolean {
  const v = wearVerdict(hero, it);
  if (v.kind !== 'better' && v.kind !== 'trade') return false;
  const before = equippedItems(hero), after = equippedItems(equipPreview(hero, it).hero);
  const a = gearPower(hero, before), b = gearPower(hero, after);
  const speed = loadoutFrom(hero.passives, after).speedMult - loadoutFrom(hero.passives, before).speedMult;
  return v.parts.some((p) => /^a .*effect$/.test(p)) || b.dmg / a.dmg - 1 >= RIVAL.min / 100
    || (b.hp - a.hp) / (classHp(hero.cls ?? 'emberwright') + a.hp) >= RIVAL.min / 100 || speed >= RIVAL.min / 100;
}

/**
 * Makes the rival and puts it in the bags: a Treasure the hero holds but doesn't wear, raised to the level worn in its slot
 * (with a fresh roll when its own is no match), or a plain Mythic. Slots are tried in random order. A new piece takes the
 * id `i${hero.nextItemId}`. Undefined when nothing found is a real question.
 */
export function addRival(hero: HeroProfile, seed: number, s: RunSummary, chest: RunChest): Item | undefined {
  const rng = new Rng(seed ^ 0x6c8e9cf5);
  const cls = hero.cls ?? 'emberwright', worn = equippedItems(hero);
  const mix = <T>(list: readonly T[]): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Rings stay rare (batch L step L3): only from the two chests that hold them.
  const slots = mix(SLOTS.filter((sl: Slot) => sl !== 'ring' || chest.kind === 'gilded' || chest.kind === 'hoard'));
  for (const slot of slots) {
    const cur = worn.find((i) => i.slot === slot);
    if (!cur) continue;
    // A piece's own Forge levels are the worn one's, so putting it on lifts it no further.
    const forged = cur.forged ? { forged: cur.forged } : {};
    const id = `i${hero.nextItemId}`;
    const floor = heroScore(hero, cur) * (1 - RIVAL.near);
    /** The strongest of `tries` that is a real question. */
    const best = (tries: Item[]): Item | undefined => tries.map((it) => ({ it, score: heroScore(hero, it) })).filter((x) => x.score >= floor).sort((a, b) => b.score - a.score)
      .find(({ it }) => realQuestion({ ...hero, inventory: [...worn, it] }, it))?.it;
    const roll = (spare?: Item) => makeItem(rng, id, slot, 'mythic', cur.ilvl, cls, s.dungeon, spare ? { ...TREASURES[spare.treasure!], slot } : undefined, !spare);
    for (const spare of mix(hero.inventory.filter((i) => i.treasure && i.slot === slot && i.id !== cur.id && i.ilvl < cur.ilvl))) {
      const base: Item = { ...spare, ...forged, rival: true, rank: Math.min(TREASURE_MAX_RANK, (spare.rank ?? 1) + 1), ilvl: cur.ilvl };
      const tries = [{ ...base, stats: statsAt(spare, cur.ilvl) }];
      for (let k = 0; k < RIVAL.rolls; k++) {
        const r = roll(spare);
        tries.push({ ...base, rarity: r.rarity, stats: r.stats, ...(r.strong ? { strong: true as const } : {}), ...(r.ringFx ? { ringFx: r.ringFx } : {}) });
      }
      const hit = best(tries);
      if (hit) return Object.assign(spare, hit);
    }
    // A plain piece has no power of its own: past the caps the hero holds that power's Treasure (convertBag would take it).
    const plain = Array.from({ length: RIVAL.plainRolls }, (): Item => {
      const it: Item = { ...roll(), ...forged, rival: true };
      delete it.mythic;
      delete it.weaponFx;
      return it;
    });
    const hit = best(plain);
    if (hit) {
      hero.nextItemId++;
      hero.inventory.push(hit);
      return hit;
    }
  }
  return undefined;
}

/** Breaks down this run's finds that the hero has no use for: weaker than the worn piece and no Treasure. Never a worn one. */
export function breakDead(hero: HeroProfile, fresh: readonly Item[], keep?: Item): { pieces: number; embers: number } | undefined {
  const worn = new Set(Object.values(hero.equipped));
  const dead = fresh.filter((it) => it !== keep && !it.treasure && !worn.has(it.id) && hero.inventory.includes(it) && ['worse', 'same'].includes(wearVerdict(hero, it).kind));
  if (!dead.length) return undefined;
  hero.inventory = hero.inventory.filter((i) => !dead.includes(i));
  const embers = dead.reduce((n, it) => n + RARITY[it.rarity].salvage, 0);
  hero.embers += embers;
  return { pieces: dead.length, embers };
}
