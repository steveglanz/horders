import { readdirSync, readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

/**
 * Cold start, batch 19 step 1a (25 Dec 2026): a `body:has(...)` rule makes the browser check the whole page's styles
 * again at every change anywhere on it, several times a HUD tick. Set a class on body where the thing changes instead
 * (hallsview.ts map-btn, ui.ts draft-up, hub.ts town-hub and town-full). `:has()` on a small element is fine.
 */
describe('no :has() on the page itself', () => {
  const files = ['client/index.html', ...readdirSync('client').filter((f) => f.endsWith('.css')).map((f) => `client/${f}`)];
  it.each(files)('%s', (f) => {
    const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/(?:^|[\s,}])(?:html|body|:root)[^\s,{>+~]*:has\([^{]*/g) ?? []).toEqual([]);
  });
});
