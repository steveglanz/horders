// Top ten step 2 (docs/design/fusions.md): Fusions. Two Sparks held -> a Fusion card first in the draft.
import { describe, expect, it } from 'vitest';
import { World } from '../sim/world';
import { BOT_PRIORITY, botChoose } from '../sim/bot';
import { FUSION, FUSIONS, SPARKS, TALENTS, TalentId, fusesWith, isChangeSpark } from '../sim/content/emberwright';
import type { ClassId } from '../sim/content/emberwright';

type Inner = {
  talents: Partial<Record<TalentId, number>>;
  spawn(kind: string, x: number, y: number): number;
  rebuildHash(): void;
  flameWave(): void;
  blink(input: { x: number; y: number }): void;
  execution(): void;
  rendingDash(): void;
};

function world(cls: ClassId): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls, tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  return { w, inner: w as unknown as Inner };
}

const ALL: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

describe('Fusions (top ten step 2)', () => {
  it('two per free class, each one plain Spark + one play-changer of its class, in one branch, all in BOT_PRIORITY', () => {
    expect(FUSIONS.emberwright).toHaveLength(2);
    expect(FUSIONS.duskblade).toHaveLength(2);
    const parts = new Set<string>();
    for (const cls of ALL) {
      for (const f of FUSIONS[cls]) {
        const d = TALENTS[f];
        expect(d.cls).toBe(cls);
        expect(d.maxRank).toBe(1);
        expect(d.capstone).toBeFalsy();
        expect(BOT_PRIORITY).toContain(f);
        const [a, b] = d.fusion!;
        expect(SPARKS[cls].plain).toContain(a);
        expect(SPARKS[cls].change).toContain(b);
        expect(isChangeSpark(f)).toBe(false);
        expect(TALENTS[a].branch).toBe(d.branch);
        expect(TALENTS[b].branch).toBe(d.branch);
        // No Spark is half of two Fusions (keeps "Fuses with X" one name).
        expect(parts.has(a) || parts.has(b)).toBe(false);
        parts.add(a); parts.add(b);
        expect(fusesWith(a)).toEqual([{ fusion: f, other: b }]);
        expect(fusesWith(b)).toEqual([{ fusion: f, other: a }]);
      }
    }
  });

  it('the draft offers a Fusion first once both parts are held, never before, never twice', () => {
    for (const cls of ['emberwright', 'duskblade'] as ClassId[]) {
      for (const f of FUSIONS[cls]) {
        const [a, b] = TALENTS[f].fusion!;
        const { w, inner } = world(cls);
        inner.talents = { [a]: 1 };
        expect(w.rollDraft().map((o) => o.id)).not.toContain(f);
        inner.talents = { [b]: 1 };
        expect(w.rollDraft().map((o) => o.id)).not.toContain(f);
        inner.talents = { [a]: 1, [b]: 1 };
        const ids = w.rollDraft().map((o) => o.id);
        expect(ids[0]).toBe(f);
        expect(new Set(ids).size).toBe(3);
        w.choices = w.rollDraft();
        expect(botChoose(w)).toBe(0);
        inner.talents = { [a]: 1, [b]: 1, [f]: 1 };
        expect(w.rollDraft().map((o) => o.id)).not.toContain(f);
      }
    }
  });

  it('Brush Fire: Flame Wave sets a foe burning, and a foe already burning bursts onto its neighbour', () => {
    const { w, inner } = world('emberwright');
    inner.talents = { searingBurn: 1, conflagration: 1, brushFire: 1 };
    const p = w.player;
    const t = w.enemies[inner.spawn('cinderBrute', p.x + 120, p.y)];
    inner.rebuildHash();
    inner.flameWave();
    expect(t.burnT).toBeGreaterThan(0);
    // Second wave: t was burning, so the foe beside it (outside the cone) takes the burst.
    const side = w.enemies[inner.spawn('cinderBrute', p.x + 120, p.y + FUSION.burstR - 20)];
    side.x = t.x + 10; side.y = t.y + FUSION.burstR - 10;
    const before = side.hp;
    inner.rebuildHash();
    p.cds[0] = 0;
    inner.flameWave();
    expect(before - side.hp).toBeGreaterThan(0);
  });

  it('Poker Step: Blink hits foes on its path and fires the Long Poker at once', () => {
    const { w, inner } = world('emberwright');
    inner.talents = { quickcast: 1, phoenixLance: 1, pokerStep: 1 };
    const p = w.player;
    w.player.lanceT = 2;
    const e = w.enemies[inner.spawn('cinderBrute', p.x + 85, p.y)];
    const before = e.hp;
    inner.rebuildHash();
    inner.blink({ x: 1, y: 0 });
    expect(before - e.hp).toBeGreaterThan(0);
    expect(w.player.lanceT).toBe(0);
  });

  it('Red Spill: Execution spills a bleed onto a foe near its target', () => {
    const { w, inner } = world('duskblade');
    inner.talents = { serratedEdge: 2, crimsonTide: 1, redSpill: 1 };
    const p = w.player;
    const t = inner.spawn('husk', p.x + 50, p.y);
    const n = w.enemies[inner.spawn('cinderBrute', p.x + 50, p.y + FUSION.spillR - 30)];
    void t;
    inner.rebuildHash();
    inner.execution();
    expect(n.burnT).toBeGreaterThan(0);
  });

  it('Shear Spin: the swing after Rending Dash is a spin', () => {
    const { w, inner } = world('duskblade');
    inner.talents = { quickBlades: 1, bladeStorm: 1, shearSpin: 1 };
    const p = w.player;
    inner.spawn('cinderBrute', p.x + 200, p.y);
    inner.rebuildHash();
    p.swings = 1;
    inner.rendingDash();
    expect((p.swings + 1) % 4).toBe(0);
  });
});
