// Batch 16 step 5j (20 Dec 2026): does each room ask something, and does it stay inside pillar 3?
// Per room (a trash or named encounter in a group place, an awake pack on a Halls map): how long it took, how much
// health the player's own hero lost in it (share of max), the hero's lowest health, Fill-bot downs, and whether every
// Fill bot was down at once. The panel's complaint (5i): long rooms that ask nothing, then a room that wipes the bots.
//
//   MODE=group DUNGEON=ashvents TIER=9 HERO=<save.json> PLAYER=avg|casual|still|bot (bot = the client's autopilot) SEEDS=1,...,10 npx tsx tools/roomfeel.ts
//   MODE=delve1|delve2|delve3 CLS=emberwright (a fresh save's first three Kiln delves, as tools/dmgtaken.ts)
//   MODE=solo DUNGEON=coldmarrow TIER=3 HERO=<save.json> (a solo place on its Halls map, no party; step 5s, 20 Dec)
//   MODE=solo ... OMENS=client WEEK=2972 HEAT=client plays what the game gives that save (step 5w, 20 Dec): the week's
//   Omens (toolOmens), the delve's Heat from the save's run count (heatForRun, as client/main.ts) and its unlock level.
//   Unset, a solo run has no Omens and no Heat (5s numbers), which is far kinder at high tiers.
//   GRIT=1 (solo) brings that many Grit stacks, as a retry after losses does (batch 17 step 1, 22 Dec). Default 0, a first try.
//   MODE=solo KEY=client|<n> HERO=<save.json> DUNGEON=kiln: a Delver's Key run (batch 16 step 5zzb, 21 Dec).
//   VERBOSE=1 prints every room. ROOMS=1 adds a table by the room's place on the walk, ROOMS=2 by its fight too; OUT=x.json saves every room. TUNE='{"escortLast":1}' tries a TWO_FIGHT_TUNE row for DUNGEON (step 5zzi, 22 Dec).
//   Every lost run is booked by the foe that landed the last hit, the blow, and the room (step 5zzh, 22 Dec), and the
//   health the player's hero lost in room fights by foe over all runs.
//   Step 5zi (20 Dec): MODE=group now builds the run as client/main.ts does (halls: true, tier rules, each Fill bot its
//   own botTree and the hero's level as unlockLevel, partySize), as tools/bossfeel.ts after 5zg; before it the group
//   rows had no Halls map and bots carried the player's passives. LEASH=0 turns FILL_LEASH off (5zb). PLAYER=driver
//   is the casual acting DRV_ON s then standing DRV_OFF s (tools/fillparty.ts, the panel's play driver); PLAYER=kite
//   is the casual that, in a room fight, walks straight away from the foes for KITE_OFF s every KITE_ON + KITE_OFF s
//   (the survivors fan stepping off). Each room also reports its longest stall: the most seconds in a row its foes
//   lost no health. PLAYER=kite also prints room foe health lost per s while the player fights vs walks off, and
//   every group run prints the share of room-fight time bots stood over FAR (500) from the player (5zb's measure).
//
//   LONE=1 (step 5zzzzzj, 24 Dec) adds how long each room's last foe stood alone, by foe.
//
//   Batch 17 step 2b (23 Dec 2026): in the Pressworks the casual, driver and kite players miss TURN_MISS of their own
//   Downstroke turns (default 0.5, tools/ownturn.ts); TURN_MISS=0.9 is close to the rows measured before. Prints the count.
//
// Summary per run set: room length median and longest by kind (trash / named / hard), rooms that hurt the hero
// (lost >= ASK, default 0.15 of max), rooms with no hit on the hero, bot downs per room, runs with every bot down at
// once before the boss door, wins.
import { readFileSync, writeFileSync } from 'fs';
import { World } from '../sim/world';
import { botChoose, botInput, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, keyLevelOf } from '../sim/hero';
import { keyOmens, keyTier } from '../sim/content/keys';
import type { DungeonId } from '../sim/content/dungeon';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import type { Input } from '../sim/world';
import { toolOmens, toolRules } from './omenopt';
import { FILL_LEASH, GUARD_LOB, LAST_FOE, TICK } from '../sim/world';
import { botTree } from '../sim/content/trees';
import { heatForRun } from '../sim/content/heat';
import { AFFIXES } from '../sim/content/named';
import { TWO_FIGHT_TUNE } from '../sim/halls';
import { CASUAL_TURN_MISS, countTurns, noTurns, takesTurns } from './ownturn';

if (process.env.GUARD) Object.assign(GUARD_LOB, JSON.parse(process.env.GUARD));
if (process.env.LASTFOE) Object.assign(LAST_FOE, JSON.parse(process.env.LASTFOE)); // '{"taken":1,"pace":1}' is off
if (process.env.TUNE) Object.assign(TWO_FIGHT_TUNE[(process.env.DUNGEON ?? 'ashvents') as 'ashvents'] ??= {}, JSON.parse(process.env.TUNE));
const mode = process.env.MODE ?? 'group';
const seeds = (process.env.SEEDS ?? '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
const player = process.env.PLAYER ?? 'avg';
const ASK = Number(process.env.ASK ?? 0.15);
const BURST = Number(process.env.BURST ?? 7);
const STILL_R = Number(process.env.STILL_R ?? 260);
const hero: (HeroProfile & { cls?: ClassId }) | null = process.env.HERO ? JSON.parse(readFileSync(process.env.HERO, 'utf8')) : null;
const cls = (process.env.CLS ?? hero?.cls ?? 'emberwright') as ClassId;

if (process.env.LEASH === '0') { FILL_LEASH.walk = 0; FILL_LEASH.fight = 0; }
if (process.env.LEASH === 'walk') FILL_LEASH.fight = 0;
const DRV_ON = Number(process.env.DRV_ON ?? 1), DRV_OFF = Number(process.env.DRV_OFF ?? 1.5);
const KITE_ON = Number(process.env.KITE_ON ?? 8), KITE_OFF = Number(process.env.KITE_OFF ?? 6);

const TURN_MISS = Number(process.env.TURN_MISS ?? CASUAL_TURN_MISS);
const turns = noTurns();

function driver(seed: number): (w: World) => Input {
  const d = hands(seed);
  return player === 'casual' || player === 'driver' || player === 'kite' ? takesTurns(d, seed, TURN_MISS) : d;
}

function hands(seed: number): (w: World) => Input {
  if (player === 'casual') return reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
  if (player === 'driver') {
    const c = reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
    return (w) => { const inp = c(w); return w.time % (DRV_ON + DRV_OFF) < DRV_ON ? inp : { x: 0, y: 0 }; };
  }
  if (player === 'kite') {
    const c = reactBot(0.5, 0.5, { forget: 0.9, stepErr: 0.5, salt: seed });
    return (w) => {
      const inp = c(w);
      const p = w.player;
      const foes = w.enemies.filter((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 700 ** 2);
      if (!foes.length || w.encounterDef.id === w.dungeonDef.boss || w.time % (KITE_ON + KITE_OFF) < KITE_ON) return inp;
      const cx = foes.reduce((s, e) => s + e.x, 0) / foes.length, cy = foes.reduce((s, e) => s + e.y, 0) / foes.length;
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
      return { ...inp, x: dx / d, y: dy / d };
    };
  }
  if (player === 'bot') return (w) => botInput(w, 1);
  if (player === 'still') {
    return (w) => {
      const inp = botInput(w, 1);
      const p = w.player;
      const near = w.enemies.some((e) => e.alive && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < STILL_R ** 2);
      return near ? { ...inp, x: 0, y: 0 } : inp;
    };
  }
  return reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed });
}

interface Room { id: string; kind: string; slot: string; foes: string; t0: number; t1: number; lost: number; low: number; hits: number; downs: number; allDown: boolean; burst: number; log: [number, number][]; foeHp: number; lastDrop: number; stall: number; lone: number; loneFoe: string; loneHp: number; loneShare: number; loneLost: number }

/** Where a Halls room sits on the walk (step 5zzzzd): the first room (the fork's two doors apart), the door guard's, a side room. */
const slotOf = (p: { main: boolean; guard?: boolean; fork?: string }): string => (!p.main ? 'side' : p.fork ? `first, ${p.fork} door` : p.guard ? 'door guard' : 'first');
/** A pack's foes as "2 rimehound + 1 crock" (escort and visitors too), for the room table. */
function foesOf(foes: { kind: string }[]): string {
  const n = new Map<string, number>();
  for (const f of foes) n.set(f.kind, (n.get(f.kind) ?? 0) + 1);
  return [...n].map(([k, c]) => `${c} ${k}`).join(' + ');
}

function kindOf(w: World, id: string): string {
  const d = w.dungeonDef as unknown as { named?: string[]; hard?: string[] };
  if (d.named?.includes(id)) return 'named';
  if (d.hard?.includes(id)) return 'hard';
  return 'trash';
}

function makeWorld(seed: number): World {
  if (mode === 'group') {
    const tier = Number(process.env.TIER ?? 9);
    const bots = fillClasses([{ cls }]) as ClassId[];
    const lvl = hero?.level ?? Number(process.env.LVL ?? 9);
    return new World({
      seed, dungeon: (process.env.DUNGEON ?? 'ashvents') as 'ashvents', tier, omens: toolOmens(tier, seed), cls, halls: true, rules: toolRules(tier),
      ...(hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: lvl }),
      unlockLevel: lvl,
      party: bots.map((b, k) => ({ cls: b, name: `${b}${k + 1}`, passives: botTree(b, lvl - 1), unlockLevel: lvl, ...(hero ? { gear: standInGear(equippedItems(hero), BOT_FILL.gearScale) } : {}) })),
      partySize: 1 + bots.length, fillBots: bots.length,
    } as never);
  }
  if (mode === 'solo' && process.env.KEY && hero) {
    // Batch 16 step 5zzb (21 Dec): a Delver's Key run as client/main.ts starts it: KEY=client is the save's own
    // keyLevelOf, KEY=<n> a set level; tier keyTier(maxTier), the week's Key Omens, no Heat, no Grit.
    const d = (process.env.DUNGEON ?? 'kiln') as DungeonId;
    const level = process.env.KEY === 'client' ? keyLevelOf(hero, d) : Number(process.env.KEY);
    const tier = keyTier(hero.maxTier);
    return new World({
      seed, dungeon: d, tier, cls, halls: true, omens: keyOmens(tier, Number(process.env.WEEK ?? 2972), level), rules: toolRules(tier),
      keyLevel: level, grit: 0, firstClear: false,
      gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId, unlockLevel: hero.level, runsDone: hero.runs ?? 0,
    } as never);
  }
  if (mode === 'solo') {
    const tier = Number(process.env.TIER ?? 3);
    return new World({
      seed, dungeon: (process.env.DUNGEON ?? 'coldmarrow') as 'coldmarrow', tier, cls, halls: true, omens: toolOmens(tier, seed), rules: toolRules(tier),
      grit: Number(process.env.GRIT ?? 0),
      ...(hero ? { gear: equippedItems(hero), passives: hero.passives, heroLevel: hero.level, nextItemId: hero.nextItemId } : { heroLevel: Number(process.env.LVL ?? 4) }),
      ...(process.env.HEAT ? { heat: process.env.HEAT === 'client' ? heatForRun(hero?.runs ?? 0, (process.env.DUNGEON ?? 'coldmarrow') as 'coldmarrow') : process.env.HEAT } : {}),
      ...(process.env.HEAT === 'client' && hero ? { unlockLevel: hero.level, runsDone: hero.runs ?? 0 } : {}),
    } as never);
  }
  const runsDone = mode === 'delve1' ? 0 : mode === 'delve2' ? 1 : 2;
  const lvl = runsDone + 1;
  return new World({ seed, dungeon: 'kiln', tier: 1, cls, heroLevel: lvl, unlockLevel: lvl, halls: true, runsDone, firstDelve: mode === 'delve1' } as never);
}

const FAR = Number(process.env.FAR ?? 500);
const farTicks = { all: 0, far: 0 };
const kiteRate = { near: { drop: 0, t: 0, dropUp: 0, tUp: 0 }, away: { drop: 0, t: 0, dropUp: 0, tUp: 0 } };

function play(w: World, drive: (w: World) => Input): { rooms: Room[]; win: boolean; t: number; allDownBeforeBoss: boolean } {
  const boss = w.dungeonDef.boss;
  const rooms: Room[] = [];
  const open = new Map<string, Room>();
  const n = w.heroes.length;
  const wasUp = new Array(n).fill(true);
  let allDownBeforeBoss = false;
  let by0: Record<string, number> = {};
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
    const landed = countTurns(w, turns);
    w.step(n > 1 ? inputs : inputs[0]);
    landed();
    const inBoss = w.encounterDef.id === boss;
    // Which rooms are live now.
    const live: string[] = [];
    if (w.halls) {
      w.halls.packs.forEach((p, k) => {
        if (p.enc === 'shrine') return;
        const key = `${k}:${p.enc}`;
        if (p.state === 'awake') live.push(key);
        if (p.state === 'awake' && !open.has(key)) { const r: Room = { id: p.enc, kind: p.main ? 'named' : p.role === 'E' ? 'named' : 'trash', slot: slotOf(p), foes: foesOf(p.foes), t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [], hurts: [], foeHp: -1, lastDrop: w.time, stall: 0, lone: 0, loneFoe: '', loneHp: 0, loneShare: 0, loneLost: 0 }; open.set(key, r); rooms.push(r); }
        if (p.state === 'cleared' && open.has(key)) { open.get(key)!.t1 = w.time; open.delete(key); }
      });
    } else if (!inBoss && w.phase === 'fight') {
      const key = `${w.encounter}:${w.encounterDef.id}`;
      live.push(key);
      if (!open.has(key)) { const r: Room = { id: w.encounterDef.id, kind: kindOf(w, w.encounterDef.id), slot: 'arena', foes: '', t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [], hurts: [], foeHp: -1, lastDrop: w.time, stall: 0, lone: 0, loneFoe: '', loneHp: 0, loneShare: 0, loneLost: 0 }; open.set(key, r); rooms.push(r); }
      open.get(key)!.t1 = w.time;
    }
    // The boss fight as its own row (step 5s: "never hurt in 4 rooms and the boss").
    if (!live.length && inBoss && w.encounterDef.id === boss && w.enemies.some((e) => e.alive)) {
      if (!open.has('boss')) { const r: Room = { id: boss, kind: 'boss', slot: 'boss', foes: '', t0: w.time, t1: w.time, lost: 0, low: 1, hits: 0, downs: 0, allDown: false, burst: 0, log: [], hurts: [], foeHp: -1, lastDrop: w.time, stall: 0, lone: 0, loneFoe: '', loneHp: 0, loneShare: 0, loneLost: 0 }; open.set('boss', r); rooms.push(r); }
      open.get('boss')!.t1 = w.time;
      live.push('boss');
    }
    const cur = live.length ? open.get(live[0]) : undefined;
    // Health lost by cause: Player.hurtBy restarts each fight, so count its growth since the last tick.
    const by = w.heroPlayer(0).hurtBy ?? {};
    if (cur && cur.kind !== 'boss') for (const k in by) { const d = by[k] - (by0[k] ?? 0); add(lostBy, k, (d >= 0 ? d : by[k]) / w.heroPlayer(0).maxHp); }
    by0 = { ...by };
    if (!cur) continue;
    if (w.halls) cur.t1 = w.time;
    for (const ev of w.events) {
      if (ev.type !== 'playerHurt' || ev.amount <= 0 || (ev.hero ?? 0) !== 0) continue;
      const a = ev.amount / w.heroPlayer(0).maxHp;
      cur.lost += a;
      cur.hits++;
      // The worst BURST s window: the most health lost in any BURST seconds of the room ("379 to 107 in 7 s").
      cur.log.push([w.time, a]);
      cur.hurts.push([+(w.time - cur.t0).toFixed(2), +a.toFixed(3)]);
      while (cur.log.length && cur.log[0][0] < w.time - BURST) cur.log.shift();
      cur.burst = Math.max(cur.burst, cur.log.reduce((t, x) => t + x[1], 0));
    }
    // Longest stall: seconds in a row the live foes (non-boss rooms: every live foe) lost no health.
    const hpNow = w.enemies.reduce((t, e) => t + (e.alive ? Math.max(0, e.hp) : 0), 0);
    if (cur.foeHp < 0 || hpNow < cur.foeHp - 1) cur.lastDrop = w.time;
    // PLAYER=kite: foe health lost per second while the player walks off vs while it fights (room fights only).
    if (player === 'kite' && cur.kind !== 'boss' && cur.foeHp >= 0) {
      const away = w.time % (KITE_ON + KITE_OFF) >= KITE_ON && w.heroPlayer(0).hp > 0;
      const k = away ? 'away' : 'near';
      kiteRate[k].drop += Math.max(0, cur.foeHp - hpNow); kiteRate[k].t += TICK;
      let botsUp = 0; for (let j = 1; j < n; j++) if (w.heroPlayer(j).hp > 0) botsUp++;
      if (botsUp === n - 1) { kiteRate[k].dropUp += Math.max(0, cur.foeHp - hpNow); kiteRate[k].tUp += TICK; }
    }
    // The room's last foe (step 5zzzzzj): seconds with one foe left alive, which, and its health when it was first alone.
    const up = w.enemies.filter((e) => e.alive);
    if (up.length === 1 && cur.kind !== 'boss') {
      const e = up[0];
      const name = `${e.kind}${e.named >= 0 ? ` (named, ${AFFIXES[e.affix]})` : ''}`;
      if (cur.loneFoe !== name) { cur.loneFoe = name; cur.lone = 0; cur.loneLost = 0; cur.loneHp = Math.round(e.hp); cur.loneShare = +(e.hp / e.maxHp).toFixed(2); }
      cur.lone += TICK;
      for (const ev of w.events) if (ev.type === 'playerHurt' && ev.amount > 0 && (ev.hero ?? 0) === 0) cur.loneLost += ev.amount / w.heroPlayer(0).maxHp;
    }
    cur.foeHp = hpNow;
    cur.stall = Math.max(cur.stall, w.time - cur.lastDrop);
    const p0 = w.heroPlayer(0);
    // Bots far from the player in room fights (5zb's measure: over FAR, the Lumen's heal reach 500).
    if (cur.kind !== 'boss' && p0.hp > 0) for (let j = 1; j < n; j++) {
      const q = w.heroPlayer(j);
      if (q.hp <= 0) continue;
      farTicks.all++;
      if (Math.hypot(q.x - p0.x, q.y - p0.y) > FAR) farTicks.far++;
    }
    cur.low = Math.min(cur.low, Math.max(0, p0.hp) / p0.maxHp);
    let botsDown = 0;
    for (let k = 1; k < n; k++) {
      const up = w.heroPlayer(k).hp > 0;
      if (wasUp[k] && !up) cur.downs++;
      wasUp[k] = up;
      if (!up) botsDown++;
    }
    if (n > 1 && botsDown === n - 1) { cur.allDown = true; if (cur.kind !== 'boss') allDownBeforeBoss = true; }
  }
  return { rooms, win: w.summary().victory, t: w.time, allDownBeforeBoss };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);

const all: Room[] = [];
let wins = 0, wipes = 0;
const firstHurt: number[] = [];
const deaths = new Map<string, number>(), deathRooms = new Map<string, number>(), lostBy = new Map<string, number>();
const add = (m: Map<string, number>, k: string, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
const tally = (m: Map<string, number>, show: (n: number) => string) => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${show(n)}`).join(', ');
for (const seed of seeds) {
  const w = makeWorld(seed);
  const r = play(w, driver(seed));
  if (r.win) wins++;
  if (r.allDownBeforeBoss) wipes++;
  const p = w.heroPlayer(0);
  if (!r.win) {
    const last = r.rooms[r.rooms.length - 1];
    add(deaths, p.hp > 0 ? 'out of time' : `${p.lastHurtBy ?? '?'}${p.lastBlow ? ` (${p.lastBlow})` : ''}`);
    add(deathRooms, last?.kind === 'boss' ? 'boss' : `room ${r.rooms.length}`);
  }
  all.push(...r.rooms);
  const fh = r.rooms.findIndex((x) => x.kind !== 'boss' && x.lost >= ASK);
  firstHurt.push(fh < 0 ? 99 : fh + 1);
  if (process.env.VERBOSE) {
    console.log(`seed ${seed}: ${r.win ? 'WIN' : 'LOSS'} t=${r.t.toFixed(0)} rooms=${r.rooms.length}${r.allDownBeforeBoss ? ' ALL BOTS DOWN' : ''}`);
    for (const x of r.rooms) console.log(`   ${x.kind.padEnd(5)} ${x.id.padEnd(18)} ${(x.t1 - x.t0).toFixed(0).padStart(3)} s  lost ${pct(x.lost).padStart(4)} low ${pct(x.low).padStart(4)} hits ${String(x.hits).padStart(3)} burst ${pct(x.burst).padStart(4)} downs ${x.downs}${x.allDown ? ' ALL' : ''} stall ${x.stall.toFixed(1)} s`);
  }
}
console.log(`\n## ${mode} ${mode === 'group' || mode === 'solo' ? `${process.env.DUNGEON ?? (mode === 'solo' ? 'coldmarrow' : 'ashvents')} ${process.env.KEY ? `Key ${process.env.KEY}` : `t${process.env.TIER ?? (mode === 'solo' ? 3 : 9)}`}` : 'kiln t1'} ${cls} (player ${player}${process.env.LEASH === '0' ? ', no leash' : process.env.LEASH === 'walk' ? ', walk leash only' : ''}${process.env.HERO ? `, ${process.env.HERO.split('/').pop()}` : ''}) seeds ${seeds.length}`);
console.log(`wins ${wins}/${seeds.length} | runs with every bot down at once before the boss ${wipes}/${seeds.length} | first room costing >= ${pct(ASK)} (median room #) ${med(firstHurt)}`);
if (deaths.size) console.log(`deaths by last hit: ${tally(deaths, String)} | where: ${tally(deathRooms, String)}`);
console.log(`room-fight health lost by foe (share of all): ${tally(new Map([...lostBy].map(([k, n]) => [k, n / Math.max(1e-9, [...lostBy.values()].reduce((a, b) => a + b, 0))])), pct)}`);
console.log(`| kind | rooms | length median | longest | lost median | rooms costing >= ASK | rooms with no hit | hero low median | worst ${BURST} s median | worst ${BURST} s max | bot downs / room | longest stall median | longest stall max |`);
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const kind of ['trash', 'named', 'hard', 'boss']) {
  const rs = all.filter((x) => x.kind === kind);
  if (!rs.length) continue;
  const len = rs.map((x) => x.t1 - x.t0);
  console.log(`| ${kind} | ${rs.length} | ${med(len).toFixed(0)} s | ${Math.max(...len).toFixed(0)} s | ${pct(med(rs.map((x) => x.lost)))} | ${pct(rs.filter((x) => x.lost >= ASK).length / rs.length)} | ${pct(rs.filter((x) => x.hits === 0).length / rs.length)} | ${pct(med(rs.map((x) => x.low)))} | ${pct(med(rs.map((x) => x.burst)))} | ${pct(Math.max(...rs.map((x) => x.burst)))} | ${(rs.reduce((s, x) => s + x.downs, 0) / rs.length).toFixed(2)} | ${med(rs.map((x) => x.stall)).toFixed(1)} s | ${Math.max(...rs.map((x) => x.stall)).toFixed(1)} s |`);
}
// Step 5zzzzd (23 Dec 2026): danger by room. ROOMS=1 by its place on the walk, ROOMS=2 by its fight too.
if (process.env.ROOMS) {
  const key = (x: Room) => (process.env.ROOMS === '2' && x.kind !== 'boss' ? `${x.slot}: ${x.id}` : x.slot);
  console.log(`\n| room | n | length median | lost median | rooms costing under ${pct(ASK)} | lowest health median | rooms never under 85% | worst ${BURST} s median | hero fell |`);
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const k of [...new Set(all.map(key))].sort()) {
    const rs = all.filter((x) => key(x) === k);
    const share = (f: (x: Room) => boolean) => pct(rs.filter(f).length / rs.length);
    console.log(`| ${k} | ${rs.length} | ${med(rs.map((x) => x.t1 - x.t0)).toFixed(0)} s | ${pct(med(rs.map((x) => x.lost)))} | ${share((x) => x.lost < ASK)} | ${pct(med(rs.map((x) => x.low)))} | ${share((x) => x.low >= 0.85)} | ${pct(med(rs.map((x) => x.burst)))} | ${rs.filter((x) => x.low <= 0).length} |`);
  }
}
// Step 5zzzzzj (24 Dec 2026): how long a room's last foe stands alone. LONE=1, over LONE_S (12) s is a drag.
if (process.env.LONE) {
  const LONE_S = Number(process.env.LONE_S ?? 12);
  const rs = all.filter((x) => x.kind !== 'boss');
  const row = (k: string, a: Room[]) => console.log(`| ${k} | ${a.length} | ${med(a.map((x) => x.t1 - x.t0)).toFixed(0)} s | ${med(a.map((x) => x.lone)).toFixed(1)} s | ${Math.max(...a.map((x) => x.lone)).toFixed(0)} s | ${a.filter((x) => x.lone > LONE_S).length} (${pct(a.filter((x) => x.lone > LONE_S).length / a.length)}) | ${pct(med(a.map((x) => x.loneShare)))} | ${pct(med(a.map((x) => x.loneLost)))} |`);
  console.log(`\n| last foe | rooms | room median | alone median | alone longest | alone over ${LONE_S} s | its health when first alone | hero lost to it alone |\n|---|---|---|---|---|---|---|---|`);
  if (rs.length) row('all rooms', rs);
  for (const k of [...new Set(rs.map((x) => x.loneFoe))].sort()) row(k || 'none (fell together)', rs.filter((x) => x.loneFoe === k));
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(all.map(({ log: _log, ...x }) => x)));
if (player === 'kite') {
  const r = (x: { drop: number; t: number }) => Math.round(x.drop / Math.max(1e-9, x.t));
  const ru = (x: { dropUp: number; tUp: number }) => Math.round(x.dropUp / Math.max(1e-9, x.tUp));
  console.log(`room foe health lost per s: while the player fights ${r(kiteRate.near)}, while it walks off ${r(kiteRate.away)} (away/near ${(r(kiteRate.away) / Math.max(1, r(kiteRate.near))).toFixed(2)}); every bot up: ${ru(kiteRate.near)} / ${ru(kiteRate.away)} (${(ru(kiteRate.away) / Math.max(1, ru(kiteRate.near))).toFixed(2)})`);
}
if (mode === 'group') console.log(`bots over ${FAR} from the player in room fights: ${pct(farTicks.far / Math.max(1, farTicks.all))}`);
if (turns.called) console.log(`own Downstroke turns: called ${turns.called}, taken ${turns.took}, taken by a friend ${turns.other}, missed ${turns.missed} (${turns.down} of them while down)`);
