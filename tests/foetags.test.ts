import { describe, expect, it } from 'vitest';
import { overlaps, type Box } from '../client/besidehero';
import { FOE_TAGS, FoeTags, type TagWish } from '../client/foetags';

// 25 Dec 2026: one rule for every foe tag (client/foetags.ts).
let far = 0;
const foe = (key: number, x: number, y: number, more: Partial<TagWish> = {}): TagWish =>
  ({ key, x, y, bw: 56, h: 6, name: `Foe ${key}`, tw: 50, th: 14, casting: false, framed: false, tells: true, far: ++far, ...more });
/** Placed over a second of play, so that every tag with a clear place is up. */
const settled = (t: FoeTags, wishes: TagWish[], taken: Box[] = [], from = 0) => {
  let out = t.place(wishes, taken, 0, 400, 1, from);
  for (let k = 1; k <= 10; k++) out = t.place(wishes, taken, 0, 400, 1, from + k / 10);
  return out;
};

describe('foe tags', () => {
  it('never lets two touch, and never stacks one away from its foe', () => {
    const crowd = Array.from({ length: 12 }, (_, i) => foe(i, 150 + (i * 37) % 110, 200 + (i * 23) % 70));
    const out = settled(new FoeTags(), crowd), spots = [...out.entries()];
    expect(spots.length).toBeGreaterThan(1);
    for (const [key, s] of spots) {
      const w = crowd[key];
      expect(s.y).toBe(w.y);
      expect(Math.abs(s.x - w.x)).toBeLessThanOrEqual(FOE_TAGS.lean + 0.1);
      for (const [other, q] of spots) if (other !== key) expect(overlaps(s.box, q.box)).toBe(false);
    }
  });
  it('drops the name before the bar', () => {
    const out = settled(new FoeTags(), [foe(1, 200, 200), foe(2, 200, 214)]);
    expect(out.get(1)!.nameX).toBeDefined();
    expect(out.get(2)!.nameX).toBeUndefined();
  });
  it('says a kind once, on the nearest', () => {
    const out = settled(new FoeTags(), [foe(1, 60, 200, { name: 'Snuffer', far: 90 }), foe(2, 200, 200, { name: 'Snuffer', far: 20 }), foe(3, 340, 200, { name: 'Snuffer \u00d73', far: 95 })]);
    expect([1, 2, 3].filter((k) => out.get(k)?.nameX !== undefined)).toEqual([2]);
  });
  it('leaves off a full bar with no name', () => {
    expect(settled(new FoeTags(), [foe(1, 200, 200, { name: '', tells: false })]).size).toBe(0);
    expect(settled(new FoeTags(), [foe(1, 200, 200, { name: '' })]).size).toBe(1);
  });
  it('always shows a cast, at once, stepping over what is in the way', () => {
    const space = { l: 170, r: 230, t: 180, b: 260 };
    const out = new FoeTags().place([foe(1, 200, 200, { casting: true, h: 13 }), foe(2, 200, 205, { casting: true, h: 13 })], [space], 0, 400, 1, 0);
    expect(out.size).toBe(2);
    for (const s of out.values()) expect(overlaps(s.box, space)).toBe(false);
    expect(overlaps(out.get(1)!.box, out.get(2)!.box)).toBe(false);
  });
  it('gives way to a cast, then to the foe in the frame', () => {
    const three = [foe(1, 200, 200, { far: 1 }), foe(2, 200, 201, { framed: true, far: 2 }), foe(3, 200, 202, { casting: true, h: 13, far: 3 })];
    expect([...settled(new FoeTags(), three).keys()]).toEqual([3]);
    expect([...settled(new FoeTags(), three.slice(0, 2)).keys()]).toEqual([2]);
  });
  it('does not flicker: a tag that is up stays, and one that went waits', () => {
    const t = new FoeTags(), a = foe(1, 200, 200, { far: 10 }), b = foe(2, 200, 203, { far: 20 });
    expect([...settled(t, [a, b]).keys()]).toEqual([1]);
    expect([...t.place([a, { ...b, far: 5 }], [], 0, 400, 1, 1.1).keys()]).toEqual([1]);
    expect(t.place([b], [], 0, 400, 1, 1.2).size).toBe(0);
    expect(t.place([b], [], 0, 400, 1, 1.2 + FOE_TAGS.back + 0.2).size).toBe(1);
  });
  it('keeps a whole name on the screen', () => {
    const s = settled(new FoeTags(), [foe(1, 10, 200)]).get(1)!;
    expect(s.nameX).toBe(25);
  });
});
