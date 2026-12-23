// Batch L step L7b (21 Dec 2026): Key +KEY wins on a save, no fights played (applyRun on a won summary, 5 places x 100 seeds):
// how often a WORN piece gets better (a better piece in the chest, or a worn Treasure raised/rerolled by a copy).
//   HERO=save.json [KEY=43|own] [LIFTS=-1,1] npx vite-node tools/keyups.ts   (LIFTS = KEYS.lootOver values; -1 = before L7b)
import { readFileSync } from 'fs';
import { applyRun, equippedItems, keyLevelOf, gearUpgrades, heroScore, HeroProfile } from '../sim/hero';
import { KEYS } from '../sim/content/keys';
import { SOLO_DUNGEON_IDS } from '../sim/content/dungeon';
const raw = readFileSync(process.env.HERO!, 'utf8');
const key = process.env.KEY ?? '43'; // own = the save's own Key in each place
for (const L of (process.env.LIFTS ?? '-1,1').split(',').map(Number)) {
  KEYS.lootOver = L;
  let n = 0, up = 0, piece = 0, raised = 0;
  for (const d of SOLO_DUNGEON_IDS) for (let s = 1; s <= 100; s++) {
    const h: HeroProfile = JSON.parse(raw);
    const before = new Map(equippedItems(h).map((i) => [i.id, heroScore(h, i)]));
    const rw = applyRun(h, s * 31 + 7, { victory: true, tier: 15, keyLevel: key === 'own' ? keyLevelOf(h, d) : Number(key), dungeon: d, fightsCleared: 3, time: 200 } as any, false, [], []);
    const p = gearUpgrades(h, rw.items ?? []).length > 0;
    const r = equippedItems(h).some((i) => heroScore(h, i) > (before.get(i.id) ?? Infinity));
    n++; if (p) piece++; if (r) raised++; if (p || r) up++;
  }
  console.log(`lootOver ${L}: ${n} Key +${key} wins; a worn slot got better ${up} (${(100 * up / n).toFixed(0)}%): better piece in the chest ${piece}, worn Treasure raised or rerolled ${raised}`);
}
