// Batch 16 step 5j (20 Dec 2026): does each room ask something, and does it stay inside pillar 3?
// Per room (a trash or named encounter in a group place, an awake pack on a Halls map): how long it took, how much
// health the player's own hero lost in it (share of max), the hero's lowest health, Fill-bot downs, and whether every
// Fill bot was down at once. The panel's complaint (5i): long rooms that ask nothing, then a room that wipes the bots.
//
//   MODE=group DUNGEON=ashvents TIER=9 HERO=<save.json> PLAYER=avg|casual|still|bot (bot = the client's autopilot) SEEDS=1,...,10 npx tsx tools/roomfeel.ts
//   MODE=delve1|delve2|delve3 CLS=emberwright (a fresh save's first three Kiln delves, as tools/dmgtaken.ts)
//   MODE=solo DUNGEON=coldmarrow TIER=3 HERO=<save.json> (a solo place on its Halls map, no party; step 5s, 20 Dec)
//   MODE=solo ... OMENS=client WEEK=2972 HEAT=client plays what the game gives that save (step 5w, 20 Dec): the week's
//   Omens (toolOmens), the delve's Heat from the save's run count (heatForRun, as client/main.ts) and its unlock level.
//   Unset, a solo run has no Omens and no Heat (5s numbers), which is far kinder at high tiers.
//   VERBOSE=1 prints every room.
//
// Summary per run set: room length median and longest by kind (trash / named / hard), rooms that hurt the hero
// (lost >= ASK, default 0.15 of max), rooms with no hit on the hero, bot downs per room, runs with every bot down at
// once before the boss door, wins.
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens, toolRules } from './omenopt';
import { heatForRun } from '../sim/content/heat';

const mode = process.env.MODE ?? 'group';
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const player = process.env.PLAYER ?? 'avg';
const ASK = Number(process.env.ASK ?? 0.15);
const BURST = Number(process.env.BURST ?? 7);
const STILL_R = Number(process.env.STILL_R ?? 260);
const hero: (HeroProfile & { cls?: ClassId }) | null = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : null;
const cls = (process.env.CLS ?? hero?.cls ?? 'emberwright') as ClassId;

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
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

interface Room { id: string; kind: string; t0: number; t1: number; lost: number; low: number; hits: number; downs: number; allDown: boolean; burst: number; log: [number, number][] }

function kindOf(w: World, id: string): string {
  const d = w.dungeonDef as unknown as { named?: string[]; hard?: string[] };
  if (d.named?.includes(id)) return 'named';
  if (d.hard?.includes(id)) return 'hard';
  return 'trash';
}

function makeWorld(seed: number): World {
  if (mode === 'group') {
    const tier = Number(process.env.TIER ?? 9);
    const bots = fillClasses([{ cls }]) as ClassId[];
    return new World({
      seed, dungeon: (process.env.DUNGEON ?? 'ashvents') as 'ashvents', tier, omens: toolOmens(tier, seed), cls,
      ...(hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: Number(process.env.LVL ?? 9) }),
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hero ? { gear: standInGear(equippedItems(hero), BOT_FILL.gearScale), passives: hero.passives } : {}) })),
      fillBots: bots.length,
    } as never);
  }
  if (mode === 'solo') {
    const tier = Number(process.env.TIER ?? 3);
    return new World({
      seed, dungeon: (process.env.DUNGEON ?? 'coldmarrow') as 'coldmarrow', tier, cls, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier),
      ...(hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: Number(process.env.LVL ?? 4) }),
      ...(process.env.HEAT ? { heat: process.env.HEAT === 'client' ? heatForRun(hero?.runs ?? 0, (process.env.DUNGEON ?? 'coldmarrow') as 'coldmarrow') : process.env.HEAT } : {}),
      ...(process.env.HEAT === 'client' && hero ? { unlockLevel: hero.level, runsDone: hero.runs ?? 0 } : {}),
    } as never);
  }
  const runsDone = mode === 'delve1' ? 0 : mode === 'delve2' ? 1 : 2;
  const lvl = runsDone + 1;
  return new World({ seed, dungeon: 'kiln', tier: 1, cls, heroLevel: lvl, unlockLevel: lvl, halls: true, runsDone, firstDelve: mode === 'delve1' } as never);
}

function play(w: World, drive: (w: World) => Input): { rooms: Room[]; win: boolean; t: number; allDownBeforeBoss: boolean } {
  const boss = w.dungeonDef.boss;
  const rooms: Room[] = [];
  const open = new Map<string, Room>();
  const n = w.heroes.length;
  const wasUp = new Array(n).fill(true);
  let allDownBeforeBoss = false;
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h);
      const pick = botChoose(w);
      w.use(0);
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => {
      w.use(i);
      const inp = i === 0 ? drive(w) : botInput(w, 1);
      w.use(0);
      return inp;
    });
    w.step(n > 1 ? inputs : inputs[0]);
    const inBoss = w.encounterDef.id === boss;
    // Which rooms are live now.
    const live: string[] = [];
    if (w.halls) {
      w.halls.packs.forEach((p, k) => {
        if (p.enc === 'shrine') return;
        const key = `${k}:${p.enc}`;
        if (p.state === 'awake') live.push(key);
        if (p.state === 'awake' && !open.has(key)) { const r: Room = { id: p.enc, kind: p.main ? 'named' : p.role === 'E' ? 'named' : 'trash', t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [] }; open.set(key, r); rooms.push(r); }
        if (p.state === 'cleared' && open.has(key)) { open.get(key)!.t1 = w.time; open.delete(key); }
      });
    } else if (!inBoss && w.phase === 'fight') {
      const key = `${w.encounter}:${w.encounterDef.id}`;
      live.push(key);
      if (!open.has(key)) { const r: Room = { id: w.encounterDef.id, kind: kindOf(w, w.encounterDef.id), t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [] }; open.set(key, r); rooms.push(r); }
      open.get(key)!.t1 = w.time;
    }
    // The boss fight as its own row (step 5s: "never hurt in 4 rooms and the boss").
    if (!live.length && inBoss && w.encounterDef.id === boss && w.enemies.some((e) => e.alive)) {
      if (!open.has('boss')) { const r: Room = { id: boss, kind: 'boss', t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [] }; open.set('boss', r); rooms.push(r); }
      open.get('boss')!.t1 = w.time;
      live.push('boss');
    }
    const cur = live.length ? open.get(live[0]) : undefined;
    if (!cur) continue;
    if (w.halls) cur.t1 = w.time;
    for (const ev of w.events) {
      if (ev.type !== 'playerHurt' || ev.amount <= 0 || (ev.hero ?? 0) !== 0) continue;
      const a = ev.amount / w.heroPlayer(0).maxHp;
      cur.lost += a;
      cur.hits++;
      // The worst BURST s window: the most health lost in any BURST seconds of the room ("379 to 107 in 7 s").
      cur.log.push([w.time, a]);
      while (cur.log.length && cur.log[0][0] < w.time - BURST) cur.log.shift();
      cur.burst = Math.max(cur.burst, cur.log.reduce((t, x) => t + x[1], 0));
    }
    const p0 = w.heroPlayer(0);
    cur.low = Math.min(cur.low, Math.max(0, p0.hp) / p0.maxHp);
    let botsDown = 0;
    for (let k = 1; k < n; k++) {
      const up = w.heroPlayer(k).hp > 0;
      if (wasUp[k] && !up) cur.downs++;
      wasUp[k] = up;
      if (!up) botsDown++;
    }
    if (n > 1 && botsDown === n - 1) { cur.allDown = true; if (cur.kind !== 'boss') allDownBeforeBoss = true; }
  }
  return { rooms, win: w.summary().victory, t: w.time, allDownBeforeBoss };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);

const all: Room[] = [];
let wins = 0, wipes = 0;
const firstHurt: number[] = [];
for (const seed of seeds) {
  const w = makeWorld(seed);
  const r = play(w, driver(seed));
  if (r.win) wins++;
  if (r.allDownBeforeBoss) wipes++;
  all.push(...r.rooms);
  const fh = r.rooms.findIndex((x) => x.kind !== 'boss' && x.lost >= ASK);
  firstHurt.push(fh < 0 ? 99 : fh + 1);
  if (process.env.VERBOSE) {
    console.log(`seed ${seed}: ${r.win ? 'WIN' : 'LOSS'} t=${r.t.toFixed(0)} rooms=${r.rooms.length}${r.allDownBeforeBoss ? ' ALL BOTS DOWN' : ''}`);
    for (const x of r.rooms) console.log(`   ${x.kind.padEnd(5)} ${x.id.padEnd(18)} ${(x.t1 - x.t0).toFixed(0).padStart(3)} s  lost ${pct(x.lost).padStart(4)} low ${pct(x.low).padStart(4)} hits ${String(x.hits).padStart(3)} burst ${pct(x.burst).padStart(4)} downs ${x.downs}${x.allDown ? ' ALL' : ''}`);
  }
}
console.log(`\n## ${mode} ${mode === 'group' || mode === 'solo' ? `${process.env.DUNGEON ?? (mode === 'solo' ? 'coldmarrow' : 'ashvents')} t${process.env.TIER ?? (mode === 'solo' ? 3 : 9)}` : 'kiln t1'} ${cls} (player ${player}${process.env.HERO ? `, ${process.env.HERO.split('/').pop()}` : ''}) seeds ${seeds.length}`);
console.log(`wins ${wins}/${seeds.length} | runs with every bot down at once before the boss ${wipes}/${seeds.length} | first room costing >= ${pct(ASK)} (median room #) ${med(firstHurt)}`);
console.log(`| kind | rooms | length median | longest | lost median | rooms costing >= ASK | rooms with no hit | hero low median | worst ${BURST} s median | worst ${BURST} s max | bot downs / room |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const kind of ['trash', 'named', 'hard', 'boss']) {
  const rs = all.filter((x) => x.kind === kind);
  if (!rs.length) continue;
  const len = rs.map((x) => x.t1 - x.t0);
  console.log(`| ${kind} | ${rs.length} | ${med(len).toFixed(0)} s | ${Math.max(...len).toFixed(0)} s | ${pct(med(rs.map((x) => x.lost)))} | ${pct(rs.filter((x) => x.lost >= ASK).length / rs.length)} | ${pct(rs.filter((x) => x.hits === 0).length / rs.length)} | ${pct(med(rs.map((x) => x.low)))} | ${pct(med(rs.map((x) => x.burst)))} | ${pct(Math.max(...rs.map((x) => x.burst)))} | ${(rs.reduce((s, x) => s + x.downs, 0) / rs.length).toFixed(2)} |`);
}
