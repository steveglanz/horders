// Batch 6 fix step 6a (15 Dec 2026): what a capped hero still earns. Takes a hero file, lifts it to the caps the
// 10-hour run hit (level 20, tier 15 beaten, every worn piece at the Forge cap, EMBERS held), then plays RUNS Delver's
// Key runs in a row with the bot, the way a player past the caps would: the key moves as the rules say, the best
// drop per slot is worn, spare drops are salvaged, and every ember goes into the Forge (lowest worn piece first).
// Per run it prints the key, win, worn gear score to one decimal (what the hero card shows) and embers held; at the
// end, how many runs showed no visible upgrade and the longest such stretch.
// Batch 6 fix step 6c: FIRE=1 follows the Delve sheet's built-up fire (grownPlace) as a player would: when a solo place
// is named, the next Key run is played there instead of DUNGEON; prints which places each 10 runs visited.
// Batch 7 fix step 5a: AVG=1 plays the average-skill bot (as tools/firsthour.cjs), SEED=n shifts the run seeds, HPL/DMGL
// try other KEYS.hpPerLevel/dmgPerLevel, NEWGROUND=0 switches KEYS.newGroundStep off.
// Batch 7 fix step 5d: FLOOR=n tries another KEYS.floorGap (0 = off, main before 5d).
// Batch 8 step 4: each run prints the win screen's progress line and SUMMARY counts wins that showed one.
// Batch 9 fix 2b: PLAIN=n tries another KEYS.plainShare (0 = main before 2b).
// Batch L step L7b: LIFT=n tries another KEYS.lootOver (-1 = off, main before L7b).
// Batch 8 fix 9b: SUMMARY also counts lines by kind; HOLD=1 never spends at the Forge (a player who saves embers).
// SKILL=0.6 makes the bot roll late more often (botInput's skill). BEFORE=1 plays the same runs with key loot and the Key Forge lead switched off (main before 6a). PER=1 tries another KEYS.ilvlPerLevel.
// Batch 16 step 5zzzz: BOSS=0 plays main's small Key bosses, BOSS_HIT tries another share of their hits, DUMP=<file> writes the hero at the end.
//   HERO=tools/heroes/matrix/emberwright/hero-t13.json RUNS=20 DUNGEON=kiln npx vite-node tools/pastcaps.ts
import { readFileSync, writeFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { applyRun, equipBest, equippedItems, grownPlace, HeroProfile, keyLevelOf, salvage } from '../sim/hero';
import { SOLO_DUNGEON_IDS } from '../sim/content/dungeon';
import { KEYS, keyOmens, keyTier } from '../sim/content/keys';
import { botTree } from '../sim/content/trees';
import { noteProgress } from '../sim/progressline';
import { canUpgrade, forgeCost, maxForgeLevel, REFIRE, upgradeItem } from '../sim/forge';
import type { DungeonId } from '../sim/content/dungeon';

if (process.env.BEFORE) KEYS.ilvlPerLevel = 0;
else if (process.env.PER) KEYS.ilvlPerLevel = Number(process.env.PER);
if (process.env.HPL) KEYS.hpPerLevel = Number(process.env.HPL);
if (process.env.DMGL) KEYS.dmgPerLevel = Number(process.env.DMGL);
if (process.env.NEWGROUND) KEYS.newGroundStep = process.env.NEWGROUND === '1';
if (process.env.REFIRE) REFIRE.step = Number(process.env.REFIRE); // 5b: 1e9 = no Refire (main before 5b)
if (process.env.FLOOR) KEYS.floorGap = Number(process.env.FLOOR); // 5d: Key floor under the best Key won
if (process.env.OTHER) KEYS.otherForgePerLevel = Number(process.env.OTHER);
if (process.env.PLAIN) KEYS.plainShare = Number(process.env.PLAIN); // batch 9 fix 2b: 0 = plain wins pay nothing extra (main before 2b)
if (process.env.LIFT !== undefined) KEYS.lootOver = Number(process.env.LIFT); // batch L step L7b: -1 = main before L7b
if (process.env.BOSS) KEYS.bossFull = Number(process.env.BOSS); // batch 16 step 5zzzz: 0 = Key bosses off the tier curve (main before)
if (process.env.BOSS_HIT) KEYS.bossHit = Number(process.env.BOSS_HIT);
const h: HeroProfile = JSON.parse(readFileSync(process.env.HERO!, 'utf8'));
const runs = Number(process.env.RUNS ?? 20);
const home = (process.env.DUNGEON ?? 'kiln') as DungeonId;
const dungeon = home;
const week = Number(process.env.WEEK ?? 2900);
const cls = h.cls ?? 'emberwright';
const skill = Number(process.env.SKILL ?? 1);
h.level = 20;
h.maxTier = 16;
h.passives = botTree(cls, h.level - 1);
h.keys = {};
h.keyBest = {};
// KEYS_AT=glarewell:30,kiln:13 starts from the Keys the 10-hour run held (hour 9: Glarewell +30, others +10-15).
for (const kv of (process.env.KEYS_AT ?? '').split(',').filter(Boolean)) {
  const [d, n] = kv.split(':');
  h.keys[d as DungeonId] = Number(n);
  h.keyBest[d as DungeonId] = Number(n);
}
// Every solo place's tier-15 first win taken (the 10-hour run had them all by minute 162), none of their fire yet.
h.bestClear = { ...(h.bestClear ?? {}), ...Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [`${d}:15`, 300])) };
h.fireTaken = Object.fromEntries(SOLO_DUNGEON_IDS.map((d) => [d, h.runs]));
const fireOn = !!process.env.FIRE;
const mix = !!process.env.MIX;
let fireEmbers = 0;
let places = new Set<string>();
// Every worn piece at the Forge cap, as at minute 468 of the 10-hour run.
h.embers = 1e7;
for (const it of equippedItems(h)) while (it.ilvl < maxForgeLevel(h) && upgradeItem(h, it.id));
h.embers = Number(process.env.EMBERS ?? 61);

const score = () => {
  const w = equippedItems(h);
  return Math.round((w.reduce((a, i) => a + i.ilvl, 0) / w.length) * 10) / 10;
};
const tier = keyTier(h.maxTier);
let dry = 0, longest = 0, dryRuns = 0, wins = 0, lined = 0;
const kinds: Record<string, number> = {};
console.log(`${cls} ${dungeon} tier ${tier}${process.env.BEFORE ? ' BEFORE (no key loot, no Key Forge lead)' : ''}: start gear ${score()}, Forge cap ${maxForgeLevel(h)}`);
for (let r = 1; r <= runs; r++) {
  const grown = fireOn ? grownPlace(h) : undefined;
  // MIX=1 plays like tools/firsthour.cjs past tier 15: a Key every other run in the solo place whose Key is highest
  // (or the built-up fire's place), a plain tier-15 delve between (in the fire's place, else HOME).
  const mixKey = !mix || r % 2 === 1;
  const topKeyPlace = [...SOLO_DUNGEON_IDS].sort((a, b) => keyLevelOf(h, b) - keyLevelOf(h, a))[0];
  const dungeon = grown ?? (mix && mixKey ? topKeyPlace : home);
  places.add(dungeon);
  const level = mixKey ? keyLevelOf(h, dungeon) : 0;
  const before = score();
  const w = new World({
    seed: r * 7919 + Number(process.env.SEED ?? 0), cls, dungeon, tier, week, omens: mixKey ? keyOmens(tier, week, level) : undefined, keyLevel: mixKey ? level : undefined,
    gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId,
  });
  // AVG=1: the average-skill bot the 20-hour run plays (GameScene.autoAverage).
  const avg = process.env.AVG ? reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: w.seed }) : undefined;
  while (w.state !== 'ended' && w.time < 1200) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(avg ? avg(w) : botInput(w, skill));
  }
  const s = w.summary();
  const rw = applyRun(h, r, s, w.eliteKilled, w.runDrops, w.runEquipped);
  if (s.victory) wins++;
  // Batch 8 step 4: the win screen's progress line, read before this run's embers are spent (as a player sees it).
  // Batch 8 fix 9b: noteProgress remembers what it said (hero.pastSeen), as the client does.
  const pl = noteProgress(h, s.victory, rw);
  if (s.victory && pl) { lined++; const k = pl.replace(/[:\d].*$/, '').trim().replace(/ (helm|chest|gloves|ring|trinket|weapon)$/, ''); kinds[k] = (kinds[k] ?? 0) + 1; }
  fireEmbers += rw.fireEmbers ?? 0;
  equipBest(h);
  const worn = new Set(Object.values(h.equipped));
  for (const it of [...h.inventory]) if (!worn.has(it.id)) salvage(h, it.id);
  let spent = 0;
  for (let g = 0; g < (process.env.HOLD ? 0 : 200); g++) {
    const c = equippedItems(h).filter((i) => canUpgrade(h, i).ok).sort((a, b) => a.ilvl - b.ilvl)[0];
    if (!c) break;
    spent += forgeCost(h, c);
    upgradeItem(h, c.id);
  }
  const after = score();
  const seen = after > before;
  if (seen) dry = 0; else { dry++; dryRuns++; longest = Math.max(longest, dry); }
  if (r % 10 === 0) { console.log(`  runs ${r - 9}-${r}: places ${[...places].join(', ')}`); places = new Set(); }
  console.log(`run ${r}: ${dungeon} key +${level}${rw.fireEmbers ? ` (built-up fire +${rw.fireEmbers})` : ''} ${s.victory ? 'won' : 'lost'} ${Math.round(s.time)} s -> +${h.keys?.[dungeon] ?? 1}`
    + `${rw.keyCapUp ? ` (Forge cap +${rw.keyCapUp})` : ''}; gear ${before} -> ${after}${seen ? '' : ' (no visible upgrade)'}; forge spent ${spent}, embers held ${h.embers}${pl ? `; line "${pl}"` : ''}`);
}
console.log(`SUMMARY ${cls}: wins ${wins}/${runs}, wins with a progress line ${lined}/${wins}, runs with no visible upgrade ${dryRuns}, longest dry stretch ${longest}, best key won +${Math.max(0, ...Object.values(h.keyBest ?? {}).map((n) => n ?? 0))}, gear ${score()}, Forge cap ${maxForgeLevel(h)}, embers held ${h.embers}, fire embers ${fireEmbers}`);
console.log(`LINES ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')}`);
if (process.env.DUMP) writeFileSync(process.env.DUMP, JSON.stringify({ ...h, cls })); // the hero as the last run left it
