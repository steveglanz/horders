/**
 * Batch 16 step 5h: the Hero tab's stat sheet (sim/statsheet.ts) says what the fight reads. Every real hero file we hold
 * starts a solo Kiln delve, and the sheet's health, crit chance, move speed, damage and (Emberwright) attack speed match
 * the sim's own numbers at the run's first tick (Run level 1, no Sparks, no Relic, no Grit).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadHero } from '../client/save';
import { equippedItems, HeroProfile, newHero } from '../sim/hero';
import { CLASSES } from '../sim/content/classes';
import { World } from '../sim/world';
import { critMult, heroSheet, SHEET_FOOT } from '../sim/statsheet';

const KEY = 'horders.hero.v1';
const DIR = join(__dirname, 'fixtures', 'real-saves');
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();

let store: Record<string, string>;
beforeEach(() => {
  store = {};
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const load = (f: string): HeroProfile => { store[KEY] = readFileSync(join(DIR, f), 'utf8'); return loadHero(); };
const get = (h: HeroProfile, id: string) => heroSheet(h).find((r) => r.id === id)!;

describe('stat sheet (batch 16 step 5h)', () => {
  it('a new hero reads the class base and no bonuses', () => {
    const h = newHero();
    const rows = heroSheet(h);
    expect(rows.map((r) => r.name)).toEqual(['Health', 'Damage per hit', 'Attack speed', 'Crit chance', 'Move speed', 'Pickup range']);
    expect(get(h, 'health').total).toBe(String(CLASSES.emberwright.baseHp));
    expect(get(h, 'crit').total).toBe('5.0%');
    expect(get(h, 'damage').total).toBe('+0.0%');
    // Zero parts are left out; the class and base parts always show.
    expect(get(h, 'health').parts.map((p) => p.from)).toEqual(['Class']);
    expect(get(h, 'damage').parts).toEqual([]);
    expect(SHEET_FOOT).toMatch(/Run level/);
  });

  for (const f of FILES) {
    it(`${f}: the sheet matches the fight`, () => {
      const h = load(f);
      const cls = h.cls ?? 'emberwright';
      const w = new World({ seed: 1, dungeon: 'kiln', tier: 1, omens: [], cls, gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId });
      const hp = get(h, 'health');
      expect(hp.value, 'health').toBe(w.player.maxHp);
      expect(hp.parts.reduce((a, p) => a + p.value, 0), 'health parts add up').toBe(hp.value);
      expect(get(h, 'crit').value / 100, 'crit').toBeCloseTo(w.critChance, 2);
      expect(1 + get(h, 'speed').value / 100, 'move').toBeCloseTo(w.moveSpeed / CLASSES[cls].speed / w.moveScale, 2);
      expect(1 + get(h, 'damage').value / 100, 'damage').toBeCloseTo(w.loadout.dmgMult, 2);
      if (cls === 'emberwright') expect(1 + get(h, 'haste').value / 100, 'attack speed').toBeCloseTo(0.9 / w.volleyCooldown, 2);
      expect(critMult(h)).toBeGreaterThanOrEqual(2);
      for (const r of heroSheet(h)) expect(r.total).not.toMatch(/NaN|undefined/);
    });
  }
});
