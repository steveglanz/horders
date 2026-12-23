import { describe, expect, it } from 'vitest';
import { END_BRIEF_LINES, END_BRIEF_TALL, endBrief, frontTip, homeSkills, keyLine, keyParLine, lootFoldLine, maxedLines } from '../client/endbrief';
import { KEYS, keyPar, keyStep } from '../sim/content/keys';
import { forgeGainLine, forgeNextLine, forgeReady, forgeReadyLine, itemWord, noteProgress, pastCapsLine, PROGRESS_LINE_MAX } from '../sim/progressline';
import { gearScore, gearText, heroMaxLevel, makeItem, newHero } from '../sim/hero';
import { forgeCost, maxForgeLevel, upgradeItem } from '../sim/forge';
import { MAX_TIER } from '../sim/content/scaling';
import { Rng } from '../sim/rng';
import { LESSON_CARRY, mastery } from '../sim/mastery';

// Batch 6 step 3 (15 Dec 2026): the end screen's Key line in plain words, and the short phone screen's few lines.
describe('end screen key line', () => {
  it('says up, kept or down in words, never "+1 → +1"', () => {
    expect(keyLine(1, 1, false)).toEqual({ short: 'Key kept at +1', full: "Delver's Key kept at +1 (it never drops lower)" });
    expect(keyLine(3, 2, false)).toEqual({ short: 'Key down to +2', full: "Delver's Key down to +2" });
    expect(keyLine(2, 3, true)).toEqual({ short: 'Key up to +3', full: "Delver's Key up to +3" });
    expect(keyLine(2, 4, true).full).toBe("Delver's Key up to +4 (fast clear!)");
    expect(keyLine(4, 4, true).full).toBe("Delver's Key kept at +4 (win faster to climb)");
    for (const [a, b, v] of [[1, 1, false], [3, 2, false], [2, 3, true], [4, 4, true]] as const) {
      expect(keyLine(a, b, v).full).not.toContain('→');
    }
  });
});

// Batch 12 step 6 (batch 10 panel issue 7): a Key delve says its time against par and the Key's move.
describe('Key time against par', () => {
  // The Key's move comes from keys.ts's own rule (keyStep), as applyKey makes it.
  const line = (time: number, from: number, victory: boolean, best = from + 5) => keyParLine(time, from, Math.max(1, from + keyStep(victory, time, from, best)), victory);
  it('par is 8:00 and fast is 6:24', () => {
    expect(KEYS.par).toBe(480);
    expect(KEYS.fast).toBe(0.8);
  });
  it('+2: a fast win climbing back to a Key already won', () => {
    expect(line(111, 5, true)).toEqual({ short: 'Key up 2 to +7. 1:51, par 8:00', full: "Delver's Key up to +7 (fast clear!). Your time 1:51, par 8:00." });
  });
  it('+1: inside par, or a fast win on new ground', () => {
    expect(line(420, 5, true).short).toBe('Key up 1 to +6. 7:00, par 8:00');
    expect(line(111, 5, true, 5).short).toBe('Key up 1 to +6. 1:51, par 8:00');
    expect(line(480, 5, true).full).toBe("Delver's Key up to +6. Your time 8:00, par 8:00.");
  });
  it('0: a win slower than par', () => {
    expect(line(552, 4, true)).toEqual({ short: 'Key stays +4. 9:12, par 8:00', full: "Delver's Key kept at +4 (win inside par to climb). Your time 9:12, par 8:00." });
  });
  it('-1: a loss, and a loss at +1 that cannot drop', () => {
    expect(line(310, 5, false)).toEqual({ short: 'Fell at 5:10. Key down 1 to +4', full: "Delver's Key down to +4. You fell at 5:10." });
    expect(line(95, 1, false).short).toBe('Fell at 1:35. Key stays +1');
  });
  it('fits a 320 px line (#endBrief cuts past ~33 characters) up to Key +99', () => {
    for (const l of [keyParLine(599, 97, 99, true), keyParLine(599, 98, 97, false), keyParLine(1199, 99, 99, true)]) expect(l.short.length).toBeLessThanOrEqual(33);
  });
  it('ranks on the short screen right after a level and the past-caps line', () => {
    const key = { from: 5, to: 7, time: 111 };
    expect(endBrief({ victory: true, progress: 'Best Key here yet: +5', key, blueprint: { name: 'Cinder Tide', relic: false } })).toEqual(['Best Key here yet: +5', 'Key up 2 to +7. 1:51, par 8:00']);
    expect(endBrief({ victory: true, key, deeds: ['Twice-Burned'], carried: 40 })).toEqual(['Key up 2 to +7. 1:51, par 8:00', 'Deed done: Twice-Burned']);
    // Without a time (no caller today) the old words stay, in their old place.
    expect(endBrief({ victory: true, key: { from: 2, to: 3 }, deeds: ['Twice-Burned'] })).toEqual(['Deed done: Twice-Burned', 'Key up to +3']);
  });
  // Batch 12 fix 9a (17 Dec panel): "Felled by Hound / Your closest try here yet" left the Key's drop to More.
  it('a lost Key says so right after what felled you, ahead of best and progress', () => {
    const key = { from: 12, to: 11, time: 74, par: keyPar('kiln') };
    expect(endBrief({ victory: false, blow: 'Felled by Hound', best: 'Your closest try here yet', key, carried: 6 })).toEqual(['Felled by Hound', 'Fell at 1:14. Key down 1 to +11']);
    expect(endBrief({ victory: false, blow: 'Felled by Hound', progress: 'Refire helm: 438 of 636 embers', key })).toEqual(['Felled by Hound', 'Fell at 1:14. Key down 1 to +11']);
  });
  // Batch 12 fix 9b: par per place.
  it("shows the place's par", () => {
    expect(endBrief({ victory: true, key: { from: 10, to: 11, time: 198, par: keyPar('kiln') } })).toEqual(['Key up 1 to +11. 3:18, par 4:45']);
    expect(keyParLine(310, 10, 10, true, keyPar('wrackline')).short).toBe('Key stays +10. 5:10, par 5:00');
  });
});

describe('past-caps loot fold line', () => {
  it('says how many pieces and whether any beats what you wear', () => {
    expect(lootFoldLine(3, 0)).toBe('3 pieces, none better');
    expect(lootFoldLine(3, 1)).toBe('3 pieces, 1 better than yours');
    expect(lootFoldLine(1, 0)).toBe('1 piece, not better than yours');
    expect(lootFoldLine(1, 1)).toBe('1 piece, better than yours');
    expect(lootFoldLine(3, 0, 2)).toBe('3 pieces, 2 equipped');
    expect(lootFoldLine(1, 0, 1)).toBe('1 piece, now equipped');
  });
});

describe('short end screen lines', () => {
  const busyWin = {
    victory: true, level: { level: 10, skills: ['Combustion'] }, blueprint: { name: 'Cinder Tide', relic: false },
    deeds: ['Twice-Burned'], key: { from: 2, to: 3 }, carried: 18, finds: [{ name: 'Kilnstopper set', embers: 80 }], cache: true,
  };
  it('a busy win shows two lines, the level first', () => {
    expect(endBrief(busyWin)).toEqual(['Level 10! New skill: Combustion', 'New Spark: Cinder Tide']);
    expect(END_BRIEF_LINES).toBe(2);
  });
  it('a loss leads with what felled you, then the Key in words', () => {
    expect(endBrief({ victory: false, blow: 'Felled by Cousin Fork', key: { from: 1, to: 1 }, carried: 6 })).toEqual(['Felled by Cousin Fork', 'Key kept at +1']);
    expect(endBrief({ victory: false, carried: 1, grit: 2 })).toEqual(['Grit: next try here, 10% stronger', 'Kept 1 ember for the Forge']);
  });
  it('a short loss shows the Grit it built, not only embers (batch 6 fix step 6b)', () => {
    expect(endBrief({ victory: false, blow: 'Felled by Aunt Ebb', carried: 5, grit: 1 })).toEqual(['Felled by Aunt Ebb', 'Grit: next try here, 5% stronger']);
    expect(endBrief({ victory: false, blow: 'Felled by Aunt Ebb', best: 'Your closest try here yet', carried: 5, grit: 3 })).toEqual(['Felled by Aunt Ebb', 'Your closest try here yet']);
  });
  it('every line is short enough for one line on a 320 px phone', () => {
    const all = endBrief({ ...busyWin, best: 'New best time: 12:34', treasures: ['Your Kilnstopper is now rank 3'], grit: 3, quickTime: '3:21', noLoot: true }, 99);
    expect(all.length).toBeGreaterThan(8);
    for (const l of all) expect(l.length, l).toBeLessThanOrEqual(34);
  });

  it('merges copies of one maxed Treasure and puts the built-up fire and Key above them (batch 7 fix 9b)', () => {
    // The 16 Dec veteran's Kiln t15 win: two Tongs copies at top rank showed the same line twice, and the +112 fire it paid
    // (applyRun on the panel's hour-10 save) never reached the short screen.
    const tongs = { name: "Stoker's Last Tongs", embers: 20 };
    expect(endBrief({ victory: true, maxed: [tongs, tongs], fire: 112, carried: 30 })).toEqual(['Built-up fire: +112 embers', "+40 embers: Stoker's Last Tongs x2"]);
    expect(endBrief({ victory: true, maxed: [tongs, tongs], key: { from: 9, to: 10 } })).toEqual(['Key up to +10', "+40 embers: Stoker's Last Tongs x2"]);
    expect(endBrief({ victory: true, maxed: [tongs, { name: "Taster's Ring", embers: 50 }], carried: 30 })).toEqual(["+20 embers: extra Stoker's Last Tongs", "+50 embers: extra Taster's Ring"]);
    // A rank-up still counts as news and comes before the Key.
    expect(endBrief({ victory: true, treasures: ['Your Kilnstopper is now rank 2'], maxed: [tongs], key: { from: 9, to: 10 } })).toEqual(['Your Kilnstopper is now rank 2', 'Key up to +10']);
    expect(maxedLines([tongs, tongs, tongs])).toEqual(["+60 embers: Stoker's Last Tongs x3"]);
  });
});

// Batch 8 step 4 (16 Dec 2026): past the caps, a win's short screen says how the hero got stronger.
describe('past-the-caps progress line', () => {
  const capped = (embers = 0) => {
    const h = newHero();
    h.level = heroMaxLevel();
    h.maxTier = MAX_TIER + 1;
    h.embers = embers;
    const ring = makeItem(new Rng(3), 'r1', 'ring', 'epic', 10);
    ring.name = "Taster's Ring";
    const helm = makeItem(new Rng(4), 'h1', 'head', 'rare', 10);
    helm.name = 'Kiln Helm';
    h.inventory.push(ring, helm);
    h.equipped = { ring: 'r1', head: 'h1' };
    // Both worn pieces at the Forge cap, so the next raise is a Refire.
    for (const it of [ring, helm]) it.ilvl = maxForgeLevel(h);
    return { h, ring, helm };
  };

  it('says nothing below the caps or on a loss', () => {
    const { h } = capped(1e6);
    expect(pastCapsLine(h, false, { items: [] })).toBeUndefined();
    h.maxTier = MAX_TIER;
    expect(pastCapsLine(h, true, { items: [] })).toBeUndefined();
  });

  it('a new best Key comes first', () => {
    const { h } = capped(1e6);
    expect(pastCapsLine(h, true, { items: [], keyFrom: 17, keyNewBest: true })).toBe('Best Key here yet: +17');
    // Not a new best: the Refire the embers pay for instead.
    const helm = h.inventory[1];
    expect(pastCapsLine(h, true, { items: [], keyFrom: 17 })).toBe(`Refire ready: Helm, iLvl ${helm.ilvl} to ${helm.ilvl + 1}`);
  });

  it('loot that raises gear score once worn says by how much', () => {
    const { h, helm } = capped(0);
    const drop = makeItem(new Rng(5), 'h2', 'head', 'epic', helm.ilvl + 6);
    h.inventory.push(drop);
    const g = gearText(gearScore(h));
    const line = pastCapsLine(h, true, { items: [drop] });
    expect(line).toBe(`Equip: gear ${g} to ${gearText((helm.ilvl + 6 + h.inventory[0].ilvl) / 2)}`);
  });

  it('Refire ready names the cheapest worn piece, by slot when its name is too long', () => {
    const { h, ring, helm } = capped(0);
    // Batch 9 step 2: nothing ready says how close the next Refire is instead of nothing.
    expect(pastCapsLine(h, true, { items: [] })).toMatch(/^(Ring|Helm) to iLvl \d+: 0 of \d+ embers$/);
    h.embers = forgeCost(h, helm) + forgeCost(h, ring);
    const cheap = forgeCost(h, helm) <= forgeCost(h, ring) ? helm : ring;
    expect(forgeReady(h)?.item.id).toBe(cheap.id);
    expect(forgeReadyLine({ item: { ...ring, name: "The Stoker's Very Last Pair of Tongs" }, refire: true })).toBe('Refire ready: your ring');
    expect(forgeReadyLine({ item: helm, refire: false }).startsWith('Upgrade ready: ')).toBe(true);
  });

  it('the line ranks above the Key and every ember line, and fits 320 px', () => {
    expect(endBrief({ victory: true, progress: "Refire ready: Taster's Ring", key: { from: 16, to: 17 }, fire: 112, carried: 30 }))
      .toEqual(["Refire ready: Taster's Ring", 'Key up to +17']);
    // Batch 9 fix 2a: a lost Key's Refire line comes after what felled you, before the Key move.
    expect(endBrief({ victory: false, blow: 'Felled by Lampeye', progress: 'Refire helm: 438 of 636 embers', key: { from: 48, to: 47 }, carried: 3 }))
      .toEqual(['Felled by Lampeye', 'Refire helm: 438 of 636 embers']);
    for (const l of ['Best Key here yet: +120', 'Equip: gear 173.4 to 173.9', "Refire ready: Taster's Ring", 'Upgrade ready: your trinket']) {
      expect(l.length, l).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
    }
  });

  // Batch 8 fix 9b + batch 9 step 2 (16 Dec 2026).
  it('Refire ready names the gain and fits one line', () => {
    expect(itemWord({ name: "Banked Queen's Quilt" })).toBe('Quilt');
    expect(itemWord({ name: 'Ring of the Banked Queen' })).toBe('Ring');
    const { helm } = capped(0);
    helm.name = "Banked Queen's Quilt";
    helm.ilvl = 47;
    expect(forgeGainLine({ item: helm, refire: true })).toBe('Refire ready: Quilt, iLvl 47 to 48');
    helm.name = 'Stoker Gauntlets';
    expect(forgeGainLine({ item: helm, refire: true })).toBe('Refire ready: helm, iLvl 47 to 48');
    helm.ilvl = 147;
    expect(forgeGainLine({ item: helm, refire: true }).length).toBeLessThanOrEqual(PROGRESS_LINE_MAX);
  });

  it('same item and cost twice gives "Refire ready" once, then how close the next one is', () => {
    const { h, ring, helm } = capped(0);
    const cheap = forgeCost(h, helm) <= forgeCost(h, ring) ? helm : ring;
    const dear = cheap === helm ? ring : helm;
    h.embers = forgeCost(h, cheap);
    const first = noteProgress(h, true, { items: [] });
    expect(first).toMatch(/^Refire ready: /);
    // Next win, nothing spent: no repeat; the line says how close the other piece's Refire is.
    h.embers += 5;
    const second = noteProgress(h, true, { items: [] });
    expect(second).not.toMatch(/ready/);
    expect(second).toBe(forgeNextLine(h, { item: dear, cost: forgeCost(h, dear), refire: true }));
    expect(second).toMatch(/^(Ring|Helm) to iLvl \d+: \d+ of \d+ embers$/);
    // A loss that wasn't a Key says nothing and remembers nothing.
    expect(noteProgress(h, false, { items: [] })).toBeUndefined();
    // Batch 9 fix 2a: a lost Key says how close the next Refire is (its half pay went there)...
    expect(noteProgress(h, false, { items: [], keyFrom: 48 })).toBe(second);
    // ...or names the Refire its pay made affordable, once.
    cheap.ilvl += 1; // a Refire on it since: a new item level and cost is news again
    h.embers = forgeCost(h, cheap);
    expect(noteProgress(h, false, { items: [], keyFrom: 48 })).toMatch(/^Refire ready: /);
    h.embers = 0;
    expect(noteProgress(h, false, { items: [], keyFrom: 48 })).toMatch(/^(Ring|Helm) to iLvl \d+: \d+ of \d+ embers$/);
  });

  it('the win after a Refire says the gear score it moved, then a new Refire ready is news again', () => {
    const { h, ring, helm } = capped(0);
    const cheap = forgeCost(h, helm) <= forgeCost(h, ring) ? helm : ring;
    h.embers = forgeCost(h, cheap);
    expect(noteProgress(h, true, { items: [] })).toMatch(/^Refire ready: /);
    const g0 = gearText(gearScore(h));
    expect(upgradeItem(h, cheap.id)).toBe(true);
    const g1 = gearText(gearScore(h));
    expect(noteProgress(h, true, { items: [] })).toBe(`Gear score ${g0} to ${g1}`);
    // Enough for the next raise: a new item/cost, so "Refire ready" is said again.
    h.embers = 1e6;
    expect(noteProgress(h, true, { items: [] })).toMatch(/^Refire ready: /);
  });

  it('with nothing ready, a win says how close the next Refire is', () => {
    const { h, ring, helm } = capped(0);
    h.embers = 3;
    const cheap = forgeCost(h, helm) <= forgeCost(h, ring) ? helm : ring;
    expect(pastCapsLine(h, true, { items: [] })).toBe(forgeNextLine(h, { item: cheap, cost: forgeCost(h, cheap), refire: true }));
    expect(forgeNextLine({ embers: 123456 }, { item: ring, cost: 234567, refire: true })).toBe(`iLvl ${ring.ilvl + 1}: 123456 of 234567 embers`);
    expect(forgeNextLine({ embers: 340 }, { item: ring, cost: 520, refire: true })).toBe(`Ring to iLvl ${ring.ilvl + 1}: 340 of 520 embers`);
  });
});

// Batch 15 step 12 (batch 14 panel Q3): a loss's lesson shows on the short phone screen's front, not only behind More.
describe('loss tip on the short end screen', () => {
  const base = { soaks: 0, soaksMade: 0, time: 200, place: 'Ashvents', tier: 9, fName: 'Quench', kick: true };
  it('a loss to missed casts puts the Quench tip on the front', () => {
    const card = mastery({ ...base, victory: false, player: { lastHurtBy: 'Cousin Fork', interrupts: 0, castsMissed: 4, hurtBy: { 'Cousin Fork': 90 } } } as never);
    expect(card.lesson).toBe('Stop blue casts with Quench, the blue button, before the bar fills.');
    expect(frontTip(false, card.lesson)).toBe(card.lesson);
  });
  it('a loss with no tip in its lesson, and every win, keep the front as it was', () => {
    expect(frontTip(false, LESSON_CARRY)).toBe('');
    expect(frontTip(true, 'Clean run. Try the next tier.')).toBe('');
    const card = mastery({ ...base, victory: false, player: { lastHurtBy: 'Chimney Pot', hurtBy: { 'Chimney Pot': 60, Smoke: 40 } } } as never);
    expect(frontTip(false, card.lesson)).toBe('Watch Chimney Pot: it took 60% of your health.');
  });
});

// Batch 15 step 13c (19 Dec panel: "Blink and Combustion appeared on delve 2 with no announcement", flat end screens).
describe('every new skill named, and a tall phone fills its front', () => {
  it('names one skill, or two in a line that fits 320 px', () => {
    expect(endBrief({ victory: true, level: { level: 2, skills: ['Blink'] } })[0]).toBe('Level 2! New skill: Blink');
    expect(endBrief({ victory: true, level: { level: 3, skills: ['Blink', 'Combustion'] } })[0]).toBe('Level 3! New: Blink, Combustion');
    expect(endBrief({ victory: true, level: { level: 9, skills: [] } })[0]).toBe('Level 9!');
  });
  it('the Home card names every skill delve 2 gains', () => {
    expect(homeSkills([])).toBe('');
    expect(homeSkills(['Blink'])).toBe('New skill: Blink');
    expect(homeSkills(['Blink', 'Combustion'])).toBe('New skills: Blink and Combustion');
  });
  it('a tall phone gets up to END_BRIEF_TALL lines, in the same order', () => {
    const loss = { victory: false, blow: 'Felled by Chimney Pot', key: { from: 1, to: 1, time: 241 }, carried: 6, noLoot: true };
    expect(END_BRIEF_TALL).toBeGreaterThan(END_BRIEF_LINES);
    const tall = endBrief(loss, END_BRIEF_TALL);
    expect(tall.slice(0, END_BRIEF_LINES)).toEqual(endBrief(loss));
    expect(tall).toEqual(['Felled by Chimney Pot', 'Fell at 4:01. Key stays +1', 'Kept 6 embers for the Forge', 'No loot this time']);
  });
});

// Batch 16 step 5y (5t panel, co-op duo: "Weekly Cache: pick yours in Wick" had no button): the line names the place.
describe('Weekly Cache end line', () => {
  it('names the Notice Board, where the pick waits', () => {
    const lines = endBrief({ victory: true, cache: true } as Parameters<typeof endBrief>[0], 12);
    expect(lines).toContain('Weekly Cache pick: Notice Board');
  });
});
