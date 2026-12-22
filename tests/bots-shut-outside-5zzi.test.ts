import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { botChoose } from '../sim/bot';
import { HALLS, roomGap } from '../sim/halls';
import { DUNGEONS, ENCOUNTERS } from '../sim/content/dungeon';

// Batch 16 step 5zzi: a Fill bot in the corridor when a room's grates drop comes in with them; a person never is moved.
const idle = { x: 0, y: 0 };
const bots = ['lumen', 'duskblade', 'emberwright'] as const;
const party = (seed: number, fillBots: number) =>
  new World({ seed, dungeon: 'ashvents', tier: 9, halls: true, omens: [], cls: 'bulwark', invulnerable: true, party: bots.map((cls) => ({ cls })), partySize: 4, fillBots } as never);

/** One step with everybody standing still (picking any draft on the way). */
function step(w: World): void {
  while (w.state === 'draft') {
    const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
    w.use(h);
    const pick = botChoose(w);
    w.use(0);
    w.choose(pick, h);
  }
  w.step(w.heroes.map(() => idle));
}
const put = (w: World, i: number, x: number, y: number) => { const p = w.heroes[i].player; p.x = p.px = x; p.y = p.py = y; };

/** Hero 0 wakes room B; the others stay in the entrance room. Stops 1 s after the grates drop. */
function lockIn(w: World): { gaps: number[]; lock: number } {
  step(w);
  const m = w.halls!;
  const pk = m.packs.find((p) => p.role === 'B')!;
  const rm = m.rooms[pk.room];
  w.heroes.forEach((_, i) => put(w, i, m.rooms[0].x, m.rooms[0].y));
  put(w, 0, pk.x, pk.y);
  for (let k = 0; k < 200 && (rm.lock ?? -1) < HALLS.lockDelay + 1; k++) step(w);
  return { gaps: w.heroes.map((h) => roomGap(rm, h.player.x, h.player.y)), lock: rm.lock ?? -1 };
}

describe('Fill bots and the grates (batch 16 step 5zzi)', () => {
  it('no living Fill bot is outside a sealed room 1 s after its grates drop', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = lockIn(party(seed, 3));
      expect(r.lock, `seed ${seed}`).toBeGreaterThanOrEqual(HALLS.lockDelay + 1);
      for (const g of r.gaps) expect(g, `seed ${seed}`).toBeGreaterThanOrEqual(0);
    }
  });

  it('a Fill bot who gets up outside after the drop is brought in too', () => {
    const w = party(2, 3);
    lockIn(w);
    const m = w.halls!, rm = m.rooms[m.packs.find((p) => p.role === 'B')!.room];
    put(w, 2, m.rooms[0].x, m.rooms[0].y);
    step(w);
    expect(roomGap(rm, w.heroes[2].player.x, w.heroes[2].player.y)).toBeGreaterThanOrEqual(0);
  });

  it('real heroes shut outside stay where they stand', () => {
    const r = lockIn(party(2, 0));
    expect(r.lock).toBeGreaterThanOrEqual(HALLS.lockDelay + 1);
    for (const g of r.gaps.slice(1)) expect(g).toBeLessThan(0);
  });
});

describe('The Ashvents door guard (batch 16 step 5zzi)', () => {
  it("brings one foe of route[0]'s pack, its plain one", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = party(seed, 3);
      const guard = w.halls!.packs.find((p) => p.guard)!;
      const own = ENCOUNTERS[guard.enc].spawns.reduce((n, s) => n + s.n, 0);
      const opener = ENCOUNTERS[w.route[0]].spawns;
      expect(DUNGEONS.ashvents.openers).toContain(w.route[0]);
      expect(guard.foes, `seed ${seed}`).toHaveLength(own + 1);
      expect(guard.foes[own].kind).toBe(opener[opener.length - 1].kind);
    }
  });
});
