/**
 * Batch 8 step 6 (Checkpoint 6, "every old save loads with nothing lost"): every real hero file we hold, 21 Nov to
 * 16 Dec 2026 (balance heroes, the AI playtest panel's saves, the hour-10 save), loads the way client/save.ts loads it
 * and keeps level, embers, every item and its rolls, Treasures and their ranks, Journal deeds, Keys and records.
 * The made-up shapes of every older build stay in save-migration.test.ts; this file is the real ones.
 * Fixtures: tests/fixtures/real-saves/, copied with tools/realsaves.cjs (names and link codes stripped).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadHero, saveHero } from '../client/save';
import { applyRun, gearScore, HeroProfile, ITEM_WORD_RENAMES, loadoutFor, pointsAvailable, repairItemIds, TITLE_RENAMES } from '../sim/hero';
import { fixRarity, Item, TREASURES } from '../sim/content/items';
import { isTreeNode } from '../sim/content/trees';
import { RunSummary } from '../sim/world';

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

const read = (f: string): HeroProfile => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as HeroProfile;
const load = (raw: HeroProfile): HeroProfile => { store[KEY] = JSON.stringify(raw); return loadHero(); };
const carries = (it: Item, rule: (typeof TREASURES)[keyof typeof TREASURES]['rule']) =>
  'mythic' in rule ? it.mythic === rule.mythic : 'weaponFx' in rule ? it.weaponFx === rule.weaponFx : it.set === rule.set;
/** An item name after the load's renames: an old first word (ITEM_WORD_RENAMES) swapped for its new one. */
const renamed = (name: string) => {
  const sp = name.indexOf(' ');
  const first = sp < 0 ? name : name.slice(0, sp);
  return first in ITEM_WORD_RENAMES ? ITEM_WORD_RENAMES[first] + (sp < 0 ? '' : name.slice(sp)) : name;
};

describe('real saves (batch 8 step 6)', () => {
  it('holds every real hero file we have', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(80);
    // Nothing that names a person or links a device rode along (tools/realsaves.cjs strips these).
    for (const f of FILES) for (const k of ['name', 'heroName', 'linkCode', 'link', 'code', 'email', 'userId']) expect(read(f)).not.toHaveProperty(k);
  });

  for (const f of FILES) {
    it(`${f} loads with nothing lost`, () => {
      // Batch 15 step 13f: a save holding two items under one id (the hour-10 save: 25 pairs) loads with each copy under
      // its own id (sim/hero.ts repairItemIds); everything below is checked against that renumbered save.
      const raw = read(f);
      repairItemIds(raw);
      const h = load(structuredClone(read(f)));

      // Level, purse and records.
      for (const k of ['level', 'xp', 'runs', 'wins', 'bestTime', 'maxTier', 'pity', 'nextItemId', 'forged', 'cls', 'lastTier'] as const) expect(h[k], k).toEqual(raw[k]);
      expect(h.embers).toBeGreaterThanOrEqual(raw.embers);
      for (const k of ['keys', 'keyBest', 'bestClear', 'bestTry', 'rushBest', 'fireTaken', 'treasureAt', 'deeds', 'cache', 'bountyBest', 'bountyDay', 'blueprints', 'bpPicked', 'bpBosses', 'weekly', 'season', 'glows', 'trails', 'seen', 'tipsSeen', 'openingFire'] as const) {
        expect(h[k], k).toEqual(raw[k]);
      }
      for (const k of ['collection', 'collectionPaid', 'achieved'] as const) expect(h[k] ?? [], k).toEqual(expect.arrayContaining(raw[k] ?? []));
      expect(new Set(h.titles ?? [])).toEqual(new Set((raw.titles ?? []).map((t) => TITLE_RENAMES[t] ?? t)));

      // Talent points: tree picks kept; old stat points (before 25 Nov's trees) come back to spend, none vanish.
      for (const [id, n] of Object.entries(raw.passives)) if (isTreeNode(id)) expect(h.passives[id as keyof typeof h.passives], id).toBe(n);
      expect(pointsAvailable(h)).toBeGreaterThanOrEqual(0);

      // Every item, in the same bag order, with its slot, item level and rolls; what's worn stays worn.
      expect(h.inventory.map((i) => i.id)).toEqual(raw.inventory.map((i) => i.id));
      expect(h.equipped).toEqual(raw.equipped);
      raw.inventory.forEach((r, n) => {
        const it = h.inventory[n];
        expect(it.slot, r.id).toBe(r.slot);
        expect(it.ilvl, r.id).toBe(r.ilvl);
        expect(it.stats, r.id).toEqual(r.stats);
        expect(it.rarity, r.id).toBe(fixRarity(r.rarity));
        // A Treasure held before keeps its id and at least its rank.
        if (r.treasure) { expect(it.treasure).toBe(r.treasure); expect(it.rank ?? 1).toBeGreaterThanOrEqual(r.rank ?? 1); }
        if (!it.treasure) expect(it.name, r.id).toBe(renamed(r.name));
      });

      // Treasures (treasures.md "Old saves"): every effect an old piece carried is now a Treasure in the bag, ranked
      // by its copies (a set: pieces - 1); a piece that only lost its effect to that Treasure keeps everything else.
      for (const t of Object.values(TREASURES)) {
        const old = raw.inventory.filter((i) => !i.treasure && carries(i, t.rule));
        if (!old.length) continue;
        const held = h.inventory.find((i) => i.treasure === t.id);
        if (!held) {
          // One old Mythic weapon carrying a Mythic AND a weapon effect becomes the Mythic's Treasure; its weapon effect
          // stays on that same piece and keeps working (3 of these files), so nothing is lost in play.
          const both = h.inventory.find((i) => i.treasure && carries(i, t.rule));
          expect(both, t.id).toBeDefined();
          expect(loadoutFor(h).weaponFx.includes(both!.weaponFx!) || !Object.values(h.equipped).includes(both!.id), t.id).toBe(true);
          continue;
        }
        const had = raw.inventory.find((i) => i.treasure === t.id);
        const copies = had ? (had.rank ?? 1) + old.length : 'set' in t.rule ? Math.max(1, old.length - 1) : old.length;
        expect(held!.rank, t.id).toBe(Math.min(3, copies));
      }

      // Loading again changes nothing (every converter is safe on every load).
      saveHero(h);
      expect(loadHero()).toEqual(h);

      // And it plays on: a loadout, a gear score, and one more run applied.
      const l = loadoutFor(h);
      expect(Number.isFinite(l.dmgMult) && Number.isFinite(l.maxHpBonus)).toBe(true);
      expect(Number.isFinite(gearScore(h))).toBe(true);
      const win: RunSummary = { victory: true, time: 300, kills: 200, level: h.level, damageDealt: 50000, talents: {} };
      const runs = h.runs;
      applyRun(h, Math.max(1, h.lastTier ?? h.maxTier - 1), win, true);
      expect(h.runs).toBe(runs + 1);
    });
  }
});
