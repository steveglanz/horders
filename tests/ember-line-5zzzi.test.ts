// Batch 16 step 5zzzi (5zzzb small phone): Carry the ember counts the embers left and says what to do about the pack, and
// no ember lies on the way in. (That the chip shows for the whole job is checked in the real build: tools/jobroom5zzx.cjs.)
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { emberLine } from '../client/onemsg';
import { corridorEnds, JOB_ROLL } from '../sim/halls';
import { EMBER_JOB, World } from '../sim/world';

describe('batch 16 step 5zzzi: the ember line', () => {
  it('counts the embers, and says what works while you hold one', () => {
    expect(emberLine(4, true, 7, true)).toBe('Embers: 4 left. Skills and Roll only, follow the gold line');
    expect(emberLine(1, true, 0, false)).toBe('Embers: 1 left. Skills and Roll only');
  });
  it('empty-handed: the pack first, but not for the odd hunter, and only the count while something else speaks', () => {
    expect(emberLine(4, false, 7, true)).toBe('Embers: 4 left. Fight first, then carry');
    expect(emberLine(3, false, 2, true)).toBe('Embers: 3 left');
    expect(emberLine(3, false, 7, false)).toBe('Embers: 3 left');
    // Step 5zzzzo: standing on one in a fight.
    expect(emberLine(3, false, 7, true, true)).toBe('Embers: 3 left. Stay on it to take it');
  });
});

describe('batch 16 step 5zzzi: the way in', () => {
  beforeAll(() => { JOB_ROLL.force = 'ember'; });
  afterAll(() => { JOB_ROLL.force = ''; });
  it('walking in to the middle of the room or straight to the brazier picks no ember up', () => {
    for (const dungeon of ['kiln', 'foundry', 'glarewell', 'coldmarrow'] as const) for (let seed = 1; seed <= 20; seed++) {
      const m = new World({ seed, dungeon, tier: 4, cls: 'emberwright', halls: true, omens: [] }).halls!;
      const pk = m.packs.find((p) => p.job)!, rm = m.rooms[pk.room];
      if (pk.job?.kind !== 'ember') throw new Error('no ember job');
      const a = corridorEnds(m, m.corridors.find((c) => c.b === pk.room)!);
      const first = pk.job.embers[0];
      for (const to of [rm, pk.job.brazier]) for (let t = 0; t <= 1; t += 0.02) {
        const d = Math.hypot(a.x2 + (to.x - a.x2) * t - first.x, a.y2 + (to.y - a.y2) * t - first.y);
        expect(d, `${dungeon} ${seed}`).toBeGreaterThan(EMBER_JOB.pickR + 20);
      }
    }
  });
});
