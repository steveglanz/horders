/**
 * Batch 8 fix 9a (panel 16 Dec, 2 of 3 testers): in the Kiln Mother's kiln stage (stage 2) her bar holds whatever you
 * hit her with, and the only cue was the small gold "In the kiln: break the bellows" in her header. Two client-only
 * cues, sim unchanged:
 *  - a hero's blow that reaches her floats "No effect: break the bellows" over your hero, at most once a second;
 *  - each live bellows wears the door guard's gold chevron (#hallsGuard's look, client/hallsview.ts drawGuard) until
 *    it breaks.
 * The sim drops a hit on her in stage 2 without an event (World.damageEnemy), so the client reads the blows' own
 * events (swing, ability, lob, cannon, mote) and the hero shots (orbs) that end on her.
 */
import type { SimEvent, World } from '../sim/world';

export const KILN_HINT = {
  text: 'No effect: break the bellows',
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
    const top = topBand(rect);
    for (let k = 0; k < this.marks.length; k++) {
      const el = this.marks[k], b = live[k];
      const at = b ? project(b.x, b.y) : null;
      if (!at || at.x < 20 || at.x > rect.width - 20 || at.y > rect.height - 10) { el.hidden = true; continue; }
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
