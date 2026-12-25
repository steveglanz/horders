import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHIP_TIPS, soakTip } from '../sim/content/chiptips';
import { isGoldCircle, soakName } from '../sim/content/soaks';
import { AFFIX_TIP, AFFIXES } from '../sim/content/named';
import { blowLine, felledWhat } from '../sim/mastery';
import { TOGETHER, QUEEN_FURY } from '../sim/world';

// Batch 16 step 5zzzzzt: every chip and icon answers a tap (in the browser: tools/chipaudit5zzzzzt.cjs).
describe('gold circles have names', () => {
  it('names each one by its owner, a TOGETHER ring by its move', () => {
    expect(soakName(-1)).toBe('Kiln Brand');
    expect(soakName(-2)).toBe('Vents');
    expect(soakName(QUEEN_FURY.ringOwner)).toBe(QUEEN_FURY.names[2]);
    expect(soakName(TOGETHER.ringOwner, 'Full Ladle')).toBe('Full Ladle');
  });
  it('the blow names the circle and says what it was, inside the short line', () => {
    for (const c of ['Kiln Brand', 'Vents', 'Downstroke']) {
      expect(isGoldCircle(c)).toBe(true);
      expect(blowLine(c)).toBe(`Felled by ${c} (gold circle)`);
      expect(blowLine(c).length).toBeLessThanOrEqual(34);
      expect(felledWhat(c)).toContain('Gold circles');
    }
  });
  it('an Omen says its rule on a tap; a foe\'s own blow has nothing to add', () => {
    expect(felledWhat('Kindled Dead')).toMatch(/^Omen: Kindled Dead\. /);
    expect(felledWhat('Crock')).toBe('');
    expect(felledWhat(undefined)).toBe('');
  });
  it('a ring that does not hurt when empty does not say it does', () => {
    expect(soakTip(QUEEN_FURY.ringOwner)).not.toBe(CHIP_TIPS.soak);
    expect(soakTip(-4)).not.toBe(CHIP_TIPS.soak);
    expect(soakTip(-2)).toBe(CHIP_TIPS.soak);
  });
});

describe('the foe frame and party rows', () => {
  it('says each trait', () => {
    for (const a of AFFIXES) expect(CHIP_TIPS.trait(a, AFFIX_TIP[a])).toContain(`${a}: `);
  });
  it('says who a friend is, and that a bot plays them', () => {
    expect(CHIP_TIPS.friend('Edda', 'Lumen', 'healer', true)).toBe('Edda: Lumen, the healer. A bot plays this hero.');
    expect(CHIP_TIPS.friend('Sam', 'Cutwick', 'dps', false)).toBe('Sam: Cutwick, here for damage.');
  });
  it('every HUD word given a tap line lets the touch through', () => {
    const css = readFileSync('client/index.html', 'utf8');
    const ui = readFileSync('client/ui.ts', 'utf8');
    const ids = [...ui.matchAll(/tipWord\(\$\('(\w+)'\)/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of ids) expect(css, id).toContain(`#${id}[data-tip]`);
  });
});
