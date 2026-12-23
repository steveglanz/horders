import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { TALENTS } from '../sim/content/emberwright';
import { TWO_FIGHT_TUNE } from '../sim/halls';

/** Batch 16 step 5zzzk: two Sparks waiting come from one deal, and a fight's second chest raises a held Spark with no card. */
type Inner = { spawn(kind: string, x: number, y: number): number; openDraft(): void; killEnemy(i: number): void; use(i: number): void };
const mk = (over: object = {}) => {
  const w = new World({ seed: 5, dungeon: 'glarewell', tier: 7, halls: true, runsDone: 5, ...over });
  w.step({ x: 0, y: 0 });
  return w;
};

describe('two Sparks from one deal', () => {
  it('the entrance: one deal of three, take two, and the second comes from the cards left', () => {
    const w = mk();
    expect(TWO_FIGHT_TUNE.glarewell!.sparks).toBe(2);
    expect(w.state).toBe('draft');
    const deal = w.choices.map((c) => c.id);
    expect(deal).toHaveLength(3);
    w.choose(1);
    expect(w.state).toBe('draft');
    // The one taken stays up, now offering its next rank.
    expect(w.choices.map((c) => [c.id, c.nextRank])).toEqual([[deal[0], 1], [deal[1], 2], [deal[2], 1]]);
    expect(w.player.dealTook).toBe(deal[1]);
    w.choose(2);
    expect(w.state).toBe('running');
    expect(w.talents[deal[1]]).toBe(1);
    expect(w.talents[deal[2]]).toBe(1);
    expect(w.talents[deal[0]]).toBeUndefined();
    expect(w.player.pendingLevels).toBe(0);
  });

  it('the same Spark twice is rank 2, and a play-changer (one rank) leaves the deal once taken', () => {
    const a = mk();
    const id = a.choices[1].id;
    a.choose(1); a.choose(1);
    expect(a.state).toBe('running');
    expect(a.talents[id]).toBe(2);
    const b = mk();
    const at = b.choices.findIndex((c) => TALENTS[c.id].maxRank === 1);
    const change = b.choices[at].id;
    b.choose(at);
    expect(b.choices).toHaveLength(2);
    expect(b.choices.some((c) => c.id === change)).toBe(false);
  });

  it('one Spark waiting is one card, and a fourth comes from a new deal', () => {
    const w = mk();
    w.choose(0); w.choose(0);
    w.player.pendingLevels = 1;
    (w as unknown as Inner).openDraft();
    w.choose(0);
    expect(w.state).toBe('running');
    w.player.pendingLevels = 4;
    (w as unknown as Inner).openDraft();
    w.choose(0);
    w.choose(0);
    expect(w.player.dealTook).toBeDefined();
    w.choose(0);
    expect(w.player.dealTook).toBeUndefined();
    expect(w.choices).toHaveLength(3);
    w.choose(0);
    expect(w.state).toBe('running');
  });

  it("the opening's rematch keeps its two and one (its fight is tuned on them)", () => {
    const w = new World({ seed: 7, tier: 1, halls: true, firstDelve: true, rematch: 1 });
    for (let i = 0; i < 200 && w.state !== 'draft'; i++) w.step({ x: 0, y: 0 });
    expect(w.player.pendingLevels).toBe(3);
    expect(w.player.dealTakes).toBe(2);
  });

  it('the Relic after two Sparks is its own pick', () => {
    const w = mk();
    w.player.relicPick = true;
    w.choose(0); w.choose(0);
    expect(w.state).toBe('draft');
    expect(w.choices.every((c) => c.relic)).toBe(true);
    w.choose(0);
    expect(w.state).toBe('running');
  });

  it("a fight's first chest waits for the cards, its second raises a held plain Spark for every hero, and the hero acting stays", () => {
    const w = mk({ dungeon: 'hammerdeep', tier: 4, cls: 'bulwark', party: [{ cls: 'lumen', name: 'l' }] });
    while (w.state === 'draft') { const h = w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0); w.choose(0, h); }
    const inner = w as unknown as Inner;
    const ranks = () => w.heroes.map((_, h) => Object.values(w.hero(h).talents).reduce((a, r) => a + (r ?? 0), 0));
    const before = ranks();
    inner.killEnemy(inner.spawn('cinderBrute', 0, 0));
    expect(w.heroes.map((_, h) => w.hero(h).player.pendingLevels)).toEqual([1, 1]);
    expect(ranks()).toEqual(before);
    inner.use(1);
    inner.killEnemy(inner.spawn('cinderBrute', 0, 0));
    expect(w.acting).toBe(1);
    inner.use(0);
    expect(w.heroes.map((_, h) => w.hero(h).player.pendingLevels)).toEqual([1, 1]);
    expect(ranks()).toEqual(before.map((n) => n + 1));
    const up = w.events.filter((e) => e.type === 'sparkUp');
    expect(up.map((e) => e.hero)).toEqual([0, 1]);
    for (const e of up) expect(TALENTS[e.id].capstone).toBeFalsy();
  });

  it('a run never shows two card screens in a row (step 5zzzr), and one before the first fight', () => {
    for (const [dungeon, tier] of [['kiln', 2], ['glarewell', 7], ['hammerdeep', 4]] as const) {
      const w = new World({ seed: 3, dungeon, tier, halls: true, runsDone: 5, invulnerable: true });
      let row = 0, last = -9, longest = 0, early = 0;
      while (w.state !== 'ended' && w.time < 400 && w.bossIndex < 0) {
        if (w.state !== 'draft') { w.step(botInput(w)); continue; }
        if (!w.player.dealTook) {
          row = w.time - last > 0.5 ? 1 : row + 1;
          last = w.time;
          longest = Math.max(longest, row);
          if (w.halls!.packs.every((p) => p.state === 'asleep')) early++;
        }
        w.choose(botChoose(w));
      }
      expect(early, dungeon).toBe(1);
      expect(longest, dungeon).toBe(1);
    }
  });
});
