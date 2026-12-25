// Batch 16 step 5zzzzzm (25 Dec 2026): is a piece the game calls better really better, and in what?
// Plays careers as tools/gearfalls.ts does (average-skill bot, Equip best and the Forge between delves). After every delve
// it takes each piece lootUpgrades would put on over a worn one, alone, as it would be worn, and notes what it moves:
// max health (class and all), damage (gearPower: power, attack speed and crit together) and move speed, in percent.
// Then it plays a sample of them: the same delves (same seeds and bot, gear held fixed) in the gear before and after.
//   both up    neither falls, one rises         trade    one rises, the other falls
//   only down  one falls, neither rises         neither  no move in the two
//   net down   any kind whose damage plus half its health falls (about what itemScore pays for each)
//   CLS=emberwright,bulwark SEEDS=1 HOURS=2 TAKE=20 N=12 [UP=1] [KIND=trade,only down] [WHO=casual|avg] [HERO=save.json] [OUT=x.json] npx vite-node tools/betterworth.ts
// TAKE: swaps fought of each kind and class. N: delves a swap, each way. UP: tiers over the one the piece was won at.
import { readFileSync, writeFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { applyRun, equipBest, equippedItems, equipPreview, gearPower, gearUpgrades, gritFor, keyLevelOf, loadoutFrom, lootUpgrades, newHero, salvage, toTreasures, type HeroProfile } from '../sim/hero';
import { classHp } from '../sim/statsheet';
import { effectsLost } from '../sim/content/words5n';
import { DUNGEONS, SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { keyOmens, keyTier } from '../sim/content/keys';
import { botTree } from '../sim/content/trees';
import { canUpgrade, upgradeItem } from '../sim/forge';
import type { ClassId } from '../sim/content/classes';
import type { Item } from '../sim/content/items';

const seeds = (process.env.SEEDS ?? '1').split(',').map(Number);
const classes = (process.env.CLS ?? 'emberwright').split(',') as ClassId[];
const hours = Number(process.env.HOURS ?? 2), take = Number(process.env.TAKE ?? 20), n = Number(process.env.N ?? 12);
const up = Number(process.env.UP ?? 1);
const kinds = process.env.KIND?.split(',');
const casual = (process.env.WHO ?? 'avg') === 'casual';

interface Swap { cls: ClassId; hour: number; called: 'better' | 'stronger'; kind: string; hp: number; dmg: number; speed: number; fx: string; say: string; at: { place: DungeonId; tier: number; key: number }; h: HeroProfile; before: Item[]; after: Item[] }
const swaps: Swap[] = [];

function world(h: HeroProfile, gear: Item[], at: Swap['at'], seed: number, grit: number, first: boolean) {
  return new World({
    seed, cls: h.cls, dungeon: at.place, tier: at.tier, week: 2900, gear: structuredClone(gear), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId,
    grit, firstClear: first, ...(at.key ? { omens: keyOmens(at.tier, 2900, at.key), keyLevel: at.key } : {}),
  });
}
const driver = (salt: number, easy: boolean) => (easy ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt }));
function run(w: World, easy: boolean) {
  const bot = driver(w.seed, easy);
  while (w.state !== 'ended' && w.time < 900) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(bot(w)); }
}

function note(h: HeroProfile, hour: number, at: Swap['at']) {
  const before = equippedItems(h), a = gearPower(h, before), base = classHp(h.cls ?? 'emberwright');
  const better = new Set(gearUpgrades(h, h.inventory).map((u) => u.item.id));
  for (const { item } of lootUpgrades(h, h.inventory)) {
    const cur = before.find((i) => i.slot === item.slot);
    if (!cur) continue;
    const p = equipPreview(h, item), after = equippedItems(p.hero), b = gearPower(h, after);
    const hp = Math.round(b.hp - a.hp) === 0 ? 0 : 100 * ((base + b.hp) / (base + a.hp) - 1);
    const dmg = Math.abs(b.dmg / a.dmg - 1) < 0.0005 ? 0 : 100 * (b.dmg / a.dmg - 1);
    const speed = 100 * (loadoutFrom(h.passives, after).speedMult / loadoutFrom(h.passives, before).speedMult - 1);
    const up = hp > 0 || dmg > 0, down = hp < 0 || dmg < 0;
    const say = (i: Item) => `${i.rarity} ${i.ilvl} ${i.stats.map((x) => `${x.stat} ${x.value}`).join(' ')}`;
    const won = effectsLost(cur, p.item).join('+'), lost = effectsLost(p.item, cur).join('+');
    swaps.push({ cls: h.cls ?? 'emberwright', hour, called: better.has(item.id) ? 'better' : 'stronger', kind: up && down ? 'trade' : up ? 'both up' : down ? 'only down' : 'neither', hp, dmg, speed, fx: `${won ? `+${won}` : ''}${lost ? ` -${lost}` : ''}`, say: `${item.slot}: ${say(cur)} -> ${say(p.item)}`, at, h: structuredClone(h), before: structuredClone(before), after: structuredClone(after) });
  }
}

for (const cls of classes) for (const seed of seeds) {
  const h: HeroProfile = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : newHero();
  if (!process.env.HERO) h.cls = cls;
  toTreasures(h);
  let clock = 0, tier = Math.min(15, h.maxTier), losses = 0;
  for (let r = 1; clock < hours * 3600; r++) {
    const past = h.maxTier > 15, key = past && r % 2 === 1;
    const open = SOLO_DUNGEON_IDS.filter((d) => (DUNGEONS[d].unlockTier ?? 1) <= tier);
    const place: DungeonId = key ? [...SOLO_DUNGEON_IDS].sort((a, b) => keyLevelOf(h, b) - keyLevelOf(h, a))[0] : past ? open[r % open.length] : open.sort((a, b) => (DUNGEONS[b].unlockTier ?? 1) - (DUNGEONS[a].unlockTier ?? 1))[0];
    const at = { place, tier: key ? keyTier(h.maxTier) : tier, key: key ? keyLevelOf(h, place) : 0 };
    const w = world(h, equippedItems(h), at, (seed * 1000 + r) * 7919, key ? 0 : gritFor(h, place, at.tier), at.tier >= h.maxTier);
    run(w, false);
    const s = w.summary();
    applyRun(h, (seed * 1000 + r) * 7919, s, w.eliteKilled, w.runDrops, w.runEquipped);
    note(h, Math.floor(clock / 3600), at);
    if (!key) { if (s.victory) { losses = 0; tier = Math.min(15, h.maxTier); } else if (++losses >= 2 && tier > 1) { tier--; losses = 0; } }
    equipBest(h);
    const worn = new Set(Object.values(h.equipped));
    for (const it of [...h.inventory]) if (!worn.has(it.id)) salvage(h, it.id);
    for (let g = 0; g < 200; g++) {
      const c = equippedItems(h).filter((i) => canUpgrade(h, i).ok).sort((x, y) => x.ilvl - y.ilvl)[0];
      if (!c || !upgradeItem(h, c.id)) break;
    }
    h.passives = botTree(h.cls ?? 'emberwright', h.level - 1);
    clock += w.time + 60;
  }
}

const rows = swaps.map((x) => ({ ...x, h: undefined, before: undefined, after: undefined, n: 0, was: 0, now: 0, lostWas: 0, lostNow: 0, timeWas: 0, timeNow: 0 }));
for (const cls of classes) for (const kind of kinds ?? ['both up', 'trade', 'only down', 'neither']) {
  const of = swaps.map((x, i) => ({ x, i })).filter(({ x }) => x.cls === cls && (kind === 'net down' ? x.dmg + x.hp / 2 < 0 : x.kind === kind));
  const k = Math.min(take, of.length);
  for (let j = 0; j < k; j++) {
    const { x, i } = of[Math.floor((j + 0.5) * of.length / k)], row = rows[i];
    // Fought at a higher tier (UP): where a piece won now is worn, and hard enough that both ways don't win everything.
    const at = x.at.key ? x.at : { ...x.at, tier: Math.min(15, x.at.tier + up) };
    row.n = n;
    for (let s = 0; s < n; s++) for (const way of ['was', 'now'] as const) {
      const w = world(x.h, way === 'was' ? x.before : x.after, at, (90000 + i * 50 + s) * 7919, 0, false);
      (w as unknown as { pickUp: () => void }).pickUp = () => {};
      let lost = 0, hp = w.player.hp;
      const bot = driver(w.seed, casual);
      while (w.state !== 'ended' && w.time < 900) {
        if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
        w.step(bot(w)); lost += Math.max(0, hp - w.player.hp) / w.player.maxHp; hp = w.player.hp;
      }
      if (way === 'was') { row.was += +w.summary().victory; row.lostWas += lost; row.timeWas += w.time; } else { row.now += +w.summary().victory; row.lostNow += lost; row.timeNow += w.time; }
    }
  }
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows));
for (const called of ['better', 'stronger']) for (const kind of ['both up', 'trade', 'only down', 'neither']) {
  const of = rows.filter((r) => r.called === called && r.kind === kind), f = of.filter((r) => r.n);
  const sum = (k: 'n' | 'was' | 'now' | 'timeWas' | 'timeNow') => f.reduce((a, r) => a + r[k], 0);
  console.log(`${called.padEnd(9)} ${kind.padEnd(10)} ${String(of.length).padStart(4)} found, ${f.length} fought: won ${sum('was')} before, ${sum('now')} after, of ${sum('n')}; ${(sum('timeWas') / sum('n')).toFixed(0)} s, ${(sum('timeNow') / sum('n')).toFixed(0)} s`);
}
