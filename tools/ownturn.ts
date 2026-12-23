import type { Input, World } from '../sim/world';

/**
 * Batch 17 step 2b (23 Dec 2026): how often the casual player model misses a Downstroke that is its own turn.
 * The model (reactBot, forget 0.9) treated Cousin Stamp's plate as one more mark and walked past 9 in 10 of its own turns.
 * By hand nobody did: 11 of 11 taken while standing (docs/design/fight-danger.md "Batch 17 step 2b"). Those hands were AI
 * testers, so 0.5 is a guess on the careful side, not a measurement of people. Used by tools/roomfeel.ts.
 */
export const CASUAL_TURN_MISS = 0.5;
/** Seconds from the plate showing to the first step toward it. */
export const CASUAL_TURN_REACT = 1;

/** The model's own dice, 0 to 1, so its misses never touch the run's. */
function dice(a: number, b: number): number {
  let h = (Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/**
 * `drive`, but its own plates (Telegraph.turn = the acting hero) are answered here: a share `miss` is never noticed, the
 * rest are walked to `react` s after they show, each step up to 0.5 rad off. Everything else is still up to `drive`.
 */
export function takesTurns(drive: (w: World) => Input, seed: number, miss = CASUAL_TURN_MISS, react = CASUAL_TURN_REACT): (w: World) => Input {
  return (w) => {
    const plate = w.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3 && t.turn === w.acting);
    if (!plate) return drive(w);
    // Hidden from the model, which would roll its own dice for it.
    plate.alive = false;
    let inp: Input;
    try { inp = drive(w); } finally { plate.alive = true; }
    const p = w.player;
    if (p.hp <= 0 || (p.pressedT ?? 0) > 0 || plate.t < react || dice(seed, Math.round((w.time - plate.t) * 30)) < miss) return inp;
    const dx = plate.x - p.x, dy = plate.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d <= plate.r * 0.5) return { ...inp, x: 0, y: 0 };
    const a = 0.5 * (2 * dice(seed + 99, Math.floor(w.time / 0.4)) - 1), c = Math.cos(a), s = Math.sin(a);
    return { ...inp, x: (dx * c - dy * s) / d, y: (dx * s + dy * c) / d };
  };
}

export interface TurnCount { called: number; took: number; other: number; missed: number; down: number }
export const noTurns = (): TurnCount => ({ called: 0, took: 0, other: 0, missed: 0, down: 0 });

/** Counts hero 0's own plates as they land. Call it before each step; call what it returns after. `down`: missed while down. */
export function countTurns(w: World, n: TurnCount): () => void {
  const plate = w.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3 && t.turn === 0);
  if (!plate) return () => {};
  const pressed = w.heroes.map((_, i) => w.heroData(i).player.pressedT ?? 0), up = w.heroData(0).player.hp > 0;
  return () => {
    if (plate.alive || w.state === 'ended') return;
    n.called++;
    const took = pressed.map((t, i) => (w.heroData(i).player.pressedT ?? 0) > t + 1);
    if (took[0]) n.took++;
    else if (took.includes(true)) n.other++;
    else { n.missed++; if (!up) n.down++; }
  };
}
