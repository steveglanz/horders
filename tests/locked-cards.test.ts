// Kid playtest 13 Dec (B2): a level-1 Emberwright was offered Poker Step ("Blink stabs...") with no Blink button.
// Every Spark, Fusion and Blueprint whose card names a Q/E/R skill other than the basic one carries that slot's
// `ability`, so canDraft holds it back until the slot opens.
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { CLASSES } from '../sim/content/classes';
import { TALENTS, TalentId } from '../sim/content/emberwright';
import type { ClassId } from '../sim/content/emberwright';

const ALL: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

describe('cards for a locked skill', () => {
  it('every card whose text names a slot 1 or 2 skill carries that slot', () => {
    for (const cls of ALL) {
      const names = CLASSES[cls].abilities.map((a) => a.name);
      for (const t of Object.values(TALENTS).filter((d) => d.cls === cls)) {
        for (const slot of [1, 2]) {
          if (t.text.includes(names[slot])) expect(t.ability, `${t.id} names ${names[slot]}`).toBe(slot);
        }
      }
    }
  });

  it('a level-1 hero is never offered Poker Step, Haven, Red Spill or Lamp Walk', () => {
    const cases: [ClassId, TalentId[]][] = [['emberwright', ['pokerStep']], ['lumen', ['haven', 'lampWalk']], ['duskblade', ['redSpill']]];
    for (const [cls, ids] of cases) {
      const w = new World({ seed: 5, dungeon: 'kiln', tier: 1, cls, omens: [], unlockLevel: 1 });
      for (const id of ids) expect(w.canDraft(id), `${cls} ${id} at level 1`).toBe(false);
      const open = new World({ seed: 5, dungeon: 'kiln', tier: 1, cls, omens: [], unlockLevel: 3 });
      for (const id of ids) expect(open.canDraft(id), `${cls} ${id} at level 3`).toBe(true);
    }
  });
});
