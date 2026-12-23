// Batch 16 step 5zzzzq (23 Dec 2026): how much does it matter to a Fill party whether you play?
// The same runs, with only your hero's hand changed. The bots are the client's (botInput, GameScene.botAllies).
//
//   PLACE=ashvents TIER=9 HERO=hero-t10 CLASSES=bulwark,lumen SEEDS=1-16 PLAYERS=avg,casual,stillboss,still npx tsx tools/partyplay.ts
//
//   avg       average skill (tools/matrix.ts); casual: tools/bossfeel.ts's casual
//   stillboss plays the rooms as avg, then stands at the boss and presses nothing (your auto attack still fires)
//   still     does that in every fight, and only walks between them
// HERO is a file of tools/heroes/matrix/<class>/, or SAVE=<path> one save for the run. OFF=1 turns FILL_LEAD off (main
// before this step). OUT=<file> adds each run as a JSON line. VERBOSE=1 prints each run.
// Prints a row per class and hand: wins, runs that met the boss, wins of those, her fight's length on wins, how much of
// her health the party took a minute (wins and losses), your share of that damage, your health lost, your downs.
import { appendFileSync, readFileSync } from 'fs';
import * as WORLD from '../sim/world';
import type { Input } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { botTree } from '../sim/content/trees';
import type { ClassId } from '../sim/content/emberwright';
import type { DungeonId } from '../sim/content/dungeon';
import { toolOmens, toolRules } from './omenopt';

const { World, TICK } = WORLD;
type W = WORLD.World;
const env = process.env;
const place = (env.PLACE ?? 'ashvents') as DungeonId, tier = Number(env.TIER ?? 9), file = env.HERO ?? 'hero-t10';
const classes = (env.CLASSES ?? 'emberwright,duskblade,bulwark,lumen,slagbinder').split(',') as ClassId[];
const [s0, s1] = (env.SEEDS ?? '1-8').split('-').map(Number);
const players = (env.PLAYERS ?? 'avg,casual,stillboss,still').split(',');

const atBoss = (w: W): boolean => w.encounterDef.id === w.dungeonDef.boss;
const inFight = (w: W): boolean => {
  const p = w.player;
  return atBoss(w) || w.enemies.some((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 260 ** 2);
};
function hand(kind: string, seed: number): (w: W) => Input {
  const avg = reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  if (kind === 'bot') return (w) => botInput(w, 1);
  if (kind === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (kind === 'stillboss') return (w) => (atBoss(w) ? { x: 0, y: 0 } : avg(w));
  if (kind === 'still') return (w) => (inFight(w) ? { x: 0, y: 0 } : avg(w));
  return avg;
}
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN);
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const pct = (x: number) => `${Math.round(100 * x)}%`;

if (env.OFF === '1') { const L = (WORLD as unknown as { FILL_LEAD?: { on: boolean } }).FILL_LEAD; if (L) L.on = false; }
if (env.TUNE) for (const kv of env.TUNE.split(',')) {
  const [path, v] = kv.split('='), keys = path.split('.');
  let o = WORLD as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
  o[keys[keys.length - 1]] = Number(v);
}

console.log(`${place} t${tier}, seeds ${s0}-${s1 ?? s0}\n| You | Hand | Wins | Met the boss | Her fight, wins | Her health a minute | Your damage to her | Your health lost to her | Your downs | Bots rallied / holding back |\n|---|---|---|---|---|---|---|---|---|---|`);
for (const cls of classes) for (const kind of players) {
  let wins = 0, met = 0;
  const lens: number[] = [], rate: number[] = [], mine: number[] = [], lost: number[] = [], downs: number[] = [], rallied: number[] = [], waited: number[] = [];
  for (let seed = s0; seed <= (s1 ?? s0); seed++) {
    const h = toTreasures(JSON.parse(readFileSync(env.SAVE ?? new URL(`./heroes/matrix/${cls}/${file}.json`, import.meta.url), 'utf8')) as HeroProfile);
    const bots = fillClasses([{ cls }]);
    const w = new World({
      seed, dungeon: place, tier, cls, halls: true, omens: toolOmens(tier, seed, { OMENS: 'rotate' }), rules: toolRules(tier),
      gear: equippedItems(h), passives: h.passives, heroLevel: h.level, nextItemId: h.nextItemId, unlockLevel: h.level,
      party: bots.map((c) => ({ cls: c, name: `${c} (bot)`, gear: standInGear(equippedItems(h), BOT_FILL.gearScale), passives: botTree(c, h.level - 1), unlockLevel: h.level })),
      partySize: 1 + bots.length, fillBots: bots.length,
    });
    const drive = hand(kind, seed);
    let ral = 0, wt = 0, al = 0, t0 = -1, low = 1, hurt = 0, down = 0, up = true;
    const dmg = w.heroes.map(() => 0);
    while (w.state !== 'ended' && w.time < 900) {
      if (w.state === 'draft') { const k = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(k); const pick = botChoose(w); w.use(0); w.choose(pick, k); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = i === 0 ? drive(w) : botInput(w, 1); w.use(0); return inp; }));
      if (!atBoss(w)) continue;
      if (t0 < 0 && w.bossUp) t0 = w.time;
      if (t0 < 0) continue;
      const b = w.enemies.filter((e) => e.alive && e.def.rank === 'boss');
      if (b.length) low = Math.min(low, Math.max(...b.map((e) => e.hp / e.maxHp)));
      for (const ev of w.events) {
        if (ev.type === 'hit' && ev.hero !== undefined) dmg[ev.hero] += ev.amount;
        if (ev.type === 'playerHurt' && (ev.hero ?? 0) === 0 && ev.amount > 0) hurt += ev.amount / w.heroPlayer(0).maxHp;
      }
      al += TICK; if (w.rallied) ral += TICK; else if (w.botsWait) wt += TICK;
      const alive = w.heroPlayer(0).hp > 0;
      if (up && !alive) down++;
      up = alive;
    }
    const win = w.summary().victory, len = t0 < 0 ? 0 : w.time - t0;
    if (win) { wins++; lens.push(len); low = 0; }
    if (t0 >= 0) { met++; rate.push(((1 - low) / Math.max(len, TICK)) * 60); mine.push(dmg[0] / Math.max(1, dmg.reduce((a, x) => a + x, 0))); lost.push(hurt); downs.push(down); rallied.push(ral / al); waited.push(wt / al); }
    if (env.VERBOSE) console.log(`  ${cls} ${kind} seed ${seed}: ${win ? 'WIN' : `LOSS at ${w.encounterDef.id}`} boss ${len.toFixed(0)} s, to ${pct(low)}`);
    if (env.OUT) appendFileSync(env.OUT, `${JSON.stringify({ place, tier, cls, kind, seed, win, met: t0 >= 0, len: Math.round(len), low, mine: mine.at(-1), downs: down, ral: rallied.at(-1), wt: waited.at(-1) })}\n`);
  }
  console.log(`| ${cls} | ${kind} | ${wins}/${(s1 ?? s0) - s0 + 1} | ${met} | ${lens.length ? `${med(lens).toFixed(0)} s` : '-'} | ${pct(mean(rate))} | ${pct(mean(mine))} | ${pct(mean(lost))} | ${mean(downs).toFixed(1)} | ${pct(mean(rallied))} / ${pct(mean(waited))} |`);
}
