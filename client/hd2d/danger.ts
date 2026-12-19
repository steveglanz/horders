import { SIM, swingReachFor } from './simconsts';

/** A hero's spot (sim px). */
type Pt = { x: number; y: number };
type SwingFoe = { alive: boolean; kind?: string; x: number; y: number; swingT: number; swingA: number; def: { radius: number; rank: string } };
type Mark = { alive: boolean; shape: 'circle' | 'cone'; kind: string; x: number; y: number; r: number; angle: number; arc: number; t: number; dur: number; dmg: number };

/** The hero's radius in the sim (PLAYER_RADIUS, sim/world.ts). */
const HERO_R = 12;

const turn = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/**
 * Danger under your hero (phones, 28 Nov 2026): how near the nearest hit that will land on this spot is, 0 (none) to 1
 * (landing now). It counts a foe's swing whose wedge covers the spot (World.runSwing: within reach and inside the arc)
 * and any hit mark the spot is inside (World.insideFor; a soak circle is not a hit). The 3D view and the 2D look draw
 * it as a red ring closing in on your green one, since on a phone your own hero covers a small foe's wedge (it is
 * drawn over foes) and a raid boss's big hits need a "you are in it" you can't miss.
 */
export function dangerAt(p: Pt, foes: readonly SwingFoe[], marks: readonly Mark[]): number {
  let best = 0;
  for (const e of foes) {
    if (!e.alive || e.swingT <= 0) continue;
    const reach = e.def.radius + HERO_R + swingReachFor(e.kind), dx = p.x - e.x, dy = p.y - e.y;
    if (dx * dx + dy * dy > reach * reach || Math.abs(turn(Math.atan2(dy, dx) - e.swingA)) > SIM.swingArc / 2) continue;
    const wind = e.def.rank === 'boss' ? SIM.swingBossWind : SIM.swingWind;
    best = Math.max(best, Math.min(1, Math.max(0.05, 1 - e.swingT / wind)));
  }
  for (const g of marks) {
    if (!g.alive || g.kind === 'soak' || g.dmg <= 0) continue;
    const dd = (p.x - g.x) ** 2 + (p.y - g.y) ** 2;
    if (g.shape === 'circle' ? dd > (g.r + HERO_R * 0.5) ** 2 : dd > g.r * g.r || Math.abs(turn(Math.atan2(p.y - g.y, p.x - g.x) - g.angle)) > g.arc / 2) continue;
    best = Math.max(best, Math.min(1, Math.max(0.05, g.t / Math.max(0.01, g.dur))));
  }
  return best;
}
