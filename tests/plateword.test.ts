// Batch 17 step 11c: Cousin Stamp's plate says whose turn it is, and is never lost behind the HUD.
import { describe, expect, it } from 'vitest';
import { plateWord, platePlace, PLATE_ARROW, type PlateHud } from '../client/plateword';
import { overlaps } from '../client/besidehero';

const w = (pressedT = 0) => ({ acting: 0, player: { pressedT }, heroes: [{ name: 'Me' }, { name: 'Cutwick (bot)' }, { name: 'Bartholomew the Third' }] }) as never;

describe('batch 17 step 11c: the plate says whose turn it is', () => {
  it('names you, the friend, or tells a Pressed hero to stay out', () => {
    expect(plateWord(w(), 0, 3.04)).toEqual({ text: 'Your turn! 3.0', mine: true });
    expect(plateWord(w(), 1, 2)).toEqual({ text: "Cutwick's turn 2.0", mine: false });
    expect(plateWord(w(9), 1, 2).text).toBe("Cutwick's turn 2.0");
    expect(plateWord(w(9), -1, 2)).toEqual({ text: 'Stay out 2.0', mine: false });
    expect(plateWord(w(9), 0, 2).mine).toBe(false);
    expect(plateWord(w(), -1, -0.1).text).toBe('One hero here 0.0');
    expect(plateWord(w(), 2, 2).text).toBe("Bartholomew…'s turn 2.0");
  });

  // A 320x568 and a 430x932 phone: foe frame, party list, buttons, and a banner over the buttons.
  const huds: PlateHud[] = [
    { W: 320, H: 568, top: 128, boxes: [{ l: 4, r: 112, t: 150, b: 262 }, { l: 150, r: 320, t: 330, b: 568 }], banner: { l: 10, r: 310, t: 280, b: 326 } },
    { W: 430, H: 932, top: 154, boxes: [{ l: 4, r: 138, t: 180, b: 310 }, { l: 228, r: 430, t: 625, b: 932 }], banner: { l: 60, r: 370, t: 577, b: 620 } },
  ];
  it('the words and the arrow keep clear of everything, wherever the plate is', () => {
    for (const hud of huds) for (const hw of [40, 78]) for (let x = -300; x <= hud.W + 300; x += 23) for (let y = -300; y <= hud.H + 300; y += 23) {
      const at = platePlace({ x, y }, 50, hw, 18, hud), tag = `${hud.W} plate ${x},${y} hw ${hw}`;
      const box = { l: at.x - hw, r: at.x + hw, t: at.y - 9, b: at.y + 9 }, all = [...hud.boxes, hud.banner!];
      expect(box.l >= 0 && box.r <= hud.W && box.t >= hud.top && box.b <= hud.H, `${tag}: words on screen`).toBe(true);
      expect(all.some((q) => overlaps(box, q)), `${tag}: words clear`).toBe(false);
      const lost = x < 0 || x > hud.W || y < hud.top || y > hud.H || hud.boxes.some((q) => x > q.l && x < q.r && y > q.t && y < q.b);
      if (lost) expect(at.arrow, `${tag}: an arrow`).toBeDefined();
      if (!at.arrow) continue;
      const R = PLATE_ARROW, d = { l: at.arrow.x - R, r: at.arrow.x + R, t: at.arrow.y - R, b: at.arrow.y + R };
      expect(all.some((q) => overlaps(d, q)) || overlaps(d, box), `${tag}: arrow clear`).toBe(false);
      expect(Math.cos(at.arrow.a - Math.atan2(y - at.arrow.y, x - at.arrow.x)), `${tag}: points at it`).toBeGreaterThan(0.99);
    }
  });
});
