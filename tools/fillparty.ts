// Batch 16 step 5zb (20 Dec 2026): in a bot-filled run, how far do the Fill bots fight from the player, and how often
// do they lift (revive) the player? One hand-played hero plus Fill bots, set up as tools/fillhurt.ts (the client's fill).
//
//   DUNGEON=ashvents TIER=9 CLS=lumen SEEDS=1,...,16 PLAYER=driver npx tsx tools/fillparty.ts
//   PLAYER=avg|casual (tools/fillhurt.ts) or driver: the casual, but it only acts in bursts (DRV_ON s of input, then
//   DRV_OFF s standing still with no input), the way a panel tester's play driver plays: the game runs between commands
//   while the tester reads the screen. That is how the 5z co-op duo's bots ended up 500-1,000 units away.
//   HERO = a directory with <cls>/<HERO_FILE> (default hero-t10.json); bots get standInGear of it.
//   LEASH=0 turns FILL_LEASH off (main before this step).
//
// Per run: player downs, lifts (a revive of the player by a Fill bot), rooms (trash encounters fought), and in room
// fights the share of time each living bot stood further than FAR (default the Lumen's heal reach, 500) from the living
// player, and each run's furthest bot distance in a room fight. Prints one row per class.
import { existsSync, readFileSync } from 'fs';
import { World, FILL_LEASH } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const classes = (process.env.CLS ?? 'lumen').split(',') as ClassId[];
const seeds = (process.env.SEEDS ?? Array.from({ length: 16 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const dungeon = process.env.DUNGEON ?? 'ashvents';
const tier = Number(process.env.TIER ?? 9);
const FAR = Number(process.env.FAR ?? 500);
const player = process.env.PLAYER ?? 'driver';
const dir = process.env.HERO ?? 'tools/heroes/matrix';
const file = process.env.HERO_FILE ?? 'hero-t10.json';
const ON = Number(process.env.DRV_ON ?? 1);
const OFF = Number(process.env.DRV_OFF ?? 1.5);
if (process.env.LEASH === '0') { FILL_LEASH.walk = 0; FILL_LEASH.fight = 0; }

function driver(seed: number): (w: World) => Input {
  const casual = reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'casual') return casual;
  if (player === 'avg') return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
  return (w) => {
    const inp = casual(w);
    return w.time % (ON + OFF) < ON ? inp : { x: 0, y: 0 };
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

for (const cls of classes) {
  const f = `${dir}/${cls}/${file}`;
  const hp: HeroProfile | null = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  const bots = fillClasses([{ cls }]) as ClassId[];
  let wins = 0;
  const downs: number[] = [], lifts: number[] = [], roomsN: number[] = [], farShare: number[] = [], maxFar: number[] = [], times: number[] = [];
  for (const seed of seeds) {
    const w = new World({
      seed, dungeon: dungeon as 'ashvents', tier, omens: toolOmens(tier, seed), cls,
      ...(hp ? { gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, nextItemId: hp.nextItemId } : {}),
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hp ? { gear: standInGear(equippedItems(hp), BOT_FILL.gearScale), passives: hp.passives } : {}) })),
      fillBots: bots.length,
    } as never);
    const drive = driver(seed);
    const boss = w.dungeonDef.boss;
    const n = w.heroes.length;
    let down = 0, lift = 0, wasUp = true, far = 0, ticks = 0, mx = 0;
    const rooms = new Set<number>();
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
      w.step(inputs);
      for (const ev of w.events) if (ev.type === 'revive' && ev.hero === 0 && ev.by !== undefined && ev.by > 0) lift++;
      const p0 = w.heroPlayer(0);
      if (wasUp && p0.hp <= 0) down++;
      wasUp = p0.hp > 0;
      if (w.encounterDef.id !== boss && w.phase === 'fight' && p0.hp > 0) {
        rooms.add(w.encounter);
        for (let k = 1; k < n; k++) {
          const q = w.heroPlayer(k);
          if (q.hp <= 0) continue;
          const d = Math.hypot(q.x - p0.x, q.y - p0.y);
          ticks++;
          if (d > FAR) far++;
          mx = Math.max(mx, d);
        }
      }
    }
    const win = w.summary().victory;
    if (win) wins++;
    downs.push(down); lifts.push(lift); roomsN.push(rooms.size); farShare.push(ticks ? far / ticks : 0); maxFar.push(mx); times.push(w.time);
    if (process.env.VERBOSE) console.log(`  ${cls} seed ${seed}: ${win ? 'WIN ' : 'LOSS'} at=${w.encounterDef.id} t=${w.time.toFixed(0)} rooms=${rooms.size} downs=${down} lifts=${lift} bots far ${pct(ticks ? far / ticks : 0)} max ${Math.round(mx)}`);
  }
  const liftRuns = lifts.filter((x) => x > 0).length;
  console.log(`| ${dungeon} t${tier} | ${cls} (${player}${process.env.LEASH === '0' ? ', no leash' : ''}) | wins ${wins}/${seeds.length} | run ${Math.round(median(times))} s | rooms ${mean(roomsN).toFixed(1)} | downs ${mean(downs).toFixed(1)} | lifts ${mean(lifts).toFixed(1)} (runs with one ${liftRuns}/${seeds.length}, max ${Math.max(...lifts)}) | bots over ${FAR} away in rooms ${pct(mean(farShare))} | furthest median ${Math.round(median(maxFar))} |`);
}
