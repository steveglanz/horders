// The heroes' own moves (client/hd2d/heromoves.ts, tools/kit/heromoves.py): every button of the classes that have them
// has a frame set, and every ability option says which move it plays.
import { describe, expect, it } from 'vitest';
import { ALT_MOVE, MOVE_OF, MOVE_S } from '../client/hd2d/moves';
import { BW_MOVES, DB_MOVES, LU_MOVES, SB_MOVES } from '../client/hd2d/heromoves';
import { BW_KIT, DB_KIT, LU_KIT, SB_KIT } from '../client/hd2d/kitkiln';
import { ALT_OPTIONS } from '../sim/content/classes';

describe('hero moves', () => {
  it.each([['Bulwark', BW_MOVES, BW_KIT], ['Cutwick', DB_MOVES, DB_KIT], ['Slagbinder', SB_MOVES, SB_KIT], ['Lumen', LU_MOVES, LU_KIT]] as const)('%s: a drawn roll on the same canvas as its walk', (_n, moves, kit) => {
    expect([moves.w, moves.h]).toEqual([kit.w, kit.h]);
    for (let i = 0; i < 6; i++) expect(moves.frames[`roll${i}`]).toBeTruthy();
    expect(new Set(Object.values(moves.frames)).size).toBeGreaterThan(5);
  });
  it.each([['Bulwark', BW_MOVES], ['Cutwick', DB_MOVES], ['Slagbinder', SB_MOVES]] as const)('%s: a move for each of the four buttons', (_n, moves) => {
    for (const m of MOVE_OF) { expect(MOVE_S[m]).toBeGreaterThan(0); for (const i of [0, 1, 2]) expect(moves.frames[m + i]).toBeTruthy(); }
  });
  it('every ability option of those classes names its move, in its own slot', () => {
    for (const cls of ['bulwark', 'duskblade', 'slagbinder'] as const) for (const o of ALT_OPTIONS[cls]) {
      expect(ALT_MOVE[o.id]?.[0], o.id).toBe(o.slot);
      expect(['', ...MOVE_OF]).toContain(ALT_MOVE[o.id][1]);
    }
  });
});
