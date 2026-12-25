// Batch 16 step 5zzzzo (23 Dec 2026): Carry the ember, embers picked up by accident. How often a player takes one with a
// fight still on without going for it, and what the room costs. The job room only, solo, a saved hero.
//
//   PLACES=coldmarrow:4,foundry:4 HERO=tools/heroes/hero-t4.json PLAYERS=casual,step,unaware SEEDS=1-40 npx tsx tools/emberpick.ts
//   JOB='{"hold":0}' plays the rule before this step; CLS=bulwark (its tools/heroes/matrix hero-t4); VERBOSE=1 prints every room.
//
// Players (all with the casual's eyes: reactBot 0.5 s, half the interrupts, 9 of 10 telegraphs forgotten, steps 0.5 rad off):
//   casual    the bot: fights first, carries in a lull (BOT_EMBER), brings a taken ember to the brazier at once
//   step      the panel's driver (tools/playdriver.cjs): stands to shoot, walks straight off a foe within 120 for 0.6 s
//             at a time; carries in a lull, and brings a taken ember to the brazier at once
//   unaware   the same, but an ember taken by accident isn't noticed for UNAWARE s (8): goes on "fighting" with no attack
//   grab      goes for the embers with the pack up, on purpose
//   fighter   the panel driver's own hands (fightHands) on ORDERS, "stay:nearest" by default, at 180 for a ranged class (batch 16
//             step 5zzzzzi): wants no ember while any foe of the room is up, so one taken off a last foe counts too.
//             With none up, or an ember in hand, the bot plays
// An accident: taken with a fight on (more than one of the room's foes within 320), by a player who wasn't going for it.
// For the fighter, any taken with a foe of the room up; "near" counts them by how many foes stood within 320.
import { readFileSync } from 'fs';
import { EMBER_JOB, World, type Input } from '../sim/world';
import { BOT_EMBER, botChoose, reactBot } from '../sim/bot';
import { equippedItems } from '../sim/hero';
import { JOB_ROLL } from '../sim/halls';
import { heatForRun } from '../sim/content/heat';
import type { DungeonId } from '../sim/content/dungeon';
import type { ClassId } from '../sim/content/emberwright';
import { fightHands, parseOrders } from './playdriver.cjs';
import { toolOmens, toolRules } from './omenopt';

const E = process.env;
if (E.JOB) Object.assign(EMBER_JOB, JSON.parse(E.JOB));
JOB_ROLL.force = 'ember';
const UNAWARE = Number(E.UNAWARE ?? 8), BACK = 120, RANGE = 200;
const [a, b] = (E.SEEDS ?? '1-40').split('-').map(Number);
process.env.HALLS_FORK ??= 'easy'; // the Kiln's job is behind its easy door
const hero = JSON.parse(readFileSync(E.HERO ?? (E.CLS ? `tools/heroes/matrix/${E.CLS}/hero-t4.json` : 'tools/heroes/hero-t4.json'), 'utf8'));
const cls = (E.CLS ?? hero.cls ?? 'emberwright') as ClassId;
const melee = cls === 'duskblade' || cls === 'bulwark';
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / (v.length || 1);
const med = (v: number[]) => [...v].sort((x, y) => x - y)[v.length >> 1] ?? 0;

function close(w: World, r = 320): number {
  const p = w.player, k = w.emberJob!.pack;
  return w.enemies.filter((e) => e.alive && e.pack === k && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < r * r).length;
}

for (const at of (E.PLACES ?? 'coldmarrow:4').split(',')) for (const player of (E.PLAYERS ?? 'casual,step,unaware').split(',')) {
  const [dungeon, t] = at.split(':'), tier = Number(t);
  BOT_EMBER.fightN = player === 'grab' ? 99 : 1;
  const rooms: { seed: number; dead: boolean; lost: number; t: number; acc: number; first: number; handsOff: number; near: number[] }[] = [];
  for (let seed = a; seed <= (b ?? a); seed++) {
    const w = new World({
      seed, dungeon: dungeon as DungeonId, tier, cls, halls: true, omens: toolOmens(tier, seed, { OMENS: 'client', WEEK: '2972' }), rules: toolRules(tier), grit: 0,
      gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId,
      heat: heatForRun(hero.runs ?? 0, dungeon as DungeonId), unlockLevel: hero.level, runsDone: hero.runs ?? 0,
    } as ConstructorParameters<typeof World>[0]);
    const bot = reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
    const k = w.halls!.packs.findIndex((p) => p.job);
    if (k < 0) continue;
    const r = { seed, dead: false, lost: 0, t: 0, acc: 0, first: -1, handsOff: 0, near: [] as number[] };
    let t0 = -1, backTill = 0, standTill = 0, blind = 0, wants = false;
    const hands = {}, orders = parseOrders(`${E.ORDERS ?? (melee ? 'stay:nearest' : 'stay:nearest range:180 back:60 skills:1,3 low:2')} stops:low hp:0`.split(' '), cls);
    const act = (): Input => {
      const inp = bot(w);
      if (!w.emberJob) { wants = false; return inp; }
      const p = w.player, hold = w.carrying(0), n = close(w);
      wants = player === 'grab' || (!hold && (player === 'fighter' ? close(w, 1e4) === 0 : n <= BOT_EMBER.fightN));
      if (player === 'casual' || player === 'grab') return inp;
      if (player === 'fighter') { if (hold || wants) return inp; delete (hands as { stop?: string }).stop; return fightHands(w, orders, hands) as Input; }
      if (hold ? w.time >= blind : wants) return inp;
      // The driver's feet: step off a foe right on you, then stand and shoot; walk up to the nearest one out of range.
      const foes = w.enemies.filter((e) => e.alive).map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) })).sort((x, y) => x.d - y.d);
      if (!foes.length || p.rollT) return inp;
      if (!melee && w.time >= standTill && w.time >= backTill && foes[0].d - foes[0].e.def.radius < BACK) { backTill = w.time + 0.6; standTill = w.time + 1.8; }
      let x = 0, y = 0;
      if (w.time < backTill) { for (const f of foes) if (f.d < 260) { x += (p.x - f.e.x) / (f.d * f.d || 1); y += (p.y - f.e.y) / (f.d * f.d || 1); } }
      else if (foes[0].d - foes[0].e.def.radius > (melee ? 10 : RANGE)) { x = foes[0].e.x - p.x; y = foes[0].e.y - p.y; }
      const l = Math.hypot(x, y);
      return { ...inp, x: l ? x / l : 0, y: l ? y / l : 0 };
    };
    while (w.state !== 'ended' && w.time < 400 && w.halls!.packs[k].state !== 'cleared') {
      if (w.state === 'draft') { w.choose(botChoose(w), 0); continue; }
      const had = !!w.emberJob && w.carrying(0);
      w.step(act());
      if (w.halls!.packs[k].state !== 'awake') continue;
      if (t0 < 0) t0 = w.time;
      if (w.emberJob && !had && w.carrying(0)) {
        const n = close(w), acc = !wants && (n > 1 || player === 'fighter');
        if (r.first < 0) r.first = w.time - t0;
        if (acc) { r.acc++; r.near.push(n); if (player === 'unaware') blind = w.time + UNAWARE; }
      }
      if (w.emberJob && w.carrying(0) && close(w) > 1) r.handsOff += 1 / 30;
      for (const ev of w.events) if (ev.type === 'playerHurt' && ev.amount > 0) r.lost += ev.amount / w.player.maxHp;
    }
    if (t0 < 0) continue;
    r.dead = w.player.hp <= 0 || w.state === 'ended'; r.t = w.time - t0;
    rooms.push(r);
  }
  if (E.VERBOSE) for (const r of rooms) console.log(JSON.stringify(r, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
  const hit = rooms.filter((r) => r.acc), not = rooms.filter((r) => !r.acc);
  const row = (v: typeof rooms) => `${v.filter((r) => r.dead).length}/${v.length} lost, health ${pct(med(v.map((r) => r.lost)))} med ${pct(mean(v.map((r) => r.lost)))} avg`;
  console.log(`${at} ${cls} ${player}: ${row(rooms)}, ${mean(rooms.map((r) => r.t)).toFixed(0)} s, attack off with a fight on ${mean(rooms.map((r) => r.handsOff)).toFixed(1)} s | rooms with an accident ${hit.length} (${rooms.reduce((s, r) => s + r.acc, 0)} taken) ${player === 'fighter' ? `, near ${[0, 1, 2, 3, 4].map((k) => `${k === 4 ? '4+' : k}:${rooms.reduce((s, r) => s + r.near.filter((x) => Math.min(x, 4) === k).length, 0)}`).join(' ')}` : ''} | with: ${row(hit)} | without: ${row(not)}`);
}
