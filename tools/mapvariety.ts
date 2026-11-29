/**
 * How much a place's runs differ from seed to seed (design, 29 Nov 2026, "Add variety to dungeon maps and packs").
 * Builds SEEDS runs (no fighting) and counts the distinct maps (room shapes along the path), room layouts, packs
 * (encounter + foe counts per room) and whole runs (route + map + layouts). Prints one block per DUNGEON.
 *
 *   npx tsx tools/mapvariety.ts                          (kiln, foundry, glarewell, coldmarrow, wrackline; seeds 1-200; tier 2)
 *   DUNGEONS=kiln SEEDS=500 TIER=4 npx tsx tools/mapvariety.ts
 */
import { World } from '../sim/world';
import type { DungeonId } from '../sim/content/dungeon';

const list = (process.env.DUNGEONS ?? 'kiln,foundry,glarewell,coldmarrow,wrackline').split(',') as DungeonId[];
const N = Number(process.env.SEEDS ?? 200);
const tier = Number(process.env.TIER ?? 2);
for (const dungeon of list) {
  const shapes = new Map<string, number>(), lays = new Set<string>(), packs = new Set<string>(), routes = new Set<string>();
  const runs = new Set<string>(), shapeKinds = new Map<string, number>(), layKinds = new Map<string, number>(), firstPack = new Set<string>();
  let rooms = 0;
  for (let seed = 1; seed <= N; seed++) {
    const w = new World({ seed, dungeon, tier, omens: [], cls: 'emberwright', halls: true });
    const m = w.halls!;
    const main = m.rooms.filter((r) => r.id !== 'door');
    const shape = main.map((r) => `${r.id}:${r.shape ?? 'round'}`).join(' ');
    shapes.set(shape, (shapes.get(shape) ?? 0) + 1);
    for (const r of main) { rooms++; shapeKinds.set(r.shape ?? 'round', (shapeKinds.get(r.shape ?? 'round') ?? 0) + 1); }
    const lay = m.layoutRooms.map(({ room, slot }) => `${m.rooms[room].id}:${w.layoutAt(slot, w.route[slot])}`).join(' ');
    lays.add(lay);
    for (const l of lay.split(' ')) { const k = l.split(':')[1]; layKinds.set(k, (layKinds.get(k) ?? 0) + 1); }
    const pk = m.packs.map((p) => { const c = new Map<string, number>(); for (const f of p.foes) c.set(f.kind, (c.get(f.kind) ?? 0) + 1); return `${p.role}=${[...c].map(([k, n]) => `${n}${k}`).join('+')}`; });
    packs.add(pk.join(' '));
    firstPack.add(pk[0]);
    routes.add(w.route.join(','));
    runs.add(`${shape}|${lay}|${pk.join(' ')}`);
  }
  const top = [...shapes].sort((a, b) => b[1] - a[1]);
  const pct = (m: Map<string, number>, of: number) => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round((100 * n) / of)}%`).join(', ');
  const layTotal = [...layKinds.values()].reduce((a, b) => a + b, 0);
  console.log(`${dungeon} t${tier}, seeds 1-${N}`);
  console.log(`  room-shape maps: ${shapes.size} distinct (most common ${Math.round((100 * top[0][1]) / N)}% of runs: ${top[0][0]})`);
  console.log(`  room shapes: ${pct(shapeKinds, rooms)}`);
  console.log(`  layouts per fight room: ${pct(layKinds, layTotal)}; ${lays.size} distinct layout sets`);
  console.log(`  routes: ${routes.size} distinct; pack line-ups: ${packs.size} distinct; first pack: ${firstPack.size} distinct`);
  console.log(`  whole runs (shapes + layouts + packs): ${runs.size} distinct of ${N}`);
}
