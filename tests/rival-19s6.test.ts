// Batch 19 step 6 (docs/design/loot-chase.md section 51): past the caps a won delve's chest brings one piece that is a real
// question for a worn one, and what is weaker than the worn pieces breaks down for its embers.
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { applyRun, equip, equipBest, equippedItems, gearPower, heroScore, toTreasures, wearVerdict, type HeroProfile } from '../sim/hero';
import { RIVAL } from '../sim/rival';
import { chestPick, moreLine } from '../client/winflow';
import type { RunSummary } from '../sim/world';

const raw = readFileSync('tools/heroes/hero-h15-rings.json', 'utf8');
const hero = (): HeroProfile => toTreasures(JSON.parse(raw));
const won = (more: Partial<RunSummary> = {}): RunSummary =>
  ({ victory: true, tier: 15, time: 200, kills: 200, level: 15, damageDealt: 50000, talents: {}, fightsCleared: 3, dungeon: 'wrackline', ...more });
const key = { keyLevel: 60 };
const wins = (n: number, s: Partial<RunSummary>) => Array.from({ length: n }, (_, k) => { const h = hero(); return { h, r: applyRun(h, k * 7919 + 5, won(s), false) }; });

describe('a chest past the caps holds a real question (batch 19 step 6)', () => {
  it('most Key wins bring a piece at the worn level that is better or a trade', () => {
    const all = wins(30, key);
    const got = all.filter((x) => x.r.rival);
    expect(got.length).toBeGreaterThan(20);
    for (const { h, r } of got) {
      const it = h.inventory.find((i) => i.id === r.rival)!;
      const cur = equippedItems(h).find((i) => i.slot === it.slot)!;
      expect(['better', 'trade']).toContain(wearVerdict(h, it).kind);
      expect(it.ilvl).toBe(cur.ilvl);
      expect(r.items).toContain(it);
      expect(r.chest!.items).toContain(it);
    }
  });

  it('wearing it raises the slot no further than the piece itself, and is as strong within RIVAL.near', () => {
    for (const { h, r } of wins(10, key)) {
      if (!r.rival) continue;
      const it = h.inventory.find((i) => i.id === r.rival)!, cur = equippedItems(h).find((i) => i.slot === it.slot)!;
      const at = it.ilvl, was = heroScore(h, cur);
      equip(h, it.id);
      expect(it.ilvl).toBe(at);
      expect(heroScore(h, it)).toBeGreaterThanOrEqual(was * (1 - RIVAL.near) - 1e-6);
    }
  });

  it('goes on for a hero who takes every trade: 40 Key wins later there is still one most wins', () => {
    const h = hero();
    let late = 0;
    for (let k = 0; k < 60; k++) {
      const r = applyRun(h, k * 7919 + 5, won(key), false);
      if (!r.rival) continue;
      equip(h, r.rival);
      if (k >= 40) late++;
    }
    expect(late).toBeGreaterThan(10);
  });

  it('Equip best never puts a trade on', () => {
    for (const { h, r } of wins(10, key)) if (r.rival && wearVerdict(h, h.inventory.find((i) => i.id === r.rival)!).kind === 'trade') expect(equipBest(h).items.map((i) => i.id)).not.toContain(r.rival);
  });

  it('nothing weaker than the worn piece is left in the bags, and its embers are paid', () => {
    for (const { h, r } of [...wins(10, key), ...wins(10, {})]) {
      for (const it of r.items) if (!it.treasure) expect(['better', 'trade']).toContain(wearVerdict(h, it).kind);
      if (r.broke) expect(r.embersGained!).toBeGreaterThanOrEqual(r.broke.embers);
    }
  });

  it('never touches what is worn', () => {
    for (const { h, r } of wins(10, {})) {
      const b = gearPower(hero(), equippedItems(hero())), a = gearPower(h, equippedItems(h));
      expect(a).toEqual(b);
      expect(r.rival === undefined || !Object.values(h.equipped).includes(r.rival)).toBe(true);
    }
  });

  it('a Wooden chest, a loss, a Quick Delve and a hero below the caps have none', () => {
    for (const { r } of wins(20, {})) if (r.chest!.kind === 'wooden') expect(r.rival).toBeUndefined();
    for (const s of [{ victory: false }, { bounty: 5 }]) for (const { r } of wins(10, s)) expect([r.rival, r.broke]).toEqual([undefined, undefined]);
    const h = hero();
    h.maxTier = 15;
    for (let k = 0; k < 10; k++) { const c = structuredClone(h), r = applyRun(c, k + 1, won({ tier: 14 }), false); expect([r.rival, r.broke]).toEqual([undefined, undefined]); }
  });

  it('a lower picked Key has one less often', () => {
    const n = (keyLevel: number) => wins(40, { keyLevel }).filter((x) => x.r.rival).length;
    expect(n(5)).toBeLessThan(n(60) / 2);
  });

  it('is the same for the same seed', () => {
    const [a, b] = [wins(3, key), wins(3, key)];
    expect(a.map((x) => x.r.items)).toEqual(b.map((x) => x.r.items));
  });

  it('the chest leads with the trade, offers it, and says what broke down', () => {
    let trades = 0;
    for (const { h, r } of wins(30, key)) {
      const p = chestPick(r, h);
      if (r.broke) expect(moreLine(p)).toContain('broke down for');
      const it = h.inventory.find((i) => i.id === r.rival);
      const raised = (r.treasures ?? []).some((n) => n.roll || n.rarity || n.embers === undefined);
      if (!it || raised || wearVerdict(h, it).kind !== 'trade' || p.wear) continue;
      trades++;
      expect(p.swapId).toBe(it.id);
      expect(p.name).toBe(it.name);
      expect(p.up).toMatch(/(^|\n)A trade for /);
    }
    expect(trades).toBeGreaterThan(10);
  });
});
