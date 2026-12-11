// Top ten step 11 part 2 (docs/design/top-ten.md idea 6): "Break the seals", a Kiln easy-door job room.
import { afterAll, describe, expect, it } from 'vitest';
import { SEAL_JOB, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { JOB_ROLL, roomGap } from '../sim/halls';

const kiln = (seed: number) => new World({ seed, dungeon: 'kiln', tier: 2, cls: 'bulwark', halls: true, omens: [] });
/** Plays by bot until the seal room wakes. */
function toSeals(w: World): void {
  while (!w.sealJob && w.time < 400) { if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; } w.step(botInput(w)); }
}

describe('Break the seals (top ten step 11, part 2)', () => {
  afterAll(() => { JOB_ROLL.force = ''; });

  it('three seals stand inside the easy door room, apart from each other', () => {
    JOB_ROLL.force = 'seals';
    for (let seed = 1; seed <= 12; seed++) {
      const m = kiln(seed).halls!;
      const easy = m.packs.find((p) => p.fork === 'easy')!;
      if (easy.job?.kind !== 'seals') throw new Error('no seals job');
      expect(easy.job.seals.length).toBe(3);
      for (const s of easy.job.seals) expect(roomGap(m.rooms[easy.room], s.x, s.y)).toBeGreaterThan(60);
      const [a, b, c] = easy.job.seals;
      for (const [p, q] of [[a, b], [b, c], [a, c]]) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(150);
    }
    JOB_ROLL.force = '';
  });

  it('the seals wake with the room, each casting a Court Ward nobody can stop', () => {
    JOB_ROLL.force = 'seals';
    const w = kiln(2);
    JOB_ROLL.force = '';
    toSeals(w);
    const job = w.sealJob!;
    expect(job.left).toBe(3);
    for (const i of job.seals) {
      const e = w.enemies[i];
      expect(e.kind).toBe('courtSeal');
      expect(e.castId).toBe('courtWard');
      expect(w.canStop(e)).toBe(false);
    }
  });

  it('a finished Ward wards every foe in the room and starts again; the last seal down strips the wards', () => {
    JOB_ROLL.force = 'seals';
    const w = kiln(2);
    JOB_ROLL.force = '';
    toSeals(w);
    const job = w.sealJob!;
    // Seals that can't break (and a hero who can't fall; out of the room the seals would hold their casts): run past one cast.
    for (const i of job.seals) w.enemies[i].hp = w.enemies[i].maxHp = 1e9;
    w.player.hp = w.player.maxHp = 1e9;
    let warded = 0;
    for (let n = 0; n < (SEAL_JOB.cast + 1) * 60 && !warded; n++) { w.step({ x: 0, y: 0 }); for (const ev of w.events) if (ev.type === 'sealJob' && ev.stage === 'ward') warded++; }
    expect(warded).toBeGreaterThan(0);
    for (const i of job.seals) expect(w.enemies[i].ward).toBeGreaterThan(0);
    expect(w.enemies[job.seals[0]].castId).toBe('courtWard');
    expect(w.enemies[job.seals[0]].castT).toBeLessThan(1);
    // Break all three: the wards go.
    let free = false;
    for (const i of [...job.seals]) { w.enemies[i].ward = 0; w.enemies[i].hp = w.enemies[i].maxHp = 1; }
    for (let n = 0; n < 3 && !free; n++) {
      // Damage through the sim so the kill path runs.
      for (const i of job.seals) if (w.enemies[i].alive) (w as unknown as { damageEnemy(i: number, d: number, c: boolean, s: boolean): void }).damageEnemy(i, 1e6, false, true);
      w.step({ x: 0, y: 0 });
      for (const ev of w.events) if (ev.type === 'sealJob' && ev.stage === 'free') free = true;
    }
    expect(free).toBe(true);
    for (const e of w.enemies) if (e.alive && e.pack === job.pack) expect(e.ward).toBe(0);
  });

  it('bots take the easy door, break the seals and clear the room (even seed = easy door)', () => {
    JOB_ROLL.force = 'seals';
    for (const seed of [2, 4]) {
      const w = kiln(seed);
      let started = -1, free = -1;
      while (w.state !== 'ended' && w.time < 900) {
        if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
        w.step(botInput(w));
        for (const ev of w.events) if (ev.type === 'sealJob') { if (ev.stage === 'start') started = w.time; if (ev.stage === 'free') free = w.time; }
      }
      expect(started).toBeGreaterThan(0);
      expect(free).toBeGreaterThan(started);
      expect(w.halls!.packs.find((p) => p.job)!.state).toBe('cleared');
      expect(w.summary().victory).toBe(true);
    }
    JOB_ROLL.force = '';
  }, 60_000);
});
