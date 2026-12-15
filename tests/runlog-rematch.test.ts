import { describe, expect, it } from 'vitest';
import { botChoose, botInput, forgetPlant } from '../sim/bot';
import { checkOf, quantize, replayRun, RunLog, sameCheck, stepInputs } from '../sim/runlog';
import { FIRST_DELVE } from '../sim/content/firstdelve';
import { World, type WorldOptions } from '../sim/world';

// Batch 3 step 1 (roadmap "Ready for strangers"): the opening's rematch must resume tick for tick at any rematch.hp.
// #1188 found the rematch resume test failing at rematch.hp 1.3. The replay itself matched; what split was the test's
// own bot playing on afterwards: its plant timing (sim/bot.ts `planting`) lives outside the World, so the live World's
// bot still held a plant while the replayed World's bot started fresh. A player's thumb has no such memory, so that was
// the test, not the game. Unlike tests/runlog.test.ts this file keeps PLANT on (no plantOff), the rule players have.

function play(w: World, log: RunLog, ticks: number, rnd: () => number): void {
  for (let t = 0; t < ticks && w.state !== 'ended'; t++) {
    if (w.state === 'draft') { if (w.choices.length) { const c = botChoose(w); w.choose(c, 0); log.pick(c, 0); } continue; }
    const b = botInput(w);
    const q = quantize({ ...b, x: b.x + (rnd() - 0.5) * 0.3, y: b.y + (rnd() - 0.5) * 0.3 });
    log.step(q);
    w.step(stepInputs(w, q));
  }
}

const lcg = (seed: number) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); };

const state = (w: World) => JSON.stringify({
  tick: w.tick, time: w.time, st: w.state, p: w.player, talents: w.talents,
  foes: w.enemies.filter((e) => e.alive).map((e) => [e.kind, e.hp, e.x, e.y]), sum: w.summary(),
});

describe("the opening's rematch resumes at any rematch.hp", () => {
  for (const hp of [1.3, 1.6]) {
    it(`rematch.hp ${hp}: replay matches, and both play on the same`, () => {
      const R = FIRST_DELVE.rematch as { hp: number };
      const keep = R.hp;
      R.hp = hp;
      try {
        const opts: WorldOptions = { seed: 6, tier: 1, halls: true, dungeon: 'kiln', cls: 'emberwright', firstDelve: true, rematch: 1, runsDone: 0, unlockLevel: 1, bonusSlots: [FIRST_DELVE.upgrade.slot] };
        const live = new World(JSON.parse(JSON.stringify(opts)));
        expect(live.firstDelve && live.rematch === 1).toBe(true);
        const log = new RunLog();
        play(live, log, 1200, lcg(7));
        // A real slice of the fight: Sparks picked and her health down before the save.
        expect(log.ops.some((o) => o[0] < 0)).toBe(true);
        const boss = live.enemies[live.bossIndex];
        expect(boss.hp).toBeLessThan(boss.maxHp);
        const saved = JSON.parse(JSON.stringify({ opts, ops: log.ops, check: checkOf(live) }));
        const back = new World(saved.opts);
        let at = { op: 0, done: 0 };
        while (at.op < saved.ops.length) at = replayRun(back, saved.ops, at, 97);
        expect(sameCheck(checkOf(back), saved.check)).toBe(true);
        expect(state(back)).toBe(state(live));
        // The test's bot is the thumb here: both start with no plant held, as a player's thumb would.
        forgetPlant(live);
        forgetPlant(back);
        const log2 = new RunLog();
        log2.ops = saved.ops;
        play(live, log, 900, lcg(11));
        play(back, log2, 900, lcg(11));
        expect(state(back)).toBe(state(live));
      } finally {
        R.hp = keep;
      }
    }, 30000);
  }
});
