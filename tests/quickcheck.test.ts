import { describe, expect, it } from 'vitest';
import { botChoose, botInput } from '../sim/bot';
import { bountyFor } from '../sim/content/bounty';
import { OMEN_IDS } from '../sim/content/omens';
import { QUICK_UPDATE_LINE, quickNotPostedLine } from '../client/endbrief';
import { applyRun, newHero } from '../sim/hero';
import { checkQuickDelve, quickOpts, type QuickClaim } from '../sim/quickcheck';
import { quantize, RunLog } from '../sim/runlog';
import { World, type WorldOptions } from '../sim/world';

const SIM = 'test-sim';

/** Plays today's Quick Delve with a bot the way the client does (quantized inputs, logged picks) and returns the claim. */
function play(DAY: number, maxTier = 2, cls: WorldOptions['cls'] = 'emberwright', extra: Partial<WorldOptions> = {}): { claim: QuickClaim; w: World } {
  const b = bountyFor(DAY, maxTier);
  const opts: WorldOptions = {
    seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], bounty: b.day, grit: 0, halls: true,
    cls, day: DAY, stress: false, invulnerable: false, firstDelve: false, heroLevel: 1, passives: {}, gear: [], ...extra,
  };
  const sent = JSON.parse(JSON.stringify(opts)) as WorldOptions;
  const w = new World(opts);
  const log = new RunLog();
  while (w.state !== 'ended' && w.time < 800) {
    if (w.state === 'draft') {
      const c = botChoose(w);
      log.pick(c, 0);
      w.choose(c);
    } else {
      const i = quantize(botInput(w, 1));
      log.step(i);
      w.step(i);
    }
  }
  return { claim: { sim: SIM, opts: sent, ops: log.ops, seconds: w.time, name: 'Tester' }, w };
}

/**
 * The first day from 20430 whose Quick Delve the test bot wins. These tests check the replay, not balance, so a balance
 * change that costs the bot one day's run (Fusions, 11 Dec 2026: day 20430 died at 158 s) moves the test to the next day
 * instead of breaking it. Each candidate is still a real, fully replayed win.
 */
const DAY = (() => {
  // The day must also have a tier whose Quick Delve is in another place (the "another place" check below needs one).
  const far = (d: number) => [14, 10, 7, 4].some((t) => bountyFor(d, t + 1).dungeon !== bountyFor(d, 2).dungeon);
  for (let d = 20430; d < 20470; d++) if (far(d) && play(d).w.victory) return d;
  throw new Error('the test bot lost every Quick Delve from day 20430 to 20469');
})();

describe('Quick Delve server check', () => {
  const { claim, w } = play(DAY);

  it('passes a real win and reports its time', () => {
    expect(w.victory).toBe(true);
    const r = checkQuickDelve(JSON.parse(JSON.stringify(claim)), DAY, SIM);
    expect(r).toEqual({ ok: true, day: DAY, tier: claim.opts.tier, dungeon: claim.opts.dungeon, cls: 'emberwright', seconds: Math.floor(w.time) });
  });

  it('turns down a faster time than the replay', () => {
    expect(checkQuickDelve({ ...claim, seconds: claim.seconds - 5 }, DAY, SIM)).toEqual({ ok: false, reason: 'time_differs' });
  });

  it('turns down a run cut short (the replay never reaches the win)', () => {
    const ops = claim.ops.slice(0, Math.floor(claim.ops.length / 2));
    expect(checkQuickDelve({ ...claim, ops }, DAY, SIM)).toEqual({ ok: false, reason: 'did_not_win' });
  });

  it('turns down edited inputs', () => {
    const ops = claim.ops.map((o) => [...o]);
    // Stand still for the whole run: no win.
    for (const o of ops) if (o[0] > 0) { o[1] = 0; o[2] = 0; o[3] = 0; }
    expect(checkQuickDelve({ ...claim, ops }, DAY, SIM).ok).toBe(false);
  });

  it('turns down another build, another day, or a run that is not the Quick Delve', () => {
    expect(checkQuickDelve(claim, DAY, 'other-sim')).toEqual({ ok: false, reason: 'wrong_build' });
    expect(checkQuickDelve(claim, DAY + 2, SIM)).toEqual({ ok: false, reason: 'not_today' });
    // Yesterday's run still counts in the first part of the next day (the board allows 30 minutes).
    expect(quickOpts(claim.opts, DAY + 1)).not.toBeTypeOf('string');
    expect(quickOpts({ ...claim.opts, seed: claim.opts.seed + 1 }, DAY)).toBe('not_the_quick_delve');
    expect(quickOpts({ ...claim.opts, omens: [] }, DAY)).toBe('not_the_quick_delve');
    expect(quickOpts({ ...claim.opts, invulnerable: true }, DAY)).toBe('not_the_quick_delve');
    expect(quickOpts({ ...claim.opts, party: [{ cls: 'lumen' }] }, DAY)).toBe('not_the_quick_delve');
    expect(quickOpts({ ...claim.opts, bossOmen: OMEN_IDS[0] }, DAY)).toBe('not_the_quick_delve');
    // A tier whose Quick Delve is in another place than the claim's.
    const far = [14, 10, 7, 4].find((t) => bountyFor(DAY, t + 1).dungeon !== claim.opts.dungeon)!;
    expect(quickOpts({ ...claim.opts, tier: far }, DAY)).toBe('not_the_quick_delve');
  });

  it('turns down a made-up hero', () => {
    const god = { id: 'g', slot: 'weapon', rarity: 'mythic', ilvl: 30, name: 'x', stats: [{ stat: 'power', value: 9999 }] };
    expect(quickOpts({ ...claim.opts, gear: [god as never] }, DAY)).toBe('odd_hero');
    expect(quickOpts({ ...claim.opts, heroLevel: 99 }, DAY)).toBe('odd_hero');
    expect(quickOpts({ ...claim.opts, heroLevel: 3, passives: { might: 5 } as never }, DAY)).toBe('odd_hero');
    const real = { id: 'r', slot: 'weapon', rarity: 'rare', ilvl: 10, name: 'x', stats: [{ stat: 'power', value: 14.4 }] };
    expect(quickOpts({ ...claim.opts, gear: [real as never] }, DAY)).not.toBeTypeOf('string');
  });

  it('turns down broken input without throwing', () => {
    expect(checkQuickDelve({ ...claim, ops: [[1, 9, 0, 0]] }, DAY, SIM)).toEqual({ ok: false, reason: 'bad_input' });
    expect(checkQuickDelve({ ...claim, ops: 'x' as never }, DAY, SIM)).toEqual({ ok: false, reason: 'bad_input' });
    expect(checkQuickDelve(null as never, DAY, SIM)).toEqual({ ok: false, reason: 'bad_input' });
    expect(checkQuickDelve({ ...claim, opts: { ...claim.opts, foo: 1 } as never }, DAY, SIM)).toEqual({ ok: false, reason: 'not_the_quick_delve' });
  });

  it('a Quick Delve never takes the world boss Omen (same run for everyone)', () => {
    const b = bountyFor(DAY, 2);
    const omen = OMEN_IDS.find((o) => o !== b.twist)!;
    const base = { seed: b.seed, tier: b.tier, dungeon: b.dungeon, route: [...b.route], omens: [b.twist], halls: true, bossOmen: omen, runsDone: 10 };
    expect(new World({ seed: 1, tier: 3, dungeon: 'kiln', halls: true, bossOmen: omen, runsDone: 10 }).bossOmen).toBe(omen);
    expect(new World({ ...base, bounty: b.day }).bossOmen).toBeUndefined();
  });

  // Batch 9 step 4 (16 Dec 2026): a run from an app older than the server's sim is kept on the device, not lost.
  it('an old-build claim gets the update line and keeps its local best', () => {
    const h = newHero();
    const r = applyRun(h, 1, { ...w.summary(), bounty: DAY }, false);
    expect(r.bountyTime).toBe(Math.floor(w.time));
    const answer = checkQuickDelve({ ...claim, sim: 'older-sim' }, DAY, SIM);
    expect(answer).toEqual({ ok: false, reason: 'wrong_build' });
    expect(quickNotPostedLine(answer)).toBe(QUICK_UPDATE_LINE);
    expect(QUICK_UPDATE_LINE).toBe("Update the game to post today's time");
    // The refusal changes nothing on the device: today's best stays.
    expect(h.bountyBest).toEqual({ day: DAY, seconds: Math.floor(w.time) });
    // Offline, a rate limit and a post that went through add nothing; any other refusal still says it wasn't posted.
    expect(quickNotPostedLine(null)).toBe('');
    expect(quickNotPostedLine({ ok: false, reason: 'too_soon' })).toBe('');
    expect(quickNotPostedLine({ ok: true })).toBe('');
    expect(quickNotPostedLine({ ok: false, reason: 'time_differs' })).toContain('not posted');
  });
});
