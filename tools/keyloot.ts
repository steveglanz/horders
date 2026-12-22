// Batch 14 fix 7c (18 Dec 2026): what a capped hero's Key loot looks like next to what they wear. Loads a save (HERO),
// plays one Key run with the bot per place x Key level x seed from that save as it is (no Forge, no re-equip), and
// prints the drops' item levels and rarities, the worn item levels, and how many drops beat what is worn
// (lootUpgrades, the end screen's "none better" test).
// Also the Treasure notes (rank ups, rank-3 copies broken down, copies that raised the held one's iLvl) and new Treasures.
//   HERO=path/to/save.json LEVELS=10,12,15 SEEDS=2 [LIFT=-1] npx vite-node tools/keyloot.ts
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { applyRun, equippedItems, HeroProfile, lootUpgrades } from '../sim/hero';
import { SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { KEYS, keyOmens, keyTier } from '../sim/content/keys';
// Batch L step L7b: LIFT=n sets KEYS.lootOver (-1 = before L7b).
if (process.env.LIFT !== undefined) KEYS.lootOver = Number(process.env.LIFT);
import { maxForgeLevel } from '../sim/forge';

const raw = readFileSync(process.env.HERO!, 'utf8');
const levels = (process.env.LEVELS ?? '10,12,15').split(',').map(Number);
const seeds = Number(process.env.SEEDS ?? 2);
const places = (process.env.PLACES ? process.env.PLACES.split(',') : SOLO_DUNGEON_IDS) as DungeonId[];
const week = Number(process.env.WEEK ?? 2900);
const h0: HeroProfile = JSON.parse(raw);
const cls = h0.cls ?? 'emberwright';
const worn = equippedItems(h0).map((i) => `${i.slot} ${i.ilvl} ${i.rarity}`).join(', ');
console.log(`${cls} level ${h0.level} maxTier ${h0.maxTier} Forge cap ${maxForgeLevel(h0)}; worn: ${worn}`);
console.log('place | Key | seed | won | drops | iLvl min-max | rarities | better than worn | Treasures');
let all = 0, better = 0, runsNone = 0, runs = 0, wins = 0, winsSeen = 0, tNotes = 0, tNew = 0;
for (const d of places) for (const lv of levels) for (let s = 1; s <= seeds; s++) {
  const h: HeroProfile = JSON.parse(raw);
  const tier = keyTier(h.maxTier);
  const w = new World({
    seed: s * 7919 + lv, cls, dungeon: d, tier, week, omens: keyOmens(tier, week, lv), keyLevel: lv,
    gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId,
  });
  while (w.state !== 'ended' && w.time < 1200) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(botInput(w, 1));
  }
  const sum = w.summary();
  const rw = applyRun(h, s, sum, w.eliteKilled, w.runDrops, w.runEquipped);
  const items = rw.items ?? [];
  const ups = lootUpgrades(h, items);
  const il = items.map((i) => i.ilvl);
  const rar: Record<string, number> = {};
  for (const i of items) rar[i.rarity] = (rar[i.rarity] ?? 0) + 1;
  const notes = (rw.treasures ?? []).map((n) => `${n.treasure} rank ${n.rank}${n.embers !== undefined ? `, +${n.embers} embers` : ''}${n.ilvl ? `, iLvl ${n.ilvl[0]} to ${n.ilvl[1]}` : ''}`);
  const fresh = items.filter((i) => i.treasure).map((i) => `new ${i.treasure} ${i.rarity} ${i.ilvl}`);
  const seen = ups.length + fresh.length + (rw.treasures ?? []).filter((n) => n.embers === undefined || n.ilvl).length > 0;
  all += items.length; better += ups.length; runs++; tNotes += notes.length; tNew += fresh.length;
  if (sum.victory) { wins++; if (seen) winsSeen++; }
  if (!seen && (items.length || sum.victory)) runsNone++;
  console.log(`${d} | +${lv} | ${s} | ${sum.victory ? 'won' : 'lost'} | ${items.length} | ${il.length ? `${Math.min(...il)}-${Math.max(...il)}` : '-'} | ${Object.entries(rar).map(([k, n]) => `${k} ${n}`).join(' ')} | ${ups.map((u) => `${u.item.slot} ${u.item.ilvl} ${u.item.rarity} +${u.gain.toFixed(0)}`).join('; ') || 'none'} | ${[...notes, ...fresh].join('; ') || '-'}`);
}
console.log(`SUMMARY: ${runs} runs (${wins} won), ${all} drops, ${better} better than worn, Treasure rank notes ${tNotes}, new Treasures ${tNew}; wins with a better piece, a rank up, a raised Treasure or a new one ${winsSeen}/${wins}; runs with nothing ${runsNone}`);
