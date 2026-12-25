// Batch 20 step 2 (docs/design/loot-chase.md section 54): past the caps a won chest can teach a skill trick, one of ten kinds
// on one of the hero's four skills. Every one works in the sim when worn and only then; a chest never repeats one, never
// offers the same trade twice in a row, and the chest and the Hero tab have the words.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { cueFor } from '../client/audio/cues';
import { chestPick } from '../client/winflow';
import { CHEST_TRICK, CHEST_TRICK_KINDS, chestTrickOf, chestTricksOf, type ChestTrickId } from '../sim/content/chesttricks';
import { ALT_OPTIONS, CLASS_IDS, CLASSES, type AltId } from '../sim/content/classes';
import { GROUP_HOARD, TREASURES } from '../sim/content/items';
import { FUSIONS, type ClassId } from '../sim/content/emberwright';
import { trickFor, trickName, trickShort, trickText } from '../sim/content/tricks';
import { CHARACTER_KEYS, applyRun, toTreasures, type HeroProfile } from '../sim/hero';
import { TRICK_FIND } from '../sim/rival';
import { World, type RunSummary, type SimEvent } from '../sim/world';

type Trick = Extract<SimEvent, { type: 'trick' }>;

/** One press of the trick's skill beside a foe that can't die (or, for Live Wick, one about to), and the world after it. */
function press(cls: ClassId, id: ChestTrickId, worn: boolean, alts: AltId[] = [], mod?: (w: World) => void) {
  const { kind, slot } = chestTrickOf(id)!;
  const w = new World({ seed: 3, cls, trick: worn ? id : undefined, alts, invulnerable: true, tier: 3, unlockLevel: 20 }), p = w.player, said: Trick[] = [];
  const go = (n: number, input = {}) => { for (let k = 0; k < n; k++) { if (w.state === 'draft') w.choose(0); w.talents = {}; w.step([{ x: 0, y: 0, ...input }]); said.push(...w.events.filter((e): e is Trick => e.type === 'trick')); } };
  for (let k = 0; k < 900 && !w.enemies.some((e) => e.alive && e.def.rank === 'normal' && !e.def.stationary); k++) go(1);
  const foe = w.enemies.find((e) => e.alive && e.def.rank === 'normal' && !e.def.stationary)!;
  foe.maxHp = 1e8; foe.hp = kind === 'liveWick' ? 1 : 1e8;
  foe.x = foe.px = p.x + 60; foe.y = foe.py = p.y;
  p.heat = 90; p.cds = p.cds.map(() => 0); p.ward = 0; p.gcd = 0;
  // F stops a cast, so there is one to stop.
  if (slot === 3) { foe.castId = 'x' as never; foe.castT = 1; foe.castName = 'Cast'; foe.interruptible = true; }
  mod?.(w);
  said.length = 0;
  go(1, { cast: slot });
  // Spare Taper shows on the press its second charge pays for.
  if (kind === 'spareTaper') { go(30); p.heat = 90; go(1, { cast: slot }); }
  return { w, p, foe, said, slot, go };
}

describe('every chest trick works on its skill (batch 20 step 2)', () => {
  for (const cls of CLASS_IDS) it(`${cls}: each one plays when its skill is pressed, and only when worn`, () => {
    for (const id of chestTricksOf(cls)) {
      const { kind } = chestTrickOf(id)!;
      const on = press(cls, id, true).said;
      expect(on.length, id).toBeGreaterThan(0);
      for (const e of on) { expect(e.id).toBe(kind); expect(e.r).toBeGreaterThan(0); }
      expect(press(cls, id, false).said.length, id).toBe(0);
    }
  });

  it('and on the ability option that took its slot, except Spare Taper, which needs the class\'s own skill', () => {
    for (const cls of CLASS_IDS) for (const o of ALT_OPTIONS[cls]) for (const id of chestTricksOf(cls).filter((t) => chestTrickOf(t)!.slot === o.slot)) {
      const { kind } = chestTrickOf(id)!;
      if (kind === 'spareTaper') { expect(trickFor(cls, id, [o.id])).toBeUndefined(); continue; }
      expect(trickText(id, cls, [o.id])).toContain(o.def.name);
      // Live Wick needs the option to kill on the spot, which not every one does.
      if (kind !== 'liveWick') expect(press(cls, id, true, [o.id]).said.length, `${id} on ${o.id}`).toBeGreaterThan(0);
    }
  });

  it('each does what it says', () => {
    const lent = press('emberwright', 'lentHeat:0', true);
    expect(lent.w.abilityCost(3)).toBe(0);
    expect(lent.w.abilityCost(0)).toBeGreaterThan(0);
    const quick = press('emberwright', 'quickDraught:0', true, [], (w) => { w.player.cds[1] = 5; });
    expect(quick.p.cds[1]).toBeLessThan(5 - CHEST_TRICK.draught + 0.01);
    expect(press('emberwright', 'slipCoat:1', true).p.ward).toBeGreaterThan(press('emberwright', 'slipCoat:1', false).p.ward);
    expect(press('bulwark', 'kilnThump:2', true).foe.stunT).toBeGreaterThan(0.5);
    const fast = press('emberwright', 'fastBellows:0', true), slow = press('emberwright', 'fastBellows:0', false);
    expect(slow.w.volleyCooldown / fast.w.volleyCooldown).toBeCloseTo(1 + CHEST_TRICK.bellows, 5);
    const wick = press('bulwark', 'liveWick:0', true), plain = press('bulwark', 'liveWick:0', false);
    expect(wick.p.cds[0]).toBeLessThan(plain.p.cds[0] * 0.6);
  });

  it('has a name, a line that names the skill, and a sound', () => {
    for (const cls of CLASS_IDS) for (const id of chestTricksOf(cls)) {
      const { kind, slot } = chestTrickOf(id)!;
      expect(trickText(id, cls)).toContain(CLASSES[cls].abilities[slot].name);
      expect(trickShort(id, cls).length).toBeLessThan(75);
      expect(trickName(id)).toMatch(/^[A-Z][a-z]+ ?[A-Z]?[a-z]*$/);
      expect(cueFor({ type: 'trick', id: kind, hero: 0, x: 0, y: 0, angle: 0, r: 1 }, { cls, acting: 0 })).toBeTruthy();
    }
  });
});

const raw = readFileSync('tools/heroes/hero-h15-rings.json', 'utf8');
const hero = (): HeroProfile => { const h = toTreasures(JSON.parse(raw)); const [a, b] = FUSIONS[h.cls ?? 'emberwright']; h.tricks = { known: [a, b], on: a }; return h; };
const won = (more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier: 15, time: 200, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'wrackline', keyLevel: 60, ...more });

describe('a won chest past the caps teaches them (batch 20 step 2)', () => {
  it('about one chest in four, ten different kinds first, never one twice, and then no more', () => {
    const h = hero(), all = chestTricksOf(h.cls ?? 'emberwright'), got: ChestTrickId[] = [];
    let at50 = 0;
    for (let k = 0; k < 220; k++) {
      const on = h.tricks!.on, r = applyRun(h, k * 7919 + 5, won(), false);
      if (r.trick) { got.push(r.trick); expect(r.rival).toBeUndefined(); }
      expect(h.tricks!.on).toBe(on);
      if (k === 49) at50 = got.length;
    }
    expect(at50).toBeGreaterThanOrEqual(10);
    expect(at50).toBeLessThanOrEqual(18);
    expect(new Set(got.slice(0, CHEST_TRICK_KINDS.length).map((id) => chestTrickOf(id)!.kind)).size).toBe(CHEST_TRICK_KINDS.length);
    expect([...got].sort()).toEqual([...all].sort());
  });

  it('never more than TRICK_FIND.dry chests without one while some are left', () => {
    const h = hero();
    let dry = 0;
    for (let k = 0; k < 60; k++) { dry = applyRun(h, k * 104729 + 3, won(), false).trick ? 0 : dry + 1; expect(dry).toBeLessThanOrEqual(TRICK_FIND.dry); }
  });

  it('teaches none before both of the class\'s own are known, on a loss, or before the caps', () => {
    const a = hero(); a.tricks!.known.pop();
    const b = hero(); delete b.tricks;
    for (let k = 0; k < 20; k++) {
      expect(applyRun(b, k * 7919 + 5, won({ keyLevel: undefined }), false).trick).toBeUndefined();
      expect(applyRun(hero(), k * 7919 + 5, won({ victory: false }), false).trick).toBeUndefined();
    }
    expect(applyRun(a, 5, won({ keyLevel: undefined }), false).trick).toBeUndefined();
  });

  it('a trade never comes back in the next chest that offers one', () => {
    const h = hero();
    h.tricks!.known.push(...chestTricksOf(h.cls ?? 'emberwright'));
    let last = '', seen = 0;
    for (let k = 0; k < 60; k++) {
      const id = applyRun(h, k * 7919 + 5, won(), false).rival, it = h.inventory.find((i) => i.id === id);
      if (!it) continue;
      const key = `${it.slot}:${it.treasure ?? ''}`;
      expect(key).not.toBe(last);
      last = key; seen++;
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('a trade says what its new effect does, and never offers a group place\'s Treasure', () => {
    let said = 0;
    const h = hero(); h.tricks!.known.push(...chestTricksOf('emberwright'));
    for (let k = 0; k < 60; k++) {
      const r = applyRun(h, k * 7919 + 5, won(), false), it = h.inventory.find((i) => i.id === r.rival);
      if (!it) continue;
      if (it.treasure) expect(GROUP_HOARD).not.toContain(TREASURES[it.treasure].place);
      const p = chestPick(r, h);
      if (p.swapId && it.ringFx) { expect(p.up).not.toMatch(/a new effect/); said++; }
    }
    expect(said).toBeGreaterThan(0);
  });

  it('belongs to the class that learned it', () => { for (const k of ['tricks', 'trickDry', 'rivalWas']) expect(CHARACTER_KEYS).toContain(k); });

  it('leads its chest, with a button of its own unless a better piece waits', () => {
    let led = 0;
    for (let k = 0; k < 60; k++) {
      const h = hero(), r = applyRun(h, k * 7919 + 5, won(), false);
      if (!r.trick) continue;
      const p = chestPick(r, h);
      expect(p.heading).toBe('SKILL TRICK');
      expect(p.trick).toBe(r.trick);
      expect(p.name).toBe(trickName(r.trick));
      expect(p.swapId).toBeUndefined();
      led++;
    }
    expect(led).toBeGreaterThan(3);
  });
});
