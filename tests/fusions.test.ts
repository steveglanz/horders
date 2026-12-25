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
  charge(): void;
  shieldSlam(): void;
  bastion(): void;
  radiantBurst(): void;
  chargedShot(c: number): void;
  moltenPlating(): void;
  sunbeam(): void;
};

function world(cls: ClassId): { w: World; inner: Inner } {
  const w = new World({ seed: 5, cls, tier: 4, omens: [] });
  for (const e of w.enemies) e.alive = false;
  return { w, inner: w as unknown as Inner };
}

const ALL: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];

describe('Fusions (top ten step 2)', () => {
  it('two per class, each one plain Spark + one play-changer of its class, in one branch, all in BOT_PRIORITY', () => {
    for (const cls of ALL) expect(FUSIONS[cls]).toHaveLength(2);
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
    for (const cls of ALL) {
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

  it('a Spark that completes a Fusion becomes it in the same deal, except in the opening', () => {
    for (const cls of ALL) for (const f of FUSIONS[cls]) for (const opening of [false, true]) {
      const [a, b] = TALENTS[f].fusion!;
      const { w, inner } = world(cls);
      (w as { firstDelve: boolean }).firstDelve = opening;
      const other = SPARKS[cls].plain.filter((id) => id !== a).slice(0, 2);
      inner.talents = { [b]: 1 };
      w.player.pendingLevels = 3;
      w.player.dealTakes = 3;
      w.choices = [other[0], a, other[1]].map((id) => ({ id, nextRank: 1 }));
      w.state = 'draft';
      w.choose(1);
      expect(w.choices.map((c) => c.id)).toEqual([other[0], opening ? a : f, other[1]]);
      if (opening) continue;
      w.choose(1);
      expect(w.talents[f]).toBe(1);
      expect(w.choices.map((c) => c.id)).toEqual(other);
    }
  });

  it('on the spot is for real heroes: a Fill bot ranks its Spark up and waits for the next deal', () => {
    const w = new World({ seed: 5, cls: 'lumen', tier: 4, omens: [], party: [{ cls: 'emberwright', name: 'a' }, { cls: 'emberwright', name: 'b' }], partySize: 3, fillBots: 1 } as never);
    for (const h of [1, 2]) {
      w.use(h);
      (w as unknown as Inner).talents = { phoenixLance: 1 };
      w.player.pendingLevels = 2;
      w.player.dealTakes = 2;
      w.choices = [{ id: 'quickcast', nextRank: 1 }, { id: 'mend', nextRank: 1 }];
    }
    w.use(0);
    w.state = 'draft';
    w.choose(0, 1);
    w.choose(0, 2);
    expect(w.choicesOf(1)[0]).toEqual({ id: 'pokerStep', nextRank: 1 });
    expect(w.choicesOf(2)[0]).toEqual({ id: 'quickcast', nextRank: 2 });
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

  // Top ten step 3: Bulwark, Lumen, Slagbinder.
  it('Rim Rush: Charge readies Rim Smash, and the next one hits twice as hard', () => {
    const hit = (rush: boolean): number => {
      const { w, inner } = world('bulwark');
      inner.talents = rush ? { momentum: 1, shieldWake: 1, rimRush: 1 } : { momentum: 1, shieldWake: 1 };
      const p = w.player;
      const e = w.enemies[inner.spawn('cinderBrute', p.x + 150, p.y)];
      e.maxHp = e.hp = 1e6;
      inner.rebuildHash();
      p.cds[0] = 3;
      inner.charge();
      if (rush) expect(p.cds[0]).toBe(0);
      inner.rebuildHash();
      const before = e.hp;
      inner.shieldSlam();
      return before - e.hp;
    };
    expect(hit(true)).toBeCloseTo(hit(false) * FUSION.rushMult, 3);
  });

  it('Spike Bloom: raising Anvil Skin hurts every foe close by', () => {
    const { w, inner } = world('bulwark');
    inner.talents = { spikedShield: 2, thornwall: 1, spikeBloom: 1 };
    const p = w.player;
    const e = w.enemies[inner.spawn('cinderBrute', p.x + 100, p.y)];
    e.maxHp = e.hp = 1e6;
    inner.rebuildHash();
    inner.bastion();
    expect(1e6 - e.hp).toBeGreaterThan(0);
  });

  it('Noon Flash: Radiant Burst also fires the sunbeam', () => {
    const shots = (on: boolean): number => {
      const { w, inner } = world('lumen');
      inner.talents = on ? { searingRadiance: 1, noon: 1, noonFlash: 1 } : { searingRadiance: 1, noon: 1 };
      const p = w.player;
      const e = w.enemies[inner.spawn('cinderBrute', p.x + 300, p.y)];
      e.maxHp = e.hp = 1e6;
      inner.rebuildHash();
      inner.radiantBurst();
      return 1e6 - e.hp;
    };
    expect(shots(false)).toBe(0);
    expect(shots(true)).toBeGreaterThan(0);
  });

  it('Lamp Walk: Radiant Burst moves a standing Sanctuary under the Lumen', () => {
    const { w, inner } = world('lumen');
    inner.talents = { aegisOfLight: 1, haven: 1, lampWalk: 1 };
    const p = w.player;
    p.sanctT = 4; p.sanctX = p.x - 400; p.sanctY = p.y;
    inner.rebuildHash();
    inner.radiantBurst();
    expect(p.sanctX).toBe(p.x);
    expect(p.sanctY).toBe(p.y);
  });

  it('Crack Line: a half-charged shot leaves the foes it passes Brittle', () => {
    for (const [c, want] of [[0.3, false], [0.6, true]] as [number, boolean][]) {
      const { w, inner } = world('slagbinder');
      inner.talents = { heavyLob: 1, shatterpoint: 1, crackLine: 1 };
      const p = w.player;
      const a = w.enemies[inner.spawn('cinderBrute', p.x + 150, p.y)];
      const b = w.enemies[inner.spawn('cinderBrute', p.x + 300, p.y)];
      a.maxHp = a.hp = b.maxHp = b.hp = 1e6;
      inner.rebuildHash();
      inner.chargedShot(c);
      expect((a.brittleUntil ?? 0) > w.time).toBe(want);
      expect((b.brittleUntil ?? 0) > w.time).toBe(want);
    }
  });

  it('Hot Coat: Molten Plating fires a full charged shot', () => {
    const dealt = (on: boolean): number => {
      const { w, inner } = world('slagbinder');
      inner.talents = on ? { quickset: 1, twinPour: 1, hotCoat: 1 } : { quickset: 1, twinPour: 1 };
      const p = w.player;
      const e = w.enemies[inner.spawn('cinderBrute', p.x + 200, p.y)];
      e.maxHp = e.hp = 1e6;
      inner.rebuildHash();
      inner.moltenPlating();
      return 1e6 - e.hp;
    };
    expect(dealt(false)).toBe(0);
    expect(dealt(true)).toBeGreaterThan(0);
  });
});
