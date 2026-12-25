// Batch 16 step 5zzzzzg (24 Dec 2026): how often does gear a hero wears get worse unasked, by hour of play?
// Plays careers from a new hero with the average-skill bot (the newest solo place, one tier up after a win, one down after
// two losses, Keys every other delve past tier 15), wears Equip best and spends embers between delves as a player would.
// Counts the two swaps nobody asks for: a piece the run puts on (World.pickUp), and a Treasure copy at the run's end
// (rankUpTreasures). "Damage" is power x attack speed x crit as they show on the Hero tab, crit past 100% left out.
//   CLS=emberwright,bulwark SEEDS=1,2 HOURS=10 [MENU=60] [HERO=save.json] [OUT=x.json] npx vite-node tools/gearfalls.ts
// HERO starts every career from a save instead (hour 0 is then the save's own hour). MENU: seconds a player spends between delves.
import { readFileSync, writeFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { applyRun, BASE_CRIT, critMult, equipBest, equippedItems, gearScore, gritFor, keyLevelOf, loadoutFrom, newHero, salvage, toTreasures, treeCritOf, type HeroProfile } from '../sim/hero';
import { DUNGEONS, SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { keyOmens, keyTier } from '../sim/content/keys';
import { botTree } from '../sim/content/trees';
import { canUpgrade, upgradeItem } from '../sim/forge';
import type { ClassId } from '../sim/content/classes';
import type { Item } from '../sim/content/items';

const seeds = (process.env.SEEDS ?? '1').split(',').map(Number);
const classes = (process.env.CLS ?? 'emberwright').split(',') as ClassId[];
const hours = Number(process.env.HOURS ?? 10), menu = Number(process.env.MENU ?? 60);
interface Row { delves: number; wins: number; put: number; putWorse: number; putHp: number; putDmg: number; refused: number; copies: number; copyWorse: number; copyHp: number; copyDmg: number; runWorse: number; gear: number }
const blank = (): Row => ({ delves: 0, wins: 0, put: 0, putWorse: 0, putHp: 0, putDmg: 0, refused: 0, copies: 0, copyWorse: 0, copyHp: 0, copyDmg: 0, runWorse: 0, gear: 0 });
const byHour: Row[] = [];
const cases: string[] = [];

/** Max health from gear and damage, as this hero has them in `gear`. */
function power(h: HeroProfile, gear: Item[]) {
  const l = loadoutFrom(h.passives, gear);
  const crit = Math.min(1, BASE_CRIT + treeCritOf(h.cls ?? 'emberwright', h.passives) + l.critBonus);
  return { hp: l.maxHpBonus, dmg: l.dmgMult * l.hasteMult * (1 + crit * (critMult(h) - 1)) };
}
const fell = (a: ReturnType<typeof power>, b: ReturnType<typeof power>) => ({ hp: b.hp < a.hp - 0.5, dmg: b.dmg < a.dmg * 0.9995 });

const guts = World.prototype as unknown as { pickUp(this: { gear: Item[]; events: { type: string; equipped?: boolean; delta?: number }[] }, item: Item): void };
const pickUp = guts.pickUp;

for (const cls of classes) for (const seed of seeds) {
  const h: HeroProfile = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : newHero();
  if (!process.env.HERO) h.cls = cls;
  toTreasures(h);
  let clock = 0, tier = Math.min(15, h.maxTier), losses = 0, row = blank();
  guts.pickUp = function (item) {
    const was = [...this.gear], n = this.events.length;
    pickUp.call(this, item);
    const ev = this.events[n];
    if (!was.some((g) => g.slot === item.slot)) return;
    if (!ev?.equipped) { if ((ev?.delta ?? 0) > 0) row.refused++; return; }
    row.put++;
    const a = power(h, was), b = power(h, this.gear), f = fell(a, b);
    if (f.hp || f.dmg) row.putWorse++;
    if (f.hp) row.putHp++;
    if (f.dmg) row.putDmg++;
  };
  for (let r = 1; clock < hours * 3600; r++) {
    const hour = Math.floor(clock / 3600);
    row = byHour[hour] ??= blank();
    const past = h.maxTier > 15, key = past && r % 2 === 1;
    const open = SOLO_DUNGEON_IDS.filter((d) => (DUNGEONS[d].unlockTier ?? 1) <= tier);
    const place: DungeonId = key ? [...SOLO_DUNGEON_IDS].sort((a, b) => keyLevelOf(h, b) - keyLevelOf(h, a))[0] : past ? open[r % open.length] : open.sort((a, b) => (DUNGEONS[b].unlockTier ?? 1) - (DUNGEONS[a].unlockTier ?? 1))[0];
    const level = key ? keyLevelOf(h, place) : 0;
    const t = key ? keyTier(h.maxTier) : tier;
    const w = new World({
      seed: (seed * 1000 + r) * 7919, cls: h.cls, dungeon: place, tier: t, week: 2900, gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId,
      grit: key ? 0 : gritFor(h, place, t), firstClear: t >= h.maxTier, ...(key ? { omens: keyOmens(t, 2900, level), keyLevel: level } : {}),
    });
    const bot = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: w.seed });
    while (w.state !== 'ended' && w.time < 900) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(bot(w)); }
    const s = w.summary();
    const held = new Map(h.inventory.map((i) => [i.id, structuredClone(i)]));
    const wornBefore = equippedItems(h).map((i) => structuredClone(i));
    const rw = applyRun(h, (seed * 1000 + r) * 7919, s, w.eliteKilled, w.runDrops, w.runEquipped);
    row.delves++;
    row.wins += +s.victory;
    // Each worn Treasure a copy touched: the same gear with the piece as it was, and as it is.
    const now = equippedItems(h);
    for (const id of new Set((rw.treasures ?? []).map((n) => n.treasure))) {
      const it = now.find((i) => i.treasure === id), old = it && held.get(it.id);
      if (!it || !old || JSON.stringify([old.stats, old.ilvl, old.rarity, old.slot]) === JSON.stringify([it.stats, it.ilvl, it.rarity, it.slot])) continue;
      row.copies++;
      const rest = now.filter((i) => i !== it), f = fell(power(h, [...rest, old]), power(h, [...rest, it]));
      if (f.hp || f.dmg) {
        row.copyWorse++;
        const say = (i: Item) => `${i.rarity} ${i.ilvl} ${i.slot} ${i.stats.map((x) => `${x.stat} ${x.value}`).join(' ')}`;
        cases.push(`${h.cls} h${hour} ${it.name}: ${say(old)} -> ${say(it)}`);
      }
      if (f.hp) row.copyHp++;
      if (f.dmg) row.copyDmg++;
    }
    const f = fell(power(h, wornBefore), power(h, now));
    if (f.hp || f.dmg) row.runWorse++;
    row.gear += gearScore(h);
    if (!key) {
      if (s.victory) { losses = 0; tier = Math.min(15, h.maxTier); } else if (++losses >= 2 && tier > 1) { tier--; losses = 0; }
    }
    equipBest(h);
    const worn = new Set(Object.values(h.equipped));
    for (const it of [...h.inventory]) if (!worn.has(it.id)) salvage(h, it.id);
    for (let g = 0; g < 200; g++) {
      const c = equippedItems(h).filter((i) => canUpgrade(h, i).ok).sort((a, b) => a.ilvl - b.ilvl)[0];
      if (!c || !upgradeItem(h, c.id)) break;
    }
    h.passives = botTree(h.cls ?? 'emberwright', h.level - 1);
    clock += w.time + menu;
  }
  console.log(`${h.cls} seed ${seed}: level ${h.level}, tier ${h.maxTier}, gear ${gearScore(h)}, best Key +${Math.max(0, ...Object.values(h.keyBest ?? {}).map((n) => n ?? 0))}`);
}
console.log('hour  delves  won  gear | put on mid-run  worse (health, damage)  left in bags though stronger | copies raised a worn piece  worse (health, damage) | delves ending in worse gear');
byHour.forEach((r, i) => console.log(`${String(i).padStart(4)}  ${String(r.delves).padStart(6)}  ${String(r.wins).padStart(3)}  ${(r.gear / r.delves).toFixed(1).padStart(4)} | ${r.put}  ${r.putWorse} (${r.putHp}, ${r.putDmg})  ${r.refused} | ${r.copies}  ${r.copyWorse} (${r.copyHp}, ${r.copyDmg}) | ${r.runWorse}`));
if (process.env.CASES) console.log(cases.slice(0, Number(process.env.CASES)).join('\n'));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ byHour, cases }));
