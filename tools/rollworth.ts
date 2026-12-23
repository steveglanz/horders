// Batch 16 step 5zzzo (23 Dec 2026): how often a "better roll" (sim/hero.ts betterRoll) is weaker for the hero who holds it.
// No fights: for every worn Treasure of each save it makes N copies of the same rarity and item level, and judges each
// one betterRoll takes by what its stats do for this hero (item score with crit past 100% left out).
//   [N=2000] npx vite-node tools/rollworth.ts <hero.json> ...   (a few seconds a save)
import { readFileSync } from 'fs';
import { BASE_CRIT, STAT_SCORE, betterRoll, critMult, equippedItems, loadoutFrom, makeItem, toTreasures, treeCritOf, type HeroProfile } from '../sim/hero';
import { TREASURES, type Item } from '../sim/content/items';
import { Rng } from '../sim/rng';

const N = Number(process.env.N ?? 2000);
const line = (name: string, c: Record<string, number>): void => {
  const of = (k: string) => `${c[k] ?? 0} (${(100 * (c[k] ?? 0) / Math.max(1, c.taken ?? 0)).toFixed(1)}%)`;
  console.log(`${name}: ${c.copies ?? 0} copies, ${c.taken ?? 0} called better; weaker ${of('weaker')}, under 2% better ${of('thin')}, less damage ${of('damage')}, some stat that works falls ${of('falls')}, better for the hero but not taken ${c.missed ?? 0}`);
};
const all: Record<string, number> = {};
for (const file of process.argv.slice(2)) {
  const h: HeroProfile = JSON.parse(readFileSync(file, 'utf8'));
  toTreasures(h);
  const cls = h.cls ?? 'emberwright';
  const one: Record<string, number> = {};
  const add = (k: string) => { one[k] = (one[k] ?? 0) + 1; all[k] = (all[k] ?? 0) + 1; };
  for (const held of equippedItems(h)) {
    if (!held.treasure) continue;
    const rest = equippedItems(h).filter((i) => i !== held);
    const worth = (stats: Item['stats']) => {
      const lo = loadoutFrom(h.passives, [...rest, { ...held, stats }]);
      const crit = 100 * (BASE_CRIT + lo.critBonus + treeCritOf(cls, h.passives));
      const own = stats.reduce((a, s) => a + (s.stat === 'crit' ? s.value : 0), 0);
      const use = (s: Item['stats'][number]) => (s.stat === 'crit' ? Math.max(0, own - Math.max(0, crit - 100)) : s.value) * STAT_SCORE[s.stat];
      const by = Object.fromEntries(stats.map((s) => [s.stat, use(s)])) as Record<string, number>;
      return { by, score: stats.reduce((a, s) => a + use(s), 0), damage: lo.dmgMult * lo.hasteMult * (1 + Math.min(1, crit / 100) * (critMult(h) - 1)) };
    };
    const was = worth(held.stats);
    for (let s = 1; s <= N; s++) {
      const copy = makeItem(new Rng(s * 7919), 'i999', held.slot, held.rarity, held.ilvl, cls, TREASURES[held.treasure].place, TREASURES[held.treasure]);
      copy.slot = held.slot;
      if (held.strong && !copy.strong) continue;
      add('copies');
      const roll = betterRoll(copy, held, h);
      if (!roll) { if (worth(copy.stats).score >= was.score * 1.02) add('missed'); continue; }
      const now = worth(roll.stats);
      add('taken');
      if (now.score < was.score) add('weaker');
      else if (now.score < was.score * 1.02 - 1e-9) add('thin');
      if (now.damage < was.damage - 1e-9) add('damage');
      if (Object.keys({ ...was.by, ...now.by }).some((k) => (now.by[k] ?? 0) < (was.by[k] ?? 0) - 1e-9)) add('falls');
    }
  }
  line(file.split('/').slice(-3).join('/'), one);
}
line('All', all);
