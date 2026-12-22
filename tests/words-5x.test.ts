import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { AB_NOTES, deniedNote, quenchMissed } from '../client/abnote';
import { coachLine } from '../sim/content/firstdelve';
import { endBrief } from '../client/endbrief';

// Batch 16 step 5x (5t panel, 20 Dec 2026): silent taps, the mixed ranged tips, the last words. Words open to Steve's
// veto (docs/design/first-sight.md "Batch 16 step 5x").
describe('batch 16 step 5x', () => {
  it('a press that cannot fire names why: cooldown, then the resource; a ready one or a short wait says nothing', () => {
    const w = new World({ seed: 5, cls: 'emberwright', gunner: false, tier: 4, omens: [], unlockLevel: 20 });
    const p = w.player;
    // Combustion (slot 2) costs Heat: at 0 Heat it says how much.
    p.heat = 0;
    const cost = w.abilityCost(2);
    expect(cost).toBeGreaterThan(0);
    expect(deniedNote(w, 2)).toBe(AB_NOTES.resource(cost, 'Heat'));
    p.heat = cost;
    expect(deniedNote(w, 2)).toBe('');
    p.cds[2] = 2.4;
    expect(deniedNote(w, 2)).toBe('Ready in 3 s');
    p.cds[2] = 0.2; // inside the 350 ms queue: it will still fire
    expect(deniedNote(w, 2)).toBe('');
  });

  it('Quench with no foe casting says "No cast to stop", solo; a stop does not', () => {
    const w = new World({ seed: 5, cls: 'emberwright', gunner: false, tier: 4, omens: [] });
    expect(quenchMissed(w, [{ type: 'ability' }])).toBe(true);
    expect(quenchMissed(w, [{ type: 'interrupt' }, { type: 'ability' }])).toBe(false);
  });

  it('a ranged hero\'s hound line says it shoots while it stands; melee keeps the old line', () => {
    expect(coachLine('pack', 'Quench', 'Flame Wave', undefined, true)).toMatch(/^Stand and your attack fires on its own/);
    expect(coachLine('pack', 'Kick', 'Rending Dash')).toBe('Your attack fires on its own. Hounds bite up close: Roll away.');
  });

  it('the end screen says what embers are for', () => {
    expect(endBrief({ victory: true, carried: 45 })).toEqual(['+45 embers for the Forge']);
    expect(endBrief({ victory: false, carried: 6 })).toEqual(['Kept 6 embers for the Forge']);
  });
});
