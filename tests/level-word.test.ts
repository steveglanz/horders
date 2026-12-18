import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Batch 15 step 5 (polish.md W3, one word one meaning): "Lv" is the hero's level on the hub. The run HUD's badge is the
// delve's own level, so it shows a Spark mark over the number, never "Lv".
describe('one meaning for Lv', () => {
  it('the run badge does not say Lv', () => {
    const html = readFileSync('client/index.html', 'utf8');
    const badge = html.match(/<div class="lvl" id="level"[^]*?<\/div>/)?.[0] ?? '';
    expect(badge).toContain('id="levelN"');
    expect(badge).toContain('aria-label="Delve level 1"');
    expect(badge).not.toMatch(/>\s*Lv\s*</);
  });
});
