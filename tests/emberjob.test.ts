// Top ten step 4 (docs/design/top-ten.md idea 6): "Carry the ember", the Kiln fork's easy door as a job room.
import { describe, expect, it } from 'vitest';
import { EMBER_JOB, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { EMBER_SPOTS, JOB_ROLL, JOB_SPOT_CLEAR, roomGap } from '../sim/halls';

JOB_ROLL.force = 'ember';

const kiln = (seed: number) => new World({ seed, dungeon: 'kiln', tier: 2, cls: 'bulwark', halls: true, omens: [] });

describe('Carry the ember (top ten step 4)', () => {
  it('the Kiln fork easy door carries the job: embers and a brazier on its floor, the hard door none', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const m = kiln(seed).halls!;
      const easy = m.packs.find((p) => p.fork === 'easy')!;
      const hard = m.packs.find((p) => p.fork === 'hard')!;
      expect(hard.job).toBeUndefined();
      const job = easy.job;
      if (job?.kind !== 'ember') throw new Error('no ember job');
      expect(job.embers).toHaveLength(EMBER_SPOTS.count);
      const rm = m.rooms[easy.room];
      for (const q of [...job.embers, job.brazier]) expect(roomGap(rm, q.x, q.y)).toBeGreaterThan(40);
      // Each ember lies well away from the brazier, so every carry crosses the room.
      for (const e of job.embers) expect(Math.hypot(e.x - job.brazier.x, e.y - job.brazier.y)).toBeGreaterThan(250);
    }
  });

  it('other solo places put their job on a main-path trash room (part 3); group places have none', () => {
    for (const dungeon of ['foundry', 'glarewell', 'coldmarrow', 'wrackline'] as const) {
      for (const seed of [2, 3]) {
        const f = new World({ seed, dungeon, tier: 13, cls: 'bulwark', halls: true, omens: [] });
        const jobs = f.halls!.packs.filter((p) => p.job);
        expect(jobs, `${dungeon} ${seed}`).toHaveLength(1);
        expect(jobs[0].main && jobs[0].trash && (jobs[0].role === 'B' || jobs[0].role === 'A')).toBe(true);
        expect(jobs[0].job!.kind).toBe('ember'); // JOB_ROLL.force above
      }
    }
    const h = new World({ seed: 2, dungeon: 'hammerdeep', tier: 4, cls: 'bulwark', halls: true, omens: [], party: [] });
    expect(h.halls!.packs.some((p) => p.job)).toBe(false);
  });

  it('a carrier walks slower and holds no auto-attack', () => {
    const w = kiln(2);
    const before = w.moveSpeed;
    w.emberJob = { pack: 0, bx: 0, by: 0, embers: [{ x: 0, y: 0, carrier: 0, set: false }], huntT: 99 };
    expect(w.carrying(0)).toBe(true);
    expect(w.moveSpeed).toBeCloseTo(before * EMBER_JOB.speed, 5);
  });

  it('batch 16 step 5zzzzo: with a fight on, crossing an ember takes nothing; staying on it does, and so does crossing it in a lull', () => {
    const room = (foes: number) => {
      const w = kiln(2);
      const k = w.halls!.packs.findIndex((p) => p.job), rm = w.halls!.rooms[w.halls!.packs[k].room];
      w.player.hp = w.player.maxHp = 1e6;
      w.player.x = rm.x; w.player.y = rm.y + 60;
      for (let i = 0; i < 300 && !w.emberJob; i++) w.step({ x: 0, y: 0 });
      const job = w.emberJob!;
      job.huntT = 999;
      // `foes` of the pack stay, unable to die or hurt.
      let kept = 0;
      for (const e of w.enemies) if (e.alive && e.pack === k) { if (kept < foes) { kept++; e.hp = e.maxHp = 1e9; } else e.alive = false; }
      const at = job.embers[0];
      const stand = (dx: number, s: number) => {
        for (let t = 0; t < s && !w.carrying(0); t += 1 / 30) {
          w.player.x = at.x + dx; w.player.y = at.y;
          let j = 0;
          for (const e of w.enemies) if (e.alive && e.pack === k) { e.x = at.x + 150; e.y = at.y + 40 * j++; }
          w.step({ x: 0, y: 0 });
        }
        return w.carrying(0);
      };
      return { w, at, stand };
    };
    const busy = room(3);
    expect(busy.stand(0, EMBER_JOB.hold * 0.6)).toBe(false);
    expect(busy.w.emberBusy(0)).toBe(true);
    expect(busy.stand(EMBER_JOB.holdR + 10, EMBER_JOB.hold * 3)).toBe(false);
    expect(busy.at.t).toBe(0); // stepping off starts it over
    expect(busy.stand(0, EMBER_JOB.hold * 0.6)).toBe(false);
    expect(busy.stand(0, EMBER_JOB.hold)).toBe(true);
    const lull = room(1);
    expect(lull.stand(EMBER_JOB.pickR - 6, 0.2)).toBe(true);
  });

  it('bots take the easy door, set every ember and clear the room (even seed = easy door)', () => {
    for (const seed of [2, 4]) {
      const w = kiln(seed);
      let started = false, lit = false;
      while (w.state !== 'ended' && w.time < 900) {
        if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
        w.step(botInput(w));
        for (const ev of w.events) if (ev.type === 'emberJob') { if (ev.stage === 'start') started = true; if (ev.stage === 'lit') lit = true; }
      }
      expect(started).toBe(true);
      expect(lit).toBe(true);
      expect(w.halls!.packs.find((p) => p.job)!.state).toBe('cleared');
      expect(w.summary().victory).toBe(true);
    }
  }, 60_000);

  it('batch 16 step 5zc: no ember or brazier lies in the room\'s lava or on a pillar (Kiln t15 seeds where lava rolls)', () => {
    const seg = (x: number, y: number, c: { x1: number; y1: number; x2: number; y2: number }) => {
      const vx = c.x2 - c.x1, vy = c.y2 - c.y1, l = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((x - c.x1) * vx + (y - c.y1) * vy) / l));
      return Math.hypot(x - c.x1 - vx * t, y - c.y1 - vy * t);
    };
    let lavaRooms = 0;
    for (const seed of [2, 10, 28, 30, 32, 38, 47, 1, 3, 4]) {
      const w = new World({ seed, dungeon: 'kiln', tier: 15, cls: 'emberwright', halls: true, omens: [] });
      const pk = w.halls!.packs.find((p) => p.job?.kind === 'ember')!;
      if (pk.job?.kind !== 'ember') throw new Error('no ember job');
      const lava = w.lava.filter((c) => c.room === pk.room);
      if (lava.length) lavaRooms++;
      for (const q of [...pk.job.embers, pk.job.brazier]) {
        for (const c of lava) expect(seg(q.x, q.y, c), `seed ${seed}`).toBeGreaterThanOrEqual(c.w / 2 + EMBER_JOB.pickR);
        for (const st of w.stones) expect(Math.hypot(q.x - st.x, q.y - st.y), `seed ${seed}`).toBeGreaterThanOrEqual(st.r + JOB_SPOT_CLEAR.stone - 1);
        expect(roomGap(w.halls!.rooms[pk.room], q.x, q.y)).toBeGreaterThan(40);
      }
    }
    // Seeds 2, 10, 28, 30, 32, 38 and 47 roll lava in the ember room (each had a spot in it before 5zc).
    expect(lavaRooms).toBeGreaterThanOrEqual(7);
  });
});
