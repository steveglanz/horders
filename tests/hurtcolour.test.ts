import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { search: '' }); // hd2d/api.ts reads it as it loads
const { display, HURT_CB, hurtColour, palette } = await import('../client/settings');

// Batch 16 step 5zzzzzh: the Cinder Mark's rim stayed red-orange with Colour-blind danger colours on.
describe('hurting marks and the colour-blind palette', () => {
  it('hurtColour keeps a mark its own colour, or gives it the palette danger colour', () => {
    const was = display.palette;
    try {
      display.palette = 'standard';
      expect(hurtColour(0xff5030)).toBe(0xff5030);
      display.palette = 'colorblind';
      expect(hurtColour(0xff5030)).toBe(palette().danger);
      expect(Number.parseInt(HURT_CB[2].slice(1), 16)).toBe(palette().danger);
    } finally { display.palette = was; }
  });
  it('m in the sign face is open at the foot and closed at the top, unlike w', () => {
    const lines = readFileSync('tools/type/wicksign.txt', 'utf8').split('\n');
    const at = lines.findIndex((l) => l.split(' ').includes('m')), k = lines[at].split(' ').indexOf('m');
    const rows = lines.slice(at + 4, at + 10).map((l) => l.split(' ')[k]);
    const gaps = (r: string) => (r.match(/#\.+(?=#)/g) ?? []).length;
    expect(gaps(rows[0])).toBeLessThan(2);
    expect(gaps(rows[5])).toBe(2);
  });
});
