import { describe, expect, it } from 'vitest';
import { DUNGEON_IDS } from '../sim/content/dungeon';
import { pixSvg, PLACE_PIX, TOWN_PIX, TOWN_PIX_PAL } from '../client/townicons';

describe('the town and chooser pictures (batch 17 step 6)', () => {
  it('has one for every place, all the same size', () => {
    for (const id of DUNGEON_IDS) {
      expect(PLACE_PIX[id], id).toHaveLength(11);
      for (const r of PLACE_PIX[id]) expect(r, id).toHaveLength(14);
    }
  });
  it('draws only whole rows in palette colours', () => {
    for (const [name, rows] of Object.entries({ ...PLACE_PIX, ...TOWN_PIX })) {
      for (const r of rows) {
        expect(r.length, `${name} "${r}"`).toBe(rows[0].length);
        for (const ch of r) expect(ch === '.' || ch in TOWN_PIX_PAL, `${name} "${ch}"`).toBe(true);
      }
      expect(pixSvg(rows)).toContain('<rect');
    }
  });
});
