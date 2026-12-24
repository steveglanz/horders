import { describe, expect, it } from 'vitest';
import { countTurns, noTurns, takesTurns } from '../tools/ownturn';
import type { World } from '../sim/world';

/** Just the fields the model reads: one plate, 100 to the right of hero 0, whose turn it is. */
function world(turn: number, age = 2) {
  const plate = { alive: true, kind: 'soak', owner: -3, turn, t: age, x: 100, y: 0, r: 60 };
  const player = { x: 0, y: 0, hp: 100, pressedT: 0 }, friend = { x: 0, y: 0, hp: 100, pressedT: 0 };
  const w = { telegraphs: [plate], acting: 0, time: 10, state: 'running', player, heroes: [player, friend], heroData: (i: number) => ({ player: [player, friend][i] }) };
  return { plate, player, friend, w: w as unknown as World };
}
const still = () => ({ x: 0, y: 0 });

describe('the casual model and its own Downstroke turns', () => {
  it('walks to a plate it notices, and stands once under it', () => {
    const { w, player } = world(0);
    expect(takesTurns(still, 1, 0)(w).x).toBeGreaterThan(0.8);
    player.x = 90;
    expect(takesTurns(still, 1, 0)(w)).toMatchObject({ x: 0, y: 0 });
  });
  it('leaves the plate alone when missed, not yet noticed, Pressed, down or a friend\'s', () => {
    expect(takesTurns(still, 1, 1)(world(0).w)).toEqual({ x: 0, y: 0 });
    expect(takesTurns(still, 1, 0)(world(0, 0.5).w)).toEqual({ x: 0, y: 0 });
    expect(takesTurns(still, 1, 0)(world(1).w)).toEqual({ x: 0, y: 0 });
    const a = world(0); a.player.pressedT = 5;
    expect(takesTurns(still, 1, 0)(a.w)).toEqual({ x: 0, y: 0 });
    const b = world(0); b.player.hp = 0;
    expect(takesTurns(still, 1, 0)(b.w)).toEqual({ x: 0, y: 0 });
  });
  it('misses about the share it is told to', () => {
    let n = 0;
    for (let seed = 0; seed < 400; seed++) if (takesTurns(still, seed, 0.5)(world(0).w).x === 0) n++;
    expect(n / 400).toBeGreaterThan(0.42);
    expect(n / 400).toBeLessThan(0.58);
  });
  it('hides the plate from the model only while it decides', () => {
    const { w, plate } = world(0);
    let seen = true;
    takesTurns(() => { seen = plate.alive; return { x: 0, y: 0 }; }, 1, 1)(w);
    expect(seen).toBe(false);
    expect(plate.alive).toBe(true);
  });
  it('counts taken, missed and missed while down', () => {
    const n = noTurns();
    const land = (over: (q: ReturnType<typeof world>) => void, before?: (q: ReturnType<typeof world>) => void) => {
      const q = world(0); before?.(q);
      const done = countTurns(q.w, n); q.plate.alive = false; over(q); done();
    };
    land((q) => { q.player.pressedT = 20; });
    land((q) => { q.friend.pressedT = 20; });
    land(() => {});
    land(() => {}, (q) => { q.player.hp = 0; });
    expect(n).toEqual({ called: 4, took: 1, other: 1, missed: 2, down: 1 });
  });
});
