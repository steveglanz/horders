// Batch 16 step 5b (19 Dec 2026): in a bot-filled run, do the bots get hurt and does the healer have work?
// One hand-played hero (reactBot at average skill, PLAYER=avg|casual|still as tools/dmgtaken.ts) plus Fill bots
// (botInput, stand-in gear, fillBots set), as the client fills.
//
//   DUNGEON=ashvents TIER=9 CLS=lumen HERO=tools/heroes/matrix SEEDS=1,...,16 npx tsx tools/fillhurt.ts
//   PLAYER=bot plays the player's hero with botInput too.
//   HERO = a directory with <cls>/<HERO_FILE> (default hero-t10.json) for the player; bots get standInGear of it.
//
// Per run: each bot's lowest health share in every trash room (an encounter that is not the boss), the share of rooms
// where a bot fell under LOW (default 0.7), its lowest in the boss fight, and the healing the Lumen in the party gave to
// others (healAllies) as a share of the whole party's max health. Prints a summary row per class.
import { existsSync, readFileSync } from 'fs';
import { World, FILL_BOT_AIM } from '../sim/world';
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
const LOW = Number(process.env.LOW ?? 0.7);
const player = process.env.PLAYER ?? 'avg';
const dir = process.env.HERO ?? 'tools/heroes/matrix';
const file = process.env.HERO_FILE ?? 'hero-t10.json';

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
  return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
}

// Healing given to others, per acting hero.
let healBy: number[] = [];
const proto = World.prototype as unknown as { healAllies: (...a: unknown[]) => number };
const orig = proto.healAllies;
proto.healAllies = function (this: World, ...a: unknown[]) {
  const t = orig.apply(this, a);
  healBy[(this as unknown as { acting: number }).acting] = (healBy[(this as unknown as { acting: number }).acting] ?? 0) + t;
  return t;
};

// Try other FILL_BOT_AIM numbers: FBA_EVERY (0 = off), FBA_HIT, FBA_FORGET, FBA_DOOR=0. FBA_RHP; FBA_EVERY=0 FBA_HIT=1 FBA_FORGET=0 FBA_DOOR=0 FBA_RHP=1 is main before step 5b.
if (process.env.FBA_EVERY) FILL_BOT_AIM.every = Number(process.env.FBA_EVERY);
if (process.env.FBA_HIT) FILL_BOT_AIM.hit = Number(process.env.FBA_HIT);
if (process.env.FBA_FORGET) FILL_BOT_AIM.forget = Number(process.env.FBA_FORGET);
if (process.env.FBA_DOOR === '0') FILL_BOT_AIM.doorHeal = false;
if (process.env.FBA_RHP) FILL_BOT_AIM.roomHp = Number(process.env.FBA_RHP);

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

for (const cls of classes) {
  const f = `${dir}/${cls}/${file}`;
  const hp: HeroProfile | null = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  const bots = fillClasses([{ cls }]) as ClassId[];
  let wins = 0;
  const roomShares: number[] = []; // per bot per run: share of trash rooms under LOW
  const botsHalf: number[] = []; // per run: bots with >= half the rooms under LOW
  const heals: number[] = [];
  const bossLows: number[] = [];
  const roomLowAll: number[] = [];
  const playerLows: number[] = [];
  for (const seed of seeds) {
    healBy = [];
    const w = new World({
      seed, dungeon: dungeon as 'ashvents', tier, omens: toolOmens(tier, seed), cls,
      ...(hp ? { gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, nextItemId: hp.nextItemId } : {}),
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hp ? { gear: standInGear(equippedItems(hp), BOT_FILL.gearScale), passives: hp.passives } : {}) })),
      fillBots: bots.length,
    } as never);
    const drive = driver(seed);
    const boss = w.dungeonDef.boss;
    const n = w.heroes.length;
    const rooms: number[][] = []; // rooms[r][k] lowest share
    let cur = -1;
    const bossLow = new Array(n).fill(1);
    let pLow = 1;
    let atDoor = '';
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
      const inBoss = w.encounterDef.id === boss;
      if (inBoss && w.bossUp && !atDoor) atDoor = `door t=${w.time.toFixed(0)} ` + w.heroes.map((_, k) => { const q = w.heroPlayer(k) as unknown as { hp: number; maxHp: number; level?: number }; return `${Math.round((100 * Math.max(0, q.hp)) / q.maxHp)}%/L${q.level ?? '?'}`; }).join(' ');
      if (!inBoss && w.phase === 'fight') {
        if (cur !== w.encounter) { cur = w.encounter; rooms.push(new Array(n).fill(1)); }
        const r = rooms[rooms.length - 1];
        for (let k = 0; k < n; k++) { const p = w.heroPlayer(k); r[k] = Math.min(r[k], Math.max(0, p.hp) / p.maxHp); }
      }
      if (inBoss) for (let k = 0; k < n; k++) { const p = w.heroPlayer(k); bossLow[k] = Math.min(bossLow[k], Math.max(0, p.hp) / p.maxHp); }
      const p0 = w.heroPlayer(0);
      pLow = Math.min(pLow, Math.max(0, p0.hp) / p0.maxHp);
    }
    const win = w.summary().victory;
    if (win) wins++;
    let half = 0;
    const per: string[] = [];
    for (let k = 1; k < n; k++) {
      const under = rooms.filter((r) => r[k] < LOW).length / Math.max(1, rooms.length);
      roomShares.push(under);
      if (under >= 0.5) half++;
      for (const r of rooms) roomLowAll.push(r[k]);
      bossLows.push(bossLow[k]);
      per.push(`${w.heroes[k].cls ?? bots[k - 1]} ${pct(under)} (boss low ${pct(bossLow[k])})`);
    }
    botsHalf.push(half);
    const healer = w.heroes.findIndex((h, i) => (i === 0 ? cls : bots[i - 1]) === 'lumen');
    const partyHp = w.heroes.reduce((s, _, k) => s + w.heroPlayer(k).maxHp, 0);
    const heal = healer >= 0 ? (healBy[healer] ?? 0) / partyHp : 0;
    heals.push(heal);
    playerLows.push(pLow);
    if (process.env.VERBOSE) console.log(`  ${cls} seed ${seed}: ${win ? "WIN " : "LOSS"} at=${w.encounterDef.id} t=${w.time.toFixed(0)} rooms=${rooms.length} heal=${pct(heal)} playerLow=${pct(pLow)} ${atDoor} | ${per.join(', ')}`);
  }
  console.log(`| ${dungeon} t${tier} | ${cls} (${player}) | wins ${wins}/${seeds.length} | bot rooms under ${pct(LOW)} ${pct(mean(roomShares))} | bots with half the rooms ${pct(mean(botsHalf) / Math.max(1, bots.length))} | bot room low mean ${pct(mean(roomLowAll))} | bot boss low mean ${pct(mean(bossLows))} | Lumen heals ${pct(mean(heals))} of party hp | player low ${pct(mean(playerLows))} |`);
}
