// Batch 16 step 5zzzzzs (25 Dec 2026): does a hero who only ever presses "Equip best" fall behind now that it leaves trades?
// The same careers (average-skill bot, everything spare broken down, the Forge between delves) three ways:
//   all    the old button: every piece that scores higher, trades too
//   near   a fall under 1% is let through
//   free   the button now: nothing falls
//   ask    the button now, and with nothing better left, one trade a delve put on by hand (what the chest offers)
//   CLS=emberwright,bulwark SEEDS=1,2 HOURS=6 WAYS=all,free [WHO=casual] npx vite-node tools/freecareer.ts
// Prints, for every two hours: delves won, the highest tier, the best Key and the gear; then the stronger pieces left in the bags.
import { World } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { applyRun, equip, equippedItems, freeUpgrades, gearPower, gearScore, gritFor, keyLevelOf, lootUpgrades, newHero, salvage, toTreasures, wearMoves, type HeroProfile } from '../sim/hero';
import { DUNGEONS, SOLO_DUNGEON_IDS, type DungeonId } from '../sim/content/dungeon';
import { keyOmens, keyTier } from '../sim/content/keys';
import { botTree } from '../sim/content/trees';
import { canUpgrade, upgradeItem } from '../sim/forge';
import type { ClassId } from '../sim/content/classes';

const list = (v: string | undefined, d: string) => (v ?? d).split(',');
const hours = Number(process.env.HOURS ?? 6), casual = process.env.WHO === 'casual';
/** Whether a piece alone takes 1% or more of anything, or an effect. */
const big = (h: HeroProfile, m: ReturnType<typeof wearMoves>) => m.down.some((t) => t === 'an effect lost' || (t.endsWith('health') ? -parseFloat(t) > 2 : -parseFloat(t) > 1)) || (m.trade && !m.down.length);

function wear(h: HeroProfile, way: string): number {
  let left = 0, worn = 0;
  if (way === 'near') {
    const ok = h.inventory.filter((i) => !big(h, wearMoves(h, [i])));
    for (const u of lootUpgrades(h, ok)) equip(h, u.item.id);
  } else for (const u of (way === 'all' ? lootUpgrades : freeUpgrades)(h, h.inventory)) { equip(h, u.item.id); worn++; }
  if (way === 'ask' && !worn) { const t = lootUpgrades(h, h.inventory).sort((a, b) => b.gain - a.gain)[0]; if (t) equip(h, t.item.id); }
  left += lootUpgrades(h, h.inventory).length;
  return left;
}

for (const cls of list(process.env.CLS, 'emberwright') as ClassId[]) for (const seed of list(process.env.SEEDS, '1').map(Number)) for (const way of list(process.env.WAYS, 'all,free')) {
  const h: HeroProfile = newHero();
  h.cls = cls;
  toTreasures(h);
  let clock = 0, tier = 1, losses = 0, wins = 0, delves = 0, left = 0, mark = 2;
  const out: string[] = [];
  for (let r = 1; clock < hours * 3600; r++) {
    const past = h.maxTier > 15, key = past && r % 2 === 1;
    const open = SOLO_DUNGEON_IDS.filter((d) => (DUNGEONS[d].unlockTier ?? 1) <= tier);
    const place: DungeonId = key ? [...SOLO_DUNGEON_IDS].sort((a, b) => keyLevelOf(h, b) - keyLevelOf(h, a))[0] : past ? open[r % open.length] : open.sort((a, b) => (DUNGEONS[b].unlockTier ?? 1) - (DUNGEONS[a].unlockTier ?? 1))[0];
    const t = key ? keyTier(h.maxTier) : tier, level = key ? keyLevelOf(h, place) : 0;
    const w = new World({
      seed: (seed * 1000 + r) * 7919, cls, dungeon: place, tier: t, week: 2900, gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId,
      grit: key ? 0 : gritFor(h, place, t), firstClear: t >= h.maxTier, ...(key ? { omens: keyOmens(t, 2900, level), keyLevel: level } : {}),
    });
    const bot = casual ? reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: w.seed }) : reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: w.seed });
    while (w.state !== 'ended' && w.time < 900) { if (w.state === 'draft') w.choose(botChoose(w)); else w.step(bot(w)); }
    const s = w.summary();
    applyRun(h, (seed * 1000 + r) * 7919, s, w.eliteKilled, w.runDrops, w.runEquipped);
    delves++; wins += +s.victory;
    if (!key) { if (s.victory) { losses = 0; tier = Math.min(15, h.maxTier); } else if (++losses >= 2 && tier > 1) { tier--; losses = 0; } }
    left += wear(h, way);
    const worn = new Set(Object.values(h.equipped));
    for (const it of [...h.inventory]) if (!worn.has(it.id)) salvage(h, it.id);
    for (let g = 0; g < 200; g++) {
      const c = equippedItems(h).filter((i) => canUpgrade(h, i).ok).sort((x, y) => x.ilvl - y.ilvl)[0];
      if (!c || !upgradeItem(h, c.id)) break;
    }
    h.passives = botTree(cls, h.level - 1);
    clock += w.time + 60;
    if (clock >= mark * 3600 || clock >= hours * 3600) {
      const p = gearPower(h, equippedItems(h)), k = Math.max(0, ...Object.values(h.keyBest ?? {}).map((n) => n ?? 0));
      out.push(`${mark} h: ${wins}/${delves} t${h.maxTier} +${k} gear ${gearScore(h).toFixed(1)} hp ${Math.round(p.hp)} dmg ${p.dmg.toFixed(2)}`);
      mark += 2;
    }
  }
  console.log(`${cls} ${seed} ${way.padEnd(4)} | ${out.join(' | ')} | left ${left}`);
}
