import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { CLASS_IDS } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import * as D from '../sim/content/dungeon';
import { BOSS_BRIEFS } from '../client/shorttips';
import { bossBrief, glutBrief, quenchedWord, wheelLine, wheelPhaseLine } from '../client/herowords';
import { RELICS } from '../sim/content/relics';

// Batch 17 step 11n: each line at the raid bosses is true for the hero you play, at that moment.
const raid = (dungeon: D.DungeonId, cls: ClassId, mates: ClassId[] = ['bulwark', 'lumen', 'duskblade']) => new World({ seed: 5, dungeon, tier: 15, cls, party: mates.map((c) => ({ cls: c })), partySize: mates.length + 1 });
const RAID_BOSS_IDS = ['grandmotherSlag', 'vorhulm', 'colossus', 'regent'] as const;

describe('words at the raid bosses', () => {
  it('every version opens with what is true from the start, not its later phase', () => {
    for (const cls of CLASS_IDS) for (const id of RAID_BOSS_IDS) {
      const dungeon = Object.values(D.DUNGEONS).find((d) => d.boss === id)!.id;
      const w = raid(dungeon, cls);
      const lines = new Set(BOSS_BRIEFS.filter((b) => b.boss === id).map((b) => bossBrief(w, id, b.tip)));
      expect(lines.size, `${cls} ${id}: ${[...lines].join(' / ')}`).toBe(1);
      expect([...lines][0]).not.toMatch(/coal|breathes|Pit|red lanes|plate moves|He turns|Summons|Tithe/);
    }
  });
  it('a solo or launch boss keeps its version\'s own opening line', () => {
    expect(bossBrief(raid('hammerdeep', 'emberwright'), 'ondrel', D.HOMEWARD_TIP)).not.toBe(bossBrief(raid('hammerdeep', 'emberwright'), 'ondrel', D.ENCOUNTERS.ondrel.tip));
  });
  it('only a hero who can stop his Gorge is told to', () => {
    for (const cls of CLASS_IDS) {
      const w = raid('hoard', cls);
      expect(w.unlocked(3)).toBe(true);
      const stops = w.canStop({ interruptible: true, def: { rank: 'boss' }, castT: 99 });
      expect(glutBrief(w).includes('Gorge'), `${cls}: ${glutBrief(w)}`).toBe(stops);
      if (stops) expect(glutBrief(w)).toContain(w.abilities[3].name);
    }
  });
  it('a tank is never told to run from the Wheel, the others never to hold him', () => {
    const tank = raid('smeltery', 'bulwark', ['lumen', 'duskblade', 'emberwright']);
    expect(wheelLine(tank)).toContain('a friend');
    expect(wheelPhaseLine(tank)).toContain('never on you');
    for (const cls of ['emberwright', 'lumen', 'duskblade', 'slagbinder'] as const) {
      const w = raid('smeltery', cls);
      expect(w.isTank(0)).toBe(false);
      expect(wheelLine(w)).toContain('step out of the red');
      expect(wheelPhaseLine(w)).not.toMatch(/Hold him/);
    }
  });
  it('"Quenched!" names the friend who stopped the cast', () => {
    const w = raid('hoard', 'emberwright');
    expect(quenchedWord(w, 0)).toBe('Quenched!');
    expect(quenchedWord(w, 3)).toBe(`${w.heroes[3].name.replace(/ \(bot\)$/, '')} Quenched!`);
  });
  it('the boss clock has the same words on the cards as in the fight', () => {
    for (const id of ['looseLid', 'sandGlass'] as const) { expect(RELICS[id].text).toContain('hitting harder'); expect(RELICS[id].text).not.toMatch(/boil/); }
  });
});
