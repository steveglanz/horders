/**
 * Batch 16 step 5zzzq (5zzzm panel, casual: "Calm the boss screen: one instruction at a time"): how many things Cousin
 * Fork asks for at once. Plays Fill with bots parties at average skill (tools/matrix.ts playRun's party) and books, for
 * every tick of her fight, which of her moves are up at that moment and wait for an answer:
 *   vents, slam (Bellow Slam's cast), scatter (Scatter Embers' cast), mark (Split Flame), leap, tines (Fork Fire, Third
 *   Tine), bridge, lash, alone (a flame nobody has stood by for half a second). `floor` is anything not hers: an Omen's
 *   mark, the place's own vents; it is shown apart, since her clocks can't wait for it.
 *
 *   npx tsx tools/forkasks.ts        TIER=9 HERO=hero-t10 CLASSES=bulwark,lumen SEEDS=1-6 VERBOSE=1 (a timeline per run)
 */
import { World, YSMERETV2 } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { botTree } from '../sim/content/trees';
import type { ClassId } from '../sim/content/emberwright';
import { toolOmens, toolRules } from './omenopt';
import { readFileSync } from 'fs';

const tier = Number(process.env.TIER ?? 9), hero = process.env.HERO ?? 'hero-t10';
const classes = (process.env.CLASSES ?? 'emberwright,duskblade,bulwark,lumen,slagbinder').split(',') as ClassId[];
const [s0, s1] = (process.env.SEEDS ?? '1-6').split('-').map(Number);
const ALL = ['vents', 'slam', 'scatter', 'mark', 'leap', 'tines', 'bridge', 'lash', 'alone'] as const;
type Ask = (typeof ALL)[number];

/** Which of her moves are up right now. */
export function asksUp(w: World): Set<Ask> {
  const up = new Set<Ask>(), v = w as unknown as { ysAway0: number; ysAway1: number };
  const hers = w.enemies.filter((e) => e.alive && e.kind === 'ysmeret');
  for (const e of hers) { if (e.castId === 'bellowSlam') up.add('slam'); if (e.castId === 'scatter') up.add('scatter'); }
  if (w.tgMarkT > 0) up.add('mark');
  if (w.forkLeapF >= 0) up.add('leap');
  for (const t of w.telegraphs) {
    if (!t.alive) continue;
    if (t.kind === 'soak' && t.owner === -2) up.add('vents');
    if (t.owner < 0 || w.enemies[t.owner]?.kind !== 'ysmeret') continue;
    if (t.art === 'tine') up.add('tines');
    else if (t.art === 'flame' && w.forkLeapF < 0) up.add(t.r > 50 ? 'lash' : 'bridge');
  }
  if (w.ysStage === 2 && Math.max(v.ysAway0, v.ysAway1) > 0.5 && YSMERETV2.flareAfter > 0) up.add('alone');
  return up;
}
/** A mark on the floor that isn't hers. */
const floorUp = (w: World) => w.telegraphs.some((t) => t.alive && t.kind === 'hit' && (t.owner < 0 || w.enemies[t.owner]?.kind !== 'ysmeret'));

if (process.argv[1]?.endsWith('forkasks.ts')) {
  const held = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], secs = [0, 0], floor = [0, 0], pairs = new Map<string, number>(), each = new Map<string, number>(), starts = new Map<string, number>();
  const hurt = new Map<string, number>(); let runs = 0, wins = 0, reached = 0; const lens: number[] = [], most: number[] = [];
  for (const cls of classes) for (let seed = s0; seed <= (s1 ?? s0); seed++) {
    const main = toTreasures(JSON.parse(readFileSync(new URL(`./heroes/matrix/${cls}/${hero}.json`, import.meta.url), 'utf8')) as HeroProfile);
    const w = new World({
      seed, dungeon: 'ashvents', tier, cls, halls: true, omens: toolOmens(tier, seed, { OMENS: process.env.OMENS ?? 'rotate' }), rules: toolRules(tier),
      gear: equippedItems(main), passives: main.passives, heroLevel: main.level, nextItemId: main.nextItemId, unlockLevel: main.level,
      party: fillClasses([{ cls }]).map((c) => ({ cls: c, name: `${c} (bot)`, gear: standInGear(equippedItems(main), BOT_FILL.gearScale), passives: botTree(c, main.level - 1), unlockLevel: main.level })),
      partySize: 1 + fillClasses([{ cls }]).length, fillBots: fillClasses([{ cls }]).length,
    });
    const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
    let t0 = -1, last = w.time, was = new Set<Ask>(), peak = 0; const line: string[] = [];
    const W = w as unknown as { noteHurt: (p: { maxHp: number }, a: number, c: string, b: string) => void }, note = W.noteHurt.bind(w);
    W.noteHurt = (p, a, c, b) => { if (t0 >= 0) hurt.set(b || c, (hurt.get(b || c) ?? 0) + a / p.maxHp); note(p, a, c, b); };
    while (w.state !== 'ended' && w.time < 1500) {
      if (w.state === 'draft') { const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0)); w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h); continue; }
      w.step(w.heroes.map((_, i) => { w.use(i); const inp = drive[i](w); w.use(0); return inp; }));
      const dt = w.time - last; last = w.time;
      if (!w.enemies.some((e) => e.alive && e.kind === 'ysmeret') || w.victory) continue;
      if (t0 < 0) { t0 = w.time; reached++; }
      const up = asksUp(w), k = w.ysStage === 2 ? 1 : 0, list = [...up];
      held[k][Math.min(4, up.size)] += dt; secs[k] += dt; peak = Math.max(peak, up.size);
      if (floorUp(w)) floor[k] += dt;
      for (const a of list) { each.set(a, (each.get(a) ?? 0) + dt); if (!was.has(a)) { starts.set(a, (starts.get(a) ?? 0) + 1); line.push(`${(w.time - t0).toFixed(0)}s ${a}${up.size > 1 ? `(+${list.filter((q) => q !== a).join(',')})` : ''}`); } }
      for (const a of list) for (const b of list) if (ALL.indexOf(a) < ALL.indexOf(b)) pairs.set(`${a}+${b}`, (pairs.get(`${a}+${b}`) ?? 0) + dt);
      was = up;
    }
    runs++; if (w.summary().victory) { wins++; lens.push(last - t0); } most.push(peak);
    if (process.env.VERBOSE) console.log(`${cls} seed ${seed} ${w.summary().victory ? 'WIN' : 'LOSS'} ${(last - t0).toFixed(0)} s: ${line.join(' | ')}`);
  }
  const pc = (x: number, of: number) => `${Math.round((100 * x) / (of || 1))}%`, tot = secs[0] + secs[1], top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  console.log(`Ashvents t${tier}: ${runs} runs, ${reached} reached her, ${wins} won, her fight ${lens.sort((a, b) => a - b)[lens.length >> 1]?.toFixed(0)} s median (${lens[0]?.toFixed(0)}-${lens[lens.length - 1]?.toFixed(0)})`);
  for (const k of [0, 1]) console.log(`${k ? 'two flames' : 'one body  '} ${secs[k].toFixed(0)} s: nothing up ${pc(held[k][0], secs[k])}, one ${pc(held[k][1], secs[k])}, two ${pc(held[k][2], secs[k])}, three ${pc(held[k][3], secs[k])}, four or more ${pc(held[k][4], secs[k])}; a mark not hers ${pc(floor[k], secs[k])}`);
  console.log(`two or more at once: ${pc(held.flatMap((h) => h.slice(2)).reduce((a, b) => a + b, 0), tot)} of the fight; most at once, runs: ${[1, 2, 3, 4, 5].map((n) => `${n}: ${most.filter((m) => m === n).length}`).join(', ')}`);
  console.log(`pairs, s a fight: ${top(pairs).map(([k, v]) => `${k} ${(v / reached).toFixed(1)}`).join(', ')}`);
  console.log(`each, s a fight (times): ${top(each).map(([k, v]) => `${k} ${(v / reached).toFixed(1)} (${((starts.get(k) ?? 0) / reached).toFixed(1)})`).join(', ')}`);
  console.log(`health lost a fight, all heroes: ${top(hurt).slice(0, 12).map(([k, v]) => `${k} ${Math.round((100 * v) / reached)}%`).join(', ')}`);
}
