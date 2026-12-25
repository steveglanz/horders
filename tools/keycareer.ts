// 25 Dec 2026: the 20-hour Key ladder for any class without a browser. Plays a hero who has just beaten tier 15 on to
// hour TO the way tools/firsthour.cjs's player does: a Key every other delve in the place whose Key is highest (or where
// fire has built up), a plain tier-15 delve between, a group place or raid with bots once an hour, the shown upgrades
// worn, every ember into the Forge. Worlds are built with the options client/main.ts gives them. One line a run, then Key wins by
// hour band and by place. Same average player as the 20-hour run; Boss Rush is only time on the clock.
//   CLS=lumen SEED=7 [HERO=<save.json>] [FROM=3.5] [TO=20] [GROW=foundry:1.3:2,...] npx vite-node tools/keycareer.ts
// DROPS=1 (batch 19 step 6) also counts, over every delve from hour DFROM (10) on, how far each piece found sits below the
// worn one and how many delves in a row gave nothing worth a look (loot-chase.md section 51 has the words).
// WEAR=trade also puts on every trade the chest offers; WEAR=trick (or trade,trick) every skill trick, as it is found (batch 20
// step 2). TRICKS=0 teaches none. SALVAGE=1 taps Salvage all after each delve. The effects line: won chests that taught a skill
// trick, or offered a trade with a Treasure not worn since the save. The last line counts the spares.
// GROW tries KEYS.growBy rows for the class (place:health:damage), BOSS_HIT its KEYS.bossHitBy. DUMP=<prefix> saves the hero at hours 8, 11, 14 and 17.
import { readFileSync, writeFileSync } from 'fs';
import { World, type WorldOptions } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { altsOn, applyRun, collectionOf, equip, equipBest, equippedItems, firstClearHere, firstWinPlaces, gritFor, grownPlace, keyLevelOf, salvageAll, topKeyWon, toTreasures, wearVerdict, type HeroProfile } from '../sim/hero';
import { DUNGEONS, SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { KEYS, keyOmens, keyTier } from '../sim/content/keys';
import { botTree } from '../sim/content/trees';
import { botFillBlocker, fillClasses, standInGear } from '../sim/content/botfill';
import { heatForRun } from '../sim/content/heat';
import { GROUP_HOARD, treasuresMissing } from '../sim/content/items';
import { TRICK_FIND } from '../sim/rival';
import { asWorn, canUpgrade, upgradeItem } from '../sim/forge';
import type { ClassId } from '../sim/content/emberwright';

const env = process.env;
const cls = (env.CLS ?? 'emberwright') as ClassId, seed = Number(env.SEED ?? 7), week = Number(env.WEEK ?? 2972);
if (env.GROW) for (const g of env.GROW.split(',')) { const [d, hp, dmg] = g.split(':'); (KEYS.growBy[cls] ??= {})[d as DungeonId] = { hp: Number(hp), dmg: Number(dmg) }; }
if (env.BOSS_HIT) KEYS.bossHitBy[cls] = Number(env.BOSS_HIT);
const h: HeroProfile = JSON.parse(readFileSync(env.HERO ?? `tools/heroes/matrix/${cls}/hero-l18.json`, 'utf8'));
h.cls = cls;
toTreasures(h);
let clock = Number(env.FROM ?? 3.5) * 3600, groupAt = clock, rushAt = clock, last = '';
const end = Number(env.TO ?? 20) * 3600;
const groupLast: Partial<Record<DungeonId, number>> = {};
const dumps = env.DUMP ? [8, 11, 14, 17] : [];
const rows: { hr: number; place: DungeonId; key: number; won: boolean; t: number; boss: number; hurt: number }[] = [];
/** DROPS: one row a delve. `gap`: worn iLvl less the piece's, each piece as found and as it would be worn (Forge levels carried). */
interface Drops { mode: string; won: boolean; gap: number[]; as: number[]; kinds: string[]; up: number; big: boolean }
const drops: Drops[] = [];
/** One row a won chest: the trick it taught (`kind`: of a kind not met before), and whether it offered a trade, with a Treasure not worn since the save. */
const chests: { trick?: string; kind: boolean; rival: boolean; fresh: boolean }[] = [];
const kindsMet = new Set<string>(), metOn = new Set(equippedItems(h).flatMap((it) => it.treasure ?? []));
if (env.TRICKS === '0') TRICK_FIND.on = false;
const PLACES = [...SOLO_DUNGEON_IDS].reverse();
const worn = () => { const w = equippedItems(h); return w.reduce((a, i) => a + i.ilvl, 0) / w.length; };

for (let i = 60; clock < end; i++) {
  while (dumps.length && clock >= dumps[0] * 3600) writeFileSync(`${env.DUMP}-h${dumps.shift()}.json`, JSON.stringify(h));
  h.passives = botTree(cls, h.level - 1);
  let place: DungeonId = PLACES[0], mode = '';
  if (clock - rushAt >= 3600) { rushAt = clock; clock += 80; } // a Boss Rush an hour: about 40 s of fight, and the walk home
  if (clock - groupAt >= 3600) {
    const have = collectionOf(h);
    const left = GROUP_HOARD.filter((d) => !botFillBlocker(d) && treasuresMissing(h.inventory, have, d, cls).length);
    if (left.length) { place = left.reverse().reduce((a, p) => ((groupLast[p] ?? -1) < (groupLast[a] ?? -1) ? p : a)); mode = 'group'; groupAt = groupLast[place] = clock; }
  }
  if (!mode) {
    if (h.maxTier > 15 && last !== 'key') { mode = 'key'; place = PLACES.reduce((a, p) => ((h.keys?.[p] ?? 1) > (h.keys?.[a] ?? 1) ? p : a), PLACES[0]); }
    const first = mode ? [] : firstWinPlaces(h).places;
    place = PLACES.find((p) => first.includes(p)) ?? grownPlace(h) ?? place;
  }
  const sd = seed + i, tier = keyTier(h.maxTier), level = mode === 'key' ? keyLevelOf(h, place) : 0;
  const fill = DUNGEONS[place].style === 'solo' ? [] : fillClasses([{ cls, stance: h.stance }]);
  const gear = equippedItems(h);
  const w = new World({
    seed: sd, gear, passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId, tier, week, dungeon: place, cls, stance: h.stance,
    grit: level ? 0 : gritFor(h, place, tier), firstClear: !level && firstClearHere(h, place, tier), runsDone: h.runs, alts: altsOn(cls, h), blueprints: h.blueprints,
    trick: h.tricks?.on, unlockLevel: h.level, halls: true,
    ...(level ? { omens: keyOmens(tier, week, level), keyLevel: level } : { heat: heatForRun(h.runs, place) }),
    ...(fill.length ? { party: fill.map((c) => ({ cls: c, gear: standInGear(gear), passives: botTree(c, h.level - 1), unlockLevel: h.level })), partySize: 1 + fill.length, fillBots: fill.length } : {}),
  } as WorldOptions);
  const drive = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: sd });
  let drafts = 0, b0 = -1, b1 = -1, hurt = 0; // the boss fight: when it began and last ran, health it took (1 = a full bar)
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const who = Math.max(0, w.heroes.findIndex((_, k) => w.choicesOf(k).length > 0));
      if (!who) drafts++;
      w.use(who);
      const pick = botChoose(w);
      w.choose(pick, who);
      w.use(0);
      continue;
    }
    // The bots of a filled party play at full skill, as in the game.
    if (!fill.length) {
      w.step(drive(w));
      if (level && w.encounterDef.id === w.dungeonDef.boss && w.enemies.some((e) => e.alive && e.def.rank === 'boss')) {
        if (b0 < 0) b0 = w.time;
        b1 = w.time;
        for (const ev of w.events) if (ev.type === 'playerHurt' && ev.amount > 0) hurt += ev.amount / w.player.maxHp;
      }
      continue;
    }
    w.step(w.heroes.map((_, k) => { w.use(k); const inp = k ? botInput(w) : drive(w); w.use(0); return inp; }));
  }
  const s = w.summary();
  const best0 = topKeyWon(h);
  const wornAt = new Map(gear.map((it) => [it.slot, it.ilvl]));
  const rw = applyRun(h, sd, s, w.eliteKilled, w.runDrops, w.runEquipped);
  if (s.victory && clock >= Number(env.DFROM ?? 10) * 3600) {
    const t = h.inventory.find((it) => it.id === rw.rival)?.treasure;
    chests.push({ trick: rw.trick, kind: !!rw.trick && !kindsMet.has(rw.trick.split(':')[0]), rival: !!rw.rival, fresh: !!t && !metOn.has(t) });
  }
  if (rw.trick) kindsMet.add(rw.trick.split(':')[0]);
  if (env.DROPS && clock >= Number(env.DFROM ?? 10) * 3600) {
    // A copy went into the held Treasure (rw.treasures); every other piece is in the bags with the answer its row shows.
    const found = [...w.runDrops, ...(rw.chest?.items ?? rw.items)];
    const loose = found.filter((it) => h.inventory.includes(it) && !Object.values(h.equipped).includes(it.id));
    const ups = (rw.treasures ?? []).filter((n) => h.inventory.some((it) => it.treasure === n.treasure && h.equipped[it.slot] === it.id) && (n.ilvl || n.roll || n.rarity));
    const kinds = loose.map((it) => (it.treasure && !(it.rank && it.rank > 1) ? 'new ' : '') + wearVerdict(h, it).kind);
    drops.push({
      mode: level ? 'key' : mode || 'plain', won: s.victory, kinds, up: Math.max(0, ...ups.map((n) => (n.ilvl ? n.ilvl[1] - n.ilvl[0] : 0))),
      big: ups.some((n) => n.roll || n.rarity || (n.ilvl && n.ilvl[1] - n.ilvl[0] > 1)) || kinds.some((k) => /better|trade|new/.test(k)),
      gap: found.map((it) => (wornAt.get(it.slot) ?? 0) - it.ilvl), as: loose.map((it) => (wornAt.get(it.slot) ?? 0) - asWorn(h, it).ilvl),
    });
  }
  // WEAR=trade: puts on the chest's trade as well (rw.rival); without it the hero wears only what takes nothing.
  if (rw.trick && h.tricks && env.WEAR?.includes('trick')) h.tricks.on = rw.trick;
  if (env.WEAR?.includes('trade') && rw.rival) equip(h, rw.rival);
  for (const it of equippedItems(h)) if (it.treasure) metOn.add(it.treasure);
  equipBest(h);
  if (env.SALVAGE) salvageAll(h);
  for (let g = 0; g < 30; g++) {
    const c = equippedItems(h).filter((it) => canUpgrade(h, it).ok).sort((a, b) => a.ilvl - b.ilvl)[0];
    if (!c || !upgradeItem(h, c.id)) break;
  }
  clock += w.time + drafts * 4 + 45; // firsthour's end screen, town and Delve sheet
  last = mode;
  if (level) rows.push({ hr: clock / 3600, place, key: level, won: s.victory, t: w.time, boss: b0 < 0 ? -1 : b1 - b0, hurt });
  if (env.V) console.log(`${i} ${(clock / 3600).toFixed(2)}h ${mode || 'plain'} ${place} +${level} ${s.victory ? 'WIN' : 'LOSS'} ${Math.round(w.time)}s${b0 < 0 ? '' : ` boss ${Math.round(b1 - b0)}s -${Math.round(100 * hurt)}%`} gear ${worn().toFixed(1)} embers ${h.embers} best +${best0} trick ${h.tricks?.on ?? '-'}`);
}
const pct = (r: typeof rows) => `${r.filter((x) => x.won).length}/${r.length}=${Math.round((100 * r.filter((x) => x.won).length) / Math.max(1, r.length))}%`;
const inH = (a: number, b: number) => rows.filter((r) => r.hr >= a && r.hr < b);
const late = inH(14, 99);
console.log(`${cls} s${seed} h5-8 ${pct(inH(5, 8))} h8-11 ${pct(inH(8, 11))} h11-14 ${pct(inH(11, 14))} h14-20 ${pct(late)} | ${[...SOLO_DUNGEON_IDS].map((d) => `${d} ${pct(late.filter((r) => r.place === d))}`).join(' ')} | top won +${topKeyWon(h)} gear ${worn().toFixed(1)}`);
// Batch 20 step 1: where the late Keys were lost, and what the boss is like for those who reach it.
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
const met = late.filter((r) => r.boss >= 0), fell = late.filter((r) => !r.won);
console.log(`  h14-20 bosses: ${fell.filter((r) => r.boss >= 0).length} of ${fell.length} lost Keys fell to the boss | won in a median ${Math.round(mid(met.filter((r) => r.won).map((r) => r.boss)))}s | took a median ${Math.round(100 * mid(met.map((r) => r.hurt)))}% of a health bar`);
if (env.DROPS) {
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
  const row = (name: string, d: Drops[]) => {
    const n = (f: (x: Drops) => boolean) => `${d.filter(f).length}/${d.length}`;
    const k = d.flatMap((x) => x.kinds), c = (re: RegExp) => k.filter((x) => re.test(x)).length;
    console.log(`  ${name}: pieces ${d.flatMap((x) => x.gap).length}, iLvl under worn: median ${med(d.flatMap((x) => x.gap))}, as worn ${med(d.flatMap((x) => x.as))} | in the bags ${k.length}: better ${c(/better/)}, trade ${c(/trade/)}, same ${c(/same/)}, worse ${c(/worse/)}, new Treasure ${c(/new/)} | delves with a worn piece raised ${n((x) => x.up > 0)}, a real look ${n((x) => x.big)}`);
  };
  for (const m of ['key', 'plain', 'group']) row(m, drops.filter((x) => x.mode === m && x.won));
  const runs = (f: (x: Drops) => boolean) => { const out: number[] = []; let n = 0; for (const x of drops) if (f(x)) { if (n) out.push(n); n = 0; } else n++; if (n) out.push(n); return out; };
  for (const [name, f] of [['anything', (x: Drops) => x.big || x.up > 0], ['a real look', (x: Drops) => x.big]] as const) {
    const r = runs(f);
    console.log(`  delves in a row without ${name}: longest ${Math.max(0, ...r)}, stretches of 3+ ${r.filter((n) => n >= 3).length}, of ${drops.length} delves ${drops.filter((x) => f(x)).length} gave it`);
  }
}
const nOf = (f: (c: (typeof chests)[number]) => boolean) => chests.filter(f).length;
console.log(`  effects: of ${chests.length} won chests, ${nOf((c) => !!c.trick)} taught a skill trick (${nOf((c) => c.kind)} of a new kind), ${nOf((c) => c.rival)} offered a trade (${nOf((c) => c.fresh)} a Treasure not worn since the save); tricks known ${h.tricks?.known.length ?? 0}`);
const spares = h.inventory.filter((it) => !Object.values(h.equipped).includes(it.id));
console.log(`  bags: ${spares.length} spares, ${spares.filter((it) => it.treasure).length} of them Treasures`);
