// Damage taken by a hand-played hero (batch 15 step 13a, 19 Dec 2026): how often foes hit the player's own hero, how much,
// and how low it gets, in the ease-in delves (a save's 2nd and 3rd), a later solo delve, and a bot-filled group run.
// The "hand-played" hero is reactBot (sim/bot.ts) at a skill level; the bots in a group run are botInput, as the client fills.
//
//   npx tsx tools/dmgtaken.ts                         every mode, 5 classes, seeds 1-5, average skill
//   MODE=delve1|delve2|delve3|delve5|group (delve1 = the opening)  CLS=emberwright,bulwark  SEEDS=1,2,3  PLAYER=avg|casual|still
//   group: DUNGEON=ashvents TIER=9 HERO=<hero.json> (the player's save; bots get stand-in gear, as the client)
//
// PLAYER: avg = REACT 0.3 forget 0.2 stepErr 0.5 (balance.md's average); casual = REACT 0.5 forget 0.9 stepErr 0.5 skill 0.5
// (rolls almost never); still = walks the halls but stands still while a foe is awake within STILL_R px (autos and the
// bot's ability presses only), the "stand still and spam" tester.
// Prints one row per run and a median row per class: hits on the hero, damage taken as a share of max health (trash rooms
// and boss fight apart), lowest health, the win; in a group run also the hero's share of all the party's damage taken.
import { readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { hallsTick } from './hallsmeasure';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const ALL: ClassId[] = ['emberwright', 'bulwark', 'duskblade', 'lumen', 'slagbinder'];
const classes = (process.env.CLS ? process.env.CLS.split(',') : ALL) as ClassId[];
const seeds = (process.env.SEEDS ?? '1,2,3,4,5').split(',').map(Number);
const modes = (process.env.MODE ?? 'delve1,delve2,delve3,delve5,group').split(',');
const player = process.env.PLAYER ?? 'avg';
const STILL_R = Number(process.env.STILL_R ?? 260);

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'still') {
    // Walks the halls like the bot, but stands still while any foe is awake within STILL_R px (a fight).
    return (w) => {
      const inp = botInput(w, 1);
      const p = w.player;
      const near = w.enemies.some((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < STILL_R ** 2);
      return near ? { ...inp, x: 0, y: 0 } : inp;
    };
  }
  return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
}

interface Row { dealt: number; hits: number; trash: number; boss: number; low: number; roomLow: number; floor: number; win: boolean; share: number; t: number; allyMed: number; by: Record<string, number> }

function play(w: World, drive: (w: World) => Input): Row {
  const boss = w.dungeonDef.boss;
  let hits = 0, trash = 0, bossDmg = 0, low = 1, roomLow = 1, party = 0, dealt = 0, dealtAll = 0;
  const by: Record<string, number> = {};
  const allies = new Array(w.heroes.length).fill(0);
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
    w.step(w.heroes.length > 1 ? inputs : inputs[0]);
    if (w.dungeonDef.style !== 'group' && !w.dungeonDef.raid) hallsTick(w);
    const inBoss = w.encounterDef.id === boss;
    for (const ev of w.events) {
      if (ev.type === 'hit' && !inBoss) { dealtAll += ev.amount; if ((ev.hero ?? 0) === 0) dealt += ev.amount; }
      if (ev.type !== 'playerHurt' || ev.amount <= 0) continue;
      const k = ev.hero ?? 0;
      if (!inBoss) { allies[k] += ev.amount / w.heroPlayer(k).maxHp; party += ev.amount; }
      if (k !== 0) continue;
      const share = ev.amount / w.heroPlayer(0).maxHp;
      hits++;
      // Batch 15 step 13a1: whose hits, by room (VERBOSE prints it).
      const who = `${w.encounterDef.id}:${w.heroPlayer(0).lastHurtBy ?? '?'}`;
      by[who] = (by[who] ?? 0) + share;
      if (inBoss) bossDmg += share; else trash += share;
    }
    const p = w.heroPlayer(0);
    if (p.hp > 0) low = Math.min(low, p.hp / p.maxHp);
    else low = 0;
    if (!inBoss) roomLow = Math.min(roomLow, Math.max(0, p.hp) / p.maxHp);
  }
  const mine = allies[0];
  const others = allies.slice(1).sort((a, b) => a - b);
  return {
    dealt: dealtAll > 0 ? dealt / dealtAll : 1, hits, trash, boss: bossDmg, low, roomLow, floor: w.floorSaves, by, win: w.summary().victory, t: w.time,
    share: party > 0 ? (mine * w.heroPlayer(0).maxHp) / party : 0,
    allyMed: others.length ? others[Math.floor(others.length / 2)] : 0,
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

function heroFile(cls: ClassId): HeroProfile | null {
  const f = process.env.HERO;
  if (!f) return null;
  const h = JSON.parse(readFileSync(f, 'utf8')) as HeroProfile & { cls?: ClassId };
  return h.cls && h.cls !== cls ? null : h;
}

for (const mode of modes) {
  console.log(`\n## ${mode} (player ${player})`);
  console.log('| class | runs | wins | hits on hero | trash dmg (x max hp) | boss dmg | lowest hp (median) | lowest of all |' + (mode === 'group' ? ' hero share of party trash dmg | median bot trash dmg | hero share of trash dmg dealt |' : ' lowest in rooms (median) | blows held at 1 health (median) |'));
  console.log('|---|---|---|---|---|---|---|---|' + (mode === 'group' ? '---|---|---|' : '---|---|'));
  for (const cls of classes) {
    const rows: Row[] = [];
    for (const seed of seeds) {
      let w: World;
      if (mode === 'group') {
        const tier = Number(process.env.TIER ?? 9);
        const hp = heroFile(cls);
        const bots = fillClasses([{ cls }]) as ClassId[];
        w = new World({
          seed, dungeon: (process.env.DUNGEON ?? 'ashvents') as 'ashvents', tier, omens: toolOmens(tier, seed), cls,
          ...(hp ? { gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, nextItemId: hp.nextItemId } : { heroLevel: Number(process.env.LVL ?? 9) }),
          party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hp ? { gear: standInGear(equippedItems(hp), BOT_FILL.gearScale), passives: hp.passives } : {}) })),
          fillBots: bots.length,
        } as never);
      } else {
        // delve1 = the opening (firstDelve: its rooms hold the hero at 1 health; the Kiln Mother fight can be lost).
        const runsDone = mode === 'delve1' ? 0 : mode === 'delve2' ? 1 : mode === 'delve3' ? 2 : 4;
        const lvl = mode === 'delve1' ? 1 : mode === 'delve2' ? 2 : mode === 'delve3' ? 3 : 4;
        w = new World({ seed, dungeon: 'kiln', tier: 1, cls, heroLevel: lvl, unlockLevel: lvl, halls: true, runsDone, firstDelve: mode === 'delve1' });
      }
      const r = play(w, driver(seed));
      rows.push(r);
      if (process.env.VERBOSE) console.log(`  ${cls} seed ${seed}: ${r.win ? 'WIN' : 'LOSS'} t=${r.t.toFixed(0)} hits=${r.hits} trash=${pct(r.trash)} boss=${pct(r.boss)} low=${pct(r.low)} share=${pct(r.share)} easeIn=${w.easeIn} roomLow=${pct(r.roomLow)} floor=${r.floor}`);
      if (process.env.VERBOSE) console.log(`    ${Object.entries(r.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}`);
    }
    const lows = rows.map((r) => r.low);
    console.log(`| ${cls} | ${rows.length} | ${rows.filter((r) => r.win).length} | ${med(rows.map((r) => r.hits))} | ${pct(med(rows.map((r) => r.trash)))} | ${pct(med(rows.map((r) => r.boss)))} | ${pct(med(lows))} | ${pct(Math.min(...lows))} |`
      + (mode === 'group' ? ` ${pct(med(rows.map((r) => r.share)))} | ${pct(med(rows.map((r) => r.allyMed)))} | ${pct(med(rows.map((r) => r.dealt)))} |`
        : ` ${pct(med(rows.map((r) => r.roomLow)))} | ${med(rows.map((r) => r.floor))} |`));
  }
}
