import { describe, expect, it } from 'vitest';
import { World, SLAG, TOGETHER } from '../sim/world';
import { soakFor } from '../sim/bot';
import { DUNGEONS, partyBlocker, rollRoute } from '../sim/content/dungeon';
import { applySnapshot, snapshot } from '../sim/netsync';

type Inner = {
  use(i: number): void;
  spawn(kind: string, x: number, y: number): number;
  startCast(i: number, id: string, name: string, dur: number, interruptible: boolean): void;
  finishCast(i: number): void;
  damageEnemy(i: number, amount: number, canCrit: boolean): void;
  slagClock(dt: number): void;
  ladleTarget: number;
  bossIndex: number;
  raidStart: number;
  raidVentT: number;
  marksT: number;
  ladleT: number;
  addTelegraph(shape: string, x: number, y: number, r: number, angle: number, arc: number, dur: number, dmg: number, kind: string, owner: number): void;
};

/** Four Emberwrights in the Crucible with Grandmother Slag beside them and no other foes. */
function raid(): { w: World; inner: Inner; b: number } {
  const w = new World({ seed: 5, dungeon: 'crucible', omens: [], cls: 'emberwright', worldBoss: 'Grandmother Slag',
    party: [{ cls: 'emberwright' }, { cls: 'emberwright' }, { cls: 'emberwright' }] });
  const inner = w as unknown as Inner;
  for (const e of w.enemies) e.alive = false;
  const b = inner.spawn('grandmotherSlag', 0, -200);
  inner.bossIndex = b;
  inner.raidStart = w.time;
  return { w, inner, b };
}

describe('the raid: Grandmother Slag in the Crucible (C3)', () => {
  it('is a four-hero group raid: two openers and a named fight, then her', () => {
    const d = DUNGEONS.crucible;
    expect(d.style).toBe('group');
    expect(d.raid).toBe(true);
    expect(partyBlocker('crucible', 3)).not.toBe('');
    expect(partyBlocker('crucible', 4)).toBe('');
    let n = 0;
    const route = rollRoute(() => n++ % 2, 'crucible');
    expect(route).toHaveLength(4);
    expect(route[3]).toBe('grandmotherSlag');
    expect(d.named).toContain(route[2]);
  });

  it('changes phase at 66% and 33% of her health', () => {
    const { w, inner, b } = raid();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.6;
    inner.slagClock(0.01);
    expect(w.bossPhase).toBe(2);
    expect(w.events).toContainEqual({ type: 'phase', phase: 2 });
    e.hp = e.maxHp * 0.3;
    inner.slagClock(0.01);
    expect(w.bossPhase).toBe(3);
  });

  it('Ladle Pour hits its target harder for every Ladle Burn stack left on them, and adds two', () => {
    const { w, inner, b } = raid();
    const hit = (stacks: number) => {
      inner.use(1);
      // windUsed: keep the Emberwright's novice Steady Breath out of the measurement.
      Object.assign(w.player, { hp: w.player.maxHp, slag: stacks, shieldT: 0, sunderT: 0, windUsed: true });
      inner.use(0);
      inner.ladleTarget = 1;
      inner.startCast(b, 'ladlePour', 'Ladle Pour', SLAG.ladleCast, false);
      inner.finishCast(b);
      const p = w.heroData(1).player;
      return { lost: p.maxHp - p.hp, slag: p.slag };
    };
    const clean = hit(0);
    const burnt = hit(2);
    expect(clean.slag).toBe(SLAG.ladleStacks);
    expect(burnt.lost / clean.lost).toBeCloseTo(1 + 2 * SLAG.ladleStackMult, 1);
  });

  it('Ladle Pour Sears its target: a second pour inside the sear hits harder, and no heal clears it', () => {
    const { w, inner, b } = raid();
    const pour = () => {
      inner.use(1);
      Object.assign(w.player, { hp: w.player.maxHp, slag: 0, shieldT: 0 });
      inner.use(0);
      inner.ladleTarget = 1;
      inner.startCast(b, 'ladlePour', 'Ladle Pour', SLAG.ladleCast, false);
      inner.finishCast(b);
      const p = w.heroData(1).player;
      return p.maxHp - p.hp;
    };
    const fresh = pour();
    expect(w.heroData(1).player.sunderT).toBe(SLAG.searTime);
    const seared = pour();
    expect(seared / fresh).toBeCloseTo(1 + SLAG.searMult, 1);
    // The sear fades with her clock, and outlasts one gap between pours but not two.
    expect(SLAG.searTime).toBeGreaterThan(SLAG.ladleLate);
    expect(SLAG.searTime).toBeLessThan(2 * SLAG.ladleEvery);
    for (let t = 0; t < SLAG.searTime + 0.5; t += 0.5) inner.slagClock(0.5);
    expect(w.heroData(1).player.sunderT ?? 0).toBe(0);
  });

  it('cues a fresh tank to swap once the tank she is on is Seared', () => {
    const w = new World({ seed: 5, dungeon: 'crucible', omens: [], gunner: false, cls: 'bulwark', worldBoss: 'Grandmother Slag',
      party: [{ cls: 'slagbinder', stance: 'anvil' }, { cls: 'lumen' }, { cls: 'emberwright' }] });
    const inner = w as unknown as Inner & { threat: { target: string }[] };
    for (const e of w.enemies) e.alive = false;
    const b = inner.spawn('grandmotherSlag', 0, -200);
    inner.bossIndex = b;
    expect(w.isTank(0) && w.isTank(1) && !w.isTank(2)).toBe(true);
    inner.threat[b] = { amounts: {}, target: w.heroes[1].id, forced: null, forcedT: 0 } as never;
    // Boss on the fresh Anvil: the Bulwark leaves it there.
    expect(w.bossTarget).toBe(1);
    expect(w.swapCue).toBe(false);
    expect(w.tauntCue).toBe(false);
    // Ladle Pour Seared the Anvil: now the Bulwark takes it.
    inner.use(1);
    w.player.sunderT = SLAG.searTime;
    inner.use(0);
    expect(w.swapCue).toBe(true);
    expect(w.tauntCue).toBe(true);
    // A Seared Bulwark doesn't.
    w.player.sunderT = 3;
    expect(w.swapCue).toBe(false);
  });

  it("a guest tank's screen gets the swap cue too (the boss's threat rides in the snapshot)", () => {
    const o = { seed: 5, dungeon: 'crucible', omens: [], cls: 'slagbinder', stance: 'anvil', worldBoss: 'Grandmother Slag',
      party: [{ cls: 'bulwark' }, { cls: 'lumen' }, { cls: 'emberwright' }] } as const;
    const host = new World(o as never);
    const guest = new World(o as never);
    const inner = host as unknown as Inner & { threat: { target: string }[] };
    for (const e of host.enemies) e.alive = false;
    const b = inner.spawn('grandmotherSlag', 0, -200);
    inner.bossIndex = b;
    // The boss is on the host's Anvil, and Ladle Pour Seared it.
    inner.threat[b] = { amounts: {}, target: host.heroes[0].id, forced: null, forcedT: 0 } as never;
    host.player.sunderT = SLAG.searTime;
    applySnapshot(guest, JSON.parse(JSON.stringify(snapshot(host))), 1);
    expect(guest.cls).toBe('bulwark');
    expect(guest.bossTarget).toBe(0);
    expect(guest.swapCue).toBe(true);
  });

  it('phase 3 opens two soak vents; Last Ember at the hard enrage wipes the party', () => {
    const { w, inner, b } = raid();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.2;
    inner.raidVentT = 0;
    inner.slagClock(0.01);
    expect(w.telegraphs.filter((t) => t.alive && t.kind === 'soak')).toHaveLength(2);
    e.castId = '';
    e.spawnedAt = w.time - SLAG.hardEnrage;
    inner.slagClock(0.01);
    expect(e.castId).toBe('lastEmber');
    inner.finishCast(b);
    for (let k = 0; k < w.heroes.length; k++) expect(w.heroData(k).player.hp).toBeLessThanOrEqual(0);
  });

  it('every hit on her counts toward the world boss as shadow damage, with her fight as its time', () => {
    const { w, inner, b } = raid();
    inner.damageEnemy(b, 500, false);
    expect(w.summary().shadowDamage).toBeGreaterThan(0);
    for (let n = 0; n < 30; n++) w.step([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
    expect(w.summary().shadowTime).toBe(1);
  });

  it('starts no Cinder Marks and no vents while a gold circle is up (batch 17 step 3)', () => {
    const { w, inner, b } = raid();
    const e = w.enemies[b];
    e.hp = e.maxHp * 0.3;
    const gold = () => w.telegraphs.filter((t) => t.alive && t.kind === 'soak');
    inner.addTelegraph('circle', 0, 0, TOGETHER.stack.r, 0, 0, TOGETHER.stack.show, 0, 'soak', TOGETHER.ringOwner);
    inner.ladleT = 60;
    inner.marksT = 0;
    inner.raidVentT = 5;
    inner.slagClock(0.01);
    expect(e.castId).toBe('');
    inner.raidVentT = 0;
    inner.slagClock(0.01);
    expect(gold()).toHaveLength(1);
    // The ring lands: the held Marks come at once.
    for (const t of gold()) t.alive = false;
    inner.raidVentT = 5;
    inner.slagClock(0.01);
    expect(e.castId).toBe('scatter');
  });

  it('Fill bots take both vents and leave a person who tanks on her (batch 17 step 3)', () => {
    const w = new World({ seed: 5, dungeon: 'crucible', omens: [], cls: 'bulwark', party: [{ cls: 'lumen' }, { cls: 'emberwright' }, { cls: 'duskblade' }], fillBots: 3 });
    const inner = w as unknown as Inner;
    for (const e of w.enemies) e.alive = false;
    for (const x of [-220, 220]) inner.addTelegraph('circle', x, 0, SLAG.ventRadius, 0, 0, 4, 70, 'soak', -2);
    // The Bulwark stands nearest the left vent; the bots are farther off.
    [[-100, 0], [300, 200], [300, -200], [250, 0]].forEach(([x, y], k) => { w.heroData(k).player.x = x; w.heroData(k).player.y = y; });
    const taken = () => [1, 2, 3].map((k) => { inner.use(k); const t = soakFor(w)!; inner.use(0); return Math.sign(t.x); });
    expect(new Set(taken())).toEqual(new Set([-1, 1]));
    // With one bot left standing, the tank is needed again.
    w.heroData(2).player.hp = 0;
    w.heroData(3).player.hp = 0;
    inner.use(1);
    expect(soakFor(w)!.x).toBe(220);
    inner.use(0);
    expect(soakFor(w)!.x).toBe(-220);
  });
});
