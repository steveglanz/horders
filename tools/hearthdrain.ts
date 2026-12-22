// Batch 16 step 5zp (20 Dec 2026): the 5zl panel's veteran (hero-h10-keys, Kiln t15) lost 238 -> 67 of 986 in "Hold the
// hearth" with no foe near and no name over the hero. What took it? Plays the saved hero alone in Kiln t15 runs and books
// every hit on the hero while a Hold the hearth job is on: cause/blow, and whether a foe stood within NEAR.
//   HERO=tools/heroes/hero-h10-keys.json SEEDS=1,..,40 PLAYER=casual|still npx tsx tools/hearthdrain.ts
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const hero: HeroProfile & { cls?: ClassId } = JSON.parse(readFileSync(process.env.HERO ?? 'tools/heroes/hero-h10-keys.json', 'utf8'));
const cls = (hero.cls ?? 'emberwright') as ClassId;
const seeds = (process.env.SEEDS ?? Array.from({ length: 40 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const tier = Number(process.env.TIER ?? 15);
const NEAR = 260;
const player = process.env.PLAYER ?? 'casual';
const by = new Map<string, { a: number; n: number; far: number }>();
let rooms = 0;
for (const seed of seeds) {
  const w = new World({ seed, dungeon: 'kiln', tier, omens: toolOmens(tier, seed), cls, gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, halls: true } as never);
  const drive: (w: World) => Input = player === 'still'
    ? (x) => { const i = botInput(x, 1); return x.hearthJob ? { ...i, x: 0, y: 0 } : i; }
    : reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  const p0 = w.player;
  const W = w as unknown as { noteHurt: (p: unknown, a: number, c: string, b: string) => void };
  const note = W.noteHurt.bind(w);
  W.noteHurt = (p, a, c, b) => {
    if (p === p0 && a > 0 && w.hearthJob) {
      const near = w.enemies.some((e) => e.alive && (e.x - p0.x) ** 2 + (e.y - p0.y) ** 2 < NEAR ** 2);
      const k = b || c;
      const v = by.get(k) ?? { a: 0, n: 0, far: 0 };
      v.a += a / p0.maxHp; v.n++; if (!near) v.far += a / p0.maxHp;
      by.set(k, v);
    }
    note(p, a, c, b);
  };
  let inJob = false;
  while (w.state !== 'ended' && w.time < 600) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    w.step(drive(w));
    if (w.hearthJob && !inJob) rooms++;
    inJob = !!w.hearthJob;
  }
}
console.log(`Kiln t${tier} ${cls} ${player}: ${rooms} Hold the hearth rooms on ${seeds.length} seeds`);
console.log('| source | hits | max health lost (sum of rooms) | of it with no foe within 260 |');
console.log('|---|---|---|---|');
for (const [k, v] of [...by.entries()].sort((x, y) => y[1].a - x[1].a)) console.log(`| ${k} | ${v.n} | ${Math.round(v.a * 100)}% | ${Math.round(v.far * 100)}% |`);
