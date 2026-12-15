/**
 * Batch 4 step 5 (roadmap.md, "Every boss door is easy to find"): from the moment the boss door opens (the door guard's
 * pack is cleared) to the hero walking through it, in each of the six launch places, 5 seeds each.
 *
 * Three walkers, each from the same moment (the seed is replayed with the same average bot up to it):
 *   bot      the average bot (reactBot 0.3 s, as tools/matrix.ts) carries on as in a real run
 *   arrow    holds the stick the way the room arrow points (arrowWay toward arrowGoal, as client/hallsview.ts
 *            drawArrow), the way a player who follows the arrow walks
 *   straight holds the stick straight at the boss door, the way a player who sees the door walks (wall snags show here)
 *
 * Pass: every walker reaches the door, and the bot and arrow walkers inside LIMIT_S (10 s). The straight walker must
 * reach it too (no wall below the door may hold the hero), inside STRAIGHT_S.
 *
 *   npx tsx tools/doorcheck.ts                  (6 places x seeds 1-5; exits 1 on a fail)
 *   SEEDS=1,2 PLACES=glarewell npx tsx tools/doorcheck.ts
 *
 * tests/doorcheck.test.ts runs the same check in `npm test` (so in CI) through doorRun.
 */
import { existsSync, readFileSync } from 'fs';
import { World, WorldOptions, Input } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import { DUNGEONS, DungeonId } from '../sim/content/dungeon';
import type { ClassId } from '../sim/content/emberwright';
import { arrowGoal, arrowWay, ArrowMemo, HALLS, HallsMap, roomAt } from '../sim/halls';
import { toolOmens, toolRules } from './omenopt';

export const LIMIT_S = 10;
export const STRAIGHT_S = 15;
export type Walker = 'bot' | 'arrow' | 'straight';
export const WALKERS: Walker[] = ['bot', 'arrow', 'straight'];
/** The six launch places, at the tier and hero file tools/matrix.ts plays them. */
export const DOOR_PLACES: { place: DungeonId; tier: number; hero?: string }[] = [
  { place: 'kiln', tier: 1 },
  { place: 'foundry', tier: 4, hero: 'hero-t4' },
  { place: 'hammerdeep', tier: 4, hero: 'hero-t4' },
  { place: 'glarewell', tier: 7, hero: 'hero-t6' },
  { place: 'coldmarrow', tier: 10, hero: 'hero-t10' },
  { place: 'wrackline', tier: 13, hero: 'hero-t13' },
];
const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
const GROUP_FILL: ClassId[] = ['bulwark', 'lumen', 'emberwright', 'duskblade'];

const heroFile = (cls: ClassId, file?: string): HeroProfile | null => {
  if (!file) return null;
  const f = new URL(`./heroes/matrix/${cls}/${file}.json`, import.meta.url);
  return existsSync(f) ? toTreasures(JSON.parse(readFileSync(f, 'utf8'))) : null;
};

export interface DoorResult {
  place: DungeonId;
  seed: number;
  cls: ClassId;
  walker: Walker;
  /** Seconds from the door opening to walking through it, or null if the hero never did (lost, or stuck). */
  secs: number | null;
  /** Why there's no time: 'lost' (the run ended or the hero fell first), 'stuck' (no door inside the cap), 'never' (the door never opened). */
  why?: 'lost' | 'stuck' | 'never';
  /** The guard-room start spot (-1: where the hero stood when the door opened). */
  spot: number;
}

/** SPOTS floor points spread over room `room` (60 u in from its walls): the first is the furthest from the door. */
export const SPOTS = 6;
export function guardSpots(m: HallsMap, room: number): { x: number; y: number }[] {
  const r = m.rooms[room];
  const all: { x: number; y: number }[] = [];
  for (let x = r.x - r.r; x <= r.x + r.r; x += 40) for (let y = r.y - r.r; y <= r.y + r.r; y += 40) if (roomAt(m, x, y, 60) === room) all.push({ x, y });
  if (!all.length) return [{ x: r.x, y: r.y }];
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const out = [all.reduce((a, b) => (d(b, m.door) > d(a, m.door) ? b : a))];
  while (out.length < SPOTS && out.length < all.length) {
    out.push(all.reduce((a, b) => (Math.min(...out.map((o) => d(o, b))) > Math.min(...out.map((o) => d(o, a))) ? b : a)));
  }
  return out;
}

/**
 * One seed in one place: plays the average bot to the door opening, then walks the arrow and straight walkers from
 * where the hero stood (spot -1) and from each guard-room spot (stopping just short of the door each time, so the boss
 * fight never starts), then lets the bot walk in from where the hero stood.
 */
export function doorSeed(place: DungeonId, tier: number, seed: number, hero?: string, spots = SPOTS): DoorResult[] {
  const cls = CLASSES[(seed - 1) % CLASSES.length];
  const gearOf = (c: ClassId) => { const h = heroFile(c, hero); return h ? { gear: equippedItems(h), passives: h.passives } : {}; };
  const main = heroFile(cls, hero);
  const group = DUNGEONS[place].style === 'group';
  const rest = group ? GROUP_FILL.filter((c) => c !== cls).slice(0, 3) : [];
  const opts: WorldOptions = {
    // invulnerable (the client's ?god=1): every seed reaches the door; the walk from it is what's measured.
    seed, dungeon: place, tier, cls, halls: true, invulnerable: true, omens: toolOmens(tier, seed, { OMENS: 'rotate' }), rules: toolRules(tier),
    ...(main ? { gear: equippedItems(main), passives: main.passives, heroLevel: main.level, nextItemId: main.nextItemId } : {}),
    ...(group ? { party: rest.map((c, k) => ({ cls: c, name: `${c}${k + 1}`, ...gearOf(c) })) } : {}),
  };
  const w = new World(opts);
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  const res = (walker: Walker, spot: number, secs: number | null, why?: DoorResult['why']): DoorResult => ({ place, seed, cls, walker, secs, why, spot });
  const all = (why: DoorResult['why']) => WALKERS.map((wk) => res(wk, -1, null, why));
  /** One step: drafts answered by the bot, every hero on its bot but the acting one when `me` steers it. */
  const step = (me?: (w: World) => Input) => {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h);
      const pick = botChoose(w);
      w.use(0);
      w.choose(pick, h);
      return;
    }
    const inputs = w.heroes.map((_, i) => {
      w.use(i);
      // While a walker steers the acting hero, a group's other heroes wait where they are (any hero at the door would
      // start the fight).
      const inp = me ? (i === 0 ? me(w) : { x: 0, y: 0 }) : drive[i](w);
      w.use(0);
      return inp;
    });
    w.step(inputs.length === 1 ? inputs[0] : inputs);
  };
  const isOpen = () => !!w.halls && !w.halls.done && w.halls.packs.some((p) => p.guard && p.state === 'cleared') && w.phase !== 'fight' && w.state !== 'draft';
  while (w.state !== 'ended' && w.time < 1500 && !isOpen()) {
    step();
    if (w.halls?.done) return all('lost');
  }
  if (!isOpen()) return all(w.state === 'ended' ? 'lost' : 'never');
  const m = w.halls!;
  const home = { x: w.player.x, y: w.player.y };
  const steer = (walker: Walker) => {
    const memo: ArrowMemo = { x: 0, y: 0, gx: NaN, gy: NaN };
    return (x: World): Input => {
      const p = x.player;
      const g = walker === 'straight' ? m.door : arrowGoal(m, p.x, p.y) ?? m.door;
      const wp = walker === 'straight' ? g : arrowWay(m, p.x, p.y, g, memo);
      return { x: wp.x - p.x, y: wp.y - p.y };
    };
  };
  const put = (s: { x: number; y: number }) => { const p = w.player; p.x = p.px = s.x; p.y = p.py = s.y; };
  // A group's other heroes stand back at the guard room's middle-ish spot they were in, away from the door.
  const party = w.heroes.map((_, i) => { const q = w.heroData(i).player; return { x: q.x, y: q.y }; });
  const out: DoorResult[] = [];
  const starts = [home, ...guardSpots(m, m.packs.find((pk) => pk.guard)!.room).slice(0, spots)];
  // The fight starts at HALLS.door: stop NEAR (a few steps short, ~0.1 s of walking) so the next walk can begin.
  const NEAR = HALLS.door + 20;
  for (let k = 0; k < starts.length; k++) {
    for (const walker of ['arrow', 'straight'] as Walker[]) {
      put(starts[k]);
      const t0 = w.time;
      const me = steer(walker);
      let secs: number | null = null, why: DoorResult['why'];
      while (true) {
        if (Math.hypot(w.player.x - m.door.x, w.player.y - m.door.y) <= NEAR) { secs = Math.round((w.time - t0) * 10) / 10; break; }
        if (w.time - t0 > 60) { why = 'stuck'; break; }
        if (w.state === 'ended' || w.player.hp <= 0 || m.done) { why = 'lost'; break; }
        step(me);
      }
      out.push(res(walker, k - 1, secs, why));
      if (why === 'lost') return out;
    }
  }
  put(home);
  party.forEach((s, i) => { if (i) { const q = w.heroData(i).player; q.x = q.px = s.x; q.y = q.py = s.y; } });
  const t0 = w.time;
  while (w.state !== 'ended' && w.time - t0 <= 60) {
    step();
    if (w.events.some((e) => e.type === 'hallsDoor')) { out.push(res('bot', -1, Math.round((w.time - t0) * 10) / 10)); return out; }
  }
  out.push(res('bot', -1, null, w.state === 'ended' ? 'lost' : 'stuck'));
  return out;
}

/** A result's fail reason, or null if it passes. A run lost before the door opened isn't the door's fault: skipped. */
export function doorFail(r: DoorResult): string | null {
  if (r.why === 'never' || r.why === 'lost') return null;
  const cap = r.walker === 'straight' ? STRAIGHT_S : LIMIT_S;
  const at = `${r.place} seed ${r.seed}${r.spot >= 0 ? ` spot ${r.spot}` : ''} ${r.cls} ${r.walker}`;
  if (r.secs === null) return `${at}: never reached the door (${r.why})`;
  if (r.secs > cap) return `${at}: ${r.secs} s to the door (over ${cap} s)`;
  return null;
}

function main(): void {
  const seeds = (process.env.SEEDS ?? '1,2,3,4,5').split(',').map(Number);
  const only = process.env.PLACES?.split(',');
  const fails: string[] = [];
  let skipped = 0;
  for (const p of DOOR_PLACES) {
    if (only && !only.includes(p.place)) continue;
    for (const seed of seeds) {
      const rs = doorSeed(p.place, p.tier, seed, p.hero);
      skipped += rs.filter((r) => r.why === 'never' || r.why === 'lost').length;
      for (const r of rs) { const f = doorFail(r); if (f) fails.push(f); }
      const worst = (wk: Walker) => { const xs = rs.filter((r) => r.walker === wk && r.secs !== null).map((r) => r.secs!); return xs.length ? Math.max(...xs) : '-'; };
      console.log(`${p.place.padEnd(11)} t${p.tier} seed ${seed} ${rs[0].cls.padEnd(11)} bot ${rs.find((r) => r.walker === 'bot')?.secs ?? '-'} s, arrow worst ${worst('arrow')} s, straight worst ${worst('straight')} s (${rs.length} walks)`);
    }
  }
  if (skipped) console.log(`(${skipped} walks skipped: the run was lost before the door opened or on the way)`);
  if (fails.length) {
    console.log(`DOOR CHECK FAIL (${fails.length})\n${fails.map((f) => '  ' + f).join('\n')}`);
    process.exit(1);
  }
  console.log('DOOR CHECK PASS');
}

if (process.argv[1]?.endsWith('doorcheck.ts')) main();
