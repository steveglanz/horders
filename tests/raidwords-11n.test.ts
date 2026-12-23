import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import type { ClassId } from '../sim/content/emberwright';
import type * as D from '../sim/content/dungeon';
import { quenchedWord } from '../client/herowords';
import { RELICS } from '../sim/content/relics';

// Batch 17 step 11n: each line at the raid bosses is true for the hero you play, at that moment.
const raid = (dungeon: D.DungeonId, cls: ClassId, mates: ClassId[] = ['bulwark', 'lumen', 'duskblade']) => new World({ seed: 5, dungeon, tier: 15, cls, party: mates.map((c) => ({ cls: c })), partySize: mates.length + 1 });

describe('words at the raid bosses', () => {
  it('"Quenched!" names the friend who stopped the cast', () => {
    const w = raid('hoard', 'emberwright');
    expect(quenchedWord(w, 0)).toBe('Quenched!');
    expect(quenchedWord(w, 3)).toBe(`${w.heroes[3].name.replace(/ \(bot\)$/, '')} Quenched!`);
  });
  it('the boss clock has the same words on the cards as in the fight', () => {
    for (const id of ['looseLid', 'sandGlass'] as const) { expect(RELICS[id].text).toContain('hitting harder'); expect(RELICS[id].text).not.toMatch(/boil/); }
  });
});
