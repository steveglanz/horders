/**
 * 5zzzzzv panel (25 Dec 2026: five of six testers lost most Clarity to foes' names, bars and bodies on top of each other):
 * one rule for every foe tag, a tag being the name and health bar over a foe.
 *
 *   1. At its own foe     a tag stands over its foe's head, or leans a little aside. It is never stacked up over another
 *                         tag: stacked, over a third of them stood by some other foe.
 *   2. Who goes first     a foe mid-cast, then the foe in the target frame, then the tags already up, then the nearest.
 *   3. No room            the tag gives way: its name goes first, then its bar. A foe mid-cast steps over what is in its way
 *                         instead, as its bar is what you stop.
 *   4. One name a kind    of five Snuffers one says so.
 *   5. Nothing to say     a full bar with no name isn't drawn (the small foes' bars have worked so since 25 Nov).
 *
 * What a tag gives way to besides tags: your hero's space (herospace.ts), the HUD and a hit's name. A tag that went stays
 * away until its place has been clear a moment, so none flickers. Drawing only, both looks. No Phaser and no DOM, so tests can
 * read it. Design calls, open to Steve's veto.
 */
import { overlaps, type Box } from './besidehero';

export const FOE_TAGS = {
  /** Air kept between two tags (px at zoom 1). */
  gap: 4,
  /** The most a tag leans aside of its foe's head. */
  lean: 14,
  /** The most a foe's cast bar steps up, over what is in its way (your own space is about 80 tall). */
  step: 100,
  /** Seconds a place must stay clear before a tag, or its name, comes back to it. */
  back: 0.35,
};

/** One foe (or a pack that shares a bar) that would like a tag. Sizes and places are screen px, or world units in 2D. */
export interface TagWish {
  /** Who it is, the same from frame to frame. */
  key: number;
  /** The middle and top of the bar, over the foe's head. */
  x: number;
  y: number;
  /** The bar's width, and its height with the cast line. */
  bw: number;
  h: number;
  /** The name ('' for none), and its size. */
  name: string;
  tw: number;
  th: number;
  casting: boolean;
  /** It is the foe in the target frame. */
  framed: boolean;
  /** The bar says something: health lost, a shield. */
  tells: boolean;
  /** How far off your hero it is. */
  far: number;
}

/** Where a tag goes: the bar's middle and top, the name's middle (undefined: no name), and the box round it all. */
export interface TagSpot { x: number; y: number; nameX?: number; box: Box }

interface Kept { name: boolean; bar: boolean; nameFrom: number; barFrom: number; seen: number }

const kind = (name: string): string => name.replace(/ \u00d7\d+$/, '');

export class FoeTags {
  private kept = new Map<number, Kept>();

  /**
   * The tags to draw, by key. `taken`: boxes no tag may touch. `l`, `r`: the screen's sides, which a name stays inside.
   * `u`: px per design px. `now`: the game's clock, in seconds.
   */
  place(wishes: readonly TagWish[], taken: readonly Box[], l: number, r: number, u: number, now: number): Map<number, TagSpot> {
    const out = new Map<number, TagSpot>(), said = new Set<string>(), put: Box[] = [];
    const gap = FOE_TAGS.gap * u, was = (t: TagWish) => { const k = this.kept.get(t.key); return k?.name ? 2 : k?.bar ? 1 : 0; };
    const order = wishes.map((t) => ({ t, was: was(t) })).sort((a, b) =>
      +b.t.casting - +a.t.casting || +b.t.framed - +a.t.framed || b.was - a.was || a.t.far - b.t.far || a.t.key - b.t.key);
    /** The tag's box with its bar at (x, y), and where its name goes. */
    const at = (t: TagWish, named: boolean, x: number, y: number): TagSpot => {
      const bar = { l: x - t.bw / 2, r: x + t.bw / 2, t: y, b: y + t.h };
      if (!named) return { x, y, box: bar };
      const nameX = r - l > t.tw ? Math.min(r - t.tw / 2, Math.max(l + t.tw / 2, x)) : x;
      return { x, y, nameX, box: { l: Math.min(bar.l, nameX - t.tw / 2), r: Math.max(bar.r, nameX + t.tw / 2), t: y - t.th, b: bar.b } };
    };
    const inWay = (b: Box): Box | undefined => {
      const g = { l: b.l - gap, r: b.r + gap, t: b.t - gap, b: b.b + gap };
      return taken.find((q) => overlaps(b, q)) ?? put.find((q) => overlaps(g, q));
    };
    /** Over its foe's head, or leaning aside of what is in the way there. */
    const find = (t: TagWish, named: boolean): TagSpot | undefined => {
      const s = at(t, named, t.x, t.y), q = inWay(s.box);
      if (!q) return s;
      for (const dx of [q.l - gap - s.box.r, q.r + gap - s.box.l].sort((a, b) => Math.abs(a) - Math.abs(b))) {
        const x = t.x + dx * 1.001;
        if (Math.abs(dx) > FOE_TAGS.lean * u) continue;
        const to = at(t, named, x, t.y);
        if (!inWay(to.box)) return to;
      }
      return undefined;
    };
    /** Mid-cast: up over what is in the way, a tag at a time. */
    const stepUp = (t: TagWish): TagSpot | undefined => {
      let y = t.y;
      while (t.y - y <= FOE_TAGS.step * u) {
        const s = at(t, false, t.x, y), q = inWay(s.box);
        if (!q) return s;
        y = q.t - gap * 1.001 - t.h;
      }
      return undefined;
    };
    for (const { t } of order) {
      let k = this.kept.get(t.key);
      if (!k) this.kept.set(t.key, k = { name: false, bar: false, nameFrom: now, barFrom: now, seen: now });
      k.seen = now;
      // A name (or bar) that isn't up waits until its place has been clear a while.
      let spot: TagSpot | undefined;
      const named = t.name && !said.has(kind(t.name)) ? find(t, true) : undefined;
      if (!named) { k.name = false; k.nameFrom = now; } else if (k.name || now - k.nameFrom >= FOE_TAGS.back) { k.name = true; spot = named; }
      if (!spot && (t.tells || t.casting)) {
        const bar = find(t, false) ?? (t.casting ? stepUp(t) : undefined);
        if (!bar) { k.bar = false; k.barFrom = now; } else if (k.bar || t.casting || now - k.barFrom >= FOE_TAGS.back) spot = bar;
      }
      k.bar = !!spot;
      if (!spot) continue;
      if (spot.nameX !== undefined) said.add(kind(t.name));
      put.push(spot.box);
      out.set(t.key, spot);
    }
    for (const [key, k] of this.kept) if (k.seen !== now) this.kept.delete(key);
    return out;
  }
}
