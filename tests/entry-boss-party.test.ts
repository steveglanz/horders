import { describe, expect, it } from 'vitest';
import { ENTRY_BOSS, World } from '../sim/world';
import { fillClasses } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';

// Batch 12 step 3a: the Iron Uncle's t4 health is sized for the party Fill with bots gives, with an Emberwright's share.
describe('ENTRY_BOSS party share', () => {
  const entry = (cls: ClassId) => new World({ seed: 1, cls, dungeon: 'hammerdeep', tier: 4, halls: true, omens: [], party: fillClasses([{ cls }]).map((c) => ({ cls: c })) }).entryBoss!.hp;
  const row = ENTRY_BOSS.hammerdeep![4];

  it('a party with no Emberwright (the Slagbinder\'s fill) takes the row\'s health only', () => {
    expect(fillClasses([{ cls: 'slagbinder' }])).not.toContain('emberwright');
    expect(entry('slagbinder')).toBeCloseTo(row.hp, 6);
  });

  it('a party with an Emberwright takes her share on top, whoever leads', () => {
    for (const c of ['bulwark', 'lumen', 'duskblade', 'emberwright'] as ClassId[]) expect(entry(c)).toBeCloseTo(row.hp * row.party!.emberwright!, 6);
  });

  it('a solo hero is not a party', () => {
    expect(new World({ seed: 1, cls: 'emberwright', dungeon: 'hammerdeep', tier: 4, halls: true, omens: [] }).entryBoss!.hp).toBeCloseTo(row.hp, 6);
  });
});
