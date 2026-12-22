import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems, toTreasures, type HeroProfile } from '../sim/hero';
import { CRIT_FULL_GAIN, upgradeGain } from '../sim/forge';
import { critFull, heroSheet } from '../sim/statsheet';
import { coachLine } from '../sim/content/firstdelve';
import { WORD_LINES } from '../client/coach';
import { lootVerdict } from '../client/endbrief';
import { BESIDE, besideHero, sideOf, stepAside } from '../client/besidehero';
import type { Item } from '../sim/content/items';

// Batch 16 step 5zzv (5zzr panel, 22 Dec 2026): small things, and 5zzu's words (docs/design/first-sight.md).
const hero = (f: string): HeroProfile => toTreasures(JSON.parse(readFileSync(`tools/heroes/${f}`, 'utf8')));

describe('batch 16 step 5zzv', () => {
  it("no mark outlives a cleared room, Twice Fired's second Ground Pound included", () => {
    const h = hero('hero-t6.json');
    let clears = 0;
    const left: string[] = [];
    for (let seed = 1; seed <= 8; seed++) {
      const w = new World({ seed, dungeon: 'kiln', tier: 6, omens: ['twiceFired'], cls: 'emberwright', gear: equippedItems(h), passives: h.passives, heroLevel: h.level, halls: true });
      let was = w.phase;
      for (let t = 0; t < 30 * 200 && w.state !== 'ended' && !w.bossSpawned; t++) {
        if (w.state === 'draft') w.choose(botChoose(w));
        w.player.hp = Math.max(w.player.hp, w.player.maxHp * 0.5);
        w.step(botInput(w));
        if (was === 'fight' && w.phase === 'cleared') {
          clears++;
          for (const q of w.telegraphs) if (q.alive) left.push(`${q.cause ?? ''} ${q.blow ?? ''}`.trim());
        }
        was = w.phase;
      }
    }
    expect(clears).toBeGreaterThan(5);
    expect(left).toEqual([]);
  }, 60000);

  it('a delve with only a twist gets a line about the twist, not Omens', () => {
    const w = new World({ seed: 3, omens: [], cls: 'emberwright' });
    expect(WORD_LINES.twist(w)).not.toMatch(/Omen|foe tricks/);
    expect(WORD_LINES.twist(w)).toMatch(/twist/);
  });

  it("the first room gives one order with its exception, in the tip's words", () => {
    expect(coachLine('pack', 'Quench', 'Flame Wave', undefined, true)).toBe('Stand still to shoot. If a hound gets close, Roll, then stand again.');
  });

  it('the loot head says if anything beats yours', () => {
    expect(lootVerdict(3, 0, 0, 0)).toBe(' · none better');
    expect(lootVerdict(1, 0, 0, 0)).toBe(' · not better');
    expect(lootVerdict(3, 1, 0, 0)).toBe(' · 1 better');
    expect(lootVerdict(3, 1, 1, 0)).toBe(' · 1 better · 1 equipped');
    expect(lootVerdict(3, 0, 0, 1)).toBe('');
  });

  it('past 100% crit no raise sells crit; under it, it does', () => {
    const it0 = { id: 'x', slot: 'chest', rarity: 'rare', ilvl: 50, name: 'x', stats: [{ stat: 'vitality', value: 100 }, { stat: 'crit', value: 30 }] } as unknown as Item;
    expect(upgradeGain(it0)).toMatch(/crit chance/);
    expect(upgradeGain(it0, true)).toMatch(/^\+\d+ health$/);
    expect(upgradeGain({ ...it0, stats: [it0.stats[1]] }, true)).toBe(CRIT_FULL_GAIN);
    const low = hero('hero-t4.json');
    expect(heroSheet(low).find((r) => r.id === 'crit')!.value).toBeLessThan(100);
    expect(critFull(low, equippedItems(low)[0])).toBe(false);
    const ring = { ...it0, stats: [{ stat: 'crit', value: 120 }] } as unknown as Item;
    expect(critFull({ ...low, inventory: [...low.inventory, ring] }, ring)).toBe(true);
  });

  it('a foe under your hero is drawn beside it, and one already clear stays put', () => {
    expect(stepAside(60, 0, 40, 50, 1)).toBe(0);
    expect(stepAside(0, -45, 40, 50, 1)).toBe(0);
    expect(stepAside(0, 0, 40, 50, 1)).toBeCloseTo(40 * BESIDE.apart);
    expect(-10 + stepAside(-10, 0, 40, 50, -1)).toBeCloseTo(-40 * BESIDE.apart);
    expect(stepAside(0, 0, 400, 400, -1)).toBeCloseTo(-BESIDE.most);
    // Right at your hero's middle it keeps its side.
    expect(sideOf(-3, 1)).toBe(1);
    expect(sideOf(-20, 1)).toBe(-1);
    expect(sideOf(-3, 0)).toBe(-1);
  });

  it('a damage number on your hero stands beside it', () => {
    const box = { l: -10, r: 10, t: -20, b: 20 };
    expect(besideHero(3, 12, -5, 5, box, 2)).toBe(24);
    expect(besideHero(-3, 12, -5, 5, box, 2)).toBe(-24);
    expect(besideHero(3, 12, 30, 40, box, 2)).toBe(3);
    expect(besideHero(40, 12, -5, 5, box, 2)).toBe(40);
  });
});
