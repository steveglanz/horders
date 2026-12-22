// Batch 17 step 9 (22 Dec 2026): how well do the play driver's standing orders fight? The same hands as
// `node tools/playdriver.cjs fight` (fightHands, taken from that file) play Delver's Key runs in the sim, so 20 runs take
// seconds, not an hour of browser time. Compare with tools/roomfeel.ts PLAYER=casual on the same save, Key and seeds.
//
//   HERO=<save.json> KEY=20 DUNGEON=kiln SEEDS=1,2,3 ORDERS="stay:nearest skills:3,1" npx tsx tools/fightorders.ts
//   TIER=8 instead of KEY plays an ordinary solo delve with no Omens or Heat (as roomfeel MODE=solo). VERBOSE=1 prints each run's log.
//
// Between fights the game's bot walks to the next room and takes the Sparks (`auto` / a tester's own walking and picks).
// Each stop counts as a tester who looks and says "go on" with the same orders; BOSS="..." gives other orders at the boss,
// JOB=1 answers a job room with stay:job.
import { readFileSync } from 'fs';
import { createRequire } from 'module';
import { World, type Input } from '../sim/world';
import { botChoose, botInput } from '../sim/bot';
import { equippedItems } from '../sim/hero';
import { keyOmens, keyTier } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { toolOmens, toolRules } from './omenopt';

const { fightHands, parseOrders } = createRequire(import.meta.url)('./playdriver.cjs');
const hero = JSON.parse(readFileSync(process.env.HERO!, 'utf8'));
const cls = hero.cls ?? 'emberwright';
const dungeon = (process.env.DUNGEON ?? 'kiln') as DungeonId;
const level = Number(process.env.KEY ?? 20);
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const read = (s: string) => { const o = parseOrders(s.split(' ').filter(Boolean), cls); if (o.error) throw new Error(o.error); return o; };
const text = process.env.ORDERS ?? '';
const orders = read(text), boss = read(process.env.BOSS ?? text), job = process.env.JOB ? read(`${text} stay:job`) : orders;

const plain = process.env.TIER;
let wins = 0, stops = 0;
const ends: Record<string, number> = {};
for (const seed of seeds) {
  const tier = plain ? Number(plain) : keyTier(hero.maxTier);
  const w = new World({
    seed, dungeon, tier, cls, halls: true, rules: toolRules(tier),
    ...(plain ? { omens: toolOmens(tier, seed) } : { omens: keyOmens(tier, Number(process.env.WEEK ?? 2972), level), keyLevel: level, grit: 0, firstClear: false, unlockLevel: hero.level, runsDone: hero.runs ?? 0 }),
    gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level,
    nextItemId: hero.nextItemId,
  } as never);
  const st: Record<string, any> = {};
  while (w.state !== 'ended' && w.time < 900) {
    if (w.state === 'draft') { w.choose(botChoose(w)); continue; }
    if (w.phase !== 'fight' && !w.enemies.some((e) => e.alive)) { w.step(botInput(w, 1)); continue; }
    const o = w.bossUp ? boss : w.emberJob || w.hearthJob || w.sealJob ? job : orders;
    let inp = fightHands(w, o, st) as Input;
    if (st.stop) { stops++; st.stop = ''; inp = fightHands(w, o, st) as Input; st.stop = ''; }
    if (process.env.VERBOSE) { for (const l of st.log) console.log(`  ${l}`); }
    st.log = [];
    w.step({ ...inp, steer: true });
  }
  const win = w.summary().victory, p = w.heroPlayer(0);
  if (win) wins++;
  else { const k = `${p.hp > 0 ? 'out of time' : `${p.lastHurtBy ?? '?'}${p.lastBlow ? ` (${p.lastBlow})` : ''}`}${w.bossUp ? ' at the boss' : ` in room ${w.hallsMain + 1}`}`; ends[k] = (ends[k] ?? 0) + 1; }
  console.log(`seed ${seed}: ${win ? 'WIN' : 'LOSS'} ${w.time.toFixed(0)} s, ${JSON.stringify(st.did)}`);
}
console.log(`## ${dungeon} ${plain ? `t${plain}` : `Key +${level}`} ${cls}, orders [${text || 'defaults'}]: ${wins}/${seeds.length} won, ${(stops / seeds.length).toFixed(0)} stops a run; losses: ${JSON.stringify(ends)}`);
