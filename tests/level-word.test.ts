import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HELP } from '../sim/content/help';

// Batch 15 step 5 (polish.md W3, one word one meaning): "Lv" is the hero's level on the hub, never the run badge's.
// Step 13b (19 Dec panel: 6 of 6 still read the badge as the hero's level; taps on it did nothing): the badge says
// "Delve" over the number and is a button whose tap shows its tip (tools/levelbadgecheck.cjs taps it in a browser).
// Batch 16 step 5a (19 Dec panel: 7 of 8 read "DELVE n" as the floor): "Run Lv" over the number, "Run level" in words,
// and the badge fills with XP. A bare "Lv" stays the hero's alone.
describe('one meaning for Lv', () => {
  const html = readFileSync('client/index.html', 'utf8');
  const badge = html.match(/<button class="lvl" id="level"[^]*?<\/button>/)?.[0] ?? '';

  it('the run badge does not say a bare Lv or Delve, and says Run Lv', () => {
    expect(badge).toContain('id="levelN"');
    expect(badge).toContain('aria-label="Run level 1"');
    expect(badge).not.toMatch(/>\s*Lv\s*</);
    expect(badge).not.toMatch(/>\s*Delve\s*</);
    expect(badge).toMatch(/<small[^>]*>Run Lv<\/small>/);
  });

  it('the draft header and the end screen use the same words', () => {
    const ui = readFileSync('client/ui.ts', 'utf8');
    expect(ui).toContain('`Run level ${w.player.level}: a Spark`');
    // Batch 16 step 5zzzzzf: the end screen's count moved from a "Run Lv" tile into "Every number", in words.
    expect(ui).toContain('<i>Run level:</i> <b>${s.level}</b>');
    expect(ui).not.toMatch(/\['Lv', String\(s\.level\)\]/);
    expect(ui).not.toMatch(/`Delve level \$\{/);
  });

  it('the badge fills with XP', () => {
    const css = readFileSync('client/clay.css', 'utf8');
    expect(css).toMatch(/#hud \.lvl \{[^}]*var\(--fill/);
    expect(readFileSync('client/ui.ts', 'utf8')).toMatch(/\$\('level'\)\.style\.setProperty\('--fill'/);
  });

  it('the badge is a button that takes taps, and a tap shows its tip', () => {
    expect(badge).toContain('type="button"');
    expect(html).toMatch(/#level \{[^}]*pointer-events: auto/);
    const ui = readFileSync('client/ui.ts', 'utf8');
    expect(ui).toMatch(/\$\('level'\)\.addEventListener\('click'[^]*?toggleTip\(\$\('level'\)\)/);
  });

  it('the tip says it is this run\'s level, not the hero\'s', () => {
    expect(HELP.runLevel).toMatch(/^Run level: your level for this run only, not your hero's/);
    expect(HELP.runLevel).not.toMatch(/mark over it/);
  });
});
