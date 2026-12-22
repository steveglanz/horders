// Batch 16 step 5zy (21 Dec 2026): in a bot-filled run, how much of the party's damage and healing is the player's?
// The 5zv panel's party testers said "the bots killed things whether I played or not" and "aimed heals read +1 / +2".
// One hand-played hero plus Fill bots, set up as tools/fillparty.ts (the client's fill).
//
//   DUNGEON=ashvents TIER=9 CLS=bulwark HERO=<save.json> PLAYER=casual SEEDS=1,...,8 npx tsx tools/partyshare.ts
//   PLAYER=avg|casual|still|bot (still = no input at all; the auto attack still fires).
//   AIM=1 (Lumen only): the player keeps an aim on the most hurt friend whenever it has none (the co-op duo's play).
//
// Per class it prints the player's share of the party's damage (whole run, rooms, boss), the share of healing given to
// others, the wins, and for a Lumen the aimed heal's size against her other single heals (Sunmote ticks and the rest).
import { readFileSync } from 'fs';
import { World, HEAL_AIM } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens } from './omenopt';

const cls = (process.env.CLS ?? 'bulwark') as ClassId;
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8').split(',').map(Number);
const dungeon = process.env.DUNGEON ?? 'ashvents';
const tier = Number(process.env.TIER ?? 9);
const player = process.env.PLAYER ?? 'casual';
const heroFile = process.env.HERO;
const AIM = process.env.AIM === '1';

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'bot') return (w) => botInput(w, 1);
  if (player === 'still') return () => ({ x: 0, y: 0 });
  return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
}

// Healing given to others, per acting hero; and each single heal's size with its target's max health.
type One = { amt: number; maxHp: number; aimed: boolean };
let healGiven: number[] = [];
let ones: One[] = [];
let inAim = false;
const W = World.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
const origHealAllies = W.healAllies;
W.healAllies = function (this: World, ...a: unknown[]) {
  const w = this as unknown as { acting: number; heroes: { player: { hp: number; maxHp: number } }[] };
  const before = w.heroes.map((h) => h.player.hp);
  const got = origHealAllies.apply(this, a) as number;
  healGiven[w.acting] = (healGiven[w.acting] ?? 0) + got;
  if (w.acting === 0) w.heroes.forEach((h, k) => {
    const d = h.player.hp - before[k];
    if (k !== 0 && d > 0) ones.push({ amt: d, maxHp: h.player.maxHp, aimed: inAim });
  });
  return got;
};
const origAimed = W.aimedHeal;
W.aimedHeal = function (this: World, ...a: unknown[]) {
  inAim = true;
  try { return origAimed.apply(this, a); } finally { inAim = false; }
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

const hp: HeroProfile | null = heroFile ? JSON.parse(readFileSync(heroFile, 'utf8')) : null;
const bots = fillClasses([{ cls }]) as ClassId[];
let wins = 0;
const shAll: number[] = [], shRoom: number[] = [], shBoss: number[] = [], shHeal: number[] = [], times: number[] = [];
const aimsSet: number[] = [], aimMissing: number[] = [];
const allOnes: One[] = [];
for (const seed of seeds) {
  healGiven = [];
  ones = [];
  const w = new World({
    seed, dungeon: dungeon as 'ashvents', tier, omens: toolOmens(tier, seed), cls,
    ...(hp ? { gear: equippedItems(hp), passives: hp.passives, heroLevel: hp.level, nextItemId: hp.nextItemId } : {}),
    party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, ...(hp ? { gear: standInGear(equippedItems(hp), BOT_FILL.gearScale), passives: hp.passives } : {}) })),
    fillBots: bots.length,
  } as never);
  const drive = driver(seed);
  const boss = w.dungeonDef.boss;
  const n = w.heroes.length;
  const dmg = { all: new Array(n).fill(0), room: new Array(n).fill(0), boss: new Array(n).fill(0) };
  let aims = 0;
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h);
      const pick = botChoose(w);
      w.use(0);
      w.choose(pick, h);
      continue;
    }
    if (AIM && w.heroPlayer(0).healAim === undefined && w.phase === 'fight') {
      // The most hurt living friend by share of health.
      let k = -1, lo = 1;
      for (let j = 1; j < n; j++) { const q = w.heroPlayer(j); if (q.hp > 0 && q.hp / q.maxHp < lo) { lo = q.hp / q.maxHp; k = j; } }
      if (k > 0 && lo < 1) { w.use(0); w.setHealAim(k); aims++; }
    }
    const inputs = w.heroes.map((_, i) => {
      w.use(i);
      const inp = i === 0 ? drive(w) : botInput(w, 1);
      w.use(0);
      return inp;
    });
    w.step(inputs);
    const bossFight = w.encounterDef.id === boss;
    for (const ev of w.events) {
      if (ev.type === 'hit' && ev.hero !== undefined) {
        dmg.all[ev.hero] += ev.amount;
        (bossFight ? dmg.boss : dmg.room)[ev.hero] += ev.amount;
      }
      if (ev.type === 'aimHeal') aimMissing.push(ev.amount / (w.heroPlayer(ev.hero).maxHp * HEAL_AIM.share));
    }
  }
  const win = w.summary().victory;
  if (win) wins++;
  const share = (a: number[]) => { const t = a.reduce((s, x) => s + x, 0); return t > 0 ? a[0] / t : 0; };
  const ht = healGiven.reduce((s, x) => s + (x ?? 0), 0);
  shAll.push(share(dmg.all)); shRoom.push(share(dmg.room)); shBoss.push(share(dmg.boss));
  shHeal.push(ht > 0 ? (healGiven[0] ?? 0) / ht : 0);
  times.push(w.time); aimsSet.push(aims);
  allOnes.push(...ones);
  if (process.env.VERBOSE) console.log(`  seed ${seed}: ${win ? 'WIN ' : 'LOSS'} t=${w.time.toFixed(0)} dmg ${dmg.all.map((x) => Math.round(x)).join('/')} boss ${dmg.boss.map((x) => Math.round(x)).join('/')} heal ${healGiven.map((x) => Math.round(x ?? 0)).join('/')}`);
}
console.log(`| ${dungeon} t${tier} | ${cls} ${player}${AIM ? ' +aim' : ''} | wins ${wins}/${seeds.length} | run ${Math.round(median(times))} s | your damage ${pct(mean(shAll))} (rooms ${pct(mean(shRoom))}, boss ${pct(mean(shBoss))}) | your heals to others ${pct(mean(shHeal))} | party ${bots.length + 1}: you + ${bots.join(', ')} |`);
if (allOnes.length) {
  const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
  const aimed = allOnes.filter((o) => o.aimed), other = allOnes.filter((o) => !o.aimed);
  const row = (name: string, a: One[]) => a.length && console.log(`|   ${name} | n ${a.length} | median ${Math.round(median(a.map((o) => o.amt)))} (p10 ${Math.round(q(a.map((o) => o.amt), 0.1))}, p90 ${Math.round(q(a.map((o) => o.amt), 0.9))}) | median share of friend's max ${pct(median(a.map((o) => o.amt / o.maxHp)))} | under 1% of max ${pct(a.filter((o) => o.amt / o.maxHp < 0.01).length / a.length)} |`);
  row('aimed heal', aimed);
  row('other heals to friends', other);
  if (aimMissing.length) console.log(`|   aimed heals that landed under half their 15% (friend nearly full) ${pct(aimMissing.filter((x) => x < 0.5).length / aimMissing.length)} | aims set per run ${mean(aimsSet).toFixed(1)} |`);
}
