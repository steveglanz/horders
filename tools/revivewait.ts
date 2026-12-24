// Batch 16 step 5zzzx (23 Dec 2026): how long does a downed hero wait for a pick-up in a boss fight with Fill bots?
// The 5zzzt casual lay down 12 s at Cousin Fork with revives left while the bar said "Cutwick in 5 s".
//
//   DUNGEON=ashvents TIER=9 HERO=<save.json> SEEDS=1,...,40 PLAYER=casual npx tsx tools/revivewait.ts
//   PLAYER=avg|casual|bot (as tools/bossfeel.ts), CLS= another class for the save. VERBOSE=1 prints each down of SLOW
//   (default 8) s or more; TRACE=<seed> prints that run's downs four times a second.
//
// One row per down in a boss fight, from the fall to the pick-up, the end of the fight, or the last pick-up being used.
// "Free" seconds are those with a living bot the boss is not on. The rest say who was named (rescuerOf) and what they did:
// swaps = the named rescuer changed; lost = a pick-up already started went back to nothing.
import { readFileSync } from 'fs';
import { World, TICK } from '../sim/world';
import { botChoose, botInput, reactBot, rescuerOf } from '../sim/bot';
import { equippedItems, type HeroProfile } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens, toolRules } from './omenopt';
import { botTree } from '../sim/content/trees';

const hero: HeroProfile & { cls?: ClassId } = JSON.parse(readFileSync(process.env.HERO!, 'utf8'));
const cls = (process.env.CLS ?? hero.cls ?? 'bulwark') as ClassId;
const dungeon = process.env.DUNGEON ?? 'ashvents';
const tier = Number(process.env.TIER ?? 9);
const seeds = (process.env.SEEDS ?? Array.from({ length: 40 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const player = process.env.PLAYER ?? 'casual';
const SLOW = Number(process.env.SLOW ?? 8);
const trace = Number(process.env.TRACE ?? -1);

function driver(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'avg') return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
  return (w) => botInput(w, 1);
}

interface Down { seed: number; hero: number; at: number; wait: number; free: number; none: number; swaps: number; lost: number; by: number; end: string }
const downs: Down[] = [];
const whys: Record<string, number> = {}, secsLost: Record<string, number> = {};
let wins = 0;
for (const seed of seeds) {
  const bots = fillClasses([{ cls }]) as ClassId[];
  const w = new World({
    seed, dungeon, tier, cls, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier),
    gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId,
    party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, gear: standInGear(equippedItems(hero), BOT_FILL.gearScale), passives: botTree(b, hero.level - 1), unlockLevel: hero.level })),
    partySize: 1 + bots.length, fillBots: bots.length, unlockLevel: hero.level,
  } as never);
  const drive = driver(seed);
  const open = new Map<number, Down>();
  const last: number[] = [], lastBy: number[] = [], stood: number[] = [];
  const close = (i: number, end: string) => { const d = open.get(i); if (d) { d.end = end; downs.push(d); open.delete(i); } };
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h); const pick = botChoose(w); w.use(0);
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => { w.use(i); const inp = i === 0 ? drive(w) : botInput(w, 1); w.use(0); return inp; });
    const at = w.heroes.map((_, i) => ({ x: w.heroPlayer(i).x, y: w.heroPlayer(i).y }));
    w.step(inputs);
    const up = w.heroes.map((_, i) => w.heroPlayer(i).hp > 0);
    for (let i = 0; i < up.length; i++) {
      const p = w.heroPlayer(i);
      if (up[i]) { close(i, 'up'); continue; }
      if (!w.bossUp) { close(i, 'boss dead'); continue; }
      if (w.revivesLeft <= 0) { close(i, 'none left'); continue; }
      let d = open.get(i);
      if (!d) { d = { seed, hero: i, at: w.time, wait: 0, free: 0, none: 0, swaps: 0, lost: 0, by: -1, end: '' }; open.set(i, d); last[i] = 0; }
      d.wait += TICK;
      if (up.some((u, j) => u && j > 0 && j !== w.bossTarget)) d.free += TICK;
      const r = rescuerOf(w, i);
      if (!r) d.none += TICK;
      else { if (d.by >= 0 && r.by !== d.by) d.swaps++; d.by = r.by; }
      if ((p.reviveT ?? 0) === 0 && last[i] > 0) {
        d.lost++;
        // Why: what the ally who had been standing there did on that tick.
        const j = stood[i] ?? 0, q = w.heroPlayer(j), inp = inputs[j];
        const why = q.hp <= 0 ? 'fell' : lastBy[i] >= 0 && r && r.by !== lastBy[i] ? 'another bot named' : inp.roll ? 'rolled' : inp.cast !== undefined && Math.hypot(q.x - at[j].x, q.y - at[j].y) > 12 ? `cast ${w.heroes[j].cls} ${inp.cast}` : !r ? (up.some((u, k) => !u && k < i) ? 'left for another downed hero' : 'mark on the body') : Math.hypot(q.x - at[j].x, q.y - at[j].y) > 12 ? 'moved by a foe' : 'walked off';
        if (process.env.VERBOSE) console.log(`   lost: seed ${seed} ${w.time.toFixed(1)} s hero ${i} had ${last[i].toFixed(1)}: ${why}`);
        whys[why] = (whys[why] ?? 0) + 1;
        secsLost[why] = (secsLost[why] ?? 0) + last[i];
      }
      lastBy[i] = r ? r.by : -1;
      if ((p.reviveT ?? 0) > 0) stood[i] = w.heroes.findIndex((_, j) => { const q = w.heroPlayer(j); return j !== i && q.hp > 0 && Math.hypot(q.x - p.x, q.y - p.y) <= 40; });
      last[i] = p.reviveT ?? 0;
      if (seed === trace && w.tick % Number(process.env.EVERY ?? 8) === 0) {
        const q = r ? w.heroPlayer(r.by) : undefined, inp = r ? inputs[r.by] : undefined;
        const b = w.enemies[w.bossIndex];
        console.log(`${w.time.toFixed(1)} down ${w.heroes[i].cls} revive ${(p.reviveT ?? 0).toFixed(1)} by ${r ? w.heroes[r.by].cls : '-'} ${q ? `${Math.round(Math.hypot(q.x - p.x, q.y - p.y))} away, input ${inp!.x.toFixed(2)},${inp!.y.toFixed(2)}${inp!.roll ? ' ROLL' : ''} cast ${inp!.cast ?? '-'} toward ${(((p.x - q.x) * inp!.x + (p.y - q.y) * inp!.y) / (Math.hypot(q.x - p.x, q.y - p.y) * Math.hypot(inp!.x, inp!.y) || 1)).toFixed(2)}` : ''} | boss on ${w.bossTarget} cast ${b?.castId} | up ${up.map((u, j) => (u ? j : '')).join('')} | marks ${w.telegraphs.filter((t) => t.alive).map((t) => `${t.kind}/${t.owner} r${Math.round(t.r)} ${Math.round(Math.hypot(t.x - p.x, t.y - p.y))}off ${t.t.toFixed(1)}/${t.dur.toFixed(1)}`).join('; ')}`);
      }
    }
    if (!up.some(Boolean)) for (const i of [...open.keys()]) close(i, 'all down');
  }
  for (const i of [...open.keys()]) close(i, w.summary().victory ? 'boss dead' : 'all down');
  if (w.summary().victory) wins++;
}

const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const row = (name: string, ds: Down[]) => {
  const up = ds.filter((d) => d.end === 'up');
  const n = (e: string) => ds.filter((d) => d.end === e).length;
  console.log(`| ${name} | ${ds.length} | ${up.length} | ${med(up.map((d) => d.wait)).toFixed(1)} s | ${up.length ? Math.max(...up.map((d) => d.wait)).toFixed(1) : '-'} s | ${ds.filter((d) => d.free >= SLOW).length} | ${n('all down')} | ${n('none left')} | ${n('boss dead')} | ${ds.reduce((s, d) => s + d.swaps, 0)} | ${ds.reduce((s, d) => s + d.lost, 0)} |`);
};
console.log(`\n## revivewait ${dungeon} t${tier} ${cls} (${player}) seeds ${seeds.length}: won ${wins}`);
console.log(`| who | downs | picked up | median wait | longest | ${SLOW} s or more with a bot free | party fell | no revives left | boss died | rescuer swaps | pick-ups lost |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
row('you', downs.filter((d) => d.hero === 0));
row('bots', downs.filter((d) => d.hero > 0));
console.log(`Pick-ups lost, by why: ${Object.entries(whys).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v} (${secsLost[k].toFixed(0)} s)`).join(', ')}`);
if (process.env.VERBOSE) for (const d of downs.filter((x) => x.free >= SLOW)) console.log(`   seed ${d.seed} hero ${d.hero} at ${d.at.toFixed(0)} s: ${d.wait.toFixed(1)} s (free ${d.free.toFixed(1)}, nobody named ${d.none.toFixed(1)}), swaps ${d.swaps}, lost ${d.lost}, ${d.end}`);
