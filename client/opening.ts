/**
 * CP3 opening, PR 1 (docs/design/opening.md, "What engineering builds" 1): the first launch flow.
 * Pillar 1 (a dungeon night in your pocket) and pillar 5 (one world, one voice).
 *
 * A save with no delves opens on the title ("Tap to wake."), then two Hearthkeeper lines, then straight
 * into the opening run. No hub, no class picker and no tier row on the way in. Lines are from the spec
 * (world.md voice: the Hearthkeeper is dry and short, no exclamation marks).
 */
import { characterOf, equippedItems, HeroProfile, savedRuns } from '../sim/hero';
import { canUpgrade } from '../sim/forge';
import { Item } from '../sim/content/items';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { CLASS_IDS } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import { sealed } from '../sim/content/freepart';
import { paintWake } from './wakescene';

/** The Hearthkeeper's two lines, shown one at a time on the dark scene. */
export const WAKE_LINES = [
  'The Court took the fire. Go down and take some back.',
  "Take this coal. It's the last one in Wick.",
] as const;
/** Each line moves on by itself after this long, or sooner on a tap (opening.md, beat 0:05). */
export const LINE_MS = 4000;

/** True when this save should open on the title instead of the hub: it has never delved, on any class. */
export function opensOnWake(h: HeroProfile, stress = false): boolean {
  return !stress && savedRuns(h) === 0;
}

/** The steps of the wake screen: the title, then each line, then the delve. */
export type WakeStep = 'title' | 0 | 1 | 'go';
export function nextStep(s: WakeStep): WakeStep {
  if (s === 'title') return 0;
  if (s === 0) return 1;
  return 'go';
}

export interface Wake {
  /** Where the screen is now. */
  step(): WakeStep;
  /** Moves on one step (a tap, Enter or the line timer). */
  advance(): void;
  /** Takes the screen down without delving (the cloud brought back a hero who has played). */
  close(): void;
  /** True until the delve starts or the screen is closed. */
  open(): boolean;
}

/**
 * Shows the wake screen (#wake in index.html) and calls onGo once, when the last line ends.
 * A tap anywhere moves on; so does Enter or Space.
 */
export function showWake(root: HTMLElement, onGo: () => void, retry?: RetryCard): Wake {
  const line = root.querySelector<HTMLElement>('.wake-line')!;
  const hint = root.querySelector<HTMLElement>('.wake-tap')!;
  const card = root.querySelector<HTMLElement>('.wake-retry');
  // Clarity pass 4: a save that lost the opening and quit (or closed the app) comes back to a retry card, not the intro.
  root.classList.toggle('retry', !!retry);
  root.setAttribute('aria-label', retry ? retry.button : 'Tap to wake');
  if (card) {
    card.hidden = !retry;
    if (retry) {
      card.querySelector<HTMLElement>('.wr-title')!.textContent = retry.title;
      card.querySelector<HTMLElement>('.wr-line')!.innerHTML = retry.line;
      card.querySelector<HTMLElement>('.wr-btn')!.textContent = retry.button;
    }
  }
  let at: WakeStep = 'title';
  let timer = 0;
  let live = true;
  root.hidden = false;
  const stopTown = paintWake(root);
  const render = () => {
    root.dataset.step = String(at);
    if (at === 0 || at === 1) {
      line.textContent = WAKE_LINES[at];
      line.classList.remove('in');
      void line.offsetWidth;
      line.classList.add('in');
      hint.hidden = true;
    }
  };
  const close = () => {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    stopTown();
    root.hidden = true;
    root.removeEventListener('pointerup', advance);
    window.removeEventListener('keydown', key, true);
  };
  function advance(): void {
    if (!live) return;
    clearTimeout(timer);
    at = retry ? 'go' : nextStep(at);
    if (at === 'go') {
      close();
      onGo();
      return;
    }
    render();
    timer = window.setTimeout(advance, LINE_MS);
  }
  function key(e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    // The hub's Enter starts a delve: the wake screen owns the key while it shows.
    e.stopImmediatePropagation();
    e.preventDefault();
    advance();
  }
  render();
  root.addEventListener('pointerup', advance);
  window.addEventListener('keydown', key, true);
  return { step: () => at, advance, close, open: () => live };
}

/** The wake screen's retry card (a lost opening, then a quit or a closed app): no intro lines, one button to her door. */
export interface RetryCard { title: string; line: string; button: string }

/**
 * Clarity pass 4 (kid + casual panel, 12 Dec): quitting the opening's rematch went back to "Tap to wake" and the intro
 * lines, and both testers read it as stuck. A save with a lost opening gets this card instead. Undefined before a loss.
 */
export function retryCard(h: HeroProfile, upgradeName: string): RetryCard | undefined {
  if (!(h.openingLosses ?? 0)) return undefined;
  return {
    title: 'The Kiln Mother waits',
    line: `You keep <b>${upgradeName}</b>. ${LOSS_LINES.again} Win, and the town of Wick opens.`,
    button: LOSS_LINES.retry,
  };
}

/**
 * CP3 opening, PR 4 (opening.md beat 3:50, "Home"): the lines on the opening's end card. Game voice and the
 * Hearthkeeper's, from the spec; only the opening's seven words (rule 5).
 */
/** What embers are for, said once on the opening's Victory card. */
export const EMBERS_BUY = 'The Forge turns them into stronger gear.';

export const HOME_LINES = {
  /** Batch 15 step 13c (19 Dec panel: "no Victory" on a boss win): the Home card's title; Back in Wick moved to `sub`. */
  title: 'Victory',
  sub: 'The Kiln Mother falls. Back in Wick, the Forge lights.',
  /** Batch 15 step 13c: the level the opening reached, over the skills delve 2 gains. */
  level: (n: number) => `Hero level ${n}!`,
  // Batch 16 step 5ze (5z panel, new player: "45 embers ... Bring more." said nothing of what embers do; the Forge sheet
  // told him later): the line says what they buy. Words open to Steve's veto.
  embers: (n: number) => `You carried home ${n} ${n === 1 ? 'ember' : 'embers'}. ${EMBERS_BUY}`,
  keeper: 'Bring more.',
} as const;

/** True for a won opening: its end screen is the Home card. (A quit replays it instead.) */
export function isHome(w: { firstDelve: boolean; victory: boolean }): boolean {
  return w.firstDelve && w.victory;
}

/**
 * Epic bosses step 2 (Steve 11 Dec: lose to her, unlock an upgrade, rematch): a lost opening ends on the Forge card
 * instead (her line, one Hearthkeeper line, one lit upgrade, one button back to her door). Only her fight can be lost:
 * the rooms keep the 1-hp floor.
 */
export function isOpeningLoss(w: { firstDelve: boolean; victory: boolean }): boolean {
  return w.firstDelve && !w.victory;
}

/** The lost opening's card (game voice and the Hearthkeeper's; Steve may veto). `first`: the first loss, with the Forge upgrade. */
export const LOSS_LINES = {
  title: 'You fell: she boiled over',
  /** Fight 1 lost before her Boil-over (14 Dec: fight 1 can be won, so her plain hits can end it too). */
  titleEarly: 'You fell',
  her: 'Come back better fired, dear.',
  forge: (name: string, key: string) => `New skill unlocked: <b>${name}</b>${key ? ` (${key})` : ''}, a big hit on one target.`,
  /** 14 Dec: fight 1 can be won now (Combustion lights at half her health), so no "nobody beats her the first time". */
  keeper: 'Take it in from the start this time.',
  /** Fight 1 lost after Combustion lit mid-fight: it's not new, the hero keeps it. */
  kept: (name: string, key: string) => `You keep <b>${name}</b>${key ? ` (${key})` : ''}, lit from the start next time.`,
  again: 'She cools a little each time you go back.',
  keeperAgain: 'Again. She is tired too.',
  take: (name: string) => `Take ${name}`,
  retry: 'Back to her door',
} as const;

/**
 * The Forge upgrade the opening lights (FIRST_DELVE.upgrade.slot): open whatever the level once the save has it.
 * The save gets it with the first lost fight, or with a win of fight 1 anyway (the rematch is skipped).
 */
export function bonusSlots(h: HeroProfile): number[] | undefined {
  return h.openingFire ? [FIRST_DELVE.upgrade.slot] : undefined;
}

/**
 * After the opening, until the second delve, the hub shows only Delve and the Forge (opening.md, engineering 4):
 * no class list, tier row, world boss or party. True while the save's only run is the won opening, whichever class the
 * player then picked (client/classpick.ts).
 */
export function homeHub(h: HeroProfile): boolean {
  return savedRuns(h) === 1 && characterOf(h, 'emberwright')?.wins === 1;
}

/**
 * The hub after the opening was bare (panel 29 Nov, cp4-cp6 issue 4: Delve, a Forge with "Nothing spare", 45 embers and
 * nothing to say what they buy). Design ruling 30 Nov (teams/design.md): one next-goal line under Delve, and a first
 * Forge buy the opening's embers cover. That buy is the existing Upgrade on her item (a Rare at item level 2 costs 7,
 * the opening pays about 45), so no new shop: the hub just points at it.
 */
export const HOME_HUB_LINES = {
  next: 'Next: delve again. After it, Wick opens your hero and tier 2.',
  forge: (name: string, cost: number) => `Your embers can raise your ${name} one item level at the Forge. Upgrade costs ${cost}.`,
  forgeBtn: 'Upgrade it',
  spent: 'Embers raise item levels at the Forge. Delves bring more.',
  /** The town of Wick (docs/design/town.md): the Hearthkeeper's line on the home hub, by the Hearth. */
  town: 'Your win woke the Forge. Delve again, and more of Wick wakes.',
  /** Batch 14 fix 7g (panel: the new player tapped the hero chip twice and nothing happened): her answer on a tap.
   *  Batch 15 step 5: no "Delve again!" (world.md voice rule 8: she never cheers; 16 words was also over her 15). */
  // Batch 16 step 5zk (new player, 5zf panel: the end screen said "New skill: Blink" and the chip did not say where it
  // lives): new skills are on the delve's action bar.
  heroChip: 'New skills sit on your bar. Your hero page opens after your next delve.',
} as const;

/** The worn item the home hub points at: the cheapest one the hero can Upgrade right now, or none. */
export function homeForgeBuy(h: HeroProfile): { item: Item; cost: number } | undefined {
  let best: { item: Item; cost: number } | undefined;
  for (const item of equippedItems(h)) {
    const c = canUpgrade(h, item);
    if (c.ok && (!best || c.cost < best.cost)) best = { item, cost: c.cost };
  }
  return best;
}

/** The class pick right after the opening (Steve 23 Dec 2026), drawn by client/classpick.ts. */
export const PICK_TITLE = 'Who goes down next?';
/** How each class plays, in one line (game voice; Steve may veto). */
export const PICK_LINES: Record<ClassId, string> = {
  emberwright: 'Fire from far off. Stand still to shoot.',
  duskblade: 'Quick blades up close. Strike from behind.',
  bulwark: 'A big shield. Block the blow, then hit back.',
  lumen: 'Light that burns foes and heals you, or a party.',
  slagbinder: 'A slow cannon that shoots through a whole line.',
};
export const PICK_FOOT = 'Each is its own hero. Switch in town later.';

/** The classes offered: all of them, or the free ones while the First Seal stands (nothing locked is drawn). */
export function pickClasses(h: HeroProfile): ClassId[] {
  return CLASS_IDS.filter((c) => !sealed(h, { cls: c }));
}
