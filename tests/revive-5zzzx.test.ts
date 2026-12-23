// Batch 16 step 5zzzx (5zzzt panel, casual: "Cutwick in 5 s", 12 s on the floor, and nobody came): a bot that starts a
// pick-up finishes it, and a downed player is told why nobody is coming, never what to do.
import { describe, expect, it } from 'vitest';
import { World, REVIVE_RADIUS } from '../sim/world';
import { botInput, noRescueWhy, rescuerOf } from '../sim/bot';
import { ForkWords } from '../client/forkwords';
import { heroDown, phaseTitle } from '../client/downline';

type Inner = {
  use(i: number): void;
  spawn(kind: string, x: number, y: number): number;
  addTelegraph(shape: string, x: number, y: number, r: number, a: number, arc: number, dur: number, dmg: number, kind: string, owner: number): World['telegraphs'][number];
  bossIndex: number;
  bossSpawned: boolean;
};

/** You (Bulwark, hero 0) and three Fill bots at Cousin Fork, who is far off; you lie at 0,0. */
function party(): { w: World; inner: Inner } {
  const w = new World({ seed: 5, dungeon: 'ashvents', tier: 9, omens: [], cls: 'bulwark', party: [{ cls: 'lumen', name: 'Lumen (bot)' }, { cls: 'duskblade', name: 'Cutwick (bot)' }, { cls: 'emberwright', name: 'Emberwright (bot)' }], fillBots: 3 } as never);
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  inner.bossIndex = inner.spawn('ysmeret', 0, -900);
  inner.bossSpawned = true;
  (w as { phase: string }).phase = 'fight';
  put(w, 0, 0, 0);
  put(w, 1, 300, 0);
  put(w, 2, 10, 0);
  put(w, 3, -300, 0);
  w.heroData(0).player.hp = 0;
  return { w, inner };
}
const put = (w: World, k: number, x: number, y: number) => { const p = w.heroData(k).player; p.x = x; p.y = y; };
const inputOf = (w: World, k: number) => { w.use(k); const inp = botInput(w, 1); w.use(0); return inp; };
const still = (w: World, k: number) => { const i = inputOf(w, k); return Math.hypot(i.x, i.y) < 0.01; };
/** A red circle or cone about to land. */
const mark = (inner: Inner, shape: string, x: number, y: number, r: number, a: number, arc: number) => { const t = inner.addTelegraph(shape, x, y, r, a, arc, 1, 10, 'hit', 0); t.t = 0.5; return t; };

describe('a started pick-up is finished', () => {
  it('a hurt rescuer stays on the body, though a light mote lies close by', () => {
    const { w } = party();
    w.heroData(2).player.hp = w.heroData(2).player.maxHp * 0.3;
    (w.lightMotes as { x: number; y: number }[]).push({ x: 80, y: 0 });
    expect(rescuerOf(w, 0)!.by).toBe(2);
    expect(still(w, 2)).toBe(true);
    // Nobody down: the mote is worth the walk (so the line above tests something).
    w.heroData(0).player.hp = w.heroData(0).player.maxHp;
    expect(inputOf(w, 2).x).toBeGreaterThan(0.5);
  });

  it('the rescuer keeps to a half-done pick-up when you fall too, and another bot comes for you', () => {
    const { w } = party();
    w.heroData(3).player.hp = 0;
    w.heroData(3).player.reviveT = 2;
    put(w, 2, -290, 0);
    expect(rescuerOf(w, 3)!.by).toBe(2);
    expect(rescuerOf(w, 0)!.by).toBe(1);
  });

  it('with one free bot left, you are told you are next', () => {
    const { w } = party();
    w.heroData(3).player.hp = 0;
    w.heroData(3).player.reviveT = 2;
    w.heroData(1).player.hp = 0;
    put(w, 2, -290, 0);
    expect(rescuerOf(w, 3)!.by).toBe(2);
    expect(rescuerOf(w, 0)).toBeNull();
    expect(noRescueWhy(w, 0)).toBe('busy');
  });

  it('a cone that points away from the body does not send the rescuer off', () => {
    const { w, inner } = party();
    mark(inner, 'cone', 60, 0, 300, 0, 1);
    expect(rescuerOf(w, 0)!.by).toBe(2);
    expect(still(w, 2)).toBe(true);
  });

  it('a mark over part of the circle: the rescuer holds the pick-up from the clear edge', () => {
    const { w, inner } = party();
    mark(inner, 'circle', 40, 0, 45, 0, 0);
    expect(rescuerOf(w, 0)!.by).toBe(2);
    const p = w.heroData(2).player;
    for (let t = 0; t < 12; t++) { const i = inputOf(w, 2); p.x += i.x * 6; p.y += i.y * 6; }
    expect(w.landingAt(p.x, p.y, 0.8)).toBe(false);
    expect(Math.hypot(p.x, p.y)).toBeLessThan(REVIVE_RADIUS);
  });

  it('a mark over all of it: nobody comes until it lands, and the screen can say so', () => {
    const { w, inner } = party();
    const t = mark(inner, 'circle', 0, 0, 200, 0, 0);
    expect(rescuerOf(w, 0)).toBeNull();
    expect(noRescueWhy(w, 0)).toBe('mark');
    t.alive = false;
    expect(rescuerOf(w, 0)!.by).toBe(2);
  });
});

describe('no orders to a downed hero', () => {
  it("Cousin Fork's answers wait until you are up, and are not used up while you lie there", () => {
    const { w } = party();
    const words = new ForkWords();
    expect(heroDown(w)).toBe(true);
    expect(words.line(w, 'Split Flame', 'Step off your red mark')).toBe('');
    w.heroData(0).player.hp = 50;
    expect(heroDown(w)).toBe(false);
    expect(words.line(w, 'Split Flame', 'Step off your red mark')).toBe('Step off your red mark');
  });

  it('a phase banner keeps its title and is known by it', () => {
    expect(phaseTitle('Stage 2: Twofold')).toBe(true);
    expect(phaseTitle('Felled by Bellow Slam')).toBe(false);
  });
});
