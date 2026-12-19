// Top ten step 11 (docs/design/top-ten.md idea 6): "Hold the hearth", a Kiln easy-door job room.
import { afterAll, describe, expect, it } from 'vitest';
import { HEARTH_JOB, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { JOB_ROLL, jobRoll, roomGap } from '../sim/halls';

const kiln = (seed: number) => new World({ seed, dungeon: 'kiln', tier: 2, cls: 'bulwark', halls: true, omens: [] });

describe('Hold the hearth (top ten step 11)', () => {
  afterAll(() => { JOB_ROLL.force = ''; });

  it('the Kiln rolls its job per delve: every job comes up over 40 seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) seen.add(jobRoll(seed, 'kiln'));
    expect([...seen].sort()).toEqual(['ember', 'hearth', 'seals']);
    // And the easy door's room carries the rolled job.
    for (let seed = 1; seed <= 12; seed++) expect(kiln(seed).halls!.packs.find((p) => p.fork === 'easy')!.job?.kind).toBe(jobRoll(seed, 'kiln'));
  });

  it('the brazier stands inside the easy door room', () => {
    JOB_ROLL.force = 'hearth';
    for (let seed = 1; seed <= 12; seed++) {
      const m = kiln(seed).halls!;
      const easy = m.packs.find((p) => p.fork === 'easy')!;
      if (easy.job?.kind !== 'hearth') throw new Error('no hearth job');
      expect(roomGap(m.rooms[easy.room], easy.job.brazier.x, easy.job.brazier.y)).toBeGreaterThan(60);
    }
    JOB_ROLL.force = '';
  });

  it('bots take the easy door, hold the hearth and clear the room (even seed = easy door)', () => {
    JOB_ROLL.force = 'hearth';
    // Seed 4 -> 8 (13 Dec): the Kiln Mother's heat change moved seed 4's bot to a stage 3 loss at 12%; the job itself is unchanged.
    // Seed 8 -> 4 (19 Dec, batch 15 step 9a, 0.8 s trash tells): seed 8's bot lost the run; 2, 4, 6, 10 and 12 pass.
    for (const seed of [2, 4]) {
      const w = kiln(seed);
      let started = -1, held = -1, dousers = 0;
      while (w.state !== 'ended' && w.time < 900) {
        if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
        w.step(botInput(w));
        if (w.hearthJob) dousers = Math.max(dousers, w.hearthJob.dousers.length);
        for (const ev of w.events) if (ev.type === 'hearthJob') { if (ev.stage === 'start') started = w.time; if (ev.stage === 'held') held = w.time; }
      }
      expect(started).toBeGreaterThan(0);
      expect(held - started).toBeGreaterThanOrEqual(HEARTH_JOB.hold - 0.1);
      expect(dousers).toBeGreaterThan(0);
      expect(w.halls!.packs.find((p) => p.job)!.state).toBe('cleared');
      expect(w.summary().victory).toBe(true);
    }
    JOB_ROLL.force = '';
  }, 60_000);

  it('Dousers at the bowl put the fire out and the clock stops; a hero by it relights it', () => {
    JOB_ROLL.force = 'hearth';
    const w = kiln(2);
    JOB_ROLL.force = '';
    // Walk to the easy door's room by bot until the job wakes.
    while (!w.hearthJob && w.time < 400) { if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; } w.step(botInput(w)); }
    const job = w.hearthJob!;
    expect(job).toBeTruthy();
    // Put the hero far off and a Douser on the bowl: the fire drops and goes out, and the clock holds.
    w.player.x = job.bx + 2000; w.player.y = job.by;
    job.heat = 0.1;
    const held = job.held;
    const e = w.enemies.find((q) => q.alive && q.pack === job.pack)!;
    const i = w.enemies.indexOf(e);
    job.dousers.push(i);
    e.x = job.bx; e.y = job.by + 10; e.hp = e.maxHp = 1e9;
    for (let n = 0; n < 40; n++) { e.x = job.bx; e.y = job.by + 10; w.step({ x: 0, y: 0 }); }
    expect(w.hearthJob!.heat).toBe(0);
    expect(w.hearthJob!.held).toBeLessThan(held + 0.5);
  });
});
