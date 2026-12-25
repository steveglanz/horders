/**
 * Phase 18 Halls H1: the greybox Kiln map in 3D (design spec /mnt/project-files/horders/design/halls/h1-prototype-spec.md,
 * visuals' kit plan https://claude.ai/artifact/6i5Tz2eWZ7CAu5FMxAR5iV). Plain shapes in the Kiln's colours: floors for the
 * rooms and corridors, walls round them, the boss door, and a faint red ring under each sleeping pack. The H2 kit
 * (arches, dressing, room life) replaces these once Steve has played H1.
 *
 * Walls follow the plan's facing rule. The camera always looks north from about 49 degrees, so a wall on the near (south)
 * side of the floor h tall hides about 0.88 h of floor behind it: far walls stand 3 units, east and west walls 1.6, and
 * near walls are a 0.35 ledge, blended by which way each piece faces.
 *
 * Only what is near the hero is drawn (each room and each corridor is its own group, hidden when off screen), so a frame
 * costs about what today's one room does. The map is built once, in world units times S, with no per-room scaling.
 */
import * as THREE from 'three';
import { roomGap, type HallsMap } from '../../sim/halls';
import { LANDMARK, SOLID, VENT_FADE, ventFade, landmarkDressing, landmarkMesh, solidMesh } from './landmarks';
import { wallSpot } from './landmarkplace';
import { withEmberCracks } from './kilncracks';
import { seeThrough } from './seethrough';
import { SIM } from './simconsts';
import { GATE_H, buildBossDoor, gateParts } from './bossdoor';
import { grateState, hallsGrates, liftedOf, lockOf } from '../hallsgrates';
import { heatFloorCanvas } from '../heatlook';
import type { HeatId } from '../../sim/content/heat';
import { PUFF_PX, puffFade, puffSize, puffTex } from './puffs';
import { pixelSkin } from './solidgeo';
import { MOVING, PROP_SCALE, THEMES, Theme, ThemeId, propMotion, themeOf, themeProp, themeSpots, themeTileCanvas } from './hallsthemes';
import { BRICK_REPEAT, DRESS, FLOOR_REPEAT, GLOW, KILN_FLOOR, PLACE_LOOK, Placed, Shaft, kilnBrickCanvas, kilnCopingCanvas, kilnDressing, nearestTex, pixelFloorCanvas, pixelWoodCanvas, stoneMasked, TEXEL, worldMapped } from './kilnroom';
import { Loop, corridorEnds, inCorridor, inLoop, inRoom, roomLoops, roomPieces } from '../hallsshape';

/** Floor tiles: the room's 0.62-unit firebrick tiles (renderer.ts buildRoom), drawn into one repeating texture. */
const TILE = 0.62;
const WALL_T = 0.22;
const FAR_H = 3, SIDE_H = 1.6, NEAR_H = 0.35;

/** A wall piece's height from the z part of its outward normal (+z faces the camera). */
export function wallHeight(nz: number): number {
  if (nz <= -0.3) return FAR_H;
  if (nz <= 0.1) return FAR_H + ((nz + 0.3) / 0.4) * (SIDE_H - FAR_H);
  if (nz <= 0.5) return SIDE_H + ((nz - 0.1) / 0.4) * (NEAR_H - SIDE_H);
  return NEAR_H;
}

/**
 * Batch 16 step 5zzzzzk (24 Dec panel: "hero drawn standing on the wall"): a wall as low as NEAR_H is a kerb, `wall` tall with
 * a `cap` on it that hangs over the outer side only. (It stood 0.35 with a 0.24 cap reaching in over the floor, and hid a
 * hero's feet up to 38 world units from it.)
 */
export const KERB = { wall: 0.14, cap: 0.1 };
/** The dark beyond the walls lies this far over the floor, so a mark that reaches past the edge is cut off there; the walls' line hides the cut. */
const BEYOND = 0.07;

/** One wall piece: centre (world units), length (world units), outward normal (world x, y), and whether it rings an island. */
export interface WallPiece { x: number; y: number; len: number; nx: number; ny: number; island?: boolean }

/** Each map's room outlines, worked out once (client/hallsshape.ts). */
const LOOPS = new WeakMap<HallsMap, Loop[][]>();
const loopsOf = (m: HallsMap): Loop[][] => LOOPS.get(m) ?? LOOPS.set(m, m.rooms.map(roomLoops)).get(m)!;

/** The Ring room's island is a low plinth (camera rule, agreed with design 25 Nov): it may hide no more than a body. */
const HEARTH_H = 0.5;

/**
 * The back ledge (HD-2D step 5; the Kiln, the Foundry, the Glarewell, the Coldmarrow and the Wrackline): far wall pieces (outward normal z at most `ny`) become a `low` wall
 * with a walk `d` deep behind it and the rest of the wall set back; a piece keeps it only if the set-back wall stands at
 * least `minUpper` over the walk. One far piece per room is a stair of `steps` steps instead. 3D units.
 */
export const LEDGE = { ny: -0.45, low: 0.95, d: 0.7, minUpper: 0.5, steps: 4 };

/**
 * The map's walls as straight pieces about 70 world units long: each room's outline, leaving a gap where a corridor
 * meets it (and the door alcove's north side, where the boss door stands), and both sides of each corridor between the
 * rooms. Any room shape works: the outline is HallsRoom.edge, or the room's circle when there is none.
 */
export function hallsWalls(m: HallsMap, corridor: number, doorRoom: number): { room: number; corridor: number; p: WallPiece }[] {
  const out: { room: number; corridor: number; p: WallPiece }[] = [];
  const hw = corridor / 2, loops = loopsOf(m);
  m.rooms.forEach((_, i) => {
    // The door alcove: the boss door spans it across its middle, so only its south half gets a rim (a low near ledge),
    // leaving the corridor's mouth open. Its north half lies behind the door.
    const half = i === doorRoom;
    for (const p of roomPieces(m, i, hw)) {
      if (half && !p.island && p.ny <= 0.05) continue;
      out.push({ room: i, corridor: -1, p: { x: p.x, y: p.y, len: p.len * 1.04, nx: p.nx, ny: p.ny, island: p.island } });
    }
  });
  m.corridors.forEach((c, ci) => {
    const { x1, y1, x2, y2 } = corridorEnds(m, c);
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    for (const s of [1, -1]) {
      const nx = -uy * s, ny = ux * s, sx = x1 + nx * hw, sy = y1 + ny * hw;
      // Where this side leaves room a's outline and enters room b's, marching out from each centre.
      let t0 = 0; while (t0 < L && inLoop(loops[c.a][0], sx + ux * t0, sy + uy * t0)) t0 += 4;
      let t1 = L; while (t1 > t0 && inLoop(loops[c.b][0], sx + ux * t1, sy + uy * t1)) t1 -= 4;
      if (t1 - t0 < 8) continue;
      const n = Math.max(1, Math.round((t1 - t0) / 70)), step = (t1 - t0) / n;
      for (let k = 0; k < n; k++) {
        const t = t0 + (k + 0.5) * step;
        out.push({ room: -1, corridor: ci, p: { x: sx + ux * t, y: sy + uy * t, len: step * 1.02, nx, ny } });
      }
    }
  });
  return out;
}

function tileCanvas(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const k = c.getContext('2d')!;
  k.fillStyle = '#140906'; k.fillRect(0, 0, 128, 128);
  const base = new THREE.Color(color);
  // Two rows of two tiles, the second row offset by half a tile, as the room's floor lays them.
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let row = 0; row < 2; row++) for (let i = -1; i < 2; i++) {
    const x = i * 64 + (row % 2) * 32, y = row * 64;
    const l = 0.8 + r() * 0.28;
    k.fillStyle = `#${base.clone().multiplyScalar(l).getHexString()}`;
    k.fillRect(x + 3, y + 3, 58, 58);
    k.fillStyle = 'rgba(255,200,160,0.06)'; k.fillRect(x + 3, y + 3, 58, 4);
    k.fillStyle = 'rgba(0,0,0,0.22)'; k.fillRect(x + 3, y + 55, 58, 6);
  }
  for (let i = 0; i < 500; i++) { k.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.2})`; k.fillRect(r() * 128, r() * 128, 2, 2); }
  return c;
}

/** Whether (x, y) is on the map's floor: in a room (off its islands), or within half a corridor's width of its centre line. */
export function onFloor(m: HallsMap, corridor: number, x: number, y: number): boolean {
  const loops = loopsOf(m);
  for (let i = 0; i < m.rooms.length; i++) {
    const r = m.rooms[i];
    if ((x - r.x) ** 2 + (y - r.y) ** 2 <= r.r * r.r && inRoom(loops[i], x, y)) return true;
  }
  const hw = corridor / 2;
  for (let ci = 0; ci < m.corridors.length; ci++) if (inCorridor(m, ci, hw, x, y)) return true;
  return false;
}

/**
 * How tall a wall piece may stand so that it hides no floor behind it, in 3D units: the camera looks north, so a wall h
 * tall hides about 0.88 h of whatever lies north of it. A room's far wall can have another room's floor just beyond it
 * (template A: R1's north rim is 100 world units from R3's floor), so it walks north from the piece's middle and both
 * ends to the nearest floor and stays low enough to leave it in sight.
 */
export function clearance(m: HallsMap, corridor: number, p: WallPiece, S: number): number {
  const tx = -p.ny, ty = p.nx;
  let best = Infinity;
  for (const k of [-0.5, 0, 0.5]) {
    const x = p.x + tx * p.len * k + p.nx * 16, y = p.y + ty * p.len * k + p.ny * 16;
    for (let d = 8; d < 280; d += 8) if (onFloor(m, corridor, x, y - d)) { best = Math.min(best, d); break; }
  }
  return best === Infinity ? Infinity : ((best - 12) * S) / 0.88;
}

/** One texel of floorCut in world units: under half of what the walls cover either side of the cut. */
const CUT_TEXEL = 0.1;
/** The map from above, white with its floor (grown by `grow`, to the middle of the walls) in black; `w` x `d` room units round (cx, cy), `S` world units each. */
function floorCut(m: HallsMap, corridor: number, cx: number, cy: number, w: number, d: number, grow: number, S: number): THREE.CanvasTexture {
  // The cut's edge lies under the middle of a wall (WALL_T across), so a texel of CUT_TEXEL is fine enough. Batch 19 step 1a
  // (cold start): it was always 2048 long, and uploading that was ~65 ms of the Kiln's go tap at 4x CPU, now ~20.
  const N = Math.min(2048, Math.ceil((Math.max(w, d) * S) / CUT_TEXEL)), c = document.createElement('canvas'), f = N / Math.max(w, d);
  c.width = Math.round(w * f); c.height = Math.round(d * f);
  const k = c.getContext('2d')!;
  k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height);
  k.setTransform(f, 0, 0, f, (w / 2 - cx) * f, (d / 2 - cy) * f);
  k.fillStyle = k.strokeStyle = '#000'; k.lineJoin = 'round'; k.lineWidth = 2 * grow;
  // Outlines only: an island is a plinth on the floor, not the dark beyond.
  for (const [l] of loopsOf(m)) { k.beginPath(); for (let i = 0; i < l.length; i += 2) k.lineTo(l[i], l[i + 1]); k.closePath(); k.fill(); k.stroke(); }
  k.lineWidth = corridor + 2 * grow; k.lineCap = 'butt';
  for (const q of m.corridors) { const { x1, y1, x2, y2 } = corridorEnds(m, q); k.beginPath(); k.moveTo(x1, y1); k.lineTo(x2, y2); k.stroke(); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}

/** Sets a floor geometry's uvs from its world position, so every room and corridor shares one seamless tiling. */
function worldUv(g: THREE.BufferGeometry, repeat = 2 * TILE): void {
  const p = g.attributes.position as THREE.BufferAttribute, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / repeat; uv[i * 2 + 1] = p.getZ(i) / repeat; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export interface HallsView {
  group: THREE.Group;
  /** Each frame: hide what is off screen around the camera's ground point, set the door and the pack rings. */
  update(m: HallsMap, cx: number, cz: number, heroX: number, heroY: number, t: number): void;
  /** Draw calls the map can add at most (the stats check). */
  pieces: number;
  /** Room i's theme (H2d): the renderer colours the two room lights by it. */
  theme(i: number): Theme;
}

export function buildHalls3d(m: HallsMap, o: { S: number; floor: number; tile: string; ground: string; corridorWall?: string; lensDais?: boolean; ledge?: boolean; kiln?: boolean; place?: string; heat?: HeatId | ''; saver: boolean; bad: THREE.Color; corridor: number; doorRoom: number }): HallsView {
  const { S, floor: FLOOR } = o;
  const group = new THREE.Group();
  // The Kiln, round 4 (kilnroom.ts): pixel flagstones on the heroes' texel, crisp (nearest), one repeat per 8 tiles.
  // Step 6 (11 Dec art direction): the other places get the same pixel floors and textured walls in their own ramps.
  const look = o.kiln ? undefined : o.place ? PLACE_LOOK[o.place] : undefined, grid = !!o.kiln || !!look;
  const paint = (c: string, cracked?: boolean) => (o.kiln ? pixelFloorCanvas(c, cracked, KILN_FLOOR) : look ? pixelFloorCanvas(c, cracked, look.floor, look.shift, look.pattern) : tileCanvas(c));
  const pixel = (t: THREE.Texture) => { if (grid) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } };
  const uvAt = (g: THREE.BufferGeometry) => worldUv(g, grid ? FLOOR_REPEAT : 2 * TILE);
  // Variety V4: this delve's Heat marks the floors (client/heatlook.ts), in the textures themselves: no extra draw.
  const tex = new THREE.CanvasTexture(heatFloorCanvas(paint(o.tile), o.heat));
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; pixel(tex);
  const floorMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.02 });
  // Batch 6 fix step 7c: the Kiln's floors carry ember light through cracks (kilncracks.ts), in the shader: no extra draw.
  const cracked = <M extends THREE.MeshStandardMaterial>(m: M) => (o.kiln ? withEmberCracks(m) : m);
  cracked(floorMat);
  // Walls are white here and coloured per instance: the corridors keep the Kiln's brick, rooms take their theme's.
  const wallMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });
  const CORRIDOR_WALL = o.corridorWall ?? '#9a5a44';
  const themes = m.rooms.map((_, i) => themeOf(m, i));
  const themeFloor = new Map<ThemeId, THREE.MeshStandardMaterial>();
  /** Quay floors' textures, drifting slowly (roomLife). */
  const waterTex: THREE.Texture[] = [];
  const floorFor = (th: Theme) => {
    let f = themeFloor.get(th.id);
    if (!f) {
      const t = new THREE.CanvasTexture(heatFloorCanvas(themeTileCanvas(th, paint), o.heat)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; pixel(t);
      f = new THREE.MeshStandardMaterial({ map: t, roughness: th.water ? 0.55 : th.id === 'cooling' ? 0.7 : 0.9, metalness: 0.02 }); cracked(f); themeFloor.set(th.id, f);
      if (th.water) waterTex.push(t);
    }
    return f;
  };
  const capMat = new THREE.MeshStandardMaterial({ color: '#4a3a34', roughness: 0.8 });
  // Round 4: walls and their thick stone caps in pixel brick, sampled in world space (one texel size on every box).
  // PR4 (11 Dec art direction): the brick is drawn in the clay ramp and the caps are sand-stone coping, so the texture
  // carries the colour; each room's wall colour only tints it a little (kilnTint).
  if (o.kiln) { worldMapped(wallMat, nearestTex(kilnBrickCanvas()), BRICK_REPEAT); worldMapped(capMat, nearestTex(kilnCopingCanvas()), BRICK_REPEAT); capMat.color.set('#dcd2c8'); }
  if (look) { worldMapped(wallMat, nearestTex(look.wall()), BRICK_REPEAT); worldMapped(capMat, nearestTex(look.cap()), BRICK_REPEAT); capMat.color.set('#d8d8d8'); }
  // Batch 16 step 5zzzzs (veteran, 5zzzzm panel: a side wall of the Kiln's hard room over your hero and the mark they
  // stand in): the walls open the same window as the rest of the scenery (seethrough.ts), at no extra draw.
  seeThrough(wallMat); seeThrough(capMat);
  /** Kiln walls: a theme's wall colour, brought to full brightness and mostly white, tints the clay brick texture. */
  const WHITE = new THREE.Color(1, 1, 1);
  const kilnTint = (c: THREE.Color) => { const m = Math.max(c.r, c.g, c.b, 1e-3); return c.multiplyScalar(1 / m).lerp(WHITE, 0.7).multiplyScalar(0.92); };
  /** Round 4's chunky WoW caps: thicker, with more overhang. */
  const CAP = o.kiln ? { h: 0.24, over: 0.3, walk: 0.18, walkOver: 0.16 } : { h: 0.08, over: 0.08, walk: 0.08, walkOver: 0.04 };
  // Islands (the Cross's corner pillars, the Ring's middle) are dark stone plinths in every dungeon, with no glow:
  // glow means lava (design, 25 Nov: the old coal hearth broke that rule and hid the Glarewell's lens).
  // Batch 18 step 3: laid in the place's own wall stone, darkened, so the top is not one blank disc (the Flue's is soot black already: lighter, or it reads as a pit).
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#3e3836', roughness: 0.85 });
  const plinthTex = look ? look.wall : o.kiln ? kilnBrickCanvas : undefined;
  if (plinthTex) { worldMapped(plinthMat, nearestTex(plinthTex()), BRICK_REPEAT); plinthMat.color.set(o.place === 'flue' ? '#c4b8b0' : '#6a6460'); }
  const lensMat = new THREE.MeshBasicMaterial({ color: '#f4e2b0' });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#b8904a', roughness: 0.3, metalness: 0.9 });
  const box = new THREE.BoxGeometry(1, 1, 1);

  // Each room and each corridor is a chunk: its floor, its walls and their caps, and a bound for the on-screen check.
  type Chunk = { g: THREE.Group; x: number; z: number; r: number };
  const chunks: Chunk[] = [];
  const roomChunk = m.rooms.map((r) => { const g = new THREE.Group(); group.add(g); const c = { g, x: r.x * S, z: r.y * S, r: r.r * S + 0.4 }; chunks.push(c); return c; });
  const corChunk = m.corridors.map((c) => {
    const { x1, y1, x2, y2 } = corridorEnds(m, c);
    const g = new THREE.Group(); group.add(g);
    const ch = { g, x: ((x1 + x2) / 2) * S, z: ((y1 + y2) / 2) * S, r: (Math.hypot(x2 - x1, y2 - y1) / 2) * S + 0.4 };
    chunks.push(ch); return ch;
  });

  // Floors. Corridors sit a hair under the rooms, so where they overlap the room wins without flicker.
  loopsOf(m).forEach((loops, i) => {
    // The outline as a flat shape (islands as holes), laid on the floor: shape y is minus world y, so after the turn
    // onto the ground it lands at +z = world y.
    const pts = (l: Loop) => { const v: THREE.Vector2[] = []; for (let k = 0; k < l.length; k += 2) v.push(new THREE.Vector2(l[k] * S, -l[k + 1] * S)); return v; };
    const shape = new THREE.Shape(pts(loops[0]));
    for (let k = 1; k < loops.length; k++) shape.holes.push(new THREE.Path(pts(loops[k])));
    const g = new THREE.ShapeGeometry(shape, 4); g.rotateX(-Math.PI / 2); g.translate(0, FLOOR, 0); uvAt(g);
    const mesh = new THREE.Mesh(g, floorFor(themes[i])); mesh.receiveShadow = true; roomChunk[i].g.add(mesh);
    // Islands: a stone top level with the plinth's low wall, so the corridor floor that runs under it never shows,
    // and it reads as something shots can't cross.
    for (let k = 1; k < loops.length; k++) {
      const hg = new THREE.ShapeGeometry(new THREE.Shape(pts(loops[k])), 4); hg.rotateX(-Math.PI / 2); hg.translate(0, FLOOR + HEARTH_H + 0.002, 0); uvAt(hg);
      roomChunk[i].g.add(new THREE.Mesh(hg, plinthMat));
      // The Glarewell's Ring room: its light sits in the middle of the island, so the plinth carries the lens (a brass
      // rim round a pale gold disc), and you can see where the light is from above.
      if (o.lensDais && loops[k].length > 16) {
        let cx = 0, cy = 0; const n = loops[k].length / 2;
        for (let q = 0; q < loops[k].length; q += 2) { cx += loops[k][q]; cy += loops[k][q + 1]; }
        cx /= n; cy /= n;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 28), lensMat); disc.rotation.x = -Math.PI / 2; disc.position.set(cx * S, FLOOR + HEARTH_H + 0.01, cy * S);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 28), brassMat); rim.rotation.x = -Math.PI / 2; rim.position.set(cx * S, FLOOR + HEARTH_H + 0.03, cy * S);
        roomChunk[i].g.add(disc, rim);
      }
    }
  });
  m.corridors.forEach((c, i) => {
    const { x1, y1, x2, y2 } = corridorEnds(m, c), L = Math.hypot(x2 - x1, y2 - y1);
    const g = new THREE.PlaneGeometry(L * S, o.corridor * S); g.rotateX(-Math.PI / 2); g.rotateY(-Math.atan2(y2 - y1, x2 - x1));
    g.translate(((x1 + x2) / 2) * S, FLOOR - 0.004, ((y1 + y2) / 2) * S); uvAt(g);
    const mesh = new THREE.Mesh(g, floorMat); mesh.receiveShadow = true; corChunk[i].g.add(mesh);
  });

  // The dark beyond the walls, level with the floor, over the whole map.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const r of m.rooms) { x0 = Math.min(x0, r.x - r.r); x1 = Math.max(x1, r.x + r.r); y0 = Math.min(y0, r.y - r.r); y1 = Math.max(y1, r.y + r.r); }
  const gw = (x1 - x0) * S + 40, gd = (y1 - y0) * S + 40;
  // Step 5zzzzzk (veteran: "marks and fire drawn over the pit"): it lies just over the marks' own height, cut away where
  // there is floor (floorCut), so whatever is drawn on the floor ends at the wall. Same one draw.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), new THREE.MeshStandardMaterial({ color: o.ground, roughness: 1, alphaMap: floorCut(m, o.corridor, ((x0 + x1) / 2), (y0 + y1) / 2, gw / S, gd / S, (WALL_T / 2) / S, S), alphaTest: 0.5 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(((x0 + x1) / 2) * S, FLOOR + BEYOND, ((y0 + y1) / 2) * S); ground.receiveShadow = true; group.add(ground);

  // Walls: one instanced batch of bricks and one of caps per chunk.
  const pieces = hallsWalls(m, o.corridor, o.doorRoom);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  let seed = 11;
  const sr = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const byChunk = new Map<Chunk, { p: WallPiece; room: number }[]>();
  const chunkWall = new Map<Chunk, string>();
  for (const w of pieces) {
    const ch = w.room >= 0 ? roomChunk[w.room] : corChunk[w.corridor];
    (byChunk.get(ch) ?? byChunk.set(ch, []).get(ch)!).push({ p: w.p, room: w.room });
    chunkWall.set(ch, w.room >= 0 ? themes[w.room].wall : CORRIDOR_WALL);
  }
  // Asked up to four times a piece, and each asks the map's floor up to a hundred times, so each piece's height is kept.
  const heights = new Map<WallPiece, number>();
  const heightOf = (p: WallPiece) => {
    let h = heights.get(p);
    if (h === undefined) heights.set(p, (h = p.island ? HEARTH_H : Math.max(NEAR_H, Math.min(wallHeight(p.ny), clearance(m, o.corridor, p, S)))));
    return h;
  };
  // HD-2D step 5 (Kiln verticality): a room's tall far wall becomes a back ledge, a low wall with a stone walk on top and
  // the rest of the wall set back behind it, and one far piece per room is a stair up onto the walk. The walk lies
  // outside the floor (behind the wall line), so nothing in the fight stands on it or behind it, and the sim stays flat.
  // The set-back wall stands LEDGE.d/0.88 lower, so it hides no more of the floor beyond than the old wall did.
  const ledgeOf = (p: WallPiece, room: number) => {
    if (!o.ledge || room < 0 || room === o.doorRoom || p.island || p.ny > LEDGE.ny) return null;
    const top = heightOf(p) - LEDGE.d / 0.88;
    return top >= LEDGE.low + LEDGE.minUpper ? top : null;
  };
  const stairAt = new Set<WallPiece>();
  if (o.ledge) m.rooms.forEach((_, i) => {
    if (i === o.doorRoom) return;
    // The far piece that faces the camera most squarely, not one with a prop in front of it.
    const props = themeSpots(m, i, o.corridor / 2, o.doorRoom);
    let best: WallPiece | null = null;
    for (const w of pieces) {
      if (w.room !== i || ledgeOf(w.p, i) === null) continue;
      if (props.some((q) => Math.hypot(q.x - w.p.x, q.y - w.p.y) < w.p.len * 1.2)) continue;
      if (!best || w.p.ny < best.ny) best = w.p;
    }
    if (best) stairAt.add(best);
  });
  for (const [ch, list] of byChunk) {
    const wallCol = new THREE.Color(chunkWall.get(ch) ?? CORRIDOR_WALL); if (grid) kilnTint(wallCol);
    const n = list.reduce((a, w) => a + (ledgeOf(w.p, w.room) === null ? 1 : stairAt.has(w.p) ? 1 + LEDGE.steps : 2), 0);
    const walls = new THREE.InstancedMesh(box, wallMat, n), caps = new THREE.InstancedMesh(box, capMat, n);
    let nw = 0, nc = 0;
    // Along the rim: local x runs along the wall (the tangent), so it turns by the normal's angle; `out` is how far
    // outward (world units of 3D) the box's middle sits from the wall line.
    const put = (mesh: THREE.InstancedMesh, k: number, p: WallPiece, out: number, y0: number, h: number, len: number, depth: number) => {
      e.set(0, -Math.atan2(p.ny, p.nx) + Math.PI / 2, 0); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(p.x * S + p.nx * out, FLOOR + y0 + h / 2, p.y * S + p.ny * out), q, new THREE.Vector3(len, h, depth)); mesh.setMatrixAt(k, m4);
    };
    const capCol = (k: number, l: number) => { col.setScalar(l); caps.setColorAt(k, col); };
    list.forEach(({ p, room }) => {
      const len = p.len * S, top = ledgeOf(p, room);
      const shade = 0.82 + sr() * 0.22;
      if (top === null) {
        // Islands stand HEARTH_H all round (low enough by design, so the clearance cap would only make them uneven).
        const h = heightOf(p);
        if (h === NEAR_H && !p.island) {
          put(walls, nw, p, WALL_T / 2, 0, KERB.wall, len, WALL_T); col.copy(wallCol).multiplyScalar(shade); walls.setColorAt(nw++, col);
          put(caps, nc, p, (WALL_T + CAP.over / 2) / 2, KERB.wall, KERB.cap, len * 1.02, WALL_T + CAP.over / 2); capCol(nc++, 1);
          return;
        }
        put(walls, nw, p, WALL_T / 2, 0, h, len, WALL_T); col.copy(wallCol).multiplyScalar(shade); walls.setColorAt(nw++, col);
        put(caps, nc, p, WALL_T / 2, h, CAP.h, len * 1.02, WALL_T + CAP.over); capCol(nc++, 1);
        return;
      }
      const deep = WALL_T + LEDGE.d, r = m.rooms[room].r * S;
      // The set-back wall, a little darker (it stands in the ledge's shade), its length grown with the larger radius.
      put(walls, nw, p, LEDGE.d + WALL_T / 2, LEDGE.low, top - LEDGE.low, len * (1 + LEDGE.d / r), WALL_T);
      col.copy(wallCol).multiplyScalar(shade * 0.78); walls.setColorAt(nw++, col);
      put(caps, nc, p, LEDGE.d + WALL_T / 2, top, CAP.h, len * (1 + LEDGE.d / r) * 1.02, WALL_T + CAP.over); capCol(nc++, 1);
      if (stairAt.has(p)) {
        // The stair climbs straight north from the floor's edge onto the walk: each step runs from its own front back to
        // the set-back wall, so the treads show as bands from this camera. Lighter stone than the walk's edge.
        const dd = deep / LEDGE.steps;
        for (let k = 0; k < LEDGE.steps; k++) {
          const h = (LEDGE.low * (k + 1)) / LEDGE.steps, d = deep - k * dd;
          put(caps, nc, p, k * dd + d / 2, 0, h + 0.08, len * 1.02, d); capCol(nc++, 1.5 - k * 0.08);
        }
        return;
      }
      // The low front wall and the walk on top of it.
      put(walls, nw, p, WALL_T / 2, 0, LEDGE.low, len, WALL_T); col.copy(wallCol).multiplyScalar(shade); walls.setColorAt(nw++, col);
      put(caps, nc, p, deep / 2, LEDGE.low, CAP.walk, len * 1.04, deep + CAP.walkOver); capCol(nc++, 1.15);
    });
    walls.count = nw; caps.count = nc;
    walls.castShadow = !o.saver && true; walls.receiveShadow = true; caps.receiveShadow = true;
    ch.g.add(walls, caps);
  }

  // The Kiln, round 4 (kilnroom.ts): a working pottery. On each room's back ledge, drying racks and one firing mouth
  // with fire and smoke; iron sconces with flickering flames and dim light pools; clay bins and kiln wood at the side
  // walls; two glowing cracks in the floor; a breathing light shaft from a high vent; chunky timber posts with iron
  // bands at every third wall joint. Every piece is batched for the whole map (a fixed handful of draws), not per room.
  let dressTick: ((t: number, hx?: number, hz?: number) => void) | null = null;
  if (o.kiln) {
    const face = (nx: number, ny: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-nx, -ny), 0));
    const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const lit: Placed[] = [], glow: Placed[] = [], puffs: THREE.Vector3[] = [], shafts: Shaft[] = [];
    const posts: THREE.Matrix4[] = [], bands: THREE.Matrix4[] = [];
    /** A light pool: `r` its radius, on a wall (q faces out) or flat on the floor. */
    const pool = (pos: THREE.Vector3, q: THREE.Quaternion, r: number, ph: number, sp: number) => glow.push({ pos, q, kind: GLOW.pool, w: r * 2, h: r * 2, ph, sp, gain: 0.38 });
    m.rooms.forEach((rm, i) => {
      const mine = pieces.filter((w) => w.room === i && !w.p.island);
      const far = mine.filter((w) => ledgeOf(w.p, i) !== null && !stairAt.has(w.p));
      // The firing mouth: on the back ledge's piece that faces the camera most squarely.
      let mouthP: WallPiece | null = null;
      for (const w of far) if (w.p.len * S > 0.7 && (!mouthP || Math.abs(w.p.nx) < Math.abs(mouthP.nx))) mouthP = w.p;
      // A point `out` units outward from the wall line, `y` over the floor, `along` world units along the wall.
      const at = (p: WallPiece, out: number, y: number, along = 0) => { const tx = -p.ny, ty = p.nx; return new THREE.Vector3((p.x + tx * along) * S + p.nx * out, FLOOR + y, (p.y + ty * along) * S + p.ny * out); };
      let n = 0;
      const sconceAt = (p: WallPiece, out: number, y: number) => {
        const q = face(p.nx, p.ny), ph = n * 2.3 + i, sp = 7 + (n % 3) * 2;
        lit.push({ pos: at(p, out - 0.02, y), q, kind: DRESS.sconce });
        glow.push({ pos: at(p, out - 0.07, y + 0.36), q, kind: GLOW.flame, ph, sp, k: 1.1, gain: 1.6 });
        pool(at(p, out - 0.03, y + 0.55), q, 0.85, ph, sp);
        n++;
      };
      far.forEach((w, k) => {
        const p = w.p, out = LEDGE.d - 0.02, y = LEDGE.low + 0.02, q = face(p.nx, p.ny), len = p.len * S;
        if (p === mouthP) {
          lit.push({ pos: at(p, out, y), q, kind: DRESS.mouth, k: 1.25 });
          glow.push({ pos: at(p, out - 0.03, y), q, kind: GLOW.fire, ph: i, sp: 3, k: 1.25, gain: 1.6 });
          pool(at(p, -0.6, 0.03), flatQ, 1.7, i, 3);
          puffs.push(at(p, out - 0.2, y + 0.85));
          return;
        }
        if (len > 0.6 && k % 3 !== 1) lit.push({ pos: at(p, out, y), q, kind: DRESS.rack0 + (k % 3), flip: k % 2 === 1, k: Math.min(1.25, (len * 0.92) / 1.1) });
        if (k % 3 === 1) { sconceAt(p, out, y + 1.1); lit.push({ pos: at(p, out, y), q, kind: DRESS.bin, k: 1.1 }); }
      });
      // Side walls: a sconce on every third tall piece (with a pool on the floor below), clay bins and kiln wood between.
      mine.filter((w) => ledgeOf(w.p, i) === null && Math.abs(w.p.nx) > 0.55 && w.p.ny < 0.35).forEach((w, k) => {
        const p = w.p, h = heightOf(p);
        if (k % 3 === 0 && h > 1.4) { sconceAt(p, 0, Math.min(h - 0.45, 1.5)); pool(at(p, -0.7, 0.03), flatQ, 1.0, n * 2.3, 8); }
        else lit.push({ pos: at(p, -0.12, 0), q: face(p.nx, p.ny), kind: k % 4 === 1 ? DRESS.bin : DRESS.wood, k: 1.2 });
      });
      // (The two small glowing crack sprites per room went in batch 6 fix 7c: the floor itself now has ember cracks.)
      // Heavy timber: a thick post with an iron band at every third joint of the far and side walls.
      mine.filter((w) => w.p.ny < 0.35).forEach((w, kk) => {
        if (kk % 3 !== 0) return;
        const p = w.p, ledge = ledgeOf(p, i), foot = ledge !== null ? LEDGE.low : 0, h = (ledge ?? heightOf(p)) + 0.25, out = ledge !== null ? LEDGE.d : 0;
        const q = face(p.nx, p.ny), base = at(p, out - 0.12, 0, (p.len / 2) * 0.99);
        posts.push(new THREE.Matrix4().compose(base.clone().setY(FLOOR + foot + (h - foot) / 2), q, new THREE.Vector3(0.4, h - foot, 0.4)));
        bands.push(new THREE.Matrix4().compose(base.clone().setY(FLOOR + h * 0.72), q, new THREE.Vector3(0.46, 0.1, 0.46)));
      });
      if (i !== o.doorRoom) shafts.push({ top: new THREE.Vector3((rm.x - rm.r * 0.25) * S, FLOOR + 5.2, (rm.y - rm.r * 0.75) * S), yaw: 0.35, h: 6.2, w: 1.5 });
    });
    if (posts.length) {
      const wood = worldMapped(new THREE.MeshStandardMaterial({ color: '#d8b898', roughness: 0.9 }), nearestTex(pixelWoodCanvas()), 32 * 0.024);
      const pm = new THREE.InstancedMesh(box, wood, posts.length); posts.forEach((mm, k) => pm.setMatrixAt(k, mm)); pm.castShadow = !o.saver; pm.receiveShadow = true; pm.frustumCulled = false;
      const bm = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#3a3a44', roughness: 0.4, metalness: 0.7 }), bands.length); bands.forEach((mm, k) => bm.setMatrixAt(k, mm)); bm.frustumCulled = false;
      group.add(pm, bm);
    }
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const r of m.rooms) { a0 = Math.min(a0, r.x - r.r); a1 = Math.max(a1, r.x + r.r); b0 = Math.min(b0, r.y - r.r); b1 = Math.max(b1, r.y + r.r); }
    const d = kilnDressing({ lit, glow, puffs, shafts, saver: o.saver, bounds: { w: (a1 - a0) * S + 10, d: (b1 - b0) * S + 10, cx: ((a0 + a1) / 2) * S, cz: ((b0 + b1) / 2) * S, y: FLOOR + 0.02 } });
    group.add(d.group); dressTick = d.tick;
  }

  // H2d props: each themed room gets one batch of its theme's prop along its far and side walls (never the low near
  // ledge, never an island), spaced out and kept off the doorways, so the middle of the room stays clear for the fight.
  // Batch 14 fix 6b (Coldmarrow, 18 Dec 2026): its props' stone parts wear the place's own wall ashlar (stoneMasked),
  // still one material, so still one draw per room. The other places keep plain vertex colours until their own PRs.
  // Pressworks (18 Dec): its props are iron, so their stone() parts wear the place's riveted iron plate (look.cap, the
  // same plate as its wall caps) instead of the wall ashlar.
  // Hammerdeep (18 Dec): its props' iron wears the place's riveted plate wall, and their oak (wood() parts, 2) the
  // pixel timber, in the same one material. Ashvents (18 Dec): its vent pits, cairns and the obsidian's rubble foot wear
  // the place's rose ash ashlar (look.wall). To do the next place, add it here and mark its props' parts in themeProp.
  const propTex = !look ? undefined : o.place === 'coldmarrow' || o.place === 'hammerdeep' || o.place === 'ashvents' ? look.wall : o.place === 'pressworks' ? look.cap : undefined;
  const propWood = o.place === 'hammerdeep' ? { tex: nearestTex(pixelWoodCanvas()), unitsPerRepeat: 32 * TEXEL } : undefined;
  const propMat = propTex
    ? stoneMasked(worldMapped(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }), nearestTex(propTex()), BRICK_REPEAT), propWood)
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
  pixelSkin(propMat);
  const propGeo = new Map<ThemeId, THREE.BufferGeometry>();
  type Props = { mesh: THREE.InstancedMesh; id: ThemeId; at: THREE.Matrix4[]; ch: Chunk };
  const props: Props[] = [];
  const steamAt: { x: number; z: number; y: number; ch: Chunk; ph: number; lm?: { x: number; z: number; size: number } }[] = [];
  m.rooms.forEach((_, i) => {
    const th = themes[i];
    const pick = themeSpots(m, i, o.corridor / 2, o.doorRoom);
    if (!pick.length || o.kiln) return;
    const geo = propGeo.get(th.id) ?? propGeo.set(th.id, themeProp(th.id)).get(th.id)!;
    const mesh = new THREE.InstancedMesh(geo, propMat, pick.length);
    const at: THREE.Matrix4[] = [];
    pick.forEach((p, k) => {
      // Its back to the wall: local +z turns to face into the room (minus the wall's normal).
      const yaw = Math.atan2(-p.nx, -p.ny), sc = (0.9 + ((i * 13 + k * 7) % 5) * 0.06) * PROP_SCALE[th.id];
      const x = (p.x - p.nx * (30 + 26 * PROP_SCALE[th.id])) * S, z = (p.y - p.ny * (30 + 26 * PROP_SCALE[th.id])) * S;
      const mm = new THREE.Matrix4().compose(new THREE.Vector3(x, FLOOR, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(sc, sc, sc));
      mesh.setMatrixAt(k, mm); at.push(mm);
      // Steam: off a Cooling yard post's grille, and off the top of a Foundry boiler's stack.
      if (th.id === 'cooling') steamAt.push({ x, z, y: 0.5, ch: roomChunk[i], ph: k * 1.7 + i });
      if (th.id === 'boiler') steamAt.push({ x, z, y: 1.3 * sc, ch: roomChunk[i], ph: k * 1.7 + i });
      // ...off a Hammerdeep quench trough's water, and smoke off an Ashvents fumarole's mouth.
      if (th.id === 'fumarole') steamAt.push({ x, z, y: 0.5 * sc, ch: roomChunk[i], ph: k * 1.7 + i });
      if (th.id === 'quench') steamAt.push({ x, z, y: 0.42 * sc, ch: roomChunk[i], ph: k * 1.7 + i });
    });
    mesh.castShadow = !o.saver; mesh.receiveShadow = true;
    roomChunk[i].g.add(mesh);
    props.push({ mesh, id: th.id, at, ch: roomChunk[i] });
  });
  // Batch 6 fix step 7a: the later places' landmark, flat on the floor in the middle of every room (landmarks.ts), so
  // one picture of a fight names the place. A Ring room's middle is its island, so the landmark lies on the plinth's top.
  // One instanced mesh for the map; its vents' smoke joins the steam batch below (no extra draw).
  const lmk = o.place && !o.kiln ? LANDMARK[o.place] : undefined;
  if (lmk) {
    // Batch 6 fixes 7i/7j: a landmark that stands up (SOLID: the Crucible's pot, the Smeltery's leg) goes to the far side
    // of its room, 60% of the way to the back wall (further sits in the blurred top band), so it never stands between
    // the camera and the heroes; it
    // faces the camera (yaw 0, spout and toes forward). On a Ring room's island it stays on the plinth.
    const solid = SOLID[o.place!];
    const at = m.rooms.map((rm, i) => {
      const gap = roomGap(rm, rm.x, rm.y), onIsland = gap < 0;
      const half = onIsland ? -gap * 0.92 : Math.min(lmk.share * rm.r, gap * 0.9);
      // Batch 18 step 2: a chest or an anvil stands at the wall, clear of the doorways (size 0: no room for it).
      // On a Ring room's island it stays there, smaller and toward the camera, so it covers less of the floor behind it.
      if (solid?.wall) {
        if (onIsland) return { x: rm.x * S, z: (rm.y + half * 0.2) * S, y: FLOOR + HEARTH_H + 0.004, yaw: 0, size: 1.5 * half * S, room: i };
        const w = wallSpot(m, i, o.corridor, o.doorRoom) ?? { x: rm.x, y: rm.y, half: 0, turn: 0 };
        return { x: w.x * S, z: w.y * S, y: FLOOR + 0.006, yaw: w.turn, size: 2 * w.half * S, room: i };
      }
      if (solid && !onIsland) {
        const h = Math.min(half, rm.r * 0.34);
        let t = rm.r; while (t > 0 && roomGap(rm, rm.x, rm.y - t) < h * 1.05) t -= 8;
        return { x: rm.x * S, z: (rm.y - Math.max(0, t) * 0.6) * S, y: FLOOR + 0.006, yaw: 0, size: 2 * h * S, room: i };
      }
      return { x: rm.x * S, z: rm.y * S, y: FLOOR + (onIsland ? HEARTH_H + 0.004 : 0.006), yaw: solid ? 0 : ((i * 7 + 3) % 4) * (Math.PI / 2) + (i % 2 ? 0.3 : -0.2), size: 2 * half * S, room: i };
    }).filter((a) => a.room !== o.doorRoom && a.size > 0); // batch 18 step 1: none in the door's alcove, where it stood in the open door's light
    const lm = landmarkMesh(o.place!, at);
    const sm = solid ? solidMesh(o.place!, at, !o.saver) : null;
    if (sm) group.add(sm);
    if (lm) {
      group.add(lm.mesh);
      lm.smoke.forEach((v, k) => { const a = at[Math.floor(k / Math.max(1, lm.smoke.length / at.length))]; steamAt.push({ x: v.x, z: v.z, y: v.y - FLOOR + 0.05 + (solid ? solid.ventH * a.size : 0), ch: roomChunk[a.room], ph: k * 1.1, ...(o.place === 'ashvents' ? { lm: a } : {}) }); });
      // Batch 6 fixes 7f/7g: the Ashvents' flame jets, the Flue's smoke column and stack (fix 7p; landmarkDressing, shared with the boss rooms).
      const d = landmarkDressing(o.place!, at, lm.smoke, o.saver, FLOOR);
      // Batch 16 step 5zzk: the Ashvents' jets draw before the heroes and foes, as in its boss room (renderer.ts).
      if (d && o.place === 'ashvents') d.group.traverse((x) => { x.renderOrder = -0.5; });
      if (d) { group.add(d.group); dressTick = d.tick; }
      // ...and its stacks darken with them: your hero's own lamp lit the pale sulphur lips white, and the bloom spread it.
      if (o.place === 'ashvents' && sm) {
        const shade = new THREE.Color();
        const dim = (hx: number, hz: number) => { at.forEach((p, i) => sm.setColorAt(i, shade.setScalar(ventFade(p, hx, hz, VENT_FADE.stack)))); sm.instanceColor!.needsUpdate = true; };
        dim(1e6, 1e6); // the colours are there before the first draw, so the shader compiles once
        const jets = dressTick;
        let wasX = 1e6, wasZ = 1e6;
        dressTick = (t, hx, hz) => {
          jets?.(t, hx, hz);
          if (hx === undefined || hz === undefined || Math.hypot(hx - wasX, hz - wasZ) < 0.03) return;
          wasX = hx; wasZ = hz; dim(hx, hz);
        };
      }
    }
  }
  // Cooling yard steam: a few soft wisps rising off each post and fading (one batch for the map).
  const STEAM_PER = 4;
  const steamPos = new Float32Array(Math.max(1, steamAt.length * STEAM_PER) * 3);
  const steamGeo = new THREE.BufferGeometry(); steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  // Batch 16 step 5zzk: each puff's own opacity (colour stays the material's), so an Ashvents fume thins beside your hero.
  const steamCol = new Float32Array((steamPos.length / 3) * 4).fill(1); steamGeo.setAttribute('color', new THREE.BufferAttribute(steamCol, 4));
  // Batch 18 step 3: a pixel puff in three tones (puffs.ts), on the sprites' texels.
  const steamTex = puffTex(['rgba(176,190,204,0.42)', 'rgba(222,232,242,0.44)', 'rgba(250,252,255,0.5)'], PUFF_PX);
  // Batch 6 fix 7g: the Ashvents' fume is sulphur yellow.
  const steam = new THREE.Points(steamGeo, new THREE.PointsMaterial({ map: steamTex, vertexColors: true, size: puffSize(TEXEL), transparent: true, depthWrite: false, opacity: 0.5, color: o.place === 'ashvents' ? '#ffe46a' : '#ffffff' }));
  steam.frustumCulled = false; steam.visible = false; if (steamAt.length) group.add(steam);
  const sw1 = new THREE.Matrix4(), sw2 = new THREE.Matrix4();
  const pm = new THREE.Matrix4(), ps = new THREE.Vector3(), pp = new THREE.Vector3(), pq = new THREE.Quaternion(), pr2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const roomLife = (t: number, hx: number, hz: number) => {
    for (const tx of waterTex) { tx.offset.x = (t * 0.012) % 1; tx.offset.y = (t * 0.007) % 1; }
    for (const pr of props) {
      if (!pr.ch.g.visible || !MOVING.has(pr.id)) continue;
      pr.at.forEach((base, k) => {
        base.decompose(pp, pq, ps);
        const { sy, ry, swing, swingAt } = propMotion(pr.id, t, k * 1.3);
        if (ry) pq.multiply(pr2.setFromAxisAngle(UP, ry));
        pm.compose(pp, pq, ps.set(ps.x, ps.y * sy, ps.z));
        // A swing turns the prop about its local z (its back faces the wall on -z) from swingAt, so it sways along the wall.
        if (swing) pm.multiply(sw1.makeTranslation(0, swingAt ?? 0, 0)).multiply(sw2.makeRotationZ(swing)).multiply(sw1.makeTranslation(0, -(swingAt ?? 0), 0));
        pr.mesh.setMatrixAt(k, pm);
      });
      pr.mesh.instanceMatrix.needsUpdate = true;
    }
    let any = false;
    steamAt.forEach((s0, k) => {
      const on = s0.ch.g.visible; any ||= on;
      const a = s0.lm ? ventFade(s0.lm, hx, hz) : 1;
      for (let j = 0; j < STEAM_PER; j++) {
        const u = ((t * 0.35 + s0.ph + j / STEAM_PER) % 1), o3 = (k * STEAM_PER + j) * 3;
        steamPos[o3] = s0.x + Math.sin(u * 5 + s0.ph) * 0.12; steamPos[o3 + 1] = on ? FLOOR + s0.y + u * 1.6 : -50; steamPos[o3 + 2] = s0.z + u * 0.1;
        steamCol[(k * STEAM_PER + j) * 4 + 3] = a * puffFade(u);
      }
    });
    steam.visible = any; if (any) { steamGeo.attributes.position.needsUpdate = true; steamGeo.attributes.color.needsUpdate = true; }
  };

  // The boss door (bossdoor.ts): sealed while the door guard lives (red is bad); once he falls its leaves swing in and
  // gold light fills the arch. Across the alcove's middle, as wide as the alcove (130 world units in radius since the
  // 1.3 scale, #668), so its sides never show the dark beyond.
  const door = buildBossDoor({ place: o.place ?? 'kiln', dw: m.rooms[o.doorRoom].r * S, walls: { wall: wallMat.map, cap: capMat.map }, bad: o.bad, saver: o.saver });
  door.group.position.set(m.door.x * S, FLOOR, m.door.y * S);
  roomChunk[o.doorRoom].g.add(door.group);

  // Sleeping packs: a faint red ring at the reach, shown only with a hero near (the spec's 400).
  const ringMat = m.packs.map(() => new THREE.MeshBasicMaterial({ color: o.bad.clone().multiplyScalar(1.1), transparent: true, opacity: 0, depthWrite: false }));
  const ringGeo = new THREE.RingGeometry(SIM.hallsReach * S - 0.05, SIM.hallsReach * S, 72);
  const rings = m.packs.map((p, k) => {
    const r = new THREE.Mesh(ringGeo, ringMat[k]); r.rotation.x = -Math.PI / 2; r.position.set(p.x * S, FLOOR + 0.03, p.y * S); r.renderOrder = 2;
    roomChunk[p.room].g.add(r); return r;
  });

  // H2b ember grates: a sealing room's doorways glow red on the floor for 1 s (red is bad), then iron gates with a red
  // seal for a lock (bossdoor.ts) drop across them; they sink once the room is cleared. One batch of gates and one of
  // floor glows for the whole map, written each frame for the rooms that are sealing, sealed or lifting, and hidden
  // otherwise (no cost at rest). Every corridor is as wide, so one gate fits them all.
  const grates = hallsGrates(m, o.corridor, o.doorRoom);
  const BAR_LIFT = 2.6;
  const { geo: gateGeo, mat: barMat } = gateParts(o.place ?? 'kiln', o.corridor * S, o.bad);
  const bars = new THREE.InstancedMesh(gateGeo, barMat, Math.max(1, grates.length));
  bars.frustumCulled = false; bars.visible = false; group.add(bars);
  const stripMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const stripGeo = new THREE.PlaneGeometry(1, 1); stripGeo.rotateX(-Math.PI / 2);
  const strips = new THREE.InstancedMesh(stripGeo, stripMat, Math.max(1, grates.length));
  // Colour buffer from the start (three.js adds it on the first setColorAt, a new shader to link mid-run).
  strips.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, grates.length) * 3).fill(1), 3);
  strips.frustumCulled = false; strips.visible = false; strips.renderOrder = 2; group.add(strips);
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), gq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const red = o.bad.clone();
  const drawGrates = (mm: HallsMap, t: number) => {
    let nb = 0, ns = 0, hot = 0;
    grates.forEach((g) => {
      const r = mm.rooms[g.room];
      const st = grateState(lockOf(r), liftedOf(r));
      if (st.glow <= 0.001 && st.drop <= 0.001) return;
      // The gate stands across the doorway, along its tangent. Up out of sight while the floor glows.
      gq.setFromAxisAngle(up, -Math.atan2(g.uy, g.ux) + Math.PI / 2);
      const w = 2 * g.hw * S;
      // Dropping, it falls from above; lifting, it sinks back into the floor (a rising gate floats in front of the room
      // from this camera and reads as part of it).
      const lifting = lockOf(r) < 0;
      if (st.drop > 0.001) {
        v3.set(g.x * S, FLOOR + (lifting ? -(1 - st.drop) * GATE_H : (1 - st.drop) * BAR_LIFT), g.y * S);
        m4.compose(v3, gq, s3.set(1, 1, 1)); bars.setMatrixAt(nb++, m4);
      }
      hot = Math.max(hot, st.glow);
      // The floor's warning: a red band across the doorway, pulsing faster as the drop nears.
      const lock = lockOf(r), pulse = lock >= 0 && st.drop === 0 ? 0.75 + 0.25 * Math.sin(t * (8 + 10 * st.glow)) : 1;
      v3.set(g.x * S, FLOOR + 0.02, g.y * S); s3.set(w + 0.1, 1, 0.55);
      m4.compose(v3, gq, s3); strips.setMatrixAt(ns, m4);
      col.copy(red).multiplyScalar(Math.min(1, st.glow * pulse) * 0.9); strips.setColorAt(ns++, col);
    });
    bars.count = nb; bars.visible = nb > 0; bars.instanceMatrix.needsUpdate = true;
    strips.count = ns; strips.visible = ns > 0; strips.instanceMatrix.needsUpdate = true;
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true;
    barMat.emissiveIntensity = 0.15 + 1.15 * hot;
  };

  let openK = 0, lastT = 0;
  return {
    group,
    pieces: chunks.length * 3 + props.length + 9,
    theme: (i) => themes[i] ?? THEMES.ash,
    update(mm, cx, cz, hx, hy, t) {
      const dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      // On screen: the camera shows about 9 units either side and from 12 ahead to 8 behind the hero on a tall phone (at 6 a
      // corridor stopped short at the foot of the screen, and the next room's vent cones stood there without their room).
      for (const c of chunks) c.g.visible = c.x + c.r > cx - 10 && c.x - c.r < cx + 10 && c.z + c.r > cz - 14 && c.z - c.r < cz + 9;
      const guard = mm.packs.find((p) => p.guard);
      const open = !guard || guard.state === 'cleared';
      openK = Math.max(0, Math.min(1, openK + (open ? dt : -dt) * 1.5));
      door.set(openK, t);
      drawGrates(mm, t);
      roomLife(t, hx * S, hy * S);
      dressTick?.(t, hx * S, hy * S);
      mm.packs.forEach((p, k) => {
        const near = Math.hypot(hx - p.x, hy - p.y) < SIM.hallsShowRing;
        const target = p.state === 'asleep' && near ? 0.38 + 0.06 * Math.sin(t * 2 + k) : 0;
        const mat = ringMat[k]; mat.opacity += (target - mat.opacity) * Math.min(1, dt * 6);
        rings[k].visible = mat.opacity > 0.01;
      });
    },
  };
}
