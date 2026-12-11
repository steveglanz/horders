// Top ten step 5 (docs/design/top-ten.md idea 7): the Sealed Jar.
import { describe, expect, it } from 'vitest';
import { World, WorldOptions } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { SEALED_JAR, jarResult, jarSign } from '../sim/content/sealedjar';
import { runEmbers, rollDrop } from '../sim/hero';
import { RARITIES } from '../sim/content/items';
import { Rng } from '../sim/rng';

const opts = (seed: number, more: Partial<WorldOptions> = {}): WorldOptions => ({ seed, dungeon: 'kiln', tier: 2, cls: 'bulwark', halls: true, omens: [], ...more });

/** Play a run with the bot until it ends; returns the world. */
function play(w: World): World {
  while (w.state !== 'ended' && w.time < 800) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w));
  }
  return w;
}

describe('Sealed Jar (top ten step 5)', () => {
  it('odds add up to 1, every result has a slice, and the sign shows them all', () => {
    expect(SEALED_JAR.odds.reduce((a, [, p]) => a + p, 0)).toBeCloseTo(1, 9);
    expect(new Set(SEALED_JAR.odds.map(([r]) => r)).size).toBe(4);
    expect(jarResult(0)).toBe('spark');
    expect(jarResult(0.999)).toBe('cracked');
    for (const [, p] of SEALED_JAR.odds) expect(jarSign()).toContain(`${Math.round(p * 100)}%`);
  });

  it('a solo delve has one, at the door guard, hidden until the guard falls', () => {
    const w = new World(opts(3));
    const guard = w.halls!.packs.findIndex((p) => p.guard);
    expect(w.jar).toMatchObject({ pack: guard, state: 'hidden' });
  });

  it('none in the opening, the ease-in delves, a Quick Delve or a party run', () => {
    expect(new World(opts(3, { firstDelve: true, tier: 1 })).jar).toBeNull();
    expect(new World(opts(3, { runsDone: 1, tier: 1 })).jar).toBeNull();
    expect(new World(opts(3, { runsDone: 2, tier: 1 })).jar).toBeNull();
    expect(new World(opts(3, { runsDone: 3, tier: 1 })).jar).not.toBeNull();
    expect(new World(opts(3, { party: [{ cls: 'lumen' }] } as Partial<WorldOptions>)).jar).toBeNull();
  });

  it('bots break it, the run records the result, and a broken jar acts on the run', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const w = play(new World(opts(seed)));
      const s = w.summary();
      if (w.jar!.state === 'hidden') continue; // lost before the guard fell
      expect(w.jar!.state).toBe('broken');
      expect(s.jar).toBe(w.jar!.result);
      if (s.jar === 'cracked') expect(s.omens!.some((o) => SEALED_JAR.omens.includes(o))).toBe(true);
      seen.add(s.jar!);
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
  }, 60000);

  it('the same seed breaks the same way (its own stream, deterministic)', () => {
    const a = play(new World(opts(5))), b = play(new World(opts(5)));
    expect(a.summary().jar).toBe(b.summary().jar);
    expect(a.hash()).toBe(b.hash());
  }, 30000);

  it('embers double win or loss; cracked rolls the boss item one rarity up', () => {
    const base = { fightsCleared: 3, tier: 4 };
    expect(runEmbers({ ...base, victory: true, jar: 'embers' })).toBe(2 * runEmbers({ ...base, victory: true }));
    expect(runEmbers({ ...base, victory: false, jar: 'embers' })).toBe(2 * runEmbers({ ...base, victory: false }));
    for (let k = 0; k < 20; k++) {
      const plain = rollDrop(new Rng(k), 'a', 10, 1, 'common', 'bulwark', 4, 'boss');
      const up = rollDrop(new Rng(k), 'a', 10, 1, 'common', 'bulwark', 4, 'boss', undefined, 1);
      expect(RARITIES.indexOf(up.rarity)).toBe(Math.min(RARITIES.length - 1, RARITIES.indexOf(plain.rarity) + 1));
    }
  });

  it("the Relic swap offers the held Relic first, and keeping it changes nothing", () => {
    const w = new World(opts(3));
    const p = w.player;
    p.relic = 'spareWick';
    const hp = p.maxHp;
    p.relicPick = true;
    p.relicSwap = true;
    const cards = w.relicCards();
    expect(cards[0].relic).toBe('spareWick');
    expect(cards.length).toBeGreaterThan(1);
    expect(new Set(cards.map((c) => c.relic)).size).toBe(cards.length);
    (w as unknown as { takePick(o: unknown): void }).takePick(cards[0]);
    expect(p.relic).toBe('spareWick');
    expect(p.maxHp).toBe(hp);
    expect(p.relicPick).toBe(false);
  });
});
