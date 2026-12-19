import { describe, expect, it } from 'vitest';
import { World, TICK } from '../sim/world';
import { blowLine } from '../sim/mastery';
import { downTitle } from '../client/downline';

type Inner = {
  spawn(kind: string, x: number, y: number): number;
  addTelegraph(shape: 'circle' | 'cone', x: number, y: number, r: number, angle: number, arc: number, dur: number, dmg: number, kind?: 'hit' | 'soak' | 'bloom', owner?: number, cause?: string): void;
  startCast(i: number, id: string, name: string, dur: number, interruptible: boolean): boolean;
  finishCast(i: number): void;
};

/** An empty Kiln room with one foe of `kind` beside the hero, so only the test's own marks land. */
function room(kind: string): { w: World; inner: Inner; i: number } {
  const w = new World({ seed: 3, omens: [], cls: 'emberwright', unlockLevel: 10 });
  for (const e of w.enemies) e.alive = false;
  const inner = w as unknown as Inner;
  return { w, inner, i: inner.spawn(kind, w.player.x + 150, w.player.y) };
}

const land = (w: World, s: number) => { for (let k = 0; k < Math.ceil(s / TICK); k++) w.step({ x: 0, y: 0 }); };

describe('batch 16 step 5c: the blow that felled you, by its attack name', () => {
  it('a mark drawn while a foe casts keeps the cast name, also once the cast ends and lets go of it', () => {
    const { w, inner, i } = room('cinderBrute');
    const p = w.player;
    inner.startCast(i, 'test', 'Ground Pound', 5, false);
    inner.addTelegraph('circle', p.x, p.y, 60, 0, 0, 0.5, 5, 'hit', i);
    inner.finishCast(i);
    land(w, 0.6);
    expect(p.lastHurtBy).toBe(w.enemies[i].def.name);
    expect(p.lastBlow).toBe('Ground Pound');
  });

  it('a mark drawn as a cast finishes, with no owner but the caster as its cause, keeps the cast name', () => {
    const { w, inner, i } = room('cinderBrute');
    const p = w.player;
    const name = w.enemies[i].def.name;
    // finishCast's own moves draw inside it: a mark made from there is named for the cast (World.castBlow).
    const was = (inner as unknown as { finishCastBody(i: number): void }).finishCastBody;
    (inner as unknown as { finishCastBody(i: number): void }).finishCastBody = function (this: Inner) { this.addTelegraph('circle', p.x, p.y, 60, 0, 0, 0.5, 5, 'hit', -1, name); };
    inner.startCast(i, 'test', 'Kiln Draw', 5, false);
    inner.finishCast(i);
    (inner as unknown as { finishCastBody: typeof was }).finishCastBody = was;
    land(w, 0.6);
    expect(p.lastBlow).toBe('Kiln Draw');
  });

  it('a hazard or an unnamed mark has no blow name: the line names what drew it', () => {
    const { w, inner } = room('cinderBrute');
    const p = w.player;
    inner.addTelegraph('circle', p.x, p.y, 60, 0, 0, 0.5, 5, 'hit', -1, 'a cave-in');
    land(w, 0.6);
    expect(p.lastHurtBy).toBe('a cave-in');
    expect(p.lastBlow).toBe('');
    expect(downTitle(p)).toBe('Felled by a cave-in');
  });

  it('words: the attack, with the foe when it fits the short line', () => {
    // "Felled by Ground Pound (Morrowfang)" is 35 letters, one past the short line: the attack alone.
    expect(blowLine('Morrowfang, Firebox', 'Ground Pound')).toBe('Felled by Ground Pound');
    expect(blowLine('The Kiln Mother', 'Short Draw')).toBe('Felled by Short Draw');
    expect(blowLine('Hound', 'Snap')).toBe('Felled by Snap (Hound)');
    expect(blowLine('Hound', '')).toBe(blowLine('Hound'));
    expect(blowLine('Split Flame', 'Split Flame')).toBe(blowLine('Split Flame'));
    for (const [c, b] of [['Smolderhusk, the Kiln Mother', 'Molten Cataclysm'], ['The Iron Uncle', 'Hammer Sweep']]) expect(blowLine(c, b).length).toBeLessThanOrEqual(34);
    expect(downTitle({})).toBe("You're down");
  });
});
