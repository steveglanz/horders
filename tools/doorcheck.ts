/**
 * Batch 4 step 5 (docs/design/roadmap.md): every boss door is easy to find. Plays each launch place to the moment the
 * boss door opens (the door guard and every awake pack cleared) with the matrix's average-skill bots, then hands the
 * hero to a "player" who only goes where the screen leads, and times the walk from "door opens" to the boss room.
 *
 *   npx tsx tools/doorcheck.ts                    6 launch places x 5 seeds, Lumen (the 14 Dec panel's Glarewell hero)
 *   SEEDS=1-20 PLACES=glarewell CLS=bulwark ...   any slice; WALK=straight walks straight at the door instead;
 *                                                WHERE=1 prints where a hero stood still
 *
 * The player (WALK=guide, the default) re-aims every REACT s (0.3, average skill) with up to AIM rad of error (0.35),
 * toward doorGuide(): the open door when the straight walk to it is clear (it's in plain sight), else the next turn on
 * the way (where the gold edge arrow points). WALK=straight is the 14 Dec panel's casual tester: aim at the door and
 * push, whatever is in between. Pass: every run reaches the boss room within LIMIT s (10) of the door opening.
 * Also fails a run whose hero stands still (under 20 units in 1 s) while walking: a wall snag.
 */
import { World, WorldOptions } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems } from '../sim/hero';
import { DUNGEONS, DungeonId } from '../sim/content/dungeon';
import type { ClassId } from '../sim/content/emberwright';
import { doorGuide, roomAt } from '../sim/halls';
import { toolOmens, toolRules } from './omenopt';
import { GROUP_FILL, PLACES, heroFile } from './matrix';

const env = process.env;
const range = (s: string) => s.split(',').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const seeds = range(env.SEEDS ?? '1-5');
const only = env.PLACES?.split(',');
const cls = (env.CLS ?? 'lumen') as ClassId;
const walk = env.WALK ?? 'guide';
const LIMIT = Number(env.LIMIT ?? 10), REACT = Number(env.REACT ?? 0.3), AIM = Number(env.AIM ?? 0.35);

/** A tiny seeded random, so a run's aim errors repeat. */
const rng = (seed: number) => { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 4294967296); };

interface Out { place: DungeonId; seed: number; open: number | null; walk: number | null; stall: number; room: string; shape: string; end: string }

function play(place: DungeonId, tier: number, seed: number, hero?: string): Out {
  const main = heroFile(cls, hero);
  const group = DUNGEONS[place].style === 'group';
  const rest = group ? GROUP_FILL.filter((c) => c !== cls).slice(0, 3) : [];
  const gearOf = (c: ClassId) => { const h = heroFile(c, hero); return h ? { gear: equippedItems(h), passives: h.passives } : {}; };
  const opts: WorldOptions = {
    seed, dungeon: place, tier, cls, halls: true, omens: toolOmens(tier, seed, { OMENS: 'rotate' }), rules: toolRules(tier),
    ...(main ? { gear: equippedItems(main), passives: main.passives, heroLevel: main.level, nextItemId: main.nextItemId } : {}),
    ...(group ? { party: rest.map((c, k) => ({ cls: c, name: `${c}${k + 1}`, ...gearOf(c) })) } : {}),
  };
  const w = new World(opts);
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  const rnd = rng(seed);
  let open: number | null = null, aimT = 0, aim = { x: 0, y: -1 }, stall = 0, room = '-', shape = '-';
  let last = { x: 0, y: 0, t: 0 };
  while (w.state !== 'ended' && w.time < 1500) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h); const pick = botChoose(w); w.use(0); w.choose(pick, h);
      continue;
    }
    const m = w.halls!;
    if (m.done) break;
    if (open === null) {
      const g = m.packs.find((p) => p.guard);
      if (g?.state === 'cleared' && !m.packs.some((p) => p.state === 'awake') && w.phase !== 'fight' && !w.player.relicPick) {
        open = w.time;
        const p = w.player, r = roomAt(m, p.x, p.y);
        room = r >= 0 ? m.rooms[r].id : 'corridor';
        shape = r >= 0 ? m.rooms[r].shape ?? 'round' : '-';
        last = { x: p.x, y: p.y, t: w.time };
      }
    }
    const inputs = w.heroes.map((_, i) => {
      w.use(i);
      let inp = drive[i](w);
      if (open !== null) {
        if (i !== 0) inp = { x: 0, y: 0 }; // the party waits, so only the player's walk opens the boss room
        else {
          if (w.time >= aimT) {
            const p = w.player;
            const to = walk === 'straight' ? m.door : doorGuide(m, p.x, p.y);
            const a = Math.atan2(to.y - p.y, to.x - p.x) + (rnd() * 2 - 1) * AIM;
            aim = { x: Math.cos(a), y: Math.sin(a) };
            aimT = w.time + REACT;
          }
          inp = { x: aim.x, y: aim.y };
        }
      }
      w.use(0);
      return inp;
    });
    w.step(inputs.length === 1 ? inputs[0] : inputs);
    // The check is about the walk, not the fights: before the door opens no hero can fall (heroes at full health).
    if (open === null && w.state !== 'ended') for (let i = 0; i < w.heroes.length; i++) { w.use(i); if (w.player.hp > 0) w.player.hp = w.player.maxHp; w.use(0); }
    if (open !== null && w.time - last.t >= 1) {
      const p = w.player;
      if (Math.hypot(p.x - last.x, p.y - last.y) < 20 && !m.done) { stall++; if (env.WHERE) console.log(`  stood at ${Math.round(p.x - m.door.x)},${Math.round(p.y - m.door.y)} from the door, in ${(() => { const r = roomAt(m, p.x, p.y); return r >= 0 ? m.rooms[r].id + ' ' + (m.rooms[r].shape ?? 'round') : 'a corridor'; })()}`); }
      last = { x: p.x, y: p.y, t: w.time };
    }
    if (open !== null && w.time - open > 60) break;
  }
  const done = w.halls?.done ?? false;
  return { place, seed, open, walk: open !== null && done ? w.time - open : null, stall, room, shape, end: done ? 'boss' : w.state === 'ended' ? (w.summary().victory ? 'won' : 'lost') : 'stuck' };
}

const fails: string[] = [];
const rows: string[] = [];
for (const p of PLACES) {
  if (only && !only.includes(p.place)) continue;
  for (const seed of seeds) {
    const r = play(p.place, p.tier, seed, p.hero);
    const line = `${p.place} t${p.tier} seed ${seed}: ${r.open === null ? `door never opened (${r.end})` : `open at ${r.open.toFixed(0)} s in ${r.room} (${r.shape}), door to boss ${r.walk === null ? 'NOT REACHED' : r.walk.toFixed(1) + ' s'}${r.stall ? `, stood still ${r.stall} s` : ''}`}`;
    rows.push(line);
    console.log(line);
    // A run the bots lost before the door opened says nothing about the door; it's listed, not failed.
    if (r.open === null) continue;
    if (r.walk === null || r.walk > LIMIT) fails.push(line);
    else if (r.stall) fails.push(line + ' (wall snag)');
  }
}
console.log(fails.length ? `\nDoor check (${walk}): FAIL\n${fails.map((f) => '- ' + f).join('\n')}` : `\nDoor check (${walk}): pass, ${rows.length} runs, every open door reached within ${LIMIT} s`);
if (fails.length) process.exit(1);
