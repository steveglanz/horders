/**
 * Batch 8 fix 9a (panel 16 Dec, 2 of 3 testers): in the Kiln Mother's kiln stage (stage 2) her bar holds whatever you
 * hit her with, and the only cue was the small gold "In the kiln: break the bellows" in her header. Two client-only
 * cues, sim unchanged:
 *  - a hero's blow that reaches her floats "No effect: break the bellows" over your hero, at most once a second;
 *  - each live bellows wears the door guard's gold chevron (#hallsGuard's look, client/hallsview.ts drawGuard) until
 *    it breaks. Off the screen or behind the buttons, the chevron waits at the edge of the clear view and points at it
 *    (batch 16 step 5zzzzi; the camera makes room for it first, GameScene.bossInView).
 * The sim drops a hit on her in stage 2 without an event (World.damageEnemy), so the client reads the blows' own
 * events (swing, ability, lob, cannon, mote) and the hero shots (orbs) that end on her.
 */
import type { SimEvent, World } from '../sim/world';

export const KILN_HINT = {
  text: 'No effect: break the bellows',
  /** While another order speaks ("Stand in the green!"): one order at a time (batch 16 step 5zzzzp, Hud.kilnOrder). */
  bare: 'No effect',
  /** Seconds (sim time) between two floats. */
  every: 1,
  /** World units added to her radius when reading a blow as "on her" (a blow's edge is soft). */
  slack: 12,
  /** A shot stops within 6 of her edge and moves 11 a step (330 at 30 steps a second): its last live spot is inside this. */
  shotPad: 20,
} as const;

type Spot = { x: number; y: number; r: number };

/** The Kiln Mother while her hits do nothing (stage 2: the walk in, then in the kiln), or null. */
export function kilnShut(w: World): Spot | null {
  if (w.kmStage !== 2) return null;
  const e = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
  if (!e?.alive || e.kind !== 'kilnMother') return null;
  return { x: e.x, y: e.y, r: e.def.radius };
}

function nearSeg(x1: number, y1: number, x2: number, y2: number, s: Spot, pad: number): boolean {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((s.x - x1) * dx + (s.y - y1) * dy) / l2)) : 0;
  const qx = x1 + dx * t - s.x, qy = y1 + dy * t - s.y;
  return qx * qx + qy * qy <= (s.r + pad) * (s.r + pad);
}

function nearPt(x: number, y: number, r: number, s: Spot, pad: number = KILN_HINT.slack): boolean {
  return Math.hypot(s.x - x, s.y - y) <= r + s.r + pad;
}

/** Does this hero event's blow reach her? */
export function blowOnHer(ev: SimEvent, s: Spot): boolean {
  switch (ev.type) {
    case 'swing': {
      if (!nearPt(ev.x, ev.y, ev.r, s)) return false;
      if (ev.spin || ev.arc >= Math.PI * 2 - 1e-3) return true;
      const d = Math.hypot(s.x - ev.x, s.y - ev.y);
      if (d <= s.r) return true;
      let a = Math.atan2(s.y - ev.y, s.x - ev.x) - ev.angle;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      // Her body widens the cone by the angle her radius covers from the swing's middle.
      return Math.abs(a) <= ev.arc / 2 + Math.asin(Math.min(1, s.r / d));
    }
    case 'ability':
      return ev.r > 0 && nearPt(ev.x, ev.y, ev.r, s);
    case 'lob':
      return nearPt(ev.x2, ev.y2, 0, s);
    case 'cannon':
    case 'mote':
      return nearSeg(ev.x1, ev.y1, ev.x2, ev.y2, s, KILN_HINT.slack);
    default:
      return false;
  }
}

/** The part of the screen no HUD covers (px): under the top panels, and not behind the action bar in the bottom right corner. */
export interface ClearView { w: number; h: number; top: number; bar: { left: number; top: number } | null }

/** Px a pointing chevron keeps from the HUD and the screen's edges. */
const EDGE = 30;

/** Whether a spot is in the clear view, at least `pad` px inside it. */
export function inClear(x: number, y: number, v: ClearView, pad: number): boolean {
  return x >= pad && x <= v.w - pad && y >= v.top + pad && y <= v.h - pad && !(v.bar && x > v.bar.left - pad && y > v.bar.top - pad);
}

/**
 * Where a chevron pointing at a hidden bellows stands: the last clear spot on the line from your hero to it, and the way to
 * it (radians, 0 = right, y down).
 */
export function edgeMark(hero: { x: number; y: number }, to: { x: number; y: number }, v: ClearView): { x: number; y: number; a: number } {
  const dx = to.x - hero.x, dy = to.y - hero.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  let x = Math.max(EDGE, Math.min(v.w - EDGE, hero.x)), y = Math.max(v.top + EDGE, Math.min(v.h - EDGE, hero.y));
  if (!inClear(x, y, v, EDGE) && v.bar) y = v.bar.top - EDGE; // your hero is behind the buttons too
  for (let k = 1; k <= n; k++) {
    const qx = hero.x + (dx * k) / n, qy = hero.y + (dy * k) / n;
    if (inClear(qx, qy, v, EDGE)) { x = qx; y = qy; }
  }
  return { x, y, a: Math.atan2(to.y - y, to.x - x) };
}

/**
 * Per sim step: the float's clock and the hero shots seen last step (a shot that was live beside her and is gone now
 * ended on her: the sim's orbs stop on any foe they touch).
 */
export class KilnHint {
  private lastAt = -Infinity;
  private shots: { on: boolean; x: number; y: number }[] = [];
  private marks: HTMLDivElement[] = [];

  /**
   * Reads one sim step's events; returns where to float the line, or null. Over your own hero, not over her: in the
   * kiln she sits at the top of the room, right under the boss frame on a phone, which hid a float over her head.
   */
  step(w: World, events: readonly SimEvent[]): { x: number; y: number } | null {
    const s = kilnShut(w);
    if (!s) { this.shots.length = 0; return null; }
    let hit = false;
    for (const ev of events) if (blowOnHer(ev, s)) { hit = true; break; }
    const orbs = w.orbs;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      const was = this.shots[i] ?? (this.shots[i] = { on: false, x: 0, y: 0 });
      if (!hit && was.on && !o.alive && nearPt(was.x, was.y, 0, s, KILN_HINT.shotPad)) hit = true;
      was.on = o.alive; was.x = o.x; was.y = o.y;
    }
    if (w.time < this.lastAt) this.lastAt = -Infinity; // a new run (the scene and this object outlive a run)
    if (!hit || w.time - this.lastAt < KILN_HINT.every) return null;
    this.lastAt = w.time;
    return { x: w.player.x, y: w.player.y };
  }

  /**
   * The bellows' gold chevrons: one per live bellows, pointing down at it from above (under it, pointing up, when there
   * is no room above at all). `project` gives screen px inside `rect` (the game canvas), or null off screen.
   */
  frame(w: World, project: (x: number, y: number) => { x: number; y: number } | null, rect: DOMRect, threeD: boolean): void {
    const live = kilnShut(w) ? w.enemies.filter((e) => e.alive && e.kind === 'kilnBellows') : [];
    while (this.marks.length < live.length) {
      const el = document.createElement('div');
      el.className = 'bellowsMark';
      el.hidden = true;
      (document.getElementById('hud') ?? document.body).append(el);
      this.marks.push(el);
    }
    if (!live.length) { for (const el of this.marks) el.hidden = true; return; }
    const top = topBand(rect);
    const view: ClearView = { w: rect.width, h: rect.height, top, bar: barBox(rect) };
    for (let k = 0; k < this.marks.length; k++) {
      const el = this.marks[k], b = live[k];
      const at = b ? project(b.x, b.y) : null;
      if (!b) { el.hidden = true; continue; }
      // Its middle (the 3D one stands about 60 px tall on a phone) off the screen or behind the HUD: point the way to it.
      if (!at || !inClear(at.x, at.y - (threeD ? 28 : 0), view, 8)) {
        const p = w.player, h = project(p.x, p.y) ?? { x: rect.width / 2, y: rect.height / 2 };
        const m = edgeMark(h, at ? { x: at.x, y: at.y - (threeD ? 28 : 0) } : { x: h.x + b.x - p.x, y: h.y + b.y - p.y }, view);
        el.hidden = false;
        el.style.transform = `translate(${rect.left + m.x}px, ${rect.top + m.y}px) rotate(${(m.a * 180) / Math.PI}deg)`;
        continue;
      }
      // Over its name plate (3D: 60-72 px above its feet on a phone; 2D: the 56 px sprite at the base zoom).
      // Under the boss frame (a small phone, the bellows high in the room) it comes down to just below the frame, still
      // over the bellows; only with no room at all does it go under its feet, pointing up.
      const y = Math.max(at.y - (threeD ? 98 : 44), top + 30);
      const up = y > at.y - 24;
      el.hidden = false;
      el.style.transform = `translate(${rect.left + at.x}px, ${rect.top + (up ? at.y + 22 : y)}px) rotate(${up ? -90 : 90}deg)`;
    }
  }

  destroy(): void {
    this.lastAt = -Infinity;
    this.shots.length = 0;
    for (const el of this.marks) el.remove();
    this.marks.length = 0;
  }
}

/** The action bar inside the canvas (it runs to the bottom right corner on a phone), or null when it isn't in a corner. */
function barBox(rect: DOMRect): ClearView['bar'] {
  const e = document.getElementById('actionbar');
  const q = e && !e.hidden ? e.getBoundingClientRect() : null;
  return q && q.height ? { left: q.left - rect.left, top: q.top - rect.top } : null;
}

/** Bottom of the top panels (the row, the target frame, the buffs) inside the canvas, as drawGuard keeps clear of. */
function topBand(rect: DOMRect): number {
  let top = 0;
  for (const sel of ['#hud > .row', '#target', '#buffs']) {
    const e = document.querySelector(sel) as HTMLElement | null;
    const q = e && !e.hidden ? e.getBoundingClientRect() : null;
    if (q && q.height) top = Math.max(top, q.bottom - rect.top);
  }
  return top;
}
