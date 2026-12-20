// Batch 16 step 5zp (20 Dec 2026): the 5zl panel's co-op duo (Lumen t13, Flue t12, 3 Fill bots) saw max health 565 -> 501
// with no word. Plays that party with the matrix Lumen t13 save and prints every fall in hero 0's max health with the
// code that set it (a trap on Player.maxHp). Finding: World.pickUp at the boss kill wears the boss's item when it scores
// better (itemScore), even with less health on it; the run now floats it over the hero (GameScene maxHpLine).
//   npx tsx tools/maxhpdrop.ts          (seeds 2,3; SEEDS=1,..,8)
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { toolOmens } from './omenopt';
const hero = JSON.parse(readFileSync('tools/heroes/matrix/lumen/hero-t13.json', 'utf8'));
for (const seed of (process.env.SEEDS ?? '2,3').split(',').map(Number)) {
  const bots = fillClasses([{ cls: 'lumen' }]) as never[];
  const w = new World({ seed, dungeon: 'flue', tier: 12, omens: toolOmens(12, seed), cls: 'lumen', gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, party: bots.map((b, k) => ({ cls: b, name: `${b}${k}`, gear: standInGear(equippedItems(hero), BOT_FILL.gearScale), passives: hero.passives })), fillBots: bots.length } as never);
  const P: any = w.heroPlayer(0); let _v = P.maxHp; let shown = 0;
  Object.defineProperty(P, 'maxHp', { get: () => _v, set: (v: number) => { if (v < _v - 0.5 && shown++ < 1) console.log('SET', _v.toFixed(0), '->', v.toFixed(0), new Error().stack!.split('\n').slice(2, 5).join(' | ')); _v = v; } });
  let mh = w.heroPlayer(0).maxHp; let last = '';
  const start = mh;
  while (w.state !== 'ended' && w.time < 600) {
    if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); const opts = w.choicesOf(h); w.use(0); if (h === 0) last = JSON.stringify(opts[pick as any] ?? pick); w.choose(pick, h); continue; }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = botInput(w, 1); w.use(0); return inp; });
    w.step(inputs);
    const m = w.heroPlayer(0).maxHp;
    if (Math.abs(m - mh) > 0.5) { console.log(seed, w.time.toFixed(1), mh.toFixed(0), '->', m.toFixed(0), 'ratio', (m / mh).toFixed(3), 'last pick', last.slice(0,120)); mh = m; }
  }
  console.log(seed, 'start', start.toFixed(0), 'end', mh.toFixed(0), w.summary().victory);
}
