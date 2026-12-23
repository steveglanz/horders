// Every foe's 3D art must face right: the renderer mirrors a foe standing right of the hero, so a set drawn facing left
// walks tail first (found on the Hound, 22 Dec 2026). Five free packs draw theirs facing left; the generators in
// tools/kit/ turn them round (`left=True`). A pixel that only the front (or the back) has tells which way a set faces.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KIT_CH, type KitSet } from '../client/hd2d/kit';
import { HOUND_KIT } from '../client/hd2d/kitkiln';
import { ANDIRON_KIT, BJAR_KIT, FILINGS_KIT } from '../client/hd2d/kitsprites';
import { SMOKER_KIT } from '../client/hd2d/kitashvents';

/** The set's frame as rows of palette colours ('' = empty). */
function rows(s: KitSet, key: string): string[][] {
  const px = s.frames[key], at = (j: number) => KIT_CH.indexOf(px[j]), n = KIT_CH.length;
  const flat: string[] = Array(s.w * s.h).fill('');
  for (let i = 0, j = 0; j < px.length;) {
    if (px[j] === '~') { i += at(j + 1) * n + at(j + 2); j += 3; } else { flat[i++] = s.pal[at(j) * n + at(j + 1)]; j += 2; }
  }
  return Array.from({ length: s.h }, (_, y) => flat.slice(y * s.w, y * s.w + s.w));
}
/** How far right of the set's middle (its feet) the pixels of `colour` sit, on average, in frame `key`. */
function ahead(s: KitSet, key: string, colour: string): number {
  const xs = rows(s, key).flatMap((r) => r.flatMap((c, x) => (c === colour ? [x + 0.5 - s.w / 2] : [])));
  expect(xs.length).toBeGreaterThan(0);
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

describe('3D foe art faces right', () => {
  it.each([
    ['Hound: its pale skull', HOUND_KIT, '0', '#ebb283', 5],
    ['Andiron: its lit face and chest', ANDIRON_KIT, '0', '#cf8253', 5],
    ['Banded Jar: its blade as it strikes', BJAR_KIT, 'atk0', '#bcc2c8', 5],
    ['Filings: the sting as it strikes', FILINGS_KIT, 'atk0', '#8a929c', 5],
    ['Smoker: its eye mid-stride', SMOKER_KIT, '2', '#ff9440', 2],
  ] as [string, KitSet, string, string, number][])('%s', (_name, set, frame, colour, least) => {
    expect(ahead(set, frame, colour)).toBeGreaterThan(least);
  });

  it('no screen turns the Hound round for itself any more', () => {
    // The loss screen (#1569) mirrored the Hound while its art faced left; with the art fixed that would turn it away.
    const main = readFileSync(new URL('../client/main.ts', import.meta.url), 'utf8');
    expect(main).not.toMatch(/mirror:[^\n]*cinderhound/);
  });
});
