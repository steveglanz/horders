// Batch 16 step 5p (20 Dec 2026): "name the damage that adds up". The 5o panel lost 15-70% of health in 1-4 s with no
// name over the hero (5k names only a single hit of BIG_HIT_SHARE). Which hits were these: a ring or cloud ticking, several
// foes at once, or one hit just under the line? This plays the panel's saves where they lost it and logs every hit on the
// player's own hero (World.noteHurt: what took it, the attack name, the amount), then finds each burst: at least BURST_SHARE
// of max health inside BURST_WINDOW seconds. Per burst: was it named (World's playerHurt event carried a name in the
// window), the biggest single hit, the biggest source, and its shape:
//   one-big     a hit at the line (5k names it) was in the window
//   one-under   one hit of 10-15% max health did most of it
//   ticking     one source, 3+ hits (a ring, cloud, beam or fire under you)
//   pack        2+ sources each 25%+ of the burst
//   one-source  one source, 1-2 hits, none at the line (several of one foe's swings)
//
//   MODE=group DUNGEON=ashvents TIER=9 HERO=<save.json> PLAYER=casual|avg|still SEEDS=1,..,8 npx tsx tools/burstfeel.ts
//   MODE=solo DUNGEON=kiln TIER=15 HERO=tools/heroes/hero-h10-keys.json ...   (a saved hero alone in a Halls place)
//   BURST_SHARE=0.25 BURST_WINDOW=2 (defaults); VERBOSE=1 prints every burst.
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { BIG_HIT_SHARE } from '../sim/mastery';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const mode = process.env.MODE ?? 'group';
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const player = process.env.PLAYER ?? 'casual';
const SHARE = Number(process.env.BURST_SHARE ?? 0.25);
const WIN = Number(process.env.BURST_WINDOW ?? 2);
const STILL_R = 260;
const hero: (HeroProfile & { cls?: ClassId }) | null = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : null;
const cls = (process.env.CLS ?? hero?.cls ?? 'emberwright') as ClassId;
const dungeon = process.env.DUNGEON ?? 'ashvents';
const tier = Number(process.env.TIER ?? 9);

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'still') {
    return (w) => {
      const inp = botInput(w, 1);
      const p = w.player;
      const near = w.enemies.some((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < STILL_R ** 2);
      return near ? { ...inp, x: 0, y: 0 } : inp;
    };
  }
  return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
}

function makeWorld(seed: number): World {
  const gear = hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: Number(process.env.LVL ?? 9) };
  if (mode === 'group') {
    const bots = fillClasses([{ cls }]) as ClassId[];
    return new World({
      seed, dungeon, tier, omens: toolOmens(tier, seed), cls, ...gear,
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hero ? { gear: standInGear(equippedItems(hero), BOT_FILL.gearScale), passives: hero.passives } : {}) })),
      fillBots: bots.length,
    } as never);
  }
  return new World({ seed, dungeon, tier, omens: toolOmens(tier, seed), cls, ...gear, halls: true } as never);
}

interface Hit { t: number; a: number; cause: string; blow: string }
interface Burst { seed: number; t: number; lost: number; named: string; hits: Hit[]; shape: string; top: string; topShare: number; biggest: number; boss: boolean }

function shapeOf(hits: Hit[], lost: number): { shape: string; top: string; topShare: number; biggest: number } {
  const by = new Map<string, { a: number; n: number }>();
  for (const h of hits) {
    const k = h.blow || h.cause;
    const v = by.get(k) ?? { a: 0, n: 0 };
    v.a += h.a; v.n++;
    by.set(k, v);
  }
  const srcs = [...by.entries()].sort((x, y) => y[1].a - x[1].a);
  const [top, tv] = srcs[0];
  const biggest = Math.max(...hits.map((h) => h.a));
  let shape: string;
  if (biggest >= BIG_HIT_SHARE) shape = 'one-big';
  else if (biggest >= 0.1 && biggest >= lost * 0.5) shape = 'one-under';
  else if (srcs.filter(([, v]) => v.a >= lost * 0.25).length >= 2) shape = 'pack';
  else if (tv.n >= 3) shape = 'ticking';
  else shape = 'one-source';
  return { shape, top, topShare: tv.a / lost, biggest };
}

const bursts: Burst[] = [];
let namedBig = 0, hitsAll = 0, runs = 0, wins = 0;
for (const seed of seeds) {
  const w = makeWorld(seed);
  const drive = driver(seed);
  const p0 = w.heroPlayer(0);
  const log: Hit[] = [];
  const named: { t: number; name: string }[] = [];
  // Every hit on hero 0 as the world books it (after shields, cuts and the floor).
  const W = w as unknown as { noteHurt: (p: unknown, a: number, c: string, b: string) => void };
  const note = W.noteHurt.bind(w);
  W.noteHurt = (p, a, c, b) => {
    if (p === p0 && a > 0) log.push({ t: w.time, a: a / p0.maxHp, cause: c, blow: b });
    note(p, a, c, b);
  };
  const n = w.heroes.length;
  let cut = 0; // hits before this index already belong to a counted burst
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h);
      const pick = botChoose(w);
      w.use(0);
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = i === 0 ? drive(w) : botInput(w, 1); w.use(0); return inp; });
    w.step(n > 1 ? inputs : inputs[0]);
    for (const ev of w.events) {
      if (ev.type !== 'playerHurt' || (ev.hero ?? 0) !== 0 || ev.amount <= 0) continue;
      hitsAll++;
      if (ev.name) { namedBig++; named.push({ t: w.time, name: ev.name }); }
    }
    // The window ending now.
    let s = log.length;
    while (s > cut && log[s - 1].t >= w.time - WIN) s--;
    const win = log.slice(s);
    const lost = win.reduce((t, h) => t + h.a, 0);
    if (lost >= SHARE) {
      const nm = named.filter((x) => x.t >= win[0].t - 1e-6).map((x) => x.name);
      const boss = w.encounterDef.id === w.dungeonDef.boss;
      bursts.push({ seed, t: win[0].t, lost, named: [...new Set(nm)].join(' '), hits: win, boss, ...shapeOf(win, lost) });
      cut = log.length;
    }
  }
  runs++;
  if (w.summary().victory) wins++;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
console.log(`\n## ${mode} ${dungeon} t${tier} ${cls} (player ${player}${process.env.HERO ? `, ${process.env.HERO.split('/').pop()}` : ''}) seeds ${seeds.length}, wins ${wins}/${runs}`);
console.log(`bursts (>= ${pct(SHARE)} of max health in ${WIN} s): ${bursts.length}, named ${bursts.filter((b) => b.named).length}; hits on the hero ${hitsAll}, named (>= ${pct(BIG_HIT_SHARE)}) ${namedBig}`);
console.log('| shape | bursts | unnamed | in boss fight | lost median | biggest hit median | top source share median |');
console.log('|---|---|---|---|---|---|---|');
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
for (const shape of ['one-big', 'ticking', 'pack', 'one-under', 'one-source']) {
  const bs = bursts.filter((b) => b.shape === shape);
  if (!bs.length) continue;
  console.log(`| ${shape} | ${bs.length} | ${bs.filter((b) => !b.named).length} | ${bs.filter((b) => b.boss).length} | ${pct(med(bs.map((b) => b.lost)))} | ${pct(med(bs.map((b) => b.biggest)))} | ${pct(med(bs.map((b) => b.topShare)))} |`);
}
const tops = new Map<string, number>();
for (const b of bursts.filter((x) => !x.named)) tops.set(b.top, (tops.get(b.top) ?? 0) + 1);
console.log(`unnamed bursts by biggest source: ${[...tops.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (process.env.VERBOSE) {
  for (const b of bursts) {
    const parts = new Map<string, { a: number; n: number }>();
    for (const h of b.hits) { const k = h.blow ? `${h.blow} (${h.cause})` : h.cause; const v = parts.get(k) ?? { a: 0, n: 0 }; v.a += h.a; v.n++; parts.set(k, v); }
    console.log(`  seed ${b.seed} t=${b.t.toFixed(1)} ${b.boss ? 'BOSS ' : ''}${b.shape.padEnd(10)} lost ${pct(b.lost).padStart(4)} biggest ${pct(b.biggest).padStart(3)} named "${b.named}" <- ${[...parts.entries()].map(([k, v]) => `${k} ${pct(v.a)}x${v.n}`).join(', ')}`);
  }
}
