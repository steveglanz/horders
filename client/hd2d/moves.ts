/**
 * A hero's own move per ability button (heromoves.ts, 23 Dec 2026: every button used to replay the basic swing on the
 * Bulwark, Cutwick and Slagbinder). MOVE_OF[slot] names the frames (q0.., e0.., r0.., f0..), MOVE_S how long they take.
 * An ability option (ALT_OPTIONS in sim/content/classes.ts) sits in the same slot, so it names the move that fits it, or
 * '' for the basic swing. A set without the frames (the Emberwright, the Lumen) keeps its cast.
 */
export const MOVE_OF = ['q', 'e', 'r', 'f'];
export const MOVE_S: Record<string, number> = { q: 0.4, e: 0.32, r: 0.5, f: 0.36 };
export const ALT_MOVE: Record<string, [slot: number, move: string]> = {
  clout: [0, 'q'], gather: [1, 'r'], muster: [2, 'r'], hamstring: [0, ''], quicken: [1, ''], wideCut: [2, ''],
  slagSpray: [0, ''], cinderSump: [1, 'f'], slagMortar: [2, 'q'],
};
