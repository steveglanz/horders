/**
 * Batch 16 step 5n (roadmap.md; all-8 panel, 20 Dec 2026): the panel's small things that the sim and words carry.
 * The client side is checked in tools/smallthings5n.cjs.
 */
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { HELP } from '../sim/content/help';
import { capstoneBanner, RUN_LEVEL_RESET, signedStat, statSwap } from '../sim/content/words5n';
import { newHero } from '../sim/hero';
import { temperItem, temperTarget } from '../sim/forge';
import type { Item } from '../sim/content/items';

const item = (id: string, stats: Item['stats'], ilvl = 20): Item => ({ id, slot: 'weapon', rarity: 'rare', ilvl, name: id, stats });

describe('batch 16 step 5n', () => {
  it('a run level comes at a clear and its draft opens that tick (co-op duo: "no Spark at level 2")', () => {
    const w = new World({ seed: 3, dungeon: 'kiln', tier: 1, cls: 'emberwright', halls: true });
    let levels = 0;
    for (let i = 0; i < 60 * 180 && w.state !== 'ended'; i++) {
      if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
      w.step(botInput(w));
      if (w.events.some((e) => e.type === 'levelUp')) {
        levels++;
        expect(w.phase).not.toBe('fight');
        expect(w.state).toBe('draft');
      }
    }
    // One room clear pays levels; the door guard's comes at the entrance (step 5zzzr), so its clear opens the Relic alone.
    expect(levels).toBeGreaterThanOrEqual(1);
  });

  it('the capstone banner names the Spark taken, not only "Stronger cards"', () => {
    const b = capstoneBanner('Conflagration', 'burn');
    expect(b.title).toBe('Took Conflagration');
    expect(b.sub).toBe('Stronger cards: more "burn" cards to pick from');
  });

  it('the Run level tip is short and says when the Spark comes', () => {
    expect(HELP.runLevel).toMatch(/once the fight ends/);
    expect(HELP.runLevel.length).toBeLessThan(140);
    expect(RUN_LEVEL_RESET).toBe('Run level starts over each delve');
  });

  it('the Bags compare names each stat change, gains and losses signed', () => {
    const a = item('a', [{ stat: 'power', value: 10 }, { stat: 'vitality', value: 30 }, { stat: 'crit', value: 2 }]);
    const b = item('b', [{ stat: 'power', value: 12.5 }, { stat: 'vitality', value: 18 }, { stat: 'haste', value: 1.5 }]);
    expect(statSwap(b, a).map((d) => d.text)).toEqual(['+2.5% damage', '-12 health', '+1.5% attack speed', '-2.0% crit chance']);
    expect(statSwap(a, a)).toEqual([]);
    expect(signedStat('vitality', -0.4)).toBe('-0 health');
    expect(statSwap(item('c', [{ stat: 'vitality', value: 10.2 }]), item('d', [{ stat: 'vitality', value: 10 }]))).toEqual([]);
  });

  it('temperTarget is the stat a Temper then rerolls', () => {
    for (let k = 0; k < 20; k++) {
      const h = newHero();
      h.embers = 1e6;
      const it = item(`t${k}`, [{ stat: 'power', value: 15 }, { stat: 'vitality', value: 20 + k * 3 }, { stat: 'crit', value: 3 + (k % 5) }, { stat: 'haste', value: 4 }]);
      h.inventory.push(it);
      const want = temperTarget(it)!.stat;
      expect(temperItem(h, it.id)!.from).toBe(want);
    }
    expect(temperTarget(item('one', [{ stat: 'power', value: 5 }]))).toBeUndefined();
  });
});
