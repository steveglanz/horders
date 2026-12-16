/**
 * Batch 8 step 4 (16 Dec 2026): "you can see yourself get stronger past the caps". The batch 7 panel's veteran (hour-10
 * save) found no "you are stronger" moment: win screens listed green items without saying any beat what he wore, and
 * Refire and Key gains hid behind More. Once level 20 and tier 15 are behind a hero (refireOpen, the same moment as the
 * built-up fire), a win's short end screen carries one progress line, picked from what the hero already earned:
 *   1. a new best Key in that place ("Best Key here yet: +17"),
 *   2. the run's loot raises gear score once worn ("Equip: gear 73.4 to 73.9"),
 *   3. embers held now pay for a raise on a worn piece ("Refire ready: Taster's Ring"; "Upgrade ready" below the cap).
 * No new system and no save field. Pure (no DOM), so tests/end-brief.test.ts checks it and tools/pastcaps.ts counts it.
 */
import { equippedItems, gearScore, gearText, lootUpgrades, type HeroProfile, type RunRewards } from './hero';
import { canUpgrade, refireOpen } from './forge';
import type { Item, Slot } from './content/items';

/** The longest line the short end screen holds on one line at 320 px (tests/end-brief.test.ts). */
export const PROGRESS_LINE_MAX = 34;

/** A worn piece's slot in a word, for names too long for one line. */
const SLOT_WORD: Record<Slot, string> = { weapon: 'weapon', head: 'helm', chest: 'chest', hands: 'gloves', ring: 'ring', trinket: 'trinket' };

/** The worn piece whose next Forge raise the hero can pay for now, cheapest first (as the home hub's Forge pointer). */
export function forgeReady(h: HeroProfile): { item: Item; cost: number; refire: boolean } | undefined {
  let best: { item: Item; cost: number; refire: boolean } | undefined;
  for (const item of equippedItems(h)) {
    const c = canUpgrade(h, item);
    if (c.ok && (!best || c.cost < best.cost)) best = { item, cost: c.cost, refire: !!c.refire };
  }
  return best;
}

/** "Refire ready: Taster's Ring", or "Refire ready: your ring" when the name won't fit one line at 320 px. */
export function forgeReadyLine(r: { item: Item; refire: boolean }): string {
  const head = `${r.refire ? 'Refire' : 'Upgrade'} ready: `;
  const name = r.item.name.replace(/^The /, '');
  return head.length + name.length <= PROGRESS_LINE_MAX ? head + name : `${head}your ${SLOT_WORD[r.item.slot]}`;
}

/** Gear score with the run's better pieces worn (what the end screen's "Equip upgrade" button would give). */
export function gearIfEquipped(h: HeroProfile, items: Item[]): number {
  const ups = lootUpgrades(h, items);
  if (!ups.length) return gearScore(h);
  const swapped = { ...h, equipped: { ...h.equipped } };
  for (const u of ups) swapped.equipped[u.item.slot] = u.item.id;
  return gearScore(swapped);
}

/**
 * The progress line for a won delve past the caps, or undefined (a loss, a hero still below the caps, or nothing
 * earned). Call after applyRun, before the player spends: the hero's embers then include this run's pay.
 */
export function pastCapsLine(h: HeroProfile, victory: boolean, r: Pick<RunRewards, 'items' | 'keyFrom' | 'keyNewBest'>): string | undefined {
  if (!victory || !refireOpen(h)) return undefined;
  if (r.keyNewBest && r.keyFrom) return `Best Key here yet: +${r.keyFrom}`;
  const now = gearScore(h);
  const worn = gearIfEquipped(h, r.items);
  if (worn > now) return `Equip: gear ${gearText(now)} to ${gearText(worn)}`;
  const ready = forgeReady(h);
  return ready ? forgeReadyLine(ready) : undefined;
}
