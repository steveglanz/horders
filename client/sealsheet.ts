/**
 * Batch 10 step 3 (docs/design/free-part.md "What the player sees" 1-3): the Court's First Seal's screens. Shown only
 * while the Seal stands (sealStands(), sim/content/freepart.ts: once the store returns horders.seal, or the QA tool
 * ?seal=1). Pure HTML builders; client/hub.ts opens them and binds their buttons.
 *
 *   1. In Wick: the Delve sheet's "7 · Sealed" tier and "The Court's First Seal · See what's behind ›" row under the
 *      places (hub.ts), the keeper line "The Court sealed tier 7." (sim/keeper.ts), the end screen's "Tier 7 is sealed."
 *      (client/endbrief.ts). No pop-up, badge or timer.
 *   2. What's behind the Seal (sealSheetHtml): a sealed door of Court clay with a wax seal, what's behind it, the
 *      promise, Break the Seal, Not now and Restore purchases.
 *   3. Settings (sealSettingsHtml): the Seal's row (Sealed / Broken), Restore purchases and the offline line.
 *
 * Until a store answers (batch 10 step 4, client/seal.ts), Break the Seal reads "Not on sale yet" and does nothing
 * else, and Restore says there is no store to ask yet. Step 4 swaps in the store's own price string (never typed by us).
 */
import type { ClassId } from '../sim/content/emberwright';
import { CLASSES, CLASS_IDS } from '../sim/content/classes';
import { DUNGEONS, DUNGEON_IDS } from '../sim/content/dungeon';
import { MAX_TIER } from '../sim/content/scaling';
import { FREE_PART } from '../sim/content/freepart';
import type { SealHolder } from '../sim/content/freepart';

/** The Seal's name everywhere it shows (vision.md; Steve may veto). */
export const SEAL_NAME = "The Court's First Seal";

/** The first sealed tier. */
export const SEAL_TIER = FREE_PART.lastTier + 1;

/** Break the Seal's label until a store answers with the product and its price (batch 10 step 4). */
export const SEAL_NOT_ON_SALE = 'Not on sale yet';

/** What Restore says while no store answers (step 4 asks the store instead). */
export const SEAL_NO_STORE = "The store isn't open yet, so there's nothing to restore.";

/** What the sheet needs from the store shop (client/seal.ts SealShop), so tests can pass a stand-in. */
export interface SealShopView {
  state: string;
  note: string;
  button(): { label: string; enabled: boolean; note: string };
  buy(): Promise<void>;
  restore(): Promise<void>;
}

/** Break the Seal's label and whether it buys: the shop's answer, or "Not on sale yet" with no shop (the web build). */
export function sealButtonFor(shop: SealShopView | null): { label: string; enabled: boolean; note: string } {
  if (!shop) return { label: `Break the Seal · ${SEAL_NOT_ON_SALE}`, enabled: false, note: '' };
  const b = shop.button();
  return { ...b, label: b.label === SEAL_NOT_ON_SALE ? `Break the Seal · ${SEAL_NOT_ON_SALE}` : b.label };
}

/** "A, B and C" (plain English list). */
function and(xs: string[]): string {
  return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** The lines under "Behind it", from the rules themselves (FREE_PART), so they can't drift from what is sealed. */
export function sealBehind(): string[] {
  const classes = CLASS_IDS.filter((c: ClassId) => !FREE_PART.classes.includes(c)).map((c) => CLASSES[c].name);
  const party = DUNGEON_IDS.filter((d) => !FREE_PART.places.includes(d));
  const groups = party.filter((d) => !DUNGEONS[d].raid).map((d) => DUNGEONS[d].name.replace(/^The /, 'the '));
  const raids = party.filter((d) => DUNGEONS[d].raid).length;
  const places = [...groups, raids ? `${NUM[raids] ?? raids} ${raids === 1 ? 'raid' : 'raids'}` : ''].filter(Boolean);
  const first = and(places);
  return [
    `Tiers ${SEAL_TIER} to ${MAX_TIER}, then Delver's Keys and Dares`,
    and(classes),
    first.charAt(0).toUpperCase() + first.slice(1),
    'Bots for every party door, and hosting any door with friends',
    'Every free update after launch',
  ];
}

/** The promise under the list (free-part.md 2). */
export const SEAL_PROMISE = 'Everything you have stays yours, Seal or not. One price, paid once. No ads, no energy, nothing sold that makes you stronger.';

/**
 * The sheet behind the Seal (opened from the "7 · Sealed" tier, the Seal row or the Trade Hall's line). Its buttons:
 * [data-seal-buy] (aria-disabled until step 4), [data-seal-no] closes, [data-seal-restore], and #sealMsg for answers.
 */
export function sealSheetHtml(): string {
  return `<div class="seal-sheet">`
    + `<p class="seal-intro">The Court sealed the deep doors past tier ${FREE_PART.lastTier}. Break the Seal once and every door stays open, on every phone you link.</p>`
    + '<div class="seal-door" aria-hidden="true"><div class="sd-arch"><span class="sd-wax"></span></div></div>'
    + `<div class="sec-h"><span>Behind it</span></div><ul class="seal-list">${sealBehind().map((l) => `<li>${l}</li>`).join('')}</ul>`
    + `<p class="seal-promise">${SEAL_PROMISE}</p>`
    + `<button class="sbtn seal-buy" data-seal-buy aria-disabled="true" data-sfx="click">Break the Seal · ${SEAL_NOT_ON_SALE}</button>`
    + '<button class="sbtn seal-no" data-seal-no data-sfx="back">Not now</button>'
    + '<p class="seal-restore">Already broke it? <button class="linkbtn" data-seal-restore data-sfx="click">Restore purchases</button></p>'
    + '<p class="small seal-msg" id="sealMsg" aria-live="polite"></p>'
    + '</div>';
}

/** Settings' Seal box (free-part.md 3): the row, Restore purchases, the offline line. */
export function sealSettingsHtml(h: SealHolder): string {
  const broken = !!h.sealBroken;
  return `<div class="opt-row seal-row"><span>${SEAL_NAME}</span><b class="${broken ? 'broken' : 'shut'}">${broken ? 'Broken ✓' : 'Sealed'}</b></div>`
    + (broken ? '' : '<button class="pill seal-see" data-seal-open data-sfx="open">See what\'s behind ›</button>')
    + '<div class="link-row"><button class="pill" data-seal-restore data-sfx="click">Restore purchases</button></div>'
    + '<p class="small muted">Bought it on another phone or store? Link this phone with your code below, or tap Restore. Offline, the Seal stays as it was the last time you were online.</p>'
    + '<p class="small seal-msg" aria-live="polite"></p>';
}
