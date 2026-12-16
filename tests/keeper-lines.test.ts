import { describe, expect, it } from 'vitest';
import { KEEPER_LINES, keeperBackfill, keeperLine } from '../sim/keeper';
import { newHero, type HeroProfile } from '../sim/hero';
import { DUNGEONS, type DungeonId } from '../sim/content/dungeon';
import { JOURNAL_FIRST_LINE } from '../sim/journal';
import { NOTICE_BOARD_FIRST_LINE } from '../sim/noticeboard';
import { CACHE_FIRST_LINE } from '../sim/content/cache';
import { OPENING_LINES } from '../sim/content/firstdelve';
import { HOME_LINES, WAKE_LINES } from '../client/opening';

/** CP6 the Hearthkeeper's lines (docs/design/keeper-lines.md). Banned words: world.md part 2. */
const BANNED = /\b(ancient|eldritch|arcane|void|titan|abyss|abyssal|celestial|infernal|primal|primordial|ethereal|mystic|mystical|nexus|essence|realm|destiny|chosen|forsaken|cursed|unholy|everlasting|eternal|epic|legendary|unleash|embark|journey|adventure)\b|\w+(heart|breaker|bane|born|forged|sworn)\b|\b(shadow|doom|soul)\w*/i;

const hero = (over: Partial<HeroProfile> = {}): HeroProfile => Object.assign(newHero(), over);

describe('the Hearthkeeper\'s lines', () => {
  const all = [...WAKE_LINES, HOME_LINES.keeper, OPENING_LINES.firstQuench, JOURNAL_FIRST_LINE, CACHE_FIRST_LINE, NOTICE_BOARD_FIRST_LINE, ...KEEPER_LINES.map((l) => l.text)];

  it('about 30 in all, in her voice: 15 words or fewer, no exclamation marks, no banned words, no repeats', () => {
    expect(all.length).toBeGreaterThanOrEqual(30);
    for (const l of all) {
      expect(l.split(/\s+/).length, l).toBeLessThanOrEqual(15);
      expect(l, l).not.toMatch(/!|—|\.\.\./);
      expect(l, l).not.toMatch(BANNED);
    }
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(KEEPER_LINES.map((l) => l.id)).size).toBe(KEEPER_LINES.length);
  });

  it('a fresh save has nothing to say, and its backfill is empty', () => {
    const h = hero();
    expect(keeperLine(h, new Set())).toBeUndefined();
    expect(keeperBackfill(h)).toEqual([]);
  });

  it('a loss is answered first, then once said the next due line comes', () => {
    const h = hero({ runs: 3, wins: 2, maxTier: 2, grit: { key: 'kiln:2', stacks: 1 } });
    const said = new Set<string>();
    const first = keeperLine(h, said)!;
    expect(first.id).toBe('loss1');
    said.add(first.id);
    // First hour (14 Dec): a door that just opened comes before the tier lines, while it is news.
    expect(keeperLine(h, said)!.id).toBe('openFoundry');
    said.add('openFoundry');
    expect(keeperLine(h, said)!.id).toBe('classes');
    said.add('classes');
    expect(keeperLine(h, said)!.id).toBe('tier2');
  });

  it('a door line is dropped once that place has been delved (first hour, 14 Dec)', () => {
    const h = hero({ runs: 3, wins: 3, maxTier: 3, seen: ['foundry:boss:maelra'] as HeroProfile['seen'] });
    expect(keeperLine(h, new Set())!.id).toBe('openGlarewell');
    // The Hammerdeep's door waits for its place on the Delve sheet (showTier 7), not its unlock tier 4.
    expect(KEEPER_LINES.find((l) => l.id === 'openHammerdeep')!.when(hero({ maxTier: 6 }))).toBe(false);
    expect(KEEPER_LINES.find((l) => l.id === 'openHammerdeep')!.when(hero({ maxTier: 7 }))).toBe(true);
  });

  it('three losses in a row get their own line; a win clears the loss lines', () => {
    const h = hero({ runs: 5, wins: 2, grit: { key: 'kiln:2', stacks: 3 } });
    expect(keeperLine(h, new Set(['loss1']))!.id).toBe('loss3');
    const won = hero({ runs: 5, wins: 3 });
    expect(KEEPER_LINES.filter((l) => l.id.startsWith('loss')).some((l) => l.when(won))).toBe(false);
  });

  it('places: a door when any class reaches its tier, and a line when its boss falls', () => {
    const h = hero({ runs: 9, wins: 9, maxTier: 4 });
    expect(keeperLine(h, new Set())!.id).toBe('openFoundry');
    const alt = hero({ runs: 9, wins: 9, maxTier: 1, roster: { bulwark: { ...newHero(), maxTier: 7 } } as HeroProfile['roster'] });
    expect(KEEPER_LINES.find((l) => l.id === 'openGlarewell')!.when(alt)).toBe(true);
    const felled = hero({ runs: 9, wins: 9, deeds: { bosses: { kiln: 3, foundry: 1 } } });
    expect(KEEPER_LINES.find((l) => l.id === 'downFoundry')!.when(felled)).toBe(true);
    expect(KEEPER_LINES.find((l) => l.id === 'downGlarewell')!.when(felled)).toBe(false);
  });

  it('an old save backfills every line already due, so it hears only what comes next', () => {
    const h = hero({ runs: 40, wins: 30, maxTier: 7, forged: 3, deeds: { bosses: { kiln: 10, foundry: 4 }, classes: ['emberwright', 'bulwark'] } });
    const said = new Set(keeperBackfill(h));
    expect(said.has('openFoundry') && said.has('downFoundry') && said.has('forge') && said.has('twoClasses')).toBe(true);
    expect(keeperLine(h, said)).toBeUndefined();
    h.deeds!.bosses!.glarewell = 1;
    expect(keeperLine(h, said)!.id).toBe('downGlarewell');
  });
  it('batch 7 step 2: every place but the Kiln has a door line and a felled line', () => {
    // The Kiln's are the opening's: its door is the first delve, its felled line is "Bring more." (client/opening.ts).
    const places = (Object.keys(DUNGEONS) as DungeonId[]).filter((d) => d !== 'kiln');
    expect(places.length).toBe(11);
    for (const d of places) {
      const tier = Math.max(DUNGEONS[d].unlockTier, DUNGEONS[d].showTier ?? 0);
      const open = hero({ runs: 30, wins: 30, maxTier: tier, level: DUNGEONS[d].openLevel ?? 1 });
      const door = KEEPER_LINES.filter((l) => l.id.startsWith('open') && l.when(open));
      expect(door.length, d).toBeGreaterThan(0);
      const felled = hero({ deeds: { bosses: { [d]: 1 } } });
      expect(KEEPER_LINES.filter((l) => l.id.startsWith('down') && l.when(felled)).length, d).toBe(1);
      const been = hero({ runs: 30, wins: 30, maxTier: tier, level: DUNGEONS[d].openLevel ?? 1, seen: [`${d}:boss:x`] as HeroProfile['seen'] });
      // Its own door line goes stale once it has been delved; it is the one that was due only before.
      const mine = door.filter((l) => !l.stale?.(open) && l.stale?.(been));
      expect(mine.length, d).toBe(1);
    }
  });

  it('a level-gated door waits for one class with both the tier and the level', () => {
    const line = KEEPER_LINES.find((l) => l.id === 'openFlue')!;
    const { unlockTier, openLevel } = DUNGEONS.flue;
    expect(line.when(hero({ maxTier: 15, level: openLevel! - 1 }))).toBe(false);
    expect(line.when(hero({ maxTier: unlockTier - 1, level: 20 }))).toBe(false);
    expect(line.when(hero({ maxTier: unlockTier, level: openLevel! }))).toBe(true);
    // Tier on one class, level on another: still shut.
    const split = hero({ maxTier: 15, level: 1, roster: { bulwark: { ...newHero(), maxTier: 1, level: 20 } } as HeroProfile['roster'] });
    expect(line.when(split)).toBe(false);
    // The Ashvents' door comes before the Flue's when both are due, and the Flue's felled line after the Smeltery's.
    const ids = KEEPER_LINES.map((l) => l.id);
    expect(ids.indexOf('openAshvents')).toBeLessThan(ids.indexOf('openFlue'));
    expect(ids.indexOf('downSmeltery')).toBeLessThan(ids.indexOf('downFlue'));
  });
});
