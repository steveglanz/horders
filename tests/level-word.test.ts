import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HELP } from '../sim/content/help';

// Batch 15 step 5 (polish.md W3, one word one meaning): "Lv" is the hero's level on the hub, never the run badge's.
// Step 13b (19 Dec panel: 6 of 6 still read the badge as the hero's level; taps on it did nothing): the badge says
// "Delve" over the number and is a button whose tap shows HELP.delveLevel (tools/levelbadgecheck.cjs taps it in a browser).
describe('one meaning for Lv', () => {
  const html = readFileSync('client/index.html', 'utf8');
  const badge = html.match(/<button class="lvl" id="level"[^]*?<\/button>/)?.[0] ?? '';

  it('the run badge does not say Lv, and says Delve', () => {
    expect(badge).toContain('id="levelN"');
    expect(badge).toContain('aria-label="Delve level 1"');
    expect(badge).not.toMatch(/>\s*Lv\s*</);
    expect(badge).toMatch(/<small[^>]*>Delve<\/small>/);
  });

  it('the badge is a button that takes taps, and a tap shows its tip', () => {
    expect(badge).toContain('type="button"');
    expect(html).toMatch(/#level \{[^}]*pointer-events: auto/);
    const ui = readFileSync('client/ui.ts', 'utf8');
    expect(ui).toMatch(/\$\('level'\)\.addEventListener\('click'[^]*?toggleTip\(\$\('level'\)\)/);
  });

  it('the tip says it is this delve\'s level, not the hero\'s', () => {
    expect(HELP.delveLevel).toMatch(/this delve's own level, not your hero's/);
    expect(HELP.delveLevel).not.toMatch(/mark over it/);
  });
});
