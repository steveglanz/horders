// Batch 6 step 3 (15 Dec 2026): the end screen's few lines on a phone. The 15 Dec kid called the win screen "a wall of
// orange text" and read none of it; the casual couldn't parse "Delver's Key +1 → +1" after a loss. On a phone the short
// end screen (before "More about this delve") now shows the headline and at most two of these lines, the most important
// first; everything else waits behind More. Pure (no DOM), so tests/end-brief.test.ts checks it.

import { GRIT } from '../sim/content/scaling';
import { newBlueprintHead } from '../sim/hero';
import { FREE_PART } from '../sim/content/freepart';
import { KEYS } from '../sim/content/keys';
import { clock } from '../sim/mastery';

/** The Delver's Key result in plain words: "Key up to +3", "Key kept at +1", "Key down to +1". */
export function keyLine(from: number, to: number, victory: boolean): { short: string; full: string } {
  const d = to - from;
  if (d > 0) return { short: `Key up to +${to}`, full: `Delver's Key up to +${to}${d > 1 ? ' (fast clear!)' : ''}` };
  if (d < 0) return { short: `Key down to +${to}`, full: `Delver's Key down to +${to}` };
  // A win that didn't climb, or a loss at the bottom (+1 is as low as it goes).
  const why = victory ? ' (win faster to climb)' : to <= 1 ? ' (it never drops lower)' : '';
  return { short: `Key kept at +${to}`, full: `Delver's Key kept at +${to}${why}` };
}

/**
 * Batch 12 step 6 (batch 10 panel issue 7, 17 Dec 2026): a Key delve's time against par and the Key's move, one line at
 * 320 px. A win: "Key up 2 to +7. 1:51, par 8:00" (or "Key stays +4." for a win slower than par); a loss: "Fell at 5:10.
 * Key down 1 to +4" (batch 18 step 6: sentences, no longer facts strung on dots). `from`/`to` are the Key before and after (applyKey), so the move shown is the one keys.ts made, with
 * the new-ground rule (+1 for a fast win past the best Key) already in it. `full` is the More screen's note: the old
 * keyLine words, then the time and par (or when you fell). Batch 12 fix 9b: `parTime` is the place's par (keyPar).
 */
export function keyParLine(time: number, from: number, to: number, victory: boolean, parTime: number = KEYS.par, floorBest?: number, own?: number): { short: string; full: string } {
  const d = to - from;
  const move = d > 0 ? `Key up ${d} to +${to}` : d < 0 ? `Key down ${-d} to +${to}` : `Key stays +${to}`;
  const par = clock(parTime);
  // Batch 16 step 5zzd (5zza panel: "Key -1 to +64" while the next Key was still +65): `to` is the Key the next delve
  // here is played at (keyNext when the floor held it), and the full line says why it stayed.
  if (!victory && floorBest !== undefined && d === 0) {
    return { short: `Fell at ${clock(time)}. ${move}`, full: `Delver's Key stays +${to} (Keys stay within ${KEYS.floorGap} of your best, +${floorBest}). You fell at ${clock(time)}.` };
  }
  // Batch 16 step 5zzp (5zzl min-maxer: a lost +40 pick said "Key -1 to +39", read as the own +46 lost): a lower picked
  // Key's loss says the own Key (`own`) stays; the full line calls the Key that moved the picked one.
  const picked = own !== undefined && own > to;
  if (!victory && picked) return { short: `Fell at ${clock(time)}. Own Key stays +${own}`, full: `${keyLine(from, to, false).full.replace("Delver's Key", 'Picked Key')}. You fell at ${clock(time)}.` };
  if (!victory) return { short: `Fell at ${clock(time)}. ${move}`, full: `${keyLine(from, to, false).full}. You fell at ${clock(time)}.` };
  const words = keyLine(from, to, true).full.replace('(win faster to climb)', '(win inside par to climb)').replace("Delver's Key", picked ? 'Picked Key' : "Delver's Key");
  return { short: `${move}. ${clock(time)}, par ${par}`, full: `${words}. Your time ${clock(time)}, par ${par}.` };
}

/**
 * The end screen's main button after a Key played at `played`, when the next one here is `next` (hero.ts keyPlayed).
 * Batch 16 step 5zzza (5zzw veteran: a lost +41 offered "Key +40 again"): "again" only for the same Key; one that moved
 * says which way. Words open to Steve's veto.
 * Batch 16 step 5zzzl (5zzzb veteran: "On to Key +15" with an own Key of +19): `own` is the hero's own Key when a lower
 * one was picked (RunRewards.keyOwn). A win there climbs back up toward it; "On to" is only for new ground.
 */
export function keyButton(played: number, next: number, own?: number): string {
  if (next === played) return `Key +${next} again`;
  if (next > played && own !== undefined) return next >= own ? `Back to your Key +${next}` : `Back up to Key +${next}`;
  return next > played ? `On to Key +${next}` : `Down to Key +${next}`;
}

/**
 * Batch 12 step 6: past the caps the end screen's loot folds to this one line, the rows a tap away. `better`: pieces
 * that beat what is worn (betterGear: better by item score and gear score, and nothing taken); `equipped`: pieces now worn (after the Equip upgrade button);
 * `trades`: how many more would take health, damage or an effect for what they give (sim/hero.ts wearMoves), so are never called better;
 * `raised`: worn Treasures a copy raised (TreasureNote.ilvl, batch L step L7b); `stronger`: statUpgrades (batch 16 5zz).
 */
export function lootFoldLine(n: number, better: number, equipped = 0, raised = 0, stronger = 0, trades = 0): string {
  const pieces = `${n} ${n === 1 ? 'piece' : 'pieces'}`;
  const swap = trades ? `${trades} ${trades === 1 ? 'trade' : 'trades'}` : '';
  if (better > 0) return `${pieces}, ${n === 1 ? 'better than yours' : `${better} better than yours`}${swap && `, ${swap}`}`;
  if (trades > 0) return `${pieces}, ${n === 1 ? 'a trade for yours' : `${swap} for yours`}`;
  if (equipped > 0) return `${pieces}, ${n === 1 ? 'now equipped' : `${equipped} equipped`}`;
  // Batch L step L7b: a Key chest's copy of a worn Treasure raised it (the copy itself is not among the pieces).
  if (raised > 0) return `${pieces} · ${raised === 1 ? 'a worn piece' : `${raised} worn pieces`} went up`;
  // Batch 16 step 5zz part 2: stronger stats at a lower item level (statUpgrades) is neither better nor worse.
  if (stronger > 0) return `${pieces}, ${n === 1 ? 'stronger stats, lower iLvl' : `${stronger} stronger stats, lower iLvl`}`;
  return `${pieces}, ${n === 1 ? 'not better than yours' : 'none better'}`;
}

/**
 * Batch 16 step 5zzv: the unfolded loot list's head, after "3 items": " · 1 better", " · 1 equipped", " · none better",
 * or nothing when a piece has stronger stats at a lower item level (neither better nor worse, as above).
 */
export function lootVerdict(n: number, better: number, equipped: number, stronger: number, trades = 0): string {
  const said = [better ? `${better} better` : '', trades ? `${trades} ${trades === 1 ? 'trade' : 'trades'}` : '', equipped ? `${equipped} equipped` : ''].filter(Boolean);
  if (said.length) return ` · ${said.join(' · ')}`;
  return stronger > 0 || n === 0 ? '' : n === 1 ? ' · not better' : ' · none better';
}

export interface EndBriefInput {
  victory: boolean;
  /** "Felled by the Kiln Mother" (sim/mastery.ts blow), a loss only. */
  blow?: string;
  /** The new level, and the abilities it opened (batch 15 step 13c: every one, named). */
  level?: { level: number; skills?: string[] };
  /** "New best time: 1:52" or "Closest try yet". */
  best?: string;
  /** Batch 10 step 3: this win reached the Court's First Seal ("Tier 7 is sealed."). */
  seal?: boolean;
  /** Batch 16 step 5zzp: the effect a won Key went to (sim/progressline.ts steerLine). */
  effect?: string;
  /** Batch 8 step 4: past the caps, a win's one progress line (sim/progressline.ts pastCapsLine). */
  progress?: string;
  /** A new Spark or Relic for the pool (its name). */
  blueprint?: { name: string; relic: boolean };
  /** Treasure copies that ranked up: "Your Kilnstopper is now rank 2". */
  treasures?: string[];
  /** Batch 7 fix 9b: copies of a Treasure already at its top rank, salvaged for embers (one entry per copy). */
  maxed?: { name: string; embers: number }[];
  deeds?: string[];
  /** Batch 16 step 5zzp: `own` is the hero's own Key here when a lower picked one was played. */
  /** Batch 12 step 6: with `time` (the delve's time) the line is keyParLine's, the time against par (fix 9b: `par`, the place's). */
  key?: { from: number; to: number; time?: number; par?: number; own?: number };
  /** Batch 6 fix step 6c: embers from a place's built-up fire. */
  fire?: number;
  /** Batch 9 fix 2b: past the caps, embers a plain win paid toward the Forge. */
  forge?: number;
  carried?: number;
  grit?: number;
  /** Journal finds paid this run: their names and the embers each paid. */
  finds?: { name: string; embers: number }[];
  cache?: boolean;
  quickTime?: string;
  noLoot?: boolean;
  /** Batch 16 step 5zy: a party run's "Your share" line (shareLine). */
  share?: string;
}

/**
 * Batch 16 step 5zy (Steve's pick, 22 Dec 2026; 5zv panel: "the bots killed things whether I played or not"): a party
 * run's end line with your share of the party's damage, and of its healing when you gave any. `me` is your hero's index
 * in World.partyShare's lists. '' solo or when nobody dealt damage. "Your share: 57% of the damage" / "Your share: 28%
 * damage, 100% healing" (one line at 320 px: longer words ran past it).
 * Batch 16 step 5zzzzf (5zzzzb casual, a Bulwark: "nothing about damage soaked, which felt like my job"): a `tank`'s second
 * number is its share of the damage aimed at the party: "Your share: 20% damage, took 61% of hits" (step 5zzzzk: it said
 * "61% soaked", which both casuals only half understood).
 */
export function shareLine(share: { dmg: number[]; heal: number[]; soak?: number[] }, me: number, tank = false): string {
  if (share.dmg.length < 2) return '';
  const pc = (a: number[]) => { const t = a.reduce((s, x) => s + x, 0); return t > 0 ? Math.round((a[me] / t) * 100) : -1; };
  const d = pc(share.dmg), h = (share.heal[me] ?? 0) > 0 ? pc(share.heal) : -1;
  if (d < 0) return '';
  const s = tank && share.soak ? pc(share.soak) : -1;
  if (s >= 0) return `Your share: ${d}% damage, took ${s}% of hits`;
  return h >= 0 ? `Your share: ${d}% damage, ${h}% healing` : `Your share: ${d}% of the damage`;
}

/**
 * Batch 16 step 5zzzzzf (casual, 5zzzzze panel: "You 15%, took 44% of hits · Party": 15% of what isn't written): the same
 * share as a sentence, under the run's numbers. '' alone.
 */
export function shareSentence(share: { dmg: number[]; heal: number[]; soak?: number[] }, me: number, tank = false): string {
  const m = /^Your share: (\d+)%[^,]*(?:, (took )?(\d+)%)?/.exec(shareLine(share, me, tank));
  if (!m) return '';
  const and = !m[3] ? '' : m[2] ? `, took ${m[3]}% of hits` : `, ${m[3]}% of healing`;
  return `You did ${m[1]}% of party damage${and}`;
}

/** The short screen's Grit line: "Grit: next try here, 10% stronger" (until a win here). */
export function gritShort(stacks: number): string {
  // Batch 15 step 13e (min-maxer: "Grit ×1" unexplained): +N% of what, said in the line.
  // Batch 16 step 5e (casual, 19 Dec: "Grit ×1" still read as a word to look up): the line says when it helps (your
  // next try here) and drops the ×N; the More list and the hub chip keep "Grit ×N: +N% damage and health".
  return `Grit: next try here, ${Math.round(stacks * GRIT.perStack * 100)}% stronger`;
}

/** The end screen's line on the win that reaches the Court's First Seal (free-part.md). */
export const SEAL_END_LINE = `Tier ${FREE_PART.lastTier + 1} is sealed.`;

/**
 * Batch 10 fix 9a (17 Dec panel): the Seal line is a button to the Seal's sheet, not a dead end. Its HTML on the end
 * screen, short screen and full notes alike ([data-seal-end], client/main.ts opens hub.openSeal() in Wick).
 */
export function sealEndButton(): string {
  return `<button class="seal-end" data-seal-end data-sfx="open">${SEAL_END_LINE} <span>See what's behind <span aria-hidden="true">›</span></span></button>`;
}

/** How many lines the short phone screen shows under its headline (the headline makes three). */
export const END_BRIEF_LINES = 2;

/**
 * Batch 15 step 13c (19 Dec panel: "a big empty gap" on the win and loss screens of a tall phone): from 700 px high
 * the short screen shows up to this many lines (index.html #endBrief .tall), so the run's embers, Grit, Spark or Deed
 * fill the front instead of black. A 320x568 phone keeps END_BRIEF_LINES (the 15 Dec kid's "wall of orange text").
 */
export const END_BRIEF_TALL = 4;

/** The level line's tail: " New skill: Blink", or " New: Blink, Combustion" when one level-up opened two (fits 320 px). */
function levelSkills(skills: string[]): string {
  if (!skills.length) return '';
  return skills.length === 1 ? ` New skill: ${skills[0]}` : ` New: ${skills.join(', ')}`;
}

/**
 * Batch 15 step 13c (new player, 19 Dec panel: "Blink and Combustion appeared on delve 2 with no announcement"): the
 * opening's Home card names the skills the next delve's bar gains. "New skill: Blink" / "New skills: Blink and
 * Combustion"; '' for none.
 */
export function homeSkills(skills: string[]): string {
  if (!skills.length) return '';
  if (skills.length === 1) return `New skill: ${skills[0]}`;
  return `New skills: ${skills.slice(0, -1).join(', ')} and ${skills[skills.length - 1]}`;
}

/**
 * Batch 7 fix 9b (16 Dec panel): maxed Treasure copies as one line per Treasure, copies counted and embers summed, so
 * two copies of the same maxed Treasure read "+40 embers: Stoker's Last Tongs x2", not the same line twice. Batch 8 fix
 * 9c: "a spare X" read as wrong to a tester wearing X, so one copy read "+35 embers: Stoker's Last Tongs copy" (the
 * roadmap's "spare copy of X" ran 342 px against #endBrief's 288 px line at 320 px wide; this one is 279 px). The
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
  // Batch 16 step 5zk (veteran, 5zf panel: "Taster's Ring copy" read as unexplained): one copy reads "extra" before the
  // name, "+35 embers: extra Stoker's Last Tongs" (one letter longer than "copy" was).
  return [...by].map(([name, g]) => `+${g.embers} embers: ${g.n > 1 ? `${name} x${g.n}` : `extra ${name}`}`);
}

/**
 * The short end screen's lines, most important first, at most END_BRIEF_LINES. A loss leads with what felled you;
 * then a level, a best, the past-caps progress line, a new Spark, a Treasure rank, a Deed, the Key, the built-up fire, Grit, a maxed Treasure's
 * embers, the embers carried. Each a few words, one line at 320 px.
 */
export function endBrief(r: EndBriefInput, max = END_BRIEF_LINES): string[] {
  const out: string[] = [];
  if (!r.victory && r.blow) out.push(r.blow);
  // Batch 12 fix 9a (17 Dec panel): a lost Key's line comes right after what felled you. Behind level/best/progress the
  // two-line screen dropped it ("Felled by Hound / Your closest try here yet"), so a loss never said the Key went down.
  const keyShort = r.key?.time !== undefined ? keyParLine(r.key.time, r.key.from, r.key.to, r.victory, r.key.par, undefined, r.key.own).short : undefined;
  if (!r.victory && keyShort) out.push(keyShort);
  if (r.level) out.push(`Level ${r.level.level}!${levelSkills(r.level.skills ?? [])}`);
  // Batch 10 step 3 (free-part.md "What the player sees" 1): the win that reaches the First Seal says so, second only to a
  // level, so it is always on the short screen. One plain line, no price, no button: the Seal row in Wick says the rest.
  if (r.seal) out.push(SEAL_END_LINE);
  // Batch 16 step 5zy: in a party run your share comes right after a level (and a lost run's blow and Key), so the
  // short phone screen shows it.
  if (r.share) out.push(r.share);
  if (r.effect) out.push(r.effect);
  if (r.best) out.push(r.best);
  // Batch 8 step 4: past the caps a level never comes, so the progress line ("Refire ready", a new best Key, gear up) is
  // the win's "you got stronger" news, ranked above Sparks, Treasures, Deeds, the Key and every ember line.
  // Batch 9 fix 2a: a lost Key's progress line (only a Refire line) comes right after what felled you.
  if (r.progress) out.push(r.progress);
  // Batch 12 step 6: a Key delve's time against par is that delve's result, so it comes before Sparks, Treasures and
  // Deeds (it was after them and fell off the two-line screen whenever one came with it).
  if (r.victory && keyShort) out.push(keyShort);
  if (r.blueprint) out.push(newBlueprintHead(r.blueprint.name, r.blueprint.relic));
  for (const t of r.treasures ?? []) out.push(t);
  for (const d of r.deeds ?? []) out.push(`Deed done: ${d}`);
  if (r.key && r.key.time === undefined) out.push(keyLine(r.key.from, r.key.to, r.victory).short);
  if (r.fire) out.push(`Built-up fire: +${r.fire} embers`);
  if (r.forge) out.push(`Toward the Forge: +${r.forge} embers`);
  // Batch 6 fix step 6b: on a loss the Grit it built comes before the embers, so a short loss (a first-fight death, a
  // loss on a tier already won) shows what it bought for the next try, not only "Kept your 5 embers".
  if (r.grit) out.push(gritShort(r.grit));
  // Batch 7 fix 9b: a maxed Treasure only pays embers, so it waits behind the Key and the built-up fire it once pushed off.
  out.push(...maxedLines(r.maxed ?? []));
  // Batch 16 step 5ze (5z panel, survivors fan: "Kept 12 embers" but the hub went 3 -> 95): a finished set pays 80
  // embers (COLLECTION_TUNING.setEmbers) and its line never said so. The embers lead, as a maxed Treasure's do,
  // and it comes before the carried line so the two add up to what the hub shows.
  for (const f of r.finds ?? []) out.push(f.embers ? `+${f.embers} embers: ${f.name} found` : `${f.name} found`);
  // Batch 16 step 5x (new player, kid: "45 embers, is that money?"): the line says what embers are for, as the Weekly
  // Cache's ember pick does ("For the Forge").
  if (r.carried) out.push(r.victory ? `+${r.carried} embers for the Forge` : `Kept ${r.carried} ${r.carried === 1 ? 'ember' : 'embers'} for the Forge`);
  if (r.quickTime) out.push(`Quick Delve: ${r.quickTime}`);
  // Batch 16 step 5y (5t panel, co-op duo: "pick yours in Wick" with no button): the line names where the pick waits;
  // the Notice Board plate says "pick N" in Wick.
  if (r.cache) out.push('Weekly Cache pick: Notice Board');
  if (r.noLoot) out.push('No loot this time');
  return out.slice(0, max);
}

/**
 * The boss bar's fight count. Batch 16 step 5zzd (5zza panel, new player: "3 rooms to the boss" on the map, then "Fight 4
 * of 4" at the boss read as an extra fight): the last fight is the boss, so it says "Boss fight".
 */
export function fightWord(now: number, of: number): string {
  return now >= of ? 'Boss fight' : `Fight ${now} of ${of}`;
}

/** The same while it counts down to the fight. Batch 16 step 5zzzzk (casual: "the · 1 means nothing to me"): "Boss fight in 3". */
export function fightSoon(now: number, of: number, left: number): string {
  return `${fightWord(now, of)} in ${Math.max(1, Math.ceil(left))}`;
}

/** Batch 16 step 5zzd: the draft's one-time line for a skill new on the bar: its name and its text's first sentence (no text: the name alone). */
export function newSkillLine(name: string, text: string): string {
  const first = (/^.*?[.!?](\s|$)/.exec(text)?.[0] ?? text).trim();
  return `New skill on your bar: ${name}. ${first}`.trimEnd();
}
