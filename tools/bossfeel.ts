// Batch 16 step 5za (20 Dec 2026): does a boss ask anything of a player who stands still? The 5z panel fought each boss
// by hand for 30 s and lost little (small phone 30/243 at Coldmarrow t4, min-maxer "rewarded standing still next to
// her" at Kiln t15). This plays the panel's saves through the boss fight and books, for the player's own hero only:
// the fight's length, health lost over the fight and per 30 s, downs, and what took it (World.noteHurt by attack name or
// foe), split into hits a moving player can step out of (a mark or a cast: the hit carries an attack name) and the rest.
//
//   PLAYER=still|casual|avg|bot (default all four)
//     still   the autopilot's buttons, but no move and no Roll while a foe is within 260 (stands and presses buttons)
//     casual  reactBot 0.5 s, forgets 90% of marks (the softest player the floor is set for)
//     avg     reactBot 0.3 s, forgets 20% (a player who moves out of marks)
//     bot     the client's autopilot (botInput)
//   MODE=solo DUNGEON=coldmarrow TIER=4 HERO=tools/heroes/hero-t4.json OMENS=client WEEK=2972 HEAT=client SEEDS=1,..,12
//   MODE=group DUNGEON=ashvents TIER=9 HERO=<save.json> (Fill bots as the game gives them)
//   VERBOSE=1 prints each seed; TOP=4 sources per player.
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens, toolRules } from './omenopt';
import { heatForRun } from '../sim/content/heat';
import { botTree } from '../sim/content/trees';

const mode = process.env.MODE ?? 'solo';
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number);
const players = (process.env.PLAYER ?? 'still,casual,avg,bot').split(',');
const STILL_R = Number(process.env.STILL_R ?? 260);
const STILL_BOSS = process.env.STILL_BOSS === '1';
const TOP = Number(process.env.TOP ?? 6);
// Step 5zs: the panel's hand window starts when its `auto` skip ends, a few s after boss-up. WIN_AT=s after boss-up
// (default 10) books net on screen, party-move marks met and what took it over the next 30 s.
const WIN_AT = Number(process.env.WIN_AT ?? 10);
const hero: (HeroProfile & { cls?: ClassId; runs?: number }) | null = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : null;
const cls = (process.env.CLS ?? hero?.cls ?? 'emberwright') as ClassId;
const dungeon = process.env.DUNGEON ?? (mode === 'group' ? 'ashvents' : 'coldmarrow');
const tier = Number(process.env.TIER ?? (mode === 'group' ? 9 : 4));

function driver(player: string, seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'avg') return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
  return (w) => {
    const inp = botInput(w, 1);
    const p = w.player;
    // STILL_BOSS=1: once the boss is up, never move at any range (the panel's ranged heroes stood well back from her).
    const near = (STILL_BOSS && w.bossUp) || w.enemies.some((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < STILL_R ** 2);
    return near ? { ...inp, x: 0, y: 0, roll: false } : inp;
  };
}

function makeWorld(seed: number): World {
  const gear = hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: Number(process.env.LVL ?? 9) };
  if (mode === 'group') {
    const bots = fillClasses([{ cls }]) as ClassId[];
    return new World({
      // halls + tier rules as the client plays every place with a map (main.ts; the gate plays the same).
      seed, dungeon, tier, cls, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier), ...gear,
      // As client/main.ts builds Fill with bots: stand-in gear, each bot its own talent tree (botTree) and the hero's level
      // as unlockLevel (which skills a bot has), partySize set.
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hero ? { gear: standInGear(equippedItems(hero), BOT_FILL.gearScale), passives: botTree(b, hero.level - 1), unlockLevel: hero.level } : {}) })),
      partySize: 1 + bots.length, fillBots: bots.length, ...(hero ? { unlockLevel: hero.level } : {}),
    } as never);
  }
  return new World({
    seed, dungeon, tier, cls, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier), ...gear,
    ...(process.env.HEAT ? { heat: process.env.HEAT === 'client' ? heatForRun(hero?.runs ?? 0, dungeon as 'coldmarrow') : process.env.HEAT } : {}),
    ...(process.env.HEAT === 'client' && hero ? { unlockLevel: hero.level, runsDone: hero.runs ?? 0 } : {}),
  } as never);
}

// Step 5zh: the panel reads health on screen (start -> end of its 30 s), so book what a player SEES too: healed (any
// rise in health, from leech, heals, regen) and the net change over the first 30 s of the fight (or the whole fight if
// shorter). Gross lost minus healed is what the screen shows.
interface Fight { seed: number; reached: boolean; win: boolean; len: number; lost: number; downs: number; low: number; named: number; src: Map<string, number>; healed: number; net30: number; win30: number; src30: Map<string, number>; bins: number[]; firstMark: number; marks: number; marksW: number; netW: number; hpW: number }

function play(player: string, seed: number): Fight {
  const w = makeWorld(seed);
  const drive = driver(player, seed);
  const p0 = w.heroPlayer(0);
  const f: Fight = { seed, reached: false, win: false, len: 0, lost: 0, downs: 0, low: 1, named: 0, src: new Map(), healed: 0, net30: 0, win30: 0, src30: new Map(), bins: [], firstMark: -1, marks: 0, marksW: 0, netW: 0, hpW: -1 };
  let inBoss = false, t0 = 0, wasUp = true, hp0 = 0, lastHp = 0;
  const W = w as unknown as { noteHurt: (p: unknown, a: number, c: string, b: string) => void };
  const note = W.noteHurt.bind(w);
  W.noteHurt = (p, a, c, b) => {
    if (inBoss && p === p0 && a > 0) {
      const share = a / p0.maxHp;
      f.lost += share;
      if (b) f.named += share;
      const k = b ? `${b} (${c})` : c;
      f.src.set(k, (f.src.get(k) ?? 0) + share);
      // When in the fight it landed (15 s bins), and what took it in the first 30 s (the panel's window).
      const bin = Math.floor((w.time - t0) / 15);
      f.bins[bin] = (f.bins[bin] ?? 0) + share;
      if (w.time - t0 <= 30) f.src30.set(k, (f.src30.get(k) ?? 0) + share);
    }
    note(p, a, c, b);
  };
  const n = w.heroes.length;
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
    const boss = w.encounterDef.id === w.dungeonDef.boss && w.enemies.some((e) => e.alive && e.def.rank === 'boss');
    if (boss && !inBoss) { inBoss = true; f.reached = true; t0 = w.time; hp0 = lastHp = p0.hp; }
    if (inBoss) {
      f.len = w.time - t0;
      if (p0.hp > lastHp && lastHp > 0) f.healed += (p0.hp - lastHp) / p0.maxHp;
      lastHp = p0.hp;
      for (const ev of w.events) if (ev.type === 'castDone' && (ev as { id?: string }).id === 'together') {
        f.marks++;
        if (f.firstMark < 0) f.firstMark = f.len;
        if (f.len >= WIN_AT && f.len <= WIN_AT + 30) f.marksW++;
      }
      if (f.len >= WIN_AT && f.hpW < 0) f.hpW = p0.hp;
      if (f.hpW >= 0 && f.len <= WIN_AT + 30) f.netW = (f.hpW - Math.max(0, p0.hp)) / p0.maxHp;
      if (f.len <= 30) { f.net30 = (hp0 - Math.max(0, p0.hp)) / p0.maxHp; f.win30 = f.len; }
      f.low = Math.min(f.low, Math.max(0, p0.hp) / p0.maxHp);
      const up = p0.hp > 0;
      if (wasUp && !up) f.downs++;
      wasUp = up;
    }
  }
  f.win = w.summary().victory;
  return f;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
console.log(`\n## bossfeel ${mode} ${dungeon} t${tier} ${cls}${process.env.HERO ? ` (${process.env.HERO.split('/').pop()})` : ''} omens ${process.env.OMENS ?? 'none'} seeds ${seeds.length}`);
console.log('| player | reached boss | wins | fight median | lost per fight median | lost per 30 s median | healed per 30 s median | net on screen first 30 s median | net in hand window | party marks in window (fights with one) | first mark median | named share of lost | downs in fight | low median | top sources (lost per 30 s, pooled) |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const pl of players) {
  const fs = seeds.map((s) => play(pl, s));
  const r = fs.filter((x) => x.reached && x.len > 1);
  const all = new Map<string, number>();
  let tot = 0, named = 0, secs = 0;
  for (const x of r) { for (const [k, v] of x.src) all.set(k, (all.get(k) ?? 0) + v); tot += x.lost; named += x.named; secs += x.len; }
  // Each source as health lost per 30 s of boss fight (all reached fights pooled), so still and moving compare per source.
  const tops = [...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP).map(([k, v]) => `${k} ${pct((v / (secs || 1)) * 30)}`).join(', ');
  console.log(`| ${pl} | ${r.length}/${fs.length} | ${fs.filter((x) => x.win).length} | ${med(r.map((x) => x.len)).toFixed(0)} s | ${pct(med(r.map((x) => x.lost)))} | ${pct(med(r.map((x) => (x.lost / x.len) * 30)))} | ${pct(med(r.map((x) => (x.healed / x.len) * 30)))} | ${pct(med(r.map((x) => x.net30)))} | ${pct(med(r.filter((x) => x.hpW >= 0).map((x) => x.netW)))} | ${r.filter((x) => x.marksW > 0).length}/${r.length} | ${med(r.filter((x) => x.firstMark >= 0).map((x) => x.firstMark)).toFixed(0)} s | ${pct(named / (tot || 1))} | ${r.reduce((s, x) => s + x.downs, 0)} | ${pct(med(r.map((x) => x.low)))} | ${tops} |`);
  if (process.env.VERBOSE) for (const x of r) console.log(`   seed ${x.seed} ${x.win ? 'WIN ' : 'LOSS'} ${x.len.toFixed(0)} s lost ${pct(x.lost)} (${pct((x.lost / x.len) * 30)}/30 s) low ${pct(x.low)} downs ${x.downs} healed ${pct(x.healed)} net first ${x.win30.toFixed(0)} s ${pct(x.net30)} window ${pct(x.netW)} marks ${x.marks} (window ${x.marksW}) first ${x.firstMark.toFixed(0)} s`);
  if (process.env.VERBOSE) for (const x of r) console.log(`   seed ${x.seed} lost per 15 s: ${Array.from(x.bins, (v) => pct(v ?? 0)).join(' ')} | first 30 s: ${[...x.src30.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}`);
}
