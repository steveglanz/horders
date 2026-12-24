import { describe, expect, it } from 'vitest';
import { GUARD_LOB, World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { TWO_FIGHT_TUNE } from '../sim/halls';

// Batch 16 step 5zzzzw (docs/design/fight-danger.md): when the door guard's room has not touched the hero for
// GUARD_LOB.quiet s, one of its foes Lobs at the hero's feet. Standing still costs a share of health; a step costs nothing.
type Opts = { tier?: number; dungeon?: string; keyLevel?: number; seed?: number };

/** Plays to the door guard's room, then stands (or steps off each Lob) there with every other foe's hit switched off. */
function room(o: Opts, step = false, hp = 1): { lobs: number; lost: number } {
  const w = new World({ seed: o.seed ?? 3, dungeon: o.dungeon ?? 'coldmarrow', tier: o.tier ?? 4, cls: 'emberwright', halls: true, heroLevel: 6, ...(o.keyLevel ? { keyLevel: o.keyLevel } : {}) } as never);
  w.player.maxHp = w.player.hp = 1e7;
  const guard = () => w.halls!.packs.find((p) => p.guard)!;
  for (let i = 0; i < 60 * 300 && guard().state !== 'awake' && w.state !== 'ended'; i++) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w, 1));
  }
  expect(guard().state).toBe('awake');
  let lobs = 0, lost = 0;
  w.player.hp = w.player.maxHp * hp;
  const from = w.player.hp;
  for (let i = 0; i < 30 * 12; i++) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    // Frozen far off, so nothing but the Lob can reach the hero; undying, so the room stays awake.
    for (const e of w.enemies) if (e.alive) { e.x = w.player.x + 300; e.y = w.player.y; e.hp = e.maxHp; if (e.castId !== 'emberLob') e.abilityT = 9; }
    const mark = w.telegraphs.find((t) => t.alive);
    // Off the mark, left and right in turn, so the steps never add up to a walk into a wall or a pillar.
    const off = step && mark && Math.hypot(w.player.x - mark.x, w.player.y - mark.y) < mark.r + 30;
    w.step({ x: off ? (lobs % 2 ? -1 : 1) : 0, y: 0 } as never);
    lobs += w.events.filter((ev) => ev.type === 'spitLob').length;
    lost = Math.max(lost, (from - w.player.hp) / w.player.maxHp);
  }
  return { lobs, lost };
}

describe("the door guard's Lob (5zzzzw)", () => {
  it('comes to a hero nothing has touched, and costs one who stands there', () => {
    const r = room({});
    expect(r.lobs).toBeGreaterThanOrEqual(2);
    expect(r.lost).toBeGreaterThan(0.1);
  });
  it('costs nothing to a hero who steps off it', () => {
    const r = room({}, true);
    expect(r.lobs).toBeGreaterThanOrEqual(2);
    expect(r.lost).toBeLessThan(0.02);
  });
  it('spares a hero low on health, tiers past the top one, Keys and places without it', () => {
    expect(room({}, false, GUARD_LOB.spare - 0.1).lobs).toBe(0);
    expect(room({ tier: GUARD_LOB.top + 1 }).lobs).toBe(0);
    expect(room({ tier: GUARD_LOB.top, keyLevel: 2 }).lobs).toBe(0);
    expect(room({ dungeon: 'foundry' }).lobs).toBe(0);
    // The places with it open at tier 3 or later: the Kiln, where a new hero's first delves are, never has it.
    expect(Object.entries(TWO_FIGHT_TUNE).filter(([, t]) => t!.guardLob).map(([k]) => k).sort()).toEqual(['coldmarrow', 'glarewell', 'wrackline']);
  });
});
