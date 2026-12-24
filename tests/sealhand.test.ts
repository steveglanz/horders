import { describe, expect, it } from 'vitest';
import { SEAL_DOOR_H, SEAL_DOOR_W, sealDoorRows } from '../client/sealdoor';
import { sealBehind, sealSheetHtml } from '../client/sealsheet';
import { TOWN_PIX, TOWN_PIX_PAL } from '../client/townicons';

// Batch 18 step 5, part 3: the First Seal's sheet in the win screen's hand.
describe('the First Seal sheet, drawn', () => {
  it('the door is whole rows of palette letters, and breaking the Seal changes it', () => {
    for (const rows of [sealDoorRows(), sealDoorRows(true)]) {
      expect(rows).toHaveLength(SEAL_DOOR_H);
      for (const r of rows) {
        expect(r).toHaveLength(SEAL_DOOR_W);
        for (const c of r) expect(c === '.' || c in TOWN_PIX_PAL).toBe(true);
      }
    }
    expect(sealDoorRows(true)).not.toEqual(sealDoorRows());
  });

  it('the new pictures have even rows', () => {
    for (const k of ['helm', 'chest']) expect(new Set(TOWN_PIX[k].map((r) => r.length)).size).toBe(1);
  });

  it("every line of what's behind it has a picture", () => {
    expect(sealSheetHtml().match(/class="sl-pic" aria-hidden="true"><svg/g)).toHaveLength(sealBehind().length);
  });
});
