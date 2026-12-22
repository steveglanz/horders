// Batch 16 step 5zzc (21 Dec 2026): in a bot-filled run, does the player's healer fall first, and do any heals reach her?
// The 5zza co-op duo's Lumen (Flue t12 Fill) sank to 53/565 in fight 1 and went 206 -> 0 in 2 s in fight 2, then the
// party wiped. One hand-played hero plus Fill bots, set up as tools/fillparty.ts (the client's fill).
//
//   DUNGEON=flue TIER=12 CLS=lumen HERO_FILE=hero-t13.json PLAYER=casual SEEDS=1,...,8 npx tsx tools/healerfirst.ts
//   PLAYER=avg|casual|driver|still|bot (driver = casual acting DRV_ON s then idle DRV_OFF s, like the panel's driver).
//
// Per run it books: which hero went down first in each fight (player or which bot), the share of fight time the player
// was the lowest-health living hero (by % of max), heals the player got from other heroes vs from herself, and wins.
import { existsSync, readFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const cls = (process.env.CLS ?? 'lumen') as ClassId;
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const dungeon = process.env.DUNGEON ?? 'flue';
const tier = Number(process.env.TIER ?? 12);
const player = process.env.PLAYER ?? 'casual';
const dir = process.env.HERO ?? 'tools/heroes/matrix';
const file = process.env.HERO_FILE ?? 'hero-t13.json';
const ON = Number(process.env.DRV_ON ?? 1);
const OFF = Number(process.env.DRV_OFF ?? 1.5);

function driver(seed: number): (w: World) => Input {
  const casual = reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'casual') return casual;
  if (player === 'avg') return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
  if (player === 'still') return () => ({ x: 0, y: 0 });
  return (w) => (w.time % (ON + OFF) < ON ? casual(w) : { x: 0, y: 0 });
}

// Heals that land on hero 0 from another hero (healAllies by acting k > 0).
let fromOthers = 0;
const W = World.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
const healAllies = W.healAllies;
W.healAllies = function (this: World, ...a: unknown[]) {
  const me = (this as unknown as { acting: number }).acting;
  const before = this.heroPlayer(0).hp;
  const r = healAllies.apply(this, a);
  if (me !== 0) fromOthers += Math.max(0, this.heroPlayer(0).hp - before);
  return r;
};

// Damage on hero 0 in the current fight by blow name (VERBOSE).
let blows: Record<string, number> = {};
const noteHurt = W.noteHurt;
W.noteHurt = function (this: World, q: unknown, amount: number, cause: string, blow: string) {
  if (q === this.heroPlayer(0) && amount > 0) { const k = blow || '(unnamed)'; blows[k] = (blows[k] ?? 0) + amount; }
  return noteHurt.call(this, q, amount, cause, blow);
};

// Which telegraphs landed on hero 0 (VERBOSE): kind, owner, radius, whom it was aimed at.
let tells: Record<string, number> = {};
const upt = W.updatePartyTelegraphs;
W.updatePartyTelegraphs = function (this: World, dt: number) {
  const w = this as unknown as { telegraphs: { alive: boolean; t: number; dur: number; kind: string; owner: number; r: number; dmg: number; cause?: string; target?: number }[]; enemies: { def: { name: string } }[] };
  const due = w.telegraphs.filter((t) => t.alive && t.t + dt >= t.dur && t.kind !== 'soak').map((t) => `${t.kind}:${t.owner >= 0 ? w.enemies[t.owner]?.def.name : t.owner}:r${Math.round(t.r)}:d${t.dmg}`);
  const before = this.heroPlayer(0).hp;
  const r = upt.call(this, dt);
  const lost = before - this.heroPlayer(0).hp;
  if (lost > 0) { const k = due.join('+'); tells[k] = (tells[k] ?? 0) + lost; }
  return r;
};

const f = `${dir}/${cls}/${file}`;
const hp: HeroProfile | null = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
const bots = fillClasses([{ cls }]) as ClassId[];
const firstBy = new Map<string, number>();
let wins = 0, fights = 0, lowT = 0, fightT = 0, healOthers = 0, healSelf = 0;
for (const seed of seeds) {
  const w = new World({
    seed, dungeon: dungeon as 'flue', tier, omens: toolOmens(tier, seed), cls,
    ...(hp ? { gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, nextItemId: hp.nextItemId } : {}),
    party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hp ? { gear: standInGear(equippedItems(hp), BOT_FILL.gearScale), passives: hp.passives } : {}) })),
    fillBots: bots.length,
  } as never);
  const drive = driver(seed);
  const n = w.heroes.length;
  const names = ['player', ...bots];
  fromOthers = 0;
  let enc = -1, firstDone = true, runFirst: string[] = [], lowRun = 0, tRun = 0;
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
    const hp0 = w.heroPlayer(0).hp, oth0 = fromOthers;
    const up = w.heroes.map((_, i) => w.heroPlayer(i).hp > 0);
    w.step(inputs);
    const p0 = w.heroPlayer(0);
    // Self heals = rise in hp not from others (only while up; revives excluded).
    if (hp0 > 0 && p0.hp > hp0) healSelf += Math.max(0, p0.hp - hp0 - (fromOthers - oth0));
    if (w.phase === 'fight') {
      if (w.encounter !== enc) { enc = w.encounter; blows = {}; tells = {}; firstDone = false; fights++; }
      if (!firstDone) {
        for (let i = 0; i < n; i++) if (up[i] && w.heroPlayer(i).hp <= 0) {
          firstDone = true; const nm = i === 0 ? 'player' : names[i];
          firstBy.set(nm, (firstBy.get(nm) ?? 0) + 1); runFirst.push(nm);
          if (i === 0 && process.env.VERBOSE) {
            const by = Object.entries(p0.hurtBy ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ');
            console.log(`    player down t=${w.time.toFixed(0)} in ${w.encounterDef.id} boss on ${w.bossTarget >= 0 ? names[w.bossTarget] : '-'} by "${p0.lastBlow}" hurt: ${by} | tells ${Object.entries(tells).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')} | ${Object.entries(blows).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}`);
          }
          break;
        }
      }
      const live = w.heroes.map((_, i) => w.heroPlayer(i)).filter((q) => q.hp > 0);
      if (p0.hp > 0 && live.length > 1) {
        tRun++;
        const share = p0.hp / p0.maxHp;
        if (live.every((q) => q === p0 || q.hp / q.maxHp >= share)) lowRun++;
      }
    }
  }
  const win = w.summary().victory;
  if (win) wins++;
  lowT += lowRun; fightT += tRun; healOthers += fromOthers;
  if (process.env.VERBOSE) console.log(`  seed ${seed}: ${win ? 'WIN ' : 'LOSS'} at=${w.encounterDef.id} t=${w.time.toFixed(0)} first down per fight [${runFirst.join(', ')}] lowest ${Math.round(100 * lowRun / Math.max(1, tRun))}% heals from others ${Math.round(fromOthers)}`);
}
const fd = [...firstBy.entries()].map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
const downs = [...firstBy.values()].reduce((s, x) => s + x, 0);
console.log(`| ${dungeon} t${tier} | ${cls} (${player}) | wins ${wins}/${seeds.length} | fights ${fights}, with a down ${downs} | first down: ${fd} | player lowest ${Math.round(100 * lowT / Math.max(1, fightT))}% of fight time (1 in ${bots.length + 1} = ${Math.round(100 / (bots.length + 1))}% even) | heals on player: others ${Math.round(healOthers)}, self ${Math.round(healSelf)} |`);
