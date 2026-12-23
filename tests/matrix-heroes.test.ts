import { readdirSync, readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../tools/heroes/matrix/', import.meta.url);

// Batch 17 step 1b: two Slagbinder files were copies of the Cutwick's, class included, so tools/roomfeel.ts (which plays
// the class in the file) measured a second Cutwick. A save from before the class pick has no cls and is an Emberwright.
describe('matrix hero files', () => {
  for (const cls of readdirSync(root)) {
    for (const file of readdirSync(new URL(`${cls}/`, root))) {
      it(`${cls}/${file} is a ${cls}`, () => {
        const hero = JSON.parse(readFileSync(new URL(`${cls}/${file}`, root), 'utf8'));
        expect(hero.cls ?? 'emberwright').toBe(cls);
      });
    }
  }
});
