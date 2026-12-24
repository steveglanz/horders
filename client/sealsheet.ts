/**
 * Batch 10 step 3 (docs/design/free-part.md "What the player sees" 1-3): the Court's First Seal's screens. Shown only
 * while the Seal stands (sealStands(), sim/content/freepart.ts: once the store returns horders.seal, or the QA tool
 * ?seal=1). Pure HTML builders; client/hub.ts opens them and binds their buttons.
 *
 *   1. In Wick: the Delve sheet's "7 · Sealed" tier and "The Court's First Seal · See what's behind ›" row under the
 *      places (hub.ts), the keeper line "The Court sealed tier 7." (sim/keeper.ts), the end screen's "Tier 7 is sealed."
 *      (client/endbrief.ts). No pop-up, badge or timer.
 *   2. What's behind the Seal (sealSheetHtml): the sealed door (client/sealdoor.ts), what's behind it, the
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
import { sealDoorSvg } from './sealdoor';
import { placePix, townPix } from './townicons';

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

/** "Three" from 3 (the list's lead words; a number past nine stays a number). */
function num(n: number): string {
  const w = NUM[n] ?? String(n);
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/**
 * The lines under "Behind it", from the rules themselves (FREE_PART), so they can't drift from what is sealed.
 * Batch 10 fix 9d (17 Dec panel): each line leads with plain words a new player knows ("Nine harder tiers", "Three
 * more heroes"); the game's own names (Delver's Keys, the Hammerdeep, bots) come after them, never first.
 */
export function sealBehind(): string[] {
  const classes = CLASS_IDS.filter((c: ClassId) => !FREE_PART.classes.includes(c)).map((c) => CLASSES[c].name);
  const party = DUNGEON_IDS.filter((d) => !FREE_PART.places.includes(d));
  const groups = party.filter((d) => !DUNGEONS[d].raid).map((d) => DUNGEONS[d].name.replace(/^The /, 'the '));
  const raids = party.filter((d) => DUNGEONS[d].raid).length;
  const named = [...groups, raids ? `${NUM[raids] ?? raids} ${raids === 1 ? 'raid' : 'raids'}` : ''].filter(Boolean);
  return [
    `${num(MAX_TIER - SEAL_TIER + 1)} harder tiers (${SEAL_TIER} to ${MAX_TIER}), then Delver's Keys and Dares`,
    `${num(classes.length)} more heroes: ${and(classes)}`,
    `${num(party.length)} new places to play as a team: ${and(named)}`,
    'Team up anywhere: bots fill a party door, or host your friends',
    'Every free update after launch',
  ];
}

/** A picture beside each of sealBehind()'s lines, in its order. */
const behindPix = (): string[] => [townPix('key'), townPix('helm'), placePix('hammerdeep'), townPix('party'), townPix('chest')];

/** Batch 10 fix 9c: what the sheet says once the Seal is broken (the payoff the 17 Dec casual didn't get). */
export const SEAL_BROKEN_HEAD = 'The Seal is broken. Every door is open.';

/** The promise under the list (free-part.md 2). */
export const SEAL_PROMISE = 'Everything you have stays yours, Seal or not. One price, paid once. No ads, no energy, nothing sold that makes you stronger.';

/**
 * The sheet behind the Seal (opened from the "7 · Sealed" tier, the Seal row, the Trade Hall's line or the end screen).
 * Its buttons: [data-seal-buy] (aria-disabled until a store answers), [data-seal-no] closes, [data-seal-restore], and
 * #sealMsg for the store's answers, right under Break the Seal (batch 10 fix 9c: at the sheet's foot it was missed).
 * Break the Seal, its answer and Not now stand at the foot of the screen (.seal-foot) while the rest scrolls behind them.
 * Once broken (`broken`, or sealBrokenView after a buy or restore): the head says so in place of the intro, "Behind it"
 * reads "Open now" with a drawn tick on each line, the door stands open, Not now reads Close and the Restore line goes.
 */
export function sealSheetHtml(broken = false): string {
  return `<div class="seal-sheet${broken ? ' broken' : ''}">`
    + `<p class="seal-opened" role="status">${broken ? SEAL_BROKEN_HEAD : ''}</p>`
    + `<p class="seal-intro"${broken ? ' hidden' : ''}>The Court sealed the deep doors past tier ${FREE_PART.lastTier}. Break the Seal once and every door stays open, on every phone you link.</p>`
    + `<div class="seal-door" aria-hidden="true">${sealDoorSvg(broken)}</div>`
    + `<div class="sec-h"><span class="seal-list-h">${broken ? 'Open now' : 'Behind it'}</span></div><ul class="seal-list">${sealBehind().map((l, i) => `<li><span class="sl-pic" aria-hidden="true">${behindPix()[i]}</span><span>${l}</span></li>`).join('')}</ul>`
    + `<p class="seal-promise">${SEAL_PROMISE}</p>`
    + '<div class="seal-foot">'
    + `<button class="sbtn seal-buy" data-seal-buy aria-disabled="true" data-sfx="click">Break the Seal · ${SEAL_NOT_ON_SALE}</button>`
    + '<p class="small seal-msg" id="sealMsg" aria-live="polite"></p>'
    + `<button class="sbtn seal-no" data-seal-no data-sfx="back">${broken ? 'Close' : 'Not now'}</button>`
    + '</div>'
    + `<p class="seal-restore"${broken ? ' hidden' : ''}>Already broke it? <button class="linkbtn" data-seal-restore data-sfx="click">Restore purchases</button></p>`
    + '</div>';
}

/** Batch 10 fix 9c: turn an open sheet (sealSheetHtml's root) into its broken view, in place, after a buy or restore. */
export function sealBrokenView(root: HTMLElement): void {
  if (root.classList.contains('broken')) return;
  root.classList.add('broken', 'just-broken');
  const q = (sel: string) => root.querySelector<HTMLElement>(sel);
  q('.seal-opened')!.textContent = SEAL_BROKEN_HEAD;
  q('.seal-list-h')!.textContent = 'Open now';
  q('.seal-door')!.innerHTML = sealDoorSvg(true);
  q('[data-seal-no]')!.textContent = 'Close';
  q('.seal-restore')!.hidden = true;
  q('.seal-intro')!.hidden = true;
  // The buy button sits at the sheet's foot: bring the news to the top of the sheet, where it is read.
  const panel = root.closest<HTMLElement>('.sheet-panel');
  if (panel) panel.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/** Settings' Seal box (free-part.md 3): the row, Restore purchases, the offline line. */
export function sealSettingsHtml(h: SealHolder): string {
  const broken = !!h.sealBroken;
  return `<div class="opt-row seal-row"><span>${SEAL_NAME}</span><b class="${broken ? 'broken' : 'shut'}">${broken ? `Broken${townPix('tick')}` : 'Sealed'}</b></div>`
    + (broken ? '' : '<button class="pill seal-see" data-seal-open data-sfx="open">See what\'s behind<i class="step-arrow" aria-hidden="true"></i></button>')
    + '<div class="link-row"><button class="pill" data-seal-restore data-sfx="click">Restore purchases</button></div>'
    + '<p class="small muted">Bought it on another phone or store? Link this phone with your code below, or tap Restore. Offline, the Seal stays as it was the last time you were online.</p>'
    + '<p class="small seal-msg" aria-live="polite"></p>';
}
