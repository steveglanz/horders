import { describe, expect, it } from 'vitest';
import { World, FILL_LEAD, FILL_PLAYER_JOB, TICK } from '../sim/world';
import { applySnapshot, snapshot } from '../sim/netsync';

// Batch 16 step 5zzzzq (design call): in a run with Fill bots a job you do rallies them, and they hold back while you do nothing.
const opts = (fillBots: number) => ({
  seed: 3, dungeon: 'ashvents', tier: 9, cls: 'emberwright', heroLevel: 10, unlockLevel: 10,
  party: [{ cls: 'bulwark', name: 'b1' }, { cls: 'lumen', name: 'b2' }, { cls: 'duskblade', name: 'b3' }], partySize: 4, fillBots,
} as never);
type Loose = { dmgMult: number; phase: string; rally(k: number, why: string): void; noteLead(i: unknown[]): void; togetherBurst(): void; tgPlanted: boolean; tgSpotX: number; tgSpotY: number };
const party = (fillBots: number) => { const w = new World(opts(fillBots)); const l = w as unknown as Loose; l.phase = 'fight'; return { w, l }; };
const dmg = (w: World, k: number) => { w.use(k); const d = w.dmgMult; w.use(0); return d; };
/** What bot 2 deals against the same hero in real co-op. */
const share = (w: World) => dmg(w, 2) / dmg(party(0).w, 2) / FILL_PLAYER_JOB.botDmg;
const IDLE = { x: 0, y: 0 };

describe('FILL_LEAD (step 5zzzzq)', () => {
  it('the bots hold back after `wait` s with nothing done, and fight on at the first move', () => {
    const { w, l } = party(3);
    l.noteLead([{ x: 1, y: 0 }]);
    w.time += FILL_LEAD.wait - TICK;
    l.noteLead([IDLE]);
    expect(share(w)).toBeCloseTo(1);
    w.time += 2 * TICK;
    l.noteLead([IDLE]);
    expect(w.botsWait).toBe(true);
    expect(share(w)).toBeCloseTo(FILL_LEAD.idle);
    for (const act of [{ x: 1, y: 0 }, { ...IDLE, roll: true }, { ...IDLE, hold: 1 }]) {
      w.time += FILL_LEAD.wait + 1;
      expect(w.botsWait).toBe(true);
      l.noteLead([act]);
      expect(w.botsWait).toBe(false);
    }
  });

  it('lying down is not idling', () => {
    const { w, l } = party(3);
    w.time += 20;
    w.heroData(0).player.hp = 0;
    l.noteLead([IDLE]);
    expect(w.botsWait).toBe(false);
  });

  it("a job of yours rallies the bots for a while; a bot's own job does not", () => {
    const { w, l } = party(3);
    l.rally(1, 'circle');
    expect(w.rallied).toBe(false);
    l.rally(0, 'quench');
    expect(w.events.at(-1)).toEqual({ type: 'rally', why: 'quench', hero: 0 });
    expect(share(w)).toBeCloseTo(FILL_LEAD.rally);
    w.time += FILL_LEAD.rallyS + TICK;
    l.noteLead([{ x: 1, y: 0 }]);
    expect(share(w)).toBeCloseTo(1);
  });

  it("stepping off your planted mark is a job; standing on it isn't", () => {
    for (const off of [0, 400]) {
      const { w, l } = party(3);
      const p = w.heroData(0).player;
      l.tgPlanted = true; l.tgSpotX = p.x + off; l.tgSpotY = p.y;
      l.togetherBurst();
      expect(w.rallied).toBe(off > 0);
    }
  });

  it('your own damage, real co-op and solo never change', () => {
    const { w, l } = party(3);
    const mine = dmg(w, 0);
    l.rally(0, 'quench');
    expect(dmg(w, 0)).toBeCloseTo(mine);
    const real = party(0);
    const was = dmg(real.w, 2);
    real.w.time += 60;
    real.l.rally(0, 'quench');
    expect(real.w.rallied || real.w.botsWait).toBe(false);
    expect(dmg(real.w, 2)).toBeCloseTo(was);
  });

  it('a co-op guest sees both states', () => {
    const { w, l } = party(2);
    const g = new World(opts(2));
    l.rally(0, 'guard');
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.rallied).toBe(true);
    w.time += 30;
    applySnapshot(g, JSON.parse(JSON.stringify(snapshot(w))), 1);
    expect(g.rallied).toBe(false);
    expect(g.botsWait).toBe(true);
  });
});
