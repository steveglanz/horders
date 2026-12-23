import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as I from '../client/icons';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { PING_ICON } from '../client/botpings';
import { gridSvg, PIX, PIX_PAL, pix, pixFit, type PixId } from '../client/pixicons';

describe('hand-pixeled icons (client/pixicons.ts)', () => {
  it('draws every icon on the 14 px grid, in palette letters only', () => {
    for (const [id, rows] of Object.entries(PIX)) {
      const n = id.endsWith('Badge') ? rows[0].length : 14;
      if (n === 14) expect(rows.length, id).toBe(14);
      for (const r of rows) {
        expect(r.length, `${id} ${r}`).toBe(n);
        for (const c of r) expect(c === '.' || '#hd'.includes(c) || c in PIX_PAL, `${id} "${c}"`).toBe(true);
      }
    }
  });

  it('has a medal for every achievement', () => {
    for (const a of ACHIEVEMENTS) expect(I.ACHIEVEMENT_ICON[a.id], a.id).toBeDefined();
  });

  it('keeps no drawing the game never shows', () => {
    const used = new Set<string>(['partyBadge']);
    for (const f of readdirSync('client').filter((f) => /\.(ts|html)$/.test(f) && f !== 'pixicons.ts')) {
      for (const m of readFileSync(`client/${f}`, 'utf8').matchAll(/(?:'|data-pix=")(\w+)['"]/g)) used.add(m[1]);
    }
    expect(Object.keys(PIX).filter((id) => !used.has(id))).toEqual([]);
  });

  it('tells apart the icons shown side by side in one list', () => {
    const lists: Record<string, PixId[]> = {
      omens: Object.values(I.OMEN_ICON).map((o) => o.px),
      heats: Object.values(I.HEAT_ICON).map((o) => o.px),
      classes: Object.values(I.CLASS_ICON).map((o) => o.px),
      treasures: [...Object.values(I.SET_ICON), ...Object.values(I.MYTHIC_ICON), ...Object.values(I.WEAPON_FX_ICON)],
      medals: Object.values(I.ACHIEVEMENT_ICON).map((o) => o.px),
      pings: Object.values(PING_ICON).map((o) => o.px),
    };
    for (const [n, ids] of Object.entries(lists)) expect(new Set(ids).size, n).toBe(ids.length);
  });

  it('writes a crisp square SVG in the tile\'s colour, with the ink line inside the box', () => {
    const s = pix('chevrons', 32);
    expect(s).toContain('viewBox="0 0 16 16"');
    expect(s).toContain('width="32" height="32"');
    expect(s).toContain('crispEdges');
    expect(s).toContain('currentColor');
    expect(s).not.toContain('stroke');
    expect(gridSvg(['#'], 3)).toContain('d="M1 0h1v1h-1zM0 1h1v1h-1zM2 1h1v1h-1zM1 2h1v1h-1z"');
  });

  it('fits a tile in whole steps', () => {
    expect([20, 22, 28, 30, 34, 36, 40, 60].map(pixFit)).toEqual([16, 16, 16, 24, 24, 24, 32, 48]);
  });
});
