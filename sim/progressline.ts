/**
 * Batch 8 step 4 (16 Dec 2026): "you can see yourself get stronger past the caps". The batch 7 panel's veteran (hour-10
 * save) found no "you are stronger" moment: win screens listed green items without saying any beat what he wore, and
 * Refire and Key gains hid behind More. Once tier 15 is behind a hero (refireOpen; before
 * batch 17 step 12g level 20 as well), a win's short end screen carries one progress line, picked from what the hero already earned:
 *   1. a new best Key in that place ("Best Key here yet: +17"),
 *   2. the run's loot raises gear score once worn ("Equip: gear 73.4 to 73.9"),
 *   3. embers held now pay for a raise on a worn piece ("Refire ready: Taster's Ring"; "Upgrade ready" below the cap).
 * Batch 8 fix 9b + batch 9 step 2 (16 Dec): "Refire ready" is said once per item and cost and names the gain, the win
 * after a Refire says the gear it added, and a win with nothing new says how close the next Refire is. The only save
 * field is hero.pastSeen (what the line last said).
 * No new system. Pure (no DOM), so tests/end-brief.test.ts checks it and tools/pastcaps.ts counts it.
 */
import { equippedItems, gearScore, gearText, gearUpgrades, wornPreview, type HeroProfile, type RunRewards } from './hero';
import { canUpgrade, pastCaps, refireOpen } from './forge';
import { FUSIONS, TALENTS } from './content/emberwright';
import { cardDone, heldFx, keyFxOdds, steered, tricksOpen, type FxId, type KeyFxFind, type KeyFxSteer } from './keyfx';
import { KEY_FX_RANKS, RING_FX, RING_FX_IDS, SLOTS, type Item, type Slot } from './content/items';
import { keyLevelOf, keyPlayed, topKeyWon } from './hero';
import { SOLO_DUNGEON_IDS, type DungeonId } from './content/dungeon';
import { KEYS, keyIlvl, keyPieceShare, keyTier } from './content/keys';

/** The longest line the short end screen holds on one line at 320 px (tests/end-brief.test.ts). */
export const PROGRESS_LINE_MAX = 34;

/** A worn piece's slot in a word, for names too long for one line. */
const SLOT_WORD: Record<Slot, string> = { weapon: 'weapon', head: 'helm', chest: 'chest', hands: 'gloves', ring: 'ring', trinket: 'amulet' };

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

/** Gear score with the run's better pieces worn (what the end screen's "Equip upgrade" button would give: gearUpgrades, so never lower). */
export function gearIfEquipped(h: HeroProfile, items: Item[]): number {
  const ups = gearUpgrades(h, items);
  if (!ups.length) return gearScore(h);
  const swapped = { ...wornPreview(h, items), equipped: { ...h.equipped } };
  for (const u of ups) swapped.equipped[u.item.slot] = u.item.id;
  return gearScore(swapped);
}

/** An item's name in a word: "Banked Queen's Quilt" -> "Quilt", "Ring of the Banked Queen" -> "Ring". */
export function itemWord(it: Pick<Item, 'name'>): string {
  const n = it.name.replace(/^The /, '');
  const head = n.split(/ of /)[0];
  return head.split(' ').pop() ?? head;
}

/** The first of these lines that fits one line at 320 px, else the last. */
function fit(...lines: string[]): string {
  return lines.find((l) => l.length <= PROGRESS_LINE_MAX) ?? lines[lines.length - 1];
}

/**
 * Batch 8 fix 9b: "Refire ready: Quilt, iLvl 47 to 48", naming the gain (the item card calls item level "iLvl"),
 * shortening to the slot word, then to the old "Refire ready: Quilt" when nothing longer fits.
 */
export function forgeGainLine(r: { item: Item; refire: boolean }): string {
  const head = `${r.refire ? 'Refire' : 'Upgrade'} ready: `;
  const gain = `iLvl ${r.item.ilvl} to ${r.item.ilvl + 1}`;
  return fit(`${head}${itemWord(r.item)}, ${gain}`, `${head}${SLOT_WORD[r.item.slot]}, ${gain}`, forgeReadyLine(r));
}

/** The cheapest Forge raise on a worn piece the embers held don't cover yet (batch 9 step 2's embers line). */
export function forgeNext(h: HeroProfile): { item: Item; cost: number; refire: boolean } | undefined {
  let best: { item: Item; cost: number; refire: boolean } | undefined;
  for (const item of equippedItems(h)) {
    const c = canUpgrade(h, item);
    if (!c.ok && h.embers < c.cost && (!best || c.cost < best.cost)) best = { item, cost: c.cost, refire: !!c.refire };
  }
  return best;
}

/**
 * "Ring to iLvl 48: 340 of 520 embers", or without the slot word when the numbers are long. It names what the embers buy:
 * "Refire ring" meant nothing outside the Forge (5zze panel, both Key testers; batch 16 step 5zzk).
 */
export function forgeNextLine(h: Pick<HeroProfile, 'embers'>, r: { item: Item; cost: number; refire: boolean }): string {
  const to = `iLvl ${r.item.ilvl + 1}`;
  const nums = `${Math.floor(h.embers)} of ${r.cost} embers`;
  const slot = SLOT_WORD[r.item.slot];
  return fit(`${slot[0].toUpperCase()}${slot.slice(1)} to ${to}: ${nums}`, `${slot[0].toUpperCase()}${slot.slice(1)} ${to}: ${nums}`, `${to}: ${nums}`, nums);
}

const forgeKey = (r: { item: Item; cost: number }) => `${r.item.id}:${r.item.ilvl}:${r.cost}`;

/**
 * The progress line for a won delve once Refire is open (tier 15 beaten; batch 17 step 12g, was level 20 as well) (or, batch 9 fix 2a, a lost Key: only lines 4-5), or undefined (any
 * other loss, a hero still below tier 15's win, or nothing earned). Call after applyRun, before the player spends: the hero's embers then include this run's pay. Pure: it reads
 * `hero.pastSeen` but doesn't write it (noteProgress does).
 *   1. a new best Key in that place,
 *   2. gear score up since the last past-caps win showed it (a Refire or an Upgrade in between): "Gear score A to B",
 *   3. the run's loot raises gear score once worn: "Equip: gear A to B",
 *   4. a Forge raise the embers now cover, once per item and cost: "Refire ready: Quilt, iLvl 47 to 48",
 *   5. else how close the next raise is: "Ring to iLvl 48: 340 of 520 embers" (batch 9 step 2).
 */
export function pastCapsLine(h: HeroProfile, victory: boolean, r: Pick<RunRewards, 'items' | 'keyFrom' | 'keyNewBest'>): string | undefined {
  return progressOf(h, victory, r)?.line;
}

function progressOf(h: HeroProfile, victory: boolean, r: Pick<RunRewards, 'items' | 'keyFrom' | 'keyNewBest'>): { line: string; gear: number; forge?: string } | undefined {
  if (!refireOpen(h)) return undefined;
  const now = gearScore(h);
  const seen = h.pastSeen ?? {};
  // Batch 9 fix 2a (17 Dec 2026): a lost Key pays half a win's Key embers (batch 7 fix 5e) but said only "Key down"; the
  // 20-hour runs' dry stretches (seed 7 hour 18, seed 8 hour 17) each held one. It now says where that pay went: a Refire
  // it made affordable, else how close the next one is. Only the Forge lines: a loss raised no gear and set no best Key.
  if (!victory) {
    if (!r.keyFrom) return undefined;
    const ready = forgeReady(h);
    if (ready && forgeKey(ready) !== seen.forge) return { line: forgeGainLine(ready), gear: seen.gear ?? now, forge: forgeKey(ready) };
    const next = forgeNext(h);
    return next ? { line: forgeNextLine(h, next), gear: seen.gear ?? now } : undefined;
  }
  if (r.keyNewBest && r.keyFrom) return { line: `Best Key here yet: +${r.keyFrom}`, gear: seen.gear ?? now };
  if (seen.gear !== undefined && gearText(now) !== gearText(seen.gear) && now > seen.gear) return { line: `Gear score ${gearText(seen.gear)} to ${gearText(now)}`, gear: now };
  const worn = gearIfEquipped(h, r.items);
  if (worn > now) return { line: `Equip: gear ${gearText(now)} to ${gearText(worn)}`, gear: worn };
  const ready = forgeReady(h);
  if (ready && forgeKey(ready) !== seen.forge) return { line: forgeGainLine(ready), gear: now, forge: forgeKey(ready) };
  const next = forgeNext(h);
  return next ? { line: forgeNextLine(h, next), gear: now } : undefined;
}

/**
 * pastCapsLine, and remember what it said on this character (hero.pastSeen) so the next win doesn't repeat "Refire ready"
 * and can tell the gear a Refire added. The client calls this once per run, right after applyRun and before saving.
 */
export function noteProgress(h: HeroProfile, victory: boolean, r: Pick<RunRewards, 'items' | 'keyFrom' | 'keyNewBest'>): string | undefined {
  const p = progressOf(h, victory, r);
  if (!p) return undefined;
  // A best-Key line keeps the old gear mark, so a Refire made before it still shows on the next win.
  h.pastSeen = { forge: p.forge ?? h.pastSeen?.forge, gear: p.gear };
  return p.line;
}

/**
 * Batch 14 fix 7c (18 Dec 2026): the highest item level a won Key run at `keyLevel` can drop for this hero: run drops roll
 * at hero level + (Key tier - 1) + keyIlvl (World.itemLevel) and the win's end chest 2 higher (rollLoot), each +-1.
 */
export function keyLootTop(h: Pick<HeroProfile, 'level' | 'maxTier'>, keyLevel: number): number {
  return Math.max(1, h.level + keyTier(h.maxTier) - 1) + keyIlvl(keyLevel) + 3;
}

/**
 * Batch 16 step 5zzd (5zza panel): past the caps a won Key's first chest piece is made KEYS.lootOver item levels over a
 * piece the hero wears (batch L step L7b, rollLoot keyPiece), so the Key sheet's "Loot here: up to iLvl N" must say so.
 */
export function keyUpgradePiece(h: Pick<HeroProfile, 'level' | 'maxTier'>): boolean {
  return KEYS.lootOver >= 0 && pastCaps(h);
}

/**
 * Batch 16 step 5zzp (5zzl panel, both Key testers: "up to iLvl 52" read as wrong beside worn iLvl 85): the Key sheet's
 * one loot promise. Past the caps it is the piece made over worn gear, and how often it comes; what the other pieces can
 * roll is said only when that beats something worn (or a slot is empty). Below the caps: the best drop, as before.
 */
export function keyLootLine(h: HeroProfile, place: DungeonId, level: number): string {
  const top = keyLootTop(h, level);
  const drops = keyIlvl(level) ? `up to iLvl ${top}` : '';
  if (!keyUpgradePiece(h)) return drops ? `Loot here: ${drops}.` : 'Higher Keys drop better loot.';
  const odds = keyUpgradeOdds(h, place, level);
  const worn = equippedItems(h);
  const useful = worn.length < SLOTS.length || worn.some((i) => i.ilvl < top);
  return `${odds >= 100 ? 'Every win' : `About ${odds} in 100 wins`}: a piece ${KEYS.lootOver} iLvl over one you wear.${useful && drops ? ` Other loot: ${drops}.` : ''}`;
}

/**
 * Batch 16 steps 5zzp and 5zzzzl: the Key sheet's line about effects: how often a win works on one, the ones held and
 * the ones under way. '' when no win here can and none is held.
 */
export function keyFxSheetLine(h: HeroProfile, place: DungeonId, level: number): string {
  const odds = keyFxOdds(h, place, level);
  const wins = (id: FxId) => (odds && h.fxWork?.[id] ? ` (${h.fxWork[id]} of ${KEYS.fxWins} wins)` : '');
  const open = tricksOpen(h);
  const tricks = FUSIONS[h.cls ?? 'emberwright'].filter((id) => wins(id)).map((id) => `${TALENTS[id].name}${wins(id)}`);
  const ranks = new Map(heldFx(h).map((f) => [f.id, f.rank]));
  const held = [...tricks, ...RING_FX_IDS.filter((id) => ranks.has(id) || (odds && h.fxWork?.[id]))
    .map((id) => `${RING_FX[id].name} ${ranks.get(id) ?? 0}/${KEY_FX_RANKS}${wins(id)}`)].join(', ');
  const what = open.length > 1 ? `pick a skill trick to work on. ${KEYS.fxWins} wins teach it.`
    : open.length ? `pick a skill trick or an effect to work on, ${KEYS.fxWins} wins each.` : `pick an effect to work on. ${KEYS.fxWins} wins add it or raise it.`;
  const find = odds ? `${odds >= 100 ? 'Every win' : `About ${odds} in 100 wins`}: ${what}` : '';
  return [find, held ? `Yours: ${held}.` : ''].filter(Boolean).join(' ');
}

/** The end screen's short line for the effect a won Key went to: found or raised, else how far along it is. */
export function steerLine(st: KeyFxSteer): string {
  const c = steered(st);
  if ('trick' in c) return cardDone(c) ? `Learned: ${TALENTS[c.id].name}` : `${TALENTS[c.id].name}: ${c.had + 1} of ${KEYS.fxWins} wins`;
  return cardDone(c) ? keyFxFindLine(c) : `${RING_FX[c.id].name}: ${c.had + 1} of ${KEYS.fxWins} to rank ${c.rank}`;
}

/** The end screen's short line: "New: First Score on your helm", then "First Score 2/3 on your helm". */
export function keyFxFindLine(f: KeyFxFind): string {
  return `${f.rank > 1 ? '' : 'New: '}${RING_FX[f.id].name}${f.rank > 1 ? ` ${f.rank}/${KEY_FX_RANKS}` : ''} on your ${SLOT_WORD[f.slot]}`;
}

/**
 * Batch 16 step 5zzd: whether a loss at Key `level` here leaves the next Key at `level`, because the floor (KEYS.floorGap
 * under the best Key won anywhere, keyLevelOf) holds it up. The 5zza panel's min-maxer read "-1 on a loss" and "Key -1
 * to +64", then met +65 again.
 */
export function keyLossHeld(h: Pick<HeroProfile, 'keyBest'>, _place: DungeonId, level: number): boolean {
  return KEYS.floorGap > 0 && level > 1 && topKeyWon(h) - KEYS.floorGap >= level;
}

/**
 * Batch 16 step 5zzh: how many of 100 wins at Key `level` in `place` give the chest piece made over worn gear (above):
 * all of them at the hero's own Key, fewer on a lower picked one (keyPieceShare). The Key sheet and the end screen both
 * read it here, so they can't disagree. 0 below the caps.
 */
export function keyUpgradeOdds(h: HeroProfile, place: DungeonId, level: number): number {
  return keyUpgradePiece(h) ? Math.max(1, Math.round(100 * keyPieceShare(level, keyLevelOf(h, place)))) : 0;
}

/**
 * The chase past the caps, for a run that brought nothing better (batch 14 fix 7c): the Key the next Key run here is
 * played at, and how many of 100 wins there bring better gear. Until batch 16 step 5zzh it searched for the lowest Key
 * whose ordinary drops pass the lowest worn piece and left out the chest piece made over worn gear, so an hour-15 save
 * read "Win at Key +98 here" while every win at its own +46 bettered a worn slot (tools/keyups.ts KEY=own: 500 of 500 on
 * three saves). Undefined below the caps, outside a place with a Key, or with nothing worn.
 */
export function keyChase(h: HeroProfile, place: DungeonId | undefined): { key: number; odds: number } | undefined {
  if (!place || !keyUpgradePiece(h) || !SOLO_DUNGEON_IDS.includes(place) || !equippedItems(h).length) return undefined;
  const key = keyPlayed(h, place);
  return { key, odds: keyUpgradeOdds(h, place, key) };
}

/**
 * "Win at Key +46 here: better gear", or on a lower picked Key "Win Key +20: 43% for better gear" (one line at 320 px,
 * PROGRESS_LINE_MAX). It says what to do and what it brings (batch 16 steps 5e and 5ze).
 */
export function keyChaseLine(c: { key: number; odds: number }): string {
  return c.odds >= 100 ? `Win at Key +${c.key} here: better gear` : `Win Key +${c.key}: ${c.odds}% for better gear`;
}
