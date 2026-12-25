/**
 * HD-2D look test: draws the live run in three.js, in the look of the Claude Design handoff (09) with the
 * visuals team's v2 fixes. This file and three.js build into dist/hd2d.js (vite.hd2d.config.ts), which the
 * game fetches only when you press Delve with ?hd2d=1 (client/hd2d/api.ts).
 *
 * It reads the World every frame and draws:
 * - the Flue's room (tiled floor ringed by lava, curb, back wall, chimneys, the throne, braziers), scaled to the arena;
 * - pillars from the layout;
 * - heroes as the handoff's pixel sprites with their class rings, allies named;
 * - every foe as its 2D sheet standing upright, or its pixel set (foes48.ts and the boss files, the Furnace Regent's regent48.ts too);
 * - telegraphs (hatched danger, gold soaks) filling as they near landing, Decrees and their scorch;
 * - hero bolts, strikes, gems and drops, and rising embers.
 * Foe health and cast bars, foe names and damage numbers are drawn by the 2D scene on the overlay canvas over this view,
 * at each foe's projected place (GameScene drawLabels3d, #540).
 *
 * The 2D scene keeps running the sim and the HUD underneath; it only stops drawing its own camera.
 */
import * as THREE from 'three';
import { KIT_NO_RIM } from './kit';
import { ALT_MOVE, MOVE_OF, MOVE_S } from './moves';
import { BACK_PARS, backOff, backUniforms, SEE_FRIENDS, SEE_FRIEND_LIFT, SEE_FRIEND_TALL, seeAt, seeThrough, stepsBack } from './seethrough';
import { coverOf, HERO_EDGE, HeroEdge, type BodyBox } from '../heroedge';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withEmberCracks } from './kilncracks';
import { CAM_FOV, SHAFT_STOPS, mistTex, puffTex, softSides } from './puffs';
import { BRICK_REPEAT, FLOOR_REPEAT, KILN_FLOOR, PLACE_LOOK, TEXEL, kilnBrickCanvas, kilnCopingCanvas, nearestTex as pixelTex, pixelBrickCanvas, pixelFloorCanvas, pixelWoodCanvas, stoneMasked, worldMapped } from './kilnroom';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { frames as artFrames, HERO, HERO_SPEC } from './art';
import { foeSets, FOE_PX, FOE_WALK } from './foes48';
import { fillFrames } from './framefill';
import { coldSets } from './foescold48';
import { bossSets } from './bosses48';
import { heirSets } from './glassheir48';
import { maelraSets } from './maelra48';
import { ebbSets } from './ebb48';
import { uncleSets } from './uncle48';
import { glutSets } from './glut48';
import { hammerSets } from './foeshammer48';
import { reglazeSets } from './reglaze48';
import { pressSets } from './press48';
import { queenSets } from './bankedqueen48';
import { slagSets } from './slag48';
import { colossusSets } from './colossus48';
import { regentSets } from './regent48';
import { forkSets } from './fork48';
import { stampSets } from './stamp48';
import { tasterSets } from './taster48';
import { slaglingSets } from './slagling48';
// Batch 13 step 6c: the hub's world boss card draws from the 3D look's own boss sets (api.ts Hd2dModule.drawBossPortrait).
export { drawBossPortrait } from './portrait';
import { SOLID, landmarkDressing, landmarkMesh, solidMesh } from './landmarks';
import { STAND_BOSS } from './standing';
import type { Hd2dAdapter, Hd2dView } from './api';
import type { RoomSound } from '../audio/cues';
import type { World } from '../../sim/world';
import { dangerAt } from './danger';
import { SIM, swingReachFor } from './simconsts';
import { makeSmears, TRICK_LOOKS, type TrickKind } from './smears';
import { buildHalls3d, type HallsView } from './halls3d';
import { materialTextures } from './mattex';
import { buildKm3d, makeKmBellows } from './kilnmother3d';
import { buildSlag3d } from './ondrelslag3d';
import { buildAnvil3d } from './anvil3d';
import { buildOskel3d } from './oskel3d';
import type { HallsMap } from '../../sim/halls';
import { MASTER } from '../style';
import { CARRY, carryFrames } from '../carryart';

/** 3D units per world unit: the 560-unit arena becomes an 8-unit room. */
const S = 1 / 70;
/** The handoff room's floor radius, which everything in the room is built around (scaled to the arena after). */
const ROOM_R = 7.45;
const FLOOR = 0.125;
/**
 * The Kiln boss room's firing terrace (HD-2D step 5): a brick-faced walk `h` tall from radius `r` to the wall, `span`
 * radians either side of the back, the kilns on it; two stairs `stairW` wide, `stairAt` radians either side of the
 * great kiln, climb to it in `steps` steps from radius `stairFrom` (past the lava's inner edge). Room units (ROOM_R).
 */
const KILN_TERRACE = { h: 0.75, r: 8.95, span: 1.5, stairAt: 0.36, stairW: 1.2, stairFrom: 7.65, steps: 4 };
/**
 * The Drowned Foundry's boiler gantry (HD-2D verticality for the Foundry, 30 Nov): the same shape as the Kiln's terrace,
 * a raised slate walk round the back with the boilers on it, and two stairs climbing to it out of the dark water either
 * side of the great boiler. The great boiler is 1.5 wide at 9.4, so stairs 0.36 rad out clear it.
 */
const FOUNDRY_GANTRY = { h: 0.7, r: 8.95, span: 1.5, stairAt: 0.36, stairW: 1.1, stairFrom: 7.65, steps: 4 };
/**
 * The Glarewell's viewing gallery (HD-2D verticality for the Glarewell, 30 Nov): a raised walk of pale slate round the
 * back where the great lens's arms and the two telescopes stand, with two stairs climbing to it out of the starry void
 * either side of the lens (the telescopes stand at 0.75 rad, so stairs 0.4 rad out run between them and the lens).
 */
const GLARE_GALLERY = { h: 0.8, r: 8.95, span: 1.5, stairAt: 0.4, stairW: 1.0, stairFrom: 7.65, steps: 4 };
/**
 * The Coldmarrow's frost shelf (HD-2D verticality for the Coldmarrow, 30 Nov): a raised walk of rimed slate round the
 * back where the three ice arches stand, with two stairs climbing to it out of the frozen pit either side of the great
 * arch. The great arch is 3.2 wide at 9.6 (its legs reach 0.2 rad out), the side arches stand at 0.8 rad, so stairs
 * 0.42 rad out run between them.
 */
const COLD_SHELF = { h: 0.65, r: 8.95, span: 1.5, stairAt: 0.42, stairW: 1.0, stairFrom: 7.65, steps: 4 };
/**
 * The Wrackline's quay (HD-2D verticality for the Wrackline, 30 Nov): a raised stone quay round the back where the
 * wrecked barge lies hauled up, its old mooring piles standing in the black water along its face, and two flights of
 * landing steps climbing to it out of the harbour. The hull's keel is 6.5 long at 9.6 (about 0.34 rad either side) and
 * the piles start at 0.7 rad, so steps 0.52 rad out run between the hull's bow and the first pile.
 */
const WRACK_QUAY = { h: 0.55, r: 8.95, span: 1.5, stairAt: 0.52, stairW: 1.0, stairFrom: 7.65, steps: 4 };
type Terrace = typeof KILN_TERRACE;
/**
 * A copy of a geometry as plain triangles. three's own clone() first builds a whole default shape of the same class and
 * throws it away (a 12 x 48 torus for each 4 x 8 chain link: ~50 ms of the go tap at 4x CPU, batch 19 step 1a).
 */
const plainCopy = (g: THREE.BufferGeometry): THREE.BufferGeometry => new THREE.BufferGeometry().copy(g);
/**
 * Bakes static instanced batches (and loose geometries already in room space) into one plain mesh: every instance's
 * matrix is applied to a copy of its geometry and all of it is merged. One draw (plus one shadow pass) for what was a
 * draw per batch (plus a shadow pass each). The matrices, UVs and material stay the same, so it looks the same; only for
 * pieces that never move. The batches are disposed and must not be added to the scene.
 */
function bakeStatic(ims: THREE.InstancedMesh[], loose: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [...loose];
  const m4 = new THREE.Matrix4();
  for (const im of ims) {
    im.updateMatrix();
    for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, m4); parts.push(plainCopy(im.geometry).applyMatrix4(m4.premultiply(im.matrix))); }
  }
  const flat = parts.map((q) => q.index ? q.toNonIndexed() : q);
  const mesh = new THREE.Mesh(mergeGeometries(flat), mat);
  for (const q of [...parts, ...flat]) q.dispose();
  for (const im of ims) { im.geometry.dispose(); im.dispose(); }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/**
 * Builds a terrace (KILN_TERRACE, FOUNDRY_GANTRY): its face (one mesh, seen from inside, so it draws its back side) and
 * its walk and stairs (one merged mesh). All of it lies outside the floor (the floor's edge is ROOM_R and the stairs
 * start past the pit's inner edge), so the sim stays flat and nothing here can stand in front of a fighter. 2 draws.
 */
function buildTerrace(room: THREE.Group, ter: Terrace, faceMat: THREE.MeshStandardMaterial, stepMat: THREE.MeshStandardMaterial): void {
  const a0 = Math.PI - ter.span, len = ter.span * 2, terH = ter.h;
  faceMat.side = THREE.BackSide;
  const face = new THREE.CylinderGeometry(ter.r, ter.r, terH + 0.35, 64, 1, true, a0, len).translate(0, (terH - 0.35) / 2, 0);
  const faceMesh = new THREE.Mesh(face, faceMat); faceMesh.receiveShadow = true; room.add(faceMesh);
  const stoneParts: THREE.BufferGeometry[] = [
    new THREE.RingGeometry(ter.r - 0.06, 10.7, 64, 1, a0 - Math.PI / 2, len).rotateX(-Math.PI / 2).translate(0, terH, 0),
  ];
  for (const sa of [-1, 1]) {
    const ang = Math.PI + sa * ter.stairAt, dd = (ter.r - ter.stairFrom) / ter.steps;
    for (let k = 0; k < ter.steps; k++) {
      const f = ter.stairFrom + k * dd, top = FLOOR + ((terH - FLOOR) * (k + 1)) / ter.steps, depth = ter.r + 0.06 - f, mid = f + depth / 2;
      stoneParts.push(new THREE.BoxGeometry(ter.stairW, top + 0.35, depth).translate(0, (top - 0.35) / 2, 0).rotateY(ang).translate(Math.sin(ang) * mid, 0, Math.cos(ang) * mid));
    }
  }
  const stoneMesh = new THREE.Mesh(mergeGeometries(stoneParts.map((q) => q.index ? q.toNonIndexed() : q)), stepMat); stoneMesh.receiveShadow = true; room.add(stoneMesh);
  for (const q of stoneParts) q.dispose();
}
/** Handoff hero sprites are 46 px tall; this makes a hero about 1.5 units (105 world units) tall, near the handoff's size. */
/**
 * The 2D short side shows 500 world units (GameScene viewFor); the 3D view frames about the same, a little wider.
 * 520 (was 560) put your hero at 70 to 80 px on a 390x844 phone, the vision v2 camera rule (client/camera.ts).
 * 640 since Steve's playtest (20 Dec 2026: "hero is just way too big"): the hero stands about 60 px (SIZE.heroPx
 * 56-64), and you see a quarter more of the room round you, so foes coming at you show on screen sooner.
 */
const VIEW = 640 * S;
/** Vision v2 camera: its pitch, degrees (its field of view is puffs.ts CAM_FOV). */
const CAM_PITCH = 55;
/**
 * The Kiln's lower camera (round 2/4 mockups, Steve 30 Nov 16:28Z: likes the lower camera; round 4 "Better!" 01 Dec):
 * 40 degrees down, so the back walls, ledges and dressing read as a place. Other places keep CAM_PITCH until their rooms
 * get the same treatment.
 */
const KILN_PITCH = 40;
/** How far (world units) your own hero's sprite is drawn toward the camera, so nothing standing next to you covers it. */
const SELF_LIFT = 1.6;
/**
 * Batch 16 step 5zzm (5zzl panel: three of eight couldn't tell their hero from a friend, all four stood on the same glowing
 * green ring): green under the feet is yours alone. A friend's ring and disc are this pale steel, dim enough not to bloom.
 */
const FRIEND_RING = new THREE.Color('#8fa9b8').multiplyScalar(0.6);
/** Your own mark in a party (batch 6 step 4): arrowhead size and height over the head (world units), its bob, and how far out your second feet ring sits. */
const YOU_MARK = { size: 0.6, lift: 0.16, bob: 0.06, ring: 1.12 };
/**
 * How heroes move and strike (30 Nov, Steve's playtest of the Kiln: moving looked basic and blows hardly read). Seconds
 * and 3D units. A blow: `wind` s of lean-back as the next auto-attack comes due (the cannon braces for `windCannon`),
 * then the strike frame reaching full lunge in `strike` s (or the cannon kicking back by `kick`, tipping `kickTilt`),
 * and a slower `settle` back. Walking steps one stride frame every `stride` world units walked, bobbing `bob` on the
 * passing frames and leaning `runLean` radians into the run. Smears sit `smearY` above the floor.
 */
export const HERO_ANIM = { wind: 0.12, windCannon: 0.22, strike: 0.06, settle: 0.22, lunge: 0.2, pull: 0.06, kick: 0.2, kickTilt: 0.16, stride: 22, idleFps: 4, cast: 0.42, bob: 0.05, runLean: 0.07, smearY: 0.42 };
/**
 * Cousin Fork's Fork Leap, drawn as a jump (12 Dec): peak `height` x her sprite height above the floor halfway through,
 * `stretch` taller going up (and as much squashed coming down), her floor shadow `shadow` smaller at the peak, and
 * the slam frame after `slam` of the flight. 0.85 high lifted her out of the top of a phone screen (430x932).
 */
const LEAP_ART = { height: 0.45, stretch: 0.08, shadow: 0.25, slam: 0.86 };
const BALLAST_PLANT = SIM.ballastPlant;
const LAMPEYE_FULL = SIM.lampeyeFull;
const DIMHORN_CALL = SIM.dimhornCall;

/** Class ring colours, as v2 settled them (the Duskblade's #ff5fa2 keeps it clear of danger pink). */
const RING: Record<string, string> = { bulwark: '#d6dde4', duskblade: '#ff5fa2', emberwright: '#ff8a3d', lumen: '#ffc861', slagbinder: '#ff9b4a' };
const ART: Record<string, string> = { bulwark: 'bw', duskblade: 'db', emberwright: 'ew', lumen: 'lu', slagbinder: 'sb' };

/** The last mounted view's foe and boss pixel sets (mount fills it), for the win screen's fallen boss. */
let pixNow: Record<string, Record<string, { m: HTMLCanvasElement }>> | null = null;

/**
 * The win screen (client/winflow.ts, hand-crafted UI step 1, 20 Dec 2026): a foe's standing frame from the 3D look's own
 * pixel sets, by its 2D texture key (GameScene.bossTex), or a hero's by class (`hero:emberwright`). Null when the
 * view never drew that set (the 2D look, or a key with no pixel set): the screen then draws without it. `down:<class>`
 * is the hero's fallen frame, for the loss screen (client/lossflow.ts); null for a set with none.
 */
export function standingFrame(key: string): HTMLCanvasElement | null {
  if (key.startsWith('down:')) return (artFrames(true) as Record<string, Record<string, { m: HTMLCanvasElement } | undefined>>)[ART[key.slice(5)] ?? 'ew']?.down?.m ?? null;
  if (key.startsWith('hero:')) {
    const f = (artFrames(true) as Record<string, Record<string, { m: HTMLCanvasElement } | undefined>>)[ART[key.slice(5)] ?? 'ew'];
    return (f?.idle0 ?? f?.idle ?? f?.[0])?.m ?? null;
  }
  const s = pixNow?.[key];
  return (s?.[0] ?? s?.idle0)?.m ?? null;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/**
 * Every texture canvasTex makes while a view is mounted, so destroy() frees them all (batch 8 step 3, tools/soakcheck.cjs).
 * destroy() used to free only the textures on meshes still in the scene; a run's cached foe frame and hit-flash
 * materials (foeMats, flashMats) hold two textures per frame drawn, and every frame not on screen at the end stayed on
 * the shared renderer: about 70 GPU textures a delve, 360 -> 920 over a 30-minute session.
 */
let madeTex: Set<THREE.Texture> | null = null;

function canvasTex(c: HTMLCanvasElement, o: { repeat?: [number, number]; nearest?: boolean } = {}): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  madeTex?.add(t);
  t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  if (o.nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}

/* ---------- canvases (from the handoff) ---------- */
function brickCanvas() {
  const c = mk(256, 256), k = c.getContext('2d')!;
  k.fillStyle = '#140906'; k.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 7; i++) {
    const x = i * 40 + (row % 2) * 20, y = row * 16, l = rnd(0.75, 1.1);
    k.fillStyle = `rgb(${86 * l | 0},${40 * l | 0},${26 * l | 0})`; k.fillRect(x + 2, y + 2, 36, 12);
    k.fillStyle = 'rgba(255,190,140,.08)'; k.fillRect(x + 2, y + 2, 36, 2);
    k.fillStyle = 'rgba(0,0,0,.25)'; k.fillRect(x + 2, y + 12, 36, 2);
  }
  for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(0,0,0,${rnd(0.05, 0.3)})`; k.fillRect(rnd(0, 256), rnd(0, 256), 2, 2); }
  return c;
}
function grainCanvas() {
  const c = mk(64, 64), k = c.getContext('2d')!;
  for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) { const v = rnd(150, 230) | 0; k.fillStyle = `rgb(${v},${v},${v})`; k.fillRect(x, y, 2, 2); }
  k.strokeStyle = 'rgba(40,30,25,.6)'; k.lineWidth = 1;
  for (let i = 0; i < 3; i++) { k.beginPath(); k.moveTo(rnd(0, 64), rnd(0, 64)); k.lineTo(rnd(0, 64), rnd(0, 64)); k.stroke(); }
  return c;
}
function lavaCanvas() {
  const c = mk(512, 512), k = c.getContext('2d')!;
  k.fillStyle = '#000'; k.fillRect(0, 0, 512, 512);
  const g = k.createRadialGradient(256, 256, 120, 256, 256, 256);
  g.addColorStop(0, 'rgba(120,30,5,0)'); g.addColorStop(0.75, 'rgba(160,45,8,.55)'); g.addColorStop(1, 'rgba(255,110,30,1)');
  k.fillStyle = g; k.fillRect(0, 0, 512, 512); k.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, Math.PI * 2), r0 = rnd(0.62, 0.95) * 256, a2 = a + rnd(-0.3, 0.3), r2 = r0 - rnd(20, 60);
    k.strokeStyle = `rgba(255,${rnd(100, 170) | 0},40,${rnd(0.5, 1)})`; k.lineWidth = rnd(3, 8);
    k.beginPath(); k.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    k.quadraticCurveTo(256 + Math.cos(a + 0.1) * (r0 + r2) / 2, 256 + Math.sin(a - 0.1) * (r0 + r2) / 2, 256 + Math.cos(a2) * r2, 256 + Math.sin(a2) * r2); k.stroke();
  }
  return c;
}
/** The Foundry's pit: dark water with caustic ripples (the 2D drawWater in client/textures.ts), foam at the edge. */
function waterCanvas() {
  const c = mk(512, 512), k = c.getContext('2d')!;
  k.fillStyle = '#06161a'; k.fillRect(0, 0, 512, 512);
  const g = k.createRadialGradient(256, 256, 150, 256, 256, 256);
  g.addColorStop(0, 'rgba(10,40,48,0)'); g.addColorStop(0.8, 'rgba(18,70,80,.6)'); g.addColorStop(1, 'rgba(80,190,200,.9)');
  k.fillStyle = g; k.fillRect(0, 0, 512, 512); k.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const a = rnd(0, Math.PI * 2), r0 = rnd(0.6, 0.97) * 256, w = rnd(0.05, 0.16);
    k.strokeStyle = `rgba(120,220,235,${rnd(0.12, 0.4)})`; k.lineWidth = rnd(1.2, 3);
    k.beginPath(); k.arc(256, 256, r0, a, a + w); k.stroke();
  }
  return c;
}
/** The Coldmarrow's pit: dark blue ice with pale crack lines and frost at the edge. */
function iceCanvas() {
  const c = mk(512, 512), k = c.getContext('2d')!;
  k.fillStyle = '#0a1424'; k.fillRect(0, 0, 512, 512);
  const g = k.createRadialGradient(256, 256, 150, 256, 256, 256);
  g.addColorStop(0, 'rgba(30,60,100,0)'); g.addColorStop(0.8, 'rgba(70,120,180,.55)'); g.addColorStop(1, 'rgba(200,230,255,.9)');
  k.fillStyle = g; k.fillRect(0, 0, 512, 512); k.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    let a = rnd(0, Math.PI * 2), r = rnd(0.6, 0.95) * 256; k.strokeStyle = `rgba(210,235,255,${rnd(0.2, 0.55)})`; k.lineWidth = rnd(0.8, 2);
    k.beginPath(); k.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
    for (let n = 0; n < 4; n++) { a += rnd(-0.08, 0.08); r += rnd(-18, 18); k.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); }
    k.stroke();
  }
  return c;
}
/** The Wrackline's floor: grey-green harbour water with pale ripples; tiles seamlessly. */
/**
 * Batch 6 fix 7h (15 Dec 2026): the Drowned Foundry's boss room stands in water. Pixel ripples on the slate ramp (one
 * texel grid with the floor): a shallow sheet laid over the flags, mostly clear, its ripples and dark patches drifting.
 */
function standingWaterCanvas() {
  const s = 96, c = mk(s, s), k = c.getContext('2d')!;
  k.fillStyle = 'rgba(29,47,55,0.5)'; k.fillRect(0, 0, s, s);
  let q = 71; const r = () => { q = (q * 16807) % 2147483647; return (q - 1) / 2147483646; };
  for (let i = 0; i < 8; i++) { const x = (r() * s) | 0, y = (r() * s) | 0, w = 10 + ((r() * 14) | 0); for (let dx = -w; dx <= w; dx++) for (let dy = -3; dy <= 3; dy++) if ((dx / w) ** 2 + (dy / 3.5) ** 2 < 1) { k.fillStyle = 'rgba(18,28,33,0.35)'; k.fillRect((x + dx + s) % s, (y + dy + s) % s, 1, 1); } }
  // Ripple crests: short pixel arcs in the slate ramp's pale steps.
  for (let i = 0; i < 14; i++) {
    const x = (r() * s) | 0, y = (r() * s) | 0, w = 3 + ((r() * 6) | 0), col = r() < 0.4 ? 'rgba(157,188,200,0.85)' : 'rgba(106,143,159,0.75)';
    k.fillStyle = col;
    for (let dx = -w; dx <= w; dx++) { const dy = Math.round((dx * dx) / (w * 2.2)); k.fillRect((x + dx + s) % s, (y + dy + s) % s, 1, 1); }
  }
  return c;
}
function harbourCanvas() {
  const s = 256, c = mk(s, s), k = c.getContext('2d')!;
  k.fillStyle = '#5a7a72'; k.fillRect(0, 0, s, s); k.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const x = rnd(0, s), y = rnd(0, s), w = rnd(14, 40), a = rnd(0.08, 0.24);
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      k.strokeStyle = `rgba(190,230,220,${a})`; k.lineWidth = 1.5;
      k.beginPath(); k.moveTo(x + ox - w / 2, y + oy); k.quadraticCurveTo(x + ox, y + oy - 4, x + ox + w / 2, y + oy); k.stroke();
    }
  }
  return c;
}
/** The Glarewell's pit: a dark indigo void with a scatter of pale stars, lit faintly gold at its rim. */
function voidCanvas() {
  const c = mk(512, 512), k = c.getContext('2d')!;
  k.fillStyle = '#03020a'; k.fillRect(0, 0, 512, 512);
  const g = k.createRadialGradient(256, 256, 160, 256, 256, 256);
  g.addColorStop(0, 'rgba(20,14,50,0)'); g.addColorStop(0.85, 'rgba(40,30,90,.5)'); g.addColorStop(1, 'rgba(230,200,130,.75)');
  k.fillStyle = g; k.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) { const a = rnd(0, Math.PI * 2), r = rnd(0.6, 0.97) * 256; k.fillStyle = `rgba(${rnd(200, 255) | 0},${rnd(200, 240) | 0},255,${rnd(0.3, 0.9)})`; k.fillRect(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rnd(1, 2.6), rnd(1, 2.6)); }
  return c;
}
/** The Glarewell's curb: pale worn stone with a thin gold seam. */
function paleRimCanvas() {
  const c = mk(256, 256), k = c.getContext('2d')!;
  k.fillStyle = '#4a4466'; k.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 200; i++) { k.fillStyle = Math.random() < 0.3 ? `rgba(255,226,150,${rnd(0.2, 0.6)})` : `rgba(10,8,24,${rnd(0.3, 0.7)})`; k.beginPath(); k.arc(rnd(0, 256), rnd(0, 256), rnd(2, 9), 0, 7); k.fill(); }
  return c;
}
/** The Foundry's curb edge: wet dark stone with verdigris and foam. */
function wetRimCanvas() {
  const c = mk(256, 256), k = c.getContext('2d')!;
  k.fillStyle = '#1e3836'; k.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { k.fillStyle = Math.random() < 0.45 ? `rgba(${rnd(140, 200) | 0},235,230,${rnd(0.2, 0.6)})` : `rgba(4,12,12,${rnd(0.3, 0.8)})`; k.beginPath(); k.arc(rnd(0, 256), rnd(0, 256), rnd(3, 12), 0, 7); k.fill(); }
  return c;
}
function rimCanvas() {
  const c = mk(256, 256), k = c.getContext('2d')!;
  k.fillStyle = '#c23d0a'; k.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { k.fillStyle = Math.random() < 0.5 ? `rgba(255,${rnd(140, 220) | 0},60,${rnd(0.3, 0.9)})` : `rgba(40,8,2,${rnd(0.3, 0.8)})`; k.beginPath(); k.arc(rnd(0, 256), rnd(0, 256), rnd(3, 14), 0, 7); k.fill(); }
  return c;
}
/**
 * Batch 6 fix 7b (15 Dec 2026): the group and raid boss rooms' own pit, rim and floor ring, so a picture of the fight
 * names the place (the AI panel found every one of them the same gold ring + lava rim). `pit` null keeps the lava.
 * pit = [base, edge rgba, fleck rgb, fleck style]; rim = [base, light rgb, dark rgb]; ring = the floor ring's metal.
 */
type PlacePit = { pit: [string, string, string, 'arcs' | 'dots' | 'streaks'] | null; rim: [string, string, string]; ring: string | null };
const PLACE_PIT: Partial<Record<RoomId, PlacePit>> = {
  // The Hammerdeep: a cold forge well, blue-white sparks; iron rim, a whetstone ring.
  hammerdeep: { pit: ['#07070d', 'rgba(140,150,220,.75)', '205,212,255', 'dots'], rim: ['#3a3c48', '200,206,235', '8,8,14'], ring: '#7c7e8c' },
  // The Ashvents: keeps its lava (fumaroles), with a pale ash crust for a rim; no ring (as before).
  ashvents: { pit: null, rim: ['#8a7e78', '236,226,206', '34,24,20'], ring: null },
  // The Pressworks: an oil sump with a brass sheen; an olive iron rim; an iron ring.
  pressworks: { pit: ['#0a0904', 'rgba(150,140,60,.8)', '215,205,120', 'arcs'], rim: ['#4a4830', '222,202,120', '10,10,4'], ring: '#646c76' },
  // The Crucible: keeps the bright lava (the pour), ringed in verdigris copper; a copper ring.
  crucible: { pit: null, rim: ['#8a4a24', '120,200,170', '30,10,4'], ring: '#b06e45' },
  // The Strongroom: a banked coal bed, red embers in black; a coal rim; a dark iron ring (never gold: soaks are gold).
  hoard: { pit: ['#090403', 'rgba(150,30,16,.85)', '255,90,40', 'dots'], rim: ['#2a1a16', '210,70,36', '5,2,2'], ring: '#4a3a34' },
  // The Smeltery: white-hot iron in the pit, a blued steel rim, a steel ring.
  // Batch 6 fix 7i: warm cast iron rim and ring (the blued steel read as the Hammerdeep).
  smeltery: { pit: ['#140a04', 'rgba(255,214,160,1)', '255,246,222', 'streaks'], rim: ['#4a3428', '246,196,150', '12,8,6'], ring: '#6e4a32' },
  // The Flue: a soot fall, grey ash drifting in black; a soot rim; a sooty iron ring.
  flue: { pit: ['#060505', 'rgba(130,120,114,.75)', '180,170,160', 'dots'], rim: ['#2a2422', '160,150,140', '4,3,3'], ring: '#464c55' },
};
function placePitCanvas([base, edge, fleck, style]: [string, string, string, 'arcs' | 'dots' | 'streaks']) {
  const c = mk(512, 512), k = c.getContext('2d')!;
  k.fillStyle = base; k.fillRect(0, 0, 512, 512);
  const g = k.createRadialGradient(256, 256, 150, 256, 256, 256);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.8, edge.replace(/[\d.]+\)$/, '0.35)')); g.addColorStop(1, edge);
  k.fillStyle = g; k.fillRect(0, 0, 512, 512); k.lineCap = 'round';
  for (let i = 0; i < (style === 'dots' ? 240 : 70); i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(0.6, 0.97) * 256;
    if (style === 'dots') { k.fillStyle = `rgba(${fleck},${rnd(0.25, 0.9)})`; k.fillRect(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rnd(1.5, 3.5), rnd(1.5, 3.5)); continue; }
    k.strokeStyle = `rgba(${fleck},${rnd(0.25, 0.8)})`; k.lineWidth = rnd(1.5, style === 'streaks' ? 7 : 3);
    k.beginPath();
    if (style === 'arcs') k.arc(256, 256, r, a, a + rnd(0.05, 0.2));
    else { const r2 = r - rnd(20, 60); k.moveTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); k.lineTo(256 + Math.cos(a + rnd(-0.2, 0.2)) * r2, 256 + Math.sin(a + rnd(-0.2, 0.2)) * r2); }
    k.stroke();
  }
  return c;
}
function placeRimCanvas([base, light, dark]: [string, string, string]) {
  const c = mk(256, 256), k = c.getContext('2d')!;
  k.fillStyle = base; k.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) { k.fillStyle = Math.random() < 0.4 ? `rgba(${light},${rnd(0.2, 0.7)})` : `rgba(${dark},${rnd(0.3, 0.8)})`; k.beginPath(); k.arc(rnd(0, 256), rnd(0, 256), rnd(3, 12), 0, 7); k.fill(); }
  return c;
}
/**
 * A dithered contact shadow (Kiln, rule 6 of the 11 Dec art direction): a 16 texel disc of hard ink pixels thinning
 * out to its edge in a 4x4 Bayer pattern, drawn with nearest filtering so it sits on the pixel grid (the soft
 * gradient dot read as an airbrushed smudge under pixel figures).
 */
function ditherDotCanvas() {
  const n = 16, c = mk(n, n), k = c.getContext('2d')!, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  k.fillStyle = 'rgba(8,6,12,.72)';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
    if (r < 1 && (1 - r) * 1.6 * 16 > B[(y & 3) * 4 + (x & 3)]) k.fillRect(x, y, 1, 1);
  }
  return c;
}
function dotCanvas(inner: string, outer: string) {
  const c = mk(64, 64), k = c.getContext('2d')!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(1, outer); k.fillStyle = g; k.fillRect(0, 0, 64, 64); return c;
}
/**
 * Telegraph art: danger pink for a hit, gold for a soak (stand in it), teal for a bloom (it hurts, and heals foes inside).
 * Batch 9 step 7 (accessibility pass on the 3D build): the three never differ by colour alone. A hit is hatched one way,
 * a bloom is cross-hatched, a soak has no hatch but gold arrows round its rim pointing in. The colours follow the
 * Danger colours setting (client/settings.ts palette(), sent through Hd2dAdapter.palette): the colour-blind palette is
 * the Okabe-Ito set the 2D view uses. setTelPalette repaints every telegraph canvas in place when it changes.
 */
type TelArt = { line: string; fill: string; hatch: string; dash: string; disc: string };
const rgba = (hex: string, a: number) => { const n = Number.parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
/** Mixed a share `k` toward white: the dashed inner ring's paler colour. */
const pale = (hex: string, k: number) => { const n = Number.parseInt(hex.slice(1), 16); const c = (v: number) => Math.round(v + (255 - v) * k); return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`; };
const telArt = (line: string, hatchA: number, fillA: number, discA: number): TelArt => ({ line, fill: rgba(line, fillA), hatch: rgba(line, hatchA), dash: pale(line, 0.78), disc: rgba(line, discA) });
const TEL: { hit: TelArt; soak: TelArt; bloom: TelArt } = { hit: telArt('#ff3b6b', 0.5, 0.18, 0.42), soak: telArt('#ffc861', 0.42, 0.16, 0.36), bloom: telArt('#5fe0c8', 0.45, 0.16, 0.38) };
type TelKind = keyof typeof TEL;
/** Sets the telegraph colours (CSS hex). Callers repaint the canvases after. */
function setTelColours(c: { hit: string; soak: string; bloom: string }): void {
  TEL.hit = telArt(c.hit, 0.5, 0.18, 0.42); TEL.soak = telArt(c.soak, 0.42, 0.16, 0.36); TEL.bloom = telArt(c.bloom, 0.45, 0.16, 0.38);
}
function hatch(k: CanvasRenderingContext2D, size: number, col: string, angle = Math.PI / 4) {
  k.save(); k.rotate(angle);
  for (let x = -size * 2; x < size * 2; x += 26) { k.fillStyle = col; k.fillRect(x, -size * 2, 10, size * 4); }
  k.restore();
}
/** The kind's pattern inside its clip: one hatch for a hit, a cross-hatch for a bloom, none for a soak (its arrows say it). */
function telPattern(k: CanvasRenderingContext2D, size: number, kind: TelKind) {
  const T = TEL[kind];
  k.fillStyle = T.fill; k.fillRect(0, 0, size, size);
  if (kind === 'hit') hatch(k, size, T.hatch);
  else if (kind === 'bloom') { hatch(k, size, T.hatch); hatch(k, size, T.hatch, -Math.PI / 4); }
}
/** A soak's arrows: `n` solid triangles just inside the rim, pointing at the middle ("come in"). */
function soakArrows(k: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number, size: number, a0 = 0, a1 = Math.PI * 2) {
  k.fillStyle = TEL.soak.line; k.strokeStyle = 'rgba(20,10,6,.85)'; k.lineWidth = 2.5; k.lineJoin = 'round';
  const full = a1 - a0 >= Math.PI * 2 - 1e-3;
  for (let i = 0; i < n; i++) {
    const a = full ? a0 + (i / n) * (a1 - a0) : a0 + ((i + 0.5) / n) * (a1 - a0);
    const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    const bx = cx + ux * r, by = cy + uy * r, tx = cx + ux * (r - size), ty = cy + uy * (r - size);
    k.beginPath(); k.moveTo(bx + vx * size * 0.62, by + vy * size * 0.62); k.lineTo(tx, ty); k.lineTo(bx - vx * size * 0.62, by - vy * size * 0.62); k.closePath();
    k.stroke(); k.fill();
  }
}
function paintCircleTel(c: HTMLCanvasElement, kind: TelKind) {
  const T = TEL[kind], k = c.getContext('2d')!;
  k.clearRect(0, 0, 256, 256);
  k.save(); k.beginPath(); k.arc(128, 128, 120, 0, 7); k.clip(); telPattern(k, 256, kind); k.restore();
  k.strokeStyle = T.line; k.lineWidth = 9; k.beginPath(); k.arc(128, 128, 120, 0, 7); k.stroke();
  k.strokeStyle = T.dash; k.lineWidth = 3.5; k.setLineDash([14, 12]); k.beginPath(); k.arc(128, 128, 104, 0, 7); k.stroke(); k.setLineDash([]);
  if (kind === 'soak') soakArrows(k, 128, 128, 112, 8, 30);
  return c;
}
function circleTel(kind: TelKind) { return paintCircleTel(mk(256, 256), kind); }
/** A cone pointing along +x, `half` radians each side, filling the canvas's radius. */
function paintConeTel(c: HTMLCanvasElement, kind: TelKind, half: number) {
  const T = TEL[kind], k = c.getContext('2d')!;
  k.clearRect(0, 0, 512, 512);
  const wedge = (r: number) => { k.beginPath(); k.moveTo(256, 256); k.arc(256, 256, r, -half, half); k.closePath(); };
  k.save(); wedge(248); k.clip(); telPattern(k, 512, kind); k.restore();
  k.strokeStyle = T.line; k.lineWidth = 9; k.lineJoin = 'round'; wedge(248); k.stroke();
  if (kind === 'soak') soakArrows(k, 256, 256, 236, Math.max(2, Math.round(half * 4)), 40, -half, half);
  return c;
}
function coneTel(kind: TelKind, half: number) { return paintConeTel(mk(512, 512), kind, half); }
/**
 * Batch 16 step 5zzzzzu (veteran, 5zzzzzq panel: "Turning Fire paints most of the screen in pink stripes", the bare brick
 * between them read as gaps to stand in): one cone canvas is stretched to any reach, so on a cone longer than the screen the
 * hatch's stripes came out wider than a hero. A cone from WIDE_CONE up is one even tint with a fine hatch in it and a thin
 * edge, so the only bare floor is the floor that is safe.
 */
const WIDE_CONE = 500;
function paintWideCone(c: HTMLCanvasElement, kind: TelKind, half: number) {
  const T = TEL[kind], k = c.getContext('2d')!;
  k.clearRect(0, 0, 1024, 1024);
  const wedge = () => { k.beginPath(); k.moveTo(512, 512); k.arc(512, 512, 496, -half, half); k.closePath(); };
  k.save(); wedge(); k.clip();
  k.fillStyle = T.disc; k.fillRect(0, 0, 1024, 1024);
  for (const a of kind === 'bloom' ? [1, -1] : kind === 'hit' ? [1] : []) {
    k.save(); k.rotate((a * Math.PI) / 4); k.fillStyle = T.fill;
    for (let x = -2048; x < 2048; x += 12) k.fillRect(x, -2048, 4, 4096);
    k.restore();
  }
  k.restore();
  k.strokeStyle = T.line; k.lineWidth = 6; k.lineJoin = 'round'; wedge(); k.stroke();
  if (kind === 'soak') soakArrows(k, 512, 512, 472, Math.max(2, Math.round(half * 4)), 80, -half, half);
  return c;
}
/** A foe's swing (FOE_SWING): a small wedge with a thick bright edge, so it reads at trash size (the telegraph cone's thin edge vanished there). */
function paintSwingCone(c: HTMLCanvasElement, half: number) {
  const k = c.getContext('2d')!, line = TEL.hit.line;
  k.clearRect(0, 0, 256, 256);
  const wedge = (r: number) => { k.beginPath(); k.moveTo(128, 128); k.arc(128, 128, r, -half, half); k.closePath(); };
  wedge(124); k.fillStyle = rgba(line, 0.38); k.fill();
  k.beginPath(); k.arc(128, 128, 112, -half, half); k.strokeStyle = pale(line, 0.12); k.lineWidth = 22; k.lineCap = 'round'; k.stroke();
  return c;
}
function swingCone(half: number) { return paintSwingCone(mk(256, 256), half); }
/** The fill that grows inside a telegraph as it nears landing. */
function paintFillDisc(c: HTMLCanvasElement, kind: TelKind) {
  const k = c.getContext('2d')!;
  k.clearRect(0, 0, 128, 128);
  k.fillStyle = TEL[kind].disc; k.beginPath(); k.arc(64, 64, 62, 0, 7); k.fill();
  return c;
}
function fillDisc(kind: TelKind) { return paintFillDisc(mk(128, 128), kind); }

/* ---------- the room ---------- */
/**
 * The room kit (plan step 4): one shared shell (tiles, pit, curb, wall, sconces, rubble) and each dungeon's own
 * look on top. Dungeons without a room of their own yet use the Flue's.
 * - flue: chimneys, the Regent's throne, red banners, a brass inlay, barrels and crates.
 * - foundry: the Drowned Foundry. Dark water instead of lava, wet slate, three brass boilers with sea-glass
 *   gauges and pipes at the back, teal lamps, cool light with the forge's warmth only at the front.
 * - hammerdeep: cold forge iron, three great anvils at the back (a giant hammer resting by the middle one),
 *   a banked slag pit, pale lanterns and cool light.
 * - glarewell: a sunken observatory. Cool slate floor (the 2D floor's tint), a starry void round it instead of
 *   lava, a great lens in a brass ring high at the back, crystal shards, pale gold light from above.
 * - ashvents: pale ash floor, three smoking fumaroles at the back, ash cairns, rose embers.
 * - crucible: rosy slag-stone, a giant tilted ladle pouring a molten stream at the back, a bright pit.
 * - hoard: dark bone-stone, Old Vorhulm's great mound of gold and bones at the back, a coal-red pit, coin heaps.
 * - coldmarrow: frozen slate, a frozen pit, ice-crusted stone arches hung with icicles, cold dim light (its
 *   Hearthcoals' warm pools are a mechanic, drawn by the 2D floor through the bridge).
 * - pressworks: oily olive brass, three press frames with their rams at the back, stacks of pressed plates.
 * - smeltery: sooty blue-grey cast iron, a great furnace mouth and ore carts on a rail at the back, ingot stacks.
 * - wrackline: no tiles. The floor is grey-green harbour water (the 2D floor's 0x6e8a80), and the rafts and
 *   the Whirl ride on it through the floor bridge. A wrecked hull and mooring posts at the back, grey sea light.
 * - kiln: the Kiln Depths, a potters' firing hall. Three brick beehive kilns with glowing mouths at the back,
 *   firebrick floor, pots and urns on shelves, stacked firewood, brick piers, a soot ring instead of brass.
 */
export type RoomId = 'flue' | 'kiln' | 'foundry' | 'hammerdeep' | 'glarewell' | 'ashvents' | 'crucible' | 'hoard' | 'coldmarrow' | 'pressworks' | 'smeltery' | 'wrackline';
interface RoomTheme {
  tile: string; wall: string; ground: string;
  /** Hemisphere sky and ground colours and intensity, the key light colour, the hero lamp colour. */
  hemi: [string, string, number]; key: string; lamp: string;
  /** The two shared warm lights: back wall and front. */
  backLight: string; frontLight: string;
  /** Scene background and fog colour; the rising motes' colour (HDR); the pit; the lamps' flame; tile wetness. */
  bg: string; fog: string; mote: [number, number, number]; pit: 'lava' | 'water' | 'void' | 'ice'; flame: 'fire' | 'teal' | 'pale'; rough: number;
  /** How bright the pit glows (the lava's colour multiplier). */
  pitGlow: number;
  /** Optional per-channel tint on the lava (the Hoard's coal red). */
  pitTint?: [number, number, number];
}
const ROOMS: Record<RoomId, RoomTheme> = {
  // Batch 6 fix 7o (16 Dec 2026): the Flue is lit cold, grey daylight down the stack, so it reads soot-dark beside the
  // Kiln (its warm orange light made the soot floor brown and the flue mouth a fire pit: 0 of 6 named its boss room).
  // Its motes are falling soot and ash, not embers. Map rooms and boss room both (the map's light reads this row too).
  flue: { tile: '#4a4644', wall: '#ffffff', ground: '#0c0c0c', hemi: ['#a8acb4', '#1a1a1e', 1.25], key: '#dfe4ee', lamp: '#d8d6d4', backLight: '#b8c4d8', frontLight: '#aab0c4', bg: '#050506', fog: '#0b0b0d', mote: [1.25, 1.25, 1.3], pit: 'lava', flame: 'fire', rough: 0.88, pitGlow: 0.8 },
  // Firebrick: warmer and redder than the Flue's ash-brown stone, as the 2D Kiln's furnaces (client/textures.ts kilnFurnace).
  kiln: { tile: '#7c4c3a', wall: '#e8b8a0', ground: '#1e0f0a', hemi: ['#d0a088', '#40200f', 1.3], key: '#ffc898', lamp: '#ffac70', backLight: '#ff6a24', frontLight: '#ff8a40', bg: '#0a0504', fog: '#140705', mote: [3, 1.35, 0.45], pit: 'lava', flame: 'fire', rough: 0.88, pitGlow: 0.8 },
  // Wet slate and verdigris, lit cool from above, the boilers' gauges teal (client/textures.ts foundryBoiler).
  foundry: { tile: '#4e5a58', wall: '#9cb4ae', ground: '#0a1414', hemi: ['#9fc4c8', '#1c2e2e', 1.45], key: '#d8ecf4', lamp: '#ffd6a8', backLight: '#3ad8bc', frontLight: '#ffa868', bg: '#040a0b', fog: '#071214', mote: [0.9, 2.2, 2.0], pit: 'water', flame: 'teal', rough: 0.42, pitGlow: 0.8 },
  // Cold forge iron, grey-violet (the 2D floor's 0x9c98a8 tint), a banked slag pit, pale lanterns: the red telegraphs read hot on it.
  // Cool slate (the 2D floor's 0xa49ccc tint) under pale gold from the great lens; indigo where it doesn't reach.
  glarewell: { tile: '#5c5874', wall: '#9a94c4', ground: '#07060d', hemi: ['#c8c0f0', '#1a1630', 1.4], key: '#ffe6b0', lamp: '#ffe2a8', backLight: '#ffd890', frontLight: '#9a8cff', bg: '#05040a', fog: '#0a0818', mote: [2.4, 2.1, 1.1], pit: 'void', flame: 'pale', rough: 0.6, pitGlow: 0.8 },
  // Pale ash (the 2D floor's 0xb8a49a tint), gold vents and rose embers.
  ashvents: { tile: '#a89a92', wall: '#c4aaa2', ground: '#141010', hemi: ['#f0dcd4', '#3a2420', 1.45], key: '#ffdcc4', lamp: '#ffb890', backLight: '#ff7058', frontLight: '#ffb060', bg: '#0a0606', fog: '#170c0a', mote: [3, 1.15, 1.05], pit: 'lava', flame: 'fire', rough: 0.95, pitGlow: 0.8 },
  // Rosy slag-stone (the 2D floor's 0xb88a7c tint) round a molten pit (MOLTEN 0xff6a1f).
  crucible: { tile: '#8a6458', wall: '#d8a898', ground: '#160c08', hemi: ['#f0c4b0', '#3a1c10', 1.35], key: '#ffd4b0', lamp: '#ffb27a', backLight: '#ff6a1f', frontLight: '#ff9a48', bg: '#0b0503', fog: '#180904', mote: [3.2, 1.3, 0.4], pit: 'lava', flame: 'fire', rough: 0.8, pitGlow: 1.0 },
  // Dark bone-stone (the 2D floor's 0x70584e tint), a coal-red pit (HOARD_RIM 0xd8382a), gold everywhere.
  hoard: { tile: '#5e4a42', wall: '#a88a80', ground: '#100806', hemi: ['#d8b8a8', '#2a1410', 1.4], key: '#ffe0b8', lamp: '#ffc88a', backLight: '#e09040', frontLight: '#ff6a48', bg: '#080403', fog: '#120605', mote: [3, 1.0, 0.7], pit: 'lava', flame: 'fire', rough: 0.85, pitGlow: 0.75, pitTint: [1.1, 0.55, 0.5] },
  // Frozen slate (COLD_FLOOR 0x7e98c4), a frozen pit, dim and cold: the Hearthcoals' warmth should be the light that matters.
  coldmarrow: { tile: '#5c6c88', wall: '#a8bcd8', ground: '#070a10', hemi: ['#b8d0f0', '#141c2c', 1.2], key: '#d8e8ff', lamp: '#ffc890', backLight: '#8ab8ff', frontLight: '#ffb070', bg: '#04060a', fog: '#0a0e18', mote: [1.8, 2.2, 2.8], pit: 'ice', flame: 'pale', rough: 0.3, pitGlow: 0.8 },
  // Oily olive brass (0x9aa070), the gold Downstroke plate and red Rivets read on it.
  pressworks: { tile: '#6a6e4c', wall: '#bab890', ground: '#0e0e08', hemi: ['#e0dcb0', '#262414', 1.35], key: '#fff0c8', lamp: '#ffd090', backLight: '#ffb050', frontLight: '#ff9a48', bg: '#080806', fog: '#12110a', mote: [2.8, 2.2, 0.9], pit: 'lava', flame: 'fire', rough: 0.5, pitGlow: 0.7 },
  // Sooty blue-grey cast iron (0x606878), so the Colossus's hot back and the Sweep read warm.
  smeltery: { tile: '#4e5462', wall: '#9aa0b0', ground: '#0a0b0e', hemi: ['#c0c8d8', '#1c1e26', 1.35], key: '#e8ecf8', lamp: '#ffc890', backLight: '#ff7a2a', frontLight: '#ffa050', bg: '#060608', fog: '#0e0f14', mote: [3, 1.4, 0.5], pit: 'lava', flame: 'fire', rough: 0.6, pitGlow: 0.9 },
  // Grey-green harbour water (0x6e8a80) for a floor, so the pale rafts and the drain read on it.
  wrackline: { tile: '#4a6a62', wall: '#98aca4', ground: '#081010', hemi: ['#c0d4d0', '#18262a', 1.4], key: '#e4f0f0', lamp: '#ffd8b0', backLight: '#9ad0d0', frontLight: '#ffb070', bg: '#050909', fog: '#0a1414', mote: [1.6, 2.2, 2.1], pit: 'water', flame: 'fire', rough: 0.3, pitGlow: 0.8 },
  hammerdeep: { tile: '#5c5a66', wall: '#aaa6ba', ground: '#0e0d12', hemi: ['#bcbcd4', '#24222c', 1.4], key: '#e6e6f6', lamp: '#ffd2a0', backLight: '#c4ccff', frontLight: '#ff9a58', bg: '#070709', fog: '#0d0c12', mote: [1.5, 1.6, 2.2], pit: 'lava', flame: 'pale', rough: 0.55, pitGlow: 0.42 },
};
/** Which room a dungeon gets. */
const OWN_ROOMS: readonly string[] = ['kiln', 'foundry', 'hammerdeep', 'glarewell', 'ashvents', 'crucible', 'hoard', 'coldmarrow', 'pressworks', 'smeltery', 'wrackline'];
export const roomOf = (dungeonId: string | undefined): RoomId => (dungeonId && OWN_ROOMS.includes(dungeonId) ? (dungeonId as RoomId) : 'flue');

/**
 * A flame's colour up a cone (ConeGeometry's v runs 0 at the base to 1 at the tip): gold at the base to deep
 * orange at the tip. A flat colour read as one pale blob once bloom spread it (mobile's 568x320 check, 23 Nov).
 */
/**
 * The foreground occluder (HD-2D step 2b): the dark near-side of a Kiln room, out of focus along the bottom of the
 * screen, as in Octopath's towns. A soot rubble bank with broken brick piers and two cracked jars, in silhouette, the
 * piers' tops caught faintly by the room's light (soot, never glow). Small and linear-filtered, so it reads soft even
 * before the tilt-shift blurs it. It tiles left to right. The Foundry and the Glarewell have their own (foundryOccluder,
 * glarewellOccluder).
 */
function occluderCanvas(id: RoomId = 'kiln'): HTMLCanvasElement {
  const W = 256, H = 48, c = mk(W, H), k = c.getContext('2d')!;
  let seed = 7;
  const r = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
  if (id === 'foundry') return foundryOccluder(c, k, W, H, r);
  if (id === 'glarewell') return glarewellOccluder(c, k, W, H, r);
  if (id === 'coldmarrow') return coldmarrowOccluder(c, k, W, H, r);
  if (id === 'wrackline') return wracklineOccluder(c, k, W, H, r);
  k.fillStyle = MASTER.soot[1];
  // The rubble bank: whole periods only, so the two ends meet.
  k.beginPath(); k.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) k.lineTo(x, H - 9 - 4 * Math.sin((x / W) * Math.PI * 6) - 2 * Math.sin((x / W) * Math.PI * 22) - (x > 0 && x < W ? r(0, 2.5) : 0));
  k.lineTo(W, H); k.closePath(); k.fill();
  // Broken brick piers, jagged on top, with the near edge of the top lit (soot[3]).
  for (const [x, w, h] of [[22, 17, 40], [118, 13, 28], [196, 20, 44]]) {
    k.fillStyle = MASTER.soot[1];
    k.beginPath(); k.moveTo(x, H); k.lineTo(x, H - h);
    for (let i = 1; i <= 4; i++) k.lineTo(x + (w * i) / 4, H - h + (i % 2 ? r(3, 7) : r(0, 2)));
    k.lineTo(x + w, H); k.closePath(); k.fill();
    k.fillStyle = MASTER.soot[3]; k.fillRect(x, H - h, 2, 1);
  }
  // Two cracked jars on the bank.
  for (const [x, rr] of [[70, 8], [160, 6]]) {
    k.fillStyle = MASTER.soot[1];
    k.beginPath(); k.ellipse(x, H - 10 - rr, rr, rr * 1.1, 0, 0, Math.PI * 2); k.fill();
    k.fillRect(x - rr * 0.45, H - 10 - rr * 2.3, rr * 0.9, rr * 0.5);
    k.fillStyle = MASTER.soot[3]; k.fillRect(x - rr * 0.5, H - 10 - rr * 2.05, rr * 0.35, 1);
  }
  return c;
}

/**
 * The Drowned Foundry's foreground (HD-2D step 2b for the Foundry, 30 Nov): a silted slate bank in silhouette with a
 * fallen pipe run along it (flanged joints, one end snapped and drooping), a stopcock with its valve wheel, a rusted
 * stub of a sunken boiler and a hanging chain. The pipe's top and the wheel's rim catch a thin line of the lamps' teal
 * (the place's verdigris accent darkened, never glow). Tiles left to right like the Kiln's.
 */
function foundryOccluder(c: HTMLCanvasElement, k: CanvasRenderingContext2D, W: number, H: number, r: (a: number, b: number) => number): HTMLCanvasElement {
  // Shapes are kept thick: the tilt-shift blurs this strip hard, and a thin pipe or wheel spoke blurred away to nothing.
  const dark = MASTER.soot[1], lit = '#1f4a42';
  k.fillStyle = dark;
  // The silt bank: whole periods only, so the two ends meet.
  k.beginPath(); k.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) k.lineTo(x, H - 11 - 4 * Math.sin((x / W) * Math.PI * 4) - 2 * Math.sin((x / W) * Math.PI * 18) - (x > 0 && x < W ? r(0, 2) : 0));
  k.lineTo(W, H); k.closePath(); k.fill();
  // The fallen pipe run, 10 px thick, from the left edge to x 132, its end snapped and drooping into the silt.
  const py = H - 25, pt = 10;
  k.fillRect(0, py, 132, pt);
  k.save(); k.translate(132, py); k.rotate(0.4); k.fillRect(0, 0, 20, pt); k.fillStyle = lit; k.fillRect(0, 0, 20, 1); k.restore();
  k.fillStyle = lit; k.fillRect(0, py, 132, 1);
  // Flanges every 44 px (and at the tile's seam), each with a lit rim.
  for (const x of [44, 88]) { k.fillStyle = dark; k.fillRect(x - 3, py - 3, 7, pt + 6); k.fillStyle = lit; k.fillRect(x - 3, py - 3, 7, 1); }
  k.fillStyle = dark; k.fillRect(0, py - 3, 4, pt + 6); k.fillRect(W - 4, py - 3, 4, pt + 6); k.fillRect(W - 14, py, 14, pt);
  k.fillStyle = lit; k.fillRect(0, py - 3, 4, 1); k.fillRect(W - 14, py, 14, 1);
  // A stopcock on the pipe with its valve wheel (a thick ring with a cross of spokes).
  const vx = 66, vy = py - 12;
  k.fillStyle = dark; k.fillRect(vx - 3, vy, 6, 12);
  k.strokeStyle = dark; k.lineWidth = 3.5; k.beginPath(); k.arc(vx, vy - 3, 8, 0, Math.PI * 2); k.stroke();
  k.lineWidth = 2.5; k.beginPath(); k.moveTo(vx - 8, vy - 3); k.lineTo(vx + 8, vy - 3); k.moveTo(vx, vy - 11); k.lineTo(vx, vy + 5); k.stroke();
  k.strokeStyle = lit; k.lineWidth = 1; k.beginPath(); k.arc(vx, vy - 3, 9.5, Math.PI * 1.1, Math.PI * 1.7); k.stroke();
  // The stub of a sunken boiler: a squat drum with a domed shoulder, a stack and two riveted bands.
  const bx = 186, bw = 40, bh = 38;
  k.fillStyle = dark; k.fillRect(bx, H - bh, bw, bh);
  k.beginPath(); k.ellipse(bx + bw / 2, H - bh, bw / 2, 8, 0, Math.PI, 0); k.fill();
  k.fillRect(bx + bw / 2 - 4, H - bh - 9 - 6, 8, 10);
  k.fillStyle = lit; k.fillRect(bx + 3, H - bh - 3, 6, 1); k.fillRect(bx + bw / 2 - 4, H - bh - 15, 8, 1);
  for (const y of [H - bh + 10, H - bh + 24]) { k.fillStyle = MASTER.soot[2]; k.fillRect(bx - 1, y, bw + 2, 3); }
  // A pipe riser standing out of the silt with an elbow turned toward the boiler, its end open.
  k.fillStyle = dark; k.fillRect(156, H - 40, 8, 32); k.fillRect(156, H - 40, 20, 8); k.fillRect(174, H - 43, 5, 14);
  k.fillStyle = lit; k.fillRect(156, H - 40, 18, 1);
  return c;
}

/**
 * The Glarewell's foreground (HD-2D step 2b for the Glarewell, 30 Nov): the observatory's near side in silhouette, black
 * shadow under white glare. A low bank of fallen masonry, two broken pillar stumps (the pillars you hide behind), a
 * toppled telescope on its splayed tripod, a lens frame standing on edge and a cluster of crystal shards. Only the tops
 * catch the glare from above, a thin line of the place's brass darkened (never glow). Tiles left to right like the Kiln's.
 */
function glarewellOccluder(c: HTMLCanvasElement, k: CanvasRenderingContext2D, W: number, H: number, r: (a: number, b: number) => number): HTMLCanvasElement {
  // Thick shapes only (the tilt-shift blurs this strip hard; a thin tube or ring blurred away on the Foundry's first try).
  const dark = MASTER.soot[1], lit = '#4a3c1e';
  k.fillStyle = dark;
  // The masonry bank: whole periods only, so the two ends meet; a few squared blocks break its line.
  k.beginPath(); k.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) k.lineTo(x, H - 10 - 3 * Math.sin((x / W) * Math.PI * 6) - (x > 0 && x < W ? r(0, 2) : 0));
  k.lineTo(W, H); k.closePath(); k.fill();
  for (const [x, w, h] of [[30, 16, 16], [118, 14, 15], [232, 18, 17]] as const) { k.fillStyle = dark; k.fillRect(x, H - h, w, h); k.fillStyle = lit; k.fillRect(x, H - h, w, 1); }
  // Two broken pillar stumps: fluted shafts with a jagged top, one tall, one short, each on a square base.
  for (const [x, h, w] of [[10, 40, 15], [208, 30, 13]] as const) {
    k.fillStyle = dark; k.fillRect(x - 3, H - 8, w + 6, 8);
    k.beginPath(); k.moveTo(x, H - 8); k.lineTo(x, H - h + 3); k.lineTo(x + w * 0.3, H - h); k.lineTo(x + w * 0.55, H - h + 5); k.lineTo(x + w * 0.8, H - h + 1); k.lineTo(x + w, H - h + 6); k.lineTo(x + w, H - 8); k.closePath(); k.fill();
    k.fillStyle = MASTER.soot[2]; for (const f of [0.33, 0.66]) k.fillRect(x + w * f, H - h + 8, 1, h - 16);
    k.fillStyle = lit; k.fillRect(x, H - h + 3, Math.round(w * 0.3), 1); k.fillRect(x - 3, H - 8, 3, 1);
  }
  // A toppled telescope: a thick tube lying aslant on its splayed tripod, its wide end down in the rubble.
  k.save(); k.translate(52, H - 20); k.rotate(-0.28);
  k.fillStyle = dark; k.fillRect(0, -5, 52, 10); k.fillRect(48, -7, 8, 14); k.fillRect(-4, -4, 6, 8);
  k.fillStyle = lit; k.fillRect(0, -5, 48, 1); k.fillRect(48, -7, 8, 1);
  k.restore();
  k.strokeStyle = dark; k.lineWidth = 4; k.beginPath();
  k.moveTo(78, H - 28); k.lineTo(68, H - 6); k.moveTo(78, H - 28); k.lineTo(90, H - 6); k.moveTo(78, H - 28); k.lineTo(80, H - 4); k.stroke();
  // A lens frame standing on edge in the rubble: a thick ring on a short post.
  const lx = 160, ly = H - 26;
  k.fillStyle = dark; k.fillRect(lx - 3, ly + 8, 6, 18);
  k.strokeStyle = dark; k.lineWidth = 4.5; k.beginPath(); k.arc(lx, ly, 10, 0, Math.PI * 2); k.stroke();
  k.strokeStyle = lit; k.lineWidth = 1; k.beginPath(); k.arc(lx, ly, 12, Math.PI * 1.1, Math.PI * 1.8); k.stroke();
  // Crystal shards: a cluster of tall slivers leaning out of the bank, each with a lit edge on top.
  k.fillStyle = dark;
  for (const [x, h, lean, w] of [[184, 22, -4, 7], [191, 30, 2, 8], [199, 18, 5, 6]] as const) {
    k.beginPath(); k.moveTo(x - w / 2, H - 6); k.lineTo(x + lean, H - 6 - h); k.lineTo(x + w / 2, H - 6); k.closePath(); k.fill();
  }
  k.fillStyle = lit; k.fillRect(190, H - 34, 3, 1); k.fillRect(183, H - 27, 2, 1);
  return c;
}

/**
 * The Coldmarrow's foreground (HD-2D step 2b for the Coldmarrow, 30 Nov): the bottom of the world's near side in
 * silhouette, where even the Court's fire died. A bank of drifted rime over the slate, the stump of a fallen arch with
 * icicles hanging from its broken lintel, a cold brazier tipped on its side with its dead coals spilled, a cracked clay
 * jar frozen to the floor and a spur of ice. No warm light at all (your coal is the only light): the tops catch only a
 * thin line of dim frost, never glow. Tiles left to right like the Kiln's.
 */
function coldmarrowOccluder(c: HTMLCanvasElement, k: CanvasRenderingContext2D, W: number, H: number, r: (a: number, b: number) => number): HTMLCanvasElement {
  // Thick shapes only (the tilt-shift blurs this strip hard; thin icicles must be wide at the root to survive it).
  const dark = '#0a0d14', lit = '#33435a';
  k.fillStyle = dark;
  // The rime drift: whole periods only, so the two ends meet; soft, rounded swells like banked snow.
  k.beginPath(); k.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) k.lineTo(x, H - 11 - 4 * Math.sin((x / W) * Math.PI * 4 + 0.6) - (x > 0 && x < W ? r(0, 1.5) : 0));
  k.lineTo(W, H); k.closePath(); k.fill();
  k.fillStyle = lit;
  for (let x = 0; x < W; x += 4) { const y = H - 11 - 4 * Math.sin((x / W) * Math.PI * 4 + 0.6); if (Math.sin((x / W) * Math.PI * 4 + 0.6) > 0.3) k.fillRect(x, Math.round(y), 4, 1); }
  // The stump of a fallen arch: one leg standing, its lintel snapped off aslant, icicles hanging from the break.
  const ax = 14, aw = 16, ah = 42;
  k.fillStyle = dark; k.fillRect(ax, H - ah, aw, ah);
  k.beginPath(); k.moveTo(ax, H - ah); k.lineTo(ax + aw + 26, H - ah - 4); k.lineTo(ax + aw + 30, H - ah + 6); k.lineTo(ax + aw, H - ah + 9); k.closePath(); k.fill();
  for (const [x, len] of [[ax + aw + 4, 9], [ax + aw + 12, 13], [ax + aw + 20, 7], [ax + aw + 27, 10]] as const) {
    k.beginPath(); k.moveTo(x - 3, H - ah + 6); k.lineTo(x, H - ah + 6 + len); k.lineTo(x + 3, H - ah + 5); k.closePath(); k.fill();
  }
  k.fillStyle = lit; k.fillRect(ax, H - ah, aw, 1); k.fillRect(ax + aw, H - ah - 1, 24, 1);
  // A cold brazier tipped on its side: the bowl on its rim, its stem and foot sticking up, dead coals spilled.
  const bx = 96, by = H - 14;
  k.fillStyle = dark; k.beginPath(); k.ellipse(bx, by, 15, 11, -0.5, 0, Math.PI * 2); k.fill();
  k.save(); k.translate(bx + 8, by - 8); k.rotate(-0.95); k.fillRect(0, -3, 20, 6); k.fillRect(18, -8, 5, 16); k.restore();
  for (const [x, y, rr] of [[118, H - 9, 4], [126, H - 8, 3], [111, H - 7, 3]] as const) { k.beginPath(); k.arc(x, y, rr, 0, Math.PI * 2); k.fill(); }
  k.fillStyle = lit; k.fillRect(bx - 10, by - 10, 9, 1);
  // A cracked clay jar frozen to the floor: a round belly with a short neck and a lid of rime.
  const jx = 168, jy = H - 18;
  k.fillStyle = dark; k.beginPath(); k.ellipse(jx, jy, 14, 15, 0, 0, Math.PI * 2); k.fill();
  k.fillRect(jx - 6, jy - 21, 12, 8); k.fillRect(jx - 9, jy - 23, 18, 4);
  k.fillStyle = lit; k.fillRect(jx - 9, jy - 23, 18, 1); k.fillRect(jx - 12, jy - 9, 4, 1);
  // A spur of ice: three thick blades leaning out of the drift, lit along their tops.
  k.fillStyle = dark;
  for (const [x, h, lean, w] of [[212, 26, -5, 9], [222, 34, 3, 10], [233, 20, 6, 8]] as const) {
    k.beginPath(); k.moveTo(x - w / 2, H - 8); k.lineTo(x + lean, H - 8 - h); k.lineTo(x + w / 2, H - 8); k.closePath(); k.fill();
  }
  k.fillStyle = lit; k.fillRect(224, H - 42, 2, 1); k.fillRect(206, H - 33, 2, 1); k.fillRect(238, H - 28, 2, 1);
  return c;
}

/**
 * The Wrackline's foreground (HD-2D step 2b for the Wrackline, 30 Nov): the near edge of the quay in silhouette, where
 * the stolen fire came ashore. The quay's dressed edge stones with black water lapping below them, a squat iron bollard
 * with its mooring rope slung over, a rowboat hauled out keel-up, a crate on a barrel, a coil of rope and a fouled
 * anchor leaning on the edge. Only the tops are a shade lighter, a thin cool line: an amber one blurred into a row of
 * yellow lumps (batch 18 step 12). Tiles left to right like the Kiln's.
 */
function wracklineOccluder(c: HTMLCanvasElement, k: CanvasRenderingContext2D, W: number, H: number, r: (a: number, b: number) => number): HTMLCanvasElement {
  // Thick shapes only (the tilt-shift blurs this strip hard; thin rope or chain blurs away, as the Foundry's pipe did).
  const dark = '#080d10', lit = '#1f2a2c', wet = '#121c20';
  k.fillStyle = dark;
  // The quay edge: a flat course of dressed stones, a few a little proud or sunk; whole stones only, so the ends meet.
  const top = H - 10;
  k.fillRect(0, top, W, H - top);
  for (let x = 0; x < W; x += 16) {
    const dy = Math.round(r(-1.5, 1.5));
    k.fillStyle = dark; k.fillRect(x, top + dy, 16, H - top - dy);
    k.fillStyle = lit; k.fillRect(x + 1, top + dy, 14, 1);
    k.fillStyle = wet; k.fillRect(x + 15, top + dy + 2, 1, H - top - dy - 2);
  }
  // A squat iron bollard: a waisted post with a wide cap, the mooring rope slung over it in a thick loop.
  const bx = 22;
  k.fillStyle = dark; k.fillRect(bx - 6, top - 14, 12, 14); k.fillRect(bx - 9, top - 19, 18, 6); k.fillRect(bx - 4, top - 13, 8, 2);
  k.strokeStyle = dark; k.lineWidth = 4; k.beginPath(); k.moveTo(bx - 7, top - 12); k.quadraticCurveTo(bx - 20, top - 4, bx - 30, top + 2); k.stroke();
  k.beginPath(); k.moveTo(bx + 7, top - 12); k.quadraticCurveTo(bx + 18, top - 2, bx + 22, top + 4); k.stroke();
  k.fillStyle = lit; k.fillRect(bx - 9, top - 19, 18, 1);
  // A rowboat hauled out keel-up on the stones: a long low hull, bow lifted, a keel line along its back.
  k.save(); k.translate(78, top - 2); k.rotate(-0.08);
  k.fillStyle = dark; k.beginPath(); k.moveTo(-34, 0); k.quadraticCurveTo(-30, -16, 0, -17); k.quadraticCurveTo(30, -17, 38, -6); k.lineTo(36, 0); k.closePath(); k.fill();
  k.fillRect(-30, -19, 62, 3);
  k.fillStyle = lit; k.fillRect(-28, -19, 58, 1);
  k.restore();
  // A crate on a barrel, ready to load: the barrel's swell, its hoops, the crate square on top.
  const cx = 148;
  k.fillStyle = dark; k.beginPath(); k.ellipse(cx, top - 10, 11, 12, 0, 0, Math.PI * 2); k.fill(); k.fillRect(cx - 9, top - 20, 18, 20);
  k.fillStyle = wet; k.fillRect(cx - 10, top - 15, 20, 1); k.fillRect(cx - 10, top - 6, 20, 1);
  k.fillStyle = dark; k.fillRect(cx - 12, top - 38, 24, 18);
  k.fillStyle = lit; k.fillRect(cx - 12, top - 38, 24, 1); k.fillStyle = wet; k.fillRect(cx - 1, top - 37, 2, 16);
  // A coil of rope beside it: a fat low ring, lit along its top.
  k.fillStyle = dark; k.beginPath(); k.ellipse(176, top - 3, 12, 6, 0, 0, Math.PI * 2); k.fill();
  k.fillStyle = lit; k.fillRect(169, top - 9, 13, 1);
  // An anchor leaning on the edge: a short thick shank with its ring and stock, and the broad arms curving up either
  // side to fluke points, all of it above the stones so it reads as an anchor, not a cross, once blurred.
  k.save(); k.translate(222, top - 2); k.rotate(0.18);
  k.fillStyle = dark; k.fillRect(-3, -30, 6, 26); k.fillRect(-10, -27, 20, 4);
  k.beginPath(); k.arc(0, -33, 4.5, 0, Math.PI * 2); k.fill();
  k.strokeStyle = dark; k.lineWidth = 5; k.beginPath(); k.arc(0, -16, 14, Math.PI * 0.05, Math.PI * 0.95); k.stroke();
  for (const sx of [-1, 1]) { k.beginPath(); k.moveTo(sx * 9, -15); k.lineTo(sx * 19, -21); k.lineTo(sx * 15, -10); k.closePath(); k.fill(); }
  k.fillStyle = lit; k.fillRect(-10, -27, 20, 1); k.fillRect(-19, -21, 4, 1); k.fillRect(15, -21, 4, 1);
  k.restore();
  return c;
}

function flameCanvas(kind: 'fire' | 'teal' | 'pale' = 'fire') {
  const c = mk(8, 64), k = c.getContext('2d')!, g = k.createLinearGradient(0, 64, 0, 0);
  // The Foundry's lamps burn sea-glass teal, like its boilers' gauges.
  // Hammerdeep's lanterns burn pale, cold white-blue (client/textures.ts deepLantern, paleLight).
  if (kind === 'pale') { g.addColorStop(0, '#f4f6ff'); g.addColorStop(0.35, '#b8c4f0'); g.addColorStop(0.75, '#5a64a0'); g.addColorStop(1, '#1e2244'); }
  else if (kind === 'teal') { g.addColorStop(0, '#d8fff4'); g.addColorStop(0.35, '#4fe3c1'); g.addColorStop(0.75, '#178a7c'); g.addColorStop(1, '#063a36'); }
  else { g.addColorStop(0, '#ffd27a'); g.addColorStop(0.35, '#ff9a3a'); g.addColorStop(0.75, '#d8480e'); g.addColorStop(1, '#7a1a04'); }
  k.fillStyle = g; k.fillRect(0, 0, 8, 64); return c;
}

/** A beehive kiln's mouth: an arch of fire, white-gold at the heart (colours stay under 1, so bloom gives the glow). */
function archCanvas() {
  const c = mk(128, 160), k = c.getContext('2d')!;
  k.beginPath(); k.moveTo(14, 160); k.lineTo(14, 70); k.arc(64, 70, 50, Math.PI, 0); k.lineTo(114, 160); k.closePath();
  const g = k.createRadialGradient(64, 130, 6, 64, 110, 96);
  g.addColorStop(0, '#fff0b8'); g.addColorStop(0.35, '#ffa040'); g.addColorStop(0.8, '#b8380c'); g.addColorStop(1, '#5a1404');
  k.fillStyle = g; k.fill();
  // Licks of flame rising from the floor of the mouth.
  k.fillStyle = 'rgba(255,236,170,0.75)';
  for (const [x, h] of [[44, 54], [64, 72], [86, 50]]) { k.beginPath(); k.moveTo(x - 9, 160); k.quadraticCurveTo(x - 6, 160 - h * 0.6, x, 160 - h); k.quadraticCurveTo(x + 6, 160 - h * 0.6, x + 9, 160); k.fill(); }
  return c;
}

/**
 * The Kiln boss room in the clay glaze (11 Dec 2026, art direction rules 1, 2, 4, 5): the map rooms' pixel flagstones,
 * clay brick and sand coping (kilnroom.ts) on the walls, kilns, piers, curb and terrace; textures carry the colour, so
 * the tints are near white. The back light (the great kiln) is a warm pool, the front light cool and dim.
 */
const KILN_CLAY = { stone: '#8a7a74', floor: '#d6cec8', wall: '#d8ccc6', kiln: '#e8dcd4', terrace: '#c8bab2', coping: '#d4ccc4', backI: 22, backD: 14, front: '#a4a8c4', frontI: 8 };
/**
 * The Drowned Foundry's boss room in the clay glaze (11 Dec 2026, after KILN_CLAY): the Foundry map rooms' look
 * (PLACE_LOOK.foundry: wet slate flags, slate ashlar weeping verdigris, rusted iron plate) on the floor, wall, gantry,
 * curb and wall piers, so the boss door no longer changes art style. Textures carry the colour, so tints sit near
 * white. `stone` is the map's Cistern floor colour. Light (rule 5): the teal gauges at the back stay the room's lamp,
 * a smaller pool; the front light, where nothing burns, goes from warm orange to the map's cool, dim follow light.
 */
const FOUNDRY_CLAY = { stone: '#4e5a58', floor: '#dcdcdc', wall: '#d4d8d8', face: '#c8cccc', cap: '#d8d8d8', backI: 24, backD: 16, front: '#a8bcc4', frontI: 8 };
/**
 * The Glarewell's boss room in the clay glaze (11 Dec 2026, after FOUNDRY_CLAY): the Glarewell map rooms' look
 * (PLACE_LOOK.glarewell: grey-violet steel flags, pale dressed stone, aged brass coping) on the floor, wall, viewing
 * gallery, curb and wall piers, so the Glass Heir's door no longer changes art style. `stone` is the Lens gallery's
 * floor colour (the room that guards the boss door). Light (rule 5): the great lens stays the room's warm lamp, a
 * smaller pool; the front light, where nothing burns, goes from strong violet to a cool, dim grey-violet.
 */
const GLARE_CLAY = { stone: '#6a6684', floor: '#dcdae4', wall: '#d8d6e0', face: '#a8a6b8', walk: '#e4e2ec', cap: '#d8d8d8', backI: 24, backD: 16, front: '#aeaac8', frontI: 8 };
/**
 * The Coldmarrow's boss room in the clay glaze (11 Dec 2026, after GLARE_CLAY): the Coldmarrow map rooms' look
 * (PLACE_LOOK.coldmarrow: frozen slate flags, rime-pale frost stone walls and caps) on the floor, wall, frost shelf,
 * arches, curb and wall piers, so the Banked Queen's door no longer changes art style. `stone` is the Dead hearth hall's
 * floor colour (the room that guards the boss door). Light (rule 5, and the place's own rule: no warm colour, the
 * Hearthcoals bring it): the back light stays a cold pool, smaller; the front light was warm orange where nothing burns,
 * now a cool, dim frost grey.
 */
const COLD_CLAY = { stone: '#3c4250', floor: '#d4dce8', wall: '#8a96aa', face: '#9aa6b8', walk: '#d8e0ec', arch: '#eef4fc', cap: '#d8e0ec', backI: 24, backD: 16, front: '#a8b4c8', frontI: 8 };
/**
 * The Wrackline's boss room in the clay glaze (11 Dec 2026, after COLD_CLAY): the Wrackline map rooms' look
 * (PLACE_LOOK.wrackline: sea-slate harbour ashlar weeping weed, sand coping) on the wall, quay face, wall piers and curb,
 * the quay's walk and landing steps in the sand coping, and the wreck and mooring piles in the map's pixel timber, so
 * Aunt Ebb's door no longer changes art style. The floor stays harbour water (no flags: `stone`/`floor` unused). Light:
 * the back light stays a cold sea-green pool, smaller; the front light was warm orange where nothing burns (only the dock
 * lanterns may be amber), now a cool, dim sea grey. `timber` tints the pixel wood darker and wet.
 */
const WRACK_CLAY = { stone: '#4a6a62', floor: '#d8d8d8', wall: '#8a9692', face: '#9aa8a4', walk: '#d8d4cc', cap: '#d8d4cc', timber: '#9a8878', backI: 24, backD: 16, front: '#a8bcbc', frontI: 8 };
/**
 * The Hammerdeep's boss room in the clay glaze (11 Dec 2026, after WRACK_CLAY): the Hammerdeep map rooms' look
 * (PLACE_LOOK.hammerdeep: iron flags, blued steel plate walls bleeding rust, whetstone coping) on the floor, wall, wall
 * piers and curb, so Ondrel's door no longer changes art style. `stone` is the Anvil hall's floor colour (the room that
 * guards the boss door). The three great anvils stand on whetstone plinths (were smooth basalt) and their iron is a
 * plain matte dark iron like the map's Anvil hall anvils (`anvil`; the wall's plate texture on them sank them into the
 * wall), the hammer's haft the map's pixel timber (`haft`). Light (rule 5, nothing glows here but the slag): the back
 * light stays a cold grey-violet pool, smaller; the front light was warm orange where nothing burns, now a cool, dim steel grey.
 */
const HAMMER_CLAY = { stone: '#686674', floor: '#dcdae0', wall: '#8c889c', face: '#aaa6b8', cap: '#a4a2ae', anvil: '#3c3a46', haft: '#8a7060', backI: 24, backD: 16, front: '#aab0c4', frontI: 8 };
/**
 * Batch 5 step 4 (15 Dec 2026): the six later places' boss rooms in the clay glaze, the same way as the launch places
 * (items 15-21 in the visuals brief): floor disc, wall, wall piers and curb in their map rooms' PLACE_LOOK textures; the
 * back light a smaller warm pool at the room's own fire (vents, ladle, furnace, chimneys), the front light cool and dim.
 * The Flue's chimneys and the Smeltery's furnace wear the wall texture too. Their other props are unchanged.
 */
/**
 * Batch 9 fix 1d: the Flue boss room's one chimney, how far back of the middle and how big (was a flue mouth under the
 * fight). Batch 17 step 11q: it stood in the ring (z 3.8, size 4.6) and its brick foot hid the red marks; now it stands off
 * the floor, in the middle of the back wall (in place of the wall's own middle chimney), with the throne beside it. Its
 * fallen soot and bricks (`soot`, flat) lie on the floor before it.
 */
const FLUE_CHIMNEY = { z: 8.3, size: 3.7, soot: { z: 6.8, size: 4.6 } };
/**
 * Batch 6 fix 7n: the Smeltery boss room's floor piece (the sand mould and the molten river), how far back of the middle and
 * how big. Batch 17 step 11k: only what lies flat is in the ring. The Colossus's legs stood on it, in the fight (the boss
 * and the red marks went behind them); they now stand off the floor, astride the furnace's mouth (BOSS_LEGS_BACK).
 */
const SMELT_FOOT = { z: 4.4, size: 5.6 };
/**
 * Batch 8 fix 1a: the Crucible boss room's one great pot, how far back of the middle and how big. Batch 17 step 11k: it
 * stood in the ring (z 4.0, size 4.6) and hid Grandmother Slag for 28% of a fight; now it stands off the floor, under the
 * ladle's pour. Its spill of cooled slag (`spill`, flat) stays where it was.
 */
const CRUCIBLE_POT = { z: 9.0, size: 3.7, spill: { z: 4.0, size: 4.6 } };
const LATER_LIGHT = { backI: 24, backD: 16, front: '#aab0c4', frontI: 8 };
const ASHVENTS_CLAY = { stone: '#6f6467', floor: '#dcdcdc', wall: '#c4bab6', face: '#b4aaa6', cap: '#d8d8d8', ...LATER_LIGHT };
const PRESS_CLAY = { stone: '#646c76', floor: '#dcdcdc', wall: '#c8c0b0', face: '#b8b0a0', cap: '#c8c8c8', ...LATER_LIGHT };
const CRUCIBLE_CLAY = { stone: '#7c3b22', floor: '#bcb0ac', wall: '#c8b4ac', face: '#b8a49c', cap: '#d0d0d0', ...LATER_LIGHT };
const HOARD_CLAY = { stone: '#9c826a', floor: '#dcdcdc', wall: '#c8b8b0', face: '#b8a8a0', cap: '#c8c8c8', ...LATER_LIGHT };
const SMELT_CLAY = { stone: '#3b2a1f', floor: '#dcdcdc', wall: '#b8bcc4', face: '#a8acb4', cap: '#c8ccd4', ...LATER_LIGHT };
const FLUE_CLAY = { stone: '#4a4044', floor: '#9a9aa2', wall: '#b8a8a8', face: '#a89898', cap: '#d4ccc4', ...LATER_LIGHT };
/** The places whose boss rooms wear their map rooms' PLACE_LOOK textures (the Kiln has its own, KILN_CLAY). */
const PLACE_CLAY: Partial<Record<RoomId, typeof FOUNDRY_CLAY & { walk?: string }>> = {
  foundry: FOUNDRY_CLAY, glarewell: GLARE_CLAY, coldmarrow: COLD_CLAY, wrackline: WRACK_CLAY, hammerdeep: HAMMER_CLAY,
  ashvents: ASHVENTS_CLAY, pressworks: PRESS_CLAY, crucible: CRUCIBLE_CLAY, hoard: HOARD_CLAY, smeltery: SMELT_CLAY, flue: FLUE_CLAY,
};
function buildRoom(scene: THREE.Scene, saver: boolean, addLight: (c: string, i: number, d: number, p: THREE.Vector3, s?: number) => void, id: RoomId = 'flue') {
  const th = ROOMS[id];
  /** The boss room's clay look from its place's map rooms (FOUNDRY_CLAY, GLARE_CLAY, COLD_CLAY, WRACK_CLAY, HAMMER_CLAY), or none yet. */
  const pc = PLACE_CLAY[id], look = pc ? PLACE_LOOK[id] : undefined;
  const glows: THREE.MeshBasicMaterial[] = [];
  /** The Kiln's centre kiln mouth, which flares while the three-stage Kiln Mother is inside it. */
  let kilnMouth: THREE.MeshBasicMaterial | null = null;
  /** Where the room's fires burn (kiln mouths, brazier flames), for the fire light on sprites (FIRE). */
  const fires: THREE.Object3D[] = [];
  /** Textures whose offset drifts each frame (the Wrackline's water). */
  const drift: THREE.Texture[] = [];
  const room = new THREE.Group(); scene.add(room);
  const grain = canvasTex(grainCanvas(), { repeat: [1, 1] });
  const tileMat = new THREE.MeshStandardMaterial({ map: grain, roughness: th.rough, metalness: id === 'foundry' ? 0.12 : id === 'hammerdeep' ? 0.35 : 0.02 });
  const cells: [number, number, number][] = [];
  // Tiles at 0.62 units (the handoff's were 1): with the camera over the floor, whole-unit tiles dwarfed the heroes.
  const T = 0.62;
  for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) {
    const px = (x + (z % 2 ? 0.5 : 0)) * T, d = Math.hypot(px, z * T);
    if (d > ROOM_R || (d > 5.6 && Math.random() < 0.06)) continue;
    cells.push([px, z * T, d]);
  }
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.94 * T, 0.25, 0.94 * T), tileMat, cells.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), one = new THREE.Vector3(1, 1, 1);
  cells.forEach(([px, z, d], i) => {
    e.set(rnd(-0.025, 0.025), rnd(-0.04, 0.04), rnd(-0.025, 0.025)); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(px, rnd(-0.03, 0.02), z), q, one); tiles.setMatrixAt(i, m4);
    col.set(th.tile).multiplyScalar(rnd(0.78, 1.08) * (d > 6 ? 0.85 : 1)); tiles.setColorAt(i, col);
  });
  tiles.receiveShadow = true;
  if (id === 'wrackline') {
    // The Wrackline's floor is water: a sheet of harbour at floor height, its ripples drifting (frame()).
    const hw = canvasTex(harbourCanvas(), { repeat: [7, 7] });
    const sea = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R + 0.3, 64), new THREE.MeshStandardMaterial({ map: hw, color: '#d8ece6', roughness: th.rough, metalness: 0.05 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = FLOOR - 0.01; sea.receiveShadow = true; sea.userData.drift = hw; room.add(sea);
    drift.push(hw);
  } else if (id === 'kiln') {
    // KILN_CLAY (11 Dec, art direction rules 1-2): the boss room's floor is the map rooms' pixel flagstones (kilnroom.ts,
    // glaze ramps, nearest filtered, one texel grid with the sprites), one flat disc instead of 700 tinted smooth tiles.
    tiles.geometry.dispose(); tiles.dispose();
    // Batch 6 fix step 7c: with the map rooms' ember light through cracks (kilncracks.ts, in the shader, no extra draw).
    const disc = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R + 0.25, 96).rotateX(-Math.PI / 2), withEmberCracks(worldMapped(new THREE.MeshStandardMaterial({ color: KILN_CLAY.floor, roughness: th.rough }), pixelTex(pixelFloorCanvas(KILN_CLAY.stone, true, KILN_FLOOR)), FLOOR_REPEAT)));
    disc.position.y = FLOOR - 0.005; disc.receiveShadow = true; room.add(disc);
  } else if (pc) {
    // FOUNDRY_CLAY / GLARE_CLAY / COLD_CLAY: the map rooms' flags (PLACE_LOOK ramps), one disc instead of the smooth tiles.
    tiles.geometry.dispose(); tiles.dispose();
    // Batch 6 fix 7m: the Crucible's and the Smeltery's boss rooms have floors of their own (look.bossFloor).
    // Batch 18 row 9: five of them are one canvas the size of the room; its top row is the back of the room, so no flip.
    const bf = look!.bossFloor, ft = pixelTex(bf ? bf.canvas() : pixelFloorCanvas(pc.stone, false, look!.floor, look!.shift, look!.pattern));
    if (bf?.whole) ft.flipY = false;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R + 0.25, 96).rotateX(-Math.PI / 2), worldMapped(new THREE.MeshStandardMaterial({ color: pc.floor, roughness: th.rough, metalness: id === 'foundry' ? 0.12 : id === 'smeltery' ? 0.3 : 0.02 }), ft, bf ? bf.texels * TEXEL : FLOOR_REPEAT, bf?.whole));
    disc.position.y = FLOOR - 0.005; disc.receiveShadow = true; room.add(disc);
    if (id === 'foundry') {
      // Batch 6 fix 7h: standing water over the flags (the dry floor read as the Coldmarrow or the Glarewell), its
      // ripples drifting with the Wrackline's (frame()), drawn first of the see-through things so every mark sits on it.
      const wt = canvasTex(standingWaterCanvas(), { repeat: [7, 7], nearest: true });
      const water = new THREE.Mesh(new THREE.CircleGeometry(ROOM_R + 0.25, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, roughness: 0.25, metalness: 0.1 }));
      water.position.y = FLOOR + 0.004; water.renderOrder = -1; water.receiveShadow = true; room.add(water); drift.push(wt);
    }
  } else room.add(tiles);
  const pp = PLACE_PIT[id];
  const lava = new THREE.Mesh(new THREE.CircleGeometry(7.7, 64), new THREE.MeshBasicMaterial({ map: canvasTex(pp?.pit ? placePitCanvas(pp.pit) : th.pit === 'water' ? waterCanvas() : th.pit === 'void' ? voidCanvas() : th.pit === 'ice' ? iceCanvas() : lavaCanvas()), color: pp?.pit ? new THREE.Color().setScalar(th.pitGlow) : new THREE.Color(...(th.pitTint ?? [1, 1, 1])).multiplyScalar(th.pitGlow) }));
  lava.rotation.x = -Math.PI / 2; lava.position.y = -0.1; room.add(lava);
  const rim = new THREE.Mesh(new THREE.RingGeometry(7.55, 8.3, 96, 1), new THREE.MeshBasicMaterial({ map: canvasTex(pp ? placeRimCanvas(pp.rim) : th.pit === 'water' ? wetRimCanvas() : th.pit === 'void' || th.pit === 'ice' ? paleRimCanvas() : rimCanvas(), { repeat: [12, 1] }), color: pp ? new THREE.Color().setScalar(1) : th.pit === 'lava' ? new THREE.Color(...(th.pitTint ?? [1, 1, 1])).multiplyScalar(1.5 * th.pitGlow) : new THREE.Color().setScalar(0.9) }));
  rim.rotation.x = -Math.PI / 2; rim.position.y = -0.12; room.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: th.ground, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.35; ground.receiveShadow = true; room.add(ground);
  const basalt = new THREE.MeshStandardMaterial({ color: '#3a302c', roughness: 0.8, map: grain });
  const curbN = 60, curb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.55, 0.62), basalt, curbN);
  for (let i = 0; i < curbN; i++) {
    const a = (i / curbN) * Math.PI * 2; e.set(0, a, 0); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.sin(a) * 8.62, -0.05 + rnd(-0.04, 0.04), Math.cos(a) * 8.62), q, one); curb.setMatrixAt(i, m4);
  }
  curb.castShadow = curb.receiveShadow = true;
  /** PLACE_CLAY: the map's wall texture (walls, gantry/gallery face, piers) and cap texture (curb, treads). */
  const placeMat = (tex: () => HTMLCanvasElement, tint: string) => worldMapped(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.6, metalness: 0.08 }), pixelTex(tex()), BRICK_REPEAT);
  if (pc) curb.material = placeMat(look!.cap, pc.cap);
  // The Kiln bakes its curb into one basalt mesh with its kilns' plinths (below); every other room draws it as a batch.
  if (id !== 'kiln') room.add(curb);
  const brick = brickCanvas();
  // The wall wraps all the way round here (the handoff's fixed camera only ever saw the back half).
  /** KILN_CLAY: the Kiln's brick is the map walls' pixel clay brick, sampled in world space (one texel size everywhere). */
  const clayBrick = (tint: string) => worldMapped(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.92 }), pixelTex(kilnBrickCanvas()), BRICK_REPEAT);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.6, 11, 72, 1, true), id === 'kiln' ? clayBrick(KILN_CLAY.wall) : pc ? placeMat(look!.wall, pc.wall) : new THREE.MeshStandardMaterial({ map: canvasTex(brick, { repeat: [28, 5] }), color: th.wall, roughness: 0.92 }));
  (wall.material as THREE.MeshStandardMaterial).side = THREE.BackSide;
  wall.position.y = 5.2; wall.receiveShadow = true; room.add(wall);
  // Dimmer than the handoff's (3.2, 1.25, 0.35): at the brighter exposure, colours over about 1.2 tone-map to white.
  const chimMouth = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.42, 0.1) });
  const chimInner = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.6, 0.18) });
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2526', roughness: 0.5, metalness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c99a3e', roughness: 0.35, metalness: 0.85 });
  if (id === 'flue') {
    // FLUE_CLAY: the chimneys are the map's ash firebrick, their caps its sand coping.
    const chimBrick = placeMat(look!.wall, FLUE_CLAY.face), chimCap = placeMat(look!.cap, FLUE_CLAY.cap);
    // The middle of the wall is the great chimney's (FLUE_CHIMNEY).
    for (const [a, w] of [[Math.PI - 0.78, 2.2], [Math.PI + 0.78, 2.2]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.7, 0, Math.cos(a) * 9.7); g.lookAt(0, 0, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, 13, 1.9), chimBrick);
      body.position.y = 6.2; body.castShadow = body.receiveShadow = true; g.add(body);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.4, 2.2), chimCap); cap.position.set(0, 2.4, 0.1); g.add(cap);
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 1.7), chimMouth); mouth.position.set(0, 1.1, 0.96); g.add(mouth);
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.36, 0.9), chimInner); inner.position.set(0, 0.8, 0.97); g.add(inner);
      room.add(g);
    }
    // The throne stands outside the floor, against the back wall, so it never hides a fight, right of
    // the great chimney and turned to the middle (batch 17 step 11q; it stood behind the chimney).
    const throne = new THREE.Group(); throne.position.set(3.4, FLOOR, -8.5); throne.rotation.y = -0.38;
    // One mesh per material (26 Nov): six meshes with shadows were 12 draws, and the Flue arena's north rim with
    // four heroes reached 106 of 96.
    const brassParts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(3.3, 0.3, 0.8).translate(0, 4.25, 0)], flameParts: THREE.BufferGeometry[] = [];
    for (const x of [-1.55, 1.55]) {
      brassParts.push(new THREE.CylinderGeometry(0.2, 0.24, 4.6, 8).translate(x, 2.3, 0.15));
      flameParts.push(new THREE.ConeGeometry(0.22, 0.6, 8).translate(x, 4.9, 0.15));
    }
    throne.add(new THREE.Mesh(new THREE.BoxGeometry(3.0, 4.2, 0.6).translate(0, 2.1, 0), iron), new THREE.Mesh(mergeGeometries(brassParts), brass), new THREE.Mesh(mergeGeometries(flameParts), chimInner));
    for (const g of [...brassParts, ...flameParts]) g.dispose();
    throne.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; }); room.add(throne);
  } else if (id === 'glarewell') {
    // The great lens, high at the back in a brass ring on two arms, glowing pale gold (the light that burns),
    // and two brass telescopes trained on it. Outside the floor.
    // HD-2D verticality (30 Nov): the lens's arms and the telescopes stand on a raised viewing gallery with two stairs
    // up out of the void (GLARE_GALLERY). The brass is one mesh for the lens ring and arms (no shadow, as before) and one
    // for both telescopes (with shadows): it was 7 meshes and 11 draws, now 3, so the gallery's 2 draws come out ahead.
    const brassG = new THREE.MeshStandardMaterial({ color: '#b8904a', roughness: 0.3, metalness: 0.9 });
    const gal = GLARE_GALLERY, galH = gal.h;
    // GLARE_CLAY: the gallery is the map's pale dressed stone, its face a shade darker. Its walk stays stone: a whole
    // floor of the map's brass coping under the lens shouted gold over the fight (the map keeps brass to thin caps, and
    // so does this room, on its curb).
    buildTerrace(room, gal, placeMat(look!.wall, GLARE_CLAY.face), placeMat(look!.wall, GLARE_CLAY.walk));
    const lg = new THREE.Group(); lg.position.set(0, 6.2 + galH, -9.6); lg.rotation.x = 0.35; lg.updateMatrix();
    const lensMat = new THREE.MeshBasicMaterial({ map: canvasTex(dotCanvas('rgba(255,246,214,1)', 'rgba(220,170,90,0.75)')), transparent: true }); lensMat.userData.base = lensMat.color.clone(); glows.push(lensMat);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(2.2, 40), lensMat); lg.add(lens);
    // The lens's glare lights the sprites' edges and tops (FIRE), pale gold and strong: it hangs high and far back.
    Object.assign(lens.userData, { fireCol: GLARE_LENS, fireK: GLARE_LENS_K }); fires.push(lens);
    const lensParts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(2.3, 0.18, 10, 48)];
    for (const x of [-2.6, 2.6]) lensParts.push(new THREE.BoxGeometry(0.22, 7, 0.22).translate(x, -3.3, -0.3));
    const lensFrame = new THREE.Mesh(mergeGeometries(lensParts.map((q) => q.index ? q.toNonIndexed() : q).map((q) => q.applyMatrix4(lg.matrix))), brassG);
    for (const q of lensParts) q.dispose();
    room.add(lg, lensFrame);
    const scopeParts: THREE.BufferGeometry[] = [];
    for (const a of [Math.PI - 0.75, Math.PI + 0.75]) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.6, galH, Math.cos(a) * 9.6); g.lookAt(0, galH, 0); g.updateMatrix();
      const tube = new THREE.Object3D(); tube.position.set(0, 2.9, 0.2); tube.rotation.x = -0.9; tube.rotation.z = a > Math.PI ? -0.5 : 0.5; tube.updateMatrix();
      scopeParts.push(
        new THREE.CylinderGeometry(0.12, 0.2, 2.6, 8).translate(0, 1.3, 0).applyMatrix4(g.matrix),
        new THREE.CylinderGeometry(0.28, 0.42, 3.2, 14).applyMatrix4(tube.matrix).applyMatrix4(g.matrix),
      );
    }
    const scopes = new THREE.Mesh(mergeGeometries(scopeParts.map((q) => q.index ? q.toNonIndexed() : q)), brassG);
    scopes.castShadow = scopes.receiveShadow = true; room.add(scopes);
    for (const q of scopeParts) q.dispose();
  } else if (id === 'ashvents') {
    // Three fumaroles: ash-rock cones with a gold vent glowing in each crater and smoke rising into the dark.
    // They open a window over the boss (seethrough.ts): at the wall the middle one cut Cousin Fork's heads off.
    const ashRock = seeThrough(new THREE.MeshStandardMaterial({ color: '#6a5a54', roughness: 0.95, map: grain }));
    const smoke = new THREE.MeshBasicMaterial({ map: puffTex(['rgba(84,72,70,0.4)', 'rgba(118,102,98,0.42)', 'rgba(150,134,126,0.45)'], 72), transparent: true, depthWrite: false });
    for (const [a, r] of [[Math.PI, 2.2], [Math.PI - 0.8, 1.6], [Math.PI + 0.8, 1.6]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.5, 0, Math.cos(a) * 9.5); g.lookAt(0, 0, 0);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r, r * 1.5, 9, 1), ashRock); cone.position.y = r * 0.75 - 0.1; g.add(cone);
      const vm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.3) }); vm.userData.base = vm.color.clone(); glows.push(vm);
      const vent = new THREE.Mesh(new THREE.CircleGeometry(r * 0.26, 12), vm); vent.rotation.x = -Math.PI / 2; vent.position.y = r * 1.5 - 0.09; g.add(vent);
      for (let j = 0; j < 3; j++) { const puff = new THREE.Mesh(new THREE.PlaneGeometry(r * (1 + j * 0.5), r * (1 + j * 0.5)), smoke); puff.position.y = r * 1.5 + 0.8 + j * 1.3; g.add(puff); }
      cone.castShadow = cone.receiveShadow = true;
      room.add(g);
    }
  } else if (id === 'crucible') {
    // A giant ladle tilted on a frame at the back, pouring a molten stream into the pit. Outside the floor.
    const ironC = new THREE.MeshStandardMaterial({ color: '#3a302c', roughness: 0.55, metalness: 0.7 });
    const molten = seeThrough(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.5, 0.14) })); molten.userData.base = molten.color.clone(); glows.push(molten);
    const lg = new THREE.Group(); lg.position.set(0, 0, -9.3);
    for (const x of [-2.4, 2.4]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4), ironC); post.position.set(x, 3, 0); lg.add(post); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.4, 0.4), ironC); beam.position.y = 6; lg.add(beam);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), ironC); bowl.position.set(0, 4.2, 0); bowl.rotation.x = -0.7; lg.add(bowl);
    const melt = new THREE.Mesh(new THREE.CircleGeometry(1.42, 20), molten); melt.position.set(0, 4.2, 0); melt.rotation.x = -Math.PI / 2 - 0.7; lg.add(melt);
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 4.4, 8), molten); stream.position.set(0, 2.0, 1.25); lg.add(stream);
    lg.traverse((o) => { if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== molten) o.castShadow = o.receiveShadow = true; });
    room.add(lg);
    // Batch 8 fix 1a: the two small crucibles banked either side went (pots in the corners read as the Kiln's); the
    // room's one pot is Grandmother Slag's great pot at the back of the ring (CRUCIBLE_POT).
  } else if (id === 'hoard') {
    // Old Vorhulm's hoard: a great mound of gold at the back with bones and a few ribs sticking out of it, two
    // smaller heaps beside it. Outside the floor.
    const gold = new THREE.MeshStandardMaterial({ color: '#c09038', roughness: 0.5, metalness: 0.65, emissive: new THREE.Color('#140a02') });
    const bone = new THREE.MeshStandardMaterial({ color: '#d8ccb4', roughness: 0.8 });
    for (const [a, r] of [[Math.PI, 3.4], [Math.PI - 0.85, 2.0], [Math.PI + 0.85, 2.0]] as const) {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold);
      mound.scale.y = 0.55; mound.position.set(Math.sin(a) * (9.4 + r * 0.25), -0.1, Math.cos(a) * (9.4 + r * 0.25)); mound.castShadow = mound.receiveShadow = true; room.add(mound);
    }
    // A ribcage half-buried in the big mound: arcs of bone, one draw call.
    const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(0.9, 0.07, 6, 16, Math.PI), bone, 8);
    for (let k = 0; k < 8; k++) {
      const a = Math.PI + (k - 3.5) * 0.11; e.set(0.25, a + Math.PI / 2, 0); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(Math.sin(a) * 10.4, 1.25 - Math.abs(k - 3.5) * 0.09, Math.cos(a) * 10.4), q, one); ribs.setMatrixAt(k, m4);
    }
    ribs.castShadow = true; room.add(ribs);
  } else if (id === 'coldmarrow') {
    // Three ice-crusted stone arches against the back wall (coldArch), hung with icicles, frost on their caps.
    // HD-2D verticality (30 Nov): the arches stand on a frost shelf, a raised walk of rimed slate round the back with
    // two stairs climbing to it out of the frozen pit either side of the great arch (COLD_SHELF). The arches were a mesh
    // per part casting shadows (12 meshes, about 24 draws); now all their stone is one mesh and all their ice caps one.
    // COLD_CLAY: the arches are the map's frost stone ashlar (rime-pale), not smooth blue-grey.
    const frostStone = placeMat(look!.wall, COLD_CLAY.arch);
    const ice = new THREE.MeshStandardMaterial({ color: '#d8ecff', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.85, emissive: new THREE.Color('#182a44') });
    const shelf = COLD_SHELF, shH = shelf.h;
    // COLD_CLAY: the shelf's face is the map's frost stone a shade darker, its walk and stairs the map's frost coping.
    buildTerrace(room, shelf, placeMat(look!.wall, COLD_CLAY.face), placeMat(look!.cap, COLD_CLAY.walk));
    const icicles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 1, 6), ice, 36);
    const stoneParts: THREE.BufferGeometry[] = [], capParts: THREE.BufferGeometry[] = [];
    let ni = 0;
    for (const [a, w] of [[Math.PI, 3.2], [Math.PI - 0.8, 2.2], [Math.PI + 0.8, 2.2]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.6, shH, Math.cos(a) * 9.6); g.lookAt(0, shH, 0); g.updateMatrix();
      for (const x of [-w / 2, w / 2]) stoneParts.push(new THREE.BoxGeometry(0.7, 3.6, 0.8).translate(x, 1.8, 0).applyMatrix4(g.matrix));
      stoneParts.push(new THREE.TorusGeometry(w / 2, 0.36, 8, 20, Math.PI).translate(0, 3.6, 0).applyMatrix4(g.matrix));
      capParts.push(new THREE.TorusGeometry(w / 2, 0.2, 6, 20, Math.PI).translate(0, 3.82, 0.05).applyMatrix4(g.matrix));
      for (let j = 0; j < 12 && ni < 36; j++) {
        const t = (j + 0.5) / 12 * Math.PI, lx = Math.cos(t) * w / 2, ly = shH + 3.6 + Math.sin(t) * (w / 2) - 0.45, len = 0.4 + ((j * 7) % 5) * 0.15;
        const wx = Math.sin(a) * 9.6 + Math.cos(a) * lx, wz = Math.cos(a) * 9.6 - Math.sin(a) * lx;
        e.set(Math.PI, 0, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(wx, ly - len / 2 + 0.2, wz), q, new THREE.Vector3(1, len, 1)); icicles.setMatrixAt(ni++, m4);
      }
    }
    const nonIdx = (l: THREE.BufferGeometry[]) => l.map((q) => q.index ? q.toNonIndexed() : q);
    const arches = new THREE.Mesh(mergeGeometries(nonIdx(stoneParts)), frostStone), caps = new THREE.Mesh(mergeGeometries(nonIdx(capParts)), ice);
    arches.castShadow = arches.receiveShadow = caps.castShadow = caps.receiveShadow = true;
    room.add(arches, caps);
    for (const q of [...stoneParts, ...capParts]) q.dispose();
    icicles.count = ni; room.add(icicles);
  } else if (id === 'pressworks') {
    // Three press frames against the back wall (pressFrame): two iron posts, a crown beam, a ram hanging from it
    // over a brass bed. Outside the floor.
    const ironP = new THREE.MeshStandardMaterial({ color: '#3c3e34', roughness: 0.5, metalness: 0.7 });
    const brassP = new THREE.MeshStandardMaterial({ color: '#b09a50', roughness: 0.4, metalness: 0.85 });
    for (const [a, w] of [[Math.PI, 3.0], [Math.PI - 0.8, 2.2], [Math.PI + 0.8, 2.2]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.5, 0, Math.cos(a) * 9.5); g.lookAt(0, 0, 0);
      for (const x of [-w / 2, w / 2]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.6), ironP); post.position.set(x, 2.6, 0); g.add(post); }
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.7, 0.9), ironP); crown.position.y = 5.3; g.add(crown);
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.8, 8), brassP); screw.position.y = 4.1; g.add(screw);
      const ram = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.9, 0.8), ironP); ram.position.y = 2.9; g.add(ram);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.6, 1.0), brassP); bed.position.y = 0.3; g.add(bed);
      // Merged into one mesh per material (two, not six, plus their shadows): the frames near the rim pushed the
      // room over the draw-call bar (25 Nov).
      const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
      for (const o of [...g.children] as THREE.Mesh[]) {
        o.updateMatrix();
        const geo = o.geometry.clone().applyMatrix4(o.matrix);
        const m = o.material as THREE.Material;
        (byMat.get(m) ?? byMat.set(m, []).get(m)!).push(geo);
        o.geometry.dispose(); g.remove(o);
      }
      for (const [m, list] of byMat) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); for (const q of list) q.dispose(); }
      room.add(g);
    }
  } else if (id === 'smeltery') {
    // A great furnace in the back wall, its mouth glowing, and ore carts on a curved rail either side (smeltCart).
    const castI = new THREE.MeshStandardMaterial({ color: '#3a3e48', roughness: 0.55, metalness: 0.7 });
    const fg = new THREE.Group(); fg.position.set(0, 0, -9.7);
    // SMELT_CLAY: the furnace is the map's iron ashlar.
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.5, 1.8), seeThrough(placeMat(look!.wall, SMELT_CLAY.face))); body.position.y = 3.25; fg.add(body);
    const mm = new THREE.MeshBasicMaterial({ map: canvasTex(archCanvas()), transparent: true, color: new THREE.Color(1, 1, 1) }); mm.userData.base = mm.color.clone(); glows.push(mm);
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), mm); mouth.position.set(0, 1.35, 0.92); fg.add(mouth);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 2.2), castI); hood.position.y = 6.6; fg.add(hood);
    body.castShadow = body.receiveShadow = true; room.add(fg);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(9.9, 0.06, 4, 64, 2.4), castI); rail.rotation.x = Math.PI / 2; rail.rotation.z = -Math.PI / 2 - 1.2; rail.position.y = 0.05; room.add(rail);
    const ore = new THREE.MeshStandardMaterial({ color: '#5a4a40', roughness: 0.9, map: grain });
    // The four carts as two meshes, iron and ore (26 Nov): a mesh per tub, load and wheel, each with a shadow, was 32
    // draws, and the Smeltery arena's north rim with four heroes reached 102 of 96. Same shapes, places and materials.
    const cartIron: THREE.BufferGeometry[] = [], cartOre: THREE.BufferGeometry[] = [];
    const cart = new THREE.Object3D(), part = new THREE.Object3D();
    const bake = (geo: THREE.BufferGeometry, into: THREE.BufferGeometry[]) => { part.updateMatrix(); into.push(geo.applyMatrix4(part.matrix).applyMatrix4(cart.matrix)); part.position.set(0, 0, 0); part.rotation.set(0, 0, 0); part.scale.set(1, 1, 1); };
    for (const a of [Math.PI - 0.55, Math.PI - 0.95, Math.PI + 0.6, Math.PI + 1.0]) {
      cart.position.set(Math.sin(a) * 9.9, 0, Math.cos(a) * 9.9); cart.rotation.y = a + Math.PI / 2; cart.updateMatrix();
      part.position.y = 0.75; bake(new THREE.CylinderGeometry(0.75, 0.55, 0.8, 8, 1, true), cartIron);
      part.position.y = 1.05; part.scale.y = 0.6; bake(new THREE.SphereGeometry(0.66, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), cartOre);
      for (const z of [-0.45, 0.45]) { part.rotation.set(Math.PI / 2, 0, Math.PI / 2); part.position.set(z, 0.22, 0); bake(new THREE.CylinderGeometry(0.22, 0.22, 1.3, 10), cartIron); }
    }
    for (const [parts, mat] of [[cartIron, castI], [cartOre, ore]] as const) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), mat); mesh.castShadow = mesh.receiveShadow = true; room.add(mesh);
      for (const g of parts) g.dispose();
    }
  } else if (id === 'wrackline') {
    // A wrecked hull against the back wall (wrackWreck): a keel and ribs of dark wet timber, a broken mast; and
    // mooring posts either side (wrackPost), standing in the water outside the floor.
    // HD-2D verticality (30 Nov): the hull lies hauled up on a stone quay round the back, the posts are its mooring
    // piles along the quay's face, and two flights of landing steps climb to it out of the harbour (WRACK_QUAY). A dock
    // lantern hangs from the broken mast, the place's amber, and lights the sprites' edges (FIRE). The hull was a mesh
    // per part casting shadows (9 meshes, about 18 draws); now all its timber is one mesh.
    // WRACK_CLAY: the hull and piles are the map's pixel timber (its jetty posts' planks), wet and darker.
    const timber = worldMapped(new THREE.MeshStandardMaterial({ color: WRACK_CLAY.timber, roughness: 0.75 }), pixelTex(pixelWoodCanvas()), 32 * 0.024);
    const quay = WRACK_QUAY, quH = quay.h;
    // WRACK_CLAY: the quay's face is the map's sea-slate ashlar a shade darker, its walk and landing steps the sand coping.
    buildTerrace(room, quay, placeMat(look!.wall, WRACK_CLAY.face), placeMat(look!.cap, WRACK_CLAY.walk));
    const wg = new THREE.Group(); wg.position.set(0, quH - 0.2, -9.6); wg.rotation.y = 0.2; wg.updateMatrix();
    const hull: THREE.BufferGeometry[] = [new THREE.BoxGeometry(6.5, 0.4, 0.5).translate(0, 0.2, 0)];
    for (let k = 0; k < 7; k++) hull.push(new THREE.TorusGeometry(1.5 - Math.abs(k - 3) * 0.12, 0.1, 6, 14, Math.PI).rotateY(Math.PI / 2).translate(-2.7 + k * 0.9, 0.2, 0));
    hull.push(new THREE.CylinderGeometry(0.16, 0.2, 5.5, 8).rotateZ(0.35).translate(0.6, 2.4, 0));
    const wreck = new THREE.Mesh(mergeGeometries(hull.map((g) => (g.index ? g.toNonIndexed() : g).applyMatrix4(wg.matrix))), timber);
    wreck.castShadow = wreck.receiveShadow = true; room.add(wreck);
    for (const g of hull) g.dispose();
    // The mast's lantern: hung off the broken top (mast tip at local (0.6 - 2.75 sin 0.35, 2.4 + 2.75 cos 0.35)).
    const tip = new THREE.Vector3(0.6 - Math.sin(0.35) * 2.75 - 0.15, 2.4 + Math.cos(0.35) * 2.75 - 0.4, 0.2).applyMatrix4(wg.matrix);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(WRACK_LANTERN).multiplyScalar(1.6) }));
    lantern.position.copy(tip); room.add(lantern);
    Object.assign(lantern.userData, { fireCol: WRACK_LANTERN, fireK: WRACK_LANTERN_K }); fires.push(lantern);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.24, 2.4, 8), timber, 6);
    [Math.PI - 0.7, Math.PI - 1.0, Math.PI - 1.3, Math.PI + 0.7, Math.PI + 1.0, Math.PI + 1.3].forEach((a, k) => { e.set(0.06 * (k % 2 ? 1 : -1), 0, 0.05); q.setFromEuler(e); m4.compose(new THREE.Vector3(Math.sin(a) * 8.9, 0.9, Math.cos(a) * 8.9), q, one); posts.setMatrixAt(k, m4); });
    posts.castShadow = true; room.add(posts);
  } else if (id === 'hammerdeep') {
    // Three great anvils on stone plinths against the back wall, and a giant hammer resting head-down
    // beside the middle one. Cold iron, a little lit by the slag. Outside the floor.
    // HAMMER_CLAY (11 Dec): the iron is matte dark iron (the map's anvils are plain iron too), the plinths the map's
    // whetstone coping and the haft its pixel timber. One mesh per material for all three anvils (was a mesh per part, each casting a shadow:
    // 15 meshes, about 30 draws), baked into room space like the Foundry's boilers.
    const cold = new THREE.MeshStandardMaterial({ color: HAMMER_CLAY.anvil, roughness: 0.62, metalness: 0.45 });
    const haft = worldMapped(new THREE.MeshStandardMaterial({ color: HAMMER_CLAY.haft, roughness: 0.8 }), pixelTex(pixelWoodCanvas()), 32 * 0.024);
    const stoneParts: THREE.BufferGeometry[] = [], ironParts: THREE.BufferGeometry[] = [], haftParts: THREE.BufferGeometry[] = [];
    for (const [a, sc] of [[Math.PI, 1.35], [Math.PI - 0.8, 1], [Math.PI + 0.8, 1]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.5, 0, Math.cos(a) * 9.5); g.lookAt(0, 0, 0); g.updateMatrix();
      const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0, rx = 0) => {
        const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.updateMatrix();
        return geo.applyMatrix4(o.matrix).applyMatrix4(g.matrix);
      };
      stoneParts.push(at(new THREE.BoxGeometry(2.2 * sc, 1.0, 1.6 * sc), 0, 0.3, 0));
      ironParts.push(at(new THREE.BoxGeometry(0.9 * sc, 1.0 * sc, 0.8 * sc), 0, 0.8 + 0.5 * sc, 0), at(new THREE.BoxGeometry(2.4 * sc, 0.55 * sc, 1.0 * sc), 0, 0.8 + 1.27 * sc, 0));
      // The horn: a four-sided cone laid on its side (rotation x PI/4 then z PI/2, as the old mesh's Euler XYZ).
      ironParts.push(at(new THREE.ConeGeometry(0.42 * sc, 1.4 * sc, 4), 1.9 * sc, 0.8 + 1.3 * sc, 0, Math.PI / 2, Math.PI / 4));
      if (sc > 1.2) {
        haftParts.push(at(new THREE.CylinderGeometry(0.14, 0.16, 4.6, 8), -1.76, 3.2, 0.2, -0.28));
        ironParts.push(at(new THREE.BoxGeometry(1.5, 1.0, 1.0), -2.4, 0.5, 0.2, -0.28));
      }
    }
    for (const [parts, mat] of [[stoneParts, placeMat(look!.cap, HAMMER_CLAY.cap)], [ironParts, cold], [haftParts, haft]] as const) {
      const mesh = new THREE.Mesh(mergeGeometries(parts.map((q) => q.index ? q.toNonIndexed() : q)), mat); mesh.castShadow = mesh.receiveShadow = true; room.add(mesh);
      for (const q of parts) q.dispose();
    }
  } else if (id === 'foundry') {
    // Three brass boilers against the back wall: upright tanks with domed tops, verdigris bands, a sea-glass
    // gauge glowing teal on each, joined by a pipe run. Outside the floor, like the Flue's chimneys.
    const bronze = new THREE.MeshStandardMaterial({ color: '#8a6a34', roughness: 0.38, metalness: 0.85 });
    const verd = new THREE.MeshStandardMaterial({ color: '#4f8a78', roughness: 0.6, metalness: 0.4 });
    // HD-2D verticality (30 Nov): the boilers stand on a raised slate gantry with two stairs up out of the water
    // (FOUNDRY_GANTRY); each tank runs down past the gantry's lip to the water, so it stands in it like a pier.
    const gan = FOUNDRY_GANTRY, ganH = gan.h;
    // FOUNDRY_CLAY: the gantry's face is the map's slate ashlar, its walk and stairs the map's rusted iron plate.
    buildTerrace(room, gan, placeMat(look!.wall, FOUNDRY_CLAY.face), placeMat(look!.cap, FOUNDRY_CLAY.cap));
    // One mesh per material for all three boilers and the pipe runs (30 Nov): a mesh per part (tank, dome, three bands,
    // bezel, stack), each casting a shadow, was about 15 draws a boiler, and the gantry's 3 draws took the boss room's
    // east rim with 4 heroes to 99 of 96. Only the gauges, which glow and flicker one by one, stay a mesh each.
    const bronzeParts: THREE.BufferGeometry[] = [], verdParts: THREE.BufferGeometry[] = [], ironParts: THREE.BufferGeometry[] = [];
    for (const [a, r] of [[Math.PI, 1.5], [Math.PI - 0.8, 1.15], [Math.PI + 0.8, 1.15]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * 9.4, ganH, Math.cos(a) * 9.4); g.lookAt(0, ganH, 0); g.updateMatrix();
      const h = r * 2.6, at = (geo: THREE.BufferGeometry) => geo.applyMatrix4(g.matrix);
      bronzeParts.push(
        at(new THREE.CylinderGeometry(r, r, h + ganH, 24).translate(0, (h - ganH) / 2, 0)),
        at(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0)),
        at(new THREE.RingGeometry(r * 0.3, r * 0.38, 20).translate(0, h * 0.68, r + 0.03)),
      );
      for (const y of [0.25, 0.55, 0.85]) verdParts.push(at(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.12, 24).translate(0, h * y, 0)));
      ironParts.push(at(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 5, 10).translate(0, h + r + 2.2, 0)));
      const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.7, 0.6) }); gm.userData.base = gm.color.clone(); glows.push(gm);
      const gauge = new THREE.Mesh(new THREE.CircleGeometry(r * 0.3, 20), gm); gauge.position.set(0, h * 0.68, r + 0.02); g.add(gauge);
      Object.assign(gauge.userData, { fireCol: FOUNDRY_LAMP, fireK: FOUNDRY_LAMP_K }); fires.push(gauge); // the gauges' teal lights the sprites' edges (FIRE)
      room.add(g);
    }
    // A pipe run round the back wall at head height, and a thinner verdigris one above it (the arcs' middles at the
    // back, -z). The lower pipe was never added before (its add sat inside a comment); it rides in the bronze mesh now.
    const arc = (rad: number, tube: number, len: number, rz: number, y: number) => new THREE.TorusGeometry(rad, tube, 8, 64, len).rotateZ(rz).rotateX(Math.PI / 2).translate(0, y, 0);
    bronzeParts.push(arc(10.2, 0.16, 2.6, -Math.PI / 2 - 1.3, 3.4));
    verdParts.push(arc(10.25, 0.1, 2.2, -Math.PI / 2 - 1.1, 4.1));
    for (const [parts, mat] of [[bronzeParts, bronze], [verdParts, verd], [ironParts, iron]] as const) {
      const mesh = new THREE.Mesh(mergeGeometries(parts.map((q) => q.index ? q.toNonIndexed() : q)), mat); mesh.castShadow = mesh.receiveShadow = true; room.add(mesh);
      for (const q of parts) q.dispose();
    }
  } else {
    // Three beehive kilns against the back wall, where the Flue has its chimneys: brick domes on a plinth, each
    // with an arched mouth of fire and a short stack. They stand outside the floor, so they never hide a fight.
    const kb = id === 'kiln' ? clayBrick(KILN_CLAY.kiln) : new THREE.MeshStandardMaterial({ map: canvasTex(brick, { repeat: [6, 3] }), color: '#d89a80', roughness: 0.9 });
    /** KILN_CLAY: the curb, plinths and stair treads are the map walls' sand coping, not smooth basalt. */
    const coping = id === 'kiln' ? worldMapped(new THREE.MeshStandardMaterial({ color: KILN_CLAY.coping, roughness: 0.85 }), pixelTex(kilnCopingCanvas()), BRICK_REPEAT) : null;
    const arch = canvasTex(archCanvas());
    // HD-2D step 5 (Kiln verticality): the kilns stand on a raised firing terrace that runs round the back of the
    // room between the curb and the wall, and two stone stairs climb to it over the lava either side of the great kiln.
    // All of it lies outside the floor (the floor's edge is ROOM_R, the stairs start past the lava's inner edge), so
    // the sim stays flat and nothing here can stand in front of a fighter.
    const ter = id === 'kiln' ? KILN_TERRACE : null, terH = ter ? ter.h : 0;
    const kilnStone: THREE.BufferGeometry[] = [], kilnBrick: THREE.BufferGeometry[] = [];
    // The terrace's walk and the stairs are pale fired stone, lighter than the basalt so the treads read against the lava.
    if (ter) buildTerrace(room, ter, coping ? clayBrick(KILN_CLAY.terrace) : new THREE.MeshStandardMaterial({ map: canvasTex(brick, { repeat: [Math.round(ter.r * ter.span * 2 / 1.1), 1] }), color: '#b87c64', roughness: 0.92 }), coping ?? new THREE.MeshStandardMaterial({ color: '#9a7462', roughness: 0.85, map: grain }));
    for (const [a, r] of [[Math.PI, 2.3], [Math.PI - 0.8, 1.65], [Math.PI + 0.8, 1.65]] as const) {
      const g = new THREE.Group(); g.position.set(Math.sin(a) * (9.2 + r * 0.25), terH, Math.cos(a) * (9.2 + r * 0.25)); g.lookAt(0, terH, 0);
      // One mesh per material (26 Nov): the plinth and lip are basalt, the drum, dome and stack brick. Six meshes a
      // kiln, each casting a shadow, were 11 draws a kiln and 94-96 of 96 with the camera at the arena's north rim.
      // On the Kiln's terrace the plinth runs down to the ground, so each kiln stands on a pedestal over the lava.
      const stone = [new THREE.CylinderGeometry(r * 1.08, r * 1.14, 0.5 + terH, 20).translate(0, 0.1 - terH / 2, 0), new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.12, 10).translate(0, 0.35 + r * 1.95, 0)];
      const brickParts = [new THREE.CylinderGeometry(r, r, r * 0.55, 24, 1, true).translate(0, 0.35 + r * 0.275, 0), new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.35 + r * 0.55, 0), new THREE.CylinderGeometry(r * 0.18, r * 0.22, r * 0.9, 10).translate(0, 0.35 + r * 1.5, 0)];
      // Draw cost (30 Nov): the three kilns' basalt (with the curb) and their brick are one mesh each for the room, not
      // two meshes a kiln: with four heroes in a Kiln crowd the room was 99 of 96. Baked into room space here.
      g.updateMatrix();
      for (const q of stone) kilnStone.push(q.applyMatrix4(g.matrix));
      for (const q of brickParts) kilnBrick.push(q.applyMatrix4(g.matrix));
      const gm = new THREE.MeshBasicMaterial({ map: arch, transparent: true, color: new THREE.Color(1, 1, 1) }); gm.userData.base = gm.color.clone(); glows.push(gm);
      if (a === Math.PI) kilnMouth = gm; // the great kiln the three-stage Kiln Mother climbs into (kilnmother3d.ts)
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.75, r * 0.94), gm); mouth.position.set(0, 0.36 + r * 0.47, r + 0.02); g.add(mouth); fires.push(mouth);
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== mouth) o.castShadow = o.receiveShadow = true; });
      room.add(g);
    }
    room.add(bakeStatic(id === 'kiln' ? [curb] : [], kilnStone, coping ?? basalt), bakeStatic([], kilnBrick, kb));
  }
  const flames: THREE.Mesh[] = [];
  const flameTex = canvasTex(flameCanvas(th.flame));
  // Only the back braziers: the handoff's two front ones stood between this camera and the fight, and side ones
  // (PI ± 1.55) came within a metre of the camera when your hero stood at that side (mobile's 568x320 check, 23 Nov).
  // The Foundry is drowned: no braziers, its teal lamps and gauges light it.
  // The braziers' iron (bowl and stem) and coals are one mesh each for all four (26 Nov); only the flames, which
  // flicker one by one, stay a mesh each. A mesh per part was 4 draws a brazier, and the Flue arena's north rim with
  // four heroes stayed over 96 without this.
  const brIron: THREE.BufferGeometry[] = [], brCoals: THREE.BufferGeometry[] = [];
  for (const a of id === 'foundry' || id === 'hammerdeep' || id === 'glarewell' || id === 'coldmarrow' || id === 'wrackline' ? [] : [Math.PI - 0.5, Math.PI + 0.5, Math.PI - 1.1, Math.PI + 1.1]) {
    const [bx, by, bz] = [Math.sin(a) * 8.62, 0.22, Math.cos(a) * 8.62];
    brIron.push(new THREE.CylinderGeometry(0.5, 0.26, 0.4, 10).translate(bx, by + 0.75, bz), new THREE.CylinderGeometry(0.08, 0.14, 0.6, 6).translate(bx, by + 0.3, bz));
    brCoals.push(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 10).translate(bx, by + 0.95, bz));
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 8), new THREE.MeshBasicMaterial({ map: flameTex, color: new THREE.Color(0.9, 0.9, 0.9), transparent: true, opacity: 0.92 }));
    fl.position.set(bx, by + 1.45, bz); room.add(fl); flames.push(fl); fires.push(fl);
  }
  if (brIron.length) {
    const bowls = new THREE.Mesh(mergeGeometries(brIron), iron); bowls.castShadow = true; room.add(bowls);
    room.add(new THREE.Mesh(mergeGeometries(brCoals), chimMouth));
    for (const q of [...brIron, ...brCoals]) q.dispose();
  }
  // Steve, 23 Nov: "the environment still seems empty and very dark". Props and floor detail, every set one
  // instanced batch (one draw call each), placed from a fixed seed so the room looks the same every run.
  let seed = 9;
  const sr = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };
  const back = (a: number) => Math.abs(((a - Math.PI + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.0; // the chimneys and throne
  // The camera looks in from +z, so anything tall on the near side would stand between it and the fight.
  const near = (a: number) => Math.cos(a) > 0.15;
  const put = (im: THREE.InstancedMesh, n: number, x: number, y: number, z: number, ry: number, sx: number, sy = sx, sz = sx, rx = 0, rz = 0) => {
    e.set(rx, ry, rz); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)); im.setMatrixAt(n, m4);
  };
  const wood = new THREE.MeshStandardMaterial({ color: '#7a4e2c', roughness: 0.85, map: grain });
  const hoop = new THREE.MeshStandardMaterial({ color: '#4a4048', roughness: 0.45, metalness: 0.7 });
  // Barrels and crates in clusters outside the curb, against the wall (never on the fight floor).
  const spots: number[] = [];
  // Spread round the open part of the wall (at most 200 tries each, so a crowded wall can never hang the build).
  for (let k = 0; k < 8; k++) { for (let tries = 0; tries < 200; tries++) { const a = sr(0, Math.PI * 2); if (!back(a) && !spots.some((b) => Math.abs(b - a) < 0.4)) { spots.push(a); break; } } }
  // Batch 18 step 12 (2 of 3 testers: "brown potatoes", "mush blobs that I can't identify"): a pile between the camera and
  // the floor's near edge only ever showed as a blurred lump along the bottom of the screen, so the near side is left clear.
  const below = (a: number) => Math.cos(a) > 0.5;
  const piles = spots.filter((a) => !below(a));
  if (id === 'glarewell' || id === 'ashvents' || id === 'hoard' || id === 'coldmarrow' || id === 'pressworks' || id === 'smeltery') {
    // The Glarewell: clusters of pale crystal shards (glareShards). The Ashvents: cairns of flat ash stones (ashCairn).
    // The Hoard: heaps of coin (hoardPile).
    // The Coldmarrow: ice chunks. The Pressworks: stacks of pressed brass plates (pressStack). The Smeltery: ingot stacks (smeltIngots).
    const glare = id === 'glarewell' || id === 'coldmarrow', hoard = id === 'hoard', plates = id === 'pressworks' || id === 'smeltery';
    const mat = id === 'coldmarrow' ? new THREE.MeshStandardMaterial({ color: '#cfe6ff', roughness: 0.1, emissive: new THREE.Color('#14243a'), transparent: true, opacity: 0.85 })
      : id === 'pressworks' ? new THREE.MeshStandardMaterial({ color: '#b09a50', roughness: 0.4, metalness: 0.85 })
      : id === 'smeltery' ? new THREE.MeshStandardMaterial({ color: '#8a8e9a', roughness: 0.4, metalness: 0.85 })
      : hoard ? new THREE.MeshStandardMaterial({ color: '#c09038', roughness: 0.5, metalness: 0.65, emissive: new THREE.Color('#140a02') }) : glare ? new THREE.MeshStandardMaterial({ color: '#d8d0ff', roughness: 0.15, metalness: 0.1, emissive: new THREE.Color('#2a2050'), transparent: true, opacity: 0.85 }) : new THREE.MeshStandardMaterial({ color: '#8a7a74', roughness: 1, map: grain });
    const bits = new THREE.InstancedMesh(plates ? new THREE.BoxGeometry(id === 'smeltery' ? 0.7 : 0.8, 0.14, id === 'smeltery' ? 0.3 : 0.8) : hoard ? new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2) : glare ? new THREE.OctahedronGeometry(0.3, 0) : new THREE.CylinderGeometry(0.42, 0.5, 0.18, 7), mat, 64);
    let nbt = 0;
    for (const a of piles) {
      const r0 = sr(9.4, 9.9), cx = Math.sin(a) * r0, cz = Math.cos(a) * r0;
      // The Coldmarrow's ice chunks beside its frost shelf stand on the shelf, not buried in it.
      const lift = id === 'coldmarrow' && Math.abs(((a - Math.PI + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < COLD_SHELF.span ? COLD_SHELF.h : 0;
      for (let j = 0; j < 7 && nbt < 64; j++) {
        if (plates) { const smelt = id === 'smeltery'; put(bits, nbt++, cx + (smelt ? (j % 2) * 0.34 - 0.17 : sr(-0.05, 0.05)), 0.02 + (smelt ? Math.floor(j / 2) : j) * 0.15, cz + sr(-0.05, 0.05), smelt ? a + (Math.floor(j / 2) % 2) * Math.PI / 2 : sr(-0.15, 0.15), 1); }
        else if (hoard) { if (j < 3) { const sc = sr(0.6, 1.3); put(bits, nbt++, cx + sr(-0.7, 0.7), -0.06, cz + sr(-0.7, 0.7), sr(0, 6), sc, sc * 0.45, sc); } }
        else if (glare) { const sc = sr(0.6, 1.8); put(bits, nbt++, cx + sr(-0.7, 0.7), lift + sc * 0.3, cz + sr(-0.7, 0.7), sr(0, 6), sc * 0.7, sc * 1.6, sc * 0.7, sr(-0.3, 0.3), sr(-0.3, 0.3)); }
        else { const sc = 1 - j * 0.11; put(bits, nbt++, cx + sr(-0.08, 0.08), 0.05 + j * 0.17, cz + sr(-0.08, 0.08), sr(0, 6), sc); }
      }
    }
    bits.count = nbt; bits.castShadow = bits.receiveShadow = true; room.add(bits);
  } else if (id !== 'kiln') {
    const barrels = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.3, 0.9, 12), wood, 24);
    const bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.355, 0.355, 0.08, 12, 1, true), hoop, 48);
    const crates = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), wood, 20);
    let nb = 0, nc = 0;
    for (const a of piles) {
      const r0 = sr(9.4, 9.9);
      const cxs = Math.sin(a) * r0, czs = Math.cos(a) * r0;
      const nB = Math.round(sr(1, 3)), nC = Math.round(sr(1, 2));
      for (let j = 0; j < nB && nb < 24; j++) {
        const bx = cxs + sr(-0.6, 0.6), bz = czs + sr(-0.6, 0.6), tip = sr(0, 1) < 0.2;
        const y = tip ? 0.3 : 0.45 - 0.08;
        put(barrels, nb, bx, y, bz, sr(0, 6), 1, 1, 1, tip ? Math.PI / 2 : 0);
        [-0.28, 0.28].forEach((dy, j2) => put(bands, 2 * nb + j2, bx, tip ? y : y + dy, tip ? bz + dy : bz, 0, 1, 1, 1, tip ? Math.PI / 2 : 0));
        nb++;
      }
      for (let j = 0; j < nC && nc < 20; j++) {
        const s2 = sr(0.7, 1.05);
        put(crates, nc++, cxs + sr(-0.7, 0.7), 0.375 * s2 - 0.05, czs + sr(-0.7, 0.7), sr(0, 6), s2);
        if (sr(0, 1) < 0.4 && nc < 20) put(crates, nc++, cxs + sr(-0.2, 0.2), 0.75 * s2 + 0.3, czs + sr(-0.2, 0.2), sr(0, 6), 0.7);
      }
    }
    barrels.count = nb; crates.count = nc; bands.count = Math.min(48, nb * 2);
    for (const im of [barrels, crates]) { im.castShadow = im.receiveShadow = true; room.add(im); }
    room.add(bands);
  } else {
    // The potters' work: pots and urns (a lathe profile, terracotta, a few glazed), on plank shelves or on the
    // ground, and firewood stacked for the kilns.
    const clay = new THREE.MeshStandardMaterial({ color: '#b0603e', roughness: 0.8 });
    const glaze = new THREE.MeshStandardMaterial({ color: '#3e6a68', roughness: 0.3, metalness: 0.1 });
    const prof = [[0, 0], [0.16, 0], [0.24, 0.12], [0.27, 0.3], [0.22, 0.48], [0.12, 0.58], [0.13, 0.66], [0.16, 0.7]].map(([x, y]) => new THREE.Vector2(x, y));
    const potGeo = new THREE.LatheGeometry(prof, 12);
    const pots = new THREE.InstancedMesh(potGeo, clay, 40), glazed = new THREE.InstancedMesh(potGeo, glaze, 12);
    const shelves = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.08, 0.5), wood, 16);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1, 0.08), wood, 32);
    const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 7), wood, 48);
    let np = 0, ng = 0, ns = 0, nl = 0, npo = 0;
    const pot = (x: number, y: number, z: number, sc: number) => { if (sr(0, 1) < 0.22 && ng < 12) put(glazed, ng++, x, y, z, sr(0, 6), sc); else if (np < 40) put(pots, np++, x, y, z, sr(0, 6), sc); };
    spots.forEach((a, k) => {
      if (below(a)) return;
      const r0 = sr(9.5, 9.9), cx = Math.sin(a) * r0, cz = Math.cos(a) * r0, tx = Math.cos(a), tz = -Math.sin(a);
      if (k % 2 === 0 && ns < 15) {
        // A two-tier shelf along the wall, pots on each tier.
        for (const h of [0.55, 1.2]) {
          put(shelves, ns++, cx, h, cz, a, 1);
          for (let j = 0; j < 3; j++) { const o = -0.5 + j * 0.5 + sr(-0.08, 0.08); pot(cx + tx * o, h + 0.04, cz + tz * o, sr(0.55, 0.8)); }
        }
        for (const o of [-0.75, 0.75]) for (const d of [-0.2, 0.2]) if (npo < 32) put(posts, npo++, cx + tx * o + Math.sin(a) * d, 0.6, cz + tz * o + Math.cos(a) * d, a, 1, 1.3, 1);
      } else {
        // Firewood stacked log on log, and big urns beside it.
        for (let row = 0; row < 3; row++) for (let j = 0; j < 4 - row && nl < 48; j++) {
          const o = (j - (3 - row) / 2) * 0.23;
          put(logs, nl++, cx + tx * o, 0.06 + row * 0.2, cz + tz * o, a, 1, 1, 1, Math.PI / 2);
        }
        for (let j = 0; j < 2; j++) pot(cx + tx * (j ? 1.0 : -1.0) + sr(-0.1, 0.1), -0.05, cz + tz * (j ? 1.0 : -1.0), sr(1.2, 1.6));
      }
    });
    pots.count = np; glazed.count = ng; shelves.count = ns; posts.count = npo; logs.count = nl;
    for (const im of [pots, glazed]) { im.castShadow = im.receiveShadow = true; room.add(im); }
    // Draw cost (30 Nov): the shelves, their posts and the firewood share the wood and never move: one baked mesh, 2
    // draws with its shadow, not 6.
    room.add(bakeStatic([shelves, posts, logs], [], wood));
  }
  // Broken basalt columns round the wall, for a skyline at the edge of view.
  // The Kiln's are square brick piers, the Flue's broken basalt.
  const cols = new THREE.InstancedMesh(id === 'kiln' ? new THREE.BoxGeometry(0.8, 1, 0.8) : new THREE.CylinderGeometry(0.42, 0.5, 1, 10), id === 'kiln' ? clayBrick(KILN_CLAY.kiln) : pc ? placeMat(look!.wall, pc.face) : basalt, 8);
  for (let k = 0; k < 8; k++) {
    const a = Math.PI + (k < 4 ? -1 : 1) * (1.05 + (k % 4) * 0.2), h = sr(1.4, 4.2);
    put(cols, k, Math.sin(a) * 10.05, h / 2 - 0.1, Math.cos(a) * 10.05, sr(0, 6), 1, h, 1, sr(-0.04, 0.04), sr(-0.04, 0.04));
  }
  cols.castShadow = cols.receiveShadow = true; room.add(cols);
  // Wall sconces: an iron bracket and a flame that glows on its own (no light each: the phone budget keeps two).
  const SC = saver ? 6 : 12;
  const bracket = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.5, 0.4), iron, SC);
  const scFlame = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.5, 8), new THREE.MeshBasicMaterial({ map: flameTex, color: new THREE.Color(0.9, 0.9, 0.9) }), SC);
  for (let k = 0; k < SC; k++) {
    const a = (k / SC) * Math.PI * 2 + 0.26, r = 10.45;
    if (near(a)) { put(bracket, k, 0, -50, 0, 0, 0.001); put(scFlame, k, 0, -50, 0, 0, 0.001); continue; }
    put(bracket, k, Math.sin(a) * r, 2.6, Math.cos(a) * r, a, 1);
    put(scFlame, k, Math.sin(a) * (r - 0.25), 3.05, Math.cos(a) * (r - 0.25), 0, 1);
    // The Foundry has no braziers: its teal wall lamps are its light, so they light the sprites' edges too (FIRE).
    // The Glarewell's pale wall lamps light them too, cold white (flameCanvas 'pale'), under the lens's warm glare.
    // The Wrackline's wall flames are its dock lanterns, amber (WRACK_LANTERN).
    if (id === 'foundry' || id === 'glarewell' || id === 'wrackline') { const o = new THREE.Object3D(); o.position.set(Math.sin(a) * (r - 0.25), 3.05, Math.cos(a) * (r - 0.25)); Object.assign(o.userData, id === 'foundry' ? { fireCol: FOUNDRY_LAMP, fireK: FOUNDRY_LAMP_K } : id === 'wrackline' ? { fireCol: WRACK_LANTERN, fireK: 1.6 } : { fireCol: GLARE_LAMP, fireK: 1 }); room.add(o); fires.push(o); }
  }
  room.add(bracket, scFlame);
  // Banners between the sconces: dark red cloth with a pale anvil mark.
  const bc = document.createElement('canvas'); bc.width = 64; bc.height = 160;
  { const k = bc.getContext('2d')!; const g = k.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#5a1414'); g.addColorStop(1, '#2e0a0c'); k.fillStyle = g; k.fillRect(0, 0, 64, 140);
    k.beginPath(); k.moveTo(0, 140); k.lineTo(32, 160); k.lineTo(64, 140); k.fill(); k.fillStyle = '#c99a3e'; k.fillRect(0, 6, 64, 5); k.fillRect(0, 128, 64, 4);
    k.fillStyle = '#d9b46a'; k.fillRect(16, 60, 32, 10); k.fillRect(26, 70, 12, 14); k.fillRect(18, 84, 28, 8); }
  const BN = saver ? 4 : 8;
  const banners = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 2.3), new THREE.MeshStandardMaterial({ map: canvasTex(bc), roughness: 0.95, side: THREE.DoubleSide }), BN);
  for (let k = 0; k < BN; k++) { const a = (k / BN) * Math.PI * 2 + 0.26 + Math.PI / SC * 1.0; if (back(a) || near(a)) { put(banners, k, 0, -50, 0, 0, 0.001); continue; } put(banners, k, Math.sin(a) * 10.5, 4.3, Math.cos(a) * 10.5, a + Math.PI, 1); }
  if (id === 'flue') room.add(banners);
  // Chains hanging from the dark above, at the edge of the room.
  const chains = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), hoop, 10);
  // Only on the far half: on the near half they hung between the camera and the floor.
  for (let k = 0; k < 10; k++) { const a = Math.PI + sr(-1.3, 1.3), len = sr(4, 7.5); put(chains, k, Math.sin(a) * 9.3, 12 - len / 2, Math.cos(a) * 9.3, 0, 1, len, 1); }
  room.add(chains);
  // The floor: a brass inlay (two rings and eight spokes), worn and dull so telegraphs stay the brightest thing on it.
  const inlay = new THREE.MeshStandardMaterial({ color: '#8a6a34', roughness: 0.4, metalness: 0.8, emissive: new THREE.Color('#2a1606') });
  // The Kiln's floor has no brass: rings of soot where the heat has scorched it.
  if (id === 'kiln') {
    const soot = new THREE.MeshBasicMaterial({ map: canvasTex(dotCanvas('rgba(10,4,2,0)', 'rgba(10,4,2,0.55)')), transparent: true, depthWrite: false });
    const sootRing = new THREE.Mesh(new THREE.RingGeometry(5.4, 7.5, 64), soot); sootRing.rotation.x = -Math.PI / 2; sootRing.position.y = FLOOR + 0.004; room.add(sootRing);
  }
  // Batch 6 fix 7b: a group/raid room (PLACE_PIT) keeps only the outer ring, in its own metal; its landmark lies in the
  // ring four times (north, south, east, west), so the place shows in a phone's fight view (one instanced draw).
  let lmTick: ((t: number, hx?: number, hz?: number, near?: readonly { x: number; z: number }[]) => void) | null = null;
  if (pp) {
    // Not over a floor painted whole (bossfloors.ts): a smooth thin ring over its pixels read as laid on by a machine.
    if (pp.ring && !look?.bossFloor?.whole) { const ring = new THREE.Mesh(new THREE.RingGeometry(5.75, 5.9, 96), new THREE.MeshStandardMaterial({ color: pp.ring, roughness: 0.45, metalness: 0.7 })); ring.rotation.x = -Math.PI / 2; ring.position.y = FLOOR + 0.004; ring.receiveShadow = true; room.add(ring); }
    const LM_R = 4.1, LM_SIZE = 3.0;
    const solid = !!SOLID[id];
    // Batch 9 fix 1d: the Flue's boss room stands one great chimney at the back, its stack running up out of the picture
    // (fix 7k's flue mouth under the fight read as a pit or a steaming basin, rerun7).
    // Batch 6 fix 7n: the Smeltery's boss room shows one great foot at the back of the ring, not three small ones that
    // read as pot bases (the Crucible's).
    const lmAt = id === 'flue' ? [{ x: 0, z: -FLUE_CHIMNEY.soot.z, y: FLOOR + 0.006, yaw: 0, size: FLUE_CHIMNEY.soot.size }]
      : id === 'smeltery' ? [{ x: 0, z: -SMELT_FOOT.z, y: FLOOR + 0.006, yaw: 0, size: SMELT_FOOT.size }]
      : id === 'crucible' ? [{ x: 0, z: -CRUCIBLE_POT.spill.z, y: FLOOR + 0.006, yaw: 0, size: CRUCIBLE_POT.spill.size }]
      // Batch 18 step 2: the Strongroom's coffers, the Hammerdeep's anvils and the press beds stand at the back wall, the Ashvents' vent stacks round it.
      : STAND_BOSS[id] ? STAND_BOSS[id].map((p) => ({ x: p.x, z: p.z, y: FLOOR + 0.006, yaw: p.turn, size: p.size }))
      : [0, 1, 2, 3].map((k) => { const a = (k / 4) * Math.PI * 2; return { x: Math.sin(a) * LM_R, z: Math.cos(a) * LM_R, y: FLOOR + 0.006, yaw: solid ? 0 : a + (k % 2 ? 0.3 : -0.2), size: LM_SIZE }; });
    /** What stands up, where it is not on its floor piece (batch 17 steps 11k and 11q). */
    const upAt = id === 'flue' ? [{ ...lmAt[0], z: -FLUE_CHIMNEY.z, size: FLUE_CHIMNEY.size }] : lmAt;
    const lm = landmarkMesh(id, lmAt, true);
    if (lm) {
      // No polygon offset here: at the boss room's camera it pulled the flat mouth over the feet rings 2.4 cm above it.
      (lm.mesh.material as THREE.MeshStandardMaterial).polygonOffset = false;
      room.add(lm.mesh);
      // Batch 6 fixes 7k/7l/7p: the map rooms' flame jets (Ashvents) and smoke column + stack (Flue) in the boss room too.
      const one = id === 'flue' || id === 'smeltery' || id === 'crucible';
      const d = landmarkDressing(id, upAt, lm.smoke, saver, FLOOR, (k) => one || id === 'ashvents' || (solid && k !== 0), 0);
      // Drawn before the sprites (renderOrder), so the additive jets light the floor but never wash a foe or hero
      // standing in them, and the Flue's smoke never greys one over.
      if (d) { d.group.traverse((o) => { o.renderOrder = -0.5; }); room.add(d.group); lmTick = d.tick; }
    }
    // Batch 6 fixes 7i/7j: the Crucible's pots and the Smeltery's legs stand on the far three pieces (west, north, east);
    // the near one (south, between the camera and the fight) stays flat.
    // Batch 8 fix 1a: the Crucible's three small pots round the ring read as cooking pots (the Kiln, rerun5); its boss
    // room stands one great brimming pot at the back instead (SOLID.crucibleBoss).
    // Batch 9 step 1: the Smeltery's Colossus legs, with the molten river run back to the furnace and away east.
    const sm = id === 'crucible' ? solidMesh('crucibleBoss', [{ ...lmAt[0], z: -CRUCIBLE_POT.z, size: CRUCIBLE_POT.size }], !saver)
      : id === 'smeltery' ? solidMesh('smelteryBoss', lmAt, !saver)
      : id === 'flue' || STAND_BOSS[id] ? solidMesh(id, upAt, !saver)
      : solid ? solidMesh(id, lmAt.filter((_, k) => k !== 0), !saver) : null;
    if (sm) room.add(sm);
  }
  if (!pp && id !== 'kiln' && id !== 'ashvents' && id !== 'wrackline') for (const [r0, r1] of [[2.55, 2.68], [5.75, 5.9]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), inlay); ring.rotation.x = -Math.PI / 2; ring.position.y = FLOOR + 0.004; ring.receiveShadow = true; room.add(ring); }
  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.01, 3.07), inlay, 8);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; put(spokes, k, Math.sin(a) * 4.215, FLOOR + 0.004, Math.cos(a) * 4.215, a, 1); }
  spokes.receiveShadow = true; if (!pp && id !== 'kiln' && id !== 'ashvents' && id !== 'wrackline') room.add(spokes);
  // Ember cracks: a few faint seams in the floor tiles (dim, so they never read as a fire telegraph).
  const cc = document.createElement('canvas'); cc.width = cc.height = 128;
  { const k = cc.getContext('2d')!; k.strokeStyle = 'rgba(255,140,50,1)'; k.lineCap = 'round'; k.shadowColor = '#ff6a1f'; k.shadowBlur = 6;
    for (let j = 0; j < 3; j++) { k.lineWidth = 3 - j; k.beginPath(); let x = 64, y = 64; k.moveTo(x, y); for (let n = 0; n < 6; n++) { x += Math.cos(j * 2.1 + n * 0.7) * 10; y += Math.sin(j * 2.1 + n * 0.5) * 10; k.lineTo(x, y); } k.stroke(); } }
  const CR = saver ? 4 : 8;
  const cracks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: canvasTex(cc), transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }), CR);
  for (let k = 0; k < CR; k++) { const a = sr(0, Math.PI * 2), r = sr(1.2, 7.0); put(cracks, k, Math.sin(a) * r, FLOOR + 0.006, Math.cos(a) * r, 0, sr(0.7, 1.3), sr(0.7, 1.3), 1, -Math.PI / 2, sr(0, 6)); }
  // KILN_CLAY: the Kiln's cracks are drawn in its pixel flagstones; the soft glowing seams went (rule 4, no glow).
  // Batch 6 fix 7m: only the Ashvents keep them. In the Crucible, the Smeltery and the Flue these soft orange curls were
  // the one floor mark the three shared, and every tester who missed one of them named "orange swirls" (the Kiln's heat).
  if (id === 'ashvents') room.add(cracks);
  // Rubble and coal along the floor's edge and outside it, low enough never to hide a telegraph.
  const RB = saver ? 40 : 90;
  const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), basalt, RB);
  const coal = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#1c1614', roughness: 0.7, emissive: new THREE.Color(id === 'foundry' || id === 'glarewell' || id === 'coldmarrow' || id === 'wrackline' ? '#000000' : id === 'hammerdeep' ? '#2a0a02' : '#5a1a04'), emissiveIntensity: 0.6 }), Math.round(RB / 3));
  // The Wrackline's floor is water: no rubble floating on it, and no coal.
  for (let k = 0; k < RB; k++) { const a = sr(0, Math.PI * 2), r = k % 3 && id !== 'wrackline' ? sr(6.7, 7.4) : sr(9.0, 10.3), sz = sr(0.04, k % 3 ? 0.1 : 0.22); put(rubble, k, Math.sin(a) * r, FLOOR + sz * 0.4 - (r > 8 ? 0.15 : 0), Math.cos(a) * r, sr(0, 6), sz, sz * sr(0.5, 0.9), sz, sr(0, 3)); }
  for (let k = 0; k < coal.count; k++) { const a = sr(0, Math.PI * 2), r = sr(6.4, 7.4), sz = sr(0.04, 0.08); put(coal, k, Math.sin(a) * r, FLOOR + sz * 0.4, Math.cos(a) * r, sr(0, 6), sz); }
  rubble.receiveShadow = true; room.add(rubble); if (id !== 'wrackline') room.add(coal);
  // v2's phone budget: two shared warm lights instead of nine (one at the back wall, one at the front braziers).
  // KILN_CLAY (rule 5): in the Kiln the back light is the great kiln's mouth, a warm pool, and the front light (no fire
  // stands there) is cool and dim, like the map's follow light.
  const clayLight = id === 'kiln' ? KILN_CLAY : pc ?? null;
  // Batch 17 step 11k: higher and further out in the Crucible and the Flue, whose great pot and chimney stand at the wall (lit from 2.4 the pot glared white).
  addLight(th.backLight, clayLight ? clayLight.backI : 34, clayLight ? clayLight.backD : 22, id === 'crucible' ? new THREE.Vector3(0, 4.2, -5.6) : id === 'flue' ? new THREE.Vector3(0, 4.4, -4.4) : new THREE.Vector3(0, 2.4, -8.2), 1.4);
  if (!saver) addLight(clayLight ? clayLight.front : th.frontLight, clayLight ? clayLight.frontI : 14, 14, new THREE.Vector3(0, 2.2, 7.6), 2.0);
  // Life (Steve, 23 Nov: "it's kind of dead. I don't want to make it busy, but I want to have something"): quiet motion
  // that every room has, ticked by frame(): faint shafts of light swaying down from above, low mist drifting over the
  // floor, and per room chains swaying on the walls (forges) or drips falling and ringing on the floor (wet rooms).
  // Each is given your hero's spot in room units too: the Flue's chimney folds away while you are behind it.
  const life: ((t: number, hx?: number, hz?: number, near?: readonly { x: number; z: number }[]) => void)[] = [];
  if (lmTick) life.push(lmTick);
  // What sound can follow (Hd2dView.sounds): a drip landing, a chain at the end of its sway. Room units.
  const heard: { kind: 'drip' | 'chain'; x: number; z: number }[] = [];
  {
    const keyC = new THREE.Color(th.key);
    // Shafts of light: tall soft cones from the dark above, each with a pool on the floor, swaying slowly.
    // They fade out above the floor and at their sides (puffs.ts); the pool alone lights the ground.
    const shaftTex = canvasTex((() => { const c = mk(16, 128), k = c.getContext('2d')!; const g = k.createLinearGradient(0, 0, 0, 128); for (const [at, a] of SHAFT_STOPS) g.addColorStop(at, `rgba(255,255,255,${a})`); k.fillStyle = g; k.fillRect(0, 0, 16, 128); return c; })());
    const shaftMat = softSides(new THREE.MeshBasicMaterial({ map: shaftTex, color: keyC.clone().multiplyScalar(0.07), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false }));
    const poolMat = new THREE.MeshBasicMaterial({ map: canvasTex(dotCanvas('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)')), color: keyC.clone().multiplyScalar(0.16), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const shaftGeo = new THREE.CylinderGeometry(0.3, 0.75, 9, 16, 1, true).translate(0, 4.5, 0);
    const SH = [[2.2, -3.4], [-4.6, -1.2], [4.8, 2.6], [-1.8, 4.4], [0.6, 0.8]];
    // Instanced, the shafts one draw call and the pools another (they were ten meshes, a draw call each). Each moves on
    // its own, so they are never culled as one: the room is always in view.
    const shafts = new THREE.InstancedMesh(shaftGeo, shaftMat, SH.length), pools = new THREE.InstancedMesh(new THREE.CircleGeometry(0.95, 24), poolMat, SH.length);
    // Batch 6 fix 7p: not in the Flue. Lit by its cold grey-white key they stood as pale columns round the fight, the
    // Glarewell's white light (playtesters/reports/2026-12-16-places-rerun4); its one column is the smoke up the stack.
    shafts.frustumCulled = pools.frustumCulled = false; if (id !== 'flue') room.add(shafts, pools);
    const lv = new THREE.Vector3(), ls = new THREE.Vector3(), le = new THREE.Euler(), lq = new THREE.Quaternion(), lm = new THREE.Matrix4();
    const place = (im: THREE.InstancedMesh, n: number, x: number, y: number, z: number, rx: number, rz: number, s: number) => {
      lq.setFromEuler(le.set(rx, 0, rz)); im.setMatrixAt(n, lm.compose(lv.set(x, y, z), lq, ls.set(s, s, s)));
    };
    life.push((t) => {
      SH.forEach(([sx, sz], k) => {
        const a = Math.sin(t * 0.21 + k * 1.7);
        place(shafts, k, sx, FLOOR, sz, a * 0.05, Math.cos(t * 0.17 + k) * 0.05, 1);
        place(pools, k, sx, FLOOR + 0.012, sz, -Math.PI / 2, 0, 1 + 0.08 * a);
      });
      shafts.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
    });
    life.push((t) => { shaftMat.opacity = 0.85 + 0.15 * Math.sin(t * 0.5); });
    // Low mist drifting over the floor, tinted by the room's fog, very faint so telegraphs stay clear.
    if (id !== 'wrackline') {
      // Batch 6 fix 7h: over the Foundry's standing water the mist is steam, paler and thicker.
      const mc = id === 'foundry' ? new THREE.Color('#e4eef0') : new THREE.Color(th.wall).lerp(new THREE.Color(th.fog), 0.35);
      const mistMat = new THREE.MeshBasicMaterial({ map: mistTex(Math.round(5.5 / TEXEL), Math.round(3.2 / TEXEL)), color: mc, transparent: true, opacity: id === 'foundry' ? 0.22 : 0.12, depthWrite: false });
      // One instanced mesh (seven planes were seven draw calls). They share one colour, so the order they blend in
      // changes nothing.
      const mist = new THREE.InstancedMesh(new THREE.PlaneGeometry(5.5, 3.2), mistMat, 7);
      mist.frustumCulled = false; room.add(mist);
      life.push((t) => {
        for (let k = 0; k < 7; k++) {
          const r0 = 2 + (k * 1.37) % 5, a0 = k * 2.1, sp = 0.012 + (k % 3) * 0.006;
          const a = a0 + t * sp * (k % 2 ? 1 : -1);
          place(mist, k, Math.cos(a) * r0, FLOOR + 0.08 + k * 0.004, Math.sin(a) * r0, -Math.PI / 2, a * 0.5, 1);
        }
        mist.instanceMatrix.needsUpdate = true;
      });
    }
    const forge = id === 'flue' || id === 'kiln' || id === 'hammerdeep' || id === 'pressworks' || id === 'smeltery' || id === 'crucible' || id === 'hoard';
    const wet = id === 'foundry' || id === 'coldmarrow' || id === 'wrackline' || id === 'glarewell';
    if (forge) {
      // Chains hanging on the walls, swaying a little, a hook at the end.
      const iron = new THREE.MeshStandardMaterial({ color: '#2a2422', roughness: 0.6, metalness: 0.8 });
      const link = new THREE.TorusGeometry(0.09, 0.025, 4, 8);
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + (k - 3) * 0.42, r = 8.6;
        const g = new THREE.Group(); g.position.set(Math.sin(a) * r, 6.2, Math.cos(a) * r); g.rotation.y = a;
        const n = 10 + (k * 3) % 7;
        // The links and the hook merged into one mesh: a mesh per link was ~90 draw calls round the room, and 112-114
        // in all with the camera near the Pressworks' rim (25 Nov).
        const parts: THREE.BufferGeometry[] = [];
        for (let j = 0; j < n; j++) parts.push(plainCopy(link).rotateY(j % 2 ? Math.PI / 2 : 0).translate(0, -j * 0.15, 0));
        parts.push(new THREE.TorusGeometry(0.16, 0.04, 4, 10, Math.PI * 1.3).translate(0, -n * 0.15 - 0.12, 0));
        g.add(new THREE.Mesh(mergeGeometries(parts), iron));
        for (const q of parts) q.dispose();
        room.add(g);
        let swing = 0;
        life.push((t) => {
          g.rotation.z = Math.sin(t * 0.7 + k * 1.3) * 0.045; g.rotation.x = Math.sin(t * 0.5 + k) * 0.03;
          // The end of a sway, where the links knock.
          const dir = Math.sign(Math.cos(t * 0.7 + k * 1.3));
          if (swing && dir && dir !== swing && heard.length < 16) heard.push({ kind: 'chain', x: g.position.x, z: g.position.z });
          if (dir) swing = dir;
        });
      }
    }
    if (wet) {
      // Drips falling from the dark above near the walls and arena edge, each ringing out on the floor.
      const dropC = new THREE.Color(id === 'coldmarrow' ? '#d8ecff' : id === 'glarewell' ? '#e0d8ff' : '#bfe8e0');
      const dropMat = new THREE.MeshBasicMaterial({ color: dropC.clone().multiplyScalar(1.6) });
      const ringMat = new THREE.MeshBasicMaterial({ color: dropC, transparent: true, depthWrite: false });
      for (let k = 0; k < 9; k++) {
        const a = k * 0.73 + 0.4, r = 3 + (k * 2.3) % 4.8;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), dropMat); drop.scale.y = 2.2; room.add(drop);
        const ringM = ringMat.clone();
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), ringM); ring.rotation.x = -Math.PI / 2; ring.position.set(x, FLOOR + 0.015, z); room.add(ring);
        const per = 2.2 + (k % 4) * 0.7, off = k * 0.61;
        let was = -1;
        life.push((t) => {
          const ph = ((t + off) % per) / per, fall = 0.45; // 45% of the cycle falling, then the ring spreads
          // It lands as the ring starts.
          if (was >= 0 && was < fall && ph >= fall && heard.length < 16) heard.push({ kind: 'drip', x, z });
          was = ph;
          drop.visible = ph < fall;
          if (ph < fall) { const f = ph / fall; drop.position.set(x, FLOOR + 6 * (1 - f * f), z); }
          const rp = ph < fall ? -1 : (ph - fall) / 0.35;
          ring.visible = rp >= 0 && rp < 1;
          if (ring.visible) { ring.scale.setScalar(0.08 + 0.5 * rp); ringM.opacity = 0.7 * (1 - rp); }
        });
      }
    }
  }
  return { room, flames, basalt, glows, th, drift, life, heard, kilnMouth, fires };
}

/**
 * Banded tilt-shift (HD-2D step 2, 30 Nov): the middle of the screen, where your hero and the fight are, stays sharp;
 * the top and bottom `band` of the screen blur harder toward the edge, so the room reads as a miniature. The old
 * three.js tilt-shift ramped from one focus line and had been softened to 0.9 so heroes off the line kept sharp, so it
 * barely showed (docs/art/hd2d-direction.md). `px` is the sample step at the very edge in CSS px (9 taps, so +-4 steps).
 */
export const TILT = { band: 0.3, px: 2.8 };
const bandBlur = () => ({
  uniforms: { tDiffuse: { value: null }, d: { value: new THREE.Vector2() }, band: { value: TILT.band } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 d; uniform float band; varying vec2 vUv;
    void main() {
      float f = max(1.0 - smoothstep(0.0, band, vUv.y), smoothstep(1.0 - band, 1.0, vUv.y));
      vec2 s = d * f;
      vec4 c = texture2D(tDiffuse, vUv) * 0.1633;
      c += (texture2D(tDiffuse, vUv - s) + texture2D(tDiffuse, vUv + s)) * 0.1531;
      c += (texture2D(tDiffuse, vUv - 2.0 * s) + texture2D(tDiffuse, vUv + 2.0 * s)) * 0.12245;
      c += (texture2D(tDiffuse, vUv - 3.0 * s) + texture2D(tDiffuse, vUv + 3.0 * s)) * 0.0918;
      c += (texture2D(tDiffuse, vUv - 4.0 * s) + texture2D(tDiffuse, vUv + 4.0 * s)) * 0.051;
      gl_FragColor = c;
    }`,
});

/* ---------- sprites ---------- */
type Frame = { m: HTMLCanvasElement; e: HTMLCanvasElement; w: number; h: number };
/**
 * Hero rim light (HD-2D step 2, 30 Nov): a cool bone-white edge (style.ts MASTER.hearth[1]) along the top of the
 * figure and a fainter one down its sides, as if a lamp stood behind it. Steve's Kiln delve (30 Nov): the warm light
 * washed the hero into one orange shape on the orange floor. One texel thick, on the art's own pixels, so it costs no draw.
 */
/**
 * The Kiln's light, art direction "fired clay, one hand" rule 5 (11 Dec 2026, docs/art/kiln-light): a cool dim
 * ambient and warm pools only at fires, no full-screen warm grade. Was a warm #ffbe80 key at 3.2, a warm lamp over the
 * hero and a warm light just ahead of the hero on the map, then saturation x1.22 on the whole screen, so every room
 * read as one orange wash (players read a warm sepia wash as AI art). Now the key and the lights that follow the hero
 * are cool and dim; the warm light comes from the room's fire at its back (the map's back light, the boss room's kiln
 * mouths and braziers), which also lights sprite edges (FIRE). `follow`: the light ahead of the hero on the map.
 */
const KILN_LIGHT = {
  hemi: '#626a8c', ground: '#2a1a12', hemiK: 0.85, key: '#d4d2dc', keyI: 1.7, rim: '#6c88ff', rimI: 0.9,
  lamp: '#c4c8dc', lampI: 4.5, follow: '#a4a8c4', followK: 0.7,
  /** The boss room keeps its own warm kiln mouths and braziers; only its key and hemi go cool. */
  bossHemi: '#a29eb0', bossKey: '#e2dcdc', bossKeyI: 1.6,
};
/**
 * The Kiln's thin rings (rule 6): the hero's green ring is a thin line with no filled disc under it, and a foe's red
 * ring is a thin band, inner radius `foeIn` of its outer one (was 0.76 everywhere: a thick glowing donut).
 */
const KILN_RING = { heroIn: 0.455, heroOut: 0.5, foeIn: 0.87 };
const RIM_LIGHT = { col: new THREE.Color('#ede3cf'), top: 1.7, side: 0.8, hue: 0.6 };
/** The hero rim light's strength, shared by every hero material so Graphics: Light can turn it off mid-run (lighten). */
const rimU = { rimK: { value: new THREE.Vector2(RIM_LIGHT.top, RIM_LIGHT.side) } };
/**
 * Fire light on sprites (HD-2D step 2b, 30 Nov; docs/art/hd2d-direction.md part C; the Kiln, and the Foundry's teal lamps since 30 Nov). The sprites are
 * flat cards facing the camera, so the Kiln's fires behind them (the beehive kiln mouths, the braziers, the warm light
 * at the back of each Halls room) never lit their faces: every hero and foe got the same flat light. Now the up to
 * `n` nearest fires light the edge texels of each sprite on the side facing them (a fire to the left lights the left
 * edge; one behind lights the top), with a soft warm wash, flickering with the flame. Done in the sprite's own shader
 * from shared uniforms, so it costs no draw and no light (a light switched on or off recompiles every material).
 * `range` is where a fire's light falls to half (world units), `edge`/`top`/`wash` its strengths.
 */
export const FIRE = { n: 4, range: 5, edge: 1.1, top: 0.7, wash: 0.04 };
/**
 * The Drowned Foundry's light on sprites (30 Nov): its boilers' sea-glass gauges and its wall lamps burn teal (the
 * lamps' flame, flameCanvas 'teal'), so their light on a sprite's edge is teal, not the Kiln's fire. A fire's colour
 * comes from its object's userData.fireCol, else MASTER.fire[3].
 */
const FOUNDRY_LAMP = '#4fe3c1';
/** Teal on the Foundry's teal-lit slate read too faintly at the Kiln's strength (30 Nov shots), so its lamps light this much more. */
const FOUNDRY_LAMP_K = 1.8;
/**
 * The Glarewell's light on sprites (30 Nov): the great lens's glare, pale gold (the room's lamp colour), and its wall
 * lamps' cold white (flameCanvas 'pale'). The lens hangs high and about 9 units back, past FIRE.range, so it lights
 * this much more to reach the fight; its light falls on sprites' tops and edges from above and behind.
 */
const GLARE_LENS = '#ffe2a8';
const GLARE_LENS_K = 4.5;
const GLARE_LAMP = '#b8c4f0';
/**
 * The Wrackline's light on sprites (30 Nov): dock lanterns, the place's amber (style.ts ACCENTS.wrackline), over black
 * water. Its wall flames are the quay's lanterns (k 1) and a lantern hangs off the wreck's broken mast on the quay
 * (WRACK_LANTERN_K, about 9.4 back and 4 up, past FIRE.range like the Glarewell's lens).
 */
const WRACK_LANTERN = '#d99a3e';
const WRACK_LANTERN_K = 7;
/**
 * The Coldmarrow's light on sprites (30 Nov): "your coal is the only light" (docs/design/world.md). No braziers or
 * lamps light the sprites there; each living hero's Hearthcoal does, held a little ahead of them, as warm as it is
 * (Player.coal), so foes inside your coal's light catch its ember on the side facing you and foes out in the cold
 * stay dark. Its falloff `range` (3D units) is about the coal's full light radius (COLD.maxR 170 world units), not
 * FIRE.range, so the light stops near where the 2D coal pool ends. `ahead`/`y`: where the coal is held. `k`: at 1.6 and
 * 3.5 the coal hardly showed on the Banked Queen beside you (30 Nov shots, docs/art/coldmarrow-hd2d); at 8 her near side
 * catches it and she stays cold-coloured, at 30 it washed her orange.
 */
const COAL_LIGHT = { col: MASTER.fire[3], k: 8, range: 3, ahead: 0.4, y: 0.6 };
const fireU = {
  fireP: { value: Array.from({ length: FIRE.n }, () => new THREE.Vector3(0, -99, 0)) },
  fireC: { value: Array.from({ length: FIRE.n }, () => new THREE.Color(0, 0, 0)) },
  fireK: { value: new THREE.Vector4(1 / (FIRE.range * FIRE.range), FIRE.edge, FIRE.top, FIRE.wash) },
};
const FIRE_VERT_PARS = 'varying vec3 vFireW; varying float vFireFlip;';
const FIRE_VERT = `vFireW = (modelMatrix * vec4(transformed, 1.0)).xyz; vFireFlip = sign((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).x);`;
const FIRE_FRAG_PARS = `varying vec3 vFireW; varying float vFireFlip; uniform vec3 fireP[${FIRE.n}]; uniform vec3 fireC[${FIRE.n}]; uniform vec4 fireK; uniform vec2 fireTx;`;
// The texel to the right of a sprite's uv is world +x unless the sprite is flipped to face left (vFireFlip).
const fireFrag = (to: string) => `{ float sR = 1.0 - rimA(vMapUv + vec2(fireTx.x, 0.0)), sL = 1.0 - rimA(vMapUv - vec2(fireTx.x, 0.0)), sT = 1.0 - rimA(vMapUv + vec2(0.0, fireTx.y));
    vec3 fl = vec3(0.0);
    for (int i = 0; i < ${FIRE.n}; i++) {
      vec3 d = fireP[i] - vFireW;
      float fall = 1.0 / (1.0 + dot(d, d) * fireK.x);
      float sx = clamp(d.x * vFireFlip / (length(d.xz) + 0.4), -1.0, 1.0);
      float bk = clamp(-d.z / (length(d) + 0.1), 0.0, 1.0);
      fl += fireC[i] * fall * ((max(sx, 0.0) * sR + max(-sx, 0.0) * sL) * fireK.y + sT * bk * fireK.z + fireK.w);
    }
    ${to} += fl * mix(vec3(1.0), diffuseColor.rgb, 0.45); }`;
const RIM_A = `float rimA(vec2 u) { if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return 0.0; return step(0.5, texture2D(map, u).a); }`;
/**
 * Adds the fire light to a sprite material's shader (tx: one edge's width in uv). On a hero (rim material) it goes in
 * after the hue trade-back, so the fire's warmth on the edge isn't traded away with the floor's orange.
 */
function fireShader(sh: THREE.WebGLProgramParametersWithUniforms, tx: THREE.Vector2, rimDone: boolean): void {
  Object.assign(sh.uniforms, fireU, { fireTx: { value: tx } });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${FIRE_VERT_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>\n${FIRE_VERT}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${FIRE_FRAG_PARS}${rimDone ? '' : `\n${RIM_A}`}`)
    .replace(rimDone ? '#include <opaque_fragment>' : '#include <emissivemap_fragment>', rimDone ? `${fireFrag('outgoingLight')}\n#include <opaque_fragment>` : `#include <emissivemap_fragment>\n${fireFrag('totalEmissiveRadiance')}`);
}
/** A foe's material under the fire light: a one-texel edge (the art is drawn at 2x, so half an art pixel: a two-texel edge lit too much of a spiky foe and washed its dark body pink). */
function foeFire(m: THREE.MeshStandardMaterial, w: number, h: number): void {
  const tx = new THREE.Vector2(1 / w, 1 / h);
  m.onBeforeCompile = (sh) => fireShader(sh, tx, false);
  m.customProgramCacheKey = () => 'foeFire';
}
/** Points the shared fire light at this frame's fires (world positions, linear colours times strength); the rest off. */
function setFires(list: { p: THREE.Vector3; c: THREE.Color }[]): void {
  for (let i = 0; i < FIRE.n; i++) {
    const f = list[i];
    if (f) { fireU.fireP.value[i].copy(f.p); fireU.fireC.value[i].copy(f.c); } else { fireU.fireP.value[i].set(0, -99, 0); fireU.fireC.value[i].setRGB(0, 0, 0); }
  }
}
function spriteMat(f: Frame, glow: number, rim = false, fire = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: canvasTex(f.m, { nearest: true }), emissiveMap: canvasTex(f.e, { nearest: true }), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: glow, alphaTest: 0.5, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  // The handoff's trick: a little of the sprite's own colour always glows, so sprites never go black in shadow.
  const own = '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.32;';
  const tx = new THREE.Vector2(1 / f.w, 1 / f.h);
  if (!rim) {
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', own); if (fire) fireShader(sh, tx, false); };
    if (fire) m.customProgramCacheKey = () => 'spriteFire';
    return m;
  }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimCol = { value: RIM_LIGHT.col.clone().convertSRGBToLinear() };
    sh.uniforms.rimTx = { value: tx };
    sh.uniforms.rimK = rimU.rimK;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        uniform vec3 rimCol; uniform vec2 rimTx; uniform vec2 rimK;
        ${RIM_A}`)
      .replace('#include <emissivemap_fragment>', `${own}
        { float top = 1.0 - rimA(vMapUv + vec2(0.0, rimTx.y));
          float side = 1.0 - min(rimA(vMapUv + vec2(rimTx.x, 0.0)), rimA(vMapUv - vec2(rimTx.x, 0.0)));
          totalEmissiveRadiance += rimCol * max(top * rimK.x, side * rimK.y); }`)
      // Keep the art's own hues: the fire light still sets how bright the hero is, but `hue` of its orange tint is
      // traded back for the sprite's colours, so cloth and iron don't all go the floor's orange.
      .replace('#include <opaque_fragment>', `{ vec3 Y = vec3(0.2126, 0.7152, 0.0722);
          vec3 own = diffuseColor.rgb * (dot(outgoingLight, Y) / max(dot(diffuseColor.rgb, Y), 0.04));
          outgoingLight = mix(outgoingLight, min(own, vec3(4.0)), ${RIM_LIGHT.hue.toFixed(2)}); }
        #include <opaque_fragment>`);
    if (fire) fireShader(sh, tx, true);
  };
  m.customProgramCacheKey = () => (fire ? 'heroRimFire' : 'heroRim');
  return m;
}
/** A unit plane standing on its bottom edge, scaled per sprite. */
const standGeo = (pad: number) => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5 - pad, 0); return g; };

let shared: THREE.WebGLRenderer | null = null;

/**
 * What the shared renderer still holds (batch 16 step 2): live GPU geometries, textures and shader programs. Read in
 * town, after the run's view is destroyed, it is everything runs left behind (programs stay on purpose: compiled once).
 * tools/soakcheck.cjs judges a session by it; null before the first view.
 */
export function memory(): { geometries: number; textures: number; programs: number } | null {
  return shared ? { geometries: shared.info.memory.geometries, textures: shared.info.memory.textures, programs: shared.info.programs?.length ?? 0 } : null;
}

/** Batch 12 step 7: frames the run draws before warmLater builds what its first frame didn't (~1.5 s at 60 Hz). */
const WARM_LATE_FRAMES = 90;

export function mount(host: HTMLElement, A: Hd2dAdapter, opts: { fx: boolean; saver: boolean }): Hd2dView {
  /**
   * Graphics: Light (batch 3 step 7, `opts.saver`; Battery saver before 14 Dec): the same look with fewer costs. From
   * the mount: no post (bloom, tilt-shift, vignette, foreground strip), no shadows, no lamp or fire light on sprites,
   * no hero rim light, half the embers and dust, 1x render scale. lighten() switches a running view to it: `saver`
   * turns true, so everything that reads it from then on (shadow casters made later, dust, rush afterimages) follows.
   */
  let saver = opts.saver;
  const fx = opts.fx && !saver;
  const made = (madeTex = new Set<THREE.Texture>());
  // One renderer for every run: three.js keeps its compiled shaders per renderer, so the second Delve on doesn't
  // compile them again (the first is most of the wait after the loading screen on a slow phone).
  const renderer = shared ?? (shared = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
  // Phones: at most 1.5x (2x tripled the bloom's cost for little gain at this pixel-art scale); saver 1x.
  let pr = saver ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pr);
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = !saver; renderer.shadowMap.type = THREE.PCFShadowMap;
  // The renderer is shared by every run, and a run switched to Light (lighten) stops its shadow updates.
  renderer.shadowMap.autoUpdate = true;
  rimU.rimK.value.set(saver ? 0 : RIM_LIGHT.top, saver ? 0 : RIM_LIGHT.side);
  renderer.toneMapping = THREE.NeutralToneMapping;
  // A touch over the handoff's 1.0. Steve, 23 Nov: 0.78 read "very dark".
  renderer.toneMappingExposure = 1.65; // 1.05 read murky on Steve's phone (23 Nov)
  const cv = renderer.domElement;
  cv.className = 'hd2d-canvas';
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:1';
  host.appendChild(cv);
  // A dark band under the HUD's top line: in portrait the room's brightest light sits behind it, and the gold
  // "Fight 1 of 5" was hard to read there at 320 px (QA, 23 Nov).
  const shade = document.createElement('div');
  shade.className = 'hd2d-shade';
  shade.style.cssText = 'position:absolute;left:0;right:0;top:0;height:calc(max(10px, env(safe-area-inset-top)) + 96px);'
    + 'pointer-events:none;z-index:1;background:linear-gradient(to bottom, rgba(8,4,3,0.72), rgba(8,4,3,0.4) 55%, rgba(8,4,3,0))';
  host.appendChild(shade);

  const scene = new THREE.Scene();
  const rid = roomOf(A.world().dungeonId), th0 = ROOMS[rid];
  scene.background = new THREE.Color(th0.bg);
  scene.fog = new THREE.Fog(th0.fog, 26, 46);
  // Vision v2 camera (CP2, docs/design/vision/vision.md section 7): a 30 degree field of view pitched 55 degrees down.
  // The narrow lens keeps far foes the same size as near ones; the steeper look shows more floor per screen height.
  // Was the handoff's 42 degrees, up 15.5 and back 13.6 (49 degrees).
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 140);
  /** The Kiln, round 4 (kilnroom.ts): pixel world, pottery dressing, lower camera, warm key and cool shade, WoW grade. */
  const kilnLook = rid === 'kiln';
  const pitch = kilnLook ? KILN_PITCH : CAM_PITCH;
  const camDir = new THREE.Vector3(0, Math.sin(THREE.MathUtils.degToRad(pitch)), Math.cos(THREE.MathUtils.degToRad(pitch)));
  // Hero and foe sprites lean back to face the camera. Standing straight up, the camera's 49 degree look down showed
  // them at two thirds of their drawn height, squat and wide (Steve, 25 Nov: "sometimes looking a little stretched").
  const SPRITE_TILT = Math.atan2(camDir.y, camDir.z);
  const tiltCos = Math.cos(SPRITE_TILT), tiltSin = Math.sin(SPRITE_TILT);

  const hemi = new THREE.HemisphereLight(th0.hemi[0], th0.hemi[1], th0.hemi[2] * 1.6); scene.add(hemi);
  const key = new THREE.DirectionalLight(th0.key, 1.6);
  key.castShadow = !saver; key.shadow.mapSize.set(512, 512);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 });
  key.shadow.bias = -0.0008; scene.add(key); scene.add(key.target);
  // A warm lamp over your own hero, so the ground you fight on is always lit (the room's other lights sit at its edges).
  const lamp = new THREE.PointLight(kilnLook ? KILN_LIGHT.lamp : th0.lamp, saver ? 0 : kilnLook ? KILN_LIGHT.lampI : 7, 8, 2); lamp.position.set(0, 2.4, 0); if (!saver) scene.add(lamp);
  const rimCool = new THREE.DirectionalLight('#7f8cff', 0.35); rimCool.position.set(4, 6, -10); scene.add(rimCool);
  /**
   * Round 4, on the Kiln's map: a strong warm key and a cool shade (Octopath's split), with a darker fill so light and
   * shadow both read. Tuned for the map's pixel rooms only: in the boss room (its own lights round the great kiln) it
   * read darker and cooler, the round 3 look Steve turned down, so the boss room keeps today's light (kilnLight).
   */
  const lightBase = { hemi: hemi.color.clone(), ground: hemi.groundColor.clone(), hemiI: hemi.intensity, key: key.color.clone(), keyI: key.intensity, rim: rimCool.color.clone(), rimI: rimCool.intensity };
  // KILN_LIGHT (11 Dec): cool dim ambient, warm only at fires, on the map and in the boss room.
  if (kilnLook) { lightBase.hemi.set(KILN_LIGHT.bossHemi); lightBase.key.set(KILN_LIGHT.bossKey); lightBase.keyI = KILN_LIGHT.bossKeyI; }
  const mapLight = { hemi: new THREE.Color(KILN_LIGHT.hemi), ground: new THREE.Color(KILN_LIGHT.ground), hemiI: lightBase.hemiI * KILN_LIGHT.hemiK, key: new THREE.Color(KILN_LIGHT.key), keyI: KILN_LIGHT.keyI, rim: new THREE.Color(KILN_LIGHT.rim), rimI: KILN_LIGHT.rimI };
  let kilnLit: boolean | null = null;
  const kilnLight = (onMap: boolean) => {
    if (!kilnLook || onMap === kilnLit) return;
    kilnLit = onMap; const L = onMap ? mapLight : lightBase;
    hemi.color.copy(L.hemi); hemi.groundColor.copy(L.ground); hemi.intensity = L.hemiI;
    key.color.copy(L.key); key.intensity = L.keyI; rimCool.color.copy(L.rim); rimCool.intensity = L.rimI;
  };
  if (kilnLook) {
    // A soft dark vignette at the screen's edges (a page overlay, no draw).
    const vg = document.createElement('div');
    vg.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;background:radial-gradient(ellipse 75% 65% at 50% 52%, rgba(0,0,0,0) 55%, rgba(4,6,14,0.62) 100%)';
    host.appendChild(vg);
  }
  const flick: { l: THREE.PointLight; base: number; seed: number; speed: number }[] = [];
  const addLight = (c: string, i: number, d: number, p: THREE.Vector3, speed = 1) => { const l = new THREE.PointLight(c, i, d, 2); l.position.copy(p); scene.add(l); flick.push({ l, base: i, seed: Math.random() * 100, speed }); };
  const { room, flames, basalt, glows, drift, life, heard, kilnMouth, fires } = buildRoom(scene, saver, addLight, rid);
  /** HD-2D step 2b: fire light on sprites (FIRE), in the Kiln, the Foundry (its teal lamps and gauges), the Glarewell (its lens), the Coldmarrow (the heroes' coals) and the Wrackline (its dock lanterns), not in battery saver. */
  const fireOn = (rid === 'kiln' || rid === 'foundry' || rid === 'glarewell' || rid === 'coldmarrow' || rid === 'wrackline') && !saver;
  const firePool = fires.map((o) => ({ p: new THREE.Vector3(), c: new THREE.Color(), d: 0, base: new THREE.Color((o.userData.fireCol as string | undefined) ?? MASTER.fire[3]).multiplyScalar((o.userData.fireK as number | undefined) ?? 1) }));
  const mapFire = { p: new THREE.Vector3(), c: new THREE.Color(), d: 0 };
  // The Coldmarrow's coals (COAL_LIGHT): one light a hero, falling off over the coal's reach, not FIRE.range. The
  // uniform is shared by every view, so each room sets its own.
  const coalPool = Array.from({ length: FIRE.n }, () => ({ p: new THREE.Vector3(), c: new THREE.Color() }));
  const coalBase = new THREE.Color(COAL_LIGHT.col).multiplyScalar(COAL_LIGHT.k);
  fireU.fireK.value.x = 1 / (rid === 'coldmarrow' ? COAL_LIGHT.range ** 2 : FIRE.range ** 2);
  /**
   * HD-2D step 2b: the foreground occluder, one mesh (one draw) in the Kiln and the Foundry with the tilt-shift on. It stands between
   * the camera and the fight at OCC.depth of the camera's distance, across the bottom OCC.h of the screen, and its
   * texture is pinned to the world as it moves with the camera, so it slides past faster than the floor (parallax).
   * It draws over everything but is never quite opaque, so a red mark under it still shows.
   */
  const OCC = { depth: 0.42, h: 0.22, tile: 256 / 48, opacity: 0.94 };
  const occTex = canvasTex(occluderCanvas(rid), { repeat: [1, 1] });
  occTex.wrapT = THREE.ClampToEdgeWrapping;
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: occTex, transparent: true, opacity: OCC.opacity, depthTest: false, depthWrite: false, fog: false }));
  occ.renderOrder = 60; occ.frustumCulled = false; occ.visible = (rid === 'kiln' || rid === 'foundry' || rid === 'glarewell' || rid === 'coldmarrow' || rid === 'wrackline') && fx; scene.add(occ);
  const occFwd = new THREE.Vector3(), occUp = new THREE.Vector3();
  let roomFor = -1;

  const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = FLOOR + y; m.renderOrder = 2; scene.add(m); return m; };
  const blobTex = kilnLook ? canvasTex(ditherDotCanvas(), { nearest: true }) : canvasTex(dotCanvas('rgba(0,0,0,.7)', 'rgba(0,0,0,0)'));
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
  const circle = new THREE.CircleGeometry(1, 24);

  /**
   * Batch 15 step 11: where each hero's name goes (over the figure's own head), for view.heroHead. The names used to be
   * sprites in this scene, lifted apart in screen space (phone pass, Hammerdeep Halls, 25 Nov), but at a group start
   * they still printed over each other ("Emberwright (bot)" over "Lumen (bot)", the batch 14 panel), and on a 320 px
   * phone the tilt-shift blurred and shrank them past reading. The overlay draws them now (GameScene.drawLabels3d), as it
   * does foe names: sharp, at the 2D size, with the bot mark, spaced apart and kept off the HUD.
   */
  const heroHeads: { x: number; z: number; h: number; at: number }[] = [];

  /* heroes */
  const F = artFrames(true) as Record<string, Record<string, Frame>>;
  // One standing plane per hero grid (HERO_SPEC: the 48 px sets and the old 36 px ones), so each set's feet sit on the floor.
  // `top`: empty rows above the art in the idle frame (heroPx measures the figure, not its canvas).
  type HeroGrid = { W: number; H: number; pad: number; px: number; top?: number };
  // Each set's grid comes from its own frames (11 Dec): the free-pack sets are wider and taller than the 48 px grid
  // (HERO48, 67x61) they used to be stretched onto, which drew heroes squeezed to about half their width ("a thin flat
  // sprite", Steve). Now every hero texel is FOE_PX, the same pixel grid as the foes, feet on the frame's lowest row.
  const gridOfSet = (set: Record<string, Frame>, fallback: HeroGrid): HeroGrid => {
    const f = set.idle0 ?? set.idle;
    const c = f?.m;
    if (!c || !c.getContext) return fallback;
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let lo = -1, hi = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 127) { if (hi < 0) hi = y; lo = y; break; }
    if (lo < 0) return fallback;
    return { W: c.width, H: c.height, pad: c.height - 1 - lo, px: FOE_PX, top: hi };
  };
  const setGrid = new Map<string, HeroGrid>(Object.entries(F).map(([k, set]) => [k, gridOfSet(set, (HERO_SPEC as Record<string, HeroGrid>)[k] ?? HERO)]));
  const heroGrids: HeroGrid[] = [HERO, ...setGrid.values()];
  const heroGeos = new Map<HeroGrid, THREE.BufferGeometry>(heroGrids.map((g) => [g, standGeo(g.pad / g.H)]));
  const gridOf = (cls: string): HeroGrid => setGrid.get(ART[cls] ?? 'ew') ?? HERO;
  /** How many numbered frames each pose of a hero's set has (0 = none; walk falls back to 6 or 4). */
  const heroPoseN = new Map<object, { walk: number; idle: number; wind: number; strike: number; hit: number; cast: number; roll: number; low: number }>();
  const heroPoses = (h: { mats: Record<string, unknown> }) => {
    let p = heroPoseN.get(h.mats);
    if (!p) {
      const M = h.mats, cnt = (pre: string) => { let k = 0; while (M[pre + k]) k++; return k; };
      p = { walk: cnt('walk') || 4, idle: cnt('idle'), wind: cnt('wind'), strike: cnt('strike'), hit: cnt('hit'), cast: cnt('cast'), roll: cnt('roll'), low: cnt('low') };
      heroPoseN.set(h.mats, p);
    }
    return p;
  };
  /** How many numbered frames `pre` has in a hero's set. */
  const moveFrames = (M: Record<string, unknown>, pre: string) => { let k = 0; while (M[pre + k]) k++; return k; };
  /** Which side (1 right, -1 left) the nearest foe stands on: an ability's move faces it, as p.facing may still be the way you last ran. */
  const towardFoe = (p: { x: number; y: number; facing?: number }) => {
    let best = 260 ** 2, dir = Math.cos(p.facing ?? 0) < 0 ? -1 : 1;
    for (const e of A.world().enemies) {
      if (!e.alive) continue;
      const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d < best && Math.abs(e.x - p.x) > 1) { best = d; dir = e.x < p.x ? -1 : 1; }
    }
    return dir;
  };
  /** A hero's hit frames play over this long after a hit lands. */
  const HERO_HIT = 0.24;
  // Every hero's green ring, its faint disc and its blob shadow are three instanced meshes for the whole party, not three
  // meshes each: a raid party of four cost 21 draws over solo, 7 a hero (design, H5 raid trash, 25 Nov).
  // The colour is GOOD (#5dff8a), declared further down.
  const MAX_HEROES = 8;
  const heroFlat = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const im = new THREE.InstancedMesh(geo, mat, MAX_HEROES); im.frustumCulled = false; im.renderOrder = 2; im.count = 0; scene.add(im); return im;
  };
  const heroRings = heroFlat(new THREE.RingGeometry(kilnLook ? KILN_RING.heroIn : 0.4, kilnLook ? KILN_RING.heroOut : 0.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  const YOUR_RING = new THREE.Color('#5dff8a').multiplyScalar(kilnLook ? 1.3 : 0.8), YOUR_DISC = new THREE.Color('#5dff8a');
  const heroDiscs = heroFlat(new THREE.CircleGeometry(0.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.18, depthWrite: false }));
  // The colours are there before the first draw, so each shader compiles once.
  for (let k = 0; k < MAX_HEROES; k++) { heroRings.setColorAt(k, YOUR_RING); heroDiscs.setColorAt(k, YOUR_DISC); }
  heroDiscs.visible = !kilnLook;
  const heroBlobs = heroFlat(circle.clone().rotateX(-Math.PI / 2), blobMat);
  // Your hero's danger ring (dangerAt): red, closing in on the green ring as a hit that will land on you nears. One mesh,
  // drawn only while you are in harm's way. It draws over the other heroes (no depth test), under your own figure: in a raid's crowd of four the
  // allies stood on it and hid it.
  const dangerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b3b').multiplyScalar(1.4), transparent: true, depthWrite: false, depthTest: false });
  const dangerRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 48).rotateX(-Math.PI / 2), dangerMat);
  dangerRing.renderOrder = 6.5; dangerRing.frustumCulled = false; dangerRing.visible = false; scene.add(dangerRing);
  // Your own mark (batch 6 step 4, 15 Dec 2026): in a party every hero stands on the same green ring, and on a 320-430 px
  // phone a kid could not tell which of four figures was theirs. Only your hero carries a green arrowhead bobbing over its
  // head (the ally signal's green, a shape nobody else has; dark edge so it holds on pale floors) and a double-width feet
  // ring. One sprite, drawn only in a party, over everything (no depth test) like the ally names.
  const youCanvas = (() => {
    const c = mk(64, 64), k = c.getContext('2d')!;
    const tip = () => { k.beginPath(); k.moveTo(6, 10); k.lineTo(32, 22); k.lineTo(58, 10); k.lineTo(32, 56); k.closePath(); };
    k.lineJoin = 'round'; tip(); k.lineWidth = 8; k.strokeStyle = '#120d0b'; k.stroke();
    k.fillStyle = '#5dff8a'; k.fill();
    k.beginPath(); k.moveTo(14, 16); k.lineTo(32, 25); k.lineTo(32, 46); k.closePath(); k.fillStyle = 'rgba(255,255,255,0.55)'; k.fill();
    return c;
  })();
  const youMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(youCanvas), depthTest: false, depthWrite: false, transparent: true }));
  youMark.scale.set(YOU_MARK.size, YOU_MARK.size, 1); youMark.renderOrder = 10; youMark.frustumCulled = false; youMark.visible = false; scene.add(youMark);
  // The ember in a hero's hands (batch 16 step 5zzzzzi, client/carryart.ts): held up over the head while they carry it, over
  // everything, so a still says why the attack has stopped. One sprite a carrier (one draw, youMark's program), only then.
  const carryMats = carryFrames().map((c) => new THREE.SpriteMaterial({ map: canvasTex(c, { nearest: true }), depthTest: false, depthWrite: false, transparent: true }));
  const carried: THREE.Sprite[] = [];
  const carriedFor = (i: number): THREE.Sprite => {
    let m = carried[i];
    if (!m) { m = carried[i] = new THREE.Sprite(carryMats[0]); m.center.set(0.5, 0); m.renderOrder = 9; m.frustumCulled = false; m.visible = false; scene.add(m); }
    return m;
  };
  carriedFor(0); // there from the start, so picking one up mid-fight builds nothing
  // Planted glow (PLANT, plant to shoot, 13 Dec 2026): your ranged hero (SIM.plantClasses) has stood still long enough
  // that its basic attack is at full power. A ring of light in the class colour round the feet ring, clear in the middle
  // (batch 17 step 11o: its white-hot core and wide pale halo washed out the very hero it marked), which
  // pops in (shrinks onto the hero, flaring) the moment the hero plants and then breathes. Additive and with no hatch or
  // dashes, so it never reads as a gold soak circle. One mesh, drawn only while planted in a fight.
  const plantCanvas = (() => {
    const c = mk(128, 128), k = c.getContext('2d')!;
    const g = k.createRadialGradient(64, 64, 0, 64, 64, 64);
g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(0.56, 'rgba(255,255,255,0.7)'); g.addColorStop(0.68, 'rgba(255,255,255,0.18)'); g.addColorStop(0.85, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(0.58, 'rgba(255,255,255,0.9)'); g.addColorStop(0.7, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = g; k.fillRect(0, 0, 128, 128); return c;
  })();
  const plantMat = new THREE.MeshBasicMaterial({ map: canvasTex(plantCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const plantGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), plantMat);
  plantGlow.renderOrder = 1; plantGlow.frustumCulled = false; plantGlow.visible = false; scene.add(plantGlow);
  let plantCls = '';
  const hfM = new THREE.Matrix4();
  type HeroS = { cls: string; mesh: THREE.Mesh; mats: Record<string, THREE.MeshStandardMaterial>; 
    /** Attack pose: when the last attack began (run time), and what the hero's attack timers read last frame. */
    atkAt: number; castAt: number; /** The ability's own move now playing ('' = none) and when it began. */ move: string; moveAt: number; /** Which way that move faces, held to its end (0 = the way the hero travels). */ moveDir: number; lastVolley: number; lastSwings: number; lastCds: number[];
    /** Walk cycle: world units walked (picks the stride frame) and where the hero stood last frame. Which way the last swing swept. */
    walked: number; wx: number; wy: number; sweepDir: number;
    /** The art set's grid (texel size, canvas, feet pad), and whether its walk frames carry their own bob (48 px sets). */
    grid: HeroGrid; selfBob: boolean;
    /** When the last hit landed and the hurt flash last frame (the hit frames play over HERO_HIT). */
    hitAt?: number; hurt?: number;
    /** Your own hero only: its pose at the true spot (the shadow is cast from there, since the drawn sprite is lifted). */
    twin?: THREE.Object3D;
    /** The frame drawn this frame, as named in the hero atlas (heroAtlas): its shadow and green outline use it. */
    frame: string };
  const heroes: HeroS[] = [];
  /** Per enemy slot: its attack timers last frame, when its last attack began, and which way it lunged. */
  const foeAtk: ({ born: number; touch: number; abil: number; at: number; dx: number; dz: number; sd?: number; walked?: number; cast?: boolean; castId?: string; castT?: number; hitAt?: number; hf?: number; rw0?: number; ra?: number; dashing?: boolean; rx0?: number; rz0?: number; skidAt?: number; dustAt?: number } | undefined)[] = [];
  const heroSprite = (i: number, cls: string): HeroS => {
    const set = F[ART[cls] ?? 'ew'];
    const mats: Record<string, THREE.MeshStandardMaterial> = {};
    for (const p of Object.keys(set)) mats[p] = spriteMat(set[p], 1.8, true, fireOn);
    const grid = gridOf(cls), heroGeo = heroGeos.get(grid)!;
    // Its shadow and green outline are drawn by the party's hero batch (heroBatch), so the sprite casts none itself.
    const mesh = new THREE.Mesh(heroGeo, mats.idle); mesh.castShadow = false;
    mesh.scale.set(grid.W * grid.px, grid.H * grid.px, 1); mesh.rotation.x = -SPRITE_TILT; scene.add(mesh);
    const h: HeroS = { cls, mesh, mats, frame: '', atkAt: -9, castAt: -9, move: '', moveAt: -9, moveDir: 0, lastVolley: 0, lastSwings: 0, lastCds: [], walked: 0, wx: NaN, wy: NaN, sweepDir: 1, grid, selfBob: !!set.walk5 };
    if (i === 0) {
      h.twin = new THREE.Object3D();
      // Your own figure is painted after the foes' red edges (they show through bodies, 6) and the red danger ring, so nothing
      // lies on it (herospace.ts); only its own line, arrow and carried ember come later. One draw, as before.
      mesh.renderOrder = 7;
      for (const m of Object.values(mats)) { m.transparent = true; m.forceSinglePass = true; }
    }
    heroes[i] = h; return h;
  };
  const dropHero = (h: HeroS) => { scene.remove(h.mesh); };
  /**
   * The Slagbinder's Cannon tracer, one per hero slot: a white-hot slug races down the shot line at waist height and
   * leaves a glowing trail that thins and fades (the 2D view draws the same on its effects layer, which the 3D floor
   * bridge leaves out). A unit box laid along +x, scaled to the drawn length; only drawn for a moment after each shot.
   */
  const tracerGeo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
  const tracers: { trail: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>; at: number; x: number; z: number; a: number }[] = [];
  const TRACER_LIFE = 0.3;
  const tracerFor = (i: number) => {
    if (!tracers[i]) {
      const trail = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.2, 0.45), transparent: true, depthWrite: false }));
      trail.visible = false; trail.frustumCulled = false; scene.add(trail);
      tracers[i] = { trail, at: -9, x: 0, z: 0, a: 0 };
    }
    return tracers[i];
  };

  /** What a blow leaves in the air (smears.ts): each class's sweep, a foe's red one, the muzzle's fire. */
  const smears = makeSmears(scene, FLOOR + HERO_ANIM.smearY, FLOOR + 0.5, () => A.world().time);
  let smearsLive = 0;

  /* foes */
  const foeGeo = standGeo(0.04);
  // The sprites lean back by SPRITE_TILT, which would turn their normals up into the lights and wash them out; these
  // normals point straight at the camera's side of the room (world +z) once leaned, so they light as they did upright.
  for (const g of [...heroGeos.values(), foeGeo]) { const n = g.attributes.normal as THREE.BufferAttribute; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, -tiltSin, tiltCos); }
  /** A foe mesh's material until its first frame sets its own (every foe, the Regent too, now draws a sheet or pixel set). */
  const blankMat = new THREE.MeshBasicMaterial({ visible: false });
  // HD-2D step 4 (foes48.ts): foes with a pixel set draw it instead of their 2D sheet, nearest-filtered on the heroes'
  // texel. Their userData size is given in 2D texture pixels (texScale), so every size site keeps working unchanged.
  // Bosses (bosses48.ts) join the same table: the Kiln Mother first; the Glass Heir (glassheir48.ts) Dowager Bellows (maelra48.ts) and Aunt Ebb (ebb48.ts) the Banked Queen (bankedqueen48.ts) the Iron Uncle (uncle48.ts) and Uncle Glut + his Craw (glut48.ts) and Grandmother Slag (slag48.ts) and the Colossus (colossus48.ts) and the Furnace Regent (regent48.ts) have their own files.
  const PIX = { ...foeSets(), ...coldSets(), ...hammerSets(), ...bossSets(), ...heirSets(), ...maelraSets(), ...ebbSets(), ...queenSets(), ...uncleSets(), ...glutSets(), ...slagSets(), ...colossusSets(), ...regentSets(), ...forkSets(), ...stampSets(), ...tasterSets(), ...slaglingSets() } as Record<string, Record<string, { m: HTMLCanvasElement; w: number; h: number }>>;
  Object.assign(PIX, reglazeSets(PIX as never)); // batch 5 step 1: the Ashvents' and the Pressworks' re-glazed foes
  Object.assign(PIX, pressSets()); // the Pressworks' own clay press tools (press48.ts) over their re-glazed sets
  fillFrames(PIX as never); // batch 14 fix 6c: a set with no drawn hit frames recoils from its own pixels; one with no idle breathes (framefill.ts)
  pixNow = PIX; // the win screen's fallen boss (standingFrame below)
  const foeCanvas = (key: string, n: number | string): HTMLCanvasElement | null => PIX[key] ? PIX[key][n]?.m ?? PIX[key][0].m : typeof n === 'number' ? A.frame(key, n) : null;
  /** How many frames of each pose a pixel set has: walk '0'..'n-1', and idle0.., wind0.., atk0.., hit0.. (0 = none). */
  const poseN = new Map<string, { walk: number; idle: number; wind: number; atk: number; hit: number }>();
  const posesOf = (key: string) => {
    let p = poseN.get(key);
    if (!p) {
      const s = PIX[key], cnt = (pre: string) => { let k = 0; while (s[pre + k]) k++; return k; };
      p = { walk: cnt('') || FOE_WALK, idle: cnt('idle'), wind: cnt('wind'), atk: cnt('atk'), hit: cnt('hit') };
      poseN.set(key, p);
    }
    return p;
  };
  const foeSize = (key: string, c: HTMLCanvasElement) => PIX[key] ? { w: c.width * FOE_PX / (A.texScale * S), h: c.height * FOE_PX / (A.texScale * S), pix: true } : { w: c.width, h: c.height };
  const foeMats = new Map<string, THREE.MeshStandardMaterial | null>();
  const foeMat = (key: string, n: number | string) => {
    const id = `${key}#${n}`;
    let m = foeMats.get(id);
    if (m === undefined) {
      const c = foeCanvas(key, n);
      if (c) {
        const near = { nearest: !!PIX[key] };
        m = new THREE.MeshStandardMaterial({ map: canvasTex(c, near), alphaTest: 0.45, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(1, 1, 1), emissiveMap: canvasTex(c, near), emissiveIntensity: 0.22 });
        (m.map as THREE.Texture).userData = foeSize(key, c);
        if (fireOn) foeFire(m, c.width, c.height);
        stepsBack(m);
      } else m = null;
      foeMats.set(id, m);
    }
    return m;
  };
  // CP2 feel kit (client/feel.ts): a hit foe's white flash. The same frame washed toward warm white (by FLASH_MIX: 0.8
  // trash, 0.6 elites), unlit so it reads white in any room, swapped in for the flash's 70-80 ms. No extra draws.
  const flashMats = new Map<string, THREE.MeshBasicMaterial | null>();
  const foeFlashMat = (key: string, n: number | string, mix: number) => {
    const id = `${key}#${n}#${mix}`;
    let m = flashMats.get(id);
    if (m === undefined) {
      const c = foeCanvas(key, n);
      if (c) {
        const cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height;
        const k = cv.getContext('2d')!;
        k.drawImage(c, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = `rgba(255,248,240,${mix})`; k.fillRect(0, 0, cv.width, cv.height);
        m = new THREE.MeshBasicMaterial({ map: canvasTex(cv, { nearest: !!PIX[key] }), alphaTest: 0.45, side: THREE.DoubleSide });
        (m.map as THREE.Texture).userData = foeSize(key, c);
      } else m = null;
      flashMats.set(id, m);
    }
    return m;
  };
  // CP2 feel kit: kills break into clay shards that fly out and stay on the floor. One instanced mesh for every shard in
  // the run (one draw, no shadow), oldest reused first. Clay tones from style.ts MASTER.clay.
  const SHARD_CAP = 160;
  const shardGeo = new THREE.TetrahedronGeometry(1, 0); shardGeo.scale(1, 0.35, 0.8);
  const shardMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
  const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_CAP);
  shardMesh.count = 0; shardMesh.frustumCulled = false; shardMesh.castShadow = false; shardMesh.receiveShadow = !saver;
  // Its colour buffer from the start: three.js adds it on the first setColorAt, and that changes the shader (a new
  // program to link mid-run, the first time a foe breaks).
  shardMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SHARD_CAP * 3).fill(1), 3);
  scene.add(shardMesh);
  // Light biscuit and fired clay (the two pale clay steps), so shards read on dark iron floors and the Kiln's brick alike.
  const clayCols = [MASTER.clay[3], MASTER.clay[2], MASTER.clay[3], MASTER.hearth[1]].map((c) => new THREE.Color(c));
  type Shard = { x: number; z: number; vx: number; vz: number; at: number; rot: number; spin: number; s: number };
  const shards: Shard[] = [];
  let shardNext = 0, shardsMoving = false, shardsOnMap = false;
  const shardM = new THREE.Matrix4(), shardQ = new THREE.Quaternion(), shardE = new THREE.Euler(), shardP = new THREE.Vector3(), shardS = new THREE.Vector3();
  const SHARD_FLY = 0.33;
  const shatter = (wx: number, wy: number, n: number, r: number) => {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = (0.9 + Math.random() * 1.4) * Math.max(0.6, r * S * 2.2);
      const sh: Shard = { x: wx * S, z: wy * S, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, at: t, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 14, s: (0.06 + Math.random() * 0.07) * Math.min(1.8, 0.7 + r / 24) };
      const i = shardNext; shardNext = (shardNext + 1) % SHARD_CAP;
      shards[i] = sh;
      shardMesh.setColorAt(i, clayCols[(i * 7 + k) % clayCols.length]);
      if (shardMesh.count < SHARD_CAP) shardMesh.count = Math.max(shardMesh.count, i + 1);
    }
    if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
    shardsMoving = true;
  };
  const shardsUpdate = () => {
    if (!shardsMoving) return;
    let moving = false;
    for (let i = 0; i < shardMesh.count; i++) {
      const sh = shards[i]; if (!sh) continue;
      const u = Math.min(1, (t - sh.at) / SHARD_FLY);
      if (u < 1) moving = true;
      else if (sh.at < 0) continue; // already laid flat: its matrix stays as it is
      const ease = 1 - (1 - u) * (1 - u);
      const x = sh.x + sh.vx * SHARD_FLY * ease, z = sh.z + sh.vz * SHARD_FLY * ease;
      const y = FLOOR + sh.s * 0.3 + Math.sin(u * Math.PI) * 0.35;
      shardE.set(u < 1 ? sh.spin * u : 0, sh.rot + sh.spin * u * 0.3, u < 1 ? sh.spin * u * 0.5 : 0);
      shardMesh.setMatrixAt(i, shardM.compose(shardP.set(x, y, z), shardQ.setFromEuler(shardE), shardS.set(sh.s, sh.s, sh.s)));
      if (u >= 1) sh.at = -1;
    }
    shardMesh.instanceMatrix.needsUpdate = true;
    shardsMoving = moving;
  };
  type FoeS = { mesh: THREE.Mesh; rim: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; inst?: { key: string; fr: number | string }; glow?: number; flashK?: number; shield?: THREE.Mesh; anchor?: THREE.Group; eye?: EyeS; horn?: HornS; conch?: ConchS; bellows?: ReturnType<typeof makeKmBellows>; gorge?: THREE.Mesh };
  // Phase 16 U2, the Ballast (design #606): an iron anchor on a chain at its side. It drops as Enemy.aux counts up to
  // BALLAST.plantDelay, bites into the floor once planted, and heaves up and glows while it winds up its slam.
  const anchorIron = new THREE.MeshStandardMaterial({ color: '#5a6470', roughness: 0.5, metalness: 0.85, emissive: new THREE.Color('#ff9040'), emissiveIntensity: 0 });
  // The anchor's iron parts are baked into one geometry (one draw, one shadow draw) instead of 6 meshes: with 4 heroes
  // the Ballast pack was 98-99 draws at 320x568, over the 96 bar. Only the chain stays its own mesh (it stretches).
  let anchorGeo: THREE.BufferGeometry | null = null;
  const anchorIronGeo = () => {
    if (anchorGeo) return anchorGeo;
    const at = (geo: THREE.BufferGeometry, x: number, y: number, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, 0)); return geo; };
    const parts = [
      new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8).translate(0, 0.35, 0),
      at(new THREE.TorusGeometry(0.26, 0.05, 6, 16, Math.PI), 0, 0.26, Math.PI),
      at(new THREE.ConeGeometry(0.08, 0.18, 4), -0.26, 0.3), at(new THREE.ConeGeometry(0.08, 0.18, 4), 0.26, 0.3),
      at(new THREE.BoxGeometry(0.4, 0.06, 0.06), 0, 0.62),
      at(new THREE.TorusGeometry(0.08, 0.025, 6, 12), 0, 0.76),
    ];
    anchorGeo = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q)));
    for (const q of parts) q.dispose();
    return anchorGeo;
  };
  const makeAnchor = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(anchorIronGeo(), anchorIron));
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5).translate(0, 0.5, 0), anchorIron); chain.position.y = 0.82; chain.name = 'chain'; g.add(chain);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !saver; });
    scene.add(g); return g;
  };
  // Phase 16 U2, the Lampeye (design #612): a floating eye in 3D, not a sprite. Its iris turns to your hero, glows
  // brighter and its pupil narrows as the gaze (Enemy.aux) builds; while it can see you a pale beam joins you, which
  // flares through Searing Look. A pillar between you breaks the beam, as it breaks the gaze. A red shell behind the eye
  // shows through anything in front of it, like every foe's red outline.
  type EyeS = { g: THREE.Group; ball: THREE.Mesh; iris: THREE.Mesh; pupil: THREE.Mesh; lid: THREE.Mesh; hull: THREE.Mesh; beam: THREE.Mesh; irisMat: THREE.MeshStandardMaterial; beamMat: THREE.MeshBasicMaterial };
  const eyeVeins = (() => { const c = mk(128, 64), k = c.getContext('2d')!; k.fillStyle = '#f2e8d6'; k.fillRect(0, 0, 128, 64); k.strokeStyle = 'rgba(190,60,50,0.55)'; k.lineWidth = 1;
    for (let i = 0; i < 22; i++) { k.beginPath(); let x = Math.random() * 128, y = 64; k.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (Math.random() - 0.5) * 14; y -= 4 + Math.random() * 5; k.lineTo(x, y); } k.stroke(); }
    return canvasTex(c); })();
  const eyeBallGeo = new THREE.SphereGeometry(1, 24, 16);
  const eyeLidGeo = new THREE.SphereGeometry(1.08, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const eyeIrisGeo = new THREE.CircleGeometry(0.62, 24);
  const eyePupilGeo = new THREE.CircleGeometry(0.26, 18);
  const eyeBeamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const makeEye = (): EyeS => {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(eyeBallGeo, new THREE.MeshStandardMaterial({ map: eyeVeins, roughness: 0.35, metalness: 0, emissive: new THREE.Color('#fff2d8'), emissiveMap: eyeVeins, emissiveIntensity: 0.3 }));
    const irisMat = new THREE.MeshStandardMaterial({ color: '#e07a10', roughness: 0.4, emissive: new THREE.Color('#ff9a20'), emissiveIntensity: 0.6 });
    const iris = new THREE.Mesh(eyeIrisGeo, irisMat); iris.position.z = 1.001;
    const pupil = new THREE.Mesh(eyePupilGeo, new THREE.MeshBasicMaterial({ color: '#0a0604' })); pupil.position.z = 1.003;
    const lid = new THREE.Mesh(eyeLidGeo, new THREE.MeshStandardMaterial({ color: '#2e2a33', roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide }));
    lid.rotation.x = -Math.PI / 2 + 0.35; // a dark hood over the back and top, open toward the front
    lid.position.z = -0.12;
    const hull = new THREE.Mesh(eyeBallGeo, new THREE.MeshBasicMaterial({ color: BAD, transparent: true, opacity: 0.5, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false }));
    hull.scale.setScalar(1.14); hull.renderOrder = 6;
    // The eye draws in the transparent pass after its hull (three.js draws every opaque mesh first, so an opaque eye
    // was painted over by the depth-ignoring hull and showed as a plain red ball).
    for (const m of [ball, iris, pupil, lid]) { m.renderOrder = 7; const mm = m.material as THREE.Material; mm.transparent = true; mm.opacity = 1; }
    g.add(hull, ball, lid, iris, pupil);
    ball.castShadow = lid.castShadow = !saver;
    scene.add(g);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff4c0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const beam = new THREE.Mesh(eyeBeamGeo, beamMat); beam.renderOrder = 5; scene.add(beam);
    return { g, ball, iris, pupil, lid, hull, beam, irisMat, beamMat };
  };
  // Phase 16 U2, the Dimhorn (design #621): a long curled horn on its head. The horn frosts over and glows cold blue as
  // its time in the dark (Enemy.aux) fills toward the Dark Call; through the call it tips up and blue rings of sound
  // roll off its bell, so you know to bring your coal's light over it.
  type HornS = { g: THREE.Group; mat: THREE.MeshStandardMaterial; rings: THREE.Mesh[]; ringMat: THREE.MeshBasicMaterial };
  const hornCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 0.28, 0), new THREE.Vector3(0.22, 0.5, 0), new THREE.Vector3(0.48, 0.58, 0), new THREE.Vector3(0.7, 0.5, 0)]);
  const hornGeo = (() => {
    const g = new THREE.TubeGeometry(hornCurve, 24, 1, 8, false);
    // Taper: thick at the root, flaring again into a small bell at the tip.
    const pos = g.attributes.position as THREE.BufferAttribute, n = pos.count, ring = 9;
    for (let v = 0; v < n; v++) {
      const seg = Math.floor(v / ring) / 24, c = hornCurve.getPointAt(seg); // TubeGeometry lays rings by arc length
      const r = seg < 0.85 ? 0.09 * (1 - seg * 0.75) : 0.035 + (seg - 0.85) * 0.5;
      const x = pos.getX(v) - c.x, y = pos.getY(v) - c.y, z = pos.getZ(v) - c.z, l = Math.hypot(x, y, z) || 1;
      pos.setXYZ(v, c.x + (x / l) * r, c.y + (y / l) * r, c.z + (z / l) * r);
    }
    g.computeVertexNormals();
    return g;
  })();
  const hornTip = hornCurve.getPointAt(1);
  const hornRingGeo = new THREE.TorusGeometry(1, 0.06, 6, 28);
  const makeHorn = (): HornS => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#d8d0bc', roughness: 0.45, metalness: 0.05, emissive: new THREE.Color('#7aa8ff'), emissiveIntensity: 0 });
    const m = new THREE.Mesh(hornGeo, mat); m.castShadow = !saver; g.add(m);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#9ab8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const rings: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(hornRingGeo, ringMat.clone()); r.position.copy(hornTip); r.rotation.y = Math.PI / 2; g.add(r); rings.push(r); }
    scene.add(g);
    return { g, mat, rings, ringMat };
  };
  // Phase 16 U2, the Conchblower (design #623): a great spiral shell carried at its side. Through its Conch Call
  // (Quenchable; it hastens the Ebb) it lifts the shell to its mouth, the shell glows sea green, rings of sound roll
  // off the mouth and a ripple runs out over the floor around it.
  type ConchS = { g: THREE.Group; shell: THREE.Group; mat: THREE.MeshStandardMaterial; rings: THREE.Mesh[]; ripple: THREE.Mesh; rippleMat: THREE.MeshBasicMaterial };
  const conchStripes = (() => { const c = mk(64, 64), k = c.getContext('2d')!; k.fillStyle = '#f1d9c4'; k.fillRect(0, 0, 64, 64); k.fillStyle = '#c98a6a';
    for (let y = 0; y < 64; y += 8) { k.save(); k.translate(0, y); k.transform(1, 0.35, 0, 1, 0, 0); k.fillRect(0, 0, 64, 3); k.restore(); } return canvasTex(c); })();
  const conchGeo = (() => {
    const at = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number) =>
      geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const parts = [at(new THREE.ConeGeometry(0.2, 0.55, 12, 1), -0.1, 0, 0, 0, 0, -Math.PI / 2), at(new THREE.TorusGeometry(0.16, 0.07, 8, 16), 0.12, 0, 0, 0, Math.PI / 2, 0)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; parts.push(at(new THREE.ConeGeometry(0.03, 0.1, 5), 0.02 - k * 0.06, Math.cos(a) * 0.17, Math.sin(a) * 0.17, a, 0, 0)); }
    return mergeGeometries(parts.map((q) => q.index ? q.toNonIndexed() : q));
  })();
  const makeConch = (): ConchS => {
    const g = new THREE.Group(), shell = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ map: conchStripes, roughness: 0.4, metalness: 0.05, emissive: new THREE.Color('#40ffc8'), emissiveIntensity: 0 });
    // One mesh (Wrackline draws, 01 Dec 2026): the body, whorl and five spikes were 7 shadow-casting meshes, 14 draws a
    // conch; the same parts merged into one geometry draw the same shell for 2.
    const body = new THREE.Mesh(conchGeo, mat); body.castShadow = !saver; shell.add(body);
    g.add(shell);
    const rings: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(hornRingGeo, new THREE.MeshBasicMaterial({ color: '#7dffd8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); r.rotation.x = -0.6; g.add(r); rings.push(r); } // facing the camera, not edge-on
    scene.add(g);
    const rippleMat = new THREE.MeshBasicMaterial({ color: '#7dffd8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), rippleMat); ripple.rotation.x = -Math.PI / 2; scene.add(ripple);
    return { g, shell, mat, rings, ripple, rippleMat };
  };
  // Phase 16 U2, the Ashwall, now the Foundry's Platter (CP5): a great clay platter carried before it, rust-glazed with a
  // verdigris band and its cracks still glowing, turned to Enemy.aux (its shield facing). A shallow dish (wider face than
  // back) so the rim reads from the side; one mesh as before. The front arc and the shelter wedge are 2D floor marks.
  const slagCracks = (() => { const c = mk(64, 64), k = c.getContext('2d')!; k.fillStyle = '#000'; k.fillRect(0, 0, 64, 64); k.strokeStyle = '#ffffff'; k.lineWidth = 2;
    for (let i = 0; i < 9; i++) { k.beginPath(); let x = Math.random() * 64, y = Math.random() * 64; k.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (Math.random() - 0.5) * 26; y += (Math.random() - 0.5) * 26; k.lineTo(x, y); } k.stroke(); }
    return canvasTex(c); })();
  const platterTex = (() => { const c = mk(64, 64), k = c.getContext('2d')!; // cap UVs are radial: centre (32,32), rim at r 32
    for (const [r, col] of [[32, '#5a2e1c'], [30, '#b06a3e'], [24, '#8a4a2a'], [21, '#3f8f7a'], [18.5, '#d9ae82'], [9, '#b5835e']] as [number, string][]) { k.fillStyle = col; k.beginPath(); k.arc(32, 32, r, 0, Math.PI * 2); k.fill(); }
    return canvasTex(c); })();
  const shieldMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: platterTex, roughness: 0.6, metalness: 0.05, emissive: new THREE.Color('#ff7a30'), emissiveMap: slagCracks, emissiveIntensity: 1.1 });
  const shieldGeo = new THREE.CylinderGeometry(0.5, 0.4, 0.12, 24).rotateX(Math.PI / 2).translate(0, 0.5, 0);
  // Steve, 23 Nov: "Can't see the enemies... Green = good, red = bad". Every foe gets a faint red outline and a red
  // ring the size of its hit box at its feet; every hero (you and allies) a green outline and a green ring.
  const GOOD = new THREE.Color('#5dff8a'), BAD = new THREE.Color('#ff3b3b');
  /**
   * Batch 16 step 5zzm (5zzl panel: half the testers lost the Kiln Mother and Cousin Fork in their floors): every boss has
   * a thin line of warm firelight round it with a dark line outside that, so it parts from a floor of any colour. Pale, not
   * red: on the Kiln's red brick a red line was as lost as she was. Red stays on the feet ring and the floor marks.
   */
  const BOSS_LINE = new THREE.Color('#ffe2b8'), BOSS_LINE_K = 0.8;
  /**
   * A boss's line: a quad a little larger than its sprite whose shader lights only the texels just outside the sprite's
   * alpha edge, and darkens the ones just past those. (Every other foe is drawn in a batch, with instRimMat's red outline.)
   */
  const bossRimMat = () => new THREE.ShaderMaterial({
    uniforms: { map: { value: null as THREE.Texture | null }, opacity: { value: BOSS_LINE_K }, tint: { value: BOSS_LINE }, texel: { value: new THREE.Vector2(1 / 32, 1 / 32) }, k: { value: new THREE.Vector2(1, 1) }, ...backUniforms },
    vertexShader: 'varying vec2 vUv; varying vec4 vBack; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vBack = gl_Position; }',
    fragmentShader: `uniform sampler2D map; uniform float opacity; uniform vec3 tint; uniform vec2 texel; uniform vec2 k; varying vec2 vUv; varying vec4 vBack; ${BACK_PARS}
      float A(vec2 u) { if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return 0.0; return texture2D(map, u).a; }
      void main() {
        vec2 u = (vUv - vec2(0.5, 0.0)) * k + vec2(0.5, 0.0);
        vec2 dx = vec2(texel.x * 1.5, 0.0), dy = vec2(0.0, texel.y * 1.5);
        float n = max(max(max(A(u + dx), A(u - dx)), max(A(u + dy), A(u - dy))), max(max(A(u + dx + dy), A(u - dx - dy)), max(A(u + dx - dy), A(u - dx + dy))));
        float e = step(0.5, n) * (1.0 - step(0.5, A(u)));
        vec3 col = tint;
        if (n < 0.5) {
          vec2 ex = dx * 2.2, ey = dy * 2.2;
          e = 0.85 * step(0.5, max(max(max(A(u + ex), A(u - ex)), max(A(u + ey), A(u - ey))), max(max(A(u + (ex + ey) * 0.75), A(u - (ex + ey) * 0.75)), max(A(u + (ex - ey) * 0.75), A(u - (ex - ey) * 0.75)))));
          col = vec3(0.05, 0.03, 0.03);
        }
        e *= keepK(vBack);
        if (e * opacity < 0.01) discard;
        gl_FragColor = vec4(col, e * opacity);
      }`,
    transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false,
  });
  /** Lays `rim` over `m` (same geometry, frame and pose), grown by `grow` world units round the sprite for the edge, `edge` times as thick. */
  const outline = (rim: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, m: THREE.Mesh, grow: number, edge = 1) => {
    rim.visible = m.visible;
    if (!m.visible) return;
    const map = (m.material as THREE.MeshStandardMaterial).map;
    if (!map) { rim.visible = false; return; }
    const u = rim.material.uniforms;
    u.map.value = map;
    const img = map.image as { width?: number; height?: number } | undefined;
    u.texel.value.set(edge / (img?.width || 32), edge / (img?.height || 32));
    rim.geometry = m.geometry;
    rim.position.copy(m.position).addScaledVector(camDir, 0.01);
    rim.rotation.copy(m.rotation);
    const sx = Math.abs(m.scale.x) || 1, sy = m.scale.y || 1;
    const kx = 1 + (2 * grow) / sx, ky = 1 + grow / sy;
    rim.scale.set(m.scale.x * kx, sy * ky, 1);
    u.k.value.set(kx, ky);
  };
  const RIM_GROW = 0.05;
  // The Coldmarrow is the darkest floor (design 25 Nov, phone pass: Rimehounds read near-black at 320 px). Seen from
  // above, a low-slung hound is a thin sliver of sprite over its black blob shadow, so there its red ring is brighter
  // and wider (now on every floor, below) and the blob lighter: the ring, not a dark hole, says where the foe is.
  const darkRoom = rid === 'coldmarrow';
  // Foe contrast, one rule for every map and arena (design, 25 Nov): the Kiln's red-brown floor (#796) and then the
  // Crucible's rose floor hid small dark foes and their thin red rings at 320 px. Red stays the "bad" colour, so a foe's
  // ring is wide and bright over its dark disc, its red edge is drawn thicker, and foes glow more of their own colour.
  const foeRingGeo = new THREE.RingGeometry(kilnLook ? KILN_RING.foeIn : 0.76, 1, 40);
  const foeBlobMat = darkRoom ? (() => { const m = blobMat.clone(); m.opacity = 0.45; return m; })() : blobMat;
  /** Foes made of rime or pale stone glow more of their own colour, so they read pale on the dark floor. */
  // The Furnace Regent stands in the Flue's hot light: at the usual self-glow his soot-and-oxblood robe washed out to bright red.
  const FOE_GLOW: Partial<Record<string, number>> = { rimehound: 0.8, regent: 0.25 };
  const foeGlow = 0.6;
  const FOE_EDGE = 2;
  // Every foe's blob shadow and red ring are two instanced meshes, one draw each for the whole room (they were two
  // meshes a foe: 12 draws for six foes). Same geometry, material and height as before, so they look the same; the
  // blobs are made first so the rings still draw over them. Grown (and remade) when more foes are up than fit.
  const ringMat = new THREE.MeshBasicMaterial({ color: BAD.clone().multiplyScalar(1.5), transparent: true, opacity: 0.95, depthWrite: false });
  const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const feetOf = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.renderOrder = 2; m.frustumCulled = false; scene.add(m); return m; };
  let feetCap = 32, foeBlobs = feetOf(circle, foeBlobMat, feetCap), foeRings = feetOf(foeRingGeo, ringMat, feetCap);
  let feetN = 0;
  const footM = new THREE.Matrix4(), footP = new THREE.Vector3(), footS = new THREE.Vector3();
  /** Puts foe feet number feetN (blob of radius br, ring of radius rr) at x, z. */
  const addFeet = (x: number, z: number, br: number, rr: number) => {
    if (feetN >= feetCap) {
      feetCap *= 2;
      const nb = feetOf(circle, foeBlobMat, feetCap), nr = feetOf(foeRings.geometry, ringMat, feetCap);
      for (let k = 0; k < feetN; k++) { foeBlobs.getMatrixAt(k, footM); nb.setMatrixAt(k, footM); foeRings.getMatrixAt(k, footM); nr.setMatrixAt(k, footM); }
      scene.remove(foeBlobs, foeRings); foeBlobs.dispose(); foeRings.dispose(); foeBlobs = nb; foeRings = nr;
    }
    foeBlobs.setMatrixAt(feetN, footM.compose(footP.set(x, FLOOR + 0.005, z), flatQ, footS.set(br, br, br)));
    foeRings.setMatrixAt(feetN, footM.compose(footP.set(x, FLOOR + 0.031, z), flatQ, footS.set(rr, rr, rr)));
    feetN++;
  };
  const foes: FoeS[] = [];
  const foe = (i: number): FoeS => {
    let f = foes[i];
    if (!f) {
      const mesh = new THREE.Mesh(foeGeo, blankMat); mesh.castShadow = !saver; scene.add(mesh);
      const rim = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(foeGeo, bossRimMat()); rim.renderOrder = 6; scene.add(rim);
      f = foes[i] = { mesh, rim };
    }
    return f;
  };
  // One atlas and one instanced draw per foe kind (30 Nov). Every foe was three draws of its own (its sprite,
  // its shadow and its red x-ray outline), so a pack of six cost 18 and the Crucible's ten Slaglings with four heroes went
  // over the 96 bar. Now a kind's frames sit in one atlas, and all its foes on screen are one instanced sprite (its
  // shadow pass one more) and one instanced outline, whatever the count. Each instance carries its frame's place in the
  // atlas (mirrored to face left), its glow, its white hit flash and whether it casts a shadow, so it looks as before.
  // Bosses keep their own meshes (one each anyway, and their sets are large).
  type Atlas = { tex: THREE.CanvasTexture; rect: Map<string, [number, number, number, number]>; size: Map<string, HTMLCanvasElement>; first: string; tx: THREE.Vector2; pix: boolean };
  /** A kind's frames: a pixel set's named frames, or a 2D sheet's numbered ones. */
  const framesOf = (key: string): Map<string, HTMLCanvasElement> => {
    const out = new Map<string, HTMLCanvasElement>();
    if (PIX[key]) for (const n of Object.keys(PIX[key])) out.set(n, PIX[key][n].m);
    else for (let n = 0; n < A.frames(key); n++) { const c = A.frame(key, n); if (c) out.set(String(n), c); }
    return out;
  };
  const atlasOf = (key: string): Atlas => atlasFrom(framesOf(key), !!PIX[key]);
  const atlasFrom = (set: Map<string, HTMLCanvasElement>, pix: boolean): Atlas => {
    const names = [...set.keys()];
    // A 2D sheet is filtered (and mipmapped), so its frames sit further apart than a pixel set's.
    const G = pix ? 2 : 8;
    let cw = 0, ch = 0;
    for (const c of set.values()) { cw = Math.max(cw, c.width); ch = Math.max(ch, c.height); }
    const cols = Math.ceil(Math.sqrt(names.length)), rows = Math.ceil(names.length / cols);
    const W = cols * (cw + G) + G, H = rows * (ch + G) + G;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const k = cv.getContext('2d')!;
    const rect = new Map<string, [number, number, number, number]>();
    names.forEach((n, j) => {
      const c = set.get(n)!, px = G + (j % cols) * (cw + G), py = G + Math.floor(j / cols) * (ch + G);
      k.drawImage(c, px, py);
      rect.set(n, [px / W, 1 - (py + c.height) / H, c.width / W, c.height / H]);
    });
    return { tex: canvasTex(cv, { nearest: pix }), rect, size: set, first: names[0], tx: new THREE.Vector2(1 / W, 1 / H), pix };
  };
  // The sprite: today's foe material, its uv moved to the instance's frame. rimA (the fire light's edge test) stops at
  // the frame's own edge, so a neighbour frame in the atlas never counts as sprite.
  const INST_VERT_PARS = 'attribute vec4 iRect; attribute vec3 iFx; varying vec4 vRect; varying vec3 vFx;';
  const INST_RIM_A = 'float rimA(vec2 u) { vec2 l = (u - vRect.xy) / vRect.zw; if (l.x < 0.0 || l.x > 1.0 || l.y < 0.0 || l.y > 1.0) return 0.0; return step(0.5, texture2D(map, u).a); }';
  const instSpriteMat = (a: Atlas) => {
    const m = new THREE.MeshStandardMaterial({ map: a.tex, alphaTest: 0.45, roughness: 1, metalness: 0, side: THREE.DoubleSide, emissive: new THREE.Color(1, 1, 1), emissiveMap: a.tex, emissiveIntensity: 1 });
    m.onBeforeCompile = (sh) => {
      if (fireOn) fireShader(sh, a.tx, false);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${INST_VERT_PARS}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = iRect.xy + uv * iRect.zw; vEmissiveMapUv = vMapUv; vRect = iRect; vFx = iFx;')
        // The fire light's world spot takes the instance's place, and a left-facing foe is one whose frame is mirrored.
        .replace(FIRE_VERT, 'vFireW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vFireFlip = sign(iRect.z);');
      sh.fragmentShader = sh.fragmentShader
        .replace(RIM_A, INST_RIM_A)
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nvarying vec4 vRect; varying vec3 vFx;')
        // Glow (emissiveIntensity per foe) scales the frame's own colour, before the fire light is added.
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vFx.x;')
        // The hit flash: the frame washed toward warm white by vFx.y in sRGB, unlit (what the swapped-in flash material drew).
        .replace('#include <opaque_fragment>', `if (vFx.y > 0.0) outgoingLight = sRGBTransferEOTF(vec4(mix(sRGBTransferOETF(vec4(diffuseColor.rgb, 1.0)).rgb, vec3(1.0, 248.0 / 255.0, 240.0 / 255.0), vFx.y), 1.0)).rgb;
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => (fireOn ? 'foeInstFire' : 'foeInst');
    return stepsBack(m);
  };
  // Its shadow: the same frame cut-out; instances that cast none (plain trash in a party, vFx.z 0) drop out of the pass.
  const instDepthMat = () => {
    const m = new THREE.MeshDepthMaterial();
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${INST_VERT_PARS}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = iRect.xy + uv * iRect.zw; vFx = iFx;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vFx;\nvoid main() {\n if (vFx.z < 0.5) discard;');
    };
    m.customProgramCacheKey = () => 'foeInstDepth';
    return m;
  };
  // The red outline, one instance per foe: iK holds its grow (k) and one edge texel in frame uv. It ignores depth (`xray`), so
  // a foe behind or under a hero still shows its edge: melee foes crowd inside your hero's footprint, which hid them
  // completely (23 Nov). Your hero's green one (heroRims) is the same with GOOD.
  /** `back`: a dark line just outside the coloured one, so it holds on pale floors too. */
  const instRimMat = (a: Atlas, tint = BAD, xray = true, back = false) => new THREE.ShaderMaterial({
    uniforms: { map: { value: a.tex }, opacity: { value: 0.9 }, tint: { value: tint.clone() }, /** The line's colour: 0 dark ink, 1 `tint`. */ lit: { value: 1 }, /** How far across (frame uv from the middle) and up the line runs before it stops: past the frame unless set. */ reach: { value: 9 }, top: { value: 9 }, ...(back ? {} : backUniforms) },
    vertexShader: `attribute vec4 iRect; attribute vec4 iK; varying vec2 vUv; varying vec4 vRect; varying vec4 vK; varying vec4 vBack;
      void main() { vUv = uv; vRect = iRect; vK = iK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); vBack = gl_Position; }`,
    fragmentShader: `uniform sampler2D map; uniform float opacity; uniform float reach; uniform float top; uniform vec3 tint; uniform float lit; varying vec2 vUv; varying vec4 vRect; varying vec4 vK;${back ? '' : ` varying vec4 vBack; ${BACK_PARS}`}
      float A(vec2 u) { if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return 0.0; return texture2D(map, vRect.xy + u * vRect.zw).a; }
      void main() {
        vec2 u = (vUv - vec2(0.5, 0.0)) * vK.xy + vec2(0.5, 0.0);
        vec2 dx = vec2(vK.z * 1.5, 0.0), dy = vec2(0.0, vK.w * 1.5);
        float n = max(max(max(A(u + dx), A(u - dx)), max(A(u + dy), A(u - dy))), max(max(A(u + dx + dy), A(u - dx - dy)), max(A(u + dx - dy), A(u - dx + dy))));
        float e = step(0.5, n) * (1.0 - step(0.5, A(u))) * (1.0 - smoothstep(reach, reach * 1.35, abs(u.x - 0.5))) * step(u.y, top);
        vec3 col = mix(vec3(0.006, 0.004, 0.004), tint, lit);
        ${back ? `if (n < 0.5) {
          vec2 ex = dx * 1.8, ey = dy * 1.8;
          float o = max(max(max(A(u + ex), A(u - ex)), max(A(u + ey), A(u - ey))), max(max(A(u + (ex + ey) * 0.75), A(u - (ex + ey) * 0.75)), max(A(u + (ex - ey) * 0.75), A(u - (ex - ey) * 0.75))));
          e = 0.7 * step(0.5, o) * (1.0 - smoothstep(reach, reach * 1.35, abs(u.x - 0.5))) * step(u.y, top); col = mix(vec3(0.006, 0.004, 0.004), vec3(0.07, 0.05, 0.04), lit);
        }` : 'e *= keepK(vBack);'}
        if (e * opacity < 0.01) discard;
        gl_FragColor = vec4(col, e * opacity);
      }`,
    transparent: true, depthWrite: false, depthTest: !xray, side: THREE.DoubleSide, toneMapped: false,
  });
  type Batch = { a: Atlas; cap: number; mesh: THREE.InstancedMesh; rim: THREE.InstancedMesh; n: number; nr: number; rect: THREE.InstancedBufferAttribute; fx: THREE.InstancedBufferAttribute; rRect: THREE.InstancedBufferAttribute; rK: THREE.InstancedBufferAttribute };
  const batches = new Map<string, Batch>();
  const makeBatch = (a: Atlas, cap: number, old?: Batch): Batch => {
    const sg = foeGeo.clone(), rg = foeGeo.clone();
    const ia = (g: THREE.BufferGeometry, name: string, n: number) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at); return at; };
    const rect = ia(sg, 'iRect', 4), fx = ia(sg, 'iFx', 3), rRect = ia(rg, 'iRect', 4), rK = ia(rg, 'iK', 4);
    const mesh = new THREE.InstancedMesh(sg, old?.mesh.material ?? instSpriteMat(a), cap);
    mesh.customDepthMaterial = old?.mesh.customDepthMaterial ?? instDepthMat();
    mesh.castShadow = !saver; mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
    const rim = new THREE.InstancedMesh(rg, old?.rim.material ?? instRimMat(a), cap);
    rim.renderOrder = 6; rim.frustumCulled = false; rim.count = 0; scene.add(rim);
    if (old) { scene.remove(old.mesh, old.rim); old.mesh.geometry.dispose(); old.rim.geometry.dispose(); }
    return { a, cap, mesh, rim, n: 0, nr: 0, rect, fx, rRect, rK };
  };
  const batchOf = (key: string, need: number, rimNeed: number): Batch => {
    let b = batches.get(key);
    if (!b) { b = makeBatch(atlasOf(key), 16); batches.set(key, b); }
    if (need > b.cap || rimNeed > b.cap) {
      const nb = makeBatch(b.a, b.cap * 2, b);
      // Copy what this frame already wrote.
      for (let k = 0; k < b.n; k++) { b.mesh.getMatrixAt(k, footM); nb.mesh.setMatrixAt(k, footM); }
      for (let k = 0; k < b.nr; k++) { b.rim.getMatrixAt(k, footM); nb.rim.setMatrixAt(k, footM); }
      (nb.rect.array as Float32Array).set(b.rect.array as Float32Array); (nb.fx.array as Float32Array).set(b.fx.array as Float32Array);
      (nb.rRect.array as Float32Array).set(b.rRect.array as Float32Array); (nb.rK.array as Float32Array).set(b.rK.array as Float32Array);
      nb.n = b.n; nb.nr = b.nr; batches.set(key, nb); b = nb;
    }
    return b;
  };
  const instQ = new THREE.Quaternion(), instS = new THREE.Vector3(), instP = new THREE.Vector3();
  /**
   * Draws pixel foe `key` frame `fr` with mesh `m`'s place, lean and size (its x scale's sign = facing), as the old
   * per-foe mesh did. `rim`: its outline's grow and edge (as outline()), or none (sleepers have no outline).
   */
  const pushFoe = (key: string, fr: number | string, m: THREE.Object3D, glow: number, flash: number, shadow: boolean, rim?: { grow: number; edge: number }) => {
    if (KIT_NO_RIM.has(key)) rim = undefined;
    const b0 = batches.get(key);
    const b = batchOf(key, (b0?.n ?? 0) + 1, (b0?.nr ?? 0) + (rim ? 1 : 0));
    const name = b.a.rect.has(String(fr)) ? String(fr) : b.a.first;
    const r = b.a.rect.get(name)!;
    const left = m.scale.x < 0, sx = Math.abs(m.scale.x), sy = m.scale.y;
    instQ.setFromEuler(m.rotation);
    b.mesh.setMatrixAt(b.n, footM.compose(m.position, instQ, instS.set(sx, sy, 1)));
    b.rect.setXYZW(b.n, left ? r[0] + r[2] : r[0], r[1], left ? -r[2] : r[2], r[3]);
    b.fx.setXYZ(b.n, glow, flash, shadow ? 1 : 0);
    b.n++;
    if (!rim) return;
    const c = b.a.size.get(name)!;
    const kx = 1 + (2 * rim.grow) / (sx || 1), ky = 1 + rim.grow / (sy || 1);
    b.rim.setMatrixAt(b.nr, footM.compose(instP.copy(m.position).addScaledVector(camDir, 0.01), instQ, instS.set(sx * kx, sy * ky, 1)));
    b.rRect.setXYZW(b.nr, left ? r[0] + r[2] : r[0], r[1], left ? -r[2] : r[2], r[3]);
    b.rK.setXYZW(b.nr, kx, ky, rim.edge / c.width, rim.edge / c.height);
    b.nr++;
  };
  const batchesBegin = () => { for (const b of batches.values()) b.n = b.nr = 0; };
  const batchesEnd = () => {
    for (const b of batches.values()) {
      b.mesh.count = b.n; b.rim.count = b.nr;
      b.mesh.instanceMatrix.needsUpdate = b.rim.instanceMatrix.needsUpdate = true;
      b.rect.needsUpdate = b.fx.needsUpdate = b.rRect.needsUpdate = b.rK.needsUpdate = true;
    }
  };
  /** Foes drawn through the batches: every kind but a boss (pixel sets, and the 2D sheets still left, the Slagling's). */
  const batched = (key: string, rank: string) => rank !== 'boss' && (!!PIX[key] || (A.frames(key) > 0 && !!A.frame(key, 0)));
  // The party's shadows and green outlines in one batch each (30 Nov). Every hero was its sprite, its shadow pass and its
  // outline, and your own hero's shadow came from an invisible twin (a draw of its own) at the true spot: 13 draws for a
  // party of four. The sprites stay one lit mesh each, but every hero frame also sits in one atlas, so all the shadows
  // are one instanced caster that only the key light's shadow pass sees (layer 1, not the camera's) and all the outlines
  // one instanced outline. Same frames, poses, alpha cut and edge as before, so they look the same: 2 draws for any party.
  const HERO_LAYER = 1;
  key.shadow.camera.layers.enable(HERO_LAYER);
  // Batch 13 fix 1a (cold start when tapping at once): the atlas holds only the sets of the heroes in the run, not all
  // five (every frame of all five was decoded and a ~2850x1425 sheet uploaded on the go tap: ~0.4 s at 4x CPU for a
  // party of one). A hero of another set joining later (co-op) rebuilds it with that set added (heroAtlasFor).
  const heroSets = new Set<string>(A.world().heroes.map((h) => ART[h.cls] ?? 'ew'));
  if (!heroSets.size) heroSets.add('ew');
  const heroAtlasOf = () => atlasFrom(new Map([...heroSets].flatMap((sk) => Object.entries(F[sk] ?? {}).map(([p, f]) => [`${sk}:${p}`, f.m] as [string, HTMLCanvasElement]))), true);
  let heroAtlas = heroAtlasOf();
  const heroIa = (g: THREE.BufferGeometry, name: string, n: number) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX_HEROES * n), n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at); return at; };
  const hcGeo = standGeo(0), hrGeo = standGeo(0);
  const hcRect = heroIa(hcGeo, 'iRect', 4), hcFx = heroIa(hcGeo, 'iFx', 3), hrRect = heroIa(hrGeo, 'iRect', 4), hrK = heroIa(hrGeo, 'iK', 4);
  for (let k = 0; k < MAX_HEROES; k++) hcFx.setXYZ(k, 0, 0, 1);
  // The caster's own material is never drawn (the camera doesn't see layer 1); the shadow pass takes its map, alpha cut
  // and sides, as it did from each hero's sprite material.
  const heroCasts = new THREE.InstancedMesh(hcGeo, new THREE.MeshBasicMaterial({ map: heroAtlas.tex, alphaTest: 0.5, side: THREE.DoubleSide }), MAX_HEROES);
  heroCasts.customDepthMaterial = instDepthMat(); heroCasts.castShadow = true; heroCasts.layers.set(HERO_LAYER);
  heroCasts.frustumCulled = false; heroCasts.count = 0; scene.add(heroCasts);
  // Batch 16 step 5zzf: only your own hero is outlined, and only while other bodies cover its space (heroedge.ts): drawn on
  // top already (SELF_LIFT), it still melted into a boss of its own colours. No depth test, over the foes and smears.
  // Batch 17 step 11o: the rest of the time the same line is dark ink, so a gold robe parts from the Strongroom's gold and
  // from any floor's light, whatever the figure looks like. One draw, at most, either way.
  const heroRims = new THREE.InstancedMesh(hrGeo, instRimMat(heroAtlas, GOOD, true, true), MAX_HEROES);
  (heroRims.material as THREE.ShaderMaterial).uniforms.opacity.value = 0.95;
  heroRims.renderOrder = 8; heroRims.frustumCulled = false; heroRims.count = 0; scene.add(heroRims);
  let nHeroCast = 0, nHeroRim = 0;
  const hbM = new THREE.Matrix4(), padM = new THREE.Matrix4(), rimPose = new THREE.Object3D();
  /** o's pose on the hero plane of grid g (the old per-hero geometry stood the plane pad texels lower). */
  const heroPoseM = (o: THREE.Object3D, g: HeroGrid) => { o.updateMatrix(); return hbM.multiplyMatrices(o.matrix, padM.makeTranslation(0, -g.pad / g.H, 0)); };
  /** The hero atlas with frame `name`'s set in it (rebuilt with the set added the first time a hero of it shows). */
  const heroAtlasFor = (name: string): Atlas => {
    const sk = name.slice(0, name.indexOf(':'));
    if (heroAtlas.rect.has(name) || heroSets.has(sk) || !F[sk]) return heroAtlas;
    heroSets.add(sk);
    const old = heroAtlas;
    heroAtlas = heroAtlasOf();
    (heroCasts.material as THREE.MeshBasicMaterial).map = heroAtlas.tex;
    (heroRims.material as THREE.ShaderMaterial).uniforms.map.value = heroAtlas.tex;
    old.tex.dispose();
    return heroAtlas;
  };
  /** Hero h's shadow, cast from the true spot (your own hero's twin pose) in this frame's frame. */
  const pushHeroCast = (h: HeroS) => {
    const r = heroAtlasFor(h.frame).rect.get(h.frame);
    if (!r || nHeroCast >= MAX_HEROES) return;
    heroCasts.setMatrixAt(nHeroCast, heroPoseM(h.twin ?? h.mesh, h.grid));
    hcRect.setXYZW(nHeroCast++, r[0], r[1], r[2], r[3]);
  };
  const heroEdge = new HeroEdge();
  /** What stands over you this frame (inspect().cover, for tools/heroclear5zzzzzc.cjs): your figure's box, and each foe's whole drawn frame with its picture. */
  const coverNow = { me: undefined as BodyBox | undefined, foes: [] as { i: number; box: BodyBox; flip: boolean; key: string; fr: number | string }[], art: (key: string, fr: number | string) => foeCanvas(key, fr) };
  const seeFeet = new THREE.Vector3(), seeHead = new THREE.Vector3();
  const seeNear: number[] = [];
  const HERO_BODY_W = 0.8, HERO_EDGE_REACH = 0.5;
  /** Hero h's height, feet to head, in its own sprite plane. */
  const nameTop = (h: HeroS) => (h.grid.H - h.grid.pad - (h.grid.top ?? 0)) * h.grid.px;
  /** A standing sprite's body as the camera sees it: feet at floor (x, z), `wd` by `ht` along the tilted plane. */
  const bodyBox = (x: number, z: number, lift: number, wd: number, ht: number): BodyBox =>
    ({ x, y: z * tiltSin - lift * tiltCos - ht * HERO_EDGE.bodyH / 2, w: wd * HERO_EDGE.bodyW, h: ht * HERO_EDGE.bodyH });
  /** Hero h's green outline, laid over its drawn sprite as outline() lays a boss's. */
  const pushHeroRim = (h: HeroS) => {
    const a = heroAtlasFor(h.frame), r = a.rect.get(h.frame), c = a.size.get(h.frame);
    if (!r || !c || nHeroRim >= MAX_HEROES) return;
    const m = h.mesh, edge = 0.75 * HERO.px / h.grid.px;
    // The line hugs the body: a swing's or a spell's glow is part of the frame, and a line round that too was a second figure.
    const lu = (heroRims.material as THREE.ShaderMaterial).uniforms;
    lu.reach.value = HERO_EDGE_REACH / (h.grid.W * h.grid.px); lu.top.value = 1 - ((h.grid.top ?? 0) - 3) / h.grid.H;
    const sx = Math.abs(m.scale.x) || 1, sy = m.scale.y || 1;
    const kx = 1 + (4 * RIM_GROW) / sx, ky = 1 + (2 * RIM_GROW) / sy;
    rimPose.position.copy(m.position).addScaledVector(camDir, 0.01);
    rimPose.rotation.copy(m.rotation);
    rimPose.scale.set(m.scale.x * kx, sy * ky, 1);
    heroRims.setMatrixAt(nHeroRim, heroPoseM(rimPose, h.grid));
    hrRect.setXYZW(nHeroRim, r[0], r[1], r[2], r[3]);
    hrK.setXYZW(nHeroRim++, kx, ky, edge / c.width, edge / c.height);
  };
  const bossLight = new THREE.PointLight('#ff7a2e', 0, 6, 2); scene.add(bossLight);
  // BOSSV2, the three-stage Kiln Mother (kilnmother3d.ts): her eggs, the heated quarters and the eruption rings; hidden
  // unless World.kmStage is set.
  const km = buildKm3d({ S, floor: FLOOR, arena: 560, /* World ARENA: her fight is always in the 560 room */ bad: BAD, good: GOOD, gold: new THREE.Color('#ffc861'), saver });
  scene.add(km.group);
  // ONDRELV2, the staged Ondrel's burning slag patches and their bursts (ondrelslag3d.ts); nothing drawn without patches.
  const slag = buildSlag3d({ S, floor: FLOOR, r: SIM.ondrelSlagR, burstR: SIM.ondrelBurstR, glowT: SIM.ondrelGlow, bad: BAD });
  scene.add(slag.group);
  // Ondrel's Anvilfall anvil (anvil3d.ts): 2D draws it above the floor layer, so the bridge never carried it.
  const anvil = buildAnvil3d({ S, floor: FLOOR });
  scene.add(anvil.group);
  // Oskel's falling Rivets and Stamp die (oskel3d.ts): 2D draws them above the floor layer, so the bridge never carried them.
  const oskel = buildOskel3d({ S, floor: FLOOR, rivetR: SIM.oskelRivetR });
  scene.add(oskel.group);
  // Vorhulm the Glutton's Gorge (BOSSV2, aux2 1 while it heals): red rings draw in to it, as if it is gulping, until
  // someone hits it.
  const gorgeMat = new THREE.MeshBasicMaterial({ color: BAD.clone().multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const gorgeGeo = new THREE.RingGeometry(0.9, 1, 40);
  const hideExtra = (f: FoeS) => { if (f.bellows) f.bellows.g.visible = false; if (f.gorge) f.gorge.visible = false; };
  // Phase 18 Halls H1: the greybox map (halls3d.ts), built the first frame a run has one. Today's room hides while the
  // party walks the map and comes back when they go through the boss door (World.halls.done).
  let halls: HallsView | null = null, hallsOf: HallsMap | null = null;
  /** Sleeping packs' foes: they aren't in World.enemies until their pack wakes, so they're drawn from the map's plan. */
  type Sleeper = { pack: number; x: number; z: number; mesh?: THREE.Mesh; key?: string; wd: number; ht: number; ph: number };
  const sleepers: Sleeper[] = [];
  /** The pose a batched sleeper is drawn with (upright, as their meshes were). */
  const sleepPose = new THREE.Object3D();
  // Their blob shadows and red rings are two instanced meshes for the whole map, one draw each (30 Nov: they were two
  // meshes a foe, and a Coldmarrow room with 13 sleepers in view drew 26 for them and went over 96). Made per map.
  let sleepBlobs: THREE.InstancedMesh | null = null, sleepRings: THREE.InstancedMesh | null = null;
  const sleepRingMat = new THREE.MeshBasicMaterial({ color: BAD.clone().multiplyScalar(1.2), transparent: true, opacity: 0.45, depthWrite: false });
  const sleepRingGeo = new THREE.RingGeometry(0.86, 1, 40);
  /** Where the two warm room lights stand in today's room, to put them back after the map. */
  const lightHome = flick.map((f) => f.l.position.clone());
  /** Their colour and strength in today's room, for the same reason; on the map the room's theme sets them (H2d). */
  const lightHomeCol = flick.map((f) => f.l.color.clone()), lightHomeBase = flick.map((f) => f.base);
  const themeCol = new THREE.Color(), kilnFollow = new THREE.Color(KILN_LIGHT.follow);
  // H5: a raid's map has no R4 or R6, so its door alcove is room 5; any other map's is SIM.hallsDoorRoom (6).
  const hallsDoorOf = (m: HallsMap): number => { const i = m.rooms.findIndex((r) => r.id === 'door'); return i < 0 ? SIM.hallsDoorRoom : i; };
  const buildHallsView = (m: HallsMap) => {
    if (halls) scene.remove(halls.group);
    for (const z of sleepers) if (z.mesh) scene.remove(z.mesh);
    sleepers.length = 0;
    if (sleepBlobs) scene.remove(sleepBlobs);
    if (sleepRings) scene.remove(sleepRings);
    // Corridors take the dungeon's own floor and a darker shade of its wall (the Kiln keeps its brick).
    const hr = ROOMS[rid];
    halls = buildHalls3d(m, { S, floor: FLOOR, tile: rid === 'wrackline' ? '#6a5a48' /* dry timber jetties between the quays */ : hr.tile, ground: hr.ground, lensDais: rid === 'glarewell', ledge: rid === 'kiln' || rid === 'foundry' || rid === 'glarewell' || rid === 'coldmarrow' || rid === 'wrackline', kiln: kilnLook, place: rid, heat: A.world().heat, corridorWall: rid === 'kiln' ? undefined : '#' + new THREE.Color(hr.wall).multiplyScalar(0.66).getHexString(), saver, bad: BAD, corridor: SIM.hallsCorridor, doorRoom: hallsDoorOf(m) });
    scene.add(halls.group);
    hallsOf = m;
    m.packs.forEach((p, k) => p.foes.forEach((f, j) => {
      const key = A.kindTex?.(f.kind) ?? f.kind;
      // Sleepers go through their kind's batch too (frame 0, no outline, the foe material's resting glow 0.22).
      if (batched(key, 'normal')) {
        const d = foeSize(key, foeCanvas(key, 0)!);
        sleepers.push({ pack: k, x: f.x * S, z: f.y * S, key, wd: d.w * A.texScale * S, ht: d.h * A.texScale * S, ph: k * 1.3 + j * 0.7 });
        return;
      }
      const mat = foeMat(key, 0);
      if (!mat) return;
      const d = (mat.map as THREE.Texture).userData as { w: number; h: number };
      const mesh = new THREE.Mesh(foeGeo, mat); mesh.castShadow = !saver; scene.add(mesh);
      sleepers.push({ pack: k, x: f.x * S, z: f.y * S, mesh, wd: d.w * A.texScale * S, ht: d.h * A.texScale * S, ph: k * 1.3 + j * 0.7 });
    }));
    const nS = Math.max(1, sleepers.length);
    sleepBlobs = feetOf(circle, foeBlobMat, nS); sleepRings = feetOf(sleepRingGeo, sleepRingMat, nS);
  };
  // Old Vorhulm's Inhale (the Hoard, phase 3): his maw glows and air, ash and embers stream in to it from all round.
  // The floor ring of his bite and the 2D streaks still come through the bridge.
  // The Cinder Colossus's Millstone (the Smeltery, phase 2): as he grinds round, molten slag is flung off his sides and
  // front in arcs (never off his open back, MILL.arc of colFacing), and sparks race round his base the way he turns.
  const MLN = 120;
  const millPos = new Float32Array(MLN * 3);
  const millGeo = new THREE.BufferGeometry(); millGeo.setAttribute('position', new THREE.BufferAttribute(millPos, 3));
  const millMat = new THREE.PointsMaterial({ map: canvasTex(dotCanvas('rgba(255,240,190,1)', 'rgba(255,110,30,0)')), color: new THREE.Color(2.2, 1.1, 0.45), size: 0.42, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const mill = new THREE.Points(millGeo, millMat); mill.frustumCulled = false; mill.visible = false; scene.add(mill);
  // An echoed cast (Phase 16 U1: the boss borrows another version's move): a pale, ghostly double of him swells out
  // and fades for ECHO_GHOST s, with a cold ring at his feet, so the borrowed move reads as not his own.
  const ECHO_GHOST = 1.6;
  // A silhouette: the sprite's alpha only, filled with a cold colour (his own dark colours would add almost nothing).
  const ghostMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null as THREE.Texture | null }, opacity: { value: 0 }, tint: { value: new THREE.Color(0.45, 0.8, 1.5) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float opacity; uniform vec3 tint; varying vec2 vUv; void main() { float a = texture2D(map, vUv).a * opacity; if (a < 0.01) discard; gl_FragColor = vec4(tint * a, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const ghost = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(foeGeo, ghostMat); ghost.visible = false; ghost.renderOrder = 3; scene.add(ghost);
  const ghostRing = flat(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.9, 1.5), transparent: true, depthWrite: false }), 0.04);
  ghostRing.visible = false;
  /**
   * A boss rush (BOSS_RUSH, sim World.runBossRush) drawn as a charge (Steve, 14 Dec: "Boss should have more of a charge
   * animation instead of its feet just moving really fast"). The sim plants her for the red lane's wind-up (lungeW),
   * then runs her down it at 900/s (lungeD); she used to show her walk cycle the whole way. Display only:
   *  - brace (the wind-up): her crouched pose (`brace` frame), squashing lower `squash` and leaning back `leanBack` rad
   *    away from the lane as it fills, trembling up to `shake`, pawing dust back off her feet every `pawEvery` s;
   *  - dash: one held lunge frame (`dash`), leaning `lean` rad into the run and stretched `stretch` along it, `ghosts`
   *    ember afterimages `ghostGap` apart behind her, and a dust trail off her feet every `trailEvery` s;
   *  - skid: `skid` s of her braking frame (`stop`) when the run ends, squashed `skidSquash`, with a burst of `burst` puffs.
   * `sets`: the bosses drawn this way and the frames of their pixel set each beat uses (the Kiln Mother first; any boss in
   * BOSS_RUSH.names can join with a line). Puffs: one instanced mesh (one draw, only while any are up); afterimages: one
   * mesh each, only during the dash.
   */
  const RUSH_ART = {
    sets: { kilnMother: { brace: 'wind1', dash: 'atk1', stop: 'atk2' } } as Partial<Record<string, { brace: string; dash: string; stop: string }>>,
    squash: 0.12, leanBack: 0.1, shake: 0.05, pawEvery: 0.16,
    lean: 0.2, stretch: 0.1, ghosts: 3, ghostGap: 0.55, ghostA: 0.5, trailEvery: 0.035,
    skid: 0.32, skidSquash: 0.1, burst: 9,
  };
  const rushGhostMats = Array.from({ length: RUSH_ART.ghosts }, () => {
    const m = ghostMat.clone(); m.uniforms.tint.value = new THREE.Color(1.7, 0.62, 0.22); return m;
  });
  const rushGhosts = rushGhostMats.map((m) => { const g = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(foeGeo, m); g.visible = false; g.renderOrder = 3; scene.add(g); return g; });
  /** The rushing boss this frame (set in the foe loop): its mesh, run angle and how far it has come (world units). */
  let rushNow: { mesh: THREE.Mesh; a: number; went: number } | null = null;
  // Dust: chunky pixel puffs in pale fired clay (soot sank into the Kiln's brick floor), kicked off her feet. They grow, drift and shrink away (no fade: pixel art).
  const DUST_CAP = 64;
  const dustTex = (() => {
    const c = mk(16, 16), k = c.getContext('2d')!;
    const blob = (x: number, y: number, r: number, col: string) => { k.fillStyle = col; for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + r * 0.6) k.fillRect(x + xx, y + yy, 1, 1); };
    blob(7, 9, 5, MASTER.soot[4]); blob(6, 8, 4, MASTER.clay[1]); blob(10, 7, 3, MASTER.clay[2]); blob(6, 6, 2, MASTER.clay[3]);
    return pixelTex(c);
  })();
  const dustMat = new THREE.MeshBasicMaterial({ map: dustTex, transparent: true, alphaTest: 0.5, depthWrite: false });
  const dustMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), dustMat, DUST_CAP);
  dustMesh.count = DUST_CAP; dustMesh.frustumCulled = false; dustMesh.visible = false; dustMesh.renderOrder = 2;
  dustMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DUST_CAP * 3).fill(1), 3);
  for (let k = 0; k < DUST_CAP; k++) dustMesh.setColorAt(k, new THREE.Color().setScalar(k % 3 === 0 ? 1.25 : k % 3 === 1 ? 1 : 0.8));
  scene.add(dustMesh);
  type Puff = { x: number; z: number; vx: number; vz: number; at: number; life: number; s: number };
  const puffs: (Puff | undefined)[] = [];
  let puffNext = 0;
  const dustM = new THREE.Matrix4(), dustQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-SPRITE_TILT, 0, 0)), dustP = new THREE.Vector3(), dustS = new THREE.Vector3();
  /** A puff at (x, z) (world units) drifting (vx, vz) per s, `s` across. */
  const puff = (x: number, z: number, vx: number, vz: number, s: number) => {
    if (saver && puffNext % 2) { puffNext++; return; } // battery saver: half the dust
    puffs[puffNext % DUST_CAP] = { x, z, vx, vz, at: t, life: 0.42 + Math.random() * 0.3, s };
    puffNext++;
  };
  const dustUpdate = () => {
    let any = false;
    for (let k = 0; k < DUST_CAP; k++) {
      const p = puffs[k];
      const u = p ? (t - p.at) / p.life : 1;
      if (!p || u >= 1 || u < 0) { if (p) puffs[k] = undefined; dustMesh.setMatrixAt(k, dustM.makeScale(0, 0, 0)); continue; }
      any = true;
      const sz = p.s * (u < 0.25 ? 0.5 + 2 * u : 1 - (u - 0.25) / 0.75 * 0.95);
      const go = 1 - (1 - u) * (1 - u);
      dustP.set(p.x + p.vx * p.life * go, FLOOR + sz * 0.45 + u * 0.25, p.z + p.vz * p.life * go);
      dustMesh.setMatrixAt(k, dustM.compose(dustP, dustQ, dustS.set(sz, sz, sz)));
    }
    dustMesh.visible = any;
    if (any) dustMesh.instanceMatrix.needsUpdate = true;
  };
  // Grandmother Slag's Overflow (the Crucible raid, phase 2, Y3 #558): molten slag floods in over the floor from the
  // rim and leaves only a dry ring round her (OVERFLOW.safeR). While it warns, the slag creeps in from the arena edge and
  // her safe ring pulses gold; once risen it is a churning, glowing sheet everywhere outside the ring, with a bright
  // crust line where it laps at the dry floor; on the ebb it drains back to the rim.
  const FLOOD_LIP = new THREE.Color(1.8, 0.9, 0.3);
  const floodMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, inner: { value: 99 }, outer: { value: 8 }, ctr: { value: new THREE.Vector2() }, opacity: { value: 0 }, lipCol: { value: FLOOD_LIP.clone() } },
    vertexShader: 'varying vec2 vW; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xz; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: `uniform float time; uniform float inner; uniform float outer; uniform vec2 ctr; uniform float opacity; uniform vec3 lipCol; varying vec2 vW;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float d = length(vW - ctr);
        if (d < inner || length(vW) > outer) discard;
        vec2 p = vW * 2.6;
        float k = n(p + vec2(time * 0.35, time * 0.2)) * 0.6 + n(p * 2.3 - vec2(time * 0.5, -time * 0.3)) * 0.4;
        vec3 crust = vec3(0.16, 0.035, 0.01), hot = vec3(1.5, 0.45, 0.08);
        vec3 col = mix(crust, hot, smoothstep(0.5, 0.72, k));
        float lip = 1.0 - smoothstep(0.0, 0.22, d - inner);
        col += lipCol * lip;
        float a = opacity * (0.82 + 0.18 * lip) * (1.0 - smoothstep(outer - 0.3, outer, length(vW)));
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const flood = flat(new THREE.CircleGeometry(1, 96), floodMat, 0.045); flood.renderOrder = 3; flood.visible = false;
  const safeRing = flat(new THREE.RingGeometry(0.965, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6), transparent: true, depthWrite: false, toneMapped: false }), 0.05);
  safeRing.visible = false;
  let floodK = 0, floodWas = 0;
  const INH = 80;
  const inhPos = new Float32Array(INH * 3);
  const inhGeo = new THREE.BufferGeometry(); inhGeo.setAttribute('position', new THREE.BufferAttribute(inhPos, 3));
  const inhMat = new THREE.PointsMaterial({ map: canvasTex(dotCanvas('rgba(255,236,200,1)', 'rgba(255,140,60,0)')), color: new THREE.Color(1.8, 1.2, 0.8), size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const inhale = new THREE.Points(inhGeo, inhMat); inhale.frustumCulled = false; inhale.visible = false; scene.add(inhale);
  const maw = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(dotCanvas('rgba(255,240,200,1)', 'rgba(255,90,30,0)')), color: new THREE.Color(2.2, 1.2, 0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  maw.visible = false; scene.add(maw);

  /* telegraphs */
  const telTex = { hit: canvasTex(circleTel('hit')), soak: canvasTex(circleTel('soak')), bloom: canvasTex(circleTel('bloom')) };
  const fillTex = { hit: canvasTex(fillDisc('hit')), soak: canvasTex(fillDisc('soak')), bloom: canvasTex(fillDisc('bloom')) };
  const coneTex = new Map<string, { t: THREE.CanvasTexture; kind: TelKind; half: number; wide: boolean }>();
  let swingTex: THREE.CanvasTexture | undefined;
  const coneOf = (kind: TelKind, half: number, wide: boolean) => {
    const id = `${kind}${half.toFixed(2)}${wide ? 'w' : ''}`;
    let c = coneTex.get(id);
    if (!c) { c = { t: canvasTex(wide ? paintWideCone(mk(1024, 1024), kind, half) : coneTel(kind, half)), kind, half, wide }; coneTex.set(id, c); }
    return c.t;
  };
  const telMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: new THREE.Color(1.25, 1.25, 1.25), polygonOffset: true, polygonOffsetFactor: -2 });
  const plane = new THREE.PlaneGeometry(1, 1);
  type TelS = { m: THREE.Mesh; fill: THREE.Mesh };
  const tels: TelS[] = [];
  const tel = (i: number): TelS => {
    let t = tels[i];
    if (!t) { t = tels[i] = { m: flat(plane, telMat(telTex.hit), 0.02), fill: flat(circle, new THREE.MeshBasicMaterial({ map: fillTex.hit, transparent: true, depthWrite: false }), 0.022) }; }
    return t;
  };
  /*
   * Round telegraphs in a few draw calls (30 Nov). Each used to be two meshes, the hatched ring and the fill growing in it,
   * each with its own material, so Cousin Stamp's eleven Rivets rings alone cost 22 draws (the Pressworks went to 107
   * of the 96 bar with four heroes). Now one InstancedMesh: its geometry is the ring's quad followed by the fill's disc
   * (so each instance draws its ring, then its fill, as the two meshes did), sampling one atlas of the same canvases
   * (ring art 256 px on top, fill art 128 px under it) at their own pixels. Per instance: kind (hit / soak), the ring's
   * pulsing opacity, and the fill's size as a share of the ring's. Instances are drawn far to near, the order three
   * gave the separate meshes. Cones and foe swings keep their own meshes (tel()); more than TEL_CAP round ones also
   * fall back to them. Draws: one per run (below), so 1-3 for any number of rings.
   */
  const TEL_CAP = 64;
  // Batch 9 step 7: three kinds (hit, soak, bloom), so the atlas is 768 px wide: rings 256 px each along the top, fills 128 px under them.
  const telAtlasCanvas = mk(768, 384);
  const paintTelAtlas = () => {
    const k = telAtlasCanvas.getContext('2d')!; k.clearRect(0, 0, 768, 384);
    (['hit', 'soak', 'bloom'] as const).forEach((kind, i) => { k.drawImage(circleTel(kind), i * 256, 0); k.drawImage(fillDisc(kind), i * 128, 256); });
  };
  paintTelAtlas();
  const telAtlas = canvasTex(telAtlasCanvas);
  /** The Danger colours setting changed: repaint every telegraph canvas in place (no new textures, no new programs). */
  let telPalKey = '';
  const syncTelPalette = () => {
    const p = A.palette?.();
    const key = p ? `${p.hit}${p.soak}${p.bloom}` : '';
    if (!p || key === telPalKey) return;
    const first = telPalKey === '';
    telPalKey = key;
    if (first && key === '#ff3b6b#ffc861#5fe0c8') return; // the standard colours are already painted
    setTelColours(p);
    paintTelAtlas(); telAtlas.needsUpdate = true;
    for (const kind of ['hit', 'soak', 'bloom'] as const) {
      paintCircleTel(telTex[kind].image as HTMLCanvasElement, kind); telTex[kind].needsUpdate = true;
      paintFillDisc(fillTex[kind].image as HTMLCanvasElement, kind); fillTex[kind].needsUpdate = true;
    }
    for (const c of coneTex.values()) { (c.wide ? paintWideCone : paintConeTel)(c.t.image as HTMLCanvasElement, c.kind, c.half); c.t.needsUpdate = true; }
    if (swingTex) { paintSwingCone(swingTex.image as HTMLCanvasElement, SIM.swingArc / 2); swingTex.needsUpdate = true; }
    dangerMat.color.set(p.hit).multiplyScalar(1.4);
    // Batch 16 step 5zzzzzh: the hurting marks with a look of their own (the Kiln Mother's hot quarters and rings, Ondrel's
    // slag, a Decree's scorch, the Overflow's lip) wear the colour-blind danger colour too; their own colours come back with
    // the standard palette. Foes' red outlines and feet rings say "foe", not "a hit lands here", so they stay red.
    const cb = p.hit !== '#ff3b6b', hurt = new THREE.Color(p.hit), bad = cb ? hurt : BAD;
    km.setBad(bad); slag.setBad(bad);
    if (cb) { scorchMat.color.copy(hurt).multiplyScalar(1.6); floodMat.uniforms.lipCol.value.copy(hurt).multiplyScalar(1.8); }
    else { scorchMat.color.copy(SCORCH); floodMat.uniforms.lipCol.value.copy(FLOOD_LIP); }
  };
  const telBaseGeo = (() => {
    // The fill sits 0.004 over its ring (0.024 against 0.02, as the old meshes were placed), in the quad's local z.
    const ring = plane.clone(), fill = circle.clone().translate(0, 0, 0.004);
    ring.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(ring.attributes.position.count), 1));
    fill.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(fill.attributes.position.count).fill(1), 1));
    return mergeGeometries([ring, fill])!;
  })();
  const telBatchMat = new THREE.MeshBasicMaterial({ map: telAtlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  telBatchMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part;\nattribute vec3 aTel;\nvarying float vTelOp;\nvarying float vTelCol;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (part > 0.5) transformed.xy *= aTel.z;')
      .replace('#include <uv_vertex>', [
        '#include <uv_vertex>',
        // Ring art: 256 px cell aTel.x along the top row; fill art: 128 px cell under it (canvas y 256-384; flipY).
        'vMapUv = part < 0.5 ? vec2((aTel.x * 256.0 + uv.x * 256.0) / 768.0, (128.0 + uv.y * 256.0) / 384.0)',
        '                    : vec2((aTel.x * 128.0 + uv.x * 128.0) / 768.0, (uv.y * 128.0) / 384.0);',
        'vTelOp = part < 0.5 ? aTel.y : 1.0;',
        'vTelCol = part < 0.5 ? 1.25 : 1.0;',
      ].join('\n'));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTelOp;\nvarying float vTelCol;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTelCol;\ndiffuseColor.a *= vTelOp;');
  };
  /**
   * The batches. The old meshes were sorted one by one among the other floor marks (hero rings, foe feet, ghost and
   * safe rings: everything transparent at renderOrder 2), so a ring nearer the camera than the heroes' rings lay over
   * them and a farther one under them. To keep that, rings are cut into runs between those marks' sort depths, one
   * batch per run (usually one to three), each told to sort at its first ring's depth.
   */
  type TelBatch = { m: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute };
  const telBatches: TelBatch[] = [];
  const TEL_RUNS = 6;
  const telBatch = (k: number): TelBatch => {
    let b = telBatches[k];
    if (!b) {
      const g = new THREE.BufferGeometry(); g.setIndex(telBaseGeo.index);
      for (const [n, at] of Object.entries(telBaseGeo.attributes)) g.setAttribute(n, at);
      const a = new THREE.InstancedBufferAttribute(new Float32Array(TEL_CAP * 3), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTel', a);
      const m = new THREE.InstancedMesh(g, telBatchMat, TEL_CAP); m.count = 0; m.frustumCulled = false; m.renderOrder = 2;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
      scene.add(m); b = telBatches[k] = { m, a };
    }
    return b;
  };
  type TelRound = { x: number; y: number; z: number; s: number; kind: number; op: number; fr: number; d: number };
  const telRound: TelRound[] = [];
  let telRoundN = 0;
  const telM4 = new THREE.Matrix4(), telQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const telV = new THREE.Vector3(), telV4 = new THREE.Vector4(), telSc = new THREE.Vector3(), telProj = new THREE.Matrix4();
  const telKeys: number[] = [];
  /** three's transparent sort depth for a point (WebGLRenderer.projectObject: clip-space z, no divide). */
  const telDepth = (x: number, y: number, z: number, m?: THREE.Matrix4) => { telV4.set(x, y, z, 1); if (m) telV4.applyMatrix4(m); return telV4.applyMatrix4(telProj).z; };
  /** Fills the batches once the camera is set: far to near, as three sorted the separate meshes. */
  function telFlush(): void {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    telProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const b of telBatches) b.m.count = 0;
    if (!telRoundN) return;
    // The other floor marks' depths, found as three finds them.
    telKeys.length = 0;
    scene.traverseVisible((o) => {
      const me = o as THREE.Mesh & { boundingSphere?: THREE.Sphere | null; isInstancedMesh?: boolean; count?: number; computeBoundingSphere?: () => void };
      if (o.renderOrder !== 2 || !me.isMesh || telBatches.some((b) => b.m === o)) return;
      const mat = me.material as THREE.Material;
      if (Array.isArray(mat) || !mat.transparent || (me.isInstancedMesh && !me.count)) return;
      let c: THREE.Vector3;
      if (me.boundingSphere !== undefined) { if (me.boundingSphere === null) me.computeBoundingSphere!(); c = me.boundingSphere!.center; }
      else { if (!me.geometry.boundingSphere) me.geometry.computeBoundingSphere(); c = me.geometry.boundingSphere!.center; }
      telKeys.push(telDepth(c.x, c.y, c.z, o.matrixWorld));
    });
    const list = telRound.slice(0, telRoundN);
    for (const r of list) r.d = telDepth(r.x, r.y, r.z);
    list.sort((a, b) => b.d - a.d);
    let run = -1, at = -1, b: TelBatch | undefined;
    for (const r of list) {
      // Which gap between the other marks this ring falls in: the count of marks drawn before it (farther).
      let gap = 0; for (const k of telKeys) if (k > r.d) gap++;
      if (gap !== at && run < TEL_RUNS - 1) { at = gap; b = telBatch(++run); b.m.boundingSphere!.center.set(r.x, r.y, r.z); }
      const m = b!.m, i = m.count++;
      m.setMatrixAt(i, telM4.compose(telV.set(r.x, r.y, r.z), telQ, telSc.set(r.s, r.s, 1)));
      b!.a.setXYZ(i, r.kind, r.op, r.fr);
      m.instanceMatrix.needsUpdate = true; b!.a.needsUpdate = true;
    }
  }
  /* Decrees: a molten scorch ring round the holder and a burning crown over them. */
  const SCORCH = new THREE.Color(2.4, 0.9, 0.25);
  const scorchMat = new THREE.MeshBasicMaterial({ color: SCORCH, transparent: true, opacity: 0.55, depthWrite: false });
  const crownMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 0.8) });
  // Ondrel's Homeward Hammer (Hammerdeep): a real hammer that wheels through the air, lies head-down rattling as it is
  // called home, then streaks back to him. The 2D one is drawn above the floor layer, so the bridge never carried it.
  // The Regent's Tithe (the Flue, phase 2): a gold tribute dish round the soak circle, its coin stacks rising as the
  // fuse runs, so it reads apart from the Ventwalker and Banked Coal soak circles.
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d8a640', roughness: 0.35, metalness: 0.8, emissive: new THREE.Color('#4a2c06') });
  const coinGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 12).translate(0, 0.5, 0);
  const dishRim = new THREE.TorusGeometry(1, 0.035, 6, 64).rotateX(Math.PI / 2);
  const dishes: { g: THREE.Group; stacks: THREE.Mesh[] }[] = [];
  const dish = (i: number) => {
    let d = dishes[i];
    if (!d) {
      const g = new THREE.Group(); const rim = new THREE.Mesh(dishRim, goldMat); rim.position.y = 0.04; g.add(rim);
      const stacks: THREE.Mesh[] = [];
      for (let k = 0; k < 8; k++) { const c = new THREE.Mesh(coinGeo, goldMat); c.castShadow = !saver; stacks.push(c); g.add(c); }
      scene.add(g); d = dishes[i] = { g, stacks };
    }
    return d;
  };
  const hammer = new THREE.Group();
  const hamHeadMat = new THREE.MeshStandardMaterial({ color: '#5a524c', roughness: 0.45, metalness: 0.7, emissive: new THREE.Color('#ff9a40'), emissiveIntensity: 0 });
  const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.32), hamHeadMat); hamHead.castShadow = !saver; hammer.add(hamHead);
  const hamHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.95, 8), new THREE.MeshStandardMaterial({ color: '#6a4426', roughness: 0.9 }));
  hamHandle.position.y = 0.62; hamHandle.castShadow = !saver; hammer.add(hamHandle);
  const hamBand = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), hamHeadMat); hamBand.position.y = 0.22; hammer.add(hamBand);
  hammer.visible = false; scene.add(hammer);
  const decrees: { ring: THREE.Mesh; crown: THREE.Mesh }[] = [];
  const decree = (i: number) => {
    let d = decrees[i];
    if (!d) { d = decrees[i] = { ring: flat(new THREE.RingGeometry(0.92, 1, 64), scorchMat, 0.035), crown: new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 5), crownMat) }; scene.add(d.crown); }
    return d;
  };

  /* bolts, strikes, gems and drops */
  const boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.2, 0.6) });
  const bolts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), boltMat, 256); bolts.frustumCulled = false; scene.add(bolts);
  const gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 2.0) });
  const gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.07), gemMat, 512); gems.frustumCulled = false; scene.add(gems);
  const dropMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.9) });
  const drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13), dropMat, 64); drops.frustumCulled = false; scene.add(drops);
  const strikeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0.6), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
  const strikes = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), strikeMat, 128); strikes.frustumCulled = false; scene.add(strikes);
  const zoneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.8, 0.2), transparent: true, opacity: 0.32, depthWrite: false });
  const zones = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), zoneMat, 64); zones.frustumCulled = false; scene.add(zones);

  /* pillars, rebuilt when the layout changes */
  let pillarSig = '';
  const pillarGroup = new THREE.Group(); scene.add(pillarGroup);
  const pillarGeo = new THREE.CylinderGeometry(1, 1.08, 1, 10);
  /**
   * Batch 14 fix 6b (18 Dec 2026): a place with map-room glaze (PLACE_LOOK) draws its pillars as dressed columns in its
   * own wall stone, not plain dark basalt (the Glarewell's read as black posts): a darker plinth, the shaft in the
   * place's wall ashlar, an aged-brass band under a stone cap. One geometry and one material, so still one draw and one
   * shadow draw for every pillar.
   */
  const pillarLook = PLACE_LOOK[rid] ? (() => {
    const tint = (g: THREE.BufferGeometry, r: number, gg: number, b: number) => {
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    };
    // Unit height from -0.5 to 0.5 (the batch scales it 2.2 tall), unit radius.
    const parts = [
      tint(new THREE.CylinderGeometry(1.16, 1.2, 0.12, 12).translate(0, -0.44, 0).toNonIndexed(), 0.58, 0.56, 0.64),
      tint(new THREE.CylinderGeometry(0.94, 1.0, 0.8, 12).translate(0, -0.0, 0).toNonIndexed(), 1, 1, 1),
      tint(new THREE.CylinderGeometry(1.06, 1.06, 0.05, 12).translate(0, 0.425, 0).toNonIndexed(), 1.05, 0.78, 0.4),
      tint(new THREE.CylinderGeometry(1.14, 1.08, 0.05, 12).translate(0, 0.475, 0).toNonIndexed(), 0.82, 0.8, 0.88),
    ];
    for (const p of parts) p.deleteAttribute('uv');
    const geo = mergeGeometries(parts)!;
    const look = PLACE_LOOK[rid]!;
    const mat = seeThrough(worldMapped(new THREE.MeshStandardMaterial({ color: (PLACE_CLAY[rid]?.face) ?? '#a8a6b8', roughness: 0.7, vertexColors: true }), pixelTex(look.wall()), BRICK_REPEAT));
    return { geo, mat };
  })() : null;
  // Standing stones (World.stones: the 'pillars' layout, in every dungeon that rolls one). Until 24 Nov the 3D view drew
  // only the Glarewell's pillars, so these blocked heroes and foes unseen. The Kiln and the Flue get square brick piers,
  // as the Kiln room's own; other rooms a rough stone post in their floor's colour. Shorter than the Glarewell's pillars
  // (1.4 units, about 100 world), so a stone hides little of the floor behind it.
  const brickStone = rid === 'kiln' || rid === 'flue';
  const stoneGeo = brickStone ? new THREE.BoxGeometry(1.8, 1, 1.8) : new THREE.CylinderGeometry(0.95, 1.08, 1, 9);
  const stoneMat = brickStone ? new THREE.MeshStandardMaterial({ map: canvasTex(brickCanvas(), { repeat: [1, 2] }), color: '#ffd0b4', emissive: new THREE.Color('#2a1008'), roughness: 0.9 }) : basalt.clone();
  seeThrough(stoneMat);
  if (!brickStone) (stoneMat as THREE.MeshStandardMaterial).color.set(th0.tile).multiplyScalar(1.15);
  /**
   * Batch 14 fix 6b (Coldmarrow, 18 Dec 2026): the Coldmarrow's standing stones were smooth dark drums (step 6 shots).
   * Now a rough block in its own frost-stone ashlar on a darker foot, with a rime cap (stoneMasked: the cap stays plain).
   * One geometry, one material: still one draw and one shadow draw for every stone.
   */
  const coldStone = rid === 'coldmarrow' && PLACE_LOOK.coldmarrow ? (() => {
    const tint = (g: THREE.BufferGeometry, c: string, st: number) => {
      const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('stone', new THREE.BufferAttribute(new Float32Array(n).fill(st), 1));
      g.deleteAttribute('uv'); return g;
    };
    // Unit height from -0.5 to 0.5 (the batch scales it STONE_H tall), unit radius.
    const geo = mergeGeometries([
      tint(new THREE.CylinderGeometry(1.08, 1.14, 0.12, 9).translate(0, -0.44, 0).toNonIndexed(), '#7a8294', 1),
      tint(new THREE.CylinderGeometry(0.92, 1.04, 0.78, 9).translate(0, -0.0, 0).toNonIndexed(), '#ffffff', 1),
      tint(new THREE.CylinderGeometry(0.98, 0.94, 0.1, 9).translate(0, 0.44, 0).toNonIndexed(), '#dce8f6', 0),
      tint(new THREE.SphereGeometry(0.9, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.14, 1).translate(0, 0.49, 0).toNonIndexed(), '#eef4fc', 0),
    ])!;
    geo.computeVertexNormals();
    const mat = seeThrough(stoneMasked(worldMapped(new THREE.MeshStandardMaterial({ color: COLD_CLAY.face, roughness: 0.8, vertexColors: true }), pixelTex(PLACE_LOOK.coldmarrow.wall()), BRICK_REPEAT)));
    return { geo, mat };
  })() : null;
  const STONE_H = 1.4;
  /**
   * The Kiln's beehive kiln (round 4), one geometry for a unit radius: a low footing (0.2 tall, a little wider, darker
   * by vertex colour) under a dome 1.05 tall. Pixel bricks in world space, so every size keeps the walls' texel.
   */
  let beehive: THREE.BufferGeometry | null = null, beehiveM: THREE.MeshStandardMaterial | null = null;
  /**
   * The soot under the beehive kilns, one flat disc for the whole view. It was a fresh circle.clone() each time the
   * room's stones changed, and the old one was never freed (InstancedMesh.dispose() leaves its geometry): one more live
   * geometry in the shared renderer per Kiln room with cover, Kiln 48 -> 54 over a 30-minute soak (batch 16 step 2).
   */
  let sootG: THREE.BufferGeometry | null = null;
  const beehiveGeo = () => beehive ??= (() => {
    const foot = new THREE.CylinderGeometry(1.06, 1.12, 0.2, 20).translate(0, 0.1, 0);
    const dome = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1).translate(0, 0.2, 0);
    const tint = (g: THREE.BufferGeometry, k: number) => { const c = new Float32Array(g.attributes.position.count * 3).fill(k); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    return mergeGeometries([tint(foot.toNonIndexed(), 0.55), tint(dome.toNonIndexed(), 1)])!;
  })();
  const beehiveMat = () => beehiveM ??= seeThrough(worldMapped(new THREE.MeshStandardMaterial({ color: '#86685c', roughness: 0.9, vertexColors: true }), pixelTex(pixelBrickCanvas('#b0664a')), BRICK_REPEAT));
  const UP_Y = new THREE.Vector3(0, 1, 0);

  /* embers */
  const N = 120, pos = new Float32Array(N * 3), vel = new Float32Array(N);
  const spawn = (i: number, cx: number, cz: number, anywhere: boolean) => { const a = rnd(0, Math.PI * 2), r = rnd(0, 7); pos[i * 3] = cx + Math.sin(a) * r; pos[i * 3 + 1] = anywhere ? rnd(0, 6) : rnd(0, 0.4); pos[i * 3 + 2] = cz + Math.cos(a) * r; vel[i] = rnd(0.35, 1.1); };
  for (let i = 0; i < N; i++) spawn(i, 0, 0, true);
  const pgeo = new THREE.BufferGeometry(); pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(pgeo, new THREE.PointsMaterial({ map: canvasTex(dotCanvas('rgba(255,255,255,1)', 'rgba(255,255,255,0)')), color: new THREE.Color(...th0.mote), size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  embers.frustumCulled = false; scene.add(embers);
  /** Light draws half the embers. */
  if (saver) pgeo.setDrawRange(0, N / 2);

  /* post */
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null, hT: ShaderPass | null = null, vT: ShaderPass | null = null;
  if (fx) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.45, 0.95); composer.addPass(bloom);
    hT = new ShaderPass(bandBlur()); composer.addPass(hT);
    vT = new ShaderPass(bandBlur()); composer.addPass(vT);
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // The Kiln's round 4 WoW grade (saturation x1.22 and lifted mids) went with KILN_LIGHT (11 Dec): no full-screen grade.
      fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float d=distance(vUv,vec2(.5,.52));c.rgb*=mix(.45,1.,smoothstep(.8,.35,d));gl_FragColor=c;}',
    }));
    composer.addPass(new OutputPass());
  }

  let W = 0, H = 0, dist = 20;
  /** How many attacks your hero has started (stats(), so a test can see the pose fire). */
  let attacks = 0;
  /** How many foe attacks (lunges) have started, for stats(). */
  let foeAttacks = 0;
  /** Sounds for Hd2dView.sounds since it was last asked, in world units (capped, in case nobody asks). */
  const sfx: RoomSound[] = [];
  let bridge: { mesh: THREE.Mesh; tex: THREE.CanvasTexture; stamp: number } | null = null;
  const resize = () => {
    const w = host.clientWidth || window.innerWidth, h = host.clientHeight || window.innerHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // Frame VIEW units across the short side at the hero's depth.
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    dist = camera.aspect < 1 ? VIEW / (2 * tanV * camera.aspect) : VIEW / (2 * tanV);
    if (composer) {
      composer.setSize(w, h);
      // Bloom at half size: a third of its cost, and it blurs anyway.
      bloom!.resolution.set(w / 2, h / 2);
      // Steps in CSS px, so phones and desktops blur alike (the buffer is w * pr wide).
      hT!.uniforms.d.value.set(TILT.px / w, 0); vT!.uniforms.d.value.set(0, TILT.px / h);
    }
  };

  /**
   * How tall your own hero's figure shows on screen (CSS px, feet to the top of the sprite's art), for the camera rule
   * (SIZE.heroPx at 390x844) and its test. Measured on the twin left at the true spot, since the lifted
   * sprite is shrunk to keep the same pixels.
   */
  const heroTop = new THREE.Vector3(), heroFoot = new THREE.Vector3();
  const heroPx = (): number => {
    const h = heroes[0], m = h?.twin ?? h?.mesh;
    if (!m || !H) return 0;
    m.updateMatrixWorld();
    heroFoot.set(0, 0, 0); m.localToWorld(heroFoot).project(camera);
    heroTop.set(0, 1 - (h.grid.pad + (h.grid.top ?? 0)) / h.grid.H, 0); m.localToWorld(heroTop).project(camera);
    return +(Math.abs(heroTop.y - heroFoot.y) / 2 * H).toFixed(1);
  };
  const times: number[] = [];
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  /** Per enemy index: where its sprite's head was drawn this frame (3D units), for view.foeHead. */
  const foeHeads: { x: number; z: number; h: number; at: number }[] = [];
  let frameNo = 0;
  const drawHook = { hooked: new WeakSet<THREE.Object3D>(), counts: new Map<string, number>(), from: 0 };
  let t = 0;
  const place = (im: THREE.InstancedMesh, n: number, x: number, y: number, z: number, s: number) => { v3.set(x, y, z); sc.set(s, s, s); m4.compose(v3, q0, sc); im.setMatrixAt(n, m4); };

  /**
   * Shader warm-up (13 Dec): three.js builds a shader program the first time it draws a material variant, and a phone
   * (or CI's software WebGL) stalls the whole frame while it links: 0.3-2.7 s frames mid-run, the first time a hidden
   * room part, a new foe kind or a shadow variant came on screen. So on the run's first frame (behind the loading
   * screen) and again when a new map is built, one draw of the whole scene with everything shown, nothing culled and
   * one of each part made only when first needed (warmKit) builds every program the run will use; then all is put back.
   */
  let warmFor: HallsMap | null | undefined;
  function warm(): void {
    warmKit();
    // An empty batch (count 0) still gets its program when drawn, so nothing needs filling in.
    shownAll(() => {
      warmShadow();
      if (composer && !saver) composer.render(); else renderer.render(scene, camera);
    });
    // The real draw follows in the same frame and paints over all of it; stats() counts only that one.
    renderer.info.reset();
  }
  /**
   * Cold start fix 3c: the run's first frame when the title's warm-up finished for this place (Hd2dAdapter.warmedAhead):
   * every program is built already and the stand-in still holds them, so instead of warm()'s whole-scene draw (~0.35 s
   * at 4x CPU, and a second upload of every texture) this view's materials only take hold of them (three.js frees a
   * program once no material uses it, and the stand-in is freed after this frame): compile() with everything shown
   * finds each in the cache and links nothing. The real draw that follows uploads the textures once.
   */
  function adopt(): void {
    warmKit();
    shownAll(() => compileFor(() => renderer.compile(scene, camera)));
    renderer.info.reset();
  }
  /** Runs `go` with every part of the scene shown and nothing culled, then puts them back. */
  function shownAll<T>(go: () => T): T {
    const saved: [THREE.Object3D, boolean, boolean][] = [];
    scene.traverse((o) => { saved.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    try { return go(); } finally { for (const [o, v, f] of saved) { o.visible = v; o.frustumCulled = f; } }
  }
  /** Sets the next draw up to build the shadow programs (and redraw the shadow map) for the room's lights. */
  function warmShadow(): void {
    // compile() sets up the scene's lights first: the shadow pass runs before a frame's own light setup, so on the very
    // first frame it would build the shadow programs for no lights (part of their key), and every later frame wants
    // them for the room's lights. It also builds every material in the scene, shown or not.
    compileFor(() => renderer.compile(scene, camera));
    // Light switched mid-run (lighten): a part made since may cast; this update must leave the shadow map empty.
    if (saver && !renderer.shadowMap.autoUpdate) scene.traverse((o) => { o.castShadow = false; });
    renderer.shadowMap.needsUpdate = true;
  }
  /**
   * Cold start fix 3a (17 Dec): three.js keys a program on where it draws. With bloom and tilt-shift on, the scene draws
   * into the composer's buffer (linear colour, no tone mapping), not the screen (sRGB, tone mapped), so compiling with
   * the screen as the target built a set of programs no frame used, and the first frame linked the real ones again, all
   * at once (77 links in the title's hidden frame). Compiles with the target the frame will draw into.
   */
  function compileFor<T>(go: () => T): T {
    const prev = renderer.getRenderTarget();
    if (composer && !saver) renderer.setRenderTarget(composer.readBuffer);
    try { return go(); } finally { renderer.setRenderTarget(prev); }
  }
  /** One of each part the view makes only when first needed (foe props, foe and telegraph batches), so warm() builds their programs too. */
  function warmKit(): void {
    if (warmed) return;
    warmed = true;
    // Each foe prop maker adds its parts to the scene; they stay there hidden (and are freed with the run).
    const before = new Set(scene.children);
    const kept: THREE.Object3D[] = [];
    const sh = new THREE.Mesh(shieldGeo, shieldMat); sh.castShadow = !saver; scene.add(sh);
    makeAnchor(); makeEye(); makeHorn(); makeConch();
    const bel = makeKmBellows(); bel.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !saver; }); scene.add(bel.g);
    flat(gorgeGeo, gorgeMat, 0.034);
    // A foe batch (one atlas stands for all: they share one program) and the first telegraph batch.
    makeBatch(heroAtlas, 1);
    telBatch(0);
    for (const o of scene.children) if (!before.has(o) && o !== telBatches[0]?.m) kept.push(o);
    for (const o of kept) o.visible = false;
  }
  let warmed = false;
  /**
   * Batch 12 step 7 (cold start when tapping at once): with no warm-up ahead, warm()'s whole-scene draw on the run's
   * first frame cost ~1.1 s at 4x CPU (every hidden part and shadow variant, ~90 programs) while the player waits for
   * the first moving frame. Instead the first frame draws only what shows, and once the run has drawn
   * WARM_LATE_FRAMES frames (~1.5 s at 60 Hz, the hero moving by then) every material is built with compileAsync a
   * few at a time between frames (as the title's warm-up, prepare), then the shadow programs in one draw.
   * null = not waiting; a number = frames drawn since the first.
   */
  let warmLate: number | null = null;
  let gone = false;
  async function warmLater(): Promise<void> {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const quiet = () => new Promise<void>((ok) => (idle ? idle(() => ok(), { timeout: 500 }) : setTimeout(ok, 50)));
    await quiet();
    if (gone) return;
    warmKit();
    const parts: THREE.Object3D[] = [];
    scene.traverse((o) => { if ((o as THREE.Mesh).material) parts.push(o); });
    // Batch 13 fix 1a: one part at a time, each program's link paid inside its piece. compileAsync only queued the links
    // (a few ms of JS each), so a 30 ms piece queued dozens and the GPU worked through them under the next frames: a 2.3 s
    // frame in CI's boss-kill steady window (PR #1360, 29 links in it). Reading a program's uniforms waits for its link
    // (after KHR_parallel_shader_compile says it is done, where there is one), so the time a piece counts is what it cost.
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const tick = () => new Promise<void>((ok) => setTimeout(ok, 10));
    let since = performance.now();
    for (const o of parts) {
      if (gone) return;
      const mats = shownAll(() => compileFor(() => renderer.compile(o, camera, scene)));
      for (const m of mats) {
        const prog = (renderer.properties.get(m) as { currentProgram?: { isReady(): boolean; getUniforms(): unknown } }).currentProgram;
        if (!prog) continue;
        if (parallel) while (!prog.isReady()) { await tick(); if (gone) return; }
        try { prog.getUniforms(); } catch { /* freed meanwhile: nothing to wait for */ }
      }
      if (performance.now() - since > 30) { await quiet(); since = performance.now(); }
    }
    warmLate = null;
  }

  /** `draw` false (the title's warm-up, prepare): sets up everything the frame shows (map, batches, lights) and draws nothing. */
  const frame = (dtIn: number, draw = true) => {
    // Counted over the whole frame (bloom and tilt-shift passes too), so stats() reports real draw calls.
    renderer.info.reset();
    resize();
    const dt = Math.min(0.05, Math.max(0, dtIn));
    t += dt;
    const w: World = A.world();
    const a = A.alpha();
    const L = (p: number, c: number) => p + (c - p) * a;

    if (roomFor !== w.arenaR) {
      roomFor = w.arenaR;
      room.scale.setScalar((w.arenaR * S) / ROOM_R);
    }
    const hm = w.halls, onMap = !!hm && !hm.done;
    kilnLight(onMap);
    if (hm && hm !== hallsOf) buildHallsView(hm);
    room.visible = !onMap;
    // Through the boss door (or back): the last place's shards stay behind.
    if (onMap !== shardsOnMap) { shardsOnMap = onMap; shardMesh.count = 0; shards.length = 0; shardNext = 0; }
    if (halls) halls.group.visible = onMap;
    // The floor bridge: the 2D scene's floor layer, laid flat just over the tiles and under the 3D telegraphs.
    const fl = A.floor?.();
    if (fl) {
      if (!bridge || bridge.tex.image !== fl.canvas) {
        if (bridge) { scene.remove(bridge.mesh); bridge.tex.dispose(); (bridge.mesh.material as THREE.Material).dispose(); }
        const tex = new THREE.CanvasTexture(fl.canvas); tex.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
        mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 1; scene.add(mesh);
        bridge = { mesh, tex, stamp: -1 };
      }
      bridge.mesh.scale.set(fl.span * S, fl.span * S, 1);
      // On a Halls map the bridge follows the hero (GameScene centres its camera there and says where).
      bridge.mesh.position.set((fl.x ?? 0) * S, FLOOR + 0.026, (fl.y ?? 0) * S); // tiles reach FLOOR + 0.02 (rnd jitter), so lie above the highest
      if (fl.stamp !== bridge.stamp) { bridge.stamp = fl.stamp; bridge.tex.needsUpdate = true; }
    }
    // Pillars.
    const sig = w.pillars.map((p) => `${p.x | 0},${p.y | 0},${p.r | 0}`).join(';') + '|' + w.stones.map((p) => `${p.x | 0},${p.y | 0},${p.r | 0}`).join(';');
    if (sig !== pillarSig) {
      pillarSig = sig;
      for (const c of pillarGroup.children) (c as THREE.InstancedMesh).dispose();
      pillarGroup.clear();
      // One instanced mesh for the pillars and one for the stones (a draw and a shadow draw each), not a mesh apiece:
      // a Halls room with 8 stones in view cost 13 draws (H5 raid trash cost check, 25 Nov).
      const batch = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; y: number; r: number }[], y: number, h: number, turn: boolean) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(geo, mat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
        list.forEach((p, k) => {
          q.setFromAxisAngle(UP_Y, turn ? ((p.x * 7 + p.y * 13) % 6) * 0.5 : 0);
          im.setMatrixAt(k, m4.compose(v.set(p.x * S, y, p.y * S), q, sc.set(p.r * S, h, p.r * S)));
        });
        im.computeBoundingSphere();
        im.castShadow = im.receiveShadow = true; pillarGroup.add(im);
      };
      // H3b: a Cross room's own stone pillar (fixed) is drawn by the room kit.
      batch(pillarLook ? pillarLook.geo : pillarGeo, pillarLook ? pillarLook.mat : basalt, w.pillars.filter((p) => !p.fixed), 1.1, 2.2, false);
      if (kilnLook && w.stones.length) {
        // Round 4: the Kiln's cover is part of the room, not a prop: a squat brick beehive kiln on a dark footing, built
        // from the same pixel bricks as the walls (real geometry, no outline, no glow; one draw and one shadow draw for all
        // of them), sooted where it meets the floor (one more). Same footprint and collision as the old brick piers.
        const n = w.stones.length, m4 = new THREE.Matrix4(), qq = new THREE.Quaternion();
        const dome = new THREE.InstancedMesh(beehiveGeo(), beehiveMat(), n), soot = new THREE.InstancedMesh(sootG ??= circle.clone().rotateX(-Math.PI / 2), blobMat, n);
        w.stones.forEach((p, k) => {
          const r = p.r * S * 0.95;
          qq.setFromAxisAngle(UP_Y, k * 1.3);
          dome.setMatrixAt(k, m4.compose(new THREE.Vector3(p.x * S, FLOOR, p.y * S), qq, new THREE.Vector3(r, r, r)));
          soot.setMatrixAt(k, m4.makeScale(r * 1.55, 1, r * 1.45).setPosition(p.x * S, FLOOR + 0.007, p.y * S));
        });
        dome.computeBoundingSphere(); soot.computeBoundingSphere();
        dome.castShadow = !saver; dome.receiveShadow = true; soot.renderOrder = 1;
        pillarGroup.add(soot, dome);
      } else batch(coldStone ? coldStone.geo : stoneGeo, coldStone ? coldStone.mat : stoneMat, w.stones, FLOOR + STONE_H / 2, STONE_H, true);
    }

    // Heroes. A new frame number first: hero heads (view.heroHead) and foe heads (view.foeHead) are both stamped with it.
    frameNo++;
    let cx = 0, cz = 0;
    let nRing = 0, nBlob = 0;
    nHeroCast = nHeroRim = 0;
    let meBox: BodyBox | undefined, heroCover = 0;
    const party = w.heroes.length > 1;
    for (let i = 0; i < w.heroes.length; i++) {
      const cls = w.heroes[i].cls;
      let h = heroes[i];
      if (!h || h.cls !== cls) { if (h) dropHero(h); h = heroSprite(i, cls); }
      const p = w.heroData(i).player;
      const x = L(p.px, p.x) * S, z = L(p.py, p.y) * S;
      if (i === 0) { cx = x; cz = z; }
      const dead = p.hp <= 0;
      // An attack starts when the auto-attack timer resets (volleyT jumps up: every class's basic attack), a melee
      // swing lands (swings counts up), or an ability goes on cooldown. Steve, 23 Nov: his hero never animated, because
      // this read p.lastSwingAt, which only the Killing Rhythm talent sets.
      const cds = p.cds ?? [];
      const swung = p.swings > h.lastSwings, shot = p.volleyT > h.lastVolley + 0.05;
      const cast = cds.some((c, k) => c > (h.lastCds[k] ?? 0) + 0.05);
      if (shot || swung || cast) {
        h.atkAt = w.time; if (i === 0) attacks++;
        // An ability (a cooldown starting, not the basic attack) plays the set's cast frames when it has them (Lumen).
        if (cast && !shot && !swung) h.castAt = w.time;
        // The button's own move, where the set has one.
        const slot = cast ? cds.findIndex((c, k) => c > (h.lastCds[k] ?? 0) + 0.05) : -1;
        if (slot >= 0) {
          const alt = p.alts?.find((a) => ALT_MOVE[a]?.[0] === slot), mv = alt ? ALT_MOVE[alt][1] : MOVE_OF[slot] ?? '';
          if (mv && h.mats[mv + '0']) { h.move = mv; h.moveAt = w.time; h.moveDir = mv === 'e' ? 0 : towardFoe(p); }
        }
        // The blow's smear (30 Nov): melee classes sweep a bright crescent through the arc they hit, alternating sides
        // swing to swing; the cannon blows a flash out of the muzzle.
        if (!dead && (swung || shot)) {
          const a0 = p.facing ?? 0;
          if (cls === 'bulwark') smears.sweep('bulwark', p.x * S, p.y * S, a0, Math.min(Math.PI * 0.95, w.sweepHalfArc), w.sweepReach * S, (h.sweepDir = -h.sweepDir));
          else if (cls === 'duskblade') smears.sweep('duskblade', p.x * S, p.y * S, a0, 1.05, w.swingReach * S, (h.sweepDir = -h.sweepDir));
          else if (cls === 'slagbinder' && w.gunner && shot) smears.burst('slagbinder', p.x * S + Math.cos(a0) * 0.42, p.y * S + Math.sin(a0) * 0.42, a0);
          // The Emberwright's cast flash (HD-2D step 3d): the coal leaves the tongs in a burst of fire.
          else if (cls === 'emberwright' && shot) smears.burst('emberwright', p.x * S + Math.cos(a0) * 0.36, p.y * S + Math.sin(a0) * 0.36, a0);
        }
      }
      if (cls === 'slagbinder' && w.gunner && p.volleyT > h.lastVolley + 0.05) { const tr = tracerFor(i); tr.at = w.time; tr.x = p.x * S; tr.z = p.y * S; tr.a = p.facing ?? 0; }
      const tr = tracers[i];
      if (tr) {
        const age = w.time - tr.at;
        tr.trail.visible = !dead && age >= 0 && age < TRACER_LIFE;
        if (tr.trail.visible) {
          const f = 1 - age / TRACER_LIFE;
          const len = SIM.cannonRange * S * Math.min(1, age / (TRACER_LIFE / 3) + 0.05);
          const thick = 0.02 + 0.03 * f;
          tr.trail.position.set(tr.x + Math.cos(tr.a) * 0.3, FLOOR + 0.5, tr.z + Math.sin(tr.a) * 0.3);
          tr.trail.rotation.set(0, -tr.a, 0);
          tr.trail.scale.set(len, thick, thick);
          tr.trail.material.opacity = 0.15 + 0.75 * f;
        }
      }
      h.lastVolley = p.volleyT; h.lastSwings = p.swings; h.lastCds = cds.slice();
      const since = w.time - h.atkAt;
      // Each blow in three beats (30 Nov, Steve's playtest: little visible swinging): a wind-up as the next auto-attack
      // comes due (the body leans back), the strike (attack frame, a fast lunge in or the cannon's kick back, and the
      // smear), then a slower settle. Numbers in HERO_ANIM.
      const A_ = HERO_ANIM;
      const swing = !dead && since >= 0 && since < A_.strike + A_.settle;
      const period = cls === 'slagbinder' ? A_.windCannon : A_.wind;
      const winding = !dead && !swing && p.volleyT > 0 && p.volleyT < period && (cls !== 'slagbinder' || !!w.gunner);
      // Walk cycle: the stride frame comes from the distance walked, so the feet keep pace with the floor.
      const stepD = Number.isNaN(h.wx) ? 0 : Math.hypot(p.x - h.wx, p.y - h.wy);
      h.wx = p.x; h.wy = p.y;
      const moving = (p.x - p.px) ** 2 + (p.y - p.py) ** 2 > 0.01;
      if (moving && stepD < 60) h.walked += stepD;
      // A Bulwark holding the shield up (Parry, sim World.shieldRaised: holdSlot 1) shows its guard frame.
      // 48 px sets (HD-2D step 3) have 6 walk frames over the same stride length, a 4-beat idle, two shot frames and a
      // settle, a dodge roll and a fallen frame; the 36 px sets fall back to their single frames.
      // Full pack sets (kitkiln.ts, 11 Dec) carry every frame: idle0.., walk0.., wind0.. (before the blow lands), strike0..
      // (the blow on), hit0.., cast0..; heroPoses() counts them. Sets without a pose's numbered frames keep its one frame.
      const M = h.mats, N = heroPoses(h), nWalk = N.walk;
      const strideN = Math.floor(h.walked / (A_.stride * 4 / nWalk)) % nWalk;
      const rollT = p.rollT ?? 0, rolling = !dead && rollT > 0 && !!M.roll0;
      // Casters' cast frames (the Lumen's light burst, the Emberwright's fire breath), over HERO_ANIM.cast.
      const castSince = w.time - h.castAt, castNow = !dead && !!M.cast0 && castSince >= 0 && castSince < A_.cast;
      const moveSince = w.time - h.moveAt, moveT = MOVE_S[h.move] ?? 0;
      const moveNow = !dead && !!h.move && moveSince >= 0 && moveSince < moveT;
      const nMove = moveNow ? moveFrames(M, h.move) : 0;
      // The strike: strike0 (the blow) holds for HERO_ANIM.strike, the rest play out over the settle.
      const strikePose = N.strike
        ? `strike${since < A_.strike ? 0 : Math.min(N.strike - 1, 1 + Math.floor((since - A_.strike) / A_.settle * (N.strike - 1)))}`
        : since < A_.strike ? (M.atk0 ? 'atk0' : 'atk') : since < A_.strike + A_.settle * 0.45 ? (M.atk1 ? 'atk1' : 'atk') : (M.settle ? 'settle' : 'atk');
      const windK = winding ? 1 - p.volleyT / period : 0;
      if (p.hurtFlash > 0 && !(h.hurt! > 0)) h.hitAt = w.time;
      h.hurt = p.hurtFlash;
      const hitSince = w.time - (h.hitAt ?? -9);
      // The idle loop keeps a one-second cycle whatever its length (4 frames at HERO_ANIM.idleFps).
      const pose = dead ? (M.down ? 'down' : 'idle')
        : rolling ? `roll${Math.min(N.roll - 1, Math.floor((1 - rollT / SIM.rollTime) * N.roll))}`
        : moveNow ? `${h.move}${Math.min(nMove - 1, Math.floor(moveSince / moveT * nMove))}`
        : castNow ? `cast${Math.min(N.cast - 1, Math.floor(castSince / A_.cast * N.cast))}`
        : swing ? strikePose
        : winding ? (N.wind ? `wind${Math.min(N.wind - 1, Math.floor(windK * N.wind))}` : 'wind')
        : M.guard && (p.holdSlot ?? -1) === 1 ? 'guard'
        : p.hurtFlash > 0 || (N.hit > 1 && hitSince >= 0 && hitSince < HERO_HIT) ? (N.hit ? `hit${Math.min(N.hit - 1, Math.max(0, Math.floor(hitSince / HERO_HIT * N.hit)))}` : 'hit')
        : moving && N.low ? `low${Math.floor(h.walked / (A_.stride * 4 / N.low)) % N.low}` // the Slagbinder's gun comes down on the move
        : moving ? `walk${strideN}`
        : N.idle ? `idle${Math.floor(t * A_.idleFps * N.idle / 4 + i) % N.idle}` : 'idle';
      const fr = M[pose] ? pose : 'idle';
      h.mesh.material = M[fr]; h.frame = `${ART[cls] ?? 'ew'}:${fr}`;
      // Up on the passing frames (1 and 3), down on the contacts; the 48 px walk frames bob in their own pixels.
      const bob = moving && !swing && !h.selfBob ? (strideN % 2 ? A_.bob : 0) : 0;
      const face = p.x - p.px < -0.05 ? -1 : p.x - p.px > 0.05 ? 1 : Math.sign(h.mesh.scale.x) || 1;
      // Strike: a fast ease-out to full reach in `strike` s, then a slow ease back over `settle` s. Wind-up: a pull back.
      const k = swing && !castNow && !moveNow && !rolling ? (since < A_.strike ? 1 - (1 - since / A_.strike) ** 2 : 1 - ((since - A_.strike) / A_.settle) ** 2 * (3 - 2 * ((since - A_.strike) / A_.settle))) : 0;
      const wk = winding ? 1 - p.volleyT / period : 0;
      const fx = Math.cos(p.facing ?? 0), fz = Math.sin(p.facing ?? 0);
      // (a dodge roll tumbles the way it travels, whatever the last blow was aimed at)
      const faceNow = moveNow && !rolling ? h.moveDir || face : !rolling && (swing || winding) && Math.abs(fx) > 0.2 ? Math.sign(fx) : face;
      // The punch and the idle breath kept small, so a hero never reads as stretched (Steve, 25 Nov).
      const G = h.grid, breath = M.idle0 ? 0 : 0.015 * Math.sin(t * 2.4 + i);
      h.mesh.scale.set(faceNow * G.W * G.px * (1 + 0.04 * k), G.H * G.px * (1 + (moving ? 0 : breath) - 0.03 * k) * (dead && !M.down ? 0.35 : 1), 1);
      // The Slagbinder's cannon kicks: it rocks back from the shot instead of lunging in.
      const lunge = (cls === 'slagbinder' ? -A_.kick : A_.lunge) * k - A_.pull * wk;
      h.mesh.position.set(x + fx * lunge, FLOOR + bob, z + fz * lunge);
      // Leaning into a run, and the cannon's barrel throwing the body back on a shot.
      h.mesh.rotation.set(-SPRITE_TILT, 0, dead ? 0 : -faceNow * ((moving && !swing ? A_.runLean : 0) + (cls === 'slagbinder' ? -A_.kickTilt * k : 0)));
      if (h.twin) {
        // Your own hero always draws over allies and foes it overlaps, as in 2D (depth 6 over allies' 5.9): phones saw
        // a Lumen bot a step in front cover you completely. The sprite slides toward the camera along its own view ray,
        // so it stays on the same pixels, shrunk to keep its size; the twin left at the true spot casts the shadow.
        h.twin.position.copy(h.mesh.position); h.twin.scale.copy(h.mesh.scale); h.twin.rotation.copy(h.mesh.rotation); h.twin.visible = true;
        const lift = Math.min(SELF_LIFT, dist * 0.5);
        h.mesh.position.addScaledVector(camDir, lift);
        h.mesh.scale.multiplyScalar((dist - lift) / dist);
      }
      h.mesh.visible = true;
      (h.mats.idle as THREE.MeshStandardMaterial).opacity = 1;
      if (nBlob < MAX_HEROES) heroBlobs.setMatrixAt(nBlob++, hfM.makeScale(0.48, 1, 0.48).setPosition(x, FLOOR + 0.006, z));
      if (!dead && nRing < MAX_HEROES) {
        heroRings.setMatrixAt(nRing, hfM.makeTranslation(x, FLOOR + 0.03, z));
        heroRings.setColorAt(nRing, i ? FRIEND_RING : YOUR_RING); heroDiscs.setColorAt(nRing, i ? FRIEND_RING : YOUR_DISC);
        heroDiscs.setMatrixAt(nRing++, hfM.makeTranslation(x, FLOOR + 0.028, z));
        // Your own ring is drawn twice, the second just outside the first, so it reads double width (no extra draw).
        if (i === 0 && party && nRing < MAX_HEROES) {
          heroRings.setColorAt(nRing, YOUR_RING);
          heroRings.setMatrixAt(nRing, hfM.makeScale(YOU_MARK.ring, 1, YOU_MARK.ring).setPosition(x, FLOOR + 0.03, z));
          heroDiscs.setMatrixAt(nRing++, hfM.makeScale(0, 0, 0).setPosition(x, FLOOR + 0.028, z));
        }
      }
      // The ember they carry: its arms' lower rows lie over the shoulders, the coal stands clear of the head. It bobs with
      // the step and ducks with a roll. Names and the green arrow go up over it (carryUp).
      const holds = !dead && h.mesh.visible && (p.swallowT ?? 0) <= 0 && w.carrying(i);
      const carryUp = holds ? (CARRY.h - CARRY.sink) * h.grid.px : 0;
      if (holds || carried[i]) {
        const m = carriedFor(i);
        m.visible = holds;
        if (holds) {
          const step = moving && !rolling ? (strideN % 2 ? 1 : 0) : 0;
          const y = (nameTop(h) - CARRY.sink * h.grid.px) * (rolling ? 0.6 : 1) + step * h.grid.px;
          m.material = carryMats[Math.floor(t * CARRY.fps + i) % carryMats.length];
          m.scale.set(CARRY.w * h.grid.px, CARRY.h * h.grid.px, 1);
          m.position.set(x + fx * lunge, FLOOR + bob + y * tiltCos, z + fz * lunge - y * tiltSin);
        }
      }
      if (i === 0) {
        youMark.visible = party && (p.swallowT ?? 0) <= 0;
        if (youMark.visible) {
          const headY = Math.max(1.62, (h.grid.H - h.grid.pad - (h.grid.top ?? 0)) * h.grid.px + 0.22) * (dead ? 0.45 : 1) + carryUp + YOU_MARK.lift + YOU_MARK.bob * Math.sin(t * 4);
          youMark.position.set(x, FLOOR + headY * tiltCos, z - headY * tiltSin);
        }
      }
      // The Hoard: a hero the Craw has swallowed is inside Vorhulm, as 2D fades them out (hoardHeroes); their class-colour
      // ring on his belly is a floor mark the bridge carries. Otherwise its shadow, and its outline while it stands.
      if ((p.swallowT ?? 0) > 0) h.mesh.visible = false;
      else pushHeroCast(h);
      // What covers you (heroEdge, after the foes): a hero's body is 0.8 of a unit wide, up to its head.
      if (i === 0) { if (!dead && h.mesh.visible) meBox = bodyBox(x, z, 0, HERO_BODY_W, nameTop(h)); }
      else if (meBox && h.mesh.visible && !dead) heroCover += coverOf(meBox, bodyBox(x, z, 0, HERO_BODY_W, nameTop(h)));
      // The name floats just over the figure's own head (sets differ in height since the 11 Dec size pass); the overlay
      // draws it there (view.heroHead). Not while the Craw holds them (the hero is hidden).
      const nameY = Math.max(1.62, (h.grid.H - h.grid.pad - (h.grid.top ?? 0)) * h.grid.px + 0.22) * (dead ? 0.45 : 1) + carryUp;
      const hh = (heroHeads[i] ??= { x: 0, z: 0, h: 0, at: 0 });
      hh.x = x; hh.h = FLOOR + nameY * tiltCos; hh.z = z - nameY * tiltSin; hh.at = h.mesh.visible ? frameNo : -1;
    }
    for (let i = w.heroes.length; i < heroes.length; i++) if (heroes[i]) { dropHero(heroes[i]); delete heroes[i]; }
    for (let i = w.heroes.length; i < tracers.length; i++) if (tracers[i]) tracers[i].trail.visible = false;
    for (let i = w.heroes.length; i < carried.length; i++) if (carried[i]) carried[i].visible = false;
    heroRings.count = heroDiscs.count = nRing; heroBlobs.count = nBlob;
    heroRings.instanceColor!.needsUpdate = heroDiscs.instanceColor!.needsUpdate = true;
    heroRings.instanceMatrix.needsUpdate = heroDiscs.instanceMatrix.needsUpdate = heroBlobs.instanceMatrix.needsUpdate = true;
    heroCasts.count = nHeroCast;
    heroCasts.instanceMatrix.needsUpdate = hcRect.needsUpdate = true;

    // Foes.
    coverNow.me = meBox; coverNow.foes.length = 0;
    feetN = 0;
    batchesBegin();
    let fi = 0, bossOn = false, bossX = 0, bossZ = 0, bossH = 0, bossR = 0;
    // Steve, 23 Nov: enemies had no attack animation. A foe attacks when its touch timer resets (a melee hit, the
    // 0.6 s touchCd) or its ability timer jumps back up (a shot, a summon, a boss move): it lunges at the nearest hero
    // and squashes, for FOE_ATK s. While casting it rears up and pulses.
    const FOE_ATK = 0.3;
    /** How long a pixel foe's blow frame stays up before a move chained straight after it may show its wind-up. */
    const STRIKE_HOLD = 0.2;
    // A full set's hit frames play over this long after a hit lands (the white flash is 70-80 ms of it).
    const FOE_HIT = 0.22;
    const heroPts: { x: number; y: number }[] = [];
    const partyView = w.heroes.length >= 3;
    for (let j = 0; j < w.heroes.length; j++) { const q = w.heroData(j).player; if (q.hp > 0) heroPts.push({ x: q.x, y: q.y }); }
    let bossMesh: THREE.Mesh | null = null;
    rushNow = null;
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      if (!e.alive) continue;
      const x = L(e.px, e.x) * S, z = L(e.py, e.y) * S;
      if (Math.abs(x - cx) > 9 || z - cz > 6 || cz - z > 12) continue;
      const f = foe(fi++);
      // With a party on screen (each hero costs a sprite, its shadow, an outline and a name: about +7 draws), plain trash
      // keeps its blob shadow and red ring but casts no sprite shadow: Grandmother Slag's five Slaglings arriving with
      // four heroes were 100 draws of the 96 bar (30 Nov). Bosses, elites and rares keep theirs; solo runs keep all.
      f.mesh.castShadow = !saver && !(partyView && e.def.rank === 'normal');
      const age = w.time - e.spawnedAt;
      const rise = age < 0.3 ? 0.3 + 0.7 * (age / 0.3) + Math.sin((age / 0.3) * Math.PI) * 0.25 : 1;
      // Kept small (Steve, 25 Nov: sprites "sometimes looking a little stretched"): a hit and a lunge together
      // used to make a foe 24% wider and 20% shorter, half again its own width for its height.
      const hit = e.flash > 0 ? 0.04 : 0;
      // CP2 feel kit: the push from the last hit (world units, drawn only) and the white flash.
      const hfx = A.hitFx?.(i) ?? null;
      let fa = foeAtk[i];
      if (!fa || fa.born !== e.spawnedAt) fa = foeAtk[i] = { born: e.spawnedAt, touch: e.touchCd, abil: e.abilityT, at: -9, dx: 0, dz: 1 };
      if (e.touchCd > fa.touch + 0.05 || e.abilityT > fa.abil + 0.05) {
        if (sfx.length < 32) sfx.push({ kind: 'lunge', x: e.x, y: e.y, melee: e.touchCd > fa.touch + 0.05, rank: e.def.rank });
        fa.at = w.time; foeAttacks++;
        let best = Infinity;
        for (const q of heroPts) { const d = (q.x - e.x) ** 2 + (q.y - e.y) ** 2; if (d < best) { best = d; const l = Math.sqrt(d) || 1; fa.dx = (q.x - e.x) / l; fa.dz = (q.y - e.y) / l; } }
        // A landed swing (FOE_SWING: the touch timer resets as the blow falls) sweeps a red crescent through its wedge.
        if (e.touchCd > fa.touch + 0.05 && e.def.damage > 0) {
          const big = e.def.rank === 'boss' || e.def.rank === 'elite';
          smears.sweep('foe', e.x * S, e.y * S, e.swingA, SIM.swingArc / 2, (e.def.radius + 12 + SIM.swingReach) * S, (fa.sd = -(fa.sd ?? 1)), big);
        }
      }
      // A pixel foe's cast that goes off (its cast bar ends, not stunned out of it) shows its blow frame and lunge too:
      // casters like the Kiln Mother (NO_TOUCH, her Swipe is a cast) never reset touchCd or abilityT, so `atk` never showed.
      // A cast can chain straight into the next one (Uncle Glut's Gorge into Chomp) with no frame between, so a new id, or
      // the same id starting over, counts as the first one going off too (30 Nov).
      const chained = !!e.castId && (e.castId !== fa.castId || e.castT < (fa.castT ?? 0));
      if (fa.cast && (!e.castId || chained) && e.stunT <= 0 && PIX[A.enemyTex(i)]) {
        fa.at = w.time;
        let best = Infinity;
        for (const q of heroPts) { const d = (q.x - e.x) ** 2 + (q.y - e.y) ** 2; if (d < best) { best = d; const l = Math.sqrt(d) || 1; fa.dx = (q.x - e.x) / l; fa.dz = (q.y - e.y) / l; } }
      }
      fa.touch = e.touchCd; fa.abil = e.abilityT; fa.cast = !!e.castId;
      fa.castId = e.castId; fa.castT = e.castT;
      // A boss rush drawn as a charge (RUSH_ART): brace through the red lane's wind-up, the dash, then a skid.
      const ra = e.def.rank === 'boss' ? RUSH_ART.sets[e.kind] : undefined;
      const brace = !!ra && e.lungeW > 0, dash = !!ra && e.lungeD > 0;
      let braceK = 0, skidK = 0;
      if (ra) {
        if (brace || dash) fa.ra = e.lungeA;
        const ca = Math.cos(fa.ra ?? 0), sa = Math.sin(fa.ra ?? 0), fr0 = e.def.radius * S;
        if (brace) {
          if (!(fa.rw0! > 0)) fa.rw0 = e.lungeW; // the wind-up's length (Halls-scaled), for its progress
          braceK = Math.min(1, Math.max(0, 1 - e.lungeW / fa.rw0!));
          // Pawing the ground: dust kicked back off her feet, away from the lane.
          if (t - (fa.dustAt ?? -9) > RUSH_ART.pawEvery) {
            fa.dustAt = t; const side = (Math.random() - 0.5) * fr0;
            puff(e.x * S - ca * fr0 * 0.5 - sa * side, e.y * S - sa * fr0 * 0.5 + ca * side, -ca * (1.2 + braceK * 1.5), -sa * (1.2 + braceK * 1.5), 0.4 + 0.25 * braceK);
          }
        } else fa.rw0 = 0;
        if (dash) {
          if (!fa.dashing) { fa.dashing = true; fa.rx0 = e.x; fa.rz0 = e.y; }
          if (t - (fa.dustAt ?? -9) > RUSH_ART.trailEvery) {
            fa.dustAt = t; const side = (Math.random() - 0.5) * fr0 * 1.2;
            puff(e.x * S - ca * fr0 * 0.3 - sa * side, e.y * S - sa * fr0 * 0.3 + ca * side, -ca * 0.6 - sa * side * 1.5, -sa * 0.6 + ca * side * 1.5, 0.38 + Math.random() * 0.22);
          }
        } else if (fa.dashing) {
          // The run ends (lane done, a wall or a stun): she skids to a stop in a burst of dust thrown ahead of her.
          fa.dashing = false; fa.skidAt = w.time;
          for (let k = 0; k < RUSH_ART.burst; k++) {
            const a = (fa.ra ?? 0) + (k / (RUSH_ART.burst - 1) - 0.5) * 2.4, sp = 1.4 + Math.random() * 1.2;
            puff(e.x * S + ca * fr0 * 0.6, e.y * S + sa * fr0 * 0.6, Math.cos(a) * sp, Math.sin(a) * sp, 0.4 + Math.random() * 0.25);
          }
        }
        const since = w.time - (fa.skidAt ?? -9);
        skidK = !brace && !dash && since >= 0 && since < RUSH_ART.skid ? 1 - since / RUSH_ART.skid : 0;
        if (dash && rushNow === null) rushNow = { mesh: f.mesh, a: fa.ra ?? 0, went: Math.hypot(e.x - (fa.rx0 ?? e.x), e.y - (fa.rz0 ?? e.y)) * S };
      }
      const charging = brace || dash || skidK > 0;
      const sinceAtk = w.time - fa.at;
      // The blow frame holds for STRIKE_HOLD s even when the next move winds up at once (Ladle Pour into Grandmother
      // Slag's tank swing, Gorge into Chomp): the next wind-up's frame used to win on the very next frame, so the first
      // move's strike never showed. The sim's wind-up and danger marks are not delayed, only the pose.
      const hold = sinceAtk >= 0 && sinceAtk < STRIKE_HOLD && !!PIX[A.enemyTex(i)];
      // A snap out to full reach in the first fifth, then a slower ease back (it read as a soft pulse at a sine's pace).
      const FOE_SNAP = FOE_ATK * 0.2;
      const ak = sinceAtk >= 0 && sinceAtk < FOE_ATK ? (sinceAtk < FOE_SNAP ? 1 - (1 - sinceAtk / FOE_SNAP) ** 2 : 1 - ((sinceAtk - FOE_SNAP) / (FOE_ATK - FOE_SNAP)) ** 2) : 0;
      // Steve, 28 Nov (no touch damage): a foe winding up a swing (FOE_SWING) rears back away from its hero, then lunges.
      const wu = e.swingT > 0 && !hold ? Math.min(1, 1 - e.swingT / (e.def.rank === 'boss' ? SIM.swingBossWind : SIM.swingWind)) : 0;
      if (wu > 0) { fa.dx = Math.cos(e.swingA); fa.dz = Math.sin(e.swingA); }
      const rear = e.castId && !hold ? 0.03 + 0.02 * Math.sin(t * 12) : 0;
      let wd: number, ht: number;
      let drawn: { key: string; fr: number | string } = { key: '', fr: 0 };
      // Cousin Fork's Fork Leap (RESTLESS, sim World.forkLeapF): 0..1 through her flight, -1 on the ground. The sim moves
      // her in a straight line; the drawing lifts her on an arc over it, so it reads as a jump (12 Dec).
      const leapF = e.kind === 'ysmeret' ? w.forkLeapF : -1;
      // The Furnace Regent (regent48.ts) draws from his pixel set like every boss now. He keeps his warm light, moved
      // behind him and up (it sat in front of the old flat sprite and washed his dark robe out to bright red).
      if (e.kind === 'regent') { bossOn = true; bossLight.position.set(x, 3.2, z - 0.8); }
      {
        const key = A.enemyTex(i);
        const ps = PIX[key] ? posesOf(key) : null;
        const n = ps ? ps.walk : A.frames(key);
        const moving = (e.x - e.px) ** 2 + (e.y - e.py) ** 2 > 0.01;
        // An 8-frame walk (the Kiln's full pack sets, 11 Dec) steps at 12 fps; the 4-frame sets keep 7.
        let fr: number | string = n > 1 && (moving || e.def.rank !== 'normal' || (PIX[key] && e.def.stationary)) ? Math.floor(t * (moving ? (n > 4 ? 12 : 7) : 4) + i * 1.7) % n : 0;
        // (A stationary pixel foe, the Wall Crack, cycles its frames too: they breathe instead of walk.)
        // A pixel set has its own wind-up and blow frames: shown while a swing or cast winds up, and through the strike.
        // Full sets (kitkiln.ts, 11 Dec "more frames looks better") play every frame: idle0.. standing, wind0.. by the
        // wind-up's progress (a cast holds the last), atk0.. across the strike, hit0.. for FOE_HIT s after a hit lands.
        // Sets with only one `wind` and one `atk` keep them. Frames cost no draws (one atlas per kind).
        if (ps) {
          if (hfx && hfx.flash > 0 && !(fa.hf! > 0)) fa.hitAt = w.time;
          fa.hf = hfx ? hfx.flash : 0;
          const sinceHit = w.time - (fa.hitAt ?? -9);
          const strike = hold || (ak > 0 && !(wu > 0 || e.castId));
          if (strike) fr = ps.atk ? 'atk' + Math.min(ps.atk - 1, Math.floor(Math.max(0, sinceAtk) / FOE_ATK * ps.atk)) : 'atk';
          else if (wu > 0 || e.castId) fr = ps.wind ? 'wind' + (e.castId && !(wu > 0) ? ps.wind - 1 : Math.min(ps.wind - 1, Math.floor(wu * ps.wind))) : 'wind';
          else if (ps.hit && sinceHit >= 0 && sinceHit < FOE_HIT) fr = 'hit' + Math.min(ps.hit - 1, Math.floor(sinceHit / FOE_HIT * ps.hit));
          else if (!moving && ps.idle && !e.def.stationary) fr = 'idle' + (Math.floor(t * 6 + i * 1.7) % ps.idle);
          // Fork Leap (RESTLESS): her standing frames through the flight (her wind-up frames lie flat, a dive, and read
          // as falling over at take-off), the slam frame as she comes down.
          if (leapF > LEAP_ART.slam) fr = ps.atk ? 'atk0' : 'atk';
          // A rush (RUSH_ART): the crouch through the wind-up, one held lunge down the lane (no running feet), the brake.
          if (ra && charging) {
            const want = brace ? ra.brace : dash ? ra.dash : ra.stop;
            if (PIX[key][want] && (brace || dash || !(strike || e.castId))) fr = want;
          }
        }
        drawn = { key, fr };
        if (batched(key, e.def.rank)) {
          // Drawn through its kind's batch (below): f.mesh only carries the pose, unseen.
          const c = foeCanvas(key, fr)!, d = foeSize(key, c);
          f.mesh.geometry = foeGeo; f.mesh.material = blankMat; f.inst = { key, fr };
          const big = e.def.size ?? 1;
          wd = d.w * A.texScale * S * big; ht = d.h * A.texScale * S * big;
          f.glow = e.flash > 0 ? Math.max(0.7, FOE_GLOW[e.kind] ?? 0) : FOE_GLOW[e.kind] ?? foeGlow;
          f.flashK = hfx && hfx.flash > 0 ? hfx.flash : 0;
        } else {
        f.inst = undefined;
        const m = foeMat(key, fr);
        if (!m) { f.mesh.visible = f.rim.visible = false; if (f.shield) f.shield.visible = false; if (f.anchor) f.anchor.visible = false; if (f.eye) { f.eye.g.visible = false; f.eye.beam.visible = false; } if (f.horn) f.horn.g.visible = false; if (f.conch) { f.conch.g.visible = false; f.conch.ripple.visible = false; } hideExtra(f); continue; }
        f.mesh.geometry = foeGeo; f.mesh.material = m;
        const d = (m.map as THREE.Texture).userData as { w: number; h: number };
        // The opening's big hounds (EnemyDef.size) are drawn bigger than their art.
        const big = e.def.size ?? 1;
        wd = d.w * A.texScale * S * big; ht = d.h * A.texScale * S * big;
        m.emissiveIntensity = e.flash > 0 ? Math.max(0.7, FOE_GLOW[e.kind] ?? 0) : FOE_GLOW[e.kind] ?? foeGlow; // 0.22 hid foes on the dark floor (Steve, 23 Nov)
        if (hfx && hfx.flash > 0) { const fm = foeFlashMat(key, fr, hfx.flash); if (fm) f.mesh.material = fm; }
        }
      }
      // The Colossus faces where the sim turns him (colFacing), as the 2D view does: his plate is his front, his hatch his back.
      // A charging boss faces down her lane.
      const flip = e.kind === 'colossus' ? (Math.cos(w.colFacing) < 0 ? -1 : 1) : charging ? (Math.cos(fa.ra ?? 0) < 0 ? -1 : 1) : !e.def.stationary && x > cx ? -1 : 1;
      // Walking foes waddle (30 Nov): a small hop on each step and a rock side to side, so a pack coming in reads alive.
      const walking = !e.def.stationary && e.def.rank !== 'boss' && (e.x - e.px) ** 2 + (e.y - e.py) ** 2 > 0.01 && ak === 0 && wu === 0;
      const ph = t * 9 + i * 1.3;
      const hop = walking ? Math.abs(Math.sin(ph)) * 0.035 : 0, rock = walking ? Math.sin(ph) * 0.07 : 0;
      // In the air: up on a parabola (highest halfway), stretched a little going up and squashed coming down.
      const arc = leapF >= 0 ? 4 * leapF * (1 - leapF) : 0, air = arc * ht * LEAP_ART.height;
      const stretch = leapF >= 0 ? LEAP_ART.stretch * (1 - 2 * leapF) : 0;
      // The rush: squat lower as the brace fills (eased in), stretched along the dash, squashed in the skid.
      const bk = braceK * braceK * (3 - 2 * braceK);
      const sq = RUSH_ART.squash * bk + RUSH_ART.skidSquash * skidK, longer = dash ? RUSH_ART.stretch : 0;
      f.mesh.scale.set(flip * wd * rise * (1 + hit + 0.06 * ak - stretch * 0.5 + sq * 0.5 + longer), ht * rise * (1 - hit - 0.05 * ak + rear + 0.05 * wu + stretch - sq - longer * 0.4), 1);
      const reach = Math.min(0.35, (e.def.radius * S) * 0.6) * (ak - 0.5 * wu);
      // Her brace trembles harder as the lane fills, rocked back a little off it.
      const shake = brace ? Math.sin(t * 57 + i) * RUSH_ART.shake * bk : 0;
      const back = brace ? -0.08 * bk : 0, rca = Math.cos(fa.ra ?? 0), rsa = Math.sin(fa.ra ?? 0);
      f.mesh.position.set(x + fa.dx * reach + (hfx ? hfx.x * S : 0) + shake + rca * back, FLOOR + hop + air, z + fa.dz * reach + (hfx ? hfx.y * S : 0) + rsa * back);
      // Where this foe's head is drawn, for its health and cast bar on the overlay (view.foeHead).
      (foeHeads[i] ??= { x: 0, z: 0, h: 0, at: 0 });
      foeHeads[i].x = f.mesh.position.x; foeHeads[i].z = f.mesh.position.z - ht * rise * 0.96 * tiltSin; foeHeads[i].h = FLOOR + air + ht * rise * 0.96 * tiltCos; foeHeads[i].at = frameNo;
      if (i === w.bossIndex) { bossX = x; bossZ = z; bossH = ht * rise; bossR = e.def.radius * S; bossMesh = f.mesh; }
      // Leaning: back off the lane in the brace and the skid, into it on the dash (less when the lane runs up or down the screen).
      const side = Math.max(0.4, Math.abs(rca));
      const rushLean = !charging ? 0 : flip * side * (brace ? RUSH_ART.leanBack * bk : dash ? -RUSH_ART.lean : RUSH_ART.leanBack * skidK);
      f.mesh.rotation.set(-SPRITE_TILT, 0, e.stunT > 0 ? Math.sin(t * 16) * 0.1 : -fa.dx * (0.3 * ak - 0.14 * wu) + rock + rushLean);
      f.mesh.visible = true;
      if (meBox) {
        const fx = f.mesh.position.x, fz = f.mesh.position.z, fh = f.mesh.scale.y;
        heroCover += coverOf(meBox, bodyBox(fx, fz, air + hop, wd * rise, ht * rise));
        coverNow.foes.push({ i, box: { x: fx, y: fz * tiltSin - (air + hop) * tiltCos - fh / 2, w: Math.abs(f.mesh.scale.x), h: fh }, flip: f.mesh.scale.x < 0, ...drawn });
      }
      // Her shadow stays on the floor under her and shrinks as she rises: the ground mark that says where she is.
      addFeet(x + (hfx?.aside ?? 0) * S, z, e.def.radius * S * 1.25 * rise * (1 - LEAP_ART.shadow * arc), e.def.radius * S * rise);
      if (e.kind === 'ashwall') {
        if (!f.shield) { f.shield = new THREE.Mesh(shieldGeo, shieldMat); f.shield.castShadow = !saver; scene.add(f.shield); }
        const r = e.def.radius * S, fx = Math.cos(e.aux), fz = Math.sin(e.aux);
        f.shield.visible = true;
        f.shield.position.set(x + fa.dx * reach + fx * r * 1.1, FLOOR, z + fa.dz * reach + fz * r * 1.1);
        f.shield.rotation.set(-0.08 - 0.25 * ak, Math.atan2(fx, fz), 0, 'YXZ');
        f.shield.scale.set(r * 2.6, ht * rise * 0.8, 1);
        shieldMat.emissiveIntensity = (e.castId ? 1.8 + 0.6 * Math.sin(t * 14) : 1.1) * (e.flash > 0 ? 1.4 : 1);
      } else if (f.shield) f.shield.visible = false;
      if (e.kind === 'ballast') {
        if (!f.anchor) f.anchor = makeAnchor();
        const r = e.def.radius * S, plant = Math.min(1, Math.max(0, e.aux / BALLAST_PLANT));
        const planted = e.aux >= BALLAST_PLANT, heave = e.castId ? 0.12 + 0.06 * Math.sin(t * 16) : 0;
        const side = flip > 0 ? 1 : -1;
        const ax = x + side * r * 1.15, az = z + r * 0.7; // a little in front, so a planted anchor isn't hidden by the body
        const y = FLOOR + (1 - plant) * 0.9 - (planted ? 0.12 : 0) + heave;
        f.anchor.visible = true; f.anchor.position.set(ax, y, az); f.anchor.scale.setScalar(1.35);
        f.anchor.rotation.set(0, 0, planted ? side * 0.12 : Math.sin(t * 3 + i) * 0.15 * (1 - plant));
        const chain = f.anchor.getObjectByName('chain')!;
        chain.scale.y = Math.max(0.05, ht * rise * 0.55 - (y - FLOOR) * 0.2 + (1 - plant) * 0.2);
        anchorIron.emissiveIntensity = e.castId ? 0.9 + 0.5 * Math.sin(t * 14) : planted ? 0.25 : 0;
      } else if (f.anchor) f.anchor.visible = false;
      if (e.kind === 'lampeye') {
        if (!f.eye) f.eye = makeEye();
        const E = f.eye, k = Math.min(1, e.aux / LAMPEYE_FULL), looking = e.castId === 'searingLook';
        const R = 0.36 * rise * (1 + hit * 0.6), ey = FLOOR + 0.95 + Math.sin(t * 1.7 + i) * 0.08;
        E.g.visible = true; E.g.position.set(x + fa.dx * reach, ey, z + fa.dz * reach); E.g.scale.setScalar(R);
        const me = w.heroData(0).player;
        const tx = me.x * S, tz = me.y * S, ty = FLOOR + 0.75;
        // It looks at you, but turned half toward the camera, so you can see the iris (and which way it is looking)
        // from above instead of the back of its hood.
        {
          const hx = tx - E.g.position.x, hz = tz - E.g.position.z, hl = Math.hypot(hx, hz) || 1;
          pv.copy(E.g.position).addScaledVector(camDir, 1).add(v3.set((hx / hl) * 0.5, 0, (hz / hl) * 0.5));
          E.g.lookAt(pv);
        }
        E.irisMat.emissiveIntensity = (looking ? 2.4 + 0.8 * Math.sin(t * 22) : 0.5 + 1.6 * k) * (e.flash > 0 ? 1.3 : 1);
        E.pupil.scale.setScalar(looking ? 0.35 : 1 - 0.55 * k);
        const sees = me.hp > 0 && w.lampeyeSees(e, me.x, me.y);
        E.beam.visible = sees && (k > 0.02 || looking);
        if (E.beam.visible) {
          const dx = tx - E.g.position.x, dy = ty - ey, dz = tz - E.g.position.z, len = Math.hypot(dx, dy, dz);
          const th = looking ? 0.07 + 0.02 * Math.sin(t * 30) : 0.012 + 0.02 * k;
          E.beam.position.copy(E.g.position); E.beam.lookAt(tx, ty, tz); E.beam.scale.set(th, th, len);
          E.beamMat.opacity = looking ? 0.75 : 0.12 + 0.4 * k;
        }
        // The eye stands in for the sprite: hide the placeholder body and its outline, and hang the bar over the eye.
        f.mesh.visible = false;
        foeHeads[i].h = ey + R * 1.1;
      } else if (f.eye) { f.eye.g.visible = false; f.eye.beam.visible = false; }
      if (e.kind === 'kilnBellows') {
        // A great bellows in 3D stands in for the sprite; the gold chevron over it says "hit this" (client/kilnhint.ts).
        if (!f.bellows) { f.bellows = makeKmBellows(); f.bellows.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = !saver; }); scene.add(f.bellows.g); }
        const B = f.bellows, sc = e.def.radius * S * 3.9 * rise; // big enough to see past a hero standing at it (QA phone shots, 25 Nov)
        B.g.visible = true; B.g.position.set(x, FLOOR, z); B.g.scale.setScalar(sc);
        B.g.rotation.y = Math.atan2(-x, -z); // its nozzle at the arena centre, where she waits in the kiln's light
        B.set(Math.max(0, e.hp / e.maxHp), t + i, e.flash);
        f.mesh.visible = false;
        foeHeads[i].h = FLOOR + sc * 0.75;
      } else if (f.bellows) f.bellows.g.visible = false;
      if (e.kind === 'ashmaw' && e.aux2 === 1) {
        if (!f.gorge) { f.gorge = flat(gorgeGeo, gorgeMat, 0.034); }
        const r = e.def.radius * S, ph = (t * 1.2) % 1;
        f.gorge.visible = true; f.gorge.position.set(x, FLOOR + 0.034, z); f.gorge.scale.setScalar(r * (2.6 - 1.5 * ph));
        gorgeMat.opacity = 0.75 * Math.sin(ph * Math.PI);
        f.mesh.scale.multiplyScalar(1 + 0.05 * Math.sin(t * 9));
      } else if (f.gorge) f.gorge.visible = false;
      if (e.kind === 'dimhorn') {
        if (!f.horn) f.horn = makeHorn();
        const H = f.horn, calling = e.castId === 'darkCall', k = calling ? 1 : Math.min(1, e.aux / DIMHORN_CALL);
        const side = flip > 0 ? 1 : -1, sc = 1.4 * rise;
        H.g.visible = true;
        H.g.position.set(f.mesh.position.x - side * wd * 0.12, FLOOR + ht * rise * 0.72, f.mesh.position.z + 0.02);
        H.g.scale.set(side * sc, sc, sc);
        H.g.rotation.set(0, 0, calling ? side * (0.5 + 0.06 * Math.sin(t * 18)) : side * 0.12 * k);
        H.mat.emissiveIntensity = calling ? 1.6 + 0.6 * Math.sin(t * 14) : 0.15 + 1.1 * k * k;
        H.mat.color.setRGB(0.85 - 0.25 * k, 0.82 - 0.12 * k, 0.74 + 0.2 * k);
        H.rings.forEach((r, j) => {
          const ph = calling ? ((t * 1.4 + j / 3) % 1) : 0;
          r.visible = calling;
          r.scale.setScalar(0.06 + ph * 0.32);
          r.position.set(hornTip.x + ph * 0.4, hornTip.y + ph * 0.08, 0);
          (r.material as THREE.MeshBasicMaterial).opacity = calling ? 0.8 * (1 - ph) : 0;
        });
      } else if (f.horn) f.horn.g.visible = false;
      if (e.kind === 'conchblower') {
        if (!f.conch) f.conch = makeConch();
        const C = f.conch, calling = e.castId === 'conchCall';
        const cf = calling ? Math.min(1, e.castT / Math.max(0.01, e.castDur)) : 0, lift = calling ? Math.min(1, cf * 4) : 0;
        const side = flip > 0 ? 1 : -1, sc = 0.75 * rise;
        C.g.visible = true;
        // At rest under its arm at hip height; through the call raised to its mouth, mouth pointing out to the side.
        C.g.position.set(f.mesh.position.x + side * wd * (0.6 - 0.1 * lift), FLOOR + ht * rise * (0.38 + 0.4 * lift), f.mesh.position.z + 0.05);
        C.g.scale.set(side * sc, sc, sc);
        C.shell.rotation.set(Math.sin(t * 2 + i) * 0.1 * (1 - lift), 0, 0.25 * lift + (calling ? 0.04 * Math.sin(t * 20) : 0));
        C.mat.emissiveIntensity = calling ? 0.25 + 0.5 * cf + 0.15 * Math.sin(t * 16) : 0;
        C.rings.forEach((r, j) => {
          const ph = (t * 1.6 + j / 3) % 1;
          r.visible = calling && lift > 0.9;
          r.position.set(0.25 + ph * 0.6, 0.06 * ph, 0); r.scale.setScalar(0.1 + ph * 0.5);
          (r.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - ph);
        });
        C.ripple.visible = calling;
        if (calling) {
          const ph = (t * 0.9) % 1;
          C.ripple.position.set(x, FLOOR + 0.035, z); C.ripple.scale.setScalar(e.def.radius * S * (1.5 + ph * 4));
          C.rippleMat.opacity = 0.55 * (1 - ph);
        }
      } else if (f.conch) { f.conch.g.visible = false; f.conch.ripple.visible = false; }
      // A pixel foe's texel is 3x a 2D sheet's, so its red edge takes 0.7 of a texel to stay as thick in the world.
      if (f.inst) {
        // A pixel foe's texel is 3x a 2D sheet's, so its red edge takes 0.7 of a texel to stay as thick in the world.
        if (f.mesh.visible) pushFoe(f.inst.key, f.inst.fr, f.mesh, f.glow ?? foeGlow, f.flashK ?? 0, f.mesh.castShadow, { grow: RIM_GROW * FOE_EDGE, edge: PIX[f.inst.key] ? 0.7 : FOE_EDGE });
        f.mesh.visible = f.rim.visible = false;
      } else outline(f.rim, f.mesh, RIM_GROW * FOE_EDGE, ((f.mesh.material as THREE.MeshStandardMaterial).map?.userData as { pix?: boolean } | undefined)?.pix ? 0.7 : FOE_EDGE);
    }
    const edgeK = heroEdge.step(heroCover, dt);
    if (meBox) pushHeroRim(heroes[0]);
    heroRims.count = nHeroRim; backOff.value = edgeK; (heroRims.material as THREE.ShaderMaterial).uniforms.lit.value = edgeK;
    heroRims.instanceMatrix.needsUpdate = hrRect.needsUpdate = hrK.needsUpdate = true;
    foeBlobs.count = foeRings.count = feetN; foeBlobs.instanceMatrix.needsUpdate = foeRings.instanceMatrix.needsUpdate = true;
    for (let i = fi; i < foes.length; i++) { foes[i].mesh.visible = false; foes[i].rim.visible = false; if (foes[i].shield) foes[i].shield!.visible = false; if (foes[i].anchor) foes[i].anchor!.visible = false; if (foes[i].eye) { foes[i].eye!.g.visible = false; foes[i].eye!.beam.visible = false; } if (foes[i].horn) foes[i].horn!.g.visible = false; if (foes[i].conch) { foes[i].conch!.g.visible = false; foes[i].conch!.ripple.visible = false; } hideExtra(foes[i]); }
    bossLight.intensity = bossOn ? 10 * (0.8 + 0.2 * Math.sin(t * 1.6)) : 0;
    const echoAge = w.time - (A.echoAt?.() ?? -Infinity);
    const echoing = !!bossMesh && echoAge >= 0 && echoAge < ECHO_GHOST;
    // The Overflow. floodK eases the rise (stage 2) and the ebb (back to 0) so the sheet never pops.
    {
      const st = w.flowStage, boss = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
      const on = !!boss?.alive && st > 0;
      if (st === 2) floodK = Math.min(1, floodK + dt / 0.45); else floodK = Math.max(0, floodK - dt / (floodWas === 2 ? 0.8 : 0.3));
      floodWas = st;
      const warnK = st === 1 ? Math.min(1, Math.max(0, 1 - w.flowT / SIM.overflowWarn)) : 0;
      const showFlood = !!boss?.alive && (st === 1 || floodK > 0);
      flood.visible = showFlood; safeRing.visible = on;
      if (boss && showFlood) {
        const ar = w.arenaR * S, sr = SIM.overflowSafeR * S, bx = L(boss.px, boss.x) * S, bz = L(boss.py, boss.y) * S;
        const u = floodMat.uniforms;
        u.time.value = t; u.outer.value = ar; u.ctr.value.set(bx, bz);
        // Warning: the slag creeps in from the rim, a third of the way. Risen: right up to her safe ring. Ebb: back out.
        const reach = st === 1 ? ar - (ar - sr) * 0.35 * warnK : ar - (ar - sr) * floodK;
        u.inner.value = Math.max(sr, reach);
        u.opacity.value = st === 1 ? 0.55 + 0.25 * warnK : 0.92 * Math.max(floodK, 0.2);
        flood.scale.setScalar(ar + 0.1); flood.position.y = FLOOR + 0.045 + 0.04 * floodK;
      }
      if (boss && on) {
        const bx = L(boss.px, boss.x) * S, bz = L(boss.py, boss.y) * S, sr = SIM.overflowSafeR * S;
        safeRing.position.set(bx, FLOOR + 0.06 + 0.04 * floodK, bz); safeRing.scale.setScalar(sr);
        (safeRing.material as THREE.MeshBasicMaterial).opacity = st === 1 ? 0.45 + 0.45 * Math.abs(Math.sin(t * 6)) : 0.9;
      }
    }
    ghost.visible = ghostRing.visible = echoing;
    if (echoing && bossMesh) {
      const bm = bossMesh as THREE.Mesh;
      const k = echoAge / ECHO_GHOST;
      const map = (bm.material as THREE.MeshStandardMaterial).map;
      ghostMat.uniforms.map.value = map;
      ghost.geometry = bm.geometry;
      ghost.position.copy(bm.position).addScaledVector(camDir, 0.05); ghost.position.y += 0.1 * k;
      ghost.scale.copy(bm.scale).multiplyScalar(1.04 + 0.22 * k);
      ghostMat.uniforms.opacity.value = 0.8 * (1 - k) * (0.8 + 0.2 * Math.sin(t * 20));
      ghostRing.position.set(bossX, FLOOR + 0.04, bossZ); ghostRing.scale.setScalar(bossR * (1.1 + 0.9 * k));
      (ghostRing.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
    }
    // The rush's afterimages: ember silhouettes of her held lunge frame, spaced back along the lane she has run.
    for (let k = 0; k < rushGhosts.length; k++) {
      const g = rushGhosts[k], gap = RUSH_ART.ghostGap * (k + 1);
      g.visible = !!rushNow && !saver && rushNow.went > gap;
      if (!g.visible || !rushNow) continue;
      const bm = rushNow.mesh;
      rushGhostMats[k].uniforms.map.value = (bm.material as THREE.MeshStandardMaterial).map;
      g.geometry = bm.geometry;
      g.position.copy(bm.position).add(v3.set(-Math.cos(rushNow.a) * gap, 0, -Math.sin(rushNow.a) * gap)).addScaledVector(camDir, -0.02 * (k + 1));
      g.scale.copy(bm.scale); g.rotation.copy(bm.rotation);
      rushGhostMats[k].uniforms.opacity.value = RUSH_ART.ghostA * (1 - k / rushGhosts.length);
    }
    dustUpdate();
    const milling = w.millT > 0 && bossH > 0;
    mill.visible = milling;
    if (milling) {
      const reach = 200 * S, arc = 2.1, face = w.colFacing; // MILL.range, MILL.arc
      for (let k = 0; k < MLN; k++) {
        const h = Math.sin(k * 12.9898 + 4.1) * 43758.5453, rr = h - Math.floor(h);
        if (k < 90) {
          // Slag: each blob is flung from his edge out to his reach on a low arc, then lands and starts again.
          const ph = (t * (0.9 + 0.5 * rr) + rr * 7) % 1;
          const a = face + (rr * 2 - 1) * arc * 0.97;
          const r = bossR * 0.9 + reach * ph * (0.55 + 0.45 * ((k * 0.618) % 1));
          millPos[k * 3] = bossX + Math.cos(a) * r;
          millPos[k * 3 + 1] = FLOOR + 0.05 + Math.sin(ph * Math.PI) * (0.5 + 0.6 * rr) + 0.35 * (1 - ph);
          millPos[k * 3 + 2] = bossZ + Math.sin(a) * r;
        } else {
          // Grinding sparks round his base, racing the way he turns (millDir).
          const a = w.millDir * t * 2.7 + ((k - 90) / (MLN - 90)) * Math.PI * 2;
          millPos[k * 3] = bossX + Math.cos(a) * bossR; millPos[k * 3 + 1] = FLOOR + 0.12 + 0.1 * rr; millPos[k * 3 + 2] = bossZ + Math.sin(a) * bossR;
        }
      }
      millGeo.attributes.position.needsUpdate = true;
    }
    const inh = (w.bossVariant === 'inhale' || w.bossEcho === 'inhale') && w.inhaleStage > 0 && bossH > 0 ? w.inhaleStage : 0;
    inhale.visible = maw.visible = inh > 0;
    if (inh) {
      const my = FLOOR + bossH * 0.55, mz = bossZ + 0.08;
      const glow = inh === 2 ? 1 : 0.45 + 0.35 * Math.sin(t * 9);
      maw.position.set(bossX, my, mz); maw.scale.setScalar(0.7 + 0.6 * glow);
      bossLight.position.set(bossX, my, bossZ + 0.7); bossLight.intensity = 4 + 10 * glow;
      // Each mote spirals in from 3-6 units out, rising to his maw; faster and denser while he breathes in.
      const n = inh === 2 ? INH : 14, speed = inh === 2 ? 0.9 : 0.25;
      for (let k = 0; k < INH; k++) {
        if (k >= n) { inhPos[k * 3 + 1] = -50; continue; }
        const h = Math.sin(k * 78.233) * 43758.5453, rr = h - Math.floor(h);
        const ph = (t * speed + rr) % 1, a = k * 2.399 + ph * 1.4;
        const r = (3 + 3 * rr) * (1 - ph) ** 1.4 + 0.15;
        inhPos[k * 3] = bossX + Math.cos(a) * r;
        inhPos[k * 3 + 1] = FLOOR + 0.25 + (my - FLOOR - 0.25) * ph * ph + 0.3 * rr * (1 - ph);
        inhPos[k * 3 + 2] = mz + Math.sin(a) * r;
      }
      inhGeo.attributes.position.needsUpdate = true;
      inhMat.opacity = inh === 2 ? 0.95 : 0.6;
    }

    // Telegraphs. (Once the boss has fallen its last wind-up never lands, so it goes, as in 2D.)
    const tgs = A.bossFell?.() ? [] : w.telegraphs;
    syncTelPalette();
    // ti counts every mark drawn (their heights and pulses step with it, as before the batch); tix is the next tel() mesh.
    let ti = 0, tix = 0;
    telRoundN = 0;
    for (const g of tgs) {
      if (!g.alive) continue;
      ti++;
      if (g.shape !== 'cone' && telRoundN < TEL_CAP) {
        // Round: into the batch (telFlush), with the heights, size and pulse the old ring and fill meshes had.
        const r = g.r * S, prog = Math.min(1, Math.max(0, g.t / Math.max(0.01, g.dur)));
        const sR = r * 2 * (256 / 240);
        const o = (telRound[telRoundN++] ??= { x: 0, y: 0, z: 0, s: 1, kind: 0, op: 1, fr: 0, d: 0 });
        o.x = g.x * S; o.y = FLOOR + 0.02 + ti * 0.0004; o.z = g.y * S; o.s = sR;
        o.kind = g.kind === 'soak' ? 1 : g.kind === 'bloom' ? 2 : 0; o.op = 0.82 + 0.18 * Math.sin(t * 6 + ti); o.fr = Math.max(0.001, r * prog) / sR;
        continue;
      }
      const s = tel(tix++);
      const kind: TelKind = g.kind;
      const prog = Math.min(1, Math.max(0, g.t / Math.max(0.01, g.dur)));
      const mat = s.m.material as THREE.MeshBasicMaterial;
      const r = g.r * S, wide = g.shape === 'cone' && g.r >= WIDE_CONE;
      s.m.visible = true; s.m.position.set(g.x * S, FLOOR + 0.02 + ti * 0.0004, g.y * S);
      if (g.shape === 'cone') {
        const map = coneOf(kind, g.arc / 2, wide);
        if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
        s.m.scale.set(r * 2 * (256 / 248), r * 2 * (256 / 248), 1);
        s.m.rotation.z = -g.angle;
        s.fill.visible = false;
      } else {
        const map = telTex[kind];
        if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
        s.m.scale.set(r * 2 * (256 / 240), r * 2 * (256 / 240), 1);
        s.m.rotation.z = 0;
        const fm = s.fill.material as THREE.MeshBasicMaterial;
        if (fm.map !== fillTex[kind]) { fm.map = fillTex[kind]; fm.needsUpdate = true; }
        s.fill.visible = true; s.fill.position.set(g.x * S, FLOOR + 0.024 + ti * 0.0004, g.y * S); s.fill.scale.setScalar(Math.max(0.001, r * prog));
      }
      // Wide cones that land one after another (Turning Fire): the next to land is the strongest, the later ones wait paler.
      mat.opacity = wide ? Math.max(0.75, 1 - 0.2 * Math.max(0, g.dur - g.t)) : 0.82 + 0.18 * Math.sin(t * 6 + ti);
    }
    // Foe swings (FOE_SWING): a small red arc in front of a foe winding up, brightening until it lands.
    let swings = 0;
    for (const e of w.enemies) {
      if (!e.alive || e.swingT <= 0 || swings >= 24) continue;
      const x = L(e.px, e.x) * S, z = L(e.py, e.y) * S;
      if (Math.abs(x - cx) > 9 || z - cz > 6 || cz - z > 12) continue;
      swings++;
      ti++;
      const s = tel(tix++);
      const mat = s.m.material as THREE.MeshBasicMaterial;
      const map = (swingTex ??= canvasTex(swingCone(SIM.swingArc / 2)));
      if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      const r = (e.def.radius + 12 + swingReachFor(e.kind)) * S;
      s.m.visible = true; s.m.position.set(x, FLOOR + 0.02 + ti * 0.0004, z);
      s.m.scale.set(r * 2 * (128 / 124), r * 2 * (128 / 124), 1);
      s.m.rotation.z = -e.swingA;
      s.fill.visible = false;
      mat.opacity = 0.6 + 0.4 * Math.min(1, 1 - e.swingT / (e.def.rank === 'boss' ? SIM.swingBossWind : SIM.swingWind));
    }
    for (let i = tix; i < tels.length; i++) { tels[i].m.visible = false; tels[i].fill.visible = false; }
    // Your hero's danger ring: on a phone your own hero is drawn over foes, so it hides a small foe's swing wedge beside
    // it, and a raid boss's hits (RAID_BOSS) can take most of your health. The ring says "this lands on you" either way.
    {
      const me = w.heroData(0)?.player;
      const d = me && me.hp > 0 && (me.swallowT ?? 0) <= 0 ? dangerAt(me, w.enemies, tgs) : 0;
      dangerRing.visible = d > 0;
      if (d > 0) {
        dangerRing.position.set(cx, FLOOR + 0.034, cz);
        dangerRing.scale.setScalar(1 + 0.45 * (1 - d));
        dangerMat.opacity = 0.55 + 0.45 * d;
      }
    }

    // Planted glow: your ranged hero stands still (PLANT.settle) with a foe within 650 (the orbs' reach), so its shots are at full power.
    {
      const me = w.heroData(0)?.player, cls = w.heroes[0]?.cls ?? '';
      const age = me && me.hp > 0 && SIM.plantClasses.includes(cls) && w.state === 'running' && w.enemies.some((e) => e.alive && (e.x - me.x) ** 2 + (e.y - me.y) ** 2 < 650 * 650)
        ? (me.standT ?? 0) - SIM.plantSettle : -1;
      plantGlow.visible = age >= 0;
      if (age >= 0) {
        if (plantCls !== cls) { plantCls = cls; plantMat.color.set(RING[cls] ?? '#ffffff').multiplyScalar(1.3); }
        const pop = Math.max(0, 1 - age / 0.22);
        plantGlow.position.set(cx, FLOOR + 0.012, cz);
        plantGlow.scale.setScalar(1 + 0.9 * pop * pop);
        plantMat.opacity = Math.min(1, 0.85 + 0.15 * Math.sin(t * 5) + 0.3 * pop);
      }
    }

    // Tithe dishes (the Regent's gold soak circle, owner -5).
    let tdi = 0;
    for (const g of tgs) {
      if (!g.alive || g.kind !== 'soak' || g.owner !== -5) continue;
      const d = dish(tdi++), r = g.r * S, prog = Math.min(1, Math.max(0, g.t / Math.max(0.01, g.dur)));
      d.g.visible = true; d.g.position.set(g.x * S, FLOOR, g.y * S);
      d.g.children[0].scale.set(r, 1, r);
      d.stacks.forEach((c, k) => {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        c.position.set(Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 0.86);
        c.scale.set(1, 0.04 + (0.08 + 0.05 * (k % 3)) * prog * 2, 1);
      });
    }
    for (let i = tdi; i < dishes.length; i++) dishes[i].g.visible = false;

    // Decrees (the Flue).
    const ds = w.regentDecree ?? [];
    let di = 0;
    for (const d of ds) {
      const q = w.heroData(d.hero).player;
      const x = L(q.px, q.x) * S, z = L(q.py, q.y) * S;
      const o = decree(di++);
      o.ring.visible = o.crown.visible = true;
      o.ring.position.set(x, FLOOR + 0.035, z); o.ring.scale.setScalar(70 * S);
      o.crown.position.set(x, FLOOR + 1.35 + Math.sin(t * 4) * 0.04, z); o.crown.rotation.set(Math.PI, t * 2, 0);
    }
    for (let i = di; i < decrees.length; i++) { decrees[i].ring.visible = false; decrees[i].crown.visible = false; }

    // The Homeward Hammer (mirrors GameScene.homeDraw's timing: HOMEWARD.fall 1.8 s out, HOMEWARD.back 1.2 s home).
    const hb = w.bossVariant === 'home' && w.homeStage > 0 && w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
    hammer.visible = !!hb;
    if (hb) {
      const bx = L(hb.px, hb.x) * S, bz = L(hb.py, hb.y) * S, hx = w.homeX * S, hz = w.homeY * S;
      const yaw = Math.atan2(hz - bz, hx - bx);
      if (w.homeStage === 1) {
        const f = Math.min(1, Math.max(0, 1 - w.homeT / 1.8));
        const lift = Math.sin(Math.PI * f) * 150 * S * (1 - 0.3 * f);
        hammer.position.set(bx + (hx - bx) * f, FLOOR + 0.6 * (1 - f) + 0.2 + lift, bz + (hz - bz) * f);
        hammer.rotation.set(0, -yaw, -t * 14, 'YXZ');
        hamHeadMat.emissiveIntensity = 0.15;
      } else {
        const left = Math.max(0, w.homeT), pull = 1 - left / 1.2;
        if (left > 0.25) {
          // Head-down in the crater, rattling harder as it is called home, glowing hotter.
          const jig = Math.sin(t * (pull > 0.6 ? 40 : 18)) * (0.04 + 0.1 * pull);
          hammer.position.set(hx, FLOOR + 0.12, hz);
          hammer.rotation.set(0, -yaw, jig + 0.25 * pull, 'YXZ');
          hamHeadMat.emissiveIntensity = 0.1 + 0.9 * pull;
        } else {
          const f = 1 - left / 0.25;
          hammer.position.set(hx + (bx - hx) * f, FLOOR + 0.12 + 0.6 * f, hz + (bz - hz) * f);
          hammer.rotation.set(0, -yaw, t * 25, 'YXZ');
          hamHeadMat.emissiveIntensity = 1;
        }
      }
    }

    // Bolts, gems, drops, strikes, zones.
    let n = 0;
    for (const o of w.orbs) if (o.alive && n < 256) place(bolts, n++, L(o.px, o.x) * S, FLOOR + 0.55, L(o.py, o.y) * S, 1);
    bolts.count = n; bolts.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const g of w.gems) if (g.alive && n < 512) place(gems, n++, L(g.px, g.x) * S, FLOOR + 0.12 + Math.sin(t * 3 + g.x) * 0.03, L(g.py, g.y) * S, 1);
    gems.count = n; gems.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const d of w.drops) if (d.alive && n < 64) place(drops, n++, d.x * S, FLOOR + 0.25 + Math.sin(t * 2.5 + d.x) * 0.05, d.y * S, 1);
    drops.count = n; drops.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const s of w.strikes) if (s.alive && n < 128) place(strikes, n++, s.x * S, FLOOR + 0.04, s.y * S, Math.max(0.05, s.r * S));
    strikes.count = n; strikes.instanceMatrix.needsUpdate = true;
    n = 0;
    for (const z of w.zones) if (z.alive && n < 64) place(zones, n++, z.x * S, FLOOR + 0.015, z.y * S, z.r * S);
    zones.count = n; zones.instanceMatrix.needsUpdate = true;

    // Room life.
    for (const f of flick) f.l.intensity = f.base * (0.84 + 0.1 * Math.sin(t * 7 * f.speed + f.seed) + 0.06 * Math.sin(t * 17 * f.speed + f.seed * 2));
    flames.forEach((fl, i) => fl.scale.set(1, 0.85 + 0.25 * Math.abs(Math.sin(t * 9 + i * 1.7)), 1));
    for (const d of drift) { d.offset.x = (t * 0.012) % 1; d.offset.y = (t * 0.007) % 1; }
    // Batch 16 step 5zzm: with the hero's spot. Without it the Flue's stack never hid here (it did on the map), and stood over
    // the hero at the Furnace Regent.
    { const k = ROOM_R / (w.arenaR * S); const near = w.enemies.filter((q) => q.alive && q.def.rank === 'boss').map((q) => ({ x: q.x * S * k, z: q.y * S * k })); for (const f of life) f(t, cx * k, cz * k, near); }
    // Room units to world: the room is centred on the arena and scaled so ROOM_R is World.arenaR.
    for (const h of heard.splice(0)) if (sfx.length < 32) sfx.push({ kind: h.kind, x: (h.x * w.arenaR) / ROOM_R, y: (h.z * w.arenaR) / ROOM_R });
    glows.forEach((g, i) => g.color.copy(g.userData.base as THREE.Color).multiplyScalar(0.86 + 0.08 * Math.sin(t * 5 + i * 2.3) + 0.06 * Math.sin(t * 13 + i)));
    slag.update(w, t, dt);
    anvil.update(w, a, t);
    oskel.update(w, a);
    { const me = w.heroData(0).player, mk = km.update(w, t, me.x, me.y); if (kilnMouth && mk !== 1) kilnMouth.color.multiplyScalar(mk); }
    for (let i = 0; i < N; i++) {
      pos[i * 3 + 1] += vel[i] * dt; pos[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.25;
      if (pos[i * 3 + 1] > 6) spawn(i, cx, cz, false);
    }
    pgeo.attributes.position.needsUpdate = true;
    shardsUpdate();

    // The camera follows the hero like the 2D camera, at the handoff's angle; the sun's shadow box follows too.
    // GameScene's focus offset (phones: keep the boss clear of the ability buttons) moves the camera, not the lamp.
    const fo = A.focus?.();
    const look = v3.set(cx + (fo?.x ?? 0) * S, 0, cz - 0.9 + (fo?.y ?? 0) * S);
    // The Halls room zoom (GameScene, from engineering's camera rule): 1 is today's framing, above 1 shows more.
    const camDist = dist * (A.zoom?.() ?? 1);
    camera.position.copy(camDir).multiplyScalar(camDist).add(look);
    // The fog starts just past your hero, however far back the camera stands (the narrow lens stands it further back),
    // and never nearer than the handoff's 26.
    const fog = scene.fog as THREE.Fog; fog.near = Math.max(26, camDist + 3.5); fog.far = fog.near + 20;
    if (hm && halls) {
      const me = w.player;
      halls.update(hm, look.x, look.z, me.x, me.y, t);
      let nSl = 0;
      for (const z of sleepers) {
        const on = onMap && hm.packs[z.pack].state === 'asleep' && Math.abs(z.x - look.x) < 10 && z.z - look.z < 7 && look.z - z.z < 14;
        if (z.mesh) z.mesh.visible = on;
        if (!on) continue;
        // Asleep: standing still, breathing slowly.
        const br = 1 + 0.025 * Math.sin(t * 1.6 + z.ph);
        if (z.mesh) { z.mesh.scale.set(z.wd, z.ht * br, 1); z.mesh.position.set(z.x, FLOOR, z.z); }
        else { sleepPose.scale.set(z.wd, z.ht * br, 1); sleepPose.position.set(z.x, FLOOR, z.z); pushFoe(z.key!, 0, sleepPose, 0.22, 0, !saver); }
        sleepBlobs?.setMatrixAt(nSl, footM.compose(footP.set(z.x, FLOOR + 0.005, z.z), flatQ, footS.setScalar(z.wd * 0.55)));
        sleepRings?.setMatrixAt(nSl, footM.compose(footP.set(z.x, FLOOR + 0.031, z.z), flatQ, footS.setScalar(z.wd * 0.45)));
        nSl++;
      }
      for (const im of [sleepBlobs, sleepRings]) if (im) { im.count = nSl; im.instanceMatrix.needsUpdate = true; }
      // The two warm room lights stay two (a light switched on or off recompiles every material): on the map they move
      // to the back of the room the hero is in and just ahead of the hero; through the boss door, back home.
      if (onMap) {
        let best = hm.rooms[0], bd = Infinity, bi = 0;
        hm.rooms.forEach((r, i) => { const d = Math.hypot(me.x - r.x, me.y - r.y) - r.r; if (d < bd) { bd = d; best = r; bi = i; } });
        flick[0]?.l.position.set(best.x * S, 3, (best.y - best.r * 0.45) * S);
        flick[1]?.l.position.set(cx, 2.2, cz + 3.2);
        // The room's theme colours both lights, eased so walking through a doorway blends one room into the next; a
        // Bellows hall or Slag channel swells slowly (the quiet motion), never faster than a breath.
        const th = halls.theme(bi), ease = Math.min(1, 2.5 * (1 / 60));
        themeCol.set(th.light);
        const swell = th.swell > 0 ? 1 + 0.12 * Math.sin(t * 2 * Math.PI * th.swell) : 1;
        flick.slice(0, 2).forEach((f, k) => {
          // KILN_LIGHT: in the Kiln the light just ahead of the hero (flick[1]) is cool and dim; the warm one is the room's fire.
          const cool = kilnLook && k === 1;
          f.l.color.lerp(cool ? kilnFollow : themeCol, ease);
          f.base += (lightHomeBase[k] * (cool ? KILN_LIGHT.followK : th.lightK * swell) - f.base) * ease * 4;
        });
      } else flick.forEach((f, k) => { f.l.position.copy(lightHome[k]); f.l.color.copy(lightHomeCol[k]); f.base = lightHomeBase[k]; });
    }
    camera.lookAt(look);
    // Batch 16 step 5zzm: scenery in front of your hero opens a window over it.
    { const h = heroes[0];
      if (h?.mesh.visible && w.heroes.length) {
        const ht = nameTop(h);
        seeAt(0, camera, seeFeet.set(cx, FLOOR, cz), seeHead.set(cx, FLOOR + ht * tiltCos, cz - ht * tiltSin), Math.min(SELF_LIFT, dist * 0.5));
      } else seeAt(0, camera);
      // Batch 17 step 11k: and over the boss (its body only: what stands in front of the boss, not what it stands before).
      // Batch 16 step 5zzzzk: and over her other half (Cousin Fork's two flames), or in a room the foe your frame shows.
      const bi = w.enemies.findIndex((q) => q.alive && q.def.rank === 'boss');
      const two = bi >= 0 ? w.enemies.findIndex((q, k) => k > bi && q.alive && q.def.rank === 'boss') : A.framedFoe?.() ?? -1;
      ([[1, bi], [2, two]] as const).forEach(([n, k]) => {
        const bh = foeHeads[k];
        if (!bh || bh.at !== frameNo) { seeAt(n, camera); return; }
        const up = (bh.h - FLOOR) / tiltCos;
        seeAt(n, camera, seeFeet.set(bh.x, FLOOR, bh.z + up * tiltSin), seeHead.set(bh.x, bh.h, bh.z));
      });
      // Batch 18 row 10: and over the friends nearest your hero.
      seeNear.length = 0;
      for (let i = 1; i < w.heroes.length; i++) if (heroes[i]?.mesh.visible) seeNear.push(i);
      const from = (i: number) => { const p = w.heroData(i).player; return Math.hypot(p.x * S - cx, p.y * S - cz); };
      if (seeNear.length > SEE_FRIENDS) seeNear.sort((a, b) => from(a) - from(b));
      for (let k = 0; k < SEE_FRIENDS; k++) {
        if (k >= seeNear.length) { seeAt(3 + k, camera); continue; }
        const p = w.heroData(seeNear[k]).player, fx = L(p.px, p.x) * S, fz = L(p.py, p.y) * S, ht = nameTop(heroes[seeNear[k]]);
        seeAt(3 + k, camera, seeFeet.set(fx, FLOOR, fz), seeHead.set(fx, FLOOR + ht * tiltCos, fz - ht * tiltSin), SEE_FRIEND_LIFT, SEE_FRIEND_TALL);
      } }
    if (occ.visible) {
      // Sized and placed on the camera each frame (the zoom and the phone's shape change the view).
      const d = camDist * OCC.depth, hv = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), wv = hv * camera.aspect * 1.08, oh = hv * OCC.h;
      occFwd.set(0, 0, -1).applyQuaternion(camera.quaternion); occUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      occ.quaternion.copy(camera.quaternion); occ.scale.set(wv, oh, 1);
      occ.position.copy(camera.position).addScaledVector(occFwd, d).addScaledVector(occUp, -hv / 2 + oh / 2);
      // One tile of the strip is OCC.tile times as wide as it is tall; pinned to the world at this depth.
      const tw = oh * OCC.tile;
      occTex.repeat.x = wv / tw; occTex.offset.x = (camera.position.x - wv / 2) / tw;
    }
    key.position.set(cx - 7, 14, cz - 3); key.target.position.set(cx, 0, cz);
    lamp.position.set(cx, 2.4, cz + 0.6);
    if (fireOn && !saver) {
      // On the map the room's warm back light is its fire; in the boss room, the nearest kiln mouths and braziers.
      // The Coldmarrow, map and boss room alike: only the heroes' coals, each as warm as it still is.
      if (rid === 'coldmarrow') {
        let n = 0;
        for (let i = 0; i < w.heroes.length && n < FIRE.n; i++) {
          const p = w.heroData(i).player;
          if (p.hp <= 0 || !p.coal) continue;
          const f = coalPool[n++], fa = p.facing ?? 0;
          f.p.set(L(p.px, p.x) * S + Math.cos(fa) * COAL_LIGHT.ahead, COAL_LIGHT.y, L(p.py, p.y) * S + Math.sin(fa) * COAL_LIGHT.ahead);
          f.c.copy(coalBase).multiplyScalar(p.coal * (0.9 + 0.06 * Math.sin(t * 7 + i * 1.9) + 0.04 * Math.sin(t * 17 + i)));
        }
        setFires(coalPool.slice(0, n));
      } else if (onMap) {
        const f0 = flick[0];
        if (f0) { mapFire.p.copy(f0.l.position); mapFire.c.copy(f0.l.color).multiplyScalar(f0.l.intensity / (lightHomeBase[0] || 1)); }
        setFires(f0 ? [mapFire] : []);
      } else {
        fires.forEach((o, i) => {
          const f = firePool[i]; o.getWorldPosition(f.p);
          f.c.copy(f.base).multiplyScalar(0.84 + 0.1 * Math.sin(t * 9 + i * 1.7) + 0.06 * Math.sin(t * 19 + i * 3.1));
          f.d = (f.p.x - cx) ** 2 + (f.p.z - cz) ** 2;
        });
        setFires([...firePool].sort((p, q) => p.d - q.d));
      }
    }

    telFlush();
    batchesEnd();
    smearsLive = smears.draw(w.time);
    if (!draw) return;
    if (warmFor !== hallsOf) {
      const first = warmFor === undefined;
      warmFor = hallsOf;
      if (first && A.warmedAhead?.()) adopt();
      // Batch 12 step 7: nothing was warmed ahead (the player tapped straight through the wake screen): the first frame
      // builds only what it draws, and the rest is built in small pieces once the run has drawn for a while (warmLater).
      else if (first) warmLate = 0;
      else warm();
    }
    if (warmLate !== null && ++warmLate === WARM_LATE_FRAMES) void warmLater();
    const t0 = performance.now();
    if (composer && !saver) composer.render(); else renderer.render(scene, camera);
    times.push(performance.now() - t0); if (times.length > 60) times.shift();
  };

  return {
    frame,
    async prepare(pause: (long?: boolean) => Promise<void> = () => Promise.resolve()) {
      // Batch 8 step 2a, cold start fix 3a: the title's warm-up (api.ts prewarmHd2d), in pieces with a quiet moment
      // (`pause`) between them, so the wake screen answers its taps. Every material is built with three.js compileAsync
      // where it can be: where the browser compiles shaders off the main thread (KHR_parallel_shader_compile) the page
      // keeps running meanwhile. Only the shadow pass's and the bloom/tilt-shift passes' programs need a draw.
      warmKit();
      // Cold start fix 3d: the materials a few at a time (each piece ends after ~50 ms here), not the whole scene in one
      // block (0.4-0.6 s at 4x CPU), so a tap on the wake screen never waits long for one. compile(part, camera, scene)
      // takes the lights from the whole scene, so each part's programs are the ones the frame draws with.
      const compileAll = async () => {
        const parts: THREE.Object3D[] = [];
        scene.traverse((o) => { if ((o as THREE.Mesh).material) parts.push(o); });
        let since = performance.now();
        let wait: Promise<unknown>[] = [];
        for (const o of parts) {
          wait.push(shownAll(() => compileFor(() => renderer.compileAsync(o, camera, scene))));
          if (performance.now() - since > 50) { await Promise.all(wait); wait = []; await pause(); since = performance.now(); }
        }
        await Promise.all(wait);
      };
      await compileAll();
      // What the first frame makes (the map, the batches, the lights), drawn by nobody; then its materials. One block
      // (~0.4-0.6 s at 4x CPU): `pause(true)` lets the warm-up run it as a new line comes up on the wake screen (fix 3e).
      await pause(true);
      frame(0, false);
      await pause();
      await compileAll();
      await pause();
      // The textures' uploads, a few at a time (the first draw would do them all at once).
      const texs = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const ms = (o as THREE.Mesh).material;
        for (const mt of (Array.isArray(ms) ? ms : ms ? [ms] : [])) for (const t of materialTextures(mt)) texs.add(t);
      });
      let since = performance.now();
      for (const tx of texs) {
        renderer.initTexture(tx);
        if (performance.now() - since > 50) { await pause(); since = performance.now(); }
      }
      // The shadow pass, and the scene into the buffer it is drawn into (the shadow programs). One block too (fix 3e).
      await pause(true);
      shownAll(() => { warmShadow(); compileFor(() => renderer.render(scene, camera)); });
      if (composer && !saver) {
        await pause();
        // Bloom, tilt-shift and the output pass.
        shownAll(() => composer!.render());
      }
      renderer.info.reset();
    },
    destroy() {
      gone = true;
      // Frees this run's meshes and canvases; the renderer (and its compiled shaders) stays for the next run.
      const seen = new Set<object>();
      const free = (o: { dispose?: () => void } | null | undefined) => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } };
      const freeMat = (m: THREE.Material | null | undefined) => { if (m) { for (const t of materialTextures(m)) free(t); free(m); } };
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        free(m.geometry);
        for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as (THREE.Material | undefined)[]) {
          freeMat(mat);
        }
      });
      for (const c of coneTex.values()) free(c.t);
      for (const t of [telTex.hit, telTex.soak, telTex.bloom, fillTex.hit, fillTex.soak, fillTex.bloom]) free(t);
      // Cached frame materials not on screen now, every texture canvasTex made for this view, and the floor bridge.
      for (const m of [...foeMats.values(), ...flashMats.values()]) free(m);
      for (const t of made) free(t);
      if (madeTex === made) madeTex = null;
      if (bridge) free(bridge.tex);
      // The pillar and stone kits belong to the view, not the room on screen: freed even when the last room had none
      // (each run's unfreed stone post stayed in the shared renderer, Foundry 44 -> 50 over a 30-minute soak).
      // Their materials' textures too (batch 19 step 1b: one more left by a run whose last room had none on screen).
      for (const g of [pillarGeo, pillarLook?.geo, stoneGeo, coldStone?.geo, beehive, sootG]) free(g);
      for (const m of [pillarLook?.mat, stoneMat, coldStone?.mat, beehiveM, ...carryMats]) freeMat(m);
      // The composer frees only its own two targets: each pass (the bloom's mip chain) and each light's shadow map too.
      for (const ps of composer?.passes ?? []) ps.dispose();
      composer?.dispose();
      scene.traverse((o) => { const sh = (o as THREE.DirectionalLight).shadow; if (sh?.map) sh.dispose(); });
      renderer.renderLists.dispose();
      // The canvas is the shared renderer's: a later view may have moved it to its own host (the title's stand-in
      // view, freed after the run's view has drawn, api.ts prewarmHd2d), so it goes only while it is still this one's.
      if (cv.parentElement === host) cv.remove();
      shade.remove();
    },
    project(x, y) {
      const p = pv.set(x * S, FLOOR, y * S).project(camera);
      if (p.z > 1 || !W || !H) return null;
      return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
    },
    heroHead(i) {
      const f = heroHeads[i];
      if (!f || f.at !== frameNo || !W || !H) return null;
      const p = pv.set(f.x, f.h, f.z).project(camera);
      if (p.z > 1) return null;
      return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
    },
    heroPose(i) { return heroes[i]?.frame ?? ''; },
    foeBeside(i) {
      const me = coverNow.me, q = me && coverNow.foes.find((f) => f.i === i)?.box;
      return q ? { rx: (me.w + q.w * HERO_EDGE.bodyW) / 2 / S, ry: (me.h + q.h * HERO_EDGE.bodyH) / 2 / tiltSin / S } : null;
    },
    foeHead(i) {
      const f = foeHeads[i];
      if (!f || f.at !== frameNo || !W || !H) return null;
      const p = pv.set(f.x, f.h, f.z).project(camera);
      if (p.z > 1) return null;
      return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
    },
    sounds() {
      return sfx.splice(0);
    },
    heroPx,
    inspect: () => ({ scene, camera, cover: coverNow, hero: heroes[0]?.mesh }),
    shatter,
    trick: (ev) => { if (ev.id in TRICK_LOOKS) smears.trick(ev.id as TrickKind, ev.x * S, ev.y * S, ev.angle, ev.r * S, ev.echo); },
    draws() {
      // Draw breakdown tool (01 Dec 2026, docs/art/wrackline-draws): the first call hooks every object in the scene
      // (onAfterRender / onAfterShadow); later calls return what drew in the frames since the last call, per object
      // label, plus the rest (post passes). Only shot tools call it.
      const label = (o: THREE.Object3D) => {
        const parts: string[] = [];
        for (let p: THREE.Object3D | null = o; p && p !== scene; p = p.parent) parts.unshift(p.name || p.type);
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        const img = m && !Array.isArray(m) ? (m as THREE.MeshBasicMaterial).map?.image as { width: number; height: number } | undefined : undefined;
        const mat = m && !Array.isArray(m) ? (m.name || m.type) + (img ? `:${img.width}x${img.height}` : '') : '';
        const geo = (o as THREE.Mesh).geometry ? (o as THREE.Mesh).geometry.type : '';
        return `${parts.join('/')} [${geo} ${mat}]`;
      };
      const hooked = drawHook.hooked;
      scene.traverse((o) => {
        if (hooked.has(o) || !(o as THREE.Mesh).isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine && !(o as THREE.Sprite).isSprite) return;
        hooked.add(o);
        o.onAfterRender = () => { const k = label(o); drawHook.counts.set(k, (drawHook.counts.get(k) ?? 0) + 1); };
        o.onAfterShadow = () => { const k = 'SHADOW ' + label(o); drawHook.counts.set(k, (drawHook.counts.get(k) ?? 0) + 1); };
      });
      const frames = Math.max(1, frameNo - drawHook.from);
      const list = [...drawHook.counts].map(([name, n]) => ({ name, n: +(n / frames).toFixed(2) })).sort((x, y) => y.n - x.n);
      drawHook.counts.clear(); drawHook.from = frameNo;
      return { calls: renderer.info.render.calls, list };
    },
    lighten() {
      if (saver) return;
      saver = true;
      rimU.rimK.value.set(0, 0);
      lamp.intensity = 0;
      setFires([]);
      occ.visible = false;
      pgeo.setDrawRange(0, N / 2);
      // Shadows stop without a shader rebuild (turning shadowMap.enabled or the key light's castShadow off would link
      // every lit material again mid-run): nothing casts, one last update clears the map, and it isn't drawn again.
      scene.traverse((o) => { o.castShadow = false; });
      renderer.shadowMap.needsUpdate = true;
      renderer.shadowMap.autoUpdate = false;
      pr = 1;
      renderer.setPixelRatio(pr);
      W = 0; resize();
      times.length = 0;
    },
    stats() {
      const ms = times.length ? times.reduce((x, y) => x + y, 0) / times.length : 0;
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0, ms: +ms.toFixed(2), fx: fx && !saver, light: saver, pixelRatio: pr, attacks, foeAttacks, smears: smearsLive, heroPx: heroPx(), warming: warmLate !== null };
    },
  };
}
