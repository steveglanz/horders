// Batch 6 step 5: being down in a group fight is short, and a missed Downstroke turn costs the party.
import { describe, expect, it } from 'vitest';
import { World, OSKEL, DOWN_TURNS, REVIVE_RULES, REVIVE_RADIUS } from '../sim/world';
import { downstrokeTaker, rescuerOf } from '../sim/bot';
import { downstrokeLine } from '../client/downline';

type Inner = {
  use(i: number): void;
  spawn(kind: string, x: number, y: number): number;
  addTelegraph(shape: string, x: number, y: number, r: number, a: number, arc: number, dur: number, dmg: number, kind: string, owner: number): World['telegraphs'][number];
  updatePartyTelegraphs(dt: number): void;
  oskelClock(dt: number): void;
  bossIndex: number;
  bossSpawned: boolean;
  downT: number;
  rivetT: number;
  stampT: number;
};

/** A Bulwark tank and three others (the last three fill bots) in the Pressworks, Oskel at the middle. */
function party(): { w: World; inner: Inner } {
  const w = new World({ seed: 5, dungeon: 'pressworks', omens: [], cls: 'lumen', party: [{ cls: 'bulwark', name: 'Bulwark (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }], fillBots: 3 } as never);
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  inner.bossIndex = inner.spawn('oskel', 0, 0);
  inner.bossSpawned = true;
  inner.rivetT = 99;
  inner.stampT = 99;
  return { w, inner };
}

const put = (w: World, inner: Inner, k: number, x: number, y: number) => {
  inner.use(k);
  w.player.x = x;
  w.player.y = y;
  inner.use(0);
};

/** Oskel casts his next Downstroke now; returns the plate. */
function cast(w: World, inner: Inner): World['telegraphs'][number] {
  inner.downT = 0;
  inner.oskelClock(0.01);
  return w.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3)!;
}

/** Lets the open plate land, with `taker` (or nobody) standing under it. */
function land(w: World, inner: Inner, plate: World['telegraphs'][number], taker: number): boolean {
  if (taker >= 0) put(w, inner, taker, plate.x, plate.y);
  plate.t = plate.dur;
  inner.updatePartyTelegraphs(0.01);
  const ev = w.events.filter((e) => e.type === 'soak').pop() as { ok: boolean } | undefined;
  w.events.length = 0;
  return !!ev?.ok;
}

describe('batch 6 step 5: Downstroke turns', () => {
  it('goes round the non-tank heroes, nearest first, never the tank while anyone else can go', () => {
    const { w, inner } = party();
    put(w, inner, 0, 400, 0);
    put(w, inner, 1, 10, 0); // the tank, on Oskel
    put(w, inner, 2, -300, 0);
    put(w, inner, 3, 0, 380);
    const seen: number[] = [];
    for (let n = 0; n < 3; n++) {
      const plate = cast(w, inner);
      expect(plate.turn).toBeGreaterThanOrEqual(0);
      expect(downstrokeTaker(w, plate)).toBe(plate.turn);
      seen.push(plate.turn!);
      expect(land(w, inner, plate, plate.turn!)).toBe(true);
      // Clear the Pressed state, so only the turn order decides.
      for (let k = 0; k < 4; k++) w.hero(k).player.pressedT = 0;
      w.time += OSKEL.downEvery;
    }
    expect(seen.includes(1)).toBe(false);
    expect([...seen].sort()).toEqual([0, 2, 3]);
  });

  it('a missed turn stays that hero\'s, and the next miss lands twice as hard', () => {
    const { w, inner } = party();
    put(w, inner, 0, 150, 0);
    put(w, inner, 1, 10, 0);
    put(w, inner, 2, -300, 0);
    put(w, inner, 3, 0, 380);
    const first = cast(w, inner);
    const owner = first.turn!;
    expect(first.dmg).toBe(OSKEL.downMiss);
    expect(land(w, inner, first, -1)).toBe(false);
    expect(w.hero(owner).player.turnOwed).toBe(true);
    w.time += OSKEL.downEvery;
    const second = cast(w, inner);
    expect(second.turn).toBe(owner);
    expect(second.dmg).toBe(OSKEL.downMiss * DOWN_TURNS.owedMult);
    // Taking it clears the debt; the next plate goes to someone else at the normal miss.
    expect(land(w, inner, second, owner)).toBe(true);
    expect(w.hero(owner).player.turnOwed).toBe(false);
    w.hero(owner).player.pressedT = 0;
    w.time += OSKEL.downEvery;
    const third = cast(w, inner);
    expect(third.turn).not.toBe(owner);
    expect(third.dmg).toBe(OSKEL.downMiss);
  });

  it('a downed hero keeps their turn while the party has pick-ups', () => {
    const { w, inner } = party();
    put(w, inner, 0, 150, 0);
    put(w, inner, 1, 10, 0);
    put(w, inner, 2, -300, 0);
    put(w, inner, 3, 0, 380);
    // The other two have had a turn already, so it is the downed hero's.
    w.hero(2).player.downTookAt = w.time;
    w.hero(3).player.downTookAt = w.time;
    w.hero(0).player.hp = 0;
    expect(cast(w, inner).turn).toBe(0);
  });

  it('the HUD says whose turn it is', () => {
    const { w } = party();
    expect(downstrokeLine(w, 0)).toMatch(/your turn/);
    expect(downstrokeLine(w, 2)).toBe("Downstroke: Cutwick's turn, stay out");
    w.player.pressedT = 3;
    expect(downstrokeLine(w, 0)).toMatch(/Pressed/);
  });
});

describe('batch 6 step 5: short downs', () => {
  it('a boss-fight pick-up takes at most 5 s, a few times a fight', () => {
    expect(REVIVE_RULES.bossSeconds).toBeLessThanOrEqual(5);
    expect(REVIVE_RULES.bossCap).toBeGreaterThanOrEqual(2);
  });

  it('a fill bot (not the tank on the boss) is on its way, with a time', () => {
    const { w, inner } = party();
    put(w, inner, 0, 200, 0);
    put(w, inner, 1, 10, 0);
    put(w, inner, 2, 200 + 100, 0);
    put(w, inner, 3, -300, 0);
    w.hero(0).player.hp = 0;
    const c = rescuerOf(w, 0)!;
    expect(c.by).toBe(2);
    // 100 px walk less half the pick-up circle, then the whole pick-up.
    expect(c.secs).toBeGreaterThan(REVIVE_RULES.bossSeconds);
    expect(c.secs).toBeLessThan(REVIVE_RULES.bossSeconds + (100 - REVIVE_RADIUS * 0.5) / 20);
    expect(w.acting).toBe(0);
  });
});
