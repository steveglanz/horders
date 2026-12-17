// Batch 6 step 3 (15 Dec 2026): the end screen's few lines on a phone. The 15 Dec kid called the win screen "a wall of
// orange text" and read none of it; the casual couldn't parse "Delver's Key +1 → +1" after a loss. On a phone the short
// end screen (before "More about this delve") now shows the headline and at most two of these lines, the most important
// first; everything else waits behind More. Pure (no DOM), so tests/end-brief.test.ts checks it.

import { GRIT } from '../sim/content/scaling';

/** The Delver's Key result in plain words: "Key up to +3", "Key kept at +1", "Key down to +1". */
export function keyLine(from: number, to: number, victory: boolean): { short: string; full: string } {
  const d = to - from;
  if (d > 0) return { short: `Key up to +${to}`, full: `Delver's Key up to +${to}${d > 1 ? ' (fast clear!)' : ''}` };
  if (d < 0) return { short: `Key down to +${to}`, full: `Delver's Key down to +${to}` };
  // A win that didn't climb, or a loss at the bottom (+1 is as low as it goes).
  const why = victory ? ' (win faster to climb)' : to <= 1 ? ' (it never drops lower)' : '';
  return { short: `Key kept at +${to}`, full: `Delver's Key kept at +${to}${why}` };
}

export interface EndBriefInput {
  victory: boolean;
  /** "Felled by the Kiln Mother" (sim/mastery.ts blow), a loss only. */
  blow?: string;
  /** The new level, and the ability it opened. */
  level?: { level: number; skill?: string };
  /** "New best time: 1:52" or "Closest try yet". */
  best?: string;
  /** Batch 8 step 4: past the caps, a win's one progress line (sim/progressline.ts pastCapsLine). */
  progress?: string;
  /** A new Spark or Relic for the pool (its name). */
  blueprint?: { name: string; relic: boolean };
  /** Treasure copies that ranked up: "Your Kilnstopper is now rank 2". */
  treasures?: string[];
  /** Batch 7 fix 9b: copies of a Treasure already at its top rank, salvaged for embers (one entry per copy). */
  maxed?: { name: string; embers: number }[];
  deeds?: string[];
  key?: { from: number; to: number };
  /** Batch 6 fix step 6c: embers from a place's built-up fire. */
  fire?: number;
  carried?: number;
  grit?: number;
  /** Journal finds paid this run (their names). */
  finds?: string[];
  cache?: boolean;
  quickTime?: string;
  noLoot?: boolean;
}

/** The short screen's Grit line: "Grit ×2: +10% on your next try" (one line at 320 px). */
export function gritShort(stacks: number): string {
  return `Grit ×${stacks}: +${Math.round(stacks * GRIT.perStack * 100)}% on your next try`;
}

/** How many lines the short phone screen shows under its headline (the headline makes three). */
export const END_BRIEF_LINES = 2;

/**
 * Batch 7 fix 9b (16 Dec panel): maxed Treasure copies as one line per Treasure, copies counted and embers summed, so
 * two copies of the same maxed Treasure read "+40 embers: 2 spare Stoker's Last Tongs", not the same line twice. The
 * embers lead: #endBrief cuts a long line with "…" at 320 px, and a long Treasure name must not hide the number.
 */
export function maxedLines(maxed: { name: string; embers: number }[]): string[] {
  const by = new Map<string, { n: number; embers: number }>();
  for (const m of maxed) {
    const g = by.get(m.name) ?? { n: 0, embers: 0 };
    g.n++;
    g.embers += m.embers;
    by.set(m.name, g);
  }
  return [...by].map(([name, g]) => `+${g.embers} embers: ${g.n > 1 ? g.n : 'a'} spare ${name}`);
}

/**
 * The short end screen's lines, most important first, at most END_BRIEF_LINES. A loss leads with what felled you;
 * then a level, a best, the past-caps progress line, a new Spark, a Treasure rank, a Deed, the Key, the built-up fire, Grit, a maxed Treasure's
 * embers, the embers carried. Each a few words, one line at 320 px.
 */
export function endBrief(r: EndBriefInput, max = END_BRIEF_LINES): string[] {
  const out: string[] = [];
  if (!r.victory && r.blow) out.push(r.blow);
  if (r.level) out.push(`Level ${r.level.level}!${r.level.skill ? ` New skill: ${r.level.skill}` : ''}`);
  if (r.best) out.push(r.best);
  // Batch 8 step 4: past the caps a level never comes, so the progress line ("Refire ready", a new best Key, gear up) is
  // the win's "you got stronger" news, ranked above Sparks, Treasures, Deeds, the Key and every ember line.
  if (r.victory && r.progress) out.push(r.progress);
  if (r.blueprint) out.push(`New ${r.blueprint.relic ? 'Relic' : 'Spark'}: ${r.blueprint.name}`);
  for (const t of r.treasures ?? []) out.push(t);
  for (const d of r.deeds ?? []) out.push(`Deed done: ${d}`);
  if (r.key) out.push(keyLine(r.key.from, r.key.to, r.victory).short);
  if (r.fire) out.push(`Built-up fire: +${r.fire} embers`);
  // Batch 6 fix step 6b: on a loss the Grit it built comes before the embers, so a short loss (a first-fight death, a
  // loss on a tier already won) shows what it bought for the next try, not only "Kept your 5 embers".
  if (r.grit) out.push(gritShort(r.grit));
  // Batch 7 fix 9b: a maxed Treasure only pays embers, so it waits behind the Key and the built-up fire it once pushed off.
  out.push(...maxedLines(r.maxed ?? []));
  if (r.carried) out.push(r.victory ? `+${r.carried} embers home` : `Kept your ${r.carried} ${r.carried === 1 ? 'ember' : 'embers'}`);
  for (const f of r.finds ?? []) out.push(`${f} found`);
  if (r.quickTime) out.push(`Quick Delve: ${r.quickTime}`);
  if (r.cache) out.push('Weekly Cache: pick yours in Wick');
  if (r.noLoot) out.push('No loot this time');
  return out.slice(0, max);
}

/**
 * Batch 9 step 4 (16 Dec 2026): what the end screen's Quick Delve line adds when the board didn't take the time
 * (main.ts submitBounty, after " · "). An app older than the server's sim (`wrong_build`: the server replays only runs
 * from its own sim) asks for an update instead of showing an error; the run stays on this device (hero.bountyBest, the
 * Quick Delve time line) and the claim is dropped, never posted unchecked, so the board stays fair. Offline, a rate
 * limit or a post that went through add nothing.
 */
export const QUICK_UPDATE_LINE = "Update the game to post today's time";
export function quickNotPostedLine(r: { ok: boolean; reason?: string } | null | undefined): string {
  if (!r || r.ok || !r.reason || r.reason === 'too_soon') return '';
  if (r.reason === 'wrong_build') return QUICK_UPDATE_LINE;
  return "not posted: the board couldn't check this run";
}
