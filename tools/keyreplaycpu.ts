// Security batch S step 7 part 2, first check: does replaying a whole Delver's Key run fit Supabase's Edge Function
// CPU limit (2 s of CPU per request, https://supabase.com/docs/guides/functions/limits)?
//
// Plays Key runs with the bot exactly as the client logs them (quantized input -> RunLog -> World.step, picks logged),
// then replays each log on a fresh World the way the quick-delve function replays a Quick Delve (replayRun, no bot) and
// times only the replay: CPU of the JS thread (process.threadCpuUsage), and of the whole process (with V8's background
// compile and GC threads) as an upper bound. Checks the replay lands on the same end (tick, win, hp).
//
// Usage (defaults shown):
//   CLASSES=bulwark,duskblade,emberwright,lumen,slagbinder PLACES=kiln,foundry,glarewell,coldmarrow,wrackline \
//   LEVELS=30 SEEDS=1 HERO=t13 MAXTIER=13 OUT=<dir to save claims> npx tsx tools/keyreplaycpu.ts
//   COLD=<claim.json> npx tsx tools/keyreplaycpu.ts   (one replay in a fresh process: the first request a worker serves)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { World, type WorldOptions } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { quantize, replayRun, RunLog, type RunOp } from '../sim/runlog';
import { equippedItems, type HeroProfile } from '../sim/hero';
import { keyOmens, keyTier } from '../sim/content/keys';

const cpuMs = (t: NodeJS.CpuUsage) => (t.user + t.system) / 1000;

function replay(opts: WorldOptions, ops: RunOp[]) {
  const c0 = process.cpuUsage();
  const t0 = process.threadCpuUsage();
  const w0 = performance.now();
  const w = new World(opts);
  replayRun(w, ops, { op: 0, done: 0 });
  // cpu: this thread only (the JS thread); all: the whole process, with V8's background compile and GC threads.
  return { cpu: cpuMs(process.threadCpuUsage(t0)), all: cpuMs(process.cpuUsage(c0)), wall: performance.now() - w0, w };
}

if (process.env.COLD) {
  const c = JSON.parse(readFileSync(process.env.COLD, 'utf8')) as { opts: WorldOptions; ops: RunOp[] };
  const r = replay(c.opts, c.ops);
  console.log(JSON.stringify({ cold: process.env.COLD, cpu: Math.round(r.cpu), all: Math.round(r.all), wall: Math.round(r.wall), ticks: r.w.tick, won: r.w.victory }));
  process.exit(0);
}

const classes = (process.env.CLASSES ?? 'bulwark,duskblade,emberwright,lumen,slagbinder').split(',');
const places = (process.env.PLACES ?? 'kiln,foundry,glarewell,coldmarrow,wrackline').split(',');
const levels = (process.env.LEVELS ?? '30').split(',').map(Number);
const seeds = (process.env.SEEDS ?? '1').split(',').map(Number);
const heroFile = process.env.HERO ?? 't13';
const week = Number(process.env.WEEK ?? 2900);
const out = process.env.OUT;
if (out) mkdirSync(out, { recursive: true });

const rows: { cls: string; place: string; level: number; seed: number; won: boolean; time: number; ticks: number; ops: number; bytes: number; cpu: number; perK: number; same: boolean }[] = [];
for (const cls of classes) {
  const hero: HeroProfile = JSON.parse(readFileSync(`tools/heroes/matrix/${cls}/hero-${heroFile}.json`, 'utf8'));
  const tier = keyTier(Number(process.env.MAXTIER ?? hero.maxTier));
  for (const place of places) for (const level of levels) for (const seed of seeds) {
    // The options a Key run starts with in client/main.ts startRun (solo place, no bots, no heat or dares).
    const opts: WorldOptions = {
      seed, cls: cls as 'lumen', dungeon: place as 'kiln', tier, week, halls: true,
      omens: keyOmens(tier, week, level), keyLevel: level, grit: 0, firstClear: false,
      gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId,
      unlockLevel: hero.level, stance: hero.stance, runsDone: 50,
    };
    const w = new World(opts);
    const log = new RunLog();
    while (w.state !== 'ended' && w.time < 1800) {
      if (w.state === 'draft') { const i = botChoose(w); w.choose(i, 0); log.pick(i, 0); continue; }
      const q = quantize(botInput(w, 1));
      log.step(q);
      w.step(q);
    }
    const r = replay(opts, log.ops);
    const same = r.w.tick === w.tick && r.w.victory === w.victory && r.w.player.hp === w.player.hp;
    const bytes = JSON.stringify({ opts, ops: log.ops }).length;
    if (out) writeFileSync(`${out}/${cls}-${place}-k${level}-s${seed}.json`, JSON.stringify({ opts, ops: log.ops }));
    const row = { cls, place, level, seed, won: w.victory, time: Math.round(w.time), ticks: w.tick, ops: log.ops.length, bytes, cpu: Math.round(r.cpu), perK: +(r.cpu / w.tick * 1000).toFixed(1), same };
    rows.push(row);
    console.log(`${cls.padEnd(11)} ${place.padEnd(10)} t${tier} +${level} s${seed}: ${w.victory ? 'win ' : 'loss'} ${String(row.time).padStart(4)} s, ${row.ticks} ticks, ${row.ops} ops, ${(bytes / 1024).toFixed(0)} KB, replay ${row.cpu} ms CPU (${row.perK} ms/1000 ticks)${same ? '' : ' MISMATCH'}`);
  }
}
const cpus = rows.map((r) => r.cpu).sort((a, b) => a - b);
const perK = rows.map((r) => r.perK).sort((a, b) => a - b);
console.log(`\n${rows.length} runs, ${rows.filter((r) => r.won).length} wins, ${rows.filter((r) => !r.same).length} mismatches`);
console.log(`replay CPU ms: median ${cpus[cpus.length >> 1]}, max ${cpus[cpus.length - 1]}`);
console.log(`ms per 1000 ticks: median ${perK[perK.length >> 1]}, max ${perK[perK.length - 1]} (2000 ms buys ${Math.floor(2000 / perK[perK.length - 1] * 1000 / 30)} s of the slowest place)`);
