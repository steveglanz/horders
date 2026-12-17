/**
 * Original art, drawn in code. Nothing here is borrowed; every texture can be
 * swapped for painted art later by loading an image with the same key.
 *
 * Characters are drawn at SPRITE_RES times their world size so they stay crisp
 * when the camera zooms in on big screens, and each one is a short sprite sheet
 * (frames '0'..'n-1') for its walk or idle cycle. Soft glows stay at 1x.
 */
import { REGLAZE, glazeCanvas } from './reglaze';
import Phaser from 'phaser';
import { BOT_GLYPH } from './icons';
import { drawPing, PING_ICON, type PingKind } from './botpings';
import { FLAT, flatMake, flatSheet } from './flatart';

export const SPRITE_RES = 2;

type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx, s: number) => void;
type FrameDraw = (ctx: Ctx, s: number, f: number) => void;

/** Frame counts for animated sheets, as drawn. */
const FRAME_COUNTS: Record<string, number> = {};
/** Frame counts for animated sheets, read by the scene; reading a queued sheet's count draws it first. */
export const FRAMES: Record<string, number> = new Proxy(FRAME_COUNTS, {
  get: (t, k) => { if (typeof k === 'string' && pending.has(k)) buildTexture(k); return t[k as string]; },
  has: (t, k) => { if (typeof k === 'string' && pending.has(k)) buildTexture(k); return k in t; },
});

/**
 * Batch 8 step 2 (cold start): buildTextures only queues the code-drawn textures (make/sheet/reglazeSheet), in order.
 * Batch 9 step 3: each one is drawn the first time anything asks the texture manager for its key (exists, get,
 * getFrame, or FRAMES), so before the first Delve only what the coming delve and its 3D warm-up use is drawn (a fresh
 * save: the opening's Kiln). The rest draws in idle slices once the first delve is on screen (pumpTextures).
 */
type Job = { key: string; fn: () => void };
let queueing: Job[] | null = null;
let queue: Job[] = [];
let queueAt = 0;
let started = false;
/** Queued, not yet drawn: key -> its drawing. The first job queued for a key wins, as createCanvas refuses a used key. */
const pending = new Map<string, () => void>();
const job = (key: string, fn: () => void): void => { if (queueing) queueing.push({ key, fn }); else fn(); };

/** Draws one queued texture now, timed as a "textures" User Timing measure (tools/coldstart.cjs splits on it). */
function buildTexture(key: string): void {
  const fn = pending.get(key);
  if (!fn) return;
  pending.delete(key);
  const t0 = performance.now();
  try { fn(); } finally {
    performance.measure?.('textures', { start: t0 });
    performance.clearMeasures?.('textures');
  }
}

/** The texture manager draws a queued key the first time it is asked for it (its own createCanvas sees it unqueued). */
function drawOnAsk(tm: Phaser.Textures.TextureManager): void {
  const exists = tm.exists.bind(tm), get = tm.get.bind(tm), getFrame = tm.getFrame.bind(tm);
  tm.exists = (key: string) => { if (pending.has(key)) buildTexture(key); return exists(key); };
  tm.get = (key: string | Phaser.Textures.Texture) => { if (typeof key === 'string' && pending.has(key)) buildTexture(key); return get(key); };
  tm.getFrame = (key: string, frame?: string | number) => { if (pending.has(key)) buildTexture(key); return getFrame(key, frame); };
}

function make(scene: Phaser.Scene, key: string, size: number, draw: Draw): void {
  job(key, () => {
    const tex = scene.textures.createCanvas(key, size, size);
    if (!tex) return;
    // ?flat=1 (QA debug view, client/flatart.ts): a flat shape instead of the art.
    if (FLAT) flatMake(tex.getContext(), key, size);
    else draw(tex.getContext(), size);
    tex.refresh();
  });
}

/** A row of `frames` hi-res frames of logical size `s`, drawn in logical units. */
function sheet(scene: Phaser.Scene, key: string, s: number, frames: number, draw: FrameDraw): void {
  job(key, () => {
    const px = s * SPRITE_RES;
    const tex = scene.textures.createCanvas(key, px * frames, px);
    if (!tex) return;
    const ctx = tex.getContext();
    for (let f = 0; f < frames; f++) {
      ctx.save();
      ctx.translate(f * px, 0);
      ctx.scale(SPRITE_RES, SPRITE_RES);
      ctx.beginPath();
      ctx.rect(0, 0, s, s);
      ctx.clip();
      if (FLAT) flatSheet(ctx, key, s);
      else draw(ctx, s, f);
      ctx.restore();
      tex.add(String(f), 0, f * px, 0, px, px);
    }
    tex.refresh();
    FRAME_COUNTS[key] = frames;
  });
}

/** A copy of sheet `from`, frame for frame, re-glazed (client/reglaze.ts). */
function reglazeSheet(scene: Phaser.Scene, key: string, from: string, colour: string): void {
  job(key, () => {
    if (!scene.textures.exists(from)) return;
    const src = scene.textures.get(from).getSourceImage() as HTMLCanvasElement;
    const glazed = glazeCanvas(src, colour);
    const tex = scene.textures.createCanvas(key, glazed.width, glazed.height);
    if (!tex) return;
    tex.getContext().drawImage(glazed, 0, 0);
    const n = FRAME_COUNTS[from] ?? 1, px = glazed.width / n;
    for (let f = 0; f < n; f++) tex.add(String(f), 0, f * px, 0, px, glazed.height);
    tex.refresh();
    FRAME_COUNTS[key] = n;
  });
}

/** Queues every texture (drawing nothing yet but the few built straight away); once per game. */
export function startTextures(scene: Phaser.Scene): void {
  if (started) return;
  started = true;
  queueing = [];
  try {
    buildTextures(scene);
  } finally {
    queue = queueing.filter((j) => !pending.has(j.key) && (pending.set(j.key, j.fn), true));
    queueing = null;
    drawOnAsk(scene.textures);
  }
}

/** Draws queued textures not yet asked for, for about `ms` milliseconds; true once all are drawn. */
export function pumpTextures(ms: number): boolean {
  const t0 = performance.now();
  while (queueAt < queue.length && performance.now() - t0 < ms) buildTexture(queue[queueAt++].key);
  return queueAt >= queue.length;
}

/** How many queued textures are drawn so far, of how many (tools and tests). */
export function texturesDrawn(): { drawn: number; queued: number } {
  return { drawn: queue.length - pending.size, queued: queue.length };
}

let pumping = false;
/**
 * GameScene before each run: the list is queued (drawn on ask). After the first, the rest start drawing in the
 * browser's idle time only (no timeout), so a busy frame never waits on a texture nobody has asked for yet.
 */
export function finishTextures(scene: Phaser.Scene): void {
  startTextures(scene);
  if (pumping) return;
  pumping = true;
  const idle = (window as Window & { requestIdleCallback?: (cb: (d: { timeRemaining(): number }) => void) => number }).requestIdleCallback;
  const slice = (ms: number) => { if (!pumpTextures(ms)) next(); };
  const next = (): void => { if (idle) idle((d) => slice(Math.max(4, d.timeRemaining() - 2))); else setTimeout(() => slice(8), 250); };
  next();
}

function glow(ctx: Ctx, s: number, inner: string, outer: string, core = 0.15): void {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(core, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
}

// ------------------------------------------------------------------ helpers

const INK = 'rgba(12,5,6,0.92)';

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

/** Fill the current path with a top-lit gradient and a dark outline. */
function shade(ctx: Ctx, top: string, bottom: string, y0: number, y1: number, line = 1.4): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function eyes(ctx: Ctx, pts: [number, number][], r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 3;
  for (const [x, y] of pts) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8e0';
  ctx.shadowBlur = 0;
  for (const [x, y] of pts) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Glowing lava cracks: a jagged polyline with a soft halo. */
function cracks(ctx: Ctx, lines: [number, number][][], color: string, w = 1): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 4;
  ctx.lineWidth = w;
  for (const l of lines) {
    ctx.beginPath();
    l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
}

function limb(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, color: string): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

function softGlow(ctx: Ctx, x: number, y: number, r: number, color: string, a = 1): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// ------------------------------------------------------------------ characters

/** The Emberwright: a hooded pyromancer with an ember-tipped staff. Faces right. */
function drawPlayer(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const sway = [-1.6, 0, 1.6, 0][f];
  const step = [1, 0, -1, 0][f];
  // Feet peeking under the robe.
  ctx.fillStyle = '#1a0f14';
  ell(ctx, 20 + step * 2, 43.5, 3, 1.6); ctx.fill();
  ell(ctx, 28 - step * 2, 43.5, 3, 1.6); ctx.fill();
  // Staff, held forward.
  limb(ctx, 35, 14 + bob, 32, 45, 2.2, '#6b4426');
  softGlow(ctx, 35.5, 11 + bob, 9, 'rgba(255,170,70,0.9)');
  ctx.save();
  ctx.translate(35.5, 11 + bob);
  ctx.beginPath();
  ctx.moveTo(0, -4.5); ctx.lineTo(2.6, 0); ctx.lineTo(0, 4); ctx.lineTo(-2.6, 0); ctx.closePath();
  ctx.fillStyle = '#ffe9a8'; ctx.fill();
  ctx.lineWidth = 0.8; ctx.strokeStyle = '#a8461a'; ctx.stroke();
  ctx.restore();
  // Robe.
  ctx.beginPath();
  ctx.moveTo(18, 19 + bob);
  ctx.quadraticCurveTo(24, 16 + bob, 30, 19 + bob);
  ctx.lineTo(36 + sway, 42);
  ctx.quadraticCurveTo(24 + sway * 0.5, 45, 12 + sway, 42);
  ctx.closePath();
  shade(ctx, '#55306a', '#22122c', 18, 44);
  // Ember trim along the hem and a sash.
  ctx.save();
  ctx.strokeStyle = '#ff9a3d';
  ctx.shadowColor = '#ff7a2f';
  ctx.shadowBlur = 3;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(13 + sway, 40.8);
  ctx.quadraticCurveTo(24 + sway * 0.5, 43.6, 35 + sway, 40.8);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#c4552a';
  ctx.fillRect(18.5, 29 + bob, 12, 2.2);
  // Ember core on the chest.
  softGlow(ctx, 24.5, 25 + bob, 6, 'rgba(255,200,110,0.95)');
  // Arm reaching to the staff.
  limb(ctx, 27, 23 + bob, 33, 27 + bob, 3.6, '#43264f');
  ctx.fillStyle = '#e2b48a';
  ell(ctx, 33.5, 27 + bob, 1.8, 1.8); ctx.fill();
  // Hood with a swept-back point.
  ctx.beginPath();
  ctx.moveTo(15, 9 + bob);
  ctx.quadraticCurveTo(22, 4 + bob, 28, 8 + bob);
  ctx.quadraticCurveTo(33, 13 + bob, 31, 20 + bob);
  ctx.quadraticCurveTo(24, 23 + bob, 18, 20 + bob);
  ctx.quadraticCurveTo(15, 15 + bob, 15, 9 + bob);
  ctx.closePath();
  shade(ctx, '#6a3c80', '#341c40', 4, 22);
  // Face in shadow, with ember eyes.
  ell(ctx, 26.5, 15 + bob, 3.8, 4.2); ctx.fillStyle = '#0c0509'; ctx.fill();
  eyes(ctx, [[25.6, 14.8 + bob], [28.4, 14.8 + bob]], 0.9, '#ffcf70');
}

/** The Duskblade: a cloaked skirmisher with twin curved blades. Faces right. */
function drawDuskblade(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const step = [1.5, 0, -1.5, 0][f];
  const flap = [0, 1.5, 3, 1.5][f];
  ctx.fillStyle = '#120c18';
  ell(ctx, 20 + step * 2, 43.5, 3, 1.6); ctx.fill();
  ell(ctx, 28 - step * 2, 43.5, 3, 1.6); ctx.fill();
  // Back blade, held low.
  ctx.save();
  ctx.translate(15, 29 + bob);
  ctx.rotate(2.5);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.quadraticCurveTo(7, -3, 15, -1); ctx.quadraticCurveTo(7, 1, 0, 1.6); ctx.closePath();
  shade(ctx, '#f4ecff', '#8a7aa8', -3, 2, 0.8);
  ctx.restore();
  // Cloak streaming behind.
  ctx.beginPath();
  ctx.moveTo(19, 18 + bob);
  ctx.quadraticCurveTo(10 - flap, 28, 9 - flap, 41);
  ctx.quadraticCurveTo(18, 43, 24, 40);
  ctx.lineTo(30, 20 + bob);
  ctx.closePath();
  shade(ctx, '#3a2456', '#140c20', 18, 42);
  // Body: a lean leather tunic.
  ctx.beginPath();
  ctx.moveTo(19, 19 + bob);
  ctx.quadraticCurveTo(25, 17 + bob, 30, 20 + bob);
  ctx.lineTo(32, 38);
  ctx.quadraticCurveTo(25, 41, 18, 38);
  ctx.closePath();
  shade(ctx, '#3b2a4a', '#1a1222', 18, 40);
  ctx.fillStyle = '#e0465a';
  ctx.fillRect(18.5, 29 + bob, 13, 1.8);
  // Front arm and blade, raised to strike.
  limb(ctx, 27, 23 + bob, 33, 26 + bob, 3.2, '#2c1f3a');
  ctx.save();
  ctx.translate(34, 26 + bob);
  ctx.rotate(-0.9);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -3.5, 17, -1); ctx.quadraticCurveTo(8, 1.2, 0, 1.8); ctx.closePath();
  shade(ctx, '#ffffff', '#9c8cc0', -3.5, 2, 0.8);
  ctx.restore();
  softGlow(ctx, 41, 16 + bob, 5, 'rgba(200,170,255,0.6)');
  // Hood and mask.
  ctx.beginPath();
  ctx.moveTo(17, 9 + bob);
  ctx.quadraticCurveTo(23, 4 + bob, 29, 8 + bob);
  ctx.quadraticCurveTo(32, 13 + bob, 30, 19 + bob);
  ctx.quadraticCurveTo(24, 22 + bob, 19, 19 + bob);
  ctx.quadraticCurveTo(16, 14 + bob, 17, 9 + bob);
  ctx.closePath();
  shade(ctx, '#4b3268', '#22163a', 4, 21);
  ell(ctx, 26.5, 14.5 + bob, 3.6, 3.4); ctx.fillStyle = '#0b0710'; ctx.fill();
  ctx.fillStyle = '#2a1d38';
  ctx.fillRect(22.5, 16 + bob, 8, 3);
  eyes(ctx, [[25.6, 14 + bob], [28.4, 14 + bob]], 0.85, '#e0465a');
}

/** Ashling: a small hunched imp of cinders: swept-back horns, a wide fanged grin, and long clawed arms reaching ahead. */
function drawAshling(ctx: Ctx, _s: number, f: number): void {
  const hop = [0, -1.5, -2, -0.6][f];
  const leg = [1, 0, -1, 0][f];
  // Bent, digitigrade legs.
  limb(ctx, 8, 16 + hop, 6 - leg, 21.5, 1.6, '#2c242f');
  limb(ctx, 12, 17 + hop, 13 + leg, 21.5, 1.6, '#2c242f');
  // Back arm, trailing.
  limb(ctx, 8, 13 + hop, 4, 17 + hop + leg, 1.3, '#2a222d');
  // Body: a hunched, pointed back.
  ctx.beginPath();
  ctx.moveTo(5, 16 + hop);
  ctx.quadraticCurveTo(5, 8 + hop, 11, 8.5 + hop);
  ctx.quadraticCurveTo(16, 10 + hop, 15.5, 15 + hop);
  ctx.quadraticCurveTo(11, 19 + hop, 5, 16 + hop);
  ctx.closePath();
  shade(ctx, '#7a6a80', '#2e2632', 8, 19, 1.1);
  // Head thrust forward, horns swept back.
  ctx.fillStyle = '#1d161f';
  ctx.beginPath(); ctx.moveTo(13, 8.5 + hop); ctx.quadraticCurveTo(9, 6 + hop, 7, 2.5 + hop); ctx.quadraticCurveTo(11.5, 5 + hop, 15, 7.5 + hop); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, 8 + hop); ctx.quadraticCurveTo(14.5, 4.5 + hop, 12.5, 2 + hop); ctx.quadraticCurveTo(17, 4.5 + hop, 18, 8 + hop); ctx.fill();
  ell(ctx, 17, 11 + hop, 4, 3.2);
  shade(ctx, '#857489', '#332a37', 8, 14, 1.1);
  // A wide grin full of teeth.
  ctx.fillStyle = '#16070a';
  ctx.beginPath(); ctx.moveTo(15, 12.2 + hop); ctx.lineTo(21, 11.4 + hop); ctx.lineTo(19.5, 13.8 + hop); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e8d8';
  for (const x of [16.5, 18.2, 19.9]) { ctx.beginPath(); ctx.moveTo(x - 0.5, 12.1 + hop - (x - 16) * 0.12); ctx.lineTo(x, 13.4 + hop); ctx.lineTo(x + 0.5, 12 + hop - (x - 16) * 0.12); ctx.fill(); }
  // Front arm, long, its claws reaching ahead.
  limb(ctx, 14, 14 + hop, 20.5, 16 + hop - leg, 1.4, '#3a3040');
  ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 0.7;
  for (const d of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(20.5, 16 + hop - leg); ctx.lineTo(22.6, 16 + hop - leg + d * 1.2 + 0.6); ctx.stroke(); }
  cracks(ctx, [[[7, 11 + hop], [9, 13.5 + hop], [8, 16 + hop]]], '#ff7a3c', 0.8);
  // Slanted eyes under a hard brow.
  ctx.save(); ctx.fillStyle = '#ff5a3c'; ctx.shadowColor = '#ff5a3c'; ctx.shadowBlur = 3;
  for (const x of [16.4, 19]) { ctx.beginPath(); ctx.moveTo(x - 1.1, 9.4 + hop); ctx.lineTo(x + 1.2, 9.9 + hop); ctx.lineTo(x - 0.7, 10.8 + hop); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/** Angry slit eyes: a glowing sliver per eye, its brow edge sloping down toward the front (the art faces right). */
function slitEyes(ctx: Ctx, pts: [number, number][], k: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 3 * k;
  for (const [x, y] of pts) {
    ctx.beginPath();
    ctx.moveTo(x - 1.2 * k, y - 0.7 * k);
    ctx.lineTo(x + 1.3 * k, y);
    ctx.lineTo(x - 0.7 * k, y + 0.8 * k);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Spikes or horns: each is a base (x1,y1)-(x2,y2) and a tip (tx,ty), shaded hi at the tip to lo at the base. */
function spikes(ctx: Ctx, list: [number, number, number, number, number, number][], hi: string, lo: string, line = 1.2): void {
  for (const [x1, y1, x2, y2, tx, ty] of list) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(tx, ty); ctx.lineTo(x2, y2); ctx.closePath();
    shade(ctx, hi, lo, Math.min(ty, y1, y2), Math.max(ty, y1, y2), line);
  }
}

/** A row of n pale fangs along y from x0 to x1, pointing down (len > 0) or up (len < 0). */
function fangRow(ctx: Ctx, x0: number, x1: number, y: number, n: number, len: number, color = '#efe4cc'): void {
  const w = (x1 - x0) / n;
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = INK; ctx.lineWidth = 0.7;
  for (let k = 0; k < n; k++) {
    const x = x0 + k * w;
    const l = len * (k % 2 ? 0.7 : 1);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y + l); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** Slagling (the raid): a squat slag beast, its cooling crust split into spikes over a bright molten maw full of black teeth. */
function drawSlagling(ctx: Ctx, _s: number, f: number): void {
  const sq = [0, 0.8, 0, -0.6][f];
  const drip = [0, 1, 2, 1][f];
  const gape = [0, 0.6, 1, 0.4][f];
  softGlow(ctx, 13, 17, 11, 'rgba(255,120,40,0.55)');
  // A molten puddle under it.
  ell(ctx, 13, 22.5, 8 + sq, 2);
  ctx.fillStyle = 'rgba(255,120,40,0.7)';
  ctx.fill();
  // Stubby clawed forefoot.
  limb(ctx, 18, 19 + sq * 0.5, 21.5, 22, 1.8, '#3a2e2c');
  ctx.strokeStyle = '#e8dcc8'; ctx.lineWidth = 0.6;
  for (const d of [-0.8, 0.4]) { ctx.beginPath(); ctx.moveTo(21.5, 22); ctx.lineTo(23.2, 22 + d); ctx.stroke(); }
  // The body: a hunched mound with a ridge of crust spikes down its back.
  ctx.beginPath();
  ctx.moveTo(3.5 - sq, 22);
  ctx.quadraticCurveTo(2.5 - sq, 15 + sq, 5, 12 + sq);
  ctx.lineTo(4.5, 8.5 + sq);
  ctx.lineTo(7.5, 10 + sq);
  ctx.lineTo(8.5, 5.5 + sq);
  ctx.lineTo(11, 8.5 + sq);
  ctx.lineTo(13.5, 4.5 + sq);
  ctx.lineTo(15, 8.5 + sq);
  ctx.quadraticCurveTo(21 + sq, 9.5 + sq, 22.5 + sq, 14 + sq);
  ctx.quadraticCurveTo(23.5 + sq, 18, 21.5 + sq, 22);
  ctx.closePath();
  shade(ctx, '#5a4a48', '#1e1614', 6, 22, 1.2);
  // The molten maw: a wide jagged gash at the front, the core blazing inside.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(10, 15.5 + sq * 0.4);
  ctx.quadraticCurveTo(16, 13.5 + sq * 0.4, 22.5 + sq, 14.5 + sq * 0.4);
  ctx.quadraticCurveTo(21 + sq, 19 + gape, 16, 19.5 + gape);
  ctx.quadraticCurveTo(11.5, 19 + gape, 10, 15.5 + sq * 0.4);
  ctx.closePath();
  const core = ctx.createRadialGradient(16, 17, 0, 16, 17, 6);
  core.addColorStop(0, '#fff2b0');
  core.addColorStop(0.5, '#ffb347');
  core.addColorStop(1, '#ff6a1f');
  ctx.fillStyle = core;
  ctx.shadowColor = '#ff8a3c';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.restore();
  // Black slag teeth, top and bottom.
  ctx.fillStyle = '#1a1210';
  for (const x of [12, 14.5, 17, 19.5]) {
    const t = 14.6 + sq * 0.4 - (x - 12) * 0.05;
    ctx.beginPath(); ctx.moveTo(x - 0.9, t); ctx.lineTo(x, t + 2.2); ctx.lineTo(x + 0.9, t); ctx.fill();
  }
  for (const x of [13.2, 15.8, 18.4]) {
    const b = 19.3 + gape;
    ctx.beginPath(); ctx.moveTo(x - 0.8, b); ctx.lineTo(x, b - 1.8); ctx.lineTo(x + 0.8, b); ctx.fill();
  }
  cracks(ctx, [[[6, 13 + sq], [7.5, 15.5 + sq], [6.5, 18.5]], [[9, 9.5 + sq], [10.5, 11.5 + sq], [12.5, 10 + sq]]], '#ff8a3c', 0.9);
  // A drip falling from the jaw.
  ell(ctx, 21 + sq, 19 + drip * 1.2, 1, 1.4 + drip * 0.3);
  ctx.fillStyle = '#ff9a3c';
  ctx.fill();
  // A heavy crust brow over slit eyes.
  ctx.fillStyle = '#2a201e';
  ctx.beginPath(); ctx.moveTo(13, 10 + sq); ctx.lineTo(21.5, 11.6 + sq); ctx.lineTo(13.5, 11.8 + sq); ctx.closePath(); ctx.fill();
  slitEyes(ctx, [[15.2, 12.4 + sq], [19.2, 13 + sq]], 1, '#ffe08a');
}

/** Cinderhound: a lean, smouldering hound in side view: head low, jaws open on its fangs, hackles of cinder spikes. */
function drawHound(ctx: Ctx, _s: number, f: number): void {
  const a = [0.5, 0.15, -0.5, -0.15][f];
  const bob = [0, -0.8, 0, -0.8][f];
  const legs: [number, number][] = [[10, a], [13, -a], [22, -a], [25, a]];
  for (const [x, k] of legs) limb(ctx, x, 21 + bob, x + Math.sin(k) * 5, 29, 2, '#38190f');
  // Flame tail, low and straight out behind.
  ctx.save();
  ctx.strokeStyle = '#5a2a18'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(9, 18 + bob); ctx.quadraticCurveTo(4, 17 + bob, 2.5, 13 + bob - a * 2); ctx.stroke();
  ctx.restore();
  softGlow(ctx, 2.5, 13 + bob - a * 2, 3.6, 'rgba(255,190,80,0.95)');
  // Hackles: a ridge of cinder spikes along the spine, highest at the shoulders.
  for (const [x, h] of [[12, 3], [15, 4], [18, 5], [21, 5.5], [24, 4.5]] as [number, number][]) {
    ctx.beginPath(); ctx.moveTo(x - 1.6, 15 + bob); ctx.lineTo(x + 0.6, 15 + bob - h); ctx.lineTo(x + 1.6, 15 + bob); ctx.closePath();
    shade(ctx, '#ff9a4a', '#5a2414', 15 - h, 15, 0.9);
  }
  // Body: lean, with a tucked belly.
  ctx.beginPath();
  ctx.moveTo(8, 18 + bob);
  ctx.quadraticCurveTo(14, 13 + bob, 25, 14 + bob);
  ctx.quadraticCurveTo(29, 17 + bob, 26, 22 + bob);
  ctx.quadraticCurveTo(19, 21 + bob, 15, 23 + bob);
  ctx.quadraticCurveTo(9, 23 + bob, 8, 18 + bob);
  ctx.closePath();
  shade(ctx, '#a4502c', '#3a170d', 13, 24);
  // Head held low, a long snout, jaws gaping.
  ell(ctx, 27.5, 17.5 + bob, 5, 4.2);
  shade(ctx, '#b0582f', '#41190e', 13, 22);
  ctx.beginPath(); ctx.moveTo(28, 14.6 + bob); ctx.lineTo(35.6, 16.4 + bob); ctx.lineTo(35, 18 + bob); ctx.lineTo(29, 18.6 + bob); ctx.closePath();
  shade(ctx, '#a85430', '#3a170d', 14, 19, 1);
  ctx.beginPath(); ctx.moveTo(28.5, 20.2 + bob); ctx.lineTo(34.4, 23.4 + bob); ctx.lineTo(33.4, 24.4 + bob); ctx.lineTo(28, 22.2 + bob); ctx.closePath();
  shade(ctx, '#8a3e20', '#341509', 20, 24, 1);
  ctx.fillStyle = '#1c0604';
  ctx.beginPath(); ctx.moveTo(29, 18.6 + bob); ctx.lineTo(35, 18 + bob); ctx.lineTo(34.4, 23.4 + bob); ctx.lineTo(28.5, 20.2 + bob); ctx.closePath(); ctx.fill();
  softGlow(ctx, 31.5, 20 + bob, 2.4, 'rgba(255,170,60,0.85)');
  ctx.fillStyle = '#f4ead8';
  for (const x of [30.4, 32.2, 34]) { ctx.beginPath(); ctx.moveTo(x - 0.55, 18.5 + bob - (x - 30) * 0.1); ctx.lineTo(x, 20.4 + bob); ctx.lineTo(x + 0.55, 18.4 + bob - (x - 30) * 0.1); ctx.fill(); }
  for (const x of [30, 32.6]) { ctx.beginPath(); ctx.moveTo(x - 0.5, 21 + bob + (x - 30) * 0.5); ctx.lineTo(x + 0.2, 19.4 + bob + (x - 30) * 0.4); ctx.lineTo(x + 0.7, 21.1 + bob + (x - 30) * 0.5); ctx.fill(); }
  // Ears pinned back.
  ctx.fillStyle = '#2c1209';
  ctx.beginPath(); ctx.moveTo(25.5, 15.5 + bob); ctx.lineTo(22.5, 12 + bob); ctx.lineTo(27.5, 14.6 + bob); ctx.fill();
  cracks(ctx, [[[10, 18 + bob], [14, 16.5 + bob], [19, 17 + bob], [24, 16 + bob]]], '#ffb347', 1);
  ctx.save(); ctx.fillStyle = '#ffd23c'; ctx.shadowColor = '#ffd23c'; ctx.shadowBlur = 3;
  ctx.beginPath(); ctx.moveTo(28, 15.4 + bob); ctx.lineTo(31.2, 16 + bob); ctx.lineTo(28.4, 17 + bob); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * V5 (variety) Ember Spitter: a squat ranged lump that keeps its distance and lobs fire. Its swollen throat sac glows
 * and fills over the frames, and a row of glowing vent spines smoke on its back, so it reads as "this one spits" at a
 * glance and never as a melee hound. Faces right.
 */
function drawSpitter(ctx: Ctx, _s: number, f: number): void {
  const puff = [0, 0.8, 1.6, 0.8][f];
  const bob = [0, -0.6, 0, -0.6][f];
  // Stubby legs.
  for (const [x, k] of [[10, 1], [15, -1], [23, 1], [28, -1]] as [number, number][]) limb(ctx, x, 30 + bob, x + k, 36, 2.6, '#3a150c');
  // Vent spines on the back, each with a wisp of glow.
  for (const [x, h] of [[10, 6], [14.5, 9], [19, 10], [23.5, 7]] as [number, number][]) {
    ctx.beginPath(); ctx.moveTo(x - 2.2, 22 + bob); ctx.lineTo(x - 1, 21 + bob - h); ctx.lineTo(x + 2.2, 22 + bob); ctx.closePath();
    shade(ctx, '#ff9a4a', '#2a120a', 21 - h, 22, 1);
    softGlow(ctx, x - 1, 21 + bob - h, 2.4 + puff * 0.4, 'rgba(255,170,70,0.9)');
  }
  // The body: a round, charred lump.
  ell(ctx, 19, 27 + bob, 12, 8.5);
  shade(ctx, '#9a3a1e', '#2e0f07', 19, 35, 1.4);
  cracks(ctx, [[[10, 23 + bob], [12, 27 + bob], [10.5, 31 + bob]], [[16, 22 + bob], [17.5, 26 + bob], [16.5, 29 + bob]], [[21.5, 23 + bob], [22.5, 28 + bob]]], '#ff9a3a', 1);
  // The head, low and wide, with a broad mouth.
  ell(ctx, 30, 25 + bob, 6.5, 5);
  shade(ctx, '#a8442a', '#36120a', 20, 30, 1.3);
  // An open mouth with fire at the back of it.
  ctx.beginPath(); ctx.moveTo(29, 26 + bob); ctx.lineTo(37.5, 23.5 + bob); ctx.lineTo(36.5, 28 + bob); ctx.closePath();
  ctx.fillStyle = '#2a0a04'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  softGlow(ctx, 33, 26 + bob, 2.6 + puff * 0.6, 'rgba(255,200,90,0.95)');
  // Hooked fangs round the mouth.
  ctx.fillStyle = '#f4ead8';
  for (const [x, y, d] of [[31.5, 25.4, 1], [34, 24.6, 1], [36.5, 23.9, 1], [32.5, 27.6, -1], [35.5, 27.6, -1]] as [number, number, number][]) {
    ctx.beginPath(); ctx.moveTo(x - 0.7, y + bob); ctx.lineTo(x + 0.1, y + bob + d * 2); ctx.lineTo(x + 0.7, y + bob); ctx.closePath(); ctx.fill();
  }
  // The throat sac, filling with fire.
  softGlow(ctx, 29, 30 + bob, 6 + puff * 1.5, 'rgba(255,150,50,0.75)');
  ell(ctx, 29, 30 + bob, 3.6 + puff * 0.7, 2.8 + puff * 0.6);
  shade(ctx, '#ffe08a', '#ff6a1e', 27, 33 + puff, 1);
  // Slit eyes under a ridge of brow.
  ctx.save(); ctx.fillStyle = '#ffd23c'; ctx.shadowColor = '#ffd23c'; ctx.shadowBlur = 3;
  for (const x of [30.5, 33.4]) { ctx.beginPath(); ctx.moveTo(x - 1.4, 21.6 + bob); ctx.lineTo(x + 1.5, 22.4 + bob); ctx.lineTo(x - 1, 23.2 + bob); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/**
 * Hollow Warden: a hunched brute of dark stone with pink runes (Steve, 25 Nov: foes must look "intentionally menacing
 * and creature like"). Head thrust low and forward under a jagged spined back, an underbite of fangs, slit eyes, and
 * long arms that end in three hooked claws, the front one raised to slam. Faces right.
 */
function drawWarden(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const swing = [1.5, 0, -1.5, 0][f];
  const claw = (x: number, y: number, dir: number, col: string) => {
    ctx.save(); ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    for (const [dx, dy] of [[-2.6, 0], [0, 0.8], [2.6, 0]]) {
      ctx.beginPath(); ctx.moveTo(x + dx - 1.2, y + dy); ctx.quadraticCurveTo(x + dx + dir * 1.5, y + dy + 3.5, x + dx + dir * 3, y + dy + 5.2); ctx.lineTo(x + dx + 1.2, y + dy); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  };
  // Legs: short, bowed and clawed.
  ctx.fillStyle = '#211a20'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ell(ctx, 19 - swing, 46, 5, 3.6); ctx.fill(); ctx.stroke();
  ell(ctx, 32 + swing, 46, 5, 3.6); ctx.fill(); ctx.stroke();
  claw(22 - swing, 46.5, 1, '#d8cbb8'); claw(35 + swing, 46.5, 1, '#d8cbb8');
  // Back arm, hanging to the floor.
  limb(ctx, 14, 25 + bob, 10, 40 + bob - swing, 6.5, '#3a2f38');
  ell(ctx, 10, 41 + bob - swing, 4.5, 3.6); shade(ctx, '#4a3c48', '#1d171c', 37, 45);
  claw(10, 43 + bob - swing, 1, '#cfc2ae');
  // Spines along the back: jagged slabs of stone.
  ctx.save();
  for (const [x, y, h, r] of [[12, 22, 9, -0.7], [17, 15, 11, -0.4], [24, 11, 10, -0.15], [31, 12, 7, 0.1]] as const) {
    ctx.save(); ctx.translate(x, y + bob); ctx.rotate(r);
    ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(-0.6, -h); ctx.lineTo(3, 2); ctx.closePath();
    shade(ctx, '#7a6576', '#2a2128', -h, 2, 1.1);
    ctx.restore();
  }
  ctx.restore();
  // Torso: a hunched hump, high at the back, sloping down to the head.
  ctx.beginPath();
  ctx.moveTo(9, 30 + bob);
  ctx.quadraticCurveTo(12, 14 + bob, 26, 15 + bob);
  ctx.quadraticCurveTo(38, 16 + bob, 42, 26 + bob);
  ctx.quadraticCurveTo(41, 39 + bob, 30, 42 + bob);
  ctx.quadraticCurveTo(14, 43 + bob, 9, 30 + bob);
  ctx.closePath();
  shade(ctx, '#5c4b59', '#1f191e', 14, 43, 1.6);
  // Ribs of stone down the flank.
  ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.1;
  for (const x of [15, 20, 25, 30]) { ctx.beginPath(); ctx.moveTo(x, 24 + bob); ctx.quadraticCurveTo(x - 2.5, 32 + bob, x + 1, 40 + bob); ctx.stroke(); }
  ctx.restore();
  // Front arm, reaching down and forward, its claws spread for the slam.
  limb(ctx, 34, 27 + bob, 43, 38 + bob + swing, 7.5, '#5c4b59');
  ell(ctx, 44, 40 + bob + swing, 5.2, 4.2); shade(ctx, '#4d3f4b', '#1a1418', 36, 45);
  claw(45, 42 + bob + swing, 1, '#e4d8c4');
  // Head thrust forward from the hump: a wedge skull, a heavy brow, and a gaping jaw of fangs.
  ctx.beginPath();
  ctx.moveTo(33, 18 + bob);
  ctx.lineTo(47, 16 + bob);
  ctx.quadraticCurveTo(53, 18 + bob, 52, 22 + bob);
  ctx.lineTo(37, 25 + bob);
  ctx.closePath();
  shade(ctx, '#6b5868', '#2b2229', 15, 25);
  // Lower jaw, hanging open.
  ctx.beginPath();
  ctx.moveTo(36, 25 + bob);
  ctx.lineTo(51, 24 + bob);
  ctx.lineTo(49, 29.5 + bob);
  ctx.lineTo(38, 30 + bob);
  ctx.closePath();
  shade(ctx, '#5c4b59', '#241c22', 24, 30);
  ctx.fillStyle = '#1a070c';
  ctx.beginPath(); ctx.moveTo(38, 23.4 + bob); ctx.lineTo(51.5, 21.8 + bob); ctx.lineTo(50.5, 24.6 + bob); ctx.lineTo(38.5, 26 + bob); ctx.closePath(); ctx.fill();
  softGlow(ctx, 45, 24.2 + bob, 3, 'rgba(255,59,107,0.55)');
  ctx.fillStyle = '#f0e6d4';
  for (const x of [40.5, 43.5, 46.5, 49.5]) { ctx.beginPath(); ctx.moveTo(x - 0.8, 23.3 + bob - (x - 40) * 0.17); ctx.lineTo(x + 0.2, 25.6 + bob); ctx.lineTo(x + 0.8, 23.1 + bob - (x - 40) * 0.17); ctx.closePath(); ctx.fill(); }
  for (const x of [39.5, 49]) { ctx.beginPath(); ctx.moveTo(x - 0.9, 26.3 + bob); ctx.lineTo(x + 0.6, 21.6 + bob); ctx.lineTo(x + 1, 26 + bob); ctx.closePath(); ctx.fill(); }
  // Brow ridge over the eyes.
  ctx.fillStyle = '#251c22';
  ctx.beginPath(); ctx.moveTo(34, 17.6 + bob); ctx.lineTo(48, 15.6 + bob); ctx.lineTo(47, 18.4 + bob); ctx.lineTo(35, 20.2 + bob); ctx.closePath(); ctx.fill();
  cracks(ctx, [[[20, 21 + bob], [23, 27 + bob], [21, 33 + bob]], [[28, 20 + bob], [29, 28 + bob], [27, 36 + bob]]], '#ff3b6b', 1.2);
  // Slit eyes, angled down to the snout.
  ctx.save(); ctx.fillStyle = '#ff3b6b'; ctx.shadowColor = '#ff3b6b'; ctx.shadowBlur = 4;
  for (const x of [39, 44]) { ctx.beginPath(); ctx.moveTo(x - 2, 19.4 + bob); ctx.lineTo(x + 2.2, 19.6 + bob); ctx.lineTo(x - 1.4, 21.2 + bob); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/** Cinder Brute: a horned brute with molten fists. */
function drawBrute(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1.2, 0, -1.2][f];
  const swing = [2, 0, -2, 0][f];
  ctx.fillStyle = '#2a0f0b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ell(ctx, 25 - swing, 56, 6, 4); ctx.fill(); ctx.stroke();
  ell(ctx, 39 + swing, 56, 6, 4); ctx.fill(); ctx.stroke();
  // Back arm.
  limb(ctx, 18, 26 + bob, 11, 40 + bob - swing, 7, '#5a2318');
  softGlow(ctx, 11, 42 + bob - swing, 7, 'rgba(255,150,60,0.9)');
  ell(ctx, 11, 42 + bob - swing, 4.5, 4.5); shade(ctx, '#ffcf70', '#c2441c', 38, 47, 1.1);
  // Torso: broad shoulders tapering to the waist.
  ctx.beginPath();
  ctx.moveTo(14, 24 + bob);
  ctx.quadraticCurveTo(32, 14 + bob, 50, 24 + bob);
  ctx.quadraticCurveTo(47, 44 + bob, 40, 52);
  ctx.lineTo(24, 52);
  ctx.quadraticCurveTo(17, 44 + bob, 14, 24 + bob);
  ctx.closePath();
  shade(ctx, '#b0452a', '#3a1712', 16, 52, 1.6);
  // Head with curved horns.
  ell(ctx, 35, 17 + bob, 7, 6);
  shade(ctx, '#c0532f', '#4a1c13', 11, 23);
  ctx.save();
  ctx.fillStyle = '#efe0c8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(30, 13 + bob); ctx.quadraticCurveTo(24, 4 + bob, 30, 2 + bob); ctx.quadraticCurveTo(27, 7 + bob, 33, 11.5 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, 11.5 + bob); ctx.quadraticCurveTo(44, 3 + bob, 48, 6 + bob); ctx.quadraticCurveTo(43, 7 + bob, 41, 13.5 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Front arm and molten fist.
  limb(ctx, 46, 26 + bob, 52, 40 + bob + swing, 8, '#8a3520');
  softGlow(ctx, 53, 43 + bob + swing, 9, 'rgba(255,160,70,0.95)');
  ell(ctx, 53, 43 + bob + swing, 5.5, 5.5); shade(ctx, '#fff0b0', '#d0501f', 38, 49, 1.2);
  cracks(ctx, [[[22, 28 + bob], [27, 34 + bob], [25, 42 + bob]], [[33, 27 + bob], [36, 35 + bob], [34, 46 + bob]], [[42, 30 + bob], [40, 38 + bob]]], '#ffb347', 1.3);
  eyes(ctx, [[34, 17 + bob], [38.5, 17 + bob]], 1.4, '#ffe16b');
}

/** Vorhulm the Glutton (id ashmaw): a bloated, frost-ash beast that is mostly mouth. */
function drawAshmaw(ctx: Ctx, _s: number, f: number): void {
  const j = [0, 1, 0, -1][f];
  ctx.fillStyle = '#1b1c26';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  for (const x of [18, 26, 36, 43]) { ell(ctx, x, 50, 4, 3); ctx.fill(); ctx.stroke(); }
  ell(ctx, 30, 30 - j * 0.5, 22 + j, 19 - j);
  shade(ctx, '#7f8db3', '#232534', 11, 50, 1.6);
  // Speckled ash.
  ctx.fillStyle = 'rgba(220,235,255,0.25)';
  for (const [x, y] of [[18, 22], [24, 17], [37, 19], [42, 26], [15, 33]]) { ell(ctx, x, y - j * 0.5, 1.4, 1.1); ctx.fill(); }
  // The maw.
  ell(ctx, 36, 35, 12 + j, 7.5 + j * 0.6);
  ctx.fillStyle = '#12080c';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  softGlow(ctx, 36, 37, 7, 'rgba(150,200,255,0.45)');
  ctx.fillStyle = '#eef3ff';
  for (let k = 0; k < 6; k++) {
    const x = 27 + k * 3.6;
    ctx.beginPath(); ctx.moveTo(x - 1.4, 29 - j * 0.3); ctx.lineTo(x, 32.5); ctx.lineTo(x + 1.4, 29 - j * 0.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 1.2, 41 + j * 0.3); ctx.lineTo(x, 38); ctx.lineTo(x + 1.2, 41 + j * 0.3); ctx.fill();
  }
  eyes(ctx, [[34, 20], [41, 21]], 1.6, '#9fd0ff');
}

/**
 * Old Vorhulm (raid 2, the Hoard): a bloated heap of coal that is mostly mouth. A lumpy, faceted coal body with
 * ember seams, four stubby feet, two small ember eyes on top, and a maw splitting his whole front (he faces right)
 * with jagged coal teeth and a furnace glow deep inside. The jaw works open and shut over the four frames. Drawn
 * at 128 and scaled to the sheet (192, the size of Grandmother Slag's raid sheet).
 */
function drawVorhulm(ctx: Ctx, s: number, f: number): void {
  const k = s / 128;
  const jaw = [0, 4, 9, 4][f];
  const glow = [0.75, 0.9, 1, 0.9][f];
  ctx.save();
  ctx.scale(k, k);
  softGlow(ctx, 70, 72, 62, `rgba(255,120,40,${0.18 * glow})`);
  // Stubby feet.
  ctx.fillStyle = '#16100e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const x of [26, 44, 70, 88]) { ell(ctx, x, 110, 9, 6); ctx.fill(); ctx.stroke(); }
  // The body: a lumpy heap of coal chunks round an ellipse.
  const pts: [number, number][] = [];
  const bumps = [1, 0.92, 1.06, 0.95, 1.04, 0.9, 1.05, 0.97, 1.02, 0.93, 1.06, 0.96];
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 0.5 + (i / 12) * Math.PI * 2;
    pts.push([58 + Math.cos(a) * 50 * bumps[i], 66 + Math.sin(a) * 44 * bumps[i]]);
  }
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  shade(ctx, '#3c3330', '#0c0909', 22, 110, 2.4);
  // Facets: lighter edges on the coal chunks, catching the light from above.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,140,140,0.35)';
  ctx.lineWidth = 1.2;
  for (const [x1, y1, x2, y2] of [[20, 44, 36, 30], [36, 30, 56, 26], [14, 66, 30, 54], [30, 54, 46, 58], [46, 58, 44, 40], [24, 84, 38, 74], [38, 74, 52, 80], [56, 26, 70, 34]]) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();
  // Ember seams through the coal, brighter as the jaw opens.
  cracks(ctx, [[[18, 60], [28, 64], [34, 72], [44, 74]], [[30, 36], [38, 44], [36, 52]], [[22, 90], [34, 92], [42, 100]], [[50, 96], [58, 90], [66, 96]]], `rgba(255,140,50,${0.55 + 0.4 * glow})`, 1.6);
  // The maw: a huge wedge across his front, open by `jaw`.
  const top = 46 - jaw * 0.4;
  const bot = 92 + jaw;
  ctx.beginPath();
  ctx.moveTo(56, 70);
  ctx.quadraticCurveTo(74, top - 2, 112, top + 4);
  ctx.quadraticCurveTo(122, 70, 112, bot - 4);
  ctx.quadraticCurveTo(76, bot + 2, 56, 70);
  ctx.closePath();
  const mg = ctx.createRadialGradient(80, 70, 2, 84, 70, 34);
  mg.addColorStop(0, `rgba(255,214,120,${glow})`);
  mg.addColorStop(0.35, 'rgba(255,110,40,0.95)');
  mg.addColorStop(0.75, '#4a120a');
  mg.addColorStop(1, '#120606');
  ctx.fillStyle = mg;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Jagged coal teeth, top and bottom, edged with ember light.
  const teeth = (y: number, dir: number, from: number, to: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const x = from + ((to - from) * (i + 0.5)) / n;
      const yy = y + (dir < 0 ? 0 : 0) + Math.abs(x - 84) * 0.08 * -dir;
      const h = 7 + ((i * 5) % 4);
      ctx.beginPath();
      ctx.moveTo(x - 3.6, yy);
      ctx.lineTo(x + 0.6, yy + h * dir);
      ctx.lineTo(x + 3.6, yy);
      ctx.closePath();
      ctx.fillStyle = '#2a2422';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,170,90,0.75)';
      ctx.stroke();
    }
  };
  teeth(top + 6, 1, 68, 110, 6);
  teeth(bot - 6, -1, 68, 108, 6);
  // Small ember eyes on top, set far back above the mouth.
  eyes(ctx, [[70, 32], [84, 36]], 2.6, '#ffc861');
  // A heavy brow ridge over them.
  ctx.beginPath(); ctx.moveTo(62, 28); ctx.quadraticCurveTo(76, 22, 92, 30);
  ctx.lineWidth = 3; ctx.strokeStyle = '#0c0909'; ctx.stroke();
  // Smoke and sparks puffing off his back.
  softGlow(ctx, 34, 20, 10, `rgba(255,170,90,${0.35 * glow})`);
  ctx.fillStyle = 'rgba(255,200,120,0.85)';
  for (const [x, y] of [[30, 16 - f], [40, 10 - f * 1.5], [24, 8 - f]]) { ell(ctx, x, y, 1.2, 1.2); ctx.fill(); }
  ctx.restore();
}

/**
 * The Craw (raid 2): a swollen throat-sac bulging off Old Vorhulm's side, its membrane stretched thin over a hot
 * core, veined and throbbing over the four frames. It lives 8 s, so it is the brightest thing near him: GameScene
 * adds a "hit this" ring and its countdown.
 */
function drawCraw(ctx: Ctx, s: number, f: number): void {
  const c = s / 2;
  const p = [0, 1.5, 3, 1.5][f];
  softGlow(ctx, c, c, 30, `rgba(255,160,60,${0.35 + p * 0.08})`);
  // A stub of coal where it hangs off him.
  ctx.beginPath(); ctx.moveTo(c - 10, c - 22); ctx.lineTo(c + 10, c - 22); ctx.lineTo(c + 6, c - 14); ctx.lineTo(c - 6, c - 14); ctx.closePath();
  shade(ctx, '#3c3330', '#120c0b', c - 22, c - 14, 1.6);
  // The sac.
  ell(ctx, c, c + 3, 19 + p, 17 + p * 0.8);
  const g = ctx.createRadialGradient(c - 3, c, 2, c, c + 3, 20 + p);
  g.addColorStop(0, '#fff0b0');
  g.addColorStop(0.35, '#ffb050');
  g.addColorStop(0.8, '#c2401e');
  g.addColorStop(1, '#5a1a14');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Veins over the membrane.
  ctx.strokeStyle = 'rgba(90,20,14,0.75)';
  ctx.lineWidth = 1.2;
  for (const [x1, y1, x2, y2, x3, y3] of [[c - 12, c - 6, c - 6, c + 2, c - 10, c + 12], [c + 4, c - 12, c + 10, c - 2, c + 14, c + 8], [c - 2, c + 18, c + 2, c + 10, c + 8, c + 14]]) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(x2, y2, x3, y3); ctx.stroke();
  }
  // A shine, so it reads as stretched tight.
  ctx.fillStyle = 'rgba(255,255,230,0.75)';
  ell(ctx, c - 7, c - 5, 4, 2.4, -0.5); ctx.fill();
}

/** Smolderhusk, the Kiln Mother: a walking furnace of brick and slag. */
function drawKiln(ctx: Ctx, s: number, f: number): void {
  const breathe = [0, 1, 2, 1][f];
  const fire = [0.8, 0.95, 1, 0.9][f];
  // Stubby legs.
  ctx.fillStyle = '#1b0d0e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ell(ctx, 38, 100, 11, 7); ctx.fill(); ctx.stroke();
  ell(ctx, 74, 100, 11, 7); ctx.fill(); ctx.stroke();
  // Chimney horns with smoke glow.
  for (const [x, lean] of [[34, -0.25], [78, 0.25]] as [number, number][]) {
    ctx.save();
    ctx.translate(x, 30);
    ctx.rotate(lean);
    ctx.beginPath();
    ctx.rect(-6, -24, 12, 26);
    shade(ctx, '#7a2b22', '#2a0f0d', -24, 2, 2);
    softGlow(ctx, 0, -25, 10, `rgba(255,140,60,${0.6 * fire})`);
    ctx.restore();
  }
  // Arms.
  limb(ctx, 22, 58, 10, 78 + breathe, 12, '#4a1a15');
  limb(ctx, 90, 58, 102, 78 + breathe, 12, '#4a1a15');
  softGlow(ctx, 10, 80 + breathe, 10, 'rgba(255,140,60,0.8)');
  softGlow(ctx, 102, 80 + breathe, 10, 'rgba(255,140,60,0.8)');
  // Dome body.
  ctx.beginPath();
  ctx.moveTo(18, 96);
  ctx.quadraticCurveTo(14, 58 - breathe, 32, 36 - breathe);
  ctx.quadraticCurveTo(56, 18 - breathe, 80, 36 - breathe);
  ctx.quadraticCurveTo(98, 58 - breathe, 94, 96);
  ctx.closePath();
  shade(ctx, '#8f3426', '#24100e', 20, 96, 2.4);
  // Brick courses.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(15,5,5,0.55)';
  ctx.lineWidth = 1.2;
  for (let row = 0; row < 8; row++) {
    const y = 30 + row * 9 - breathe;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    for (let c = 0; c < 9; c++) {
      const x = c * 14 + (row % 2) * 7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 9); ctx.stroke();
    }
  }
  ctx.restore();
  // Furnace mouth with a grate.
  const my = 70;
  softGlow(ctx, 56, my, 30, `rgba(255,140,50,${0.85 * fire})`);
  ell(ctx, 56, my, 19, 13);
  const g = ctx.createRadialGradient(56, my + 3, 1, 56, my, 19);
  g.addColorStop(0, '#fffbe0');
  g.addColorStop(0.35, '#ffcf55');
  g.addColorStop(0.8, '#ff6a1f');
  g.addColorStop(1, '#8a1f0e');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = '#2a0e0b';
  ctx.lineWidth = 2.4;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath(); ctx.moveTo(56 + k * 7, my - 12); ctx.lineTo(56 + k * 7, my + 12); ctx.stroke();
  }
  ctx.restore();
  cracks(ctx, [[[30, 48], [36, 56], [32, 64]], [[80, 46], [76, 54], [82, 62]], [[50, 38], [56, 44], [62, 39]]], '#ffb347', 1.6);
  eyes(ctx, [[46, 46 - breathe], [66, 46 - breathe]], 2.4, '#ff3b6b');
}

// ---------------------------------------------------------------- the Hammerdeep

/**
 * Ondrel of the Hammerdeep: a hulking iron warden whose chest is a forge anvil.
 * Cool steel with molten slag in the seams; a great hammer in its right hand
 * (it rises over the four frames), a visor slit with two hot eyes.
 */
// ------------------------------------------------------------------ The Coldmarrow
// The deep under the Kiln where the forge fires went out: black stone, blue-white rime.
// Everything here is cold; only the heroes' coals are warm, so these read blue on black.
const RIME_HI = '#eaf6ff';
const RIME = '#9cc8ec';
const RIME_LO = '#2a3a5a';

/**
 * Rimehound: a pale, low-slung hound with a ridge of frost spikes down its back. Faces right. On a phone it is only a
 * few px across, and its ink outline made it read near-black on the dark Coldmarrow floors (design 25 Nov, phone pass),
 * so it wears a pale rime edge round its whole outline: drawn once off-canvas, its silhouette stamped out in rime
 * just outside it, then the hound on top. The 3D view crops the same frames, so it gets the edge too.
 */
function drawRimehound(ctx: Ctx, s: number, f: number): void {
  const m = ctx.getTransform(), k = m.a, px = Math.ceil(s * k);
  const body = document.createElement('canvas'); body.width = body.height = px;
  const b = body.getContext('2d')!; b.scale(k, k); rimehoundBody(b, f);
  const sil = document.createElement('canvas'); sil.width = sil.height = px;
  const sc = sil.getContext('2d')!; sc.drawImage(body, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = RIME_HI; sc.fillRect(0, 0, px, px);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f);
  const d = 1.6 * k;
  for (let a = 0; a < 8; a++) ctx.drawImage(sil, Math.round(Math.cos((a * Math.PI) / 4) * d), Math.round(Math.sin((a * Math.PI) / 4) * d));
  ctx.drawImage(body, 0, 0);
  ctx.restore();
}

function rimehoundBody(ctx: Ctx, f: number): void {
  const a = [0.5, 0.15, -0.5, -0.15][f];
  const bob = [0, -0.8, 0, -0.8][f];
  for (const [x, k] of [[11, a], [14, -a], [22, -a], [25, a]] as [number, number][]) limb(ctx, x, 22 + bob, x + Math.sin(k) * 5, 30, 2, '#5a6a84');
  // Tail: a stiff frozen plume.
  ctx.beginPath(); ctx.moveTo(9, 19 + bob); ctx.lineTo(2, 14 + bob - a * 2); ctx.lineTo(5, 20 + bob); ctx.closePath();
  shade(ctx, RIME_HI, RIME, 13, 21, 1);
  ell(ctx, 17.5, 20 + bob, 10.5, 5);
  shade(ctx, '#d6e4f2', '#5a6a84', 15, 25);
  ell(ctx, 27.5, 16.5 + bob, 5, 4.2);
  shade(ctx, '#e2eef8', '#66788f', 12, 21);
  ctx.beginPath(); ctx.moveTo(30, 15 + bob); ctx.lineTo(35, 17.5 + bob); ctx.lineTo(30.5, 19.5 + bob); ctx.closePath();
  shade(ctx, '#c8d6e6', '#56677e', 15, 20, 1.1);
  ctx.fillStyle = '#3a4a64';
  ctx.beginPath(); ctx.moveTo(25, 13.5 + bob); ctx.lineTo(25.5, 8.5 + bob); ctx.lineTo(28, 12.5 + bob); ctx.fill();
  // Frost spikes along the spine.
  for (let k = 0; k < 5; k++) {
    const x = 11 + k * 3.4;
    const h = 3 + (k % 2) * 1.6;
    ctx.beginPath(); ctx.moveTo(x - 1.4, 15.6 + bob); ctx.lineTo(x + 0.3, 15.6 + bob - h); ctx.lineTo(x + 1.6, 15.6 + bob); ctx.closePath();
    shade(ctx, RIME_HI, RIME, 15.6 - h + bob, 16 + bob, 0.8);
  }
  eyes(ctx, [[30, 15.5 + bob]], 1.1, '#7fd8ff');
}

/** Snuffer: a slow hooded wraith of smoke whose open icy mouth drinks light. Faces right. */
function drawSnuffer(ctx: Ctx, _s: number, f: number): void {
  const w = [0, 1.2, 0, -1.2][f];
  // A cold halo that darkens rather than lights.
  softGlow(ctx, 20, 18, 18, 'rgba(120,170,220,0.28)');
  ctx.save(); ctx.lineCap = 'round';
  for (const [y, al, ww] of [[18, 0.5, 5], [24, 0.4, 4], [29, 0.3, 3]] as [number, number, number][]) {
    ctx.strokeStyle = `rgba(40,48,66,${al})`; ctx.lineWidth = ww;
    ctx.beginPath(); ctx.moveTo(14, y); ctx.quadraticCurveTo(8, y + w * 2, 2, y - 2 + w); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(21, 3);
  ctx.quadraticCurveTo(33, 6, 32, 19);
  ctx.quadraticCurveTo(31 + w, 28, 27 - w, 33);
  ctx.quadraticCurveTo(24, 28, 21, 32 + w);
  ctx.quadraticCurveTo(18, 28, 14 + w, 33);
  ctx.quadraticCurveTo(10, 25, 10, 18);
  ctx.quadraticCurveTo(9, 6, 21, 3);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 3, 0, 34);
  g.addColorStop(0, 'rgba(92,102,124,0.97)'); g.addColorStop(0.6, 'rgba(38,44,60,0.95)'); g.addColorStop(1, 'rgba(18,20,30,0.5)');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(200,228,255,0.5)'; ctx.stroke();
  // The hood's dark opening and the mouth: a pale ring that pulls inward.
  ell(ctx, 24, 15, 6, 7); ctx.fillStyle = '#05070c'; ctx.fill();
  const m = 2.2 + [0, 0.6, 1.2, 0.6][f];
  ctx.save();
  ctx.strokeStyle = RIME_HI; ctx.shadowColor = '#bfe6ff'; ctx.shadowBlur = 5; ctx.lineWidth = 1.3;
  ell(ctx, 25, 18, m, m * 0.8); ctx.stroke();
  ctx.restore();
  // Slanted eyes over the pulling mouth (menacing pass, 25 Nov).
  ctx.save(); ctx.fillStyle = '#cfeaff'; ctx.shadowColor = '#cfeaff'; ctx.shadowBlur = 4;
  for (const [x, d] of [[22.6, 1], [26.6, -1]] as [number, number][]) { ctx.beginPath(); ctx.moveTo(x - 1.7 * d, 11.2); ctx.lineTo(x + 1.7 * d, 12.6); ctx.lineTo(x - 1 * d, 13.6); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // Needle teeth round the mouth ring.
  ctx.fillStyle = '#e8f4ff';
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, rx = m + 0.6; const x = 25 + Math.cos(a) * rx, y = 18 + Math.sin(a) * rx * 0.8; ctx.beginPath(); ctx.moveTo(x - Math.sin(a) * 0.6, y + Math.cos(a) * 0.6); ctx.lineTo(25 + Math.cos(a) * (m - 1), 18 + Math.sin(a) * (m - 1) * 0.8); ctx.lineTo(x + Math.sin(a) * 0.6, y - Math.cos(a) * 0.6); ctx.fill(); }
}

// ---- Phase 16 U2 foes (design #603, #606, #612, #621, #623). Bodies only where the 3D view adds the prop itself
// (the Ashwall's slab, the Ballast's anchor, the Dimhorn's horn, the Conchblower's shell): 3D is the baseline look,
// and 2D shows those tells on the floor. All face right, like the other sheets.

/** Ballast: a squat iron hulk in a riveted diving shell, a round porthole for a face, a chain over its shoulder. */
function drawBallast(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -0.7, 0, -0.7][f];
  const step = [1.5, 0, -1.5, 0][f];
  ell(ctx, 28, 51, 17, 3.2); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
  // Lead boots.
  ctx.fillStyle = '#2a3036';
  ell(ctx, 20 - step, 48, 7, 4); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
  ell(ctx, 36 + step, 48, 7, 4); ctx.fill(); ctx.stroke();
  // Arms: thick iron sleeves.
  limb(ctx, 12, 25 + bob, 9, 39 + bob, 7, '#4c5660');
  // The barrel body.
  ctx.beginPath(); ctx.ellipse(28, 31 + bob, 17, 15, 0, 0, Math.PI * 2);
  shade(ctx, '#7a8692', '#2a3038', 16, 46, 1.8);
  // Rivet bands.
  ctx.strokeStyle = 'rgba(20,24,30,0.7)'; ctx.lineWidth = 1.4;
  for (const y of [26, 36]) { ctx.beginPath(); ctx.ellipse(28, y + bob, 16.4, 3, 0, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle = '#c0c8d0';
  for (let k = 0; k < 6; k++) { const a = 0.35 + k * 0.45; ctx.fillRect(28 + Math.cos(a) * 15 - 0.8, 26 + bob + Math.sin(a) * 2.8 - 0.8, 1.6, 1.6); }
  // Domed helmet with a glowing porthole.
  ell(ctx, 30, 13 + bob, 9, 8); shade(ctx, '#8a96a2', '#3a424c', 5, 21, 1.6);
  // Menacing pass (25 Nov): a narrow burning visor slit and a grille of iron teeth, not a friendly porthole.
  ctx.fillStyle = '#14181c'; ctx.beginPath(); ctx.moveTo(25, 10 + bob); ctx.lineTo(38.5, 11 + bob); ctx.lineTo(38, 14 + bob); ctx.lineTo(25.5, 13.4 + bob); ctx.closePath(); ctx.fill();
  softGlow(ctx, 33, 12.2 + bob, 5, 'rgba(255,140,60,0.6)');
  ctx.save(); ctx.fillStyle = '#ffb04a'; ctx.shadowColor = '#ff8a3a'; ctx.shadowBlur = 4;
  ctx.beginPath(); ctx.moveTo(27, 11.4 + bob); ctx.lineTo(37.5, 12 + bob); ctx.lineTo(37, 13 + bob); ctx.lineTo(27.4, 12.6 + bob); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#1a1e24'; ctx.fillRect(28, 15.6 + bob, 10, 3.4);
  ctx.fillStyle = '#c0c8d0'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(28.4 + k * 2, 15.6 + bob); ctx.lineTo(29.4 + k * 2, 18 + bob); ctx.lineTo(30.4 + k * 2, 15.6 + bob); ctx.fill(); }
  // Iron spikes on the helmet's crown.
  for (const [x, h] of [[25, 4], [29, 5.5], [33, 4.5]] as [number, number][]) { ctx.beginPath(); ctx.moveTo(x - 1.6, 7 + bob); ctx.lineTo(x, 7 + bob - h); ctx.lineTo(x + 1.6, 7 + bob); ctx.closePath(); shade(ctx, '#aab4be', '#3a424c', 7 - h, 7, 1); }
  // A loop of chain over the front shoulder.
  ctx.save(); ctx.strokeStyle = '#9aa4ae'; ctx.lineWidth = 1.6;
  for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(40 + k * 0.6, 20 + bob + k * 3.4, 1.8, 2.4, 0.4, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  // Front arm, fist low and heavy.
  limb(ctx, 42, 26 + bob, 47, 38 + bob - step * 0.3, 7, '#5a6670');
  ell(ctx, 47, 40 + bob, 4.6, 4.2); shade(ctx, '#6a7682', '#2e3640', 36, 44, 1.3);
}

/** Lampeye: a brass lantern cage hanging in the air with a great eye where the flame should be, a glow beneath. */
function drawLampeye(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, -1.6, -1][f];
  softGlow(ctx, 22, 40, 12, 'rgba(255,230,140,0.25)');
  softGlow(ctx, 22, 22 + bob, 16, 'rgba(255,224,140,0.35)');
  // The hanging ring and cap.
  ctx.strokeStyle = '#7a5a28'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(22, 4 + bob, 2.6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, 10 + bob); ctx.lineTo(22, 6 + bob); ctx.lineTo(31, 10 + bob); ctx.closePath(); shade(ctx, '#e0b050', '#7a5420', 6, 10, 1.2);
  // Glass, faintly gold.
  ctx.beginPath(); ctx.rect(13, 10 + bob, 18, 22); ctx.fillStyle = 'rgba(255,236,170,0.28)'; ctx.fill();
  // The eye.
  ell(ctx, 22, 21 + bob, 7.5, 7); ctx.fillStyle = '#f4ead6'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  const look = [1.4, 1.8, 1.4, 1][f];
  ell(ctx, 22 + look, 21 + bob, 4, 4); ctx.fillStyle = '#e0861a'; ctx.fill();
  ell(ctx, 22 + look, 21 + bob, 1.8, 2.2); ctx.fillStyle = '#120804'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(22 + look - 2.4, 18.6 + bob, 1.4, 1.4);
  ctx.strokeStyle = 'rgba(190,60,50,0.5)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(15.5, 22 + bob); ctx.lineTo(18, 21 + bob); ctx.moveTo(16, 19 + bob); ctx.lineTo(18.4, 19.6 + bob); ctx.stroke();
  // Brass cage bars and frame over the glass.
  ctx.strokeStyle = '#a07a30'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.rect(13, 10 + bob, 18, 22); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(17.5, 10 + bob); ctx.lineTo(17.5, 14 + bob); ctx.moveTo(26.5, 10 + bob); ctx.lineTo(26.5, 14 + bob); ctx.moveTo(17.5, 28 + bob); ctx.lineTo(17.5, 32 + bob); ctx.moveTo(26.5, 28 + bob); ctx.lineTo(26.5, 32 + bob); ctx.stroke();
  // Base, with a hanging drip of light.
  ctx.beginPath(); ctx.moveTo(12, 32 + bob); ctx.lineTo(32, 32 + bob); ctx.lineTo(28, 36 + bob); ctx.lineTo(16, 36 + bob); ctx.closePath(); shade(ctx, '#d0a040', '#6a4818', 32, 36, 1.2);
  ell(ctx, 22, 39 + bob, 1.4, 2); ctx.fillStyle = '#fff0b0'; ctx.fill();
}

/** Dimhorn: a thin, stooped thing of the dark on long spindly legs: bone spines, a horned skull with a jaw of needle teeth, and hooked talons. */
function drawDimhorn(ctx: Ctx, _s: number, f: number): void {
  const stride = [3, 0, -3, 0][f];
  const bob = [0, -1, 0, -1][f];
  ell(ctx, 22, 42, 10, 2.4); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  softGlow(ctx, 22, 20, 16, 'rgba(20,30,60,0.35)');
  // Long jointed legs.
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [sx, k] of [[-1, stride], [1, -stride]] as [number, number][]) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(22 + sx * 2, 26 + bob); ctx.lineTo(22 + sx * 5 + k * 0.4, 33 + bob); ctx.lineTo(22 + sx * 3 + k, 41); ctx.stroke();
    ctx.strokeStyle = '#2a3048'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22 + sx * 2, 26 + bob); ctx.lineTo(22 + sx * 5 + k * 0.4, 33 + bob); ctx.lineTo(22 + sx * 3 + k, 41); ctx.stroke();
  }
  ctx.restore();
  // Bone spines jutting from the hunched back (menacing pass, 26 Nov).
  for (const [x, y, dx, dy] of [[16.2, 21.8, -3.2, -1.2], [16.8, 17, -3, -2.6], [18.7, 12.8, -2.2, -3.4]] as [number, number, number, number][]) {
    ctx.beginPath(); ctx.moveTo(x + 1, y - 1.5 + bob); ctx.lineTo(x + dx, y + dy + bob); ctx.lineTo(x + 1, y + 1.5 + bob); ctx.closePath();
    shade(ctx, '#cfc8b6', '#6e685a', y - 3, y + 2, 0.9);
  }
  // A narrow, ragged body, hunched forward.
  ctx.beginPath();
  ctx.moveTo(17, 27 + bob); ctx.quadraticCurveTo(14, 16 + bob, 22, 9 + bob); ctx.quadraticCurveTo(30, 10 + bob, 28, 20 + bob);
  ctx.lineTo(27, 27 + bob); ctx.lineTo(24, 25 + bob); ctx.lineTo(21, 28 + bob); ctx.lineTo(19, 25 + bob); ctx.closePath();
  shade(ctx, '#3c4462', '#141826', 9, 28, 1.4);
  // Long arm reaching forward, ending in hooked talons.
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#1c2236'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(27, 15 + bob); ctx.lineTo(34, 21 + bob); ctx.lineTo(37, 27 + bob); ctx.stroke();
  ctx.strokeStyle = '#c8d0e0'; ctx.lineWidth = 1;
  for (const d of [-1.6, 0, 1.6]) { ctx.beginPath(); ctx.moveTo(37, 27 + bob); ctx.quadraticCurveTo(39.5 + d * 0.5, 29 + bob + d * 0.3, 39 + d * 0.9, 32.5 + bob + d * 0.2); ctx.stroke(); }
  ctx.restore();
  // A curved horn swept back off the skull.
  ctx.beginPath(); ctx.moveTo(23, 8.5 + bob); ctx.quadraticCurveTo(18, 7 + bob, 15.5, 2 + bob); ctx.quadraticCurveTo(20, 4.5 + bob, 25, 6.5 + bob); ctx.closePath();
  shade(ctx, '#cfc8b6', '#6e685a', 2, 9, 1);
  // Pale bone skull, pushed forward: sunken sockets, cold slit eyes and a jutting jaw of needle teeth.
  ctx.beginPath();
  ctx.moveTo(22, 7 + bob); ctx.quadraticCurveTo(31, 5 + bob, 32.5, 11 + bob); ctx.lineTo(33.8, 14 + bob); ctx.lineTo(29, 17 + bob);
  ctx.quadraticCurveTo(23.5, 16 + bob, 22, 12 + bob); ctx.quadraticCurveTo(21, 9 + bob, 22, 7 + bob); ctx.closePath();
  shade(ctx, '#e6e0d0', '#9a9486', 6, 17, 1.2);
  ctx.fillStyle = '#141826';
  for (const [x, y] of [[26.6, 10.6], [30, 11.1]]) { ctx.beginPath(); ctx.moveTo(x - 1.9, y - 1.2 + bob); ctx.lineTo(x + 1.9, y + 0.1 + bob); ctx.lineTo(x - 1, y + 1.3 + bob); ctx.closePath(); ctx.fill(); }
  slitEyes(ctx, [[26.6, 10.6 + bob], [30, 11.1 + bob]], 0.85, '#bfe0ff');
  ctx.fillStyle = '#0a0c14';
  ctx.beginPath(); ctx.moveTo(25, 14 + bob); ctx.lineTo(33.2, 13.6 + bob); ctx.lineTo(29, 16.3 + bob); ctx.lineTo(25.5, 15.6 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#eef2f6';
  for (const x of [26.4, 28.1, 29.8, 31.5]) { ctx.beginPath(); ctx.moveTo(x - 0.45, 13.9 + bob); ctx.lineTo(x, 15.3 + bob); ctx.lineTo(x + 0.45, 13.85 + bob); ctx.fill(); }
}

/** Conchblower: a fish-folk caller of the quay, scaled teal and finned, crest up, webbed hands, a sash of net. */
function drawConchblower(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const step = [1.4, 0, -1.4, 0][f];
  ell(ctx, 24, 45, 12, 2.6); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  // Webbed feet.
  ctx.fillStyle = '#2e6a62';
  ell(ctx, 18 - step, 43, 5.4, 2.6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
  ell(ctx, 30 + step, 43, 5.4, 2.6); ctx.fill(); ctx.stroke();
  // Tail fin behind.
  ctx.beginPath(); ctx.moveTo(13, 34 + bob); ctx.lineTo(4, 30 + bob); ctx.lineTo(6, 39 + bob); ctx.closePath(); shade(ctx, '#5ab0a0', '#22605a', 30, 39, 1.1);
  // Back arm.
  limb(ctx, 14, 22 + bob, 11, 33 + bob, 4.4, '#2e7a70');
  // Body: a rounded, scaly torso.
  ctx.beginPath(); ctx.ellipse(23, 29 + bob, 10, 12, 0, 0, Math.PI * 2); shade(ctx, '#4aa898', '#1e5a52', 17, 41, 1.5);
  ctx.strokeStyle = 'rgba(200,255,240,0.3)'; ctx.lineWidth = 0.8;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.arc(18 + c * 4 + (r % 2) * 2, 23 + r * 4 + bob, 1.8, 0, Math.PI); ctx.stroke(); }
  // Pale belly.
  ell(ctx, 26, 31 + bob, 4.5, 7.5); ctx.fillStyle = 'rgba(220,240,210,0.55)'; ctx.fill();
  // Sash of net.
  ctx.strokeStyle = '#c8b07a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(15, 20 + bob); ctx.lineTo(31, 35 + bob); ctx.stroke();
  // Head: wide fish face, crest fin, round eye.
  ell(ctx, 26, 13 + bob, 8, 6.5); shade(ctx, '#5abcaa', '#22685e', 7, 20, 1.4);
  ctx.beginPath(); ctx.moveTo(18, 10 + bob); ctx.lineTo(18.5, 2 + bob); ctx.lineTo(21.5, 7 + bob); ctx.lineTo(23, -0.5 + bob); ctx.lineTo(25.5, 6 + bob); ctx.lineTo(28, -1 + bob); ctx.lineTo(30, 8 + bob); ctx.closePath(); shade(ctx, '#ff9a70', '#b04a36', 0, 9, 1.1);
  // A cold slit eye under a hard brow, and a wide mouth of needle teeth (menacing pass, 25 Nov).
  ctx.fillStyle = '#1e5a52'; ctx.beginPath(); ctx.moveTo(25.5, 9.4 + bob); ctx.lineTo(33, 10.4 + bob); ctx.lineTo(32, 11.6 + bob); ctx.lineTo(26, 11 + bob); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.fillStyle = '#ffd84a'; ctx.shadowColor = '#ffd84a'; ctx.shadowBlur = 3;
  ctx.beginPath(); ctx.moveTo(27, 11.4 + bob); ctx.lineTo(32, 12 + bob); ctx.lineTo(27.6, 13.2 + bob); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#0c1a18'; ctx.beginPath(); ctx.moveTo(25, 15.4 + bob); ctx.lineTo(34.5, 14.6 + bob); ctx.quadraticCurveTo(33, 18.6 + bob, 26, 17.6 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2f6ea';
  for (const x of [27, 29, 31, 33]) { ctx.beginPath(); ctx.moveTo(x - 0.5, 15.3 + bob - (x - 25) * 0.08); ctx.lineTo(x, 16.9 + bob); ctx.lineTo(x + 0.5, 15.2 + bob - (x - 25) * 0.08); ctx.fill(); }
  for (const x of [28, 30, 32]) { ctx.beginPath(); ctx.moveTo(x - 0.5, 17.7 + bob); ctx.lineTo(x, 16.3 + bob); ctx.lineTo(x + 0.5, 17.6 + bob); ctx.fill(); }
  // Gill slits.
  ctx.strokeStyle = 'rgba(10,40,36,0.8)'; ctx.lineWidth = 0.8; for (const d of [0, 2]) { ctx.beginPath(); ctx.moveTo(21 + d, 14 + bob); ctx.lineTo(22 + d, 17 + bob); ctx.stroke(); }
  // Front arm, webbed hand forward.
  limb(ctx, 31, 23 + bob, 37, 29 + bob - step * 0.3, 4.4, '#3a8e82');
  ell(ctx, 38, 30 + bob, 2.8, 2.4); shade(ctx, '#5abcaa', '#22685e', 28, 33, 1);
}

// The Coldmarrow's Frost Jar (CP5): Court clay gone cold (world.md: "brittle, slow to crack unless warmed by your
// coal"). Cold clay is MASTER.clay greyed toward the place's frost accent (ACCENTS.coldmarrow[0] #a9c8d8); the rime
// glaze uses RIME_HI/RIME. The warm undertone keeps it off the blue-grey flagstones.
const CM_CLAY = ['#4a4048', '#6e6268', '#9a8c8c', '#c9bcb4'] as const;
const CM_FROST = '#a9c8d8';
const CM_EYE = '#7fd8ff';

/** Icicles: pale spikes hanging down from (x, y), each [x, length]. */
function icicles(ctx: Ctx, y: number, list: [number, number][]): void {
  for (const [x, len] of list) {
    ctx.beginPath(); ctx.moveTo(x - 1.1, y); ctx.lineTo(x + 0.2, y + len); ctx.lineTo(x + 1.1, y); ctx.closePath();
    shade(ctx, RIME_HI, CM_FROST, y, y + len, 0.6);
  }
}

/**
 * Frost Jar (brute; the sim kind is still `frostWarden`): a big storage jar of clay gone cold, walking on two stumpy
 * feet with thick clay arms. Its lid is knocked askew like a helm, and cold eyes stare out of the dark gap under it.
 * Rime glaze crusts its shoulders and runs down in frozen drips, icicles hang off the shoulder and the lid, and a
 * jagged crack splits its belly into a mouth of icicle fangs. The front fist is cased in a block of ice for the slam.
 * Blue hairline cracks web the clay: these are the seams GameScene lights orange when a coal warms it. Faces right.
 */
function drawFrostWarden(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const swing = [1.5, 0, -1.5, 0][f];
  // Two stumpy feet, frosted at the toes.
  for (const x of [20 - swing, 33 + swing]) {
    ell(ctx, x, 47, 5.6, 3.8); shade(ctx, CM_CLAY[1], CM_CLAY[0], 43, 51, 1.4);
    ell(ctx, x + 1.5, 45.6, 3, 1.2); ctx.fillStyle = 'rgba(234,246,255,0.7)'; ctx.fill();
  }
  // Back arm, hanging, a clay fist.
  limb(ctx, 13, 23 + bob, 8, 36 + bob - swing, 6.5, CM_CLAY[1]);
  ell(ctx, 8, 38 + bob - swing, 4.4, 4); shade(ctx, CM_CLAY[2], CM_CLAY[0], 34, 42);
  // The jar: narrow shoulders swelling to a wide belly, tapering to the foot.
  const jar = () => {
    ctx.beginPath();
    ctx.moveTo(18, 14 + bob);
    ctx.lineTo(35, 14 + bob);
    ctx.quadraticCurveTo(46, 18 + bob, 45, 31 + bob);
    ctx.quadraticCurveTo(44, 41 + bob, 36, 44 + bob);
    ctx.lineTo(18, 44 + bob);
    ctx.quadraticCurveTo(10, 41 + bob, 9.5, 31 + bob);
    ctx.quadraticCurveTo(8, 18 + bob, 18, 14 + bob);
    ctx.closePath();
  };
  jar(); shade(ctx, CM_CLAY[3], CM_CLAY[0], 14, 44, 1.6);
  // Rime glaze over the shoulders, frozen drips running down; a cold sheen on it.
  ctx.save(); jar(); ctx.clip();
  glazeDrips(ctx, 4, 50, 22 + bob, [[12, 5], [17, 9], [23, 4], [29, 7.5], [36, 5], [41, 3]]);
  const g = ctx.createLinearGradient(0, 14 + bob, 0, 30 + bob); g.addColorStop(0, RIME_HI); g.addColorStop(1, RIME);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(20,30,50,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(12.5, 24 + bob); ctx.quadraticCurveTo(13.5, 18.5 + bob, 19, 16.5 + bob); ctx.stroke();
  ctx.restore();
  jar(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // Hairline frost cracks through the clay: the seams that glow orange in a coal's light.
  cracks(ctx, [[[14, 30 + bob], [16.5, 34 + bob], [14.5, 38 + bob]], [[21, 36 + bob], [24, 39 + bob], [22.5, 42.5 + bob]], [[39, 21 + bob], [37, 25 + bob]]], 'rgba(90,150,210,0.9)', 0.9);
  // The belly crack: a jagged mouth, dark and cold inside, with icicle fangs.
  ctx.beginPath();
  ctx.moveTo(27, 31 + bob); ctx.lineTo(30, 29.6 + bob); ctx.lineTo(33, 31 + bob); ctx.lineTo(36.5, 29.4 + bob); ctx.lineTo(40, 30.6 + bob); ctx.lineTo(44.6, 29 + bob);
  ctx.lineTo(44, 34.5 + bob); ctx.lineTo(40, 36.2 + bob); ctx.lineTo(36, 35 + bob); ctx.lineTo(32, 36.6 + bob); ctx.lineTo(28, 34.6 + bob); ctx.closePath();
  ctx.fillStyle = '#0a0e18'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  softGlow(ctx, 36, 33 + bob, 4.5, 'rgba(127,216,255,0.55)');
  fangRow(ctx, 28.5, 44, 30.6 + bob, 6, 2.6, RIME_HI);
  fangRow(ctx, 29, 43, 35.6 + bob, 5, -2, RIME_HI);
  // Icicles off the shoulder rim of glaze.
  icicles(ctx, 23.5 + bob, [[10.5, 3], [44.2, 3.6]]);
  // The neck, and the lid knocked askew like a helm, its brim shading the eyes.
  ctx.beginPath(); ctx.rect(19, 9 + bob, 15, 6); shade(ctx, CM_CLAY[2], CM_CLAY[0], 9, 15, 1.4);
  ctx.fillStyle = '#0a0e18'; ctx.fillRect(20.5, 9.6 + bob, 12.5, 3.6);
  slitEyes(ctx, [[26.4, 11.6 + bob], [31, 11.9 + bob]], 1.25, CM_EYE);
  // The lid: a domed clay cap with a knob, slid forward and down over the brow, rimed white, icicles off its edge.
  ctx.save(); ctx.translate(27, 9 + bob); ctx.rotate(0.22);
  ctx.beginPath(); ctx.moveTo(-10, 1.2); ctx.quadraticCurveTo(-9, -5.6, 0.5, -5.8); ctx.quadraticCurveTo(10, -5.6, 11, 1.2); ctx.closePath();
  shade(ctx, CM_CLAY[3], CM_CLAY[0], -5.8, 1.2, 1.3);
  ctx.save(); ctx.clip(); ctx.beginPath(); ctx.ellipse(-1.5, -5, 9, 3.2, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(234,246,255,0.9)'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.moveTo(-10, 1.2); ctx.quadraticCurveTo(-9, -5.6, 0.5, -5.8); ctx.quadraticCurveTo(10, -5.6, 11, 1.2); ctx.closePath(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
  ell(ctx, 0.5, -6.6, 2.2, 1.6); shade(ctx, RIME_HI, CM_CLAY[1], -8.2, -5, 1);
  ctx.beginPath(); ctx.moveTo(-11, 1.2); ctx.lineTo(12, 1.2); ctx.lineTo(11.4, 2.6); ctx.lineTo(-10.4, 2.6); ctx.closePath(); shade(ctx, CM_CLAY[2], CM_CLAY[0], 1.2, 2.6, 1);
  icicles(ctx, 2.6, [[-7, 2], [5.5, 2.6], [10, 3.4]]);
  ctx.restore();
  // Front arm with the ice-cased fist raised for the slam.
  limb(ctx, 41, 21 + bob, 47, 33 + bob + swing, 6.5, CM_CLAY[1]);
  ctx.beginPath(); ctx.moveTo(41.5, 32 + bob + swing); ctx.lineTo(52, 30.5 + bob + swing); ctx.lineTo(53, 40 + bob + swing); ctx.lineTo(42.5, 41.5 + bob + swing); ctx.closePath();
  shade(ctx, RIME_HI, RIME, 30, 42, 1.3);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(43.5, 33.5 + bob + swing); ctx.lineTo(50, 32.6 + bob + swing); ctx.stroke();
  spikes(ctx, [[47, 31 + bob + swing, 50, 30.6 + bob + swing, 49.6, 27 + bob + swing], [51.6, 33 + bob + swing, 52.4, 37 + bob + swing, 55, 34.6 + bob + swing]], RIME_HI, CM_FROST, 0.8);
}

// ------------------------------------------------------------------ the Wrackline
// A wrecked quay under the Hollow Tide: harbour grey-green, wet driftwood, rope, barnacles and
// pale surf (#7fd0e0, #bfe9ff). docs/design/wrackline.md.
const SURF = '#bfe9ff';

/** A few short surf arcs at the waterline, for things that swim or rise out of the water. */
function surf(ctx: Ctx, cx: number, cy: number, rx: number, phase: number, a = 0.8): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const r = rx * (0.55 + 0.25 * k) + phase;
    ctx.strokeStyle = `rgba(191,233,255,${a * (1 - k * 0.28)})`;
    ctx.lineWidth = 1.4 - k * 0.3;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.28, 0, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
  }
  ctx.restore();
}

/** Shoal Lurker: a lean grey-green eel-shark, spined fin and gaping jaw of teeth above the water, circling the rafts. Faces right. */
function drawShoalLurker(ctx: Ctx, _s: number, f: number): void {
  const sway = [2.2, 0.8, -2.2, -0.8][f];
  const bob = [0, -0.6, 0, -0.6][f];
  const gape = [0.6, 1.2, 0.6, 0.1][f];
  // Dark water around it, so it reads as swimming, not walking.
  ell(ctx, 18, 24, 15, 5); ctx.fillStyle = 'rgba(6,24,32,0.55)'; ctx.fill();
  // Forked tail fluke, sweeping.
  ctx.beginPath(); ctx.moveTo(8, 21 + bob); ctx.lineTo(0.5, 13 + bob + sway); ctx.lineTo(3.8, 20.5 + bob); ctx.lineTo(0.5, 28 + bob + sway * 0.4); ctx.closePath();
  shade(ctx, '#6f9488', '#24403a', 15, 27, 1);
  // Spined dorsal fin, ragged between the spines (menacing pass, 26 Nov).
  ctx.beginPath(); ctx.moveTo(12.5, 16.5 + bob); ctx.lineTo(14, 8 + bob + sway * 0.25); ctx.lineTo(16.4, 12.5 + bob); ctx.lineTo(18.8, 6 + bob + sway * 0.2);
  ctx.lineTo(20.5, 11.5 + bob); ctx.lineTo(23, 7.5 + bob + sway * 0.15); ctx.lineTo(24.2, 12.5 + bob); ctx.lineTo(26.6, 10 + bob); ctx.lineTo(27, 15.5 + bob); ctx.closePath();
  shade(ctx, '#9cc4b4', '#335a50', 6, 16, 1);
  // Body: lean and angular, a hooked snout over a gaping jaw.
  ctx.beginPath();
  ctx.moveTo(7, 22 + bob);
  ctx.quadraticCurveTo(14, 13 + bob + sway * 0.3, 24, 14.5 + bob);
  ctx.quadraticCurveTo(31, 15 + bob, 35.4, 18.4 + bob);
  ctx.lineTo(28.5, 20 + bob);
  ctx.lineTo(33.8, 21.8 + gape + bob);
  ctx.quadraticCurveTo(24, 25 + bob, 7, 22 + bob);
  ctx.closePath();
  shade(ctx, '#86ab9c', '#2c4a43', 13, 25);
  // The open maw and its teeth.
  ctx.beginPath(); ctx.moveTo(35, 18.6 + bob); ctx.lineTo(28.8, 20 + bob); ctx.lineTo(33.4, 21.6 + gape + bob); ctx.closePath(); ctx.fillStyle = '#0c1416'; ctx.fill();
  ctx.fillStyle = '#eef4ea';
  for (const t of [0.2, 0.45, 0.7, 0.92]) { const x = 29.2 + t * 5.4, y = 19.9 - t * 1.2 + bob; ctx.beginPath(); ctx.moveTo(x - 0.4, y); ctx.lineTo(x, y + 1.2); ctx.lineTo(x + 0.4, y - 0.1); ctx.fill(); }
  for (const t of [0.3, 0.6, 0.88]) { const x = 29.4 + t * 4, y = 20.4 + t * (1.2 + gape) + bob; ctx.beginPath(); ctx.moveTo(x - 0.4, y); ctx.lineTo(x, y - 1.1); ctx.lineTo(x + 0.4, y + 0.1); ctx.fill(); }
  // Pale belly line along the waterline.
  ctx.strokeStyle = 'rgba(214,236,228,0.75)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(12, 22.6 + bob); ctx.quadraticCurveTo(22, 23.8 + bob, 31, 22 + gape * 0.5 + bob); ctx.stroke();
  // Gill slits, old scars and barnacle specks.
  ctx.strokeStyle = 'rgba(16,36,32,0.85)'; ctx.lineWidth = 0.8;
  for (const x of [23.5, 25, 26.5]) { ctx.beginPath(); ctx.moveTo(x, 17 + bob); ctx.quadraticCurveTo(x - 0.8, 19 + bob, x, 21 + bob); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(214,236,228,0.6)'; ctx.lineWidth = 0.6;
  for (const [x, y] of [[13, 19.5], [17, 17.5]]) { ctx.beginPath(); ctx.moveTo(x, y + bob); ctx.lineTo(x + 2.4, y + 1.6 + bob); ctx.stroke(); }
  ctx.fillStyle = 'rgba(232,226,210,0.85)';
  for (const [x, y] of [[16, 18.5], [20, 16.5]]) { ctx.beginPath(); ctx.arc(x, y + bob, 0.8, 0, Math.PI * 2); ctx.fill(); }
  // A heavy brow over a cold, hungry slit eye.
  ctx.fillStyle = '#24403a';
  ctx.beginPath(); ctx.moveTo(27.4, 15.4 + bob); ctx.lineTo(32.2, 16.6 + bob); ctx.lineTo(31.6, 17.4 + bob); ctx.lineTo(27.8, 16.6 + bob); ctx.closePath(); ctx.fill();
  slitEyes(ctx, [[29.6, 17.4 + bob]], 1, SURF);
  surf(ctx, 18, 24.5, 13, sway * 0.4, 0.75);
}

/** Barge Hauler: a broad, slow dock-hand in an oilskin coat, a rope coil on one shoulder and an iron hook. Faces right. */
function drawBargeHauler(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const step = [1.6, 0, -1.6, 0][f];
  ell(ctx, 28, 51, 16, 3); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  // Boots.
  ctx.fillStyle = '#1c2422';
  ell(ctx, 21 - step, 49, 6, 3.6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
  ell(ctx, 34 + step, 49, 6, 3.6); ctx.fill(); ctx.stroke();
  // Rope coil slung over the back shoulder.
  ctx.save(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#8a6e48';
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(13, 27 + bob, 7 - k * 1.2, 9 - k * 1.4, -0.3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  // Oilskin coat: a heavy, flared trapezoid.
  ctx.beginPath();
  ctx.moveTo(16, 15 + bob); ctx.lineTo(40, 15 + bob); ctx.lineTo(45, 47 + bob * 0.5); ctx.lineTo(11, 47 + bob * 0.5); ctx.closePath();
  shade(ctx, '#557a72', '#1c2c2a', 15, 47, 1.7);
  // Wet sheen down the coat.
  ctx.strokeStyle = 'rgba(191,233,255,0.35)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(19, 18 + bob); ctx.lineTo(16, 44); ctx.stroke();
  // Toggle buttons.
  ctx.fillStyle = '#c8b48a';
  for (const y of [22, 29, 36]) { ctx.fillRect(28, y + bob, 3, 1.6); }
  // Shoulders and a thick neck under a sou'wester hat.
  ell(ctx, 28, 15 + bob, 13, 5); shade(ctx, '#5f857c', '#2a3e3a', 10, 20);
  // Menacing pass (25 Nov): a drowned man's face, grey-green and sunken, with a jaw of broken teeth.
  ell(ctx, 29, 10 + bob, 6.5, 5.8); shade(ctx, '#8aa294', '#3e524a', 4, 16);
  ctx.fillStyle = '#101614'; ctx.beginPath(); ctx.moveTo(28, 12.6 + bob); ctx.lineTo(35.4, 12 + bob); ctx.lineTo(34.4, 15.4 + bob); ctx.lineTo(28.6, 15 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4e8d4'; for (const x of [29.6, 31.6, 33.6]) { ctx.beginPath(); ctx.moveTo(x - 0.6, 12.5 + bob); ctx.lineTo(x, 14 + bob); ctx.lineTo(x + 0.6, 12.4 + bob); ctx.fill(); }
  ctx.fillStyle = 'rgba(220,230,210,0.7)'; for (const [x, y] of [[24.5, 12], [26, 14.5], [25, 9.5]]) { ell(ctx, x, y + bob, 0.9, 0.9); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(20, 7.5 + bob); ctx.quadraticCurveTo(29, -1 + bob, 38, 7.5 + bob); ctx.lineTo(40, 9 + bob); ctx.lineTo(18, 9 + bob); ctx.closePath();
  shade(ctx, '#e0c060', '#8a6a24', 1, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(22, 9 + bob, 15, 2.6);
  ctx.save(); ctx.fillStyle = '#9ff0d8'; ctx.shadowColor = '#9ff0d8'; ctx.shadowBlur = 4;
  for (const x of [30, 34]) { ctx.beginPath(); ctx.moveTo(x - 1.5, 9.6 + bob); ctx.lineTo(x + 1.6, 10.2 + bob); ctx.lineTo(x - 1.1, 11.2 + bob); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // Hook arm reaching forward: forearm, fist and an iron hook.
  limb(ctx, 39, 20 + bob, 47, 30 + bob - step * 0.3, 5, '#4a6a62');
  ell(ctx, 48, 31 + bob, 3.4, 3.2); shade(ctx, '#8aa294', '#3e524a', 28, 34, 1.1);
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(49, 33 + bob); ctx.lineTo(50, 40 + bob); ctx.arc(47.5, 40 + bob, 2.6, 0, Math.PI * 0.95); ctx.stroke();
  ctx.strokeStyle = '#b6c4c8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(49, 33 + bob); ctx.lineTo(50, 40 + bob); ctx.arc(47.5, 40 + bob, 2.6, 0, Math.PI * 0.95); ctx.stroke();
  ctx.restore();
}

/**
 * Hessa of the Ebb: tall and anchored on the drain. She rises out of a swirl of water from the waist,
 * kelp hair streaming back, a crown of shells, and a hooked anchor-staff planted in the drain.
 */
function drawHessa(ctx: Ctx, _s: number, f: number): void {
  const sway = [0, 2, 3, 1][f];
  const glowK = [0.8, 0.95, 1, 0.9][f];
  softGlow(ctx, 60, 70, 56, `rgba(127,208,224,${0.32 * glowK})`);
  // The water she rises from: a churning pool with foam arcs.
  ell(ctx, 60, 98, 42, 13); ctx.fillStyle = 'rgba(6,26,34,0.8)'; ctx.fill();
  ctx.save(); ctx.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    const a0 = f * 0.4 + k * (Math.PI / 2);
    ctx.strokeStyle = `rgba(191,233,255,${0.75 - k * 0.12})`; ctx.lineWidth = 2 - k * 0.3;
    ctx.beginPath(); ctx.ellipse(60, 98, 22 + k * 5, 7 + k * 1.6, 0, a0, a0 + 1.8); ctx.stroke();
  }
  ctx.restore();
  // Kelp hair streaming back behind her (drawn first, so it sits behind).
  ctx.save(); ctx.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    const y0 = 20 + k * 3.5;
    ctx.strokeStyle = k % 2 ? '#2f5a4a' : '#3f7260'; ctx.lineWidth = 4 - k * 0.3;
    ctx.beginPath(); ctx.moveTo(54, y0); ctx.bezierCurveTo(40, y0 + 8, 30 - sway, y0 + 18, 22 - sway * 1.4, y0 + 34 + k * 2); ctx.stroke();
  }
  ctx.restore();
  // Body: a long gown of sea-foam and grey-green water, narrowing into the pool.
  ctx.beginPath();
  ctx.moveTo(50, 30); ctx.quadraticCurveTo(60, 26, 70, 30);
  ctx.quadraticCurveTo(78, 58, 82, 92);
  ctx.quadraticCurveTo(60, 102, 38, 92);
  ctx.quadraticCurveTo(42, 58, 50, 30);
  ctx.closePath();
  shade(ctx, '#a8d4d0', '#1e4a52', 28, 96, 1.8);
  // Flowing folds that turn into water lines near the bottom.
  ctx.strokeStyle = 'rgba(234,250,255,0.55)'; ctx.lineWidth = 1.2;
  for (const [x0, x1] of [[54, 46], [60, 60], [66, 74]]) { ctx.beginPath(); ctx.moveTo(x0, 40); ctx.quadraticCurveTo((x0 + x1) / 2 + sway * 0.5, 66, x1, 92); ctx.stroke(); }
  // Barnacles crusting the hem.
  ctx.fillStyle = 'rgba(236,230,214,0.9)';
  for (const [x, y] of [[44, 86], [50, 90], [72, 88], [77, 84], [64, 92]]) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
  // Grasping tendrils trailing from the hem into the pool.
  ctx.save(); ctx.lineCap = 'round';
  for (const [x, d] of [[42, -1], [50, -0.4], [70, 0.5], [78, 1]] as const) {
    const w = (f + x) % 4 - 1.5;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x, 90); ctx.quadraticCurveTo(x + d * 6 + w, 98, x + d * 10 - w, 104); ctx.stroke();
    ctx.strokeStyle = '#3f7068'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 90); ctx.quadraticCurveTo(x + d * 6 + w, 98, x + d * 10 - w, 104); ctx.stroke();
  }
  ctx.restore();
  // Arms: one held out to call the tide, one gripping the anchor-staff.
  limb(ctx, 51, 36, 38, 52, 4.5, '#8cc0bc');
  limb(ctx, 69, 36, 84, 46, 4.5, '#8cc0bc');
  softGlow(ctx, 36, 54, 9, `rgba(191,233,255,${0.8 * glowK})`);
  // The anchor-staff, planted in the drain: a tall shaft with a hooked fluke below and a ring above.
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(86, 12); ctx.lineTo(86, 100); ctx.stroke();
  ctx.strokeStyle = '#7e8e92'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(86, 12); ctx.lineTo(86, 100); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.arc(86, 9, 4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(76, 92); ctx.quadraticCurveTo(86, 104, 96, 92); ctx.stroke();
  ctx.strokeStyle = '#a4b4b8'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(86, 9, 4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(76, 92); ctx.quadraticCurveTo(86, 104, 96, 92); ctx.stroke();
  ctx.restore();
  ell(ctx, 85, 46, 3.6, 3.2); shade(ctx, '#a8d8d4', '#4a7a78', 43, 49, 1.1);
  // Head: a drowned face, gaunt and grey-green, under a crown of jagged shells; cold surf-white slit eyes in dark
  // sunken sockets and a gaping mouth of needle teeth. Wet kelp hangs over the brow.
  ctx.beginPath();
  ctx.moveTo(52, 16); ctx.quadraticCurveTo(52, 9, 60, 9.5); ctx.quadraticCurveTo(68, 9, 68, 16);
  ctx.quadraticCurveTo(68, 24, 61, 31); ctx.quadraticCurveTo(59, 31.5, 58, 30); ctx.quadraticCurveTo(52, 24, 52, 16); ctx.closePath();
  shade(ctx, '#a8c8c0', '#3e6462', 9, 31, 1.5);
  for (const [x, y, r, h] of [[51.5, 12, 2.4, 6], [55.5, 9, 2.6, 8], [60, 7.5, 3, 10], [64.5, 9, 2.6, 8], [68.5, 12, 2.4, 6]]) {
    ctx.beginPath(); ctx.moveTo(x - r, y + 2); ctx.lineTo(x + (x - 60) * 0.12, y - h); ctx.lineTo(x + r, y + 2); ctx.closePath();
    shade(ctx, '#f4ead8', '#8a7458', y - h, y + 2, 0.9);
  }
  ctx.fillStyle = 'rgba(8,24,28,0.85)';
  for (const x of [56.2, 63.8]) { ell(ctx, x, 18.5, 2.8, 2.2, x < 60 ? 0.35 : -0.35); ctx.fill(); }
  slitEyes(ctx, [[56.4, 18.6], [64, 18.6]], 1.5, SURF);
  ctx.strokeStyle = 'rgba(14,34,38,0.9)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(53, 15); ctx.lineTo(58.5, 17); ctx.moveTo(67, 15); ctx.lineTo(61.5, 17); ctx.stroke();
  ell(ctx, 60, 25.5, 3.4, 3.2); ctx.fillStyle = '#06161a'; ctx.fill();
  fangRow(ctx, 56.8, 63.2, 23.3, 4, 2.2, '#eef4ee');
  fangRow(ctx, 57.2, 62.8, 28.6, 3, -1.8, '#eef4ee');
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = '#2f5a4a'; ctx.lineWidth = 1.6;
  for (const [x0, x1] of [[54, 52.5], [57, 56.5]]) { ctx.beginPath(); ctx.moveTo(x0, 11); ctx.quadraticCurveTo(x0 - 1, 16, x1, 22 + (f % 2)); ctx.stroke(); }
  ctx.restore();
  // Hooked claws on both hands.
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#e8f2ee'; ctx.lineWidth = 1.1;
  for (const [x, y, dx, dy] of [[37, 53, -4, 3], [38, 54, -3, 5], [39.5, 54.5, -1, 6], [84, 47, 3, 3], [85, 48, 1.5, 4.5]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx, y + dy * 0.4, x + dx * 0.6, y + dy); ctx.stroke();
  }
  ctx.restore();
  // Water running off her outstretched hand.
  ctx.strokeStyle = `rgba(127,208,224,${0.8 * glowK})`; ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(35 + k * 2, 56); ctx.lineTo(34 + k * 2, 64 + ((f + k) % 3) * 3); ctx.stroke(); }
}

/**
 * Oskel of the Pressworks: the stamping works' foreman, a barrel-bodied brute in oily olive coveralls and a riveted
 * leather apron. A box helmet with one amber visor slit, a pressure gauge on his chest whose needle swings, steam
 * puffing from two back stacks, a press lever held up in one fist and, on the other arm, a hydraulic piston that drives
 * a hazard-striped stamping die down and up (the Stamp and the Downstroke). Brass and steel, not forge red, so he
 * reads apart from Ondrel's anvil-giant. Faces right.
 */
function drawOskel(ctx: Ctx, _s: number, f: number): void {
  const push = [0, 4, 8, 4][f];
  const needle = [-0.9, -0.2, 0.7, 0.1][f];
  const puff = [0.5, 0.8, 1, 0.7][f];
  const STEEL_HI = '#a8b4a6';
  const STEEL_LO = '#28302a';
  const BRASS_HI = '#f0c66a';
  const BRASS_LO = '#6a4a1c';
  softGlow(ctx, 60, 64, 56, 'rgba(240,198,106,0.18)');
  // Steam from the two back stacks.
  for (const [x, k] of [[38, 0], [50, 1]] as const) {
    ctx.beginPath(); ctx.rect(x - 4, 14, 8, 20); shade(ctx, BRASS_HI, BRASS_LO, 14, 34, 1.4);
    softGlow(ctx, x - 2 - k * 2, 8 - puff * 4, 10 + puff * 4, `rgba(230,236,232,${0.55 * puff})`);
    softGlow(ctx, x - 6, 2 - puff * 2, 7 + puff * 3, `rgba(230,236,232,${0.3 * puff})`);
  }
  // Legs: heavy boots with brass toe caps.
  for (const x of [46, 72]) {
    limb(ctx, x, 84, x, 100, 11, '#3a4636');
    ctx.beginPath(); ctx.moveTo(x - 8, 108); ctx.lineTo(x - 7, 99); ctx.lineTo(x + 7, 99); ctx.quadraticCurveTo(x + 13, 102, x + 12, 108); ctx.closePath();
    shade(ctx, '#4a3a2a', '#1a120c', 99, 108, 1.4);
    ell(ctx, x + 8, 104, 4, 3.4); shade(ctx, BRASS_HI, BRASS_LO, 101, 107, 1);
  }
  // The lever arm (behind): a fist raised on a tall press lever with a red knob.
  limb(ctx, 42, 44, 30, 32, 8, '#4a5a46');
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(28, 64); ctx.lineTo(26, 16); ctx.stroke();
  ctx.strokeStyle = STEEL_HI; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(28, 64); ctx.lineTo(26, 16); ctx.stroke();
  ctx.restore();
  ell(ctx, 26, 13, 5, 5); shade(ctx, '#ff7a5a', '#8a1e14', 8, 18, 1.2);
  ell(ctx, 29, 31, 6, 5.5); shade(ctx, '#c49a7a', '#5a3a2a', 26, 37, 1.2);
  // Body: a barrel torso in oily olive coveralls.
  ctx.beginPath();
  ctx.moveTo(36, 40); ctx.quadraticCurveTo(60, 30, 84, 40);
  ctx.quadraticCurveTo(92, 62, 84, 88); ctx.quadraticCurveTo(60, 94, 36, 88);
  ctx.quadraticCurveTo(28, 62, 36, 40); ctx.closePath();
  shade(ctx, '#5c6c54', '#1a2018', 32, 92, 2);
  rimLight(ctx, 32, 60, 'rgba(240,198,106,0.55)', 1.2);
  // The apron, riveted down both sides.
  ctx.beginPath();
  ctx.moveTo(44, 50); ctx.lineTo(76, 50); ctx.lineTo(80, 92); ctx.quadraticCurveTo(60, 97, 40, 92); ctx.closePath();
  shade(ctx, '#7a5638', '#2a1a10', 50, 96, 1.6);
  ctx.fillStyle = BRASS_HI;
  for (let y = 56; y <= 88; y += 8) for (const x of [47 - (y - 50) * 0.1, 73 + (y - 50) * 0.1]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill(); }
  // The pressure gauge on his chest: a brass dial whose needle swings with the press.
  ell(ctx, 60, 60, 8, 8); shade(ctx, BRASS_HI, BRASS_LO, 52, 68, 1.4);
  ell(ctx, 60, 60, 5.6, 5.6); ctx.fillStyle = '#f4ecd8'; ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(20,16,12,0.7)'; ctx.lineWidth = 0.8;
  for (let k = 0; k < 5; k++) { const a = -2.4 + k * 0.6; ctx.beginPath(); ctx.moveTo(60 + Math.cos(a) * 4.2, 60 + Math.sin(a) * 4.2); ctx.lineTo(60 + Math.cos(a) * 5.4, 60 + Math.sin(a) * 5.4); ctx.stroke(); }
  ctx.strokeStyle = '#c42a1e'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(60, 60); ctx.lineTo(60 + Math.cos(needle - Math.PI / 2) * 4.6, 60 + Math.sin(needle - Math.PI / 2) * 4.6); ctx.stroke();
  ctx.restore();
  // Head: a riveted iron helm hunched low, two bent horn-pipes, a brow plate cut into an angry V over the amber slit,
  // and a jaw of iron teeth where a face should be.
  spikes(ctx, [[49, 24, 53, 19, 42, 6], [67, 19, 71, 24, 80, 6]], STEEL_HI, STEEL_LO, 1.4);
  ctx.beginPath();
  ctx.moveTo(47, 40); ctx.lineTo(47, 22); ctx.quadraticCurveTo(48, 14, 60, 13); ctx.quadraticCurveTo(72, 14, 73, 22); ctx.lineTo(73, 40); ctx.lineTo(60, 43); ctx.closePath();
  shade(ctx, STEEL_HI, STEEL_LO, 13, 43, 1.8);
  // The visor: a V slit that dips at the centre, so the glow reads as a scowl.
  ctx.beginPath(); ctx.moveTo(50, 21); ctx.lineTo(61, 25.5); ctx.lineTo(72, 21); ctx.lineTo(72, 26); ctx.lineTo(61, 30); ctx.lineTo(50, 26); ctx.closePath();
  ctx.fillStyle = '#120c08'; ctx.fill();
  ctx.save(); ctx.shadowColor = '#ffb84a'; ctx.shadowBlur = 6; ctx.fillStyle = '#ffb84a';
  ctx.beginPath(); ctx.moveTo(52, 23.2); ctx.lineTo(61, 27); ctx.lineTo(70, 23.2); ctx.lineTo(70, 25); ctx.lineTo(61, 28.6); ctx.lineTo(52, 25); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(47, 19); ctx.lineTo(61, 24.5); ctx.lineTo(73, 19); ctx.stroke();
  // The jaw grille: dark slot, iron teeth meeting.
  ctx.beginPath(); ctx.rect(53, 32, 16, 6); ctx.fillStyle = '#1a0e08'; ctx.fill();
  fangRow(ctx, 53, 69, 32, 5, 3, '#c4ccc0');
  fangRow(ctx, 53, 69, 38, 5, -2.6, '#c4ccc0');
  ctx.fillStyle = '#d8e0d4';
  for (const [x, y] of [[50, 17], [71, 17], [50, 36], [71, 36], [60, 15.5]]) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, Math.PI * 2); ctx.fill(); }
  // A spiked collar plate over the press shoulder.
  spikes(ctx, [[76, 40, 81, 38, 82, 28], [82, 39, 87, 42, 91, 32]], STEEL_HI, STEEL_LO, 1.1);
  // The press arm: a shoulder, a brass piston cylinder and the stamping die it drives down.
  limb(ctx, 80, 44, 92, 50, 9, '#4a5a46');
  ctx.beginPath(); ctx.rect(87, 42, 14, 24); shade(ctx, BRASS_HI, BRASS_LO, 42, 66, 1.6);
  ctx.strokeStyle = 'rgba(40,26,8,0.6)'; ctx.lineWidth = 1;
  for (const y of [48, 54, 60]) { ctx.beginPath(); ctx.moveTo(87, y); ctx.lineTo(101, y); ctx.stroke(); }
  ctx.beginPath(); ctx.rect(91.5, 66, 5, 8 + push); shade(ctx, '#e8eee6', '#7a867a', 66, 74 + push, 1.2);
  const dy = 74 + push;
  ctx.beginPath(); ctx.rect(80, dy, 28, 14); shade(ctx, STEEL_HI, STEEL_LO, dy, dy + 14, 1.8);
  // Hazard stripes on the die's face.
  ctx.save();
  ctx.beginPath(); ctx.rect(81, dy + 9, 26, 4); ctx.clip();
  ctx.fillStyle = '#f2c230'; ctx.fillRect(81, dy + 9, 26, 4);
  ctx.fillStyle = '#16120c';
  for (let x = 76; x < 110; x += 6) { ctx.beginPath(); ctx.moveTo(x, dy + 13); ctx.lineTo(x + 3, dy + 13); ctx.lineTo(x + 7, dy + 9); ctx.lineTo(x + 4, dy + 9); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#d8e0d4';
  for (const x of [84, 104]) { ctx.beginPath(); ctx.arc(x, dy + 4, 1.2, 0, Math.PI * 2); ctx.fill(); }
}

/** Hoarfrost Weaver: a thin robed caster holding a spindle that spins threads of ice. Faces right. */
function drawHoarfrostWeaver(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const spin = f * (Math.PI / 4);
  ctx.fillStyle = '#121828';
  ell(ctx, 18, 46, 6, 1.8); ctx.fill();
  // Robe: tall and narrow, frayed at the hem.
  ctx.beginPath();
  ctx.moveTo(17, 10 + bob); ctx.quadraticCurveTo(25, 12 + bob, 26, 26);
  ctx.lineTo(28, 45); ctx.lineTo(24, 42); ctx.lineTo(20, 46); ctx.lineTo(16, 42); ctx.lineTo(11, 45);
  ctx.lineTo(12, 26); ctx.quadraticCurveTo(12, 12 + bob, 17, 10 + bob);
  ctx.closePath();
  shade(ctx, '#4a5a7a', '#141a2a', 10, 46, 1.3);
  rimLight(ctx, 10, 30, 'rgba(200,230,255,0.6)', 1);
  // Hood and a cold face.
  ell(ctx, 18.5, 9 + bob, 5.5, 6);
  shade(ctx, '#5a6c8e', '#1c2436', 3, 15, 1.2);
  ell(ctx, 19.8, 10 + bob, 3.2, 3.6); ctx.fillStyle = '#070a12'; ctx.fill();
  eyes(ctx, [[19.4, 9.6 + bob], [21.6, 9.6 + bob]], 0.8, '#cfeaff');
  // Arm reaching out with the spindle.
  limb(ctx, 22, 20 + bob, 30, 22 + bob, 2.6, '#3e4c6a');
  softGlow(ctx, 33, 22 + bob, 8, 'rgba(160,220,255,0.6)');
  ctx.save();
  ctx.translate(33, 22 + bob);
  ctx.strokeStyle = RIME_HI; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
  // Threads wound round it, turning.
  ctx.strokeStyle = 'rgba(180,225,255,0.85)'; ctx.lineWidth = 0.9;
  for (let k = 0; k < 3; k++) { ell(ctx, 0, 0, 3.4, 1.4, spin + (k * Math.PI) / 3); ctx.stroke(); }
  ctx.restore();
  // A loose thread trailing to the ground.
  ctx.save(); ctx.strokeStyle = 'rgba(180,225,255,0.6)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(33, 29 + bob); ctx.quadraticCurveTo(36 + bob, 38, 32, 46); ctx.stroke(); ctx.restore();
}

/**
 * Nhevra, the Cold Hearth: the dead forge's heart, a great stone hearth gone white with
 * frost, with a cold blue flame burning in its mouth and icicles hanging from the lintel.
 */
function drawNhevra(ctx: Ctx, _s: number, f: number): void {
  const flick = [0, -3, -5, -2][f];
  const glow = [0.75, 0.9, 1, 0.85][f];
  softGlow(ctx, 60, 64, 56, `rgba(120,190,255,${0.3 * glow})`);
  // Chimney stacks, frosted.
  for (const x of [34, 86]) {
    ctx.beginPath(); ctx.rect(x - 7, 8, 14, 30);
    shade(ctx, '#d8e8f6', '#3c4c68', 8, 38, 1.8);
    ctx.fillStyle = 'rgba(234,246,255,0.9)'; ctx.fillRect(x - 8, 6, 16, 4);
  }
  // Stone arms braced on the floor either side, frosted knuckles.
  for (const side of [-1, 1]) {
    limb(ctx, 60 + side * 40, 60, 60 + side * 50, 96, 11, '#56667e');
    ell(ctx, 60 + side * 50, 100, 9, 7);
    shade(ctx, RIME_HI, '#4a5a74', 93, 107, 1.6);
  }
  // The hearth body: a stone arch.
  ctx.beginPath();
  ctx.moveTo(18, 108); ctx.lineTo(18, 46); ctx.quadraticCurveTo(60, 22, 102, 46); ctx.lineTo(102, 108); ctx.closePath();
  shade(ctx, '#9aacc4', '#1a2238', 30, 108, 2.4);
  rimLight(ctx, 30, 70, 'rgba(234,246,255,0.8)', 1.4);
  // Stone courses under the frost.
  ctx.save();
  ctx.beginPath(); ctx.moveTo(18, 108); ctx.lineTo(18, 46); ctx.quadraticCurveTo(60, 22, 102, 46); ctx.lineTo(102, 108); ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(30,40,64,0.45)'; ctx.lineWidth = 1.2;
  for (let y = 52; y < 108; y += 10) { ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(102, y); ctx.stroke(); }
  for (let y = 52, r = 0; y < 108; y += 10, r++) for (let x = 18 + (r % 2) * 9; x < 102; x += 18) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 10); ctx.stroke(); }
  ctx.restore();
  // The mouth: dark, with the cold flame burning inside.
  ctx.beginPath();
  ctx.moveTo(36, 104); ctx.lineTo(36, 78); ctx.quadraticCurveTo(60, 60, 84, 78); ctx.lineTo(84, 104); ctx.closePath();
  ctx.fillStyle = '#04060c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  softGlow(ctx, 60, 90, 26, `rgba(140,210,255,${0.85 * glow})`);
  flameTongue(ctx, 60, 104, 13, 60 + flick * 0.4, 62 + flick, '#f2fbff', '#7fd0ff', '#2a5aa8');
  flameTongue(ctx, 50, 104, 7, 46 - flick * 0.3, 78 - flick * 0.5, '#e6f6ff', '#6ab8f0', '#244a90');
  flameTongue(ctx, 70, 104, 7, 74 + flick * 0.3, 76 + flick * 0.3, '#e6f6ff', '#6ab8f0', '#244a90');
  // A frowning brow cracked across the arch, with two cold eyes burning in the stone.
  for (const x of [47, 73]) { ell(ctx, x, 58, 7, 5); ctx.fillStyle = '#05080f'; ctx.fill(); }
  cracks(ctx, [[[38, 50], [47, 54], [56, 52]], [[82, 50], [73, 54], [64, 52]]], `rgba(140,210,255,${glow})`, 2);
  eyes(ctx, [[47, 58], [73, 58]], 3.4, '#bfe6ff');
  // Icicles hanging from the lintel.
  for (const [x, l] of [[30, 10], [40, 16], [50, 8], [70, 9], [80, 15], [90, 11]]) {
    ctx.beginPath(); ctx.moveTo(x - 3, 47 - (x > 40 && x < 80 ? 9 : 2)); ctx.lineTo(x, 47 + l - (x > 40 && x < 80 ? 9 : 2)); ctx.lineTo(x + 3, 47 - (x > 40 && x < 80 ? 9 : 2)); ctx.closePath();
    shade(ctx, RIME_HI, RIME, 40, 60, 0.9);
  }
  // Hearthstone base.
  ctx.beginPath(); ctx.rect(12, 104, 96, 10);
  shade(ctx, '#9cb2c8', RIME_LO, 104, 114, 2);
}

/** One tongue of flame from (x, y0) up to a tip at (tx, ty), `w` wide at the base. */
function flameTongue(ctx: Ctx, x: number, y0: number, w: number, tx: number, ty: number, hi: string, mid: string, lo: string): void {
  ctx.beginPath();
  ctx.moveTo(x - w, y0);
  ctx.bezierCurveTo(x - w * 1.25, y0 - (y0 - ty) * 0.45, tx - w * 0.35, ty + (y0 - ty) * 0.3, tx, ty);
  ctx.bezierCurveTo(tx + w * 0.35, ty + (y0 - ty) * 0.3, x + w * 1.25, y0 - (y0 - ty) * 0.45, x + w, y0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, ty, 0, y0);
  g.addColorStop(0, hi);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

/** A flame tongue with a thin warm edge instead of the ink outline, for small licks where the outline would
 * swallow the fire (the Regent's crown at raid scale, the Decree seal). */
function flameLick(ctx: Ctx, x: number, y0: number, w: number, tx: number, ty: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w, y0);
  ctx.bezierCurveTo(x - w * 1.25, y0 - (y0 - ty) * 0.45, tx - w * 0.35, ty + (y0 - ty) * 0.3, tx, ty);
  ctx.bezierCurveTo(tx + w * 0.35, ty + (y0 - ty) * 0.3, x + w * 1.25, y0 - (y0 - ty) * 0.45, x + w, y0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, ty, 0, y0);
  g.addColorStop(0, '#fff6c8'); g.addColorStop(0.45, '#ffc050'); g.addColorStop(1, '#ff6a24');
  ctx.save();
  ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 5;
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
  ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(160,40,10,0.8)'; ctx.stroke();
}

/**
 * Ysmeret, the Twofold Flame (the Ashvents' group boss): a fire spirit rising out of a
 * basalt hearth, two flames wound into one. The gold flame on the left and the rose flame
 * on the right share a split obsidian mask, and each reaches an arm down toward its vent.
 */
function drawYsmeret(ctx: Ctx, _s: number, f: number): void {
  const sway = [0, 2.5, 0, -2.5][f];
  const lick = [0, -4, -7, -3][f];
  const heat = [0.8, 0.95, 1, 0.9][f];
  const GOLD = ['#fff3c4', '#ffc861', '#d9641c'] as const;
  const ROSE = ['#ffe0ea', '#ff6b8a', '#8a1f3c'] as const;
  softGlow(ctx, 60, 64, 54, `rgba(255,140,70,${0.35 * heat})`);
  // Arms: a wisp of each flame curling down and out toward its vent.
  ctx.save();
  ctx.lineCap = 'round';
  for (const [side, col] of [[-1, GOLD], [1, ROSE]] as const) {
    ctx.strokeStyle = INK; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(60 + side * 14, 64); ctx.quadraticCurveTo(60 + side * 44, 58 + sway * side, 60 + side * 50, 84); ctx.stroke();
    ctx.strokeStyle = col[1]; ctx.lineWidth = 6.5; ctx.stroke();
    ctx.strokeStyle = col[0]; ctx.lineWidth = 2; ctx.stroke();
    softGlow(ctx, 60 + side * 50, 86, 9, side < 0 ? 'rgba(255,200,97,0.9)' : 'rgba(255,107,138,0.9)', heat);
  }
  ctx.restore();
  // The two flames, each leaning across the other.
  // Side tongues first, so the main flames overlap them.
  flameTongue(ctx, 40, 96, 9, 28 - sway, 44 + lick * 0.5, GOLD[0], GOLD[1], GOLD[2]);
  flameTongue(ctx, 46, 96, 8, 40 + sway * 0.6, 30 - lick * 0.4, GOLD[0], GOLD[1], GOLD[2]);
  flameTongue(ctx, 80, 96, 9, 92 + sway, 42 - lick * 0.3, ROSE[0], ROSE[1], ROSE[2]);
  flameTongue(ctx, 74, 96, 8, 80 - sway * 0.6, 28 + lick * 0.5, ROSE[0], ROSE[1], ROSE[2]);
  flameTongue(ctx, 50, 98, 15, 66 + sway, 6 + lick, GOLD[0], GOLD[1], GOLD[2]);
  flameTongue(ctx, 70, 98, 15, 54 - sway, 10 + lick * 0.6, ROSE[0], ROSE[1], ROSE[2]);
  // Hot cores where they cross.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  flameTongue(ctx, 60, 96, 8, 60 + sway * 0.5, 40 + lick * 0.5, 'rgba(255,255,240,0.9)', 'rgba(255,220,150,0.6)', 'rgba(255,140,60,0)');
  ctx.restore();
  // The split mask: obsidian, gold eyes on one side, rose on the other.
  ell(ctx, 60, 54, 15, 17);
  shade(ctx, '#3a2a2e', '#0e0809', 37, 71, 1.8);
  ctx.save();
  ell(ctx, 60, 54, 15, 17); ctx.clip();
  ctx.strokeStyle = `rgba(255,200,140,${0.8 * heat})`; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(60, 37); ctx.lineTo(58, 46); ctx.lineTo(62, 54); ctx.lineTo(59, 63); ctx.lineTo(61, 72); ctx.stroke();
  ctx.restore();
  eyes(ctx, [[53, 52]], 2.6, '#ffc861');
  eyes(ctx, [[67, 52]], 2.6, '#ff6b8a');
  // The basalt hearth it rises from, with two glowing vent mouths.
  ell(ctx, 60, 100, 34, 11);
  shade(ctx, '#3c3236', '#141012', 89, 111, 2);
  ell(ctx, 60, 97, 26, 6);
  const mouth = ctx.createRadialGradient(60, 97, 2, 60, 97, 26);
  mouth.addColorStop(0, `rgba(255,236,170,${heat})`);
  mouth.addColorStop(0.5, `rgba(255,140,50,${0.9 * heat})`);
  mouth.addColorStop(1, 'rgba(120,30,20,0.9)');
  ctx.fillStyle = mouth;
  ctx.fill();
  cracks(ctx, [[[30, 102], [36, 106], [34, 110]], [[88, 102], [84, 107], [88, 110]]], `rgba(255,179,71,${heat})`, 1.2);
  // Sparks.
  ctx.save();
  for (const [x, y, r] of [[34, 30], [86, 26], [44, 12], [80, 44]].map(([x, y], k) => [x + ((k + f) % 2) * 2, y - f * 2, 1.4 + (k % 2)] as const)) {
    softGlow(ctx, x, y, r * 3, 'rgba(255,200,120,0.8)');
    ctx.fillStyle = '#fff1c8'; ell(ctx, x, y, r, r); ctx.fill();
  }
  ctx.restore();
}

function drawOndrel(ctx: Ctx, s: number, f: number): void {
  const lift = [0, 3, 6, 3][f];
  const heat = [0.75, 0.9, 1, 0.9][f];
  const STEEL_HI = '#9aa3b8';
  const STEEL_LO = '#262a36';
  // Legs: thick iron greaves.
  for (const x of [42, 78]) {
    ctx.beginPath();
    ctx.moveTo(x - 11, 92); ctx.lineTo(x + 11, 92); ctx.lineTo(x + 13, 112); ctx.lineTo(x - 13, 112); ctx.closePath();
    shade(ctx, '#3e3a46', '#121016', 92, 112, 2);
  }
  // Left arm hanging, fist of slag.
  limb(ctx, 30, 52, 18, 84, 13, '#3a3642');
  softGlow(ctx, 17, 87, 9, `rgba(255,140,60,${0.7 * heat})`);
  ell(ctx, 17, 87, 7, 6);
  shade(ctx, '#ffb347', '#a8381a', 81, 93, 2);
  // The great hammer, held up and back in the right hand.
  const hx = 96;
  const hy = 68 - lift;
  limb(ctx, 88, 52, hx, hy, 12, '#3a3642');
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.35 - lift * 0.02);
  limb(ctx, 0, 10, 0, -36, 4.5, '#5b3a24');
  ctx.beginPath();
  ctx.rect(-15, -50, 30, 17);
  shade(ctx, STEEL_HI, STEEL_LO, -50, -33, 2.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-13, -48); ctx.lineTo(13, -48); ctx.stroke();
  cracks(ctx, [[[-6, -46], [-2, -41], [-6, -36]]], '#ffb347', 1.2);
  ctx.restore();
  // Body: a broad iron cuirass narrowing to the hips.
  ctx.beginPath();
  ctx.moveTo(26, 46);
  ctx.quadraticCurveTo(60, 34, 94, 46);
  ctx.lineTo(86, 94);
  ctx.quadraticCurveTo(60, 100, 34, 94);
  ctx.closePath();
  shade(ctx, '#4a4652', '#141218', 40, 98, 2.4);
  rimLight(ctx, 36, 70, 'rgba(255,170,110,0.45)', 1.2);
  // Riveted plate seams with slag glowing through.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(26, 46); ctx.quadraticCurveTo(60, 34, 94, 46); ctx.lineTo(86, 94); ctx.quadraticCurveTo(60, 100, 34, 94); ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = `rgba(255,150,60,${0.85 * heat})`;
  ctx.lineWidth = 2;
  for (const y of [78, 88]) { ctx.beginPath(); ctx.moveTo(20, y); ctx.quadraticCurveTo(60, y + 4, 100, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(15,10,12,0.7)';
  for (const [x, y] of [[36, 82], [48, 84], [72, 84], [84, 82]]) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  cracks(ctx, [[[32, 66], [38, 72], [34, 80]], [[88, 64], [84, 72], [88, 78]]], `rgba(255,179,71,${heat})`, 1.4);
  // The anvil chest: flat face, waist and a horn pointing forward (right).
  ctx.beginPath();
  ctx.moveTo(36, 52); ctx.lineTo(80, 52);
  ctx.quadraticCurveTo(96, 53, 104, 58);
  ctx.quadraticCurveTo(92, 61, 80, 62);
  ctx.lineTo(74, 62); ctx.lineTo(70, 72); ctx.lineTo(46, 72); ctx.lineTo(42, 62); ctx.lineTo(36, 62);
  ctx.closePath();
  shade(ctx, '#b4bccd', '#3a3f4e', 52, 72, 2.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(38, 53.5); ctx.lineTo(80, 53.5); ctx.stroke();
  softGlow(ctx, 58, 66, 9, `rgba(255,150,60,${0.55 * heat})`);
  // Shoulder pauldrons.
  for (const x of [28, 92]) {
    ell(ctx, x, 46, 14, 10);
    shade(ctx, '#5a5562', '#1a181f', 36, 56, 2.2);
  }
  // Spikes along both pauldrons and slag claws on the hanging fist.
  spikes(ctx, [[18, 40, 24, 38, 14, 26], [26, 37, 32, 37, 26, 24], [34, 38, 38, 40, 38, 28], [86, 38, 90, 37, 86, 26], [92, 37, 98, 38, 96, 23], [100, 40, 104, 44, 108, 30]], '#8a8494', '#1a181f');
  spikes(ctx, [[12, 90, 16, 92, 9, 99], [16, 92, 20, 92, 16, 101], [20, 91, 23, 89, 23, 99]], '#ffd27a', '#8a2a14', 0.9);
  // Head: a horned war-helm sunk between the shoulders, a jutting brow over an angry visor and a jaw of iron fangs.
  spikes(ctx, [[49, 30, 53, 26, 40, 12], [67, 26, 71, 30, 82, 10]], '#c9c2b4', '#3a3440', 1.4);
  ctx.beginPath();
  ctx.moveTo(47, 46); ctx.lineTo(46, 28); ctx.quadraticCurveTo(60, 17, 74, 28); ctx.lineTo(73, 46); ctx.lineTo(60, 50); ctx.closePath();
  shade(ctx, '#55505e', '#16141a', 18, 50, 2.2);
  // The visor: a V-shaped slit under a heavy brow, so the hot eyes glare down.
  ctx.beginPath(); ctx.moveTo(49, 31); ctx.lineTo(60, 35.5); ctx.lineTo(71, 31); ctx.lineTo(71, 36.5); ctx.lineTo(60, 40); ctx.lineTo(49, 36.5); ctx.closePath();
  ctx.fillStyle = '#120a08'; ctx.fill();
  softGlow(ctx, 60, 36, 10, `rgba(255,120,40,${0.7 * heat})`);
  slitEyes(ctx, [[55, 35.6], [65, 35.6]], 2.4, '#ffcf55');
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(47, 29); ctx.lineTo(60, 34); ctx.lineTo(73, 29); ctx.stroke();
  // The jaw grille: a dark mouth slot with iron fangs above and below, slag glowing behind.
  ctx.beginPath(); ctx.rect(52, 41, 16, 6); ctx.fillStyle = `rgba(120,30,14,${0.9 * heat})`; ctx.fill();
  fangRow(ctx, 52, 68, 41, 5, 3.4, '#c8c2b8');
  fangRow(ctx, 52, 68, 47, 4, -2.6, '#c8c2b8');
  // A crest of three iron blades.
  spikes(ctx, [[57, 22, 59, 21, 56, 12], [59.5, 20.5, 61.5, 20.5, 61, 9], [62, 21, 64, 22, 66, 13]], '#7a7486', '#1a181f', 1);
  void s;
}

// ------------------------------------------------------------------ the Hammerdeep's foes (CP5)
// docs/design/hammerdeep-foes.md and world.md: Court clay fitted with stolen Wick iron, the Iron Uncle's pride. Clay
// from style.ts MASTER.clay, iron from MASTER.iron and the Hammerdeep's steel-blue accent, embers from MASTER.fire. Each
// keeps the size and frames of the Kiln foe it fights as, so hit boxes, bars and draw calls don't change.
const HD_IRON = ['#23262b', '#414750', '#646c76', '#8a929c'] as const;
const HD_STEEL = '#3e5168';
const HD_CLAY = ['#6b4a3a', '#8e6248', '#b5835e', '#d9ae82'] as const;
const HD_EMBER = '#f07a1f';
const HD_HOT = '#ffa040';
const HD_BONE = '#ede3cf';

/** A row of rivet heads: dark dot with a pale glint. */
function rivets(ctx: Ctx, pts: [number, number][], r = 0.7): void {
  ctx.save();
  for (const [x, y] of pts) {
    ctx.fillStyle = HD_IRON[0]; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = HD_IRON[3]; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/**
 * Andiron (charger, fights as the Hound): a fireplace dog come alive. A lean clay hound with ember seams, legs of
 * wrought iron ending in curled feet, an iron bar riveted down its spine (where the logs once lay) and the andiron's
 * tall post rising from its shoulders, capped with a brass knob. Its snout is an iron jaw plate with a fire in its
 * throat. Faces right.
 */
function drawAndiron(ctx: Ctx, _s: number, f: number): void {
  const a = [0.5, 0.15, -0.5, -0.15][f];
  const bob = [0, -0.8, 0, -0.8][f];
  // Wrought-iron legs with curled scroll feet.
  for (const [x, k] of [[10, a], [13, -a], [22, -a], [25, a]] as [number, number][]) {
    const fx = x + Math.sin(k) * 5;
    limb(ctx, x, 21 + bob, fx, 28, 1.7, HD_IRON[1]);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(fx + 1.2, 28.2, 1.3, Math.PI, Math.PI * 2.5); ctx.stroke();
    ctx.strokeStyle = HD_IRON[3]; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(fx + 1.2, 28.2, 1.3, Math.PI, Math.PI * 2.5); ctx.stroke();
    ctx.restore();
  }
  // Tail: a stub of iron bar, an ember still caught on its end.
  limb(ctx, 9, 18 + bob, 3.5, 15 + bob - a * 2, 1.6, HD_IRON[2]);
  softGlow(ctx, 3.5, 15 + bob - a * 2, 3.2, 'rgba(255,160,64,0.95)');
  // Body: lean fired clay with a tucked belly.
  ctx.beginPath();
  ctx.moveTo(8, 18 + bob);
  ctx.quadraticCurveTo(14, 13 + bob, 25, 14 + bob);
  ctx.quadraticCurveTo(29, 17 + bob, 26, 22 + bob);
  ctx.quadraticCurveTo(19, 21 + bob, 15, 23 + bob);
  ctx.quadraticCurveTo(9, 23 + bob, 8, 18 + bob);
  ctx.closePath();
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 13, 24);
  cracks(ctx, [[[11, 19 + bob], [14, 20.5 + bob], [17, 19.5 + bob]], [[19, 18 + bob], [21, 20.5 + bob]]], HD_EMBER, 0.9);
  // The log bar down its spine, riveted on.
  ctx.beginPath();
  ctx.moveTo(7.5, 16.6 + bob); ctx.quadraticCurveTo(15, 12.2 + bob, 25.5, 13 + bob);
  ctx.lineTo(25.5, 15.4 + bob); ctx.quadraticCurveTo(15, 14.6 + bob, 8, 18.6 + bob); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[1], 12, 18.6, 0.9);
  rivets(ctx, [[11, 15.4 + bob], [15.5, 13.9 + bob], [20, 13.5 + bob]], 0.55);
  // The andiron's post, standing up from the shoulders, with its brass knob.
  ctx.beginPath(); ctx.rect(21.6, 5.5 + bob, 2.4, 9); shade(ctx, HD_IRON[3], HD_IRON[0], 5.5, 14.5, 0.9);
  ctx.beginPath(); ctx.rect(20.8, 9 + bob, 4, 1.4); shade(ctx, HD_IRON[2], HD_IRON[0], 9, 10.4, 0.6);
  ell(ctx, 22.8, 4.4 + bob, 2.3, 2.3); shade(ctx, '#ede3cf', '#9c7a3c', 2, 6.7, 0.9);
  // Head held low: a clay skull with an iron collar and an iron jaw plate for a snout.
  ell(ctx, 27.5, 17.5 + bob, 4.8, 4.1);
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 13, 22);
  ctx.beginPath(); ctx.moveTo(23.4, 14.6 + bob); ctx.lineTo(25.4, 14 + bob); ctx.lineTo(25, 21.8 + bob); ctx.lineTo(23, 21.4 + bob); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[1], 14, 22, 0.8);
  ctx.beginPath(); ctx.moveTo(27.6, 14.4 + bob); ctx.lineTo(35.8, 16.2 + bob); ctx.lineTo(35.2, 18.2 + bob); ctx.lineTo(28.6, 18.8 + bob); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[0], 14, 19, 1);
  ctx.beginPath(); ctx.moveTo(28.5, 20.2 + bob); ctx.lineTo(34.4, 23.4 + bob); ctx.lineTo(33.4, 24.4 + bob); ctx.lineTo(28, 22.2 + bob); ctx.closePath();
  shade(ctx, HD_IRON[2], HD_IRON[0], 20, 24, 1);
  ctx.fillStyle = '#1c0604';
  ctx.beginPath(); ctx.moveTo(28.6, 18.8 + bob); ctx.lineTo(35.2, 18.2 + bob); ctx.lineTo(34.4, 23.4 + bob); ctx.lineTo(28.5, 20.2 + bob); ctx.closePath(); ctx.fill();
  softGlow(ctx, 31.5, 20 + bob, 2.6, 'rgba(255,160,64,0.95)');
  ctx.fillStyle = HD_BONE;
  for (const x of [30.4, 32.2, 34]) { ctx.beginPath(); ctx.moveTo(x - 0.55, 18.7 + bob - (x - 30) * 0.1); ctx.lineTo(x, 20.4 + bob); ctx.lineTo(x + 0.55, 18.6 + bob - (x - 30) * 0.1); ctx.fill(); }
  for (const x of [30, 32.6]) { ctx.beginPath(); ctx.moveTo(x - 0.5, 21 + bob + (x - 30) * 0.5); ctx.lineTo(x + 0.2, 19.4 + bob + (x - 30) * 0.4); ctx.lineTo(x + 0.7, 21.1 + bob + (x - 30) * 0.5); ctx.fill(); }
  rivets(ctx, [[29.4, 16 + bob]], 0.5);
  // Ears pinned back, and a slit of fire for an eye under the iron.
  ctx.fillStyle = HD_CLAY[0];
  ctx.beginPath(); ctx.moveTo(26, 14.4 + bob); ctx.lineTo(23.6, 11.4 + bob); ctx.lineTo(28, 13.8 + bob); ctx.fill();
  slitEyes(ctx, [[29.6, 15.6 + bob]], 0.9, HD_HOT);
}

/**
 * Anvil Guard (caster, fights as the Crock): a big Court clay brute in Wick armour a size too big. An iron bucket helm
 * slips down over its face with fire behind the eye slit, a fanged clay jaw juts out under the rim, one shoulder wears
 * a stolen pauldron and its front fist is a whole anvil, held up for the Ground Pound. Faces right.
 */
function drawAnvilGuard(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1.2, 0, -1.2][f];
  const swing = [2, 0, -2, 0][f];
  // Feet in iron sabatons.
  for (const x of [25 - swing, 39 + swing]) { ell(ctx, x, 56, 6.2, 4); shade(ctx, HD_IRON[2], HD_IRON[0], 52, 60, 1.4); }
  // Back arm: clay, an iron cuff, a clay fist.
  limb(ctx, 18, 26 + bob, 11, 40 + bob - swing, 7, HD_CLAY[0]);
  ell(ctx, 11, 42 + bob - swing, 4.6, 4.6); shade(ctx, HD_CLAY[1], HD_CLAY[0], 38, 47, 1.2);
  ctx.beginPath(); ctx.rect(10, 35 + bob - swing, 6, 3); shade(ctx, HD_IRON[3], HD_IRON[1], 35, 38, 0.9);
  // Torso: broad fired-clay shoulders over the waist.
  ctx.beginPath();
  ctx.moveTo(14, 24 + bob);
  ctx.quadraticCurveTo(32, 14 + bob, 50, 24 + bob);
  ctx.quadraticCurveTo(47, 44 + bob, 40, 52);
  ctx.lineTo(24, 52);
  ctx.quadraticCurveTo(17, 44 + bob, 14, 24 + bob);
  ctx.closePath();
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 16, 52, 1.6);
  cracks(ctx, [[[22, 28 + bob], [26, 34 + bob], [24, 41 + bob]], [[34, 30 + bob], [36, 37 + bob], [34, 45 + bob]]], HD_EMBER, 1.2);
  // A breastplate strap and a wide iron belt.
  ctx.beginPath(); ctx.moveTo(17, 40 + bob * 0.5); ctx.lineTo(47, 40 + bob * 0.5); ctx.lineTo(45.5, 44.5 + bob * 0.3); ctx.lineTo(18.5, 44.5 + bob * 0.3); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[0], 40, 45, 1.1);
  rivets(ctx, [[22, 42.2 + bob * 0.4], [28, 42.2 + bob * 0.4], [34, 42.2 + bob * 0.4], [40, 42.2 + bob * 0.4]], 0.8);
  ctx.beginPath(); ctx.moveTo(19, 23 + bob); ctx.lineTo(23, 21 + bob); ctx.lineTo(40, 40 + bob * 0.5); ctx.lineTo(35.5, 40 + bob * 0.5); ctx.closePath();
  shade(ctx, HD_IRON[2], HD_IRON[0], 21, 40, 1);
  // The stolen pauldron on the back shoulder: three lames, spiked.
  spikes(ctx, [[14, 20 + bob, 18, 18 + bob, 12, 11 + bob]], HD_IRON[3], HD_IRON[0], 1);
  for (const [dy, w] of [[0, 1], [3.2, 0.92], [6.2, 0.82]] as [number, number][]) {
    ctx.beginPath(); ctx.ellipse(19, 21.5 + bob + dy, 8 * w, 4, -0.25, Math.PI, Math.PI * 2.05); ctx.closePath();
    shade(ctx, dy ? HD_IRON[2] : HD_IRON[3], HD_IRON[0], 17 + dy, 23 + dy, 1.1);
  }
  // The jaw jutting out under the helm: clay, with an underbite of fangs.
  ctx.beginPath(); ctx.moveTo(29, 19 + bob); ctx.lineTo(46, 18.5 + bob); ctx.lineTo(44.5, 27 + bob); ctx.lineTo(31, 26.5 + bob); ctx.closePath();
  shade(ctx, HD_CLAY[1], HD_CLAY[0], 18, 27, 1.2);
  ctx.fillStyle = '#1c0604'; ctx.fillRect(33, 20.4 + bob, 12.4, 3);
  softGlow(ctx, 39, 21.8 + bob, 3.5, 'rgba(255,160,64,0.8)');
  fangRow(ctx, 33, 45.4, 23.4 + bob, 5, -3.2, HD_BONE);
  // The bucket helm, too big: it sits low and tilts forward, dented, with a glowing slit and a crest blade.
  spikes(ctx, [[33, 6 + bob, 37, 5.6 + bob, 36, -1 + bob]], HD_IRON[3], HD_IRON[0], 1);
  ctx.save(); ctx.translate(36, 11 + bob); ctx.rotate(0.12);
  ctx.beginPath(); ctx.moveTo(-8.5, -6); ctx.quadraticCurveTo(0, -9.5, 8.5, -6); ctx.lineTo(9.6, 7); ctx.lineTo(-9.4, 7); ctx.closePath();
  shade(ctx, HD_STEEL, HD_IRON[0], -9, 7, 1.5);
  ctx.beginPath(); ctx.rect(-10.4, 5.4, 21, 2.6); shade(ctx, HD_IRON[3], HD_IRON[1], 5.4, 8, 1);
  ctx.strokeStyle = 'rgba(138,146,156,0.7)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-6, -6.6); ctx.lineTo(-6.6, 5.4); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ell(ctx, -3, -2, 2.2, 1.6); ctx.fill();
  ctx.fillStyle = '#120806'; ctx.fillRect(-1, -0.6, 10.2, 2.4);
  ctx.restore();
  slitEyes(ctx, [[40, 11.6 + bob], [44, 12.1 + bob]], 1.15, HD_HOT);
  rivets(ctx, [[29, 9 + bob], [29.4, 15 + bob]], 0.7);
  // Front arm: clay up to an iron cuff, then the anvil, horn forward, held ready to pound.
  limb(ctx, 46, 26 + bob, 50, 36 + bob + swing, 8, HD_CLAY[1]);
  ctx.beginPath(); ctx.rect(46.5, 31 + bob + swing * 0.5, 7, 3.4); shade(ctx, HD_IRON[3], HD_IRON[1], 31, 35, 1);
  const ay = 37 + bob + swing;
  ctx.beginPath();
  ctx.moveTo(43, ay); ctx.lineTo(57, ay); ctx.quadraticCurveTo(61, ay + 0.4, 63.5, ay + 1.6); ctx.quadraticCurveTo(60, ay + 3.4, 56, ay + 4);
  ctx.lineTo(54, ay + 7); ctx.lineTo(57, ay + 10.5); ctx.lineTo(42, ay + 10.5); ctx.lineTo(45, ay + 7); ctx.lineTo(43, ay + 4); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[0], ay, ay + 10.5, 1.3);
  ctx.fillStyle = 'rgba(237,227,207,0.55)'; ctx.fillRect(43.6, ay + 0.6, 13, 0.9);
  softGlow(ctx, 50, ay + 11, 6, 'rgba(255,160,64,0.35)');
}

/**
 * Solder Pot (mender, fights as the Censer): a squat clay crucible on stubby legs, bound with an iron band, full to the
 * brim with bright molten solder that bubbles over its lip. Thin iron arms hold up a ladle dripping it, ready to mend
 * whatever leads its pack; the green of its heal beam lights the melt. Faces right.
 */
function drawSolderPot(ctx: Ctx, _s: number, f: number): void {
  const fl = [0, 1, 0.4, 1.4][f];
  // Stubby clay legs.
  for (const x of [11, 17, 23]) limb(ctx, x, 27, x + (x - 17) * 0.15, 31.5, 2.6, HD_CLAY[0]);
  // Back arm, reaching up to steady the ladle.
  limb(ctx, 10, 19, 7, 10, 1.4, HD_IRON[1]);
  // The pot: round fired clay, a jagged mouth and glowing seams.
  ell(ctx, 17, 22, 9.5, 7.6);
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 14, 30, 1.4);
  cracks(ctx, [[[11, 18.5], [12.5, 21.5], [11.5, 24.5]]], HD_EMBER, 0.8);
  // The iron band round its belly.
  ctx.save(); ell(ctx, 17, 22, 9.5, 7.6); ctx.clip();
  ctx.beginPath(); ctx.rect(6, 25.4, 22, 2.4); shade(ctx, HD_IRON[3], HD_IRON[1], 25.4, 27.8, 0.9);
  ctx.restore();
  rivets(ctx, [[11, 26.6], [15.5, 26.6], [20, 26.6], [24.4, 26.6]], 0.55);
  // A face on the pot's shoulder: slit eyes and a gash of teeth.
  ctx.fillStyle = '#1c0604';
  ctx.beginPath(); ctx.moveTo(17.6, 22.4); ctx.lineTo(25.8, 21.6); ctx.lineTo(24.8, 24.4); ctx.lineTo(18.4, 24.6); ctx.closePath(); ctx.fill();
  fangRow(ctx, 18.2, 25.2, 22.3, 4, 1.4, HD_BONE);
  slitEyes(ctx, [[19.8, 19.6], [23.6, 19.2]], 0.9, HD_HOT);
  // The rim, iron, and the melt inside it.
  ell(ctx, 17, 15, 8.4, 2.6); shade(ctx, HD_IRON[3], HD_IRON[0], 12.4, 17.6, 1.1);
  softGlow(ctx, 17, 14, 9 + fl, 'rgba(125,255,176,0.55)');
  ell(ctx, 17, 14.8, 6.6, 1.7); shade(ctx, '#ffffff', '#c8d8cc', 13, 16.5, 0.6);
  // Solder bubbling over the lip and running down the side.
  ctx.fillStyle = '#e6f2ea';
  ell(ctx, 13 + fl, 13.6 - fl * 0.5, 1.2 + fl * 0.3, 1.1 + fl * 0.3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24.4, 15.4); ctx.quadraticCurveTo(26, 17, 25.4, 18.6 + fl); ctx.quadraticCurveTo(24.4, 17.4, 23.6, 15.8); ctx.closePath(); ctx.fill();
  // Front arm, iron, holding the ladle up; the ladle drips.
  limb(ctx, 24, 18, 28, 9, 1.4, HD_IRON[1]);
  limb(ctx, 28, 10, 21, 4.5, 1.1, HD_IRON[2]);
  ell(ctx, 20, 4.2, 3, 1.8); shade(ctx, HD_IRON[3], HD_IRON[0], 2.4, 6, 0.9);
  softGlow(ctx, 20, 3.2, 5 + fl, 'rgba(125,255,176,0.7)');
  ctx.fillStyle = '#f4fff8'; ell(ctx, 20, 3.6, 2.1, 0.8); ctx.fill();
  ell(ctx, 18.8, 7.4 + fl * 1.4, 0.7, 1); ctx.fill();
}

/**
 * Banded Jar (brute, fights as the Urn Warden): a great clay storage jar hunched into a beast, bound in three riveted
 * iron hoops with fire showing through the cracks between them. The jar's mouth is its own maw, rimmed in iron and
 * full of fangs; thick clay arms in iron cuffs end in heavy clawed fists for the Jar Slam. Faces right.
 */
function drawBandedJar(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const swing = [1.5, 0, -1.5, 0][f];
  const claws = (x: number, y: number) => {
    ctx.save(); ctx.fillStyle = HD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    for (const dx of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(x + dx - 1.1, y); ctx.quadraticCurveTo(x + dx + 1.4, y + 3.2, x + dx + 2.8, y + 4.6); ctx.lineTo(x + dx + 1.1, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  };
  // Short bowed legs.
  for (const x of [19 - swing, 31 + swing]) { ell(ctx, x, 46, 5, 3.6); shade(ctx, HD_CLAY[1], HD_CLAY[0], 42, 50, 1.4); }
  claws(21 - swing, 47); claws(33 + swing, 47);
  // Back arm hanging to the floor.
  limb(ctx, 14, 26 + bob, 9, 40 + bob - swing, 6.5, HD_CLAY[0]);
  ctx.beginPath(); ctx.rect(8, 33 + bob - swing * 0.6, 7, 3); shade(ctx, HD_IRON[3], HD_IRON[1], 33, 36, 0.9);
  ell(ctx, 9, 41 + bob - swing, 4.6, 3.8); shade(ctx, HD_CLAY[1], HD_CLAY[0], 37, 45);
  claws(9, 43 + bob - swing);
  // The jar: a fat body leaning forward, its neck rising to the front.
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(10, 32 + bob);
    ctx.quadraticCurveTo(9, 15 + bob, 24, 13 + bob);
    ctx.quadraticCurveTo(33, 12 + bob, 37, 17 + bob);
    ctx.quadraticCurveTo(41, 26 + bob, 39, 34 + bob);
    ctx.quadraticCurveTo(35, 43 + bob, 24, 43 + bob);
    ctx.quadraticCurveTo(12, 43 + bob, 10, 32 + bob);
    ctx.closePath();
  };
  body(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 12, 43, 1.6);
  // Glowing cracks, then three iron hoops over them.
  cracks(ctx, [[[17, 20 + bob], [19, 25 + bob], [17.5, 29 + bob]], [[27, 25 + bob], [29, 31 + bob], [27.5, 36 + bob]]], HD_EMBER, 1.2);
  ctx.save(); body(); ctx.clip();
  for (const hx of [14.5, 23, 31.5]) {
    ctx.beginPath(); ctx.ellipse(hx, 28 + bob, 3, 17, 0.12, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 4.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = HD_IRON[2]; ctx.stroke();
    ctx.lineWidth = 0.9; ctx.strokeStyle = HD_IRON[3];
    ctx.beginPath(); ctx.ellipse(hx - 0.7, 28 + bob, 3, 17, 0.12, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }
  ctx.restore();
  rivets(ctx, [[17.4, 21 + bob], [18, 34 + bob], [26, 18 + bob], [26.4, 37 + bob], [34.4, 22 + bob], [34.2, 33 + bob]], 0.75);
  // The neck and the maw: the jar's own mouth turned forward, rimmed in iron, full of fangs.
  ctx.beginPath(); ctx.moveTo(32, 14 + bob); ctx.lineTo(44, 15 + bob); ctx.lineTo(45, 29 + bob); ctx.lineTo(35, 31 + bob); ctx.closePath();
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 14, 31, 1.4);
  ell(ctx, 46, 22 + bob, 4.4, 8.4); shade(ctx, HD_IRON[3], HD_IRON[0], 13.6, 30.4, 1.4);
  ell(ctx, 46.6, 22 + bob, 2.9, 6.6); ctx.fillStyle = '#1a0604'; ctx.fill();
  softGlow(ctx, 46.6, 22 + bob, 4.5, 'rgba(255,140,50,0.75)');
  ctx.save(); ctx.fillStyle = HD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (const [y, d] of [[16.6, 1], [19.6, 1], [22.6, 1], [25.6, 1], [27.8, 1]] as [number, number][]) {
    ctx.beginPath(); ctx.moveTo(44.4, y + bob); ctx.lineTo(47.8 * d, y + 1 + bob); ctx.lineTo(44.4, y + 2 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(49.4, y + 0.6 + bob); ctx.lineTo(46.8, y + 1.4 + bob); ctx.lineTo(49.2, y + 2.2 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  rivets(ctx, [[46, 14.6 + bob], [46, 29.4 + bob]], 0.7);
  // A heavy brow and slit eyes on the neck.
  ctx.fillStyle = HD_IRON[1];
  ctx.beginPath(); ctx.moveTo(33, 15.4 + bob); ctx.lineTo(43.5, 16.4 + bob); ctx.lineTo(43, 19 + bob); ctx.lineTo(34, 18.2 + bob); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  slitEyes(ctx, [[37, 20 + bob], [41.2, 20.6 + bob]], 1.25, HD_HOT);
  // Front arm, reaching down and forward with its fist spread for the slam.
  limb(ctx, 34, 28 + bob, 43, 38 + bob + swing, 7.5, HD_CLAY[1]);
  ctx.beginPath(); ctx.rect(38, 31 + bob + swing * 0.5, 7, 3.2); shade(ctx, HD_IRON[3], HD_IRON[1], 31, 34.2, 0.9);
  ell(ctx, 44, 40 + bob + swing, 5.2, 4.2); shade(ctx, HD_CLAY[2], HD_CLAY[0], 36, 45);
  claws(45, 42 + bob + swing);
}

/**
 * Scrap Bin (the twist, fights as the Wall Crack): a riveted iron tub of stolen scrap with something living in it. Saw
 * teeth, nails and a bent horseshoe jut over its rim like fangs, two coals of eyes watch from the dark inside, and
 * filings spill from a split in its side. It stands still, so it doesn't spin as the Crack does. Faces right.
 */
function drawScrapBin(ctx: Ctx, _s: number, f: number): void {
  const blink = [1, 1, 0.25, 1][f];
  const jig = [0, -0.6, 0, 0.4][f];
  // Feet: four stubby iron claws.
  for (const x of [13, 21, 35, 43]) { ell(ctx, x, 49, 3, 2); shade(ctx, HD_IRON[2], HD_IRON[0], 47, 51, 1); }
  // The tub, wider at the top, with a riveted band and a glowing split.
  ctx.beginPath(); ctx.moveTo(8, 22); ctx.lineTo(48, 22); ctx.lineTo(44, 48); ctx.lineTo(12, 48); ctx.closePath();
  shade(ctx, HD_STEEL, HD_IRON[0], 22, 48, 1.6);
  ctx.save(); ctx.strokeStyle = 'rgba(138,146,156,0.55)'; ctx.lineWidth = 1;
  for (const x of [18, 28, 38]) { ctx.beginPath(); ctx.moveTo(x, 25); ctx.lineTo(x - (x - 28) * 0.1, 46); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(9.6, 33); ctx.lineTo(46.4, 33); ctx.lineTo(46, 36); ctx.lineTo(10, 36); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[1], 33, 36, 1);
  rivets(ctx, [[13, 34.5], [20, 34.5], [28, 34.5], [36, 34.5], [43, 34.5]], 0.8);
  cracks(ctx, [[[33, 37], [31.5, 41], [33.5, 44.5], [32, 47.5]]], HD_EMBER, 1.3);
  softGlow(ctx, 32.5, 42, 5, 'rgba(240,122,31,0.45)');
  // Spilled filings on the floor at the split.
  ctx.fillStyle = HD_IRON[3];
  for (const [x, y] of [[30, 49.5], [33, 50.6], [36, 49.8], [34.5, 52], [38.5, 51.4]] as [number, number][]) { ctx.fillRect(x, y, 1.6, 0.7); }
  // The dark inside, under the rim, and the eyes in it.
  ell(ctx, 28, 22, 20, 5.2); shade(ctx, HD_IRON[3], HD_IRON[0], 17, 27, 1.6);
  ell(ctx, 28, 22.4, 17, 3.6); ctx.fillStyle = '#0e0706'; ctx.fill();
  softGlow(ctx, 30, 23, 9, 'rgba(255,120,40,0.35)');
  ctx.save(); ctx.translate(0, jig); ctx.scale(1, 1);
  slitEyes(ctx, [[26, 22.4], [32, 22.8]], 1.3 * blink + 0.01, HD_HOT);
  ctx.restore();
  // Scrap jutting over the rim like teeth: a saw blade, nails, a bent horseshoe, a blade shard.
  ctx.save(); ctx.translate(0, jig);
  ctx.beginPath(); ctx.moveTo(10, 20); ctx.lineTo(22, 15); ctx.lineTo(23, 18.5); ctx.lineTo(11.5, 22.5); ctx.closePath();
  shade(ctx, HD_IRON[3], HD_IRON[1], 15, 22.5, 1);
  spikes(ctx, [[11.4, 19.4, 13.6, 18.5, 11.6, 17.2], [14.2, 18.2, 16.4, 17.3, 14.4, 16], [17, 17, 19.2, 16.1, 17.2, 14.8], [19.8, 15.9, 22, 15, 20, 13.6]], HD_IRON[3], HD_IRON[1], 0.6);
  spikes(ctx, [[33, 19, 34.4, 19, 35, 9], [37, 19.4, 38.2, 19.4, 40.6, 11], [24.4, 18.6, 25.6, 18.6, 25.6, 12.4]], HD_IRON[3], HD_IRON[0], 0.9);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(44, 17, 4, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
  ctx.strokeStyle = HD_IRON[2]; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(44, 17, 4, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
  ctx.fillStyle = HD_BONE;
  for (const [x, y] of [[29.4, 19.6], [21.5, 19.8]] as [number, number][]) { ctx.beginPath(); ctx.moveTo(x - 0.8, y); ctx.lineTo(x, y + 2.6); ctx.lineTo(x + 0.8, y); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

/**
 * Filings (the Scrap Bin's swarm, fight as Sherds): a scuttling knot of iron shavings no bigger than a fist, bristling
 * with bright slivers, a hot core showing through, on four needle legs, with a snapping pair of pincers. Faces right.
 */
function drawFilings(ctx: Ctx, _s: number, f: number): void {
  const hop = [0, -1.2, -1.6, -0.5][f];
  const leg = [1, 0, -1, 0][f];
  for (const [x, k] of [[7, leg], [10, -leg], [13, leg], [16, -leg]] as [number, number][]) limb(ctx, x, 15 + hop, x + k * 1.6 - 1, 21.5, 0.8, HD_IRON[1]);
  // Slivers bristling up and back.
  spikes(ctx, [
    [4.5, 14 + hop, 6.5, 12 + hop, 1.2, 8 + hop], [6.5, 11.5 + hop, 8.5, 10.5 + hop, 4.6, 4.6 + hop], [9, 10 + hop, 11, 10 + hop, 9, 3.4 + hop],
    [11.4, 10 + hop, 13.4, 10.6 + hop, 13.6, 4 + hop], [13.6, 11 + hop, 15.4, 12 + hop, 17.4, 6.6 + hop],
  ], HD_IRON[3], HD_IRON[0], 0.7);
  ell(ctx, 10.5, 14 + hop, 6.2, 4.2); shade(ctx, HD_IRON[2], HD_IRON[0], 10, 18, 1);
  ctx.save(); ctx.strokeStyle = 'rgba(138,146,156,0.9)'; ctx.lineWidth = 0.6;
  for (const [x1, y1, x2, y2] of [[6, 13, 9, 12], [8, 16, 11.5, 15], [12, 12.4, 14.6, 13.6]]) { ctx.beginPath(); ctx.moveTo(x1, y1 + hop); ctx.lineTo(x2, y2 + hop); ctx.stroke(); }
  ctx.restore();
  softGlow(ctx, 9.5, 15 + hop, 3, 'rgba(240,122,31,0.8)');
  // Head and pincers.
  ell(ctx, 16.4, 13.6 + hop, 3.2, 2.7); shade(ctx, HD_IRON[3], HD_IRON[1], 11, 16.4, 0.9);
  const o = [0.5, 1.3, 0.5, 0][f];
  ctx.save(); ctx.fillStyle = HD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(18.6, 13.6 + hop); ctx.quadraticCurveTo(21.4, 12 + hop - o, 22.6, 13.4 + hop - o); ctx.lineTo(19, 14.2 + hop); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(18.6, 14.6 + hop); ctx.quadraticCurveTo(21.4, 16.4 + hop + o, 22.6, 15.2 + hop + o); ctx.lineTo(19, 14.4 + hop); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  slitEyes(ctx, [[16.4, 12.8 + hop], [18.4, 13.1 + hop]], 0.65, HD_HOT);
}

// ------------------------------------------------------------------ the Wrackline's foes (CP5)
// docs/design/wrackline-foes.md and world.md: "the quay's own clay: a bailing pot that lobs bilge, and a mooring post
// that walks". Court clay (HD_CLAY above, style.ts MASTER.clay), half-dipped in the quay's sea-slate glaze (ACCENTS.wrackline[0] and
// the teal from the old re-glaze) and crusted with barnacles; the light in them is the Wrackline's lantern amber
// (ACCENTS.wrackline[1]). The warm clay reads against the teal water floor, which the all-teal re-glazes sank into.
// Each keeps the sheet size of the foe it fights as (Spout 50, Urn Warden 56) and faces right.
const WR_SLATE = ['#1d2f37', '#2f4a55', '#3f8fa3'] as const;
const WR_AMBER = '#d99a3e';
const WR_BONE = '#ede3cf';
const WR_ROPE = ['#9c7a3c', '#d9ae82'] as const;

/** Barnacles: little pale cones with a dark hole on top. */
function barnacles(ctx: Ctx, pts: [number, number, number][]): void {
  ctx.save();
  for (const [x, y, r] of pts) {
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.6); ctx.lineTo(x - r * 0.45, y - r * 0.6); ctx.lineTo(x + r * 0.45, y - r * 0.6); ctx.lineTo(x + r, y + r * 0.6); ctx.closePath();
    ctx.fillStyle = WR_BONE; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.fillStyle = WR_SLATE[0]; ctx.beginPath(); ctx.ellipse(x, y - r * 0.55, r * 0.4, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Glaze drips: slate tongues running down from a glaze line at y0, clipped to the current shape by the caller. */
function glazeDrips(ctx: Ctx, x0: number, x1: number, y0: number, drips: [number, number][]): void {
  ctx.beginPath(); ctx.moveTo(x0, y0 - 30);
  ctx.lineTo(x1, y0 - 30); ctx.lineTo(x1, y0);
  for (const [x, len] of [...drips].sort((a, b) => b[0] - a[0])) {
    ctx.lineTo(x + 1.6, y0); ctx.quadraticCurveTo(x + 1.4, y0 + len, x, y0 + len); ctx.quadraticCurveTo(x - 1.4, y0 + len, x - 1.6, y0);
  }
  ctx.lineTo(x0, y0); ctx.closePath();
}

/**
 * Bilge Pot (spitter, moves and lobs as the Spout): a squat bailing pot scuttling on four stubby crab legs. The pot is
 * its whole body and its face: a heavy clay brow over lantern eyes and a wide fanged mouth across its front, drooling
 * bilge. Its top half is dipped in sea-slate glaze that runs down in drips over the bare clay, barnacles crust its
 * belly, and a rope is lashed round its short neck. The open mouth on top is brim-full of bilge that heaves up, lit
 * amber, as it winds up a lob. Faces right.
 */
function drawBilgePot(ctx: Ctx, _s: number, f: number): void {
  const slosh = [0, 0.8, 1.6, 0.8][f];
  const bob = [0, -0.7, 0, -0.7][f];
  const step = [1, 0, -1, 0][f];
  // Four stubby legs, splayed like a crab's, with bone toe claws.
  for (const [x, k] of [[12, step], [18, -step], [29, step], [35, -step]] as [number, number][]) {
    const fx = x + k * 1.4 + (x < 24 ? -1.5 : 1.5);
    limb(ctx, x, 37 + bob, fx, 44, 3.4, HD_CLAY[0]);
    ctx.save(); ctx.fillStyle = WR_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(fx - 2, 44); ctx.lineTo(fx + 2.4, 44.4); ctx.lineTo(fx + 0.6, 46.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // A broken-off lug handle on its back, gone to jagged fins.
  spikes(ctx, [[8, 28 + bob, 11, 23 + bob, 3, 19 + bob], [11, 24 + bob, 15, 21 + bob, 9.5, 14.5 + bob]], WR_SLATE[2], WR_SLATE[0], 1);
  // The short neck and the open mouth on top, brim-full of bilge.
  ctx.beginPath(); ctx.moveTo(17, 22 + bob); ctx.lineTo(18.5, 15.5 + bob); ctx.lineTo(28.5, 15.5 + bob); ctx.lineTo(30, 22 + bob); ctx.closePath();
  shade(ctx, WR_SLATE[2], WR_SLATE[1], 15, 22, 1.3);
  softGlow(ctx, 23.5, 14 - slosh * 0.8 + bob, 6 + slosh * 1.4, 'rgba(217,154,62,0.7)');
  ell(ctx, 23.5, 15 + bob, 7, 2.4); shade(ctx, HD_CLAY[3], HD_CLAY[1], 12.6, 17.4, 1.3);
  ell(ctx, 23.5, 15 + bob, 5.4, 1.5); ctx.fillStyle = '#0e1418'; ctx.fill();
  // The bilge: a lit, scummy surface just under the lip, bubbles rising and bursting, and a slop over the side at
  // the peak of the wind-up.
  ell(ctx, 23.5, 15.2 - slosh * 0.25 + bob, 5.2, 1.3); ctx.fillStyle = '#4d6b5c'; ctx.fill();
  softGlow(ctx, 23.5, 15 + bob, 4, 'rgba(217,154,62,0.9)');
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (const [x, y0, r] of [[21, 0, 1.1], [25.6, 1.2, 1.4], [23.4, 2.2, 0.8]] as [number, number, number][]) {
    const y = 14.2 - ((slosh * 1.6 + y0) % 4) + bob;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#4d6b5c'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(217,154,62,0.9)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (slosh > 1) {
    ctx.beginPath(); ctx.moveTo(27.6, 15.6 + bob); ctx.quadraticCurveTo(30.4, 16.4 + bob, 30, 19.4 + bob); ctx.quadraticCurveTo(29, 20.6 + bob, 28.6, 18.6 + bob); ctx.quadraticCurveTo(28.4, 17 + bob, 27, 16.4 + bob); ctx.closePath();
    shade(ctx, '#4d6b5c', WR_SLATE[0], 15.5, 20.5, 0.6);
  }
  // The pot: a wide belly, the body and the face in one.
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(8, 32 + bob);
    ctx.quadraticCurveTo(7, 21 + bob, 21, 20 + bob);
    ctx.quadraticCurveTo(36, 19 + bob, 40, 28 + bob);
    ctx.quadraticCurveTo(41, 38 + bob, 30, 41 + bob);
    ctx.quadraticCurveTo(21, 42.5 + bob, 13, 40 + bob);
    ctx.quadraticCurveTo(8.5, 37.5 + bob, 8, 32 + bob);
    ctx.closePath();
  };
  body(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 19, 42, 1.6);
  // Slate glaze over the top half, dripping down; a wet sheen on it.
  ctx.save(); body(); ctx.clip();
  glazeDrips(ctx, 4, 44, 28 + bob, [[11, 4], [15.5, 7], [21, 3.5], [25.5, 6]]);
  const g = ctx.createLinearGradient(0, 19 + bob, 0, 35 + bob); g.addColorStop(0, WR_SLATE[2]); g.addColorStop(1, WR_SLATE[1]);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,5,6,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(237,227,207,0.45)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(11.5, 27 + bob); ctx.quadraticCurveTo(13.5, 22.5 + bob, 18.5, 22 + bob); ctx.stroke();
  ctx.restore();
  body(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // Cracks with lantern light in them, and barnacles on the belly.
  cracks(ctx, [[[13.5, 33 + bob], [15.5, 36.5 + bob], [14.5, 39.5 + bob]], [[21, 35 + bob], [22.5, 39 + bob]]], WR_AMBER, 0.9);
  barnacles(ctx, [[10.5, 35.5 + bob, 1.3], [18, 39 + bob, 1.5], [25.5, 39.6 + bob, 1.1], [17.5, 34.5 + bob, 0.9]]);
  // The rope lashed round its neck, one end hanging down its side.
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, c] of [[3, INK], [1.9, WR_ROPE[0]]] as [number, string][]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(17.4, 19.6 + bob); ctx.quadraticCurveTo(23.5, 21.6 + bob, 29.8, 19.6 + bob); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18.5, 20.4 + bob); ctx.quadraticCurveTo(16, 24 + bob, 16.6 - step * 0.6, 28 + bob); ctx.stroke();
  }
  ctx.restore();
  // The face on the front of the pot: a wide mouth lit from inside, fangs top and bottom, bilge drooling from the lip.
  ctx.beginPath(); ctx.moveTo(29, 30.5 + bob); ctx.quadraticCurveTo(35, 29.5 + bob, 41, 28.4 + bob); ctx.lineTo(40, 33.8 + bob); ctx.quadraticCurveTo(35, 36.4 + bob, 30, 34 + bob); ctx.closePath();
  ctx.fillStyle = '#140805'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  softGlow(ctx, 36, 32 + bob, 3.6 + slosh * 0.5, 'rgba(217,154,62,0.8)');
  fangRow(ctx, 30, 40.6, 29.9 + bob - 0.6, 5, 2.1, WR_BONE);
  fangRow(ctx, 31, 39.6, 34.6 + bob, 4, -1.9, WR_BONE);
  ctx.beginPath(); ctx.moveTo(33.4, 35 + bob); ctx.quadraticCurveTo(34.6, 37.4 + bob + slosh, 33.8, 38.4 + bob + slosh * 1.3); ctx.quadraticCurveTo(32.6, 37.6 + bob, 32.6, 35.2 + bob); ctx.closePath();
  shade(ctx, '#4d6b5c', WR_SLATE[0], 35, 39, 0.6);
  // A heavy brow ridge of bare clay, and slit eyes under it.
  ctx.beginPath(); ctx.moveTo(28.6, 23.4 + bob); ctx.quadraticCurveTo(34, 21.4 + bob, 41.4, 25.2 + bob); ctx.lineTo(40.6, 27.4 + bob);
  ctx.quadraticCurveTo(38.6, 26.2 + bob, 35, 26.8 + bob); ctx.quadraticCurveTo(32.4, 25 + bob, 29.4, 26.2 + bob); ctx.closePath();
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 21.4, 27.4, 1.1);
  slitEyes(ctx, [[32.4, 26.8 + bob], [37.2, 27.8 + bob]], 1.45, WR_AMBER);
}

/**
 * Bollard (brute, slams as the Urn Warden): a squat clay mooring post that walks. Its broad cap overhangs like a brow
 * with lantern eyes glaring from under it and weed hanging off the rim; a fanged maw splits the post's face. The top is
 * dipped in slate glaze, the base crusted in barnacles, and the barge rope is still coiled round its waist with a
 * frayed end trailing. Short thick arms, the front fist wrapped in rope and raised for the slam. Faces right.
 */
function drawBollard(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const swing = [1.5, 0, -1.5, 0][f];
  const claws = (x: number, y: number) => {
    ctx.save(); ctx.fillStyle = WR_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
    for (const dx of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(x + dx - 1.1, y); ctx.quadraticCurveTo(x + dx + 1.4, y + 3.2, x + dx + 2.8, y + 4.6); ctx.lineTo(x + dx + 1.1, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  };
  // Two stumpy legs.
  for (const x of [20 - swing, 32 + swing]) { ell(ctx, x, 47, 5.4, 3.8); shade(ctx, HD_CLAY[1], HD_CLAY[0], 43, 51, 1.4); }
  claws(22 - swing, 48); claws(34 + swing, 48);
  // Back arm, hanging.
  limb(ctx, 15, 27 + bob, 10, 40 + bob - swing, 6.5, HD_CLAY[0]);
  ell(ctx, 10, 41 + bob - swing, 4.4, 3.8); shade(ctx, HD_CLAY[1], HD_CLAY[0], 37, 45);
  claws(10, 43 + bob - swing);
  // The post: a thick drum, a little wider at the foot, leaning forward.
  const post = () => {
    ctx.beginPath();
    ctx.moveTo(15, 18 + bob); ctx.lineTo(37, 17 + bob);
    ctx.quadraticCurveTo(40, 31 + bob, 39, 44 + bob);
    ctx.quadraticCurveTo(26, 47 + bob, 13, 44 + bob);
    ctx.quadraticCurveTo(12, 31 + bob, 15, 18 + bob);
    ctx.closePath();
  };
  post(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 17, 46, 1.6);
  ctx.save(); post(); ctx.clip();
  glazeDrips(ctx, 8, 44, 25 + bob, [[16, 5], [20, 9], [31, 4], [36, 7]]);
  const g = ctx.createLinearGradient(0, 15 + bob, 0, 33 + bob); g.addColorStop(0, WR_SLATE[2]); g.addColorStop(1, WR_SLATE[1]);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,5,6,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  // Round shading: dark down both sides of the drum, a wet sheen on the left.
  const side = ctx.createLinearGradient(12, 0, 40, 0);
  side.addColorStop(0, 'rgba(12,5,6,0.45)'); side.addColorStop(0.25, 'rgba(12,5,6,0)'); side.addColorStop(0.75, 'rgba(12,5,6,0)'); side.addColorStop(1, 'rgba(12,5,6,0.5)');
  ctx.fillStyle = side; ctx.fillRect(10, 10, 32, 40);
  ctx.strokeStyle = 'rgba(237,227,207,0.4)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(18, 21 + bob); ctx.lineTo(17.5, 29 + bob); ctx.stroke();
  ctx.restore();
  // The cap throws a deep shadow over the face, so the eyes glare out of the dark.
  ctx.save(); post(); ctx.clip();
  const shadow = ctx.createLinearGradient(0, 17 + bob, 0, 25 + bob); shadow.addColorStop(0, 'rgba(12,5,6,0.85)'); shadow.addColorStop(1, 'rgba(12,5,6,0)');
  ctx.fillStyle = shadow; ctx.fillRect(10, 17 + bob, 32, 8);
  ctx.restore();
  post(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // Barnacles round the foot, and cracks with lantern light in them.
  cracks(ctx, [[[22, 34 + bob], [23.5, 38 + bob], [22, 42 + bob]]], WR_AMBER, 1.1);
  barnacles(ctx, [[15.5, 42 + bob, 1.6], [19, 44 + bob, 1.3], [27, 44.6 + bob, 1.5], [33.5, 43.4 + bob, 1.3], [36.5, 40 + bob, 1.1], [16, 37.5 + bob, 1]]);
  // The barge rope, coiled twice round its waist, the frayed end trailing behind.
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, c] of [[4, INK], [2.8, WR_ROPE[0]]] as [number, string][]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    for (const y of [32, 36]) { ctx.beginPath(); ctx.moveTo(13.4, y + bob); ctx.quadraticCurveTo(26, y + 3 + bob, 39.4, y - 0.6 + bob); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(13.6, 34 + bob); ctx.quadraticCurveTo(8, 37 + bob, 6 - swing, 43 + bob); ctx.stroke();
  }
  ctx.strokeStyle = WR_ROPE[1]; ctx.lineWidth = 0.7;
  for (const y of [32, 36]) for (const x of [17, 21, 25, 29, 33, 37]) { const yy = y + bob + Math.sin(((x - 13.4) / 26) * Math.PI) * 1.6 + 0.3; ctx.beginPath(); ctx.moveTo(x - 0.9, yy - 0.9); ctx.lineTo(x + 0.7, yy + 0.9); ctx.stroke(); }
  ctx.restore();
  // Frayed rope end.
  ctx.save(); ctx.strokeStyle = WR_ROPE[1]; ctx.lineWidth = 0.6;
  for (const d of [-1.4, 0, 1.4]) { ctx.beginPath(); ctx.moveTo(6 - swing, 43 + bob); ctx.lineTo(5 - swing + d, 46 + bob); ctx.stroke(); }
  ctx.restore();
  // The maw: a jagged split across the post's face, fangs top and bottom, lit from inside.
  ctx.beginPath(); ctx.moveTo(24, 25.4 + bob); ctx.lineTo(29, 24.6 + bob); ctx.lineTo(31, 25.8 + bob); ctx.lineTo(39.6, 24 + bob); ctx.lineTo(40, 31.6 + bob); ctx.lineTo(33, 32.4 + bob); ctx.lineTo(25.4, 30.6 + bob); ctx.closePath();
  ctx.fillStyle = '#140805'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  softGlow(ctx, 33.5, 28.4 + bob, 5.4, 'rgba(217,154,62,0.75)');
  fangRow(ctx, 25, 39.4, 25.3 + bob, 6, 3, WR_BONE);
  fangRow(ctx, 26.4, 39.6, 31.4 + bob, 5, -2.6, WR_BONE);
  // The cap: a broad mushroom head overhanging the face as a brow, weed hanging from its rim.
  ctx.beginPath();
  ctx.moveTo(10, 17 + bob); ctx.quadraticCurveTo(11, 7 + bob, 25, 6.5 + bob); ctx.quadraticCurveTo(41, 7 + bob, 45, 18.6 + bob);
  ctx.lineTo(41.6, 19.4 + bob); ctx.lineTo(40.4, 17.8 + bob); ctx.lineTo(38.4, 19.8 + bob);
  ctx.quadraticCurveTo(24, 20.6 + bob, 10, 17 + bob); ctx.closePath();
  shade(ctx, WR_SLATE[2], WR_SLATE[0], 7.5, 20, 1.6);
  ctx.strokeStyle = 'rgba(237,227,207,0.5)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(15, 13 + bob); ctx.quadraticCurveTo(19, 9.5 + bob, 26, 9.4 + bob); ctx.stroke();
  barnacles(ctx, [[33, 10.6 + bob, 1.2], [37.5, 12.4 + bob, 1]]);
  ctx.save(); ctx.lineCap = 'round';
  for (const [x, len, k] of [[12.5, 5, 1], [16, 7, -1], [41.5, 6, 1], [43.6, 4, -1]] as [number, number, number][]) {
    const sway = swing * 0.5 * k;
    for (const [w, c] of [[2.4, INK], [1.4, WR_SLATE[1]]] as [number, string][]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x, 18.4 + bob); ctx.quadraticCurveTo(x + 1.5 * k, 18.4 + len * 0.5 + bob, x + sway, 18.4 + len + bob); ctx.stroke();
    }
  }
  ctx.restore();
  // Lantern eyes glaring out of the shadow under the cap's rim.
  slitEyes(ctx, [[30.6, 21.4 + bob], [37, 20.8 + bob]], 1.85, WR_AMBER);
  // Front arm, raised forward with a rope-wrapped fist for the slam.
  limb(ctx, 35, 31 + bob, 44, 39 + bob + swing, 8.5, HD_CLAY[1]);
  barnacles(ctx, [[39.2, 33.6 + bob + swing * 0.5, 1.1]]);
  ell(ctx, 45.5, 41 + bob + swing, 6, 4.8); shade(ctx, HD_CLAY[2], HD_CLAY[0], 36, 46);
  ctx.save(); ctx.strokeStyle = WR_ROPE[0]; ctx.lineWidth = 1.2;
  for (const dx of [-2.2, 0, 2.2]) { ctx.beginPath(); ctx.moveTo(45 + dx - 1, 37.4 + bob + swing); ctx.lineTo(45 + dx + 1, 44.4 + bob + swing); ctx.stroke(); }
  ctx.restore();
  claws(46, 43.5 + bob + swing);
}

/** Ember Acolyte: a robed channeler holding green fire aloft. */
function drawAcolyte(ctx: Ctx, _s: number, f: number): void {
  const fl = [0, 1, 0.4, 1.4][f];
  ctx.beginPath();
  ctx.moveTo(17, 10);
  ctx.quadraticCurveTo(24, 18, 27, 32);
  ctx.quadraticCurveTo(17, 34, 7, 32);
  ctx.quadraticCurveTo(10, 18, 17, 10);
  ctx.closePath();
  shade(ctx, '#5a3018', '#26120a', 10, 33);
  limb(ctx, 13, 17, 10, 8, 2.4, '#4a2814');
  limb(ctx, 21, 17, 24, 8, 2.4, '#4a2814');
  ell(ctx, 17, 12, 4.4, 4.6);
  shade(ctx, '#6a3a1e', '#2c150b', 7, 17);
  eyes(ctx, [[16, 12.5], [18.6, 12.5]], 0.8, '#b6ffd2');
  softGlow(ctx, 17, 5, 8 + fl, 'rgba(125,255,176,0.85)');
  ctx.save();
  ctx.fillStyle = '#e6fff0';
  ctx.beginPath();
  ctx.moveTo(17, 0.5 - fl); ctx.quadraticCurveTo(20.5, 5, 17, 8); ctx.quadraticCurveTo(13.5, 5, 17, 0.5 - fl);
  ctx.fill();
  ctx.restore();
}

/** The Lumen: a healer in pale robes with a halo and a lantern staff. Faces right. */
function drawLumen(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const sway = [-1.4, 0, 1.4, 0][f];
  const step = [1, 0, -1, 0][f];
  const swing = [0.08, 0, -0.08, 0][f];
  ctx.fillStyle = '#4a3a28';
  ell(ctx, 20 + step * 2, 43.5, 3, 1.6); ctx.fill();
  ell(ctx, 28 - step * 2, 43.5, 3, 1.6); ctx.fill();
  // Lantern staff, the lantern swinging on its hook.
  limb(ctx, 34, 12 + bob, 32, 45, 2, '#c9a46a');
  ctx.save();
  ctx.translate(36, 11 + bob);
  ctx.rotate(swing);
  limb(ctx, 0, 0, 2, 4, 0.8, '#8a6a3a');
  softGlow(ctx, 2, 8, 11, 'rgba(255,230,150,0.95)');
  ctx.beginPath(); ctx.rect(-0.5, 5, 5, 6); shade(ctx, '#fff8d8', '#e0b04a', 5, 11, 0.9);
  ctx.restore();
  // Robe.
  ctx.beginPath();
  ctx.moveTo(18, 19 + bob);
  ctx.quadraticCurveTo(24, 16 + bob, 30, 19 + bob);
  ctx.lineTo(36 + sway, 42);
  ctx.quadraticCurveTo(24 + sway * 0.5, 45, 12 + sway, 42);
  ctx.closePath();
  shade(ctx, '#fbf4e2', '#b9ad94', 18, 44);
  // Gold stole down the front.
  ctx.save();
  ctx.fillStyle = '#e8b84a';
  ctx.beginPath();
  ctx.moveTo(22, 20 + bob); ctx.lineTo(25, 20 + bob); ctx.lineTo(26 + sway * 0.4, 42); ctx.lineTo(22.5 + sway * 0.4, 42.5); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 0.6; ctx.stroke();
  ctx.restore();
  // Arm to the staff.
  limb(ctx, 27, 23 + bob, 32.5, 26 + bob, 3.4, '#e9e0c8');
  ctx.fillStyle = '#e2b48a';
  ell(ctx, 33, 26 + bob, 1.7, 1.7); ctx.fill();
  // Hood, open face, halo.
  ctx.beginPath();
  ctx.moveTo(16, 10 + bob);
  ctx.quadraticCurveTo(23, 5 + bob, 29, 9 + bob);
  ctx.quadraticCurveTo(32, 14 + bob, 30, 20 + bob);
  ctx.quadraticCurveTo(24, 23 + bob, 18, 20 + bob);
  ctx.quadraticCurveTo(15, 15 + bob, 16, 10 + bob);
  ctx.closePath();
  shade(ctx, '#ffffff', '#cfc4a8', 5, 22);
  ell(ctx, 26.2, 14.8 + bob, 3.6, 4); ctx.fillStyle = '#e8bf98'; ctx.fill();
  ctx.fillStyle = '#3a2a20';
  ell(ctx, 25.4, 14.4 + bob, 0.6, 0.8); ctx.fill();
  ell(ctx, 28.2, 14.4 + bob, 0.6, 0.8); ctx.fill();
  ctx.save();
  ctx.strokeStyle = '#ffe08a';
  ctx.shadowColor = '#ffd27a';
  ctx.shadowBlur = 5;
  ctx.lineWidth = 1.6;
  ell(ctx, 23, 4.5 + bob + Math.sin(f * 1.57) * 0.4, 7, 2.2); ctx.stroke();
  ctx.restore();
}

/** The Bulwark: a plated knight behind a tower shield, mace in hand. Faces right. */
function drawBulwark(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -0.8, 0, -0.8][f];
  const step = [1.5, 0, -1.5, 0][f];
  ctx.fillStyle = '#2a2f38';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ell(ctx, 21 - step, 47, 4.5, 2.6); ctx.fill(); ctx.stroke();
  ell(ctx, 31 + step, 47, 4.5, 2.6); ctx.fill(); ctx.stroke();
  // Mace raised behind.
  limb(ctx, 17, 26 + bob, 11, 15 + bob, 2.2, '#6a4a2a');
  ell(ctx, 10, 13 + bob, 4, 4); shade(ctx, '#c8d0dc', '#4a5260', 9, 17, 1.1);
  ctx.fillStyle = '#e8eef6';
  for (const [x, y] of [[6.5, 11], [10, 8.6], [13.5, 11]]) { ell(ctx, x, y + bob, 1, 1); ctx.fill(); }
  // Body: a broad plated torso.
  ctx.beginPath();
  ctx.moveTo(15, 22 + bob);
  ctx.quadraticCurveTo(26, 15 + bob, 37, 22 + bob);
  ctx.lineTo(35, 42);
  ctx.quadraticCurveTo(26, 45, 17, 42);
  ctx.closePath();
  shade(ctx, '#8a97ab', '#2c323e', 16, 44, 1.5);
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(17, 31 + bob); ctx.quadraticCurveTo(26, 34 + bob, 35, 31 + bob); ctx.stroke();
  ctx.restore();
  // Pauldron and helm with a visor slit.
  ell(ctx, 18, 22 + bob, 6, 4.5); shade(ctx, '#b4c0d2', '#4a5262', 17, 27, 1.2);
  ctx.beginPath();
  ctx.moveTo(19, 18 + bob);
  ctx.quadraticCurveTo(19, 6 + bob, 27, 6 + bob);
  ctx.quadraticCurveTo(34, 7 + bob, 33, 18 + bob);
  ctx.closePath();
  shade(ctx, '#c4cedc', '#566070', 6, 18, 1.3);
  ctx.fillStyle = '#0c0e12';
  ctx.fillRect(25, 11.5 + bob, 8, 2);
  eyes(ctx, [[30.5, 12.5 + bob]], 0.8, '#ffd27a');
  ctx.fillStyle = '#d04a3a';
  ctx.beginPath(); ctx.moveTo(26, 6 + bob); ctx.quadraticCurveTo(20, 2 + bob, 16, 6 + bob); ctx.quadraticCurveTo(21, 4.5 + bob, 26, 7.5 + bob); ctx.fill();
  // Tower shield in front, with an ember sigil.
  ctx.beginPath();
  ctx.moveTo(33, 18 + bob);
  ctx.lineTo(45, 20 + bob);
  ctx.lineTo(45, 34 + bob);
  ctx.quadraticCurveTo(44, 43 + bob, 38, 46 + bob);
  ctx.quadraticCurveTo(33, 42 + bob, 32, 34 + bob);
  ctx.closePath();
  shade(ctx, '#6d7d96', '#2a3242', 18, 46, 1.6);
  ctx.save();
  ctx.strokeStyle = '#dfe7f2';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 3;
  // An ember sigil: a ringed sun.
  ell(ctx, 38.8, 31 + bob, 3.2, 3.2); ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#ffd27a';
  ell(ctx, 38.8, 31 + bob, 5.4, 5.4); ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(38.8 + Math.cos(a) * 6.4, 31 + bob + Math.sin(a) * 6.4); ctx.lineTo(38.8 + Math.cos(a) * 8, 31 + bob + Math.sin(a) * 8); ctx.stroke();
  }
  ctx.restore();
}

/** The Slagbinder: a squat figure in cooling slag plate, orange seams glowing through, a ladle of molten slag held out front. */
/** The Slagbinder. `anvil` is the Anvil stance (the tank): the same figure with an anvil-shaped slab of cooled slag
 * strapped to the back arm as a shield, and a second pauldron, so a party can tell its tank from a Bellows at a glance. */
function drawSlagbinder(ctx: Ctx, _s: number, f: number, anvil = false): void {
  const bob = [0, -0.8, 0, -0.8][f];
  const step = [1.5, 0, -1.5, 0][f];
  const SEAM = '#ff9b4a';
  ctx.fillStyle = '#26211f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ell(ctx, 20 - step, 47, 5, 2.8); ctx.fill(); ctx.stroke();
  ell(ctx, 31 + step, 47, 5, 2.8); ctx.fill(); ctx.stroke();
  // Back arm resting on a heavy hammer haft.
  limb(ctx, 16, 28 + bob, 11, 40 + bob, 3.2, '#3a3230');
  // Body: a broad, rounded slab of cooled slag.
  ctx.beginPath();
  ctx.moveTo(13, 24 + bob);
  ctx.quadraticCurveTo(25, 14 + bob, 37, 23 + bob);
  ctx.quadraticCurveTo(40, 34, 36, 44);
  ctx.quadraticCurveTo(25, 47, 15, 44);
  ctx.quadraticCurveTo(10, 34, 13, 24 + bob);
  ctx.closePath();
  shade(ctx, '#5d5450', '#1e1a19', 15, 46, 1.5);
  // Glowing seams between the plates.
  cracks(ctx, [
    [[14, 31 + bob], [20, 33 + bob], [26, 31.5 + bob], [33, 33.5 + bob], [38, 31 + bob]],
    [[22, 33 + bob], [21, 38], [23, 44]],
    [[31, 33.5 + bob], [32.5, 39], [31, 44]],
    [[19, 21 + bob], [21, 26 + bob]],
  ], SEAM, 1.1);
  // A glowing core in the chest.
  softGlow(ctx, 26, 37, 5, 'rgba(255,155,74,0.55)');
  ctx.save();
  ctx.fillStyle = '#ffd08a'; ctx.shadowColor = SEAM; ctx.shadowBlur = 4;
  ell(ctx, 26, 37, 1.6, 1.6); ctx.fill();
  ctx.restore();
  // Heavy pauldron.
  ell(ctx, 16, 23 + bob, 6.5, 5); shade(ctx, '#6e6460', '#2a2422', 18, 28, 1.2);
  cracks(ctx, [[[12, 23.5 + bob], [15, 22 + bob], [17, 24.5 + bob]]], SEAM, 0.9);
  // Helm: a rounded slag dome with a burning slit.
  ctx.beginPath();
  ctx.moveTo(18, 19 + bob);
  ctx.quadraticCurveTo(17.5, 6 + bob, 26.5, 6 + bob);
  ctx.quadraticCurveTo(34.5, 6.5 + bob, 34, 19 + bob);
  ctx.quadraticCurveTo(26, 21 + bob, 18, 19 + bob);
  ctx.closePath();
  shade(ctx, '#6a605b', '#2a2422', 6, 19, 1.3);
  ctx.save();
  ctx.fillStyle = '#ffb35c'; ctx.shadowColor = SEAM; ctx.shadowBlur = 4;
  ctx.fillRect(24.5, 12 + bob, 8, 1.8);
  ctx.restore();
  cracks(ctx, [[[22, 8 + bob], [23.5, 11 + bob]]], SEAM, 0.8);
  if (anvil) {
    // A second pauldron on the front shoulder.
    ell(ctx, 34, 23.5 + bob, 5.2, 4.2); shade(ctx, '#6e6460', '#2a2422', 19, 28, 1.2);
    cracks(ctx, [[[31.5, 23.5 + bob], [34, 22.5 + bob], [36.5, 24 + bob]]], SEAM, 0.8);
    // The anvil slab on the back arm, big enough to read at game scale: a flat striking face, a short horn to
    // the back, and a narrow waist over a wide foot.
    ctx.save();
    ctx.translate(12, 36 + bob);
    ctx.scale(1.25, 1.25);
    ctx.beginPath();
    ctx.moveTo(-10.5, -3.5);
    ctx.quadraticCurveTo(-7.5, -4, -5.5, -5.5);
    ctx.lineTo(8.5, -5.5);
    ctx.lineTo(8.5, -0.5);
    ctx.lineTo(5, 1.5);
    ctx.lineTo(5, 4.5);
    ctx.lineTo(9, 7.5);
    ctx.lineTo(-6.5, 7.5);
    ctx.lineTo(-2.5, 4.5);
    ctx.lineTo(-2.5, 1.5);
    ctx.lineTo(-5.5, -0.5);
    ctx.quadraticCurveTo(-8, -1.5, -10.5, -3.5);
    ctx.closePath();
    shade(ctx, '#58504c', '#16120f', -6, 8, 1.3);
    // The striking face catches the light; a seam glows through the waist.
    ctx.fillStyle = 'rgba(235,225,215,0.8)';
    ctx.fillRect(-5, -5, 13, 1.3);
    cracks(ctx, [[[-1.5, 3], [1, 4.5], [3.5, 3]]], SEAM, 0.8);
    ctx.restore();
  }
  // The slag cannon (Steve 25 Nov: the Slagbinder is a slow, heavy gunner): a squat iron barrel held level at the hip,
  // two brass bands, a flared muzzle with molten slag glowing in the bore, and a seam of heat along the breech.
  limb(ctx, 33, 26 + bob, 30, 33 + bob, 3, '#4a403c');
  ctx.save();
  ctx.translate(30, 33 + bob);
  // Breech: a rounded iron cap behind the grip.
  ell(ctx, -3, 0, 4.2, 4.4); shade(ctx, '#5a504c', '#1c1816', -4, 4, 1.2);
  // Barrel.
  ctx.beginPath();
  ctx.moveTo(-2, -4); ctx.lineTo(16, -3.4); ctx.lineTo(16, 3.4); ctx.lineTo(-2, 4);
  ctx.closePath();
  shade(ctx, '#6e6460', '#221d1b', -4, 4, 1.2);
  ctx.fillStyle = 'rgba(235,225,215,0.55)';
  ctx.fillRect(-1, -3.6, 16, 1.1);
  ctx.fillStyle = '#c99a3e';
  ctx.fillRect(4, -4, 1.8, 8); ctx.fillRect(11, -3.8, 1.6, 7.6);
  // Muzzle: a flared lip, and the hot bore inside it.
  ctx.beginPath();
  ctx.moveTo(16, -4.8); ctx.lineTo(19.5, -5.4); ctx.lineTo(19.5, 5.4); ctx.lineTo(16, 4.8);
  ctx.closePath();
  shade(ctx, '#7a6e68', '#2c2624', -5, 5, 1.2);
  ctx.save();
  ctx.fillStyle = '#ffb347'; ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 5;
  ell(ctx, 19.6, 0, 1.1, 2.8); ctx.fill();
  ctx.restore();
  cracks(ctx, [[[-4, -1.5], [0, -0.5], [2.5, -1.8]]], SEAM, 0.8);
  ctx.restore();
  // The hand on the grip, and a wisp of heat off the muzzle that rises frame by frame.
  ell(ctx, 30.5, 34.5 + bob, 2.6, 2.4); shade(ctx, '#6e6460', '#2a2422', 32, 37, 1);
  ctx.fillStyle = `rgba(200,190,180,${0.35 - (f % 2) * 0.15})`;
  ell(ctx, 50, 29 + bob - f, 1.6, 1.6); ctx.fill();
}

/** A route gate: a broken stone arch. The portal inside is a separate tinted glow. */
function drawGate(ctx: Ctx, s: number): void {
  const c = s / 2;
  ctx.beginPath();
  ctx.moveTo(c - 30, s - 6);
  ctx.lineTo(c - 30, 34);
  ctx.quadraticCurveTo(c - 30, 8, c, 8);
  ctx.quadraticCurveTo(c + 30, 8, c + 30, 34);
  ctx.lineTo(c + 30, s - 6);
  ctx.lineTo(c + 20, s - 6);
  ctx.lineTo(c + 20, 36);
  ctx.quadraticCurveTo(c + 20, 18, c, 18);
  ctx.quadraticCurveTo(c - 20, 18, c - 20, 36);
  ctx.lineTo(c - 20, s - 6);
  ctx.closePath();
  shade(ctx, '#6a5e58', '#2a2220', 8, s - 6, 1.8);
  // Stone joints and a keystone.
  ctx.save();
  ctx.strokeStyle = 'rgba(10,5,5,0.55)';
  ctx.lineWidth = 1;
  for (const y of [44, 56, 68]) {
    ctx.beginPath(); ctx.moveTo(c - 30, y); ctx.lineTo(c - 20, y); ctx.moveTo(c + 20, y); ctx.lineTo(c + 30, y); ctx.stroke();
  }
  for (const a of [-1.1, -0.55, 0.55, 1.1]) {
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(a) * 10, 28 - Math.cos(a) * 10);
    ctx.lineTo(c + Math.sin(a) * 23, 28 - Math.cos(a) * 21);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(c - 5, 7); ctx.lineTo(c + 5, 7); ctx.lineTo(c + 4, 19); ctx.lineTo(c - 4, 19); ctx.closePath();
  shade(ctx, '#8a7c74', '#3a3030', 7, 19, 1.3);
  // Rubble at the feet.
  for (const [x, r] of [[c - 34, 3], [c + 33, 2.5], [c + 26, 2]] as [number, number][]) {
    ell(ctx, x, s - 6, r * 1.3, r); shade(ctx, '#5a4e48', '#221a18', s - 6 - r, s - 6 + r, 1);
  }
}

/** Portal glow that fills a gate arch (white, tinted by the gate's kind). */
function drawPortal(ctx: Ctx, s: number): void {
  const c = s / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c - 20, s - 6);
  ctx.lineTo(c - 20, 36);
  ctx.quadraticCurveTo(c - 20, 18, c, 18);
  ctx.quadraticCurveTo(c + 20, 18, c + 20, 36);
  ctx.lineTo(c + 20, s - 6);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createRadialGradient(c, s * 0.6, 2, c, s * 0.6, 34);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0.15)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.05) {
      const a = k * 2.1 + t * 4;
      const r = 3 + t * 16;
      const x = c + Math.cos(a) * r;
      const y = s * 0.6 + Math.sin(a) * r * 1.3;
      if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Grandmother Slag (world boss): a towering crone of cooled slag with a molten ladle. Faces right. */
function drawSlagCrone(ctx: Ctx, s: number, f: number): void {
  const sway = [0, 1.5, 3, 1.5][f];
  const drip = [0, 2, 4, 6][f];
  const c = s / 2;
  // Skirts of layered slag, wide at the ground.
  ctx.beginPath();
  ctx.moveTo(c - 44, 120);
  ctx.quadraticCurveTo(c - 40, 70, c - 18, 48);
  ctx.lineTo(c + 18, 48);
  ctx.quadraticCurveTo(c + 40, 70, c + 44 + sway * 0.4, 120);
  ctx.quadraticCurveTo(c, 126, c - 44, 120);
  ctx.closePath();
  shade(ctx, '#4a3f3c', '#151110', 48, 124, 2.2);
  // Glowing seams in the skirts.
  cracks(ctx, [[[c - 30, 112], [c - 24, 96], [c - 28, 80]], [[c + 2, 118], [c + 6, 100], [c + 1, 86], [c + 5, 70]], [[c + 28, 114], [c + 24, 98]]], '#ff8a3d', 1.6);
  // Hunched back with a shawl.
  ell(ctx, c - 6, 50, 30, 20, -0.2);
  shade(ctx, '#5a4d48', '#1f1917', 30, 70, 2);
  ctx.save();
  ctx.fillStyle = '#7a2e22';
  ctx.beginPath();
  ctx.moveTo(c - 34, 46); ctx.quadraticCurveTo(c - 6, 30, c + 22, 44); ctx.quadraticCurveTo(c + 6, 66, c - 28, 62); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  // Cooled slag spurs jutting along the hunched spine.
  spikes(ctx, [[c - 34, 44, c - 28, 40, c - 42, 30], [c - 26, 39, c - 19, 36, c - 30, 23], [c - 17, 35, c - 10, 33, c - 18, 20], [c - 8, 33, c - 2, 33, c - 6, 22]], '#6a5a54', '#1f1917', 1.3);
  // Back arm leaning on a staff of fused rebar, bony talons wrapped round it.
  limb(ctx, c - 24, 56, c - 36, 82, 6, '#3d3331');
  limb(ctx, c - 38, 30, c - 36, 122, 3.4, '#2a2624');
  spikes(ctx, [[c - 36, 80, c - 33, 82, c - 42, 86], [c - 35, 84, c - 32, 86, c - 41, 91], [c - 38, 84, c - 35, 87, c - 31, 92]], '#d8c8b8', '#5a4a40', 0.9);
  // Head jutting forward: a peaked hood over a gaunt hag's face, hooked nose, slit ember eyes and a jutting chin.
  ctx.beginPath();
  ctx.moveTo(c + 4, 34);
  ctx.quadraticCurveTo(c + 3, 18, c - 3, 5);
  ctx.quadraticCurveTo(c + 18, 7, c + 32, 18);
  ctx.quadraticCurveTo(c + 40, 30, c + 32, 44);
  ctx.quadraticCurveTo(c + 18, 48, c + 6, 42);
  ctx.closePath();
  shade(ctx, '#6a5a54', '#2a221f', 5, 46, 1.8);
  ell(ctx, c + 27, 31, 9, 12); ctx.fillStyle = '#120a08'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c + 21, 22);
  ctx.quadraticCurveTo(c + 28, 19, c + 32, 23);
  ctx.lineTo(c + 34, 28);
  ctx.lineTo(c + 40, 33);
  ctx.lineTo(c + 34.5, 34);
  ctx.lineTo(c + 34, 37);
  ctx.lineTo(c + 32.5, 40);
  ctx.lineTo(c + 37, 44);
  ctx.lineTo(c + 30, 44.5);
  ctx.quadraticCurveTo(c + 22, 42, c + 21, 33);
  ctx.closePath();
  shade(ctx, '#c9b8a8', '#6e5d52', 19, 45, 1.2);
  ctx.fillStyle = '#2a1610';
  for (const x of [c + 25, c + 30.5]) { ell(ctx, x, 28.4, 2.8, 1.8, 0.25); ctx.fill(); }
  // A crooked grin of fangs.
  ctx.beginPath(); ctx.moveTo(c + 24, 36); ctx.lineTo(c + 34, 35.4); ctx.lineTo(c + 33, 38.6); ctx.lineTo(c + 25, 38.4); ctx.closePath(); ctx.fillStyle = '#1a0e0a'; ctx.fill();
  fangRow(ctx, c + 24.5, c + 33.5, 35.8, 4, 1.9, '#e8dccb');
  fangRow(ctx, c + 25.5, c + 32.5, 38.5, 3, -1.6, '#e8dccb');
  slitEyes(ctx, [[c + 25, 28.2], [c + 30.6, 27.8]], 1.3, '#ffb347');
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(c + 22, 25); ctx.lineTo(c + 33, 27.4); ctx.stroke();
  // Wild ash hair.
  ctx.save();
  ctx.strokeStyle = '#9a8f88';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (const [x, y, dx, dy] of [[c + 6, 22, -10, 6], [c + 10, 16, -12, -2], [c + 16, 13, -8, -8], [c + 4, 30, -12, 12]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx * 0.6, y + dy * 0.2 - 3, x + dx, y + dy); ctx.stroke();
  }
  ctx.restore();
  // Front arm holding out a ladle of molten slag that drips.
  limb(ctx, c + 14, 54, c + 34, 62, 6, '#4a3e3a');
  limb(ctx, c + 34, 62, c + 52, 58 + sway * 0.5, 2.4, '#3a3230');
  const hy = 58 + sway * 0.5;
  spikes(ctx, [[c + 45, hy - 2, c + 48, hy - 2, c + 50, hy - 8], [c + 44, hy + 1, c + 47, hy + 2, c + 51, hy + 5], [c + 41, hy + 1, c + 44, hy + 2, c + 44, hy + 7]], '#d8c8b8', '#5a4a40', 0.9);
  softGlow(ctx, c + 54, 62 + sway * 0.5, 16, 'rgba(255,150,60,0.9)');
  ell(ctx, c + 54, 62 + sway * 0.5, 8, 4.4);
  shade(ctx, '#fff0b0', '#e0601f', 58, 66, 1.4);
  ctx.save();
  ctx.fillStyle = '#ffb347';
  ctx.shadowColor = '#ff8a3d';
  ctx.shadowBlur = 4;
  ctx.beginPath();
  const dy = 66 + sway * 0.5;
  ctx.moveTo(c + 52, dy); ctx.quadraticCurveTo(c + 54, dy + 4 + drip, c + 52, dy + 6 + drip); ctx.quadraticCurveTo(c + 50, dy + 4 + drip, c + 52, dy);
  ctx.fill();
  ctx.restore();
}

/**
 * The Cinder Colossus (a world boss; its shadow fight uses this sheet): a hulking giant of stacked cinder blocks,
 * all shoulders and fists, with a tiny head and one furnace slit for an eye. Knuckles drag on the ground; the
 * shoulders heave as it breathes and the core in its chest pulses. 128 units, faces right.
 */
function drawColossus(ctx: Ctx, s: number, f: number): void {
  const heave = [0, -1.5, -3, -1.5][f];
  const pulse = [0.7, 0.85, 1, 0.85][f];
  const c = s / 2;
  softGlow(ctx, c, 70, 56, `rgba(255,120,40,${0.14 * pulse})`);
  // Stubby pillar legs.
  for (const x of [c - 20, c + 12]) {
    ctx.beginPath(); ctx.rect(x, 96, 16, 24);
    shade(ctx, '#3e3532', '#141010', 96, 120, 1.8);
  }
  cracks(ctx, [[[c - 14, 100], [c - 10, 110], [c - 13, 118]], [[c + 18, 102], [c + 21, 114]]], '#ff8a3d', 1.2);
  // The torso: a wide block, narrower at the waist.
  ctx.beginPath();
  ctx.moveTo(c - 34, 44 + heave);
  ctx.lineTo(c + 34, 44 + heave);
  ctx.lineTo(c + 24, 100);
  ctx.lineTo(c - 24, 100);
  ctx.closePath();
  shade(ctx, '#544945', '#1a1514', 44, 100, 2.2);
  // Block seams across the body.
  ctx.save();
  ctx.strokeStyle = 'rgba(12,5,6,0.7)'; ctx.lineWidth = 1.4;
  for (const [x1, y1, x2, y2] of [[c - 31, 62, c + 31, 62], [c - 27, 82, c + 27, 82], [c - 8, 44, c - 10, 62], [c + 14, 62, c + 12, 82], [c - 14, 82, c - 13, 100]]) {
    ctx.beginPath(); ctx.moveTo(x1, y1 + (y1 < 50 ? heave : 0)); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();
  // The core: a glowing furnace heart behind a cracked plate.
  softGlow(ctx, c + 2, 70, 16, `rgba(255,170,70,${0.85 * pulse})`);
  ell(ctx, c + 2, 70, 7, 7);
  ctx.save(); ctx.fillStyle = '#ffd890'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 8 * pulse; ctx.fill(); ctx.restore();
  cracks(ctx, [[[c - 6, 64], [c + 2, 70], [c - 4, 78]], [[c + 10, 64], [c + 2, 70], [c + 12, 76]], [[c - 20, 90], [c - 10, 94], [c + 2, 90]]], '#ff9b4a', 1.4);
  // Boulder shoulders.
  for (const [x, r] of [[c - 34, 15], [c + 34, 15]] as const) {
    ell(ctx, x, 44 + heave, r, r * 0.85);
    shade(ctx, '#655853', '#221b19', 30 + heave, 58 + heave, 2);
  }
  cracks(ctx, [[[c - 42, 40 + heave], [c - 34, 36 + heave], [c - 28, 42 + heave]], [[c + 28, 40 + heave], [c + 36, 37 + heave]]], '#ff8a3d', 1.1);
  // Arms hanging to knuckles that drag the ground.
  limb(ctx, c - 40, 54 + heave, c - 46, 92, 11, '#433835');
  limb(ctx, c + 40, 54 + heave, c + 47, 92, 11, '#4a3f3b');
  for (const x of [c - 47, c + 48]) {
    ell(ctx, x, 104, 11, 9);
    shade(ctx, '#5a4e49', '#1c1716', 95, 113, 1.8);
  }
  cracks(ctx, [[[c + 42, 102], [c + 48, 106], [c + 54, 102]]], '#ff8a3d', 1);
  // Jagged cinder spikes jutting from the shoulders and the knuckles.
  spikes(ctx, [
    [c - 46, 40 + heave, c - 40, 34 + heave, c - 54, 24 + heave], [c - 38, 33 + heave, c - 32, 31 + heave, c - 38, 18 + heave], [c - 30, 31 + heave, c - 25, 33 + heave, c - 24, 21 + heave],
    [c + 26, 33 + heave, c + 31, 31 + heave, c + 30, 20 + heave], [c + 34, 31 + heave, c + 40, 33 + heave, c + 40, 16 + heave], [c + 42, 36 + heave, c + 47, 41 + heave, c + 55, 26 + heave],
  ], '#7a6a63', '#221b19', 1.4);
  spikes(ctx, [[c - 56, 102, c - 52, 98, c - 62, 94], [c + 52, 98, c + 57, 102, c + 63, 93], [c + 46, 96, c + 51, 96, c + 50, 88]], '#7a6a63', '#221b19', 1.1);
  // A brutish head sunk between the shoulders: a jutting horned brow, one furnace slit glaring down, and a slag-lit
  // underbite of cinder fangs.
  spikes(ctx, [[c - 9, 30 + heave, c - 4, 27 + heave, c - 16, 14 + heave], [c + 8, 27 + heave, c + 13, 30 + heave, c + 22, 13 + heave]], '#8a7a72', '#2a2220', 1.3);
  ctx.beginPath();
  ctx.moveTo(c - 11, 44 + heave);
  ctx.lineTo(c - 10, 28 + heave);
  ctx.lineTo(c + 1, 24 + heave);
  ctx.lineTo(c + 13, 28 + heave);
  ctx.lineTo(c + 16, 44 + heave);
  ctx.closePath();
  shade(ctx, '#6a5d57', '#2a2220', 24 + heave, 44 + heave, 1.8);
  // The mouth: a molten slot under the jaw line, fangs biting up and down.
  ctx.beginPath(); ctx.rect(c - 6, 37 + heave, 19, 5); ctx.fillStyle = `rgba(255,120,40,${0.85 * pulse})`; ctx.fill();
  fangRow(ctx, c - 6, c + 13, 37 + heave, 5, 2.6, '#d8cabc');
  fangRow(ctx, c - 6, c + 13, 42 + heave, 4, -3.2, '#d8cabc');
  // The furnace slit, now slanted down toward the front like a glare, under a heavy brow ridge.
  ctx.save();
  ctx.fillStyle = '#ffc861'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(c - 3, 30.5 + heave); ctx.lineTo(c + 13, 33.5 + heave); ctx.lineTo(c + 12, 35.5 + heave); ctx.lineTo(c - 2, 33.5 + heave); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(c - 10, 28 + heave); ctx.lineTo(c + 14, 31.5 + heave); ctx.stroke();
}

/**
 * The Furnace Regent (a world boss; its shadow fight uses this sheet): a tall, regal stove of black iron in a
 * heavy mantle, a crown of flame on a grated face, the grate in its belly roaring, and a poker for a sceptre.
 * The crown flickers and the mantle sways. 128 units, faces right.
 */
function drawRegent(ctx: Ctx, s: number, f: number): void {
  const sway = [0, 1.2, 2.4, 1.2][f];
  const flick = [0, 1, 2, 1][f];
  const c = s / 2;
  softGlow(ctx, c, 60, 58, 'rgba(255,140,50,0.14)');
  // The mantle: a heavy cloak falling wide to the ground behind the body.
  ctx.beginPath();
  ctx.moveTo(c - 18, 36);
  ctx.quadraticCurveTo(c - 44, 70, c - 46 - sway, 122);
  ctx.quadraticCurveTo(c, 128, c + 40 + sway * 0.5, 122);
  ctx.quadraticCurveTo(c + 36, 70, c + 18, 36);
  ctx.closePath();
  shade(ctx, '#6a2432', '#1e0a10', 36, 124, 2.2);
  // The mantle's ermine of pale ash at the hem.
  ctx.save();
  ctx.strokeStyle = '#cbbcae'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c - 44 - sway, 119); ctx.quadraticCurveTo(c, 125, c + 38 + sway * 0.5, 119); ctx.stroke();
  ctx.restore();
  // The body: a tall iron stove, flared at the base.
  ctx.beginPath();
  ctx.moveTo(c - 15, 40);
  ctx.lineTo(c + 15, 40);
  ctx.lineTo(c + 20, 112);
  ctx.lineTo(c - 20, 112);
  ctx.closePath();
  shade(ctx, '#4a4446', '#141214', 40, 112, 2);
  // Rivets and a brass band.
  ctx.save();
  ctx.fillStyle = '#c8a050';
  ctx.fillRect(c - 17, 58, 34, 3);
  ctx.fillStyle = 'rgba(200,180,150,0.6)';
  for (const y of [48, 70, 104]) for (const x of [c - 12, c + 12]) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  // The grate in its belly, roaring.
  softGlow(ctx, c, 86, 20, 'rgba(255,170,70,0.9)');
  ctx.beginPath(); ctx.rect(c - 11, 74, 22, 22);
  shade(ctx, '#ffd890', '#ff6a2a', 74, 96, 1.6);
  ctx.save();
  ctx.strokeStyle = '#1a1214'; ctx.lineWidth = 2.2;
  for (const x of [c - 5.5, c, c + 5.5]) { ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x, 96); ctx.stroke(); }
  ctx.restore();
  // Back arm under the mantle; front arm holds the poker sceptre, its tip glowing.
  limb(ctx, c - 14, 46, c - 24, 72, 6, '#3a3436');
  limb(ctx, c + 14, 46, c + 28, 66, 6, '#4a4446');
  limb(ctx, c + 30, 30, c + 32, 116, 2.6, '#2a2628');
  softGlow(ctx, c + 30, 26, 9, 'rgba(255,160,60,0.9)');
  ell(ctx, c + 30, 26, 3, 3);
  ctx.save(); ctx.fillStyle = '#ffd08a'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 6; ctx.fill(); ctx.restore();
  ell(ctx, c + 29, 66, 4.5, 4); shade(ctx, '#5a5456', '#2a2628', 62, 70, 1.4);
  // Iron talons on the gauntlet, curled round the poker.
  spikes(ctx, [[c + 31, 63, c + 33, 65, c + 37, 61], [c + 32, 66, c + 33, 68, c + 38, 67], [c + 30, 69, c + 32, 69, c + 34, 74]], '#9a9294', '#2a2628', 0.9);
  // Spiked pauldrons over both shoulders.
  for (const sx of [-1, 1]) {
    const px = c + sx * 15;
    spikes(ctx, [[px - 5, 40, px - 1, 38, px - 4 + sx * -2, 29], [px + 1, 38, px + 5, 40, px + 4 + sx * 4, 30], [px + sx * 5, 42, px + sx * 7, 46, px + sx * 13, 40]], '#7a7274', '#1e1c1e', 1.1);
    ell(ctx, px, 43, 7.5, 5);
    shade(ctx, '#6a6466', '#1e1c1e', 38, 48, 1.6);
    ctx.fillStyle = '#c8a050'; ell(ctx, px, 43, 1.4, 1.4); ctx.fill();
  }
  // Head and crown drawn a third wider, so the crown reads at game scale.
  ctx.save();
  ctx.translate(c, 0);
  ctx.scale(1.35, 1);
  ctx.translate(-c, 0);
  // Two swept-back iron horns behind the crown.
  spikes(ctx, [[c - 10.5, 27, c - 8, 15, c - 18, 3], [c + 8, 15, c + 10.5, 27, c + 18, 3]], '#b0a8a8', '#3a3436', 1.1);
  // The head: an iron helm tapering to a jaw, a furnace maw of iron fangs, and slit eyes glaring in a V.
  ctx.beginPath();
  ctx.moveTo(c - 9, 18); ctx.lineTo(c + 9, 18); ctx.lineTo(c + 10, 29); ctx.lineTo(c + 5, 39); ctx.lineTo(c - 5, 39); ctx.lineTo(c - 10, 29);
  ctx.closePath();
  shade(ctx, '#5a5456', '#1e1c1e', 18, 39, 1.8);
  ctx.save();
  ctx.fillStyle = '#ffb347'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 5;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(c + sx * 7.5, 22.6); ctx.lineTo(c + sx * 1.2, 25.4); ctx.lineTo(c + sx * 6.5, 26.4); ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.rect(c - 5, 30, 10, 6); ctx.fill();
  ctx.restore();
  fangRow(ctx, c - 5, c + 5, 30, 4, 2.8, '#c8c0bc');
  fangRow(ctx, c - 4.5, c + 4.5, 36, 3, -2.4, '#c8c0bc');
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(c - 9, 21); ctx.lineTo(c - 1, 24.6); ctx.moveTo(c + 9, 21); ctx.lineTo(c + 1, 24.6); ctx.stroke();
  // The crown: five flame tongues on a brass circlet.
  const tips: [number, number][] = [[c - 8, 4 + flick], [c - 4, 0 - flick], [c, 2 + flick * 0.5], [c + 4, -1 + flick], [c + 8, 4 - flick * 0.5]];
  ctx.save();
  ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(c - 10, 17);
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i];
    ctx.quadraticCurveTo(tx - 2.5, 12, tx, ty + 6);
    ctx.quadraticCurveTo(tx + 2.5, 12, tx + 2, 17);
  }
  ctx.closePath();
  const fg = ctx.createLinearGradient(0, 2, 0, 17);
  fg.addColorStop(0, '#fff0b0'); fg.addColorStop(0.5, '#ffb347'); fg.addColorStop(1, '#e0601f');
  ctx.fillStyle = fg; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#c8a050'; ctx.fillRect(c - 10, 15.5, 20, 3);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(c - 10, 15.5, 20, 3);
  ctx.restore();
}

/** The sheet that draws a world boss by its server name (its shadow fight and the hub's portrait). Old Ashmaw is
 * Old Vorhulm's name until migration 0007 runs. */
export const WORLD_BOSS_SHEET: Record<string, { key: string; size: number }> = {
  'Grandmother Slag': { key: 'slagCrone', size: 128 },
  'The Cinder Colossus': { key: 'colossus', size: 128 },
  'Old Vorhulm': { key: 'vorhulm', size: 192 },
  'Old Ashmaw': { key: 'vorhulm', size: 192 },
  'The Furnace Regent': { key: 'regent', size: 128 },
};
const WORLD_BOSS_DRAW: Record<string, FrameDraw> = { slagCrone: drawSlagCrone, colossus: drawColossus, vorhulm: drawVorhulm, regent: drawRegent };

/** Draws frame `f` of a world boss into a plain 2D canvas `px` pixels square, for the hub (no Phaser). */
export function drawWorldBossPortrait(ctx: Ctx, px: number, name: string, f = 0): boolean {
  const sh = WORLD_BOSS_SHEET[name];
  if (!sh) return false;
  ctx.save();
  ctx.scale(px / sh.size, px / sh.size);
  WORLD_BOSS_DRAW[sh.key](ctx, sh.size, f);
  ctx.restore();
  return true;
}

/**
 * Grandmother Slag in person, for the raid (R9): the shadow sprite's crone at 1.5x, with
 * a crown of cooled slag spikes, seams that pulse molten through her skirts, a brimming
 * ladle that spills, and embers falling around her. Drawn in the 128-unit space of
 * drawSlagCrone and scaled up, so the two always match.
 */
function drawSlagCroneRaid(ctx: Ctx, s: number, f: number): void {
  const k = s / 128;
  const c = 64;
  const pulse = [0.7, 0.85, 1, 0.85][f];
  const sway = [0, 1.5, 3, 1.5][f];
  ctx.save();
  // A touch smaller than the full frame and lowered, so the crown and the spill fit.
  ctx.scale(k * 0.94, k * 0.94);
  ctx.translate(0, 6);
  // A heat haze behind her.
  softGlow(ctx, c, 80, 60, `rgba(255,110,40,${0.22 * pulse})`);
  drawSlagCrone(ctx, 128, f);
  // Molten seams pulsing through the skirts, brighter than the shadow's.
  cracks(ctx, [[[c - 36, 118], [c - 32, 104], [c - 36, 92], [c - 30, 78]], [[c + 16, 120], [c + 20, 104], [c + 14, 90]], [[c - 12, 122], [c - 8, 108], [c - 14, 96]], [[c + 34, 118], [c + 30, 104], [c + 34, 92]]], `rgba(255,200,90,${pulse})`, 2);
  // A crown of cooled slag spikes along the hood, their tips still glowing.
  for (const [x, y, h, lean] of [[c + 8, 22, 9, -0.5], [c + 14, 15, 11, -0.25], [c + 21, 12, 12, 0], [c + 28, 13, 10, 0.25], [c + 34, 19, 8, 0.5]]) {
    const tx = x + Math.sin(lean) * h;
    const ty = y - Math.cos(lean) * h;
    ctx.beginPath(); ctx.moveTo(x - 2.4, y); ctx.lineTo(tx, ty); ctx.lineTo(x + 2.4, y); ctx.closePath();
    shade(ctx, '#5a4d48', '#211a18', ty, y, 1.1);
    softGlow(ctx, tx, ty, 3.5, `rgba(255,170,70,${0.9 * pulse})`);
  }
  // The ladle brims over: a second, longer pour and drops falling to the floor.
  const lx = c + 54;
  const ly = 66 + sway * 0.5;
  ctx.save();
  ctx.fillStyle = '#ffb347'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(lx + 3, ly); ctx.quadraticCurveTo(lx + 6, ly + 14, lx + 4, ly + 26 + f * 2); ctx.quadraticCurveTo(lx + 2, ly + 14, lx + 1, ly); ctx.fill();
  for (let d = 0; d < 3; d++) { ell(ctx, lx + 4 + (d - 1) * 3, ly + 34 + ((f + d * 2) % 6) * 4, 1.6, 2.2); ctx.fill(); }
  ctx.restore();
  // A pool of slag where it lands.
  ell(ctx, lx + 4, 122, 10, 3);
  ctx.fillStyle = `rgba(255,140,50,${0.75 * pulse})`; ctx.fill();
  // Embers drifting up around her.
  for (const [x, y] of [[c - 46, 60], [c - 30, 30], [c + 44, 34], [c + 6, 4], [c - 50, 96]]) {
    const yy = y - f * 3;
    softGlow(ctx, x, yy, 4, 'rgba(255,190,100,0.85)');
    ctx.fillStyle = '#ffe2a0'; ell(ctx, x, yy, 1, 1); ctx.fill();
  }
  ctx.restore();
}

/**
 * The Cinder Colossus in person, for raid 3 (Y6): the shadow sprite's giant at 1.5x, with molten slag running in
 * every seam between its blocks, two vents on its shoulders breathing flame, a blazing eye slit, slag dripping
 * from its knuckles into pools on the floor, and cinders drifting up. Drawn in the 128-unit space of
 * drawColossus and scaled up, so the two always match.
 */
function drawColossusRaid(ctx: Ctx, s: number, f: number, melt = false): void {
  const k = s / 128;
  const c = 64;
  const pulse = [0.7, 0.85, 1, 0.85][f];
  const heave = [0, -1.5, -3, -1.5][f];
  ctx.save();
  // A touch smaller than the full frame and lowered, so the shoulder flames fit.
  ctx.scale(k * 0.92, k * 0.92);
  ctx.translate(5, 10);
  softGlow(ctx, c, 76, 62, `rgba(255,110,40,${0.24 * pulse})`);
  drawColossus(ctx, 128, f);
  // Molten slag in the seams between the blocks, brighter than the shadow's.
  cracks(ctx, [[[c - 31, 62], [c - 8, 62], [c + 14, 62], [c + 31, 62]], [[c - 27, 82], [c - 4, 82], [c + 27, 82]], [[c - 8, 44 + heave], [c - 10, 62]], [[c + 14, 62], [c + 12, 82]], [[c - 14, 82], [c - 13, 100]]], `rgba(255,190,80,${0.85 * pulse})`, 1.8);
  // The eye slit blazes.
  softGlow(ctx, c + 5, 33.5 + heave, 9, `rgba(255,200,90,${0.9 * pulse})`);
  // Raid 3, "get behind him": a hot back and a cooled front. His back (left, as drawn facing right) carries an open
  // furnace hatch, bright and soft; his front half wears a heavy plate of cooled slag, dull and hard.
  softGlow(ctx, c - 22, 72, 18, `rgba(255,170,70,${0.8 * pulse})`);
  ctx.beginPath(); ctx.rect(c - 30, 64, 14, 16);
  shade(ctx, '#fff0b0', '#ff7a2a', 64, 80, 1.6);
  ctx.save(); ctx.strokeStyle = '#3a1a10'; ctx.lineWidth = 1.6;
  for (const x of [c - 25.5, c - 20.5]) { ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x, 80); ctx.stroke(); }
  ctx.restore();
  // The front plate: a broad slab over the chest and front shoulder.
  ctx.beginPath();
  ctx.moveTo(c + 6, 48 + heave);
  ctx.lineTo(c + 33, 48 + heave);
  ctx.lineTo(c + 27, 96);
  ctx.lineTo(c + 8, 98);
  ctx.quadraticCurveTo(c + 2, 72, c + 6, 48 + heave);
  ctx.closePath();
  shade(ctx, melt ? '#7a4a38' : '#8a8a92', melt ? '#2a120c' : '#33323a', 48, 98, 1.8);
  ctx.save();
  ctx.strokeStyle = 'rgba(230,235,245,0.55)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(c + 8, 50 + heave); ctx.lineTo(c + 31, 50 + heave); ctx.stroke();
  ctx.fillStyle = 'rgba(200,205,215,0.7)';
  for (const [x, y] of [[c + 12, 56], [c + 27, 56], [c + 12, 90], [c + 24, 90]]) { ctx.beginPath(); ctx.arc(x, y + (y < 60 ? heave : 0), 1.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  if (melt) {
    // Meltdown: the plate splits and glows through, so front and back no longer matter.
    cracks(ctx, [[[c + 20, 48 + heave], [c + 16, 60], [c + 22, 70], [c + 14, 82], [c + 19, 97]], [[c + 16, 60], [c + 28, 64]], [[c + 22, 70], [c + 9, 74]], [[c + 14, 82], [c + 25, 88]]], `rgba(255,220,120,${pulse})`, 2.2);
    softGlow(ctx, c + 18, 72, 20, `rgba(255,150,50,${0.55 * pulse})`);
  }
  // Two vents on the shoulders, each breathing a tongue of flame.
  for (const [x, lean] of [[c - 36, -0.25], [c + 36, 0.25]] as const) {
    const y = 32 + heave;
    ctx.beginPath(); ctx.rect(x - 4, y - 4, 8, 6);
    shade(ctx, '#4a3f3b', '#1a1514', y - 4, y + 2, 1.2);
    const h = 10 + 3 * pulse + (f % 2) * 2;
    flameTongue(ctx, x, y - 4, 3.6, x + Math.sin(lean) * h, y - 4 - h, '#fff0b0', '#ffb347', '#e0601f');
  }
  // Slag drips from the knuckles into pools on the floor.
  for (const x of [c - 47, c + 48]) {
    ctx.save();
    ctx.fillStyle = '#ffb347'; ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 5;
    ell(ctx, x + 2, 114 + ((f * 2) % 6), 1.6, 2.4); ctx.fill();
    ctx.restore();
    ell(ctx, x + 2, 121, 9, 2.6);
    ctx.fillStyle = `rgba(255,140,50,${0.7 * pulse})`; ctx.fill();
  }
  // Cinders drifting up.
  for (const [x, y] of [[c - 52, 50], [c - 24, 20], [c + 50, 24], [c + 10, 6], [c + 56, 80]]) {
    const yy = y - f * 3;
    softGlow(ctx, x, yy, 4, 'rgba(255,190,100,0.85)');
    ctx.fillStyle = '#ffe2a0'; ell(ctx, x, yy, 1, 1); ctx.fill();
  }
  ctx.restore();
}

/**
 * The Furnace Regent in person, for raid 4, the Flue (B2): the shadow sprite's stove king at 1.5x, standing in
 * the mouth of a flue with a column of smoke and sparks rising behind him. His crown burns taller, his grate roars,
 * and two Decree seals hang from his belt on chains, the seals he hands down in the fight. `abdicate` (phase 3,
 * Abdication): the Decrees stop, so the seals are gone, the crown slips askew and dims, and fire pours out of his
 * collar and grate as he burns down. Drawn in the 128-unit space of drawRegent and scaled up, so the two match.
 */
function drawRegentRaid(ctx: Ctx, s: number, f: number, abdicate = false): void {
  const k = s / 128;
  const c = 64;
  const pulse = [0.7, 0.85, 1, 0.85][f];
  ctx.save();
  ctx.scale(k * 0.9, k * 0.9);
  ctx.translate(7, 12);
  // The flue behind him: a dark brick column, smoke and sparks rising out of its top.
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.moveTo(c - 26, 118); ctx.lineTo(c - 22, -8); ctx.lineTo(c + 22, -8); ctx.lineTo(c + 26, 118); ctx.closePath();
  shade(ctx, '#2a1c1a', '#140c0c', -8, 118, 1.2);
  ctx.strokeStyle = 'rgba(90,56,44,0.55)'; ctx.lineWidth = 0.9;
  for (let y = 4; y < 116; y += 9) { ctx.beginPath(); ctx.moveTo(c - 24, y); ctx.lineTo(c + 24, y); ctx.stroke(); }
  ctx.restore();
  softGlow(ctx, c, 70, 64, `rgba(255,120,40,${(abdicate ? 0.34 : 0.22) * pulse})`);
  for (const [x, y] of [[c - 12, 8], [c + 8, -2], [c - 4, -10], [c + 16, 14], [c - 18, 22]]) {
    const yy = y - f * 3;
    softGlow(ctx, x, yy, 3.5, 'rgba(255,190,100,0.8)');
  }
  // The regent himself.
  ctx.save();
  if (abdicate) { ctx.translate(c, 118); ctx.rotate(-0.04); ctx.translate(-c, -118); }
  drawRegent(ctx, 128, f);
  ctx.restore();
  // The grate roars brighter (white hot when he abdicates).
  softGlow(ctx, c, 86, 26, abdicate ? `rgba(255,240,190,${0.9 * pulse})` : `rgba(255,170,70,${0.6 * pulse})`);
  // The crown burns taller and brighter over the circlet (low and guttering, tipped to one side, when he abdicates).
  softGlow(ctx, c, 8, abdicate ? 12 : 20, `rgba(255,200,90,${(abdicate ? 0.45 : 0.85) * pulse})`);
  for (const [x, h] of [[c - 9, 7], [c - 3, 12], [c + 3, 10], [c + 9, 7]] as const) {
    const hh = (abdicate ? h * 0.4 : h) + (f % 2 ? 1.5 : 0) * (x < c ? 1 : -1);
    flameLick(ctx, x, 14, 2.4, x + (abdicate ? -3 : (f - 1.5) * 0.4), 14 - hh - 4);
  }
  if (!abdicate) {
    // Two Decree seals on chains from his belt: burning wax discs stamped with a crown, the burdens he hands down.
    // They hang at his hips, either side of the grate, so they never cover it.
    for (const [x, len] of [[c - 18, 16], [c + 18, 11]] as const) {
      ctx.save();
      ctx.strokeStyle = '#8a7a60'; ctx.lineWidth = 1.2; ctx.setLineDash([2, 1.5]);
      ctx.beginPath(); ctx.moveTo(x, 59); ctx.lineTo(x + (f % 2 ? 0.8 : -0.8), 60 + len); ctx.stroke();
      ctx.restore();
      const sy = 60 + len + 4;
      softGlow(ctx, x, sy, 8, `rgba(255,140,60,${0.8 * pulse})`);
      ell(ctx, x, sy, 4.6, 4.6); shade(ctx, '#e0402a', '#7a1410', sy - 4.6, sy + 4.6, 1.2);
      ctx.save(); ctx.fillStyle = '#ffd08a';
      ctx.beginPath(); ctx.moveTo(x - 2.4, sy + 1.4); ctx.lineTo(x - 2.4, sy - 1.2); ctx.lineTo(x - 1.2, sy); ctx.lineTo(x, sy - 1.8); ctx.lineTo(x + 1.2, sy); ctx.lineTo(x + 2.4, sy - 1.2); ctx.lineTo(x + 2.4, sy + 1.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  } else {
    // Abdication: fire pours out of his collar and grate seams.
    softGlow(ctx, c, 40, 18, `rgba(255,180,80,${0.8 * pulse})`);
    for (const [x, lean] of [[c - 10, -0.5], [c + 10, 0.5], [c, 0]] as const) {
      const h = 11 + 4 * pulse + (f % 2) * 2;
      flameLick(ctx, x, 42, 3.2, x + Math.sin(lean) * h, 42 - h);
    }
    cracks(ctx, [[[c - 17, 62], [c - 12, 72], [c - 16, 84], [c - 12, 100]], [[c + 16, 66], [c + 12, 80], [c + 17, 96]]], `rgba(255,220,120,${pulse})`, 1.8);
  }
  // Embers on the floor at his hem.
  for (const [x, y] of [[c - 40, 122], [c + 36, 123], [c - 20, 125], [c + 18, 125]]) {
    softGlow(ctx, x, y, 3, `rgba(255,160,70,${0.7 * pulse})`);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ the Drowned Foundry

/** Glass Warden: a hunched golem of cracked furnace glass around a banked ember, bristling with broken shards. */
function drawGlassWarden(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const swing = [1.5, 0, -1.5, 0][f];
  const pane = (pts: [number, number][], top: string, bottom: string, y0: number, y1: number) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + bob) : ctx.moveTo(x, y + bob)));
    ctx.closePath();
    shade(ctx, top, bottom, y0 + bob, y1 + bob, 1.3);
  };
  // Feet: jagged glass hooves.
  ctx.fillStyle = '#1a2a33';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  for (const x of [21 - swing, 35 + swing]) {
    ctx.beginPath(); ctx.moveTo(x - 5.5, 51); ctx.lineTo(x - 3, 46); ctx.lineTo(x + 3, 45.5); ctx.lineTo(x + 6.5, 51); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Back arm: a long broken shard, sharp at the end.
  pane([[10, 24], [16, 22], [14, 38 - swing], [9, 47 - swing], [7, 37 - swing]], 'rgba(150,225,245,0.85)', 'rgba(40,90,110,0.9)', 22, 47);
  // Shard spikes jutting from the back and shoulders, behind the torso.
  pane([[17, 20], [11, 7], [22, 16]], 'rgba(200,245,255,0.95)', 'rgba(60,120,140,0.95)', 7, 20);
  pane([[22, 16], [19, 3], [27, 13]], 'rgba(200,245,255,0.95)', 'rgba(60,120,140,0.95)', 3, 16);
  pane([[36, 15], [43, 6], [40, 19]], 'rgba(200,245,255,0.95)', 'rgba(60,120,140,0.95)', 6, 19);
  // Torso: faceted panes, hunched forward.
  pane([[15, 19], [27, 13], [40, 17], [43, 33], [35, 46], [22, 46], [14, 34]], 'rgba(170,235,250,0.92)', 'rgba(36,82,104,0.95)', 13, 46);
  // The ember core seen through the glass.
  softGlow(ctx, 28, 30 + bob, 11, 'rgba(255,150,60,0.9)');
  ell(ctx, 28, 30 + bob, 3.6, 4.2); ctx.fillStyle = '#fff1c0'; ctx.fill();
  // Facet lines and cracks.
  ctx.save();
  ctx.strokeStyle = 'rgba(230,250,255,0.55)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(27, 13 + bob); ctx.lineTo(28, 22 + bob); ctx.lineTo(15, 19 + bob);
  ctx.moveTo(28, 22 + bob); ctx.lineTo(40, 17 + bob);
  ctx.moveTo(14, 34 + bob); ctx.lineTo(22, 38 + bob); ctx.lineTo(34, 38 + bob); ctx.lineTo(43, 33 + bob);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.moveTo(19, 21 + bob); ctx.lineTo(22, 26 + bob); ctx.lineTo(20, 30 + bob); ctx.lineTo(23, 35 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, 21 + bob); ctx.lineTo(35, 25 + bob); ctx.lineTo(37, 28 + bob); ctx.stroke();
  ctx.restore();
  // Head: a low, wedge-shaped prism thrust forward, a heavy brow over a slanted eye slit, and shard tusks below.
  pane([[30, 18], [32, 23], [34, 19]], 'rgba(220,250,255,0.95)', 'rgba(70,140,160,0.95)', 18, 23);
  pane([[37, 17], [38.5, 22.5], [40, 17]], 'rgba(220,250,255,0.95)', 'rgba(70,140,160,0.95)', 17, 22.5);
  pane([[24, 11], [30, 7], [41, 9], [43, 14], [36, 18], [27, 17]], 'rgba(200,245,255,0.95)', 'rgba(60,120,140,0.95)', 7, 18);
  ctx.fillStyle = 'rgba(20,40,50,0.9)';
  ctx.beginPath(); ctx.moveTo(29, 10.5 + bob); ctx.lineTo(42, 12 + bob); ctx.lineTo(41, 14.6 + bob); ctx.lineTo(31, 14 + bob); ctx.closePath(); ctx.fill();
  slitEyes(ctx, [[34.5, 12.6 + bob], [39.3, 13.2 + bob]], 1.3, '#ffb347');
  // Front arm: a mirror shield, its edge broken into a saw of shards.
  pane([[40, 22], [47, 24], [49, 29], [52, 31], [49.5, 34], [52, 38], [50, 40 + swing], [42, 42 + swing]], 'rgba(220,250,255,0.95)', 'rgba(70,140,160,0.95)', 22, 42);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.moveTo(42, 25 + bob); ctx.lineTo(45, 26 + bob); ctx.lineTo(43, 34 + bob + swing); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------ the Foundry's foes (CP5)
// docs/design/foundry-foes.md and world.md: "a waterlogged kettle that builds a head of steam, shows its lane and runs
// it", "a great clay platter carried as a shield", "two jugs fired together". Court clay (HD_CLAY, style.ts MASTER.clay)
// under the Foundry's rust glaze, with verdigris copper fittings (ACCENTS.foundry). The glaze stays on the warm side:
// the Foundry floor is green-grey stone and an all-verdigris body would sink into it, as the Wrackline's teal did.
// Each keeps its old sheet size (Kettle 56, Platter 56, Twin Jug 40) and faces right.
const FD_RUST = ['#5a2e1c', '#8a4a2a', '#b06a3e'] as const;
const FD_VERD = ['#24564a', '#3f8f7a', '#7cc4ae'] as const;
const FD_BONE = '#ede3cf';

/** A puff of steam: three overlapping soft discs, pale and see-through. */
function steamPuff(ctx: Ctx, x: number, y: number, r: number, a = 0.55): void {
  ctx.save();
  for (const [dx, dy, k] of [[0, 0, 1], [-r * 0.7, r * 0.25, 0.75], [r * 0.6, r * 0.35, 0.7]] as [number, number, number][]) {
    softGlow(ctx, x + dx, y + dy, r * k * 1.3, `rgba(237,227,207,${a})`);
  }
  ctx.restore();
}

/**
 * Kettle (charger): a waterlogged clay kettle galloping on four stubby legs, its long spout thrust forward like a horn
 * along the lane it runs. A head of steam: the lid rattles up on a slit of fire, steam jets from the spout tip and
 * trails off its back. Rust glaze over the top half, dripping; a riveted verdigris hoop round the belly; the handle
 * arches over its back as a ridge of clay spines. Slit eyes over the spout and a fanged crack of a mouth under it.
 */
function drawKettle(ctx: Ctx, _s: number, f: number): void {
  const a = [0.55, 0.2, -0.55, -0.2][f];
  const bob = [0, -1, 0, -1][f];
  const lid = [0.4, 1.6, 0.8, 2][f];
  // Steam trailing off its back.
  steamPuff(ctx, 7 - f * 0.8, 24 + bob - f * 0.6, 3.6 + (f % 2) * 0.6, 0.4);
  steamPuff(ctx, 3 - f * 0.5, 19 + bob - f * 0.5, 2.6, 0.28);
  // Legs at a gallop, bone toe claws.
  for (const [x, k] of [[15, a], [20, -a], [31, -a], [36, a]] as [number, number][]) {
    const fx = x + Math.sin(k) * 6;
    limb(ctx, x, 37 + bob, fx, 46, 3.2, HD_CLAY[0]);
    ctx.save(); ctx.fillStyle = FD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(fx - 1.8, 46); ctx.lineTo(fx + 2.6, 46.4); ctx.lineTo(fx + 0.6, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // The spout: thick at the belly, tapering forward and up past the nose.
  ctx.beginPath();
  ctx.moveTo(35, 27 + bob); ctx.quadraticCurveTo(44, 26 + bob, 52.5, 20 + bob); ctx.lineTo(54, 23.4 + bob);
  ctx.quadraticCurveTo(46, 31 + bob, 37, 35 + bob); ctx.closePath();
  shade(ctx, FD_RUST[2], FD_RUST[0], 20, 35, 1.4);
  ctx.save(); ctx.strokeStyle = 'rgba(237,227,207,0.4)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(38, 28 + bob); ctx.quadraticCurveTo(45, 27.4 + bob, 51.6, 21.6 + bob); ctx.stroke(); ctx.restore();
  // A verdigris collar at the spout tip, hot inside, steam jetting forward.
  ctx.beginPath(); ctx.ellipse(53.2, 21.7 + bob, 1.4, 2.2, -0.6, 0, Math.PI * 2); shade(ctx, FD_VERD[2], FD_VERD[0], 19.5, 24, 0.9);
  softGlow(ctx, 53.6, 21.4 + bob, 2.6 + lid * 0.4, 'rgba(255,160,64,0.95)');
  steamPuff(ctx, 54 + lid * 0.4, 17.5 + bob - lid * 0.6, 1.8 + lid * 0.35, 0.5);
  // The handle: an arch over its back, studded with clay spines.
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, c] of [[5.4, INK], [3.4, HD_CLAY[1]]] as [number, string][]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(11, 30 + bob); ctx.quadraticCurveTo(9, 14 + bob, 21, 15 + bob); ctx.stroke();
  }
  ctx.restore();
  spikes(ctx, [[8.6, 24 + bob, 9.4, 20 + bob, 4.2, 19 + bob], [10.4, 18.6 + bob, 13.4, 16 + bob, 9.8, 11.4 + bob], [15.6, 15 + bob, 19, 14.6 + bob, 16.6, 9.6 + bob]], HD_CLAY[3], HD_CLAY[0], 1);
  // The belly, the body and the face in one.
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(10, 31 + bob);
    ctx.quadraticCurveTo(10, 20 + bob, 24, 19.5 + bob);
    ctx.quadraticCurveTo(38, 19.5 + bob, 39.5, 30 + bob);
    ctx.quadraticCurveTo(39.5, 39.5 + bob, 26, 40.5 + bob);
    ctx.quadraticCurveTo(11, 40.5 + bob, 10, 31 + bob);
    ctx.closePath();
  };
  body(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 20, 41, 1.6);
  // Rust glaze over the top half, running down in drips; a wet sheen on it.
  ctx.save(); body(); ctx.clip();
  glazeDrips(ctx, 6, 44, 28 + bob, [[13, 4], [18.5, 6.5], [24, 3], [29.5, 5]]);
  const g = ctx.createLinearGradient(0, 19 + bob, 0, 34 + bob); g.addColorStop(0, FD_RUST[2]); g.addColorStop(1, FD_RUST[1]);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,5,6,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(237,227,207,0.45)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(13.5, 27 + bob); ctx.quadraticCurveTo(15.5, 22.6 + bob, 21, 22 + bob); ctx.stroke();
  // The verdigris hoop, riveted.
  ctx.beginPath(); ctx.moveTo(6, 34.4 + bob); ctx.quadraticCurveTo(25, 37.6 + bob, 44, 33.4 + bob); ctx.lineTo(44, 36.4 + bob); ctx.quadraticCurveTo(25, 40.6 + bob, 6, 37.4 + bob); ctx.closePath();
  shade(ctx, FD_VERD[2], FD_VERD[0], 34, 40, 0.8);
  ctx.fillStyle = FD_BONE;
  for (const x of [13, 19, 25, 31]) { ctx.beginPath(); ctx.arc(x, 36.2 + bob + Math.sin((x - 6) / 38 * Math.PI) * 1.4, 0.55, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  body(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // The lid, rattling up on a slit of fire and a jet of steam.
  softGlow(ctx, 24.5, 19.6 + bob, 5 + lid, 'rgba(255,160,64,0.75)');
  ctx.beginPath(); ctx.ellipse(24.5, 19.8 + bob, 7.4, 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffe2a0'; ctx.fill();
  steamPuff(ctx, 21 - lid, 14 + bob - lid * 1.4, 2.6 + lid * 0.5, 0.5);
  ctx.save(); ctx.translate(24.5, 18.4 + bob - lid); ctx.rotate([0.06, -0.08, 0.04, -0.1][f]);
  ctx.beginPath(); ctx.moveTo(-8, 1.4); ctx.quadraticCurveTo(-7, -4.6, 0, -4.8); ctx.quadraticCurveTo(7, -4.6, 8, 1.4); ctx.quadraticCurveTo(0, 3, -8, 1.4); ctx.closePath();
  shade(ctx, FD_RUST[2], FD_RUST[0], -5, 2, 1.3);
  ctx.beginPath(); ctx.ellipse(0, -5.4, 2, 1.6, 0, 0, Math.PI * 2); shade(ctx, FD_VERD[2], FD_VERD[0], -7, -4, 0.9);
  ctx.restore();
  // Cracks lit from the fire inside.
  cracks(ctx, [[[14, 31 + bob], [16, 34 + bob]], [[21, 38 + bob], [23, 40 + bob]]], HD_HOT, 0.9);
  // The mouth: a wide crescent grin under the spout, fanged and lit.
  ctx.beginPath(); ctx.moveTo(27.6, 30 + bob); ctx.quadraticCurveTo(34, 34 + bob, 40.2, 29 + bob); ctx.lineTo(39.6, 31.6 + bob); ctx.quadraticCurveTo(34, 39.4 + bob, 28.2, 32.2 + bob); ctx.closePath();
  ctx.fillStyle = '#140805'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
  softGlow(ctx, 34, 34 + bob, 3.6, 'rgba(255,160,64,0.85)');
  ctx.save(); ctx.fillStyle = FD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (const [x, l] of [[29.6, 2.2], [32, 2.8], [34.4, 3], [36.8, 2.6], [39, 1.8]] as [number, number][]) {
    const y = 30 + bob + Math.sin((x - 27.6) / 12.6 * Math.PI) * 2;
    ctx.beginPath(); ctx.moveTo(x - 1, y); ctx.lineTo(x, y + l); ctx.lineTo(x + 1, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const [x, l] of [[31.4, 1.8], [34, 2.2], [36.6, 1.8]] as [number, number][]) {
    const y = 32 + bob + Math.sin((x - 28.2) / 11.4 * Math.PI) * 3.6;
    ctx.beginPath(); ctx.moveTo(x - 0.9, y); ctx.lineTo(x, y - l); ctx.lineTo(x + 0.9, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // A heavy brow ridge sloping down over slit eyes, right above the spout.
  ctx.beginPath(); ctx.moveTo(28.6, 23.6 + bob); ctx.lineTo(39, 24.8 + bob); ctx.lineTo(38.4, 26.2 + bob); ctx.lineTo(29, 25.6 + bob); ctx.closePath();
  shade(ctx, FD_RUST[1], FD_RUST[0], 23.5, 26.5, 0.9);
  slitEyes(ctx, [[31.4, 27.4 + bob], [35.8, 27.8 + bob]], 1.1, HD_HOT);
}

/**
 * Platter (shielder): a squat, broad clay carrier hunched behind the great platter it holds before it. 3D draws the
 * platter itself (renderer.ts, turned to its shield facing) and 2D shows the front arc on the floor, so the sheet is
 * the body only: a heavy rust-glazed hump with a stack of spare plates slung on its back, a sunken head under a chipped
 * rim of a brow, an underbite of fangs, and both thick arms braced forward to take the blow.
 */
function drawPlatter(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -0.8, 0, -0.8][f];
  const step = [1.4, 0, -1.4, 0][f];
  ell(ctx, 28, 51, 18, 3.4); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
  // Stumpy legs with bone toe claws.
  for (const x of [20 - step, 36 + step]) {
    ell(ctx, x, 47, 6.4, 4.6); shade(ctx, HD_CLAY[1], HD_CLAY[0], 43, 51, 1.4);
    ctx.save(); ctx.fillStyle = FD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
    for (const dx of [2, 5]) { ctx.beginPath(); ctx.moveTo(x + dx - 1.4, 49.4); ctx.lineTo(x + dx + 1.8, 50.2); ctx.lineTo(x + dx, 51.6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // Back arm, braced forward too.
  limb(ctx, 14, 25 + bob, 22, 37 + bob + step * 0.3, 7, HD_CLAY[0]);
  // The stack of spare plates slung on its back, edge-on, a rope round them.
  for (const [dy, c] of [[0, FD_RUST[1]], [-3.2, HD_CLAY[2]], [-6.4, FD_RUST[2]]] as [number, string][]) {
    ctx.beginPath(); ctx.ellipse(13, 18 + bob + dy, 9, 2.4, -0.5, 0, Math.PI * 2);
    shade(ctx, c, FD_RUST[0], 12 + dy, 24 + dy, 1.1);
    ctx.save(); ctx.strokeStyle = 'rgba(124,196,174,0.75)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(13, 18 + bob + dy, 6.6, 1.5, -0.5, Math.PI * 1.05, Math.PI * 1.9); ctx.stroke(); ctx.restore();
  }
  // The body: a broad hump, wider at the shoulders.
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(12, 24 + bob); ctx.quadraticCurveTo(15, 11 + bob, 28, 10 + bob); ctx.quadraticCurveTo(43, 10 + bob, 46, 23 + bob);
    ctx.quadraticCurveTo(48, 35 + bob, 41, 44 + bob); ctx.lineTo(16, 44 + bob); ctx.quadraticCurveTo(9, 35 + bob, 12, 24 + bob); ctx.closePath();
  };
  body(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 10, 44, 1.8);
  ctx.save(); body(); ctx.clip();
  glazeDrips(ctx, 6, 50, 26 + bob, [[16, 6], [22, 3.5], [28, 7], [34, 4], [40, 5.5]]);
  const g = ctx.createLinearGradient(0, 10 + bob, 0, 32 + bob); g.addColorStop(0, FD_RUST[2]); g.addColorStop(1, FD_RUST[1]);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,5,6,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(237,227,207,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(17, 20 + bob); ctx.quadraticCurveTo(19, 14 + bob, 26, 13 + bob); ctx.stroke();
  // Verdigris weathering creeping up from the foot.
  ctx.fillStyle = 'rgba(63,143,122,0.55)';
  ctx.beginPath(); ctx.moveTo(10, 44 + bob); ctx.quadraticCurveTo(14, 39 + bob, 18, 41 + bob); ctx.quadraticCurveTo(22, 38 + bob, 26, 41 + bob); ctx.lineTo(26, 46 + bob); ctx.lineTo(10, 46 + bob); ctx.closePath(); ctx.fill();
  ctx.restore();
  body(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  cracks(ctx, [[[19, 30 + bob], [22, 35 + bob], [20, 40 + bob]], [[30, 31 + bob], [33, 37 + bob]]], HD_HOT, 1.1);
  // The sunken head, low between the shoulders: a lump of clay with a jutting jaw and an underbite of tusks.
  ctx.beginPath(); ctx.moveTo(31.5, 17 + bob); ctx.quadraticCurveTo(37, 12.5 + bob, 44, 15.5 + bob); ctx.quadraticCurveTo(47, 18 + bob, 46.4, 21 + bob);
  ctx.quadraticCurveTo(47.6, 25.6 + bob, 41, 27 + bob); ctx.quadraticCurveTo(34, 27.6 + bob, 32, 24 + bob); ctx.quadraticCurveTo(30, 20.5 + bob, 31.5, 17 + bob); ctx.closePath();
  shade(ctx, HD_CLAY[2], HD_CLAY[0], 13, 27, 1.3);
  // A wide grin across it, lit from inside, tusks pointing up from the jutting jaw.
  ctx.beginPath(); ctx.moveTo(33, 21.6 + bob); ctx.quadraticCurveTo(39.6, 24.4 + bob, 46.6, 20.6 + bob); ctx.lineTo(46, 22.6 + bob); ctx.quadraticCurveTo(39.6, 28.4 + bob, 33.6, 23.6 + bob); ctx.closePath();
  ctx.fillStyle = '#140805'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
  softGlow(ctx, 40, 24 + bob, 3, 'rgba(255,160,64,0.75)');
  spikes(ctx, [[35, 24.6 + bob, 37, 25.4 + bob, 35.4, 20.6 + bob], [42.2, 25.2 + bob, 44.4, 24 + bob, 44.6, 19.4 + bob]], FD_BONE, HD_CLAY[2], 0.7);
  fangRow(ctx, 34.4, 45.4, 22.4 + bob - 0.2, 5, 1.6, FD_BONE);
  // The brow: a chipped plate rim, thick and low, sloping down to the front.
  ctx.beginPath(); ctx.moveTo(30, 15.4 + bob); ctx.lineTo(46.4, 16.4 + bob); ctx.lineTo(45.8, 18.6 + bob); ctx.lineTo(43.6, 18 + bob); ctx.lineTo(42.4, 19 + bob); ctx.lineTo(30.6, 17.8 + bob); ctx.closePath();
  shade(ctx, FD_RUST[2], FD_RUST[0], 15, 19, 1);
  slitEyes(ctx, [[36, 19.4 + bob], [40.6, 19.8 + bob]], 1.1, HD_HOT);
  // Front arm braced forward, a broad clay fist with a verdigris band.
  limb(ctx, 41, 26 + bob, 50, 32 + bob - step * 0.3, 8, HD_CLAY[1]);
  ell(ctx, 50, 33 + bob, 5, 4.6); shade(ctx, HD_CLAY[2], HD_CLAY[0], 29, 38, 1.3);
  ctx.beginPath(); ctx.ellipse(46.6, 30.4 + bob, 1.6, 4.2, 0.55, 0, Math.PI * 2); shade(ctx, FD_VERD[2], FD_VERD[0], 26, 35, 0.8);
  cracks(ctx, [[[48.5, 32 + bob], [52, 34 + bob]]], HD_HOT, 0.9);
}

/**
 * Twin Jug (the twist): a small clay jug hopping on stubby feet, a fire burning up out of its neck and sweeping back
 * like a mane, a loop handle on its back and a fanged face on its belly lit by the same fire. On its side is the jagged
 * stub where it was fired joined to its twin, still glowing at the break. The fire and the glaze tell the pair apart:
 * one burns ember-orange under rust glaze, the other blue under verdigris (its Rekindle is blue).
 */
function twinJug(core: string, mid: string, outer: string, glaze: readonly [string, string, string]): FrameDraw {
  return (ctx, _s, f) => {
    const fl = [0, 1.2, 0.4, 1.6][f];
    const hop = [0, -1.2, -1.8, -0.6][f];
    softGlow(ctx, 20, 18 + hop, 15, outer);
    ell(ctx, 20, 37.5, 8, 1.8); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
    // Three stubby feet, tucked as it hops.
    for (const x of [14, 20, 26]) limb(ctx, x, 31 + hop, x + (x - 20) * 0.12, 35 + hop * 0.4, 2.6, HD_CLAY[0]);
    // The fire out of its neck: licking tongues that sweep back like a mane.
    ctx.save();
    const fg = ctx.createLinearGradient(0, 1, 0, 16 + hop);
    fg.addColorStop(0, core); fg.addColorStop(0.55, mid); fg.addColorStop(1, outer);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(16, 14 + hop);
    ctx.quadraticCurveTo(10, 12 + hop, 6 - fl, 5 + hop);
    ctx.quadraticCurveTo(11, 8 + hop, 14, 8 + hop);
    ctx.quadraticCurveTo(12, 3 + hop, 13 - fl, -1 + hop - fl);
    ctx.quadraticCurveTo(18, 4 + hop, 19.5, 6 + hop);
    ctx.quadraticCurveTo(21, 1 + hop, 24, -2 + hop - fl);
    ctx.quadraticCurveTo(24, 5 + hop, 25.5, 9 + hop);
    ctx.quadraticCurveTo(27, 12 + hop, 24, 14 + hop);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // The loop handle on its back.
    ctx.save(); ctx.lineCap = 'round';
    for (const [w, c] of [[4.4, INK], [2.6, HD_CLAY[1]]] as [number, string][]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(15.4, 15.4 + hop); ctx.quadraticCurveTo(7, 14 + hop, 9.6, 24 + hop); ctx.stroke();
    }
    ctx.restore();
    // The broken stub where it was fired to its twin, the break still glowing.
    ctx.beginPath(); ctx.moveTo(11.4, 25 + hop); ctx.lineTo(5.4, 24 + hop); ctx.lineTo(4.4, 26.4 + hop); ctx.lineTo(5.8, 27.6 + hop); ctx.lineTo(4.6, 29.4 + hop); ctx.lineTo(11.4, 30 + hop); ctx.closePath();
    shade(ctx, HD_CLAY[2], HD_CLAY[0], 24, 30, 1.1);
    ctx.save(); ctx.strokeStyle = mid; ctx.shadowColor = mid; ctx.shadowBlur = 4; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(5.4, 24.4 + hop); ctx.lineTo(4.8, 26.4 + hop); ctx.lineTo(6, 27.6 + hop); ctx.lineTo(5, 29.2 + hop); ctx.stroke(); ctx.restore();
    // The jug: a narrow neck with a flared lip, a round belly.
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(16.6, 13.4 + hop); ctx.lineTo(23.4, 13.4 + hop);
      ctx.quadraticCurveTo(23, 17 + hop, 25.4, 18.6 + hop);
      ctx.quadraticCurveTo(31, 21.6 + hop, 30, 27.6 + hop);
      ctx.quadraticCurveTo(28.6, 33 + hop, 20, 33 + hop);
      ctx.quadraticCurveTo(11.4, 33 + hop, 10, 27.6 + hop);
      ctx.quadraticCurveTo(9, 21.6 + hop, 14.6, 18.6 + hop);
      ctx.quadraticCurveTo(17, 17 + hop, 16.6, 13.4 + hop);
      ctx.closePath();
    };
    body(); shade(ctx, HD_CLAY[3], HD_CLAY[0], 13, 33, 1.4);
    ctx.save(); body(); ctx.clip();
    glazeDrips(ctx, 6, 34, 23 + hop, [[13.4, 3], [17.6, 5], [22, 2.6], [25.6, 4]]);
    const g = ctx.createLinearGradient(0, 13 + hop, 0, 28 + hop); g.addColorStop(0, glaze[2]); g.addColorStop(1, glaze[1]);
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(12,5,6,0.5)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.strokeStyle = 'rgba(237,227,207,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(12.4, 24 + hop); ctx.quadraticCurveTo(13, 20.6 + hop, 16, 19.8 + hop); ctx.stroke();
    ctx.restore();
    body(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
    // The flared lip, the fire showing inside it.
    ell(ctx, 20, 13.4 + hop, 4.6, 1.5); shade(ctx, glaze[2], glaze[0], 12, 15, 1.1);
    ell(ctx, 20, 13.3 + hop, 3.2, 0.8); ctx.fillStyle = core; ctx.fill();
    // The face on the belly: slit eyes under a glazed brow and a crescent grin lit by the fire inside.
    ctx.beginPath(); ctx.moveTo(18.6, 25.6 + hop); ctx.quadraticCurveTo(24, 28.8 + hop, 29.4, 24.6 + hop); ctx.lineTo(29, 26.6 + hop); ctx.quadraticCurveTo(24, 33 + hop, 19.2, 27.4 + hop); ctx.closePath();
    ctx.fillStyle = '#140805'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.9; ctx.stroke();
    softGlow(ctx, 24, 28.4 + hop, 3, mid);
    ctx.save(); ctx.fillStyle = FD_BONE; ctx.strokeStyle = INK; ctx.lineWidth = 0.5;
    for (const [x, l] of [[20.6, 1.6], [22.8, 2.2], [25, 2.2], [27.2, 1.6]] as [number, number][]) {
      const y = 25.6 + hop + Math.sin((x - 18.6) / 10.8 * Math.PI) * 1.6;
      ctx.beginPath(); ctx.moveTo(x - 0.8, y); ctx.lineTo(x, y + l); ctx.lineTo(x + 0.8, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(19.4, 20.2 + hop); ctx.lineTo(28.2, 21.4 + hop); ctx.lineTo(27.8, 22.6 + hop); ctx.lineTo(19.8, 21.8 + hop); ctx.closePath();
    shade(ctx, glaze[1], glaze[0], 20, 23, 0.8);
    slitEyes(ctx, [[21.8, 23.2 + hop], [25.8, 23.6 + hop]], 0.95, core);
  };
}

/** Sluice Crawler: a brass-plated crab that hauls foundry water: spiked shell, a serrated great claw and mandibles. Faces right. */
function drawCrawler(ctx: Ctx, _s: number, f: number): void {
  const a = [0.45, 0.15, -0.45, -0.15][f];
  const bob = [0, -0.6, 0, -0.6][f];
  const snap = [0, 0.5, 1, 0.5][f];
  // Legs: three a side, splayed out fore and aft, bent at the knee and ending in points.
  for (let k = 0; k < 3; k++) {
    const ph = Math.sin(k % 2 ? a : -a) * 2.5;
    const bx = 12 + k * 4;
    limb(ctx, bx, 30 + bob, bx - 7 - k * 1.5 + ph, 33 + bob, 1.9, '#5a3f22');
    limb(ctx, bx - 7 - k * 1.5 + ph, 33 + bob, bx - 6 - k * 2 + ph * 1.5, 42, 1.3, '#5a3f22');
    const fx = 29 + k * 4;
    limb(ctx, fx, 30 + bob, fx + 6 + k * 1.2 - ph, 33.5 + bob, 1.9, '#6a4a28');
    limb(ctx, fx + 6 + k * 1.2 - ph, 33.5 + bob, fx + 5 + k * 1.5 - ph * 1.5, 42, 1.3, '#6a4a28');
  }
  // Shell: low and flat, with a saw-tooth ridge of spikes.
  ctx.beginPath();
  ctx.moveTo(8, 31 + bob);
  ctx.quadraticCurveTo(9, 22 + bob, 13, 19 + bob);
  ctx.lineTo(14, 13 + bob);
  ctx.lineTo(17.5, 17.5 + bob);
  ctx.lineTo(20, 11.5 + bob);
  ctx.lineTo(23.5, 16.5 + bob);
  ctx.lineTo(26.5, 11 + bob);
  ctx.lineTo(29.5, 16.5 + bob);
  ctx.lineTo(33, 12.5 + bob);
  ctx.lineTo(34.5, 18.5 + bob);
  ctx.quadraticCurveTo(40, 22 + bob, 41, 31 + bob);
  ctx.quadraticCurveTo(25, 34 + bob, 8, 31 + bob);
  ctx.closePath();
  shade(ctx, '#e0b065', '#5c3a1c', 12, 32, 1.4);
  // Bands and rivets.
  ctx.save();
  ctx.strokeStyle = 'rgba(40,20,8,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(17, 19 + bob); ctx.quadraticCurveTo(14.5, 25, 15, 32 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(31, 18 + bob); ctx.quadraticCurveTo(33.5, 25, 33.5, 32 + bob); ctx.stroke();
  ctx.fillStyle = '#fff0c8';
  for (const [x, y] of [[12, 28], [36.5, 28]]) { ell(ctx, x, y + bob, 0.9, 0.9); ctx.fill(); }
  ctx.restore();
  // A short red valve stack on its back, venting.
  limb(ctx, 22, 17 + bob, 21, 12.5 + bob, 1.8, '#4a3a30');
  ell(ctx, 21, 12 + bob, 2.6, 1.1); shade(ctx, '#d04a3a', '#6a1a12', 11, 13, 1);
  // The water tank: a narrow slit window, like a sunken eye.
  ctx.beginPath();
  ctx.moveTo(19, 25 + bob); ctx.lineTo(31, 24 + bob); ctx.lineTo(29, 27.5 + bob); ctx.lineTo(20.5, 27.8 + bob); ctx.closePath();
  const w = ctx.createLinearGradient(0, 24, 0, 28);
  w.addColorStop(0, '#9ff0ff'); w.addColorStop(1, '#1f6a80');
  ctx.fillStyle = w; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
  // Mandibles under the front of the shell.
  ctx.fillStyle = '#3a2614';
  ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(39, 28 + bob); ctx.quadraticCurveTo(43, 29 + bob, 43.5, 32.5 + bob + snap); ctx.lineTo(41, 30.5 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(38, 30 + bob); ctx.quadraticCurveTo(41, 32 + bob, 40.5, 35 + bob - snap); ctx.lineTo(38.5, 32 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  // The great claw: raised, with a serrated, gaping pincer.
  limb(ctx, 35, 25 + bob, 39, 18 + bob - a * 2, 3.2, '#7a5530');
  ctx.save();
  ctx.translate(39.5, 17.5 + bob - a * 2);
  ctx.scale(1.25, 1.25);
  // Upper jaw.
  ctx.beginPath();
  ctx.moveTo(-1, 1); ctx.quadraticCurveTo(2, -6, 6.5, -4.5); ctx.lineTo(5, -2.8); ctx.lineTo(4.4, -1.6); ctx.lineTo(3.2, -1.4); ctx.lineTo(2.4, -0.2); ctx.lineTo(1, 0.4); ctx.closePath();
  shade(ctx, '#d9a45c', '#6a4220', -6, 1, 1);
  // Lower jaw, opening and shutting.
  ctx.rotate(0.35 * snap);
  ctx.beginPath();
  ctx.moveTo(-1, 1.5); ctx.quadraticCurveTo(3, 5.5, 6, 3); ctx.lineTo(4.6, 2.2); ctx.lineTo(3.6, 2.6); ctx.lineTo(2.6, 1.6); ctx.lineTo(1, 1.6); ctx.closePath();
  shade(ctx, '#d9a45c', '#6a4220', 0, 5, 1);
  ctx.restore();
  // Two eye stalks, the eyes slitted.
  limb(ctx, 30.5, 18 + bob, 31.5, 9.5 + bob, 1.1, '#6a4a28');
  limb(ctx, 33, 18.5 + bob, 35.5, 10.5 + bob, 1.1, '#6a4a28');
  slitEyes(ctx, [[31.8, 9 + bob], [36, 10 + bob]], 1.2, '#7dfcff');
}

/** Maelra, the Drowned Bellows: a matron of kelp and iron, her body a giant bellows. */
function drawMaelra(ctx: Ctx, s: number, f: number): void {
  const pump = [0, 2, 4, 2][f]; // pleats compress and open
  const steam = [0.6, 0.85, 1, 0.8][f];
  const c = s / 2;
  // Anchor chain trailing behind.
  ctx.save();
  ctx.strokeStyle = '#3a3f44';
  ctx.lineWidth = 2.4;
  for (let k = 0; k < 6; k++) { ell(ctx, 18 - k * 2.4, 98 + k * 3, 3, 2, 0.6); ctx.stroke(); }
  ctx.restore();
  // Bellows body: stacked leather pleats between iron boards.
  const top = 46 + pump * 0.5;
  const bottom = 104;
  const pleats = 5;
  ctx.beginPath();
  ctx.moveTo(c - 30, top); ctx.lineTo(c + 30, top); ctx.lineTo(c + 36, bottom); ctx.lineTo(c - 36, bottom); ctx.closePath();
  shade(ctx, '#24403c', '#0c1614', top, bottom, 1.6);
  for (let k = 0; k < pleats; k++) {
    const t = k / (pleats - 1);
    const y = top + (bottom - top) * t;
    const w = 34 + Math.sin(t * Math.PI) * (10 - pump);
    ell(ctx, c, y, w, 7 - pump * 0.4);
    shade(ctx, '#3d5c58', '#14211f', y - 7, y + 7, 1.6);
  }
  // Iron boards.
  ctx.beginPath(); ctx.rect(c - 36, bottom - 2, 72, 9); shade(ctx, '#5a5f66', '#22252a', bottom - 2, bottom + 7, 1.8);
  // Brass nozzle that breathes steam.
  ctx.beginPath();
  ctx.moveTo(c - 6, top + 4); ctx.lineTo(c + 6, top + 4); ctx.lineTo(c + 3, top + 22); ctx.lineTo(c - 3, top + 22); ctx.closePath();
  shade(ctx, '#ffd890', '#8a5a22', top + 4, top + 22, 1.4);
  softGlow(ctx, c, top + 26, 16, `rgba(200,240,255,${0.7 * steam})`);
  // Shoulders and arms of kelp-wrapped iron.
  limb(ctx, c - 30, 44, c - 46, 70 + pump, 9, '#2c3e3a');
  limb(ctx, c + 30, 44, c + 46, 70 + pump, 9, '#2c3e3a');
  // Iron hands with hooked claws curling down, and barnacle spikes along both shoulders.
  for (const sx of [-1, 1]) {
    const hx = c + sx * 47, hy = 74 + pump;
    spikes(ctx, [[hx - 5, hy + 3, hx - 2, hy + 5, hx - 6 + sx * 1, hy + 14], [hx - 1.5, hy + 5, hx + 1.5, hy + 5, hx + sx * 2, hy + 16], [hx + 2, hy + 5, hx + 5, hy + 3, hx + 6 + sx * 2, hy + 13]], '#c8d0d4', '#3a3f44', 1);
    ell(ctx, hx, hy, 7, 6);
    shade(ctx, '#7a8088', '#2a2d33', hy - 6, hy + 6, 1.4);
    spikes(ctx, [[c + sx * 24, 46, c + sx * 29, 44, c + sx * 30, 33], [c + sx * 31, 45, c + sx * 36, 48, c + sx * 41, 38], [c + sx * 38, 52, c + sx * 42, 56, c + sx * 49, 50]], '#8aa8a0', '#1a2a28', 1.1);
  }
  // A peaked hood with a torn, ragged rim and kelp hair.
  ctx.beginPath();
  ctx.moveTo(c - 26, 50);
  ctx.quadraticCurveTo(c - 30, 16, c, 3);
  ctx.quadraticCurveTo(c + 30, 16, c + 26, 50);
  ctx.lineTo(c + 19, 45); ctx.lineTo(c + 14, 50); ctx.lineTo(c + 7, 44); ctx.lineTo(c, 49); ctx.lineTo(c - 7, 44); ctx.lineTo(c - 14, 50); ctx.lineTo(c - 19, 45);
  ctx.closePath();
  shade(ctx, '#2f5550', '#0f1d1b', 3, 50, 2);
  ctx.save();
  ctx.strokeStyle = '#3f7a52';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const [x, len, sw] of [[c - 22, 30, -3], [c - 16, 36, 2], [c + 16, 34, -2], [c + 22, 28, 3]] as [number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.quadraticCurveTo(x + sw * 2, 40 + len / 2, x + sw, 40 + len);
    ctx.stroke();
  }
  ctx.restore();
  // Face: a gaunt drowned skull deep in the hood's shadow, sunken sockets, a gaping maw of needle teeth over a
  // riveted iron jaw.
  ell(ctx, c, 30, 14, 16); ctx.fillStyle = '#050c0b'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c - 11, 21); ctx.quadraticCurveTo(c, 16, c + 11, 21);
  ctx.lineTo(c + 9, 33); ctx.lineTo(c + 5, 41); ctx.lineTo(c - 5, 41); ctx.lineTo(c - 9, 33);
  ctx.closePath();
  shade(ctx, '#a6c4bc', '#3d5b55', 16, 41, 1.6);
  ctx.fillStyle = '#081211';
  for (const sx of [-1, 1]) { ell(ctx, c + sx * 5, 27, 4.2, 2.8, sx * 0.35); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(c - 1, 31); ctx.lineTo(c + 1, 31); ctx.lineTo(c, 29); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.rect(c - 6, 33, 12, 7); ctx.fillStyle = '#140808'; ctx.fill();
  fangRow(ctx, c - 6, c + 6, 33, 5, 3.2, '#dfe8e4');
  fangRow(ctx, c - 5, c + 5, 40, 4, -2.8, '#dfe8e4');
  ctx.beginPath(); ctx.rect(c - 9, 40, 18, 4); shade(ctx, '#6a7078', '#2a2e33', 40, 44, 1.2);
  ctx.fillStyle = '#e8eef0';
  for (const x of [c - 6, c, c + 6]) { ell(ctx, x, 42, 0.8, 0.8); ctx.fill(); }
  // Cold cyan eyes, slanted into a glare toward the middle.
  ctx.save();
  ctx.fillStyle = '#5ff0ff'; ctx.shadowColor = '#5ff0ff'; ctx.shadowBlur = 5;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(c + sx * 8, 25.4); ctx.lineTo(c + sx * 1.8, 27.6); ctx.lineTo(c + sx * 6.5, 28.6); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(c - 10, 23); ctx.lineTo(c - 1.5, 26.4); ctx.moveTo(c + 10, 23); ctx.lineTo(c + 1.5, 26.4); ctx.stroke();
  // Water dripping down the pleats.
  ctx.save();
  ctx.fillStyle = 'rgba(140,230,255,0.75)';
  for (const [x, y] of [[c - 20, 64], [c + 12, 72], [c - 4, 86], [c + 24, 90]]) {
    ctx.beginPath();
    ctx.moveTo(x, y + pump); ctx.quadraticCurveTo(x + 1.6, y + 3 + pump, x, y + 4 + pump); ctx.quadraticCurveTo(x - 1.6, y + 3 + pump, x, y + pump);
    ctx.fill();
  }
  ctx.restore();
}

/** Steam vent: an iron grate set in the floor, glowing and puffing. */
function drawVent(ctx: Ctx, s: number, f: number): void {
  const c = s / 2;
  const heat = [0.5, 0.75, 1, 0.7][f];
  ell(ctx, c, c, 26, 18);
  shade(ctx, '#4a4f55', '#1a1c20', c - 18, c + 18, 2);
  ell(ctx, c, c, 20, 13);
  const g = ctx.createRadialGradient(c, c, 1, c, c, 20);
  g.addColorStop(0, `rgba(255,${200 + 40 * heat},${150 + 80 * heat},1)`);
  g.addColorStop(0.5, `rgba(255,120,40,${0.8 * heat})`);
  g.addColorStop(1, '#2a0e08');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#22252a';
  ctx.lineWidth = 3;
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(c + k * 6, c - 14); ctx.lineTo(c + k * 6, c + 14); ctx.stroke(); }
  ctx.restore();
  for (const [x, y] of [[c - 22, c - 6], [c + 22, c - 6], [c - 14, c + 14], [c + 14, c + 14]]) {
    ell(ctx, x, y, 1.6, 1.4); ctx.fillStyle = '#9aa0a8'; ctx.fill();
  }
  softGlow(ctx, c, c - 6, 22, `rgba(230,245,255,${0.35 * heat})`);
}

/** The Kiln Mother's great bellows (three-stage fight, stage 2): two boards and the leather between, breathing. */
function drawKilnBellows(ctx: Ctx, s: number, f: number): void {
  const c = s / 2, b = [0, 0.5, 1, 0.5][f];
  const h = 12 + 5 * b, top = c + 12 - h;
  ell(ctx, c, c + 18, 22, 6); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.fillStyle = '#5a3424'; ctx.fillRect(c - 22, c + 12, 44, 5);
  ctx.fillStyle = '#a8683e'; ctx.beginPath();
  ctx.moveTo(c - 20, c + 12); ctx.lineTo(c - 18, top + 3); ctx.lineTo(c + 18, top + 3); ctx.lineTo(c + 20, c + 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6e3e22'; ctx.lineWidth = 1.2;
  for (const k of [0.33, 0.66]) { const y = c + 12 - (c + 12 - top - 3) * k; ctx.beginPath(); ctx.moveTo(c - 19, y); ctx.lineTo(c + 19, y); ctx.stroke(); }
  ctx.fillStyle = '#5a3424'; ctx.fillRect(c - 22, top, 44, 5);
  ctx.fillStyle = '#3a2a22'; ctx.fillRect(c - 2, top - 10, 4, 10);
  ctx.fillStyle = '#2e2624'; ctx.beginPath(); ctx.moveTo(c - 4, c + 14); ctx.lineTo(c + 4, c + 14); ctx.lineTo(c + 2, c + 24); ctx.lineTo(c - 2, c + 24); ctx.closePath(); ctx.fill();
}

/** Steam cloud puff for vents and Maelra's nozzle (white, tinted per use). */
function drawSteam(ctx: Ctx, s: number): void {
  for (const [x, y, r] of [[s * 0.5, s * 0.6, s * 0.3], [s * 0.32, s * 0.5, s * 0.22], [s * 0.68, s * 0.48, s * 0.24], [s * 0.5, s * 0.32, s * 0.24]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.6, 'rgba(240,248,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }
}

/** Dark foundry water with caustic ripples; tiles seamlessly. */
function drawWater(ctx: Ctx, s: number): void {
  ctx.fillStyle = '#0a1d22';
  ctx.fillRect(0, 0, s, s);
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const w = 12 + rnd() * 30;
    const a = 0.08 + rnd() * 0.14;
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      ctx.strokeStyle = `rgba(120,220,235,${a})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + ox - w / 2, y + oy);
      ctx.quadraticCurveTo(x + ox, y + oy - 3, x + ox + w / 2, y + oy);
      ctx.stroke();
    }
  }
}

// ------------------------------------------------------------------ build

// ------------------------------------------------------------------ the Glarewell
// A sunken observatory: pale gold light that burns, indigo shadow that hides
// you, and Shades living in that shadow. Light always falls from above (the
// great lens), so every Glarewell creature gets a warm gold rim on top and
// cool indigo below.

/** A thin gold rim light along the top of the current path. */
function rimLight(ctx: Ctx, y0: number, y1: number, color = 'rgba(255,226,150,0.85)', w = 1.2): void {
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = w * 2.4;
  ctx.stroke();
  ctx.restore();
}

/** The sun-eye sigil of the Glarewell's keepers: a ring, a pupil and six short rays. */
function sunEye(ctx: Ctx, x: number, y: number, r: number, color: string, w = 1.2): void {
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.shadowColor = color; ctx.shadowBlur = r;
  ell(ctx, x, y, r, r * 0.62); ctx.stroke();
  ell(ctx, x, y, r * 0.3, r * 0.3); ctx.fill();
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + (k - 2.5) * 0.42;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 0.95); ctx.lineTo(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.35); ctx.stroke();
  }
  ctx.restore();
}

/** A brass-ringed lens with a highlight. */
function lens(ctx: Ctx, x: number, y: number, r: number, ring = 1.6): void {
  softGlow(ctx, x, y, r * 1.9, 'rgba(255,232,160,0.7)');
  ell(ctx, x, y, r, r);
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fffdf2'); g.addColorStop(0.55, '#fde6a4'); g.addColorStop(1, '#d9a64a');
  ctx.fillStyle = g; ctx.fill();
  ctx.save();
  ctx.lineWidth = ring + 1.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.lineWidth = ring; ctx.strokeStyle = '#a8792e'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ell(ctx, x - r * 0.35, y - r * 0.38, r * 0.28, r * 0.16, -0.5); ctx.fill();
  ctx.restore();
}

/** Lensbearer: a hunched zealot in torn indigo robes; a clawed hand lifts a thorned brass lens, fangs glint in the hood. Faces right. */
function drawLensbearer(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const step = [1, 0, -1, 0][f];
  const flap = [0, 0.8, 0, -0.8][f];
  ctx.fillStyle = '#141024';
  ell(ctx, 21 + step * 2, 50, 4.2, 2); ctx.fill();
  ell(ctx, 31 - step * 2, 50, 4.2, 2); ctx.fill();
  // Robe, hunched forward, its hem torn into ragged points (menacing pass, 26 Nov).
  ctx.beginPath();
  ctx.moveTo(24, 16 + bob);
  ctx.quadraticCurveTo(37, 20 + bob, 39, 47);
  ctx.lineTo(36.5, 45 + flap); ctx.lineTo(34.5, 50.5); ctx.lineTo(31.5, 46.5); ctx.lineTo(28.5, 51); ctx.lineTo(25.5, 46.5 - flap);
  ctx.lineTo(22, 51); ctx.lineTo(19.5, 46.5); ctx.lineTo(16, 50.5 + flap * 0.5); ctx.lineTo(14.5, 46); ctx.lineTo(11.5, 48.5);
  ctx.quadraticCurveTo(12, 24, 24, 16 + bob);
  ctx.closePath();
  shade(ctx, '#4e4888', '#16122c', 15, 52);
  rimLight(ctx, 15 + bob, 30);
  // Frayed gold stitching and a centre seam.
  ctx.save();
  ctx.strokeStyle = 'rgba(232,188,96,0.85)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(15, 44.5); ctx.quadraticCurveTo(19, 46, 23, 45.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(27, 45.2); ctx.quadraticCurveTo(32, 46, 37.5, 43.8); ctx.stroke();
  ctx.strokeStyle = 'rgba(20,14,40,0.6)';
  ctx.beginPath(); ctx.moveTo(27, 26 + bob); ctx.quadraticCurveTo(28, 38, 27, 47); ctx.stroke();
  ctx.restore();
  // A bony spine pressing through the cloth of the hunched back.
  for (const [x, y] of [[15.4, 30], [16.2, 25], [18.4, 20.5]] as [number, number][]) {
    ctx.beginPath(); ctx.moveTo(x + 1.4, y - 1.6 + bob); ctx.lineTo(x - 2.2, y - 2.6 + bob); ctx.lineTo(x + 1.2, y + 1.4 + bob); ctx.closePath();
    shade(ctx, '#3a3470', '#1a1636', y - 3, y + 2, 0.9);
  }
  // A long pointed cowl hanging forward over a deep, dark opening.
  ctx.beginPath();
  ctx.moveTo(18, 23 + bob); ctx.quadraticCurveTo(15, 11 + bob, 21, 4 + bob); ctx.quadraticCurveTo(25, 6 + bob, 30, 8 + bob);
  ctx.quadraticCurveTo(36, 11 + bob, 36.5, 20.5 + bob); ctx.lineTo(34, 18.5 + bob); ctx.quadraticCurveTo(28, 25 + bob, 18, 23 + bob);
  ctx.closePath();
  shade(ctx, '#5a54a0', '#221c46', 4, 24);
  rimLight(ctx, 4 + bob, 16);
  ctx.beginPath(); ctx.moveTo(26, 12 + bob); ctx.quadraticCurveTo(33, 11 + bob, 34.5, 18.5 + bob); ctx.quadraticCurveTo(30, 22 + bob, 26, 20 + bob); ctx.quadraticCurveTo(24.5, 16 + bob, 26, 12 + bob);
  ctx.closePath(); ctx.fillStyle = '#0a0816'; ctx.fill();
  slitEyes(ctx, [[29, 15.2 + bob], [32.4, 15.6 + bob]], 0.85, '#ffe9a8');
  ctx.fillStyle = '#e8e0f4';
  for (const x of [29.4, 30.9, 32.4]) { ctx.beginPath(); ctx.moveTo(x - 0.45, 18.4 + bob); ctx.lineTo(x, 19.9 + bob); ctx.lineTo(x + 0.45, 18.4 + bob); ctx.fill(); }
  // Staff; three thorns curl round the lens, which casts a few rays downward.
  limb(ctx, 35, 40 + bob, 44, 16 + bob, 2.2, '#b98b3c');
  ctx.save(); ctx.lineCap = 'round';
  for (const [tx, ty, cx, cy] of [[37.4, 4.6, 37.5, 14], [52.6, 4.6, 52.5, 14], [45, 2.6, 41, 7]] as [number, number, number, number][]) {
    for (const [c, w] of [[INK, 2.6], ['#a8792e', 1.3]] as [string, number][]) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(45, 17 + bob); ctx.quadraticCurveTo(cx, cy + bob, tx, ty + bob); ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1;
  for (const [dx, dy] of [[-5, 12], [0, 14], [5, 12]]) { ctx.beginPath(); ctx.moveTo(45, 18 + bob); ctx.lineTo(45 + dx, 18 + bob + dy); ctx.stroke(); }
  ctx.restore();
  lens(ctx, 45, 11 + bob, 6.2);
  // Sleeve, and a bony hand whose talons hook round the staff.
  limb(ctx, 33, 29 + bob, 38.5, 27.5 + bob, 3, '#3a3470');
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#d8d0e8'; ctx.lineWidth = 0.8;
  for (const [y0, y1] of [[26, 25.2], [27.4, 27.2], [28.8, 29.4]]) { ctx.beginPath(); ctx.moveTo(38.6, y0 + bob); ctx.quadraticCurveTo(41.6, y0 - 0.6 + bob, 42, y1 + 1 + bob); ctx.stroke(); }
  ctx.restore();
}

/**
 * Inkpot (swarm; the sim kind is still `shade`): a small black-glazed pot that runs on legs of its own ink. World.md:
 * "a black-glazed pot that is hard to hit in shadow". The glaze is near-black with a violet sheen (ACCENTS.glarewell[1]
 * #8c7bff) so it still has an edge on the lilac floor; ink wells over its tipped lip, drips down its sides and trails
 * behind it in streamers. Cold slanted eyes and a torn maw of needle teeth on its front; ink claws reach forward for
 * the lunge. A faint dark halo is kept from the old Shade body: the shadow it hides in. Faces right.
 */
function drawShade(ctx: Ctx, _s: number, f: number): void {
  const w = [0, 1.2, 0, -1.2][f];
  const run = [1, 0, -1, 0][f];
  const bob = [0, -0.8, 0, -0.8][f];
  const INKC = '#120d22';
  softGlow(ctx, 19, 20, 16, 'rgba(40,24,100,0.45)');
  // Ink streamers trailing behind (to the left).
  ctx.save(); ctx.lineCap = 'round';
  for (const [y, a, ww] of [[17, 0.8, 3.4], [22, 0.65, 2.8], [26.5, 0.5, 2.2]] as [number, number, number][]) {
    ctx.strokeStyle = `rgba(18,13,34,${a})`; ctx.lineWidth = ww;
    ctx.beginPath(); ctx.moveTo(11, y + bob); ctx.quadraticCurveTo(6, y + w * 2 + bob, 1.5, y - 1.5 + w); ctx.stroke();
  }
  ctx.restore();
  // Legs of ink: four splayed running tendrils, thinning to a splash on the floor.
  ctx.save(); ctx.lineCap = 'round';
  for (const [x, k, out] of [[13, run, -3], [17.5, -run, -1.2], [23, run, 1.2], [27.5, -run, 3]] as [number, number, number][]) {
    const fx = x + out + k * 1.8;
    for (const [lw, c] of [[3.6, INK], [2.4, INKC]] as [number, string][]) {
      ctx.strokeStyle = c; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, 25 + bob); ctx.quadraticCurveTo(x + out * 1.3, 29 + bob, fx, 32.6); ctx.stroke();
    }
    ell(ctx, fx, 33.2, 2.4, 0.8); ctx.fillStyle = INKC; ctx.fill();
  }
  ctx.restore();
  // The pot: a round black-glazed belly under a short neck.
  const pot = () => {
    ctx.beginPath();
    ctx.moveTo(15, 11 + bob);
    ctx.lineTo(24, 10 + bob);
    ctx.quadraticCurveTo(32, 13 + bob, 31.5, 20.5 + bob);
    ctx.quadraticCurveTo(31, 28 + bob, 21, 28.5 + bob);
    ctx.quadraticCurveTo(10, 28.5 + bob, 9.6, 20.5 + bob);
    ctx.quadraticCurveTo(9.4, 13.5 + bob, 15, 11 + bob);
    ctx.closePath();
  };
  pot();
  const g = ctx.createLinearGradient(0, 10 + bob, 0, 29 + bob);
  g.addColorStop(0, '#3c3270'); g.addColorStop(0.45, '#1c1638'); g.addColorStop(1, '#0a0816');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
  // Glaze sheen: a violet rim light and a bright streak top-left.
  ctx.save(); pot(); ctx.clip();
  ctx.strokeStyle = 'rgba(140,123,255,0.55)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(10.6, 23 + bob); ctx.quadraticCurveTo(10.4, 14.5 + bob, 16, 12.2 + bob); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,226,255,0.85)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(12.6, 18.5 + bob); ctx.quadraticCurveTo(13, 15 + bob, 15.8, 13.8 + bob); ctx.stroke();
  ctx.restore();
  // The neck and a wide lip, ink brimming up over it in a bulge and running down the sides in drips.
  ctx.beginPath(); ctx.moveTo(15, 11.5 + bob); ctx.lineTo(15.6, 8 + bob); ctx.lineTo(25, 7.2 + bob); ctx.lineTo(25, 11 + bob); ctx.closePath();
  shade(ctx, '#3c3270', '#141028', 7, 11.5, 1.2);
  ell(ctx, 20.3, 7.6 + bob, 6.6, 2, -0.08); ctx.fillStyle = '#4a3f86'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14.6, 7.8 + bob); ctx.quadraticCurveTo(15.5, 3.6 - w * 0.4 + bob, 20.3, 3.4 - w * 0.6 + bob); ctx.quadraticCurveTo(25.5, 3.6 + bob, 26, 7.2 + bob); ctx.closePath();
  ctx.fillStyle = INKC; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.strokeStyle = 'rgba(168,150,255,0.8)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(17, 5.6 + bob); ctx.quadraticCurveTo(18, 4.4 - w * 0.4 + bob, 20.6, 4.2 - w * 0.5 + bob); ctx.stroke();
  ctx.fillStyle = INKC; ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  for (const [x, len] of [[25, 5 + w], [15.4, 3.6 - w * 0.5], [21, 2.4]] as [number, number][]) {
    ctx.beginPath(); ctx.moveTo(x - 1.3, 7.6 + bob); ctx.quadraticCurveTo(x - 1.2, 7.6 + len + bob, x, 8.2 + len + bob); ctx.quadraticCurveTo(x + 1.2, 7.6 + len + bob, x + 1.3, 7.6 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Slanted cold eyes and a torn maw of needle teeth on its front.
  ctx.save(); ctx.fillStyle = '#a8c8ff'; ctx.shadowColor = '#a8c8ff'; ctx.shadowBlur = 4;
  for (const [x, d] of [[22.5, 1], [27.4, -1]] as [number, number][]) { ctx.beginPath(); ctx.moveTo(x - 2 * d, 15.4 + bob); ctx.lineTo(x + 2 * d, 16.8 + bob); ctx.lineTo(x - 1.2 * d, 18.2 + bob); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(20, 21 + bob); ctx.quadraticCurveTo(25, 24.6 + bob, 30.6, 20.4 + bob); ctx.quadraticCurveTo(25.5, 27.6 + bob, 20, 21 + bob); ctx.closePath(); ctx.fillStyle = '#05040c'; ctx.fill();
  ctx.fillStyle = '#d8e4ff';
  for (const x of [22, 24, 26, 28]) { const y = 21.2 + Math.sin((x - 20) / 10.6 * Math.PI) * 2.2 + bob; ctx.beginPath(); ctx.moveTo(x - 0.6, y); ctx.lineTo(x, y + 1.8); ctx.lineTo(x + 0.6, y); ctx.fill(); }
  // Ink claws reaching forward.
  ctx.save(); ctx.lineCap = 'round';
  for (const d of [-1.4, 0, 1.4]) {
    ctx.strokeStyle = INKC; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(30.5, 22.5 + w * 0.5 + bob); ctx.quadraticCurveTo(33.5, 23 + d + w * 0.5 + bob, 35, 25 + d * 1.4 + w * 0.5 + bob); ctx.stroke();
    ctx.strokeStyle = 'rgba(140,123,255,0.7)'; ctx.lineWidth = 0.5; ctx.stroke();
  }
  ctx.restore();
}

/** Brandkeeper: a tall horned keeper in a spiked mantle, a fanged mask and the sun-eye brand burning on its chest. Faces right. */
function drawBrandkeeper(ctx: Ctx, _s: number, f: number): void {
  const bob = [0, -1, 0, -1][f];
  const step = [1, 0, -1, 0][f];
  const pulse = [0, 1, 2, 1][f];
  const flap = [0, 0.8, 0, -0.8][f];
  ctx.fillStyle = '#16101e';
  ell(ctx, 21 + step * 2, 48, 3.8, 1.8); ctx.fill();
  ell(ctx, 30 - step * 2, 48, 3.8, 1.8); ctx.fill();
  // Robe with a torn hem (menacing pass, 26 Nov).
  ctx.beginPath();
  ctx.moveTo(26, 13 + bob);
  ctx.quadraticCurveTo(37, 19, 37.5, 46);
  ctx.lineTo(35, 48.5 + flap); ctx.lineTo(32.5, 45.5); ctx.lineTo(29.5, 49); ctx.lineTo(26.5, 45.5 - flap);
  ctx.lineTo(23, 49); ctx.lineTo(20, 45.5); ctx.lineTo(17, 48.5 + flap * 0.5); ctx.lineTo(14.5, 46);
  ctx.quadraticCurveTo(15, 19, 26, 13 + bob);
  ctx.closePath();
  shade(ctx, '#5e3c66', '#1c1020', 12, 48);
  rimLight(ctx, 12 + bob, 26);
  // Arms: long and thin, ending in talons.
  limb(ctx, 18, 25 + bob, 12, 37, 2.6, '#3e2640');
  limb(ctx, 34, 25 + bob, 40.5, 18.5 + bob, 2.6, '#3e2640');
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 0.8;
  for (const d of [-1.2, 0, 1.2]) { ctx.beginPath(); ctx.moveTo(12, 37); ctx.quadraticCurveTo(11.5 + d, 39.5, 12.5 + d * 1.4, 41); ctx.stroke(); }
  for (const [x, y] of [[39.5, 14.5], [42.5, 13], [45, 16.5]]) { ctx.beginPath(); ctx.moveTo(40.5, 18.5 + bob); ctx.quadraticCurveTo((40.5 + x) / 2 - 0.6, (18.5 + y) / 2 - 1, x, y + bob); ctx.stroke(); }
  ctx.restore();
  // Mantle: a gold-edged collar of spikes over the shoulders.
  ctx.beginPath();
  ctx.moveTo(15, 25 + bob); ctx.lineTo(13.5, 18.5 + bob); ctx.lineTo(18, 21.5 + bob); ctx.lineTo(19, 16 + bob); ctx.lineTo(22, 19.5 + bob);
  ctx.lineTo(26, 18 + bob); ctx.lineTo(30, 19.5 + bob); ctx.lineTo(33, 16 + bob); ctx.lineTo(34, 21.5 + bob); ctx.lineTo(38.5, 18.5 + bob);
  ctx.lineTo(37, 25 + bob); ctx.lineTo(33, 28 + bob); ctx.quadraticCurveTo(26, 22 + bob, 19, 28 + bob); ctx.closePath();
  shade(ctx, '#7a4e3a', '#3a2018', 15, 28, 1);
  ctx.save(); ctx.strokeStyle = '#e8bc60'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(19, 28 + bob); ctx.quadraticCurveTo(26, 22 + bob, 33, 28 + bob); ctx.stroke(); ctx.restore();
  // Horns sweeping back off the mask.
  ctx.beginPath(); ctx.moveTo(21.5, 10 + bob); ctx.quadraticCurveTo(16.5, 7 + bob, 15.5, 0.8 + bob); ctx.quadraticCurveTo(20.5, 4.5 + bob, 24.5, 7.5 + bob); ctx.closePath();
  shade(ctx, '#4a3438', '#1a1014', 0, 10, 1);
  ctx.beginPath(); ctx.moveTo(25.5, 7.6 + bob); ctx.quadraticCurveTo(24.5, 3 + bob, 21.5, 0.8 + bob); ctx.quadraticCurveTo(27.5, 2.2 + bob, 28.8, 7.4 + bob); ctx.closePath();
  shade(ctx, '#4a3438', '#1a1014', 0, 8, 1);
  // Mask: long, with a pointed chin, slanted burning slits and a slot of fangs.
  ctx.beginPath();
  ctx.moveTo(21, 8.5 + bob); ctx.quadraticCurveTo(26, 4.5 + bob, 31, 8 + bob); ctx.lineTo(32.5, 13 + bob); ctx.lineTo(28.5, 19.5 + bob); ctx.lineTo(23.5, 16.5 + bob);
  ctx.quadraticCurveTo(20.5, 13 + bob, 21, 8.5 + bob); ctx.closePath();
  shade(ctx, '#e8dcc0', '#8c7c62', 5, 19.5);
  ctx.fillStyle = '#1a1020';
  ctx.beginPath(); ctx.moveTo(24.2, 10.3 + bob); ctx.lineTo(32.2, 11.2 + bob); ctx.lineTo(31.6, 13.4 + bob); ctx.lineTo(24.6, 12.4 + bob); ctx.closePath(); ctx.fill();
  softGlow(ctx, 29, 12 + bob, 3, 'rgba(255,211,106,0.9)');
  slitEyes(ctx, [[27, 11.8 + bob], [30.4, 12.2 + bob]], 0.8, '#ffd36a');
  ctx.fillStyle = '#1a1020';
  ctx.beginPath(); ctx.moveTo(25.2, 15 + bob); ctx.lineTo(31.4, 14.6 + bob); ctx.lineTo(29.4, 17.4 + bob); ctx.lineTo(25.8, 16.6 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ead2';
  for (const x of [26.4, 28, 29.6]) { ctx.beginPath(); ctx.moveTo(x - 0.45, 14.9 + bob); ctx.lineTo(x, 16.3 + bob); ctx.lineTo(x + 0.45, 14.85 + bob); ctx.fill(); }
  // The brand: the sun-eye on the chest and a spark of it caught in the talons.
  softGlow(ctx, 26, 34 + bob, 10 + pulse, 'rgba(255,200,80,0.75)');
  softGlow(ctx, 42, 16 + bob, 6 + pulse, 'rgba(255,200,80,0.85)');
  sunEye(ctx, 26, 35 + bob, 3.6, '#ffe7a0', 1.1);
  ell(ctx, 42, 16 + bob, 1.8, 1.8); ctx.fillStyle = '#fff4c8'; ctx.fill();
}

/** Twin Lamp: a floating brass lantern, white-gold flame behind glass panes. Faces right. */
function drawTwinLamp(ctx: Ctx, _s: number, f: number): void {
  const hover = [0, -1, -1.5, -1][f];
  const fl = [0, 1, 0.5, 1.5][f];
  softGlow(ctx, 22, 21 + hover, 22, 'rgba(255,236,170,0.6)');
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ell(ctx, 22, 41, 7, 2); ctx.fill();
  // Ring and chain stub.
  ctx.save(); ctx.strokeStyle = '#8a6224'; ctx.lineWidth = 1.3;
  ell(ctx, 22, 4.5 + hover, 2.2, 2.2); ctx.stroke(); ctx.restore();
  limb(ctx, 22, 6.5 + hover, 22, 9 + hover, 1.2, '#8a6224');
  // Body: a hexagonal lantern, tapering down.
  ctx.beginPath();
  ctx.moveTo(14, 12 + hover); ctx.lineTo(30, 12 + hover); ctx.lineTo(28.5, 30 + hover); ctx.lineTo(15.5, 30 + hover);
  ctx.closePath();
  shade(ctx, '#e8c070', '#6e4a1a', 12, 30, 1.4);
  // Glass panes with the flame inside.
  ctx.beginPath(); ctx.rect(16.5, 14 + hover, 11, 14);
  const glass = ctx.createLinearGradient(0, 14 + hover, 0, 28 + hover);
  glass.addColorStop(0, '#fffbe8'); glass.addColorStop(1, '#ffe39a');
  ctx.fillStyle = glass; ctx.fill();
  ctx.save();
  ctx.shadowColor = '#ffb84a'; ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffc24f';
  ctx.beginPath();
  ctx.moveTo(22, 15 + hover - fl); ctx.quadraticCurveTo(26.5, 22 + hover, 22, 27 + hover); ctx.quadraticCurveTo(17.5, 22 + hover, 22, 15 + hover - fl);
  ctx.fill();
  ctx.fillStyle = '#fffbe6';
  ctx.beginPath(); ctx.moveTo(22, 19 + hover - fl * 0.5); ctx.quadraticCurveTo(24, 23 + hover, 22, 26 + hover); ctx.quadraticCurveTo(20, 23 + hover, 22, 19 + hover - fl * 0.5); ctx.fill();
  ctx.restore();
  // Brass frame bars over the glass.
  ctx.save(); ctx.strokeStyle = '#8a6224'; ctx.lineWidth = 1.2;
  for (const x of [16.5, 22, 27.5]) { ctx.beginPath(); ctx.moveTo(x, 14 + hover); ctx.lineTo(x, 28 + hover); ctx.stroke(); }
  ctx.restore();
  ell(ctx, 22, 10 + hover, 7, 2.6);
  shade(ctx, '#d8ae5a', '#6a4618', 7.5, 12.5, 1);
  ell(ctx, 22, 31 + hover, 5.5, 2.2);
  shade(ctx, '#c49a4a', '#6a4618', 29, 33, 1);
  // A couple of motes drifting off the flame.
  ctx.fillStyle = 'rgba(255,240,190,0.9)';
  ell(ctx, 31 + fl, 8 - fl * 2 + hover, 0.9, 0.9); ctx.fill();
  ell(ctx, 13 - fl * 0.5, 15 - fl + hover, 0.7, 0.7); ctx.fill();
}

/** The Lensmother: a vast veiled figure whose face is one great lens, crowned by a halo of small lenses. Idles. */
function drawLensmother(ctx: Ctx, s: number, f: number): void {
  const c = s / 2;
  const breathe = [0, 1, 2, 1][f];
  softGlow(ctx, c, 36, 50 + breathe * 2, 'rgba(255,226,140,0.42)');
  // Halo: six small lenses on a thin brass ring behind the head.
  ctx.save(); ctx.strokeStyle = 'rgba(200,150,70,0.8)'; ctx.lineWidth = 1.6;
  ell(ctx, c, 26, 24, 20); ctx.stroke(); ctx.restore();
  // Brass thorns between the lenses, pointing out like a crown of rays.
  for (let k = 0; k < 5; k++) {
    const a = Math.PI + ((k + 0.5) / 5) * Math.PI, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    const bx = c + ca * 24, by = 26 + sa * 20;
    spikes(ctx, [[bx + px * 2.2, by + py * 2.2, bx - px * 2.2, by - py * 2.2, c + ca * (34 + breathe), 26 + sa * (30 + breathe)]], '#f0d088', '#6a4418', 1);
  }
  for (let k = 0; k < 6; k++) {
    const a = Math.PI + (k / 5) * Math.PI;
    lens(ctx, c + Math.cos(a) * 24, 26 + Math.sin(a) * 20, 3 + (k % 2) * 0.6 + breathe * 0.15, 1.1);
  }
  // Outer veil.
  ctx.beginPath();
  ctx.moveTo(c, 24);
  ctx.quadraticCurveTo(c + 42, 38, c + 48, s - 8);
  // A tattered hem: torn into ragged points.
  for (let k = 1; k <= 12; k++) { const x = c + 48 - k * 8; ctx.lineTo(x + 4, s - (k % 3 === 1 ? 1 : 3)); ctx.lineTo(x, s - (k === 12 ? 8 : 10 - (k % 2) * 2)); }
  ctx.quadraticCurveTo(c - 42, 38, c, 24);
  ctx.closePath();
  shade(ctx, '#423c7c', '#100d22', 24, s - 4, 2);
  rimLight(ctx, 24, 60, 'rgba(255,226,150,0.7)', 1.6);
  // A scatter of star-chart points on the veil.
  ctx.save(); ctx.fillStyle = 'rgba(255,232,170,0.7)';
  for (const [x, y, r] of [[-30, 70, 1], [-22, 84, 0.8], [-36, 92, 1.1], [28, 74, 1], [36, 90, 0.8], [22, 96, 1.1], [-12, 100, 0.7], [12, 104, 0.9]] as [number, number, number][]) { ell(ctx, c + x, y, r, r); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,232,170,0.25)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(c - 30, 70); ctx.lineTo(c - 22, 84); ctx.lineTo(c - 36, 92); ctx.moveTo(c + 28, 74); ctx.lineTo(c + 36, 90); ctx.lineTo(c + 22, 96); ctx.stroke();
  ctx.restore();
  // Inner veil with a gold-stitched edge.
  ctx.beginPath();
  ctx.moveTo(c, 40);
  ctx.quadraticCurveTo(c + 24, 60, c + 26, s - 12);
  ctx.quadraticCurveTo(c, s - 7, c - 26, s - 12);
  ctx.quadraticCurveTo(c - 24, 60, c, 40);
  ctx.closePath();
  shade(ctx, '#5c5498', '#1c1838', 40, s - 8, 1.4);
  ctx.save(); ctx.strokeStyle = 'rgba(232,188,96,0.9)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(c - 26, s - 12); ctx.quadraticCurveTo(c, s - 7, c + 26, s - 12); ctx.stroke(); ctx.restore();
  // Sleeved arms raised, each holding a lens.
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(c + sx * 26, 50); ctx.quadraticCurveTo(c + sx * 40, 46, c + sx * 46, 32 - breathe); ctx.lineTo(c + sx * 50, 36 - breathe); ctx.quadraticCurveTo(c + sx * 44, 56, c + sx * 30, 60);
    ctx.closePath();
    shade(ctx, '#3a3470', '#16132c', 30, 60, 1.4);
    lens(ctx, c + sx * 48, 27 - breathe, 5);
    // Long talons clutching the lens from below.
    const hx = c + sx * 48, hy = 27 - breathe;
    spikes(ctx, [[hx - 3.5, hy + 6, hx - 1, hy + 7, hx - 6.5, hy - 2], [hx - 1, hy + 7, hx + 1.5, hy + 7, hx, hy - 4], [hx + 1.5, hy + 7, hx + 4, hy + 6, hx + 6.5, hy - 2]], '#cfc6e8', '#2a2450', 0.9);
  }
  // The face: one great lens with iris rings and a burning pupil.
  softGlow(ctx, c, 28, 24 + breathe, 'rgba(255,240,190,0.95)');
  lens(ctx, c, 28, 15, 3);
  ctx.save();
  ctx.strokeStyle = 'rgba(200,140,60,0.55)'; ctx.lineWidth = 1;
  ell(ctx, c + 1, 29, 9, 9); ctx.stroke();
  ell(ctx, c + 1.5, 29, 6.2, 6.2); ctx.stroke();
  // A burning slit pupil, like a predator's.
  ctx.fillStyle = '#ff9a3c'; ctx.shadowColor = '#ff7a1f'; ctx.shadowBlur = 8;
  ell(ctx, c + 2, 29, 4 + breathe * 0.4, 4 + breathe * 0.4); ctx.fill();
  ctx.fillStyle = '#1a0806'; ctx.shadowBlur = 0;
  ell(ctx, c + 2, 29, 1.1, 3.8); ctx.fill();
  ctx.restore();
  // Heavy lids closing in from above and below into a V-shaped glare, clipped to the lens.
  ctx.save();
  ell(ctx, c, 28, 15.5, 15.5); ctx.clip();
  ctx.beginPath(); ctx.moveTo(c - 17, 10); ctx.lineTo(c + 17, 10); ctx.lineTo(c + 17, 20); ctx.lineTo(c + 2, 25.5); ctx.lineTo(c - 17, 19); ctx.closePath();
  shade(ctx, '#4a4288', '#1a1636', 10, 25, 1.4);
  ctx.beginPath(); ctx.moveTo(c - 17, 46); ctx.lineTo(c + 17, 46); ctx.lineTo(c + 17, 37); ctx.quadraticCurveTo(c, 34, c - 17, 37); ctx.closePath();
  shade(ctx, '#3a3470', '#16132c', 34, 46, 1.4);
  ctx.restore();
}

/** Observatory pillar from above: a fluted marble drum with a gold inlay ring. Frame 1 is cracked and chipped. */
function drawPillar(ctx: Ctx, s: number, f: number): void {
  const c = s / 2;
  const broken = f === 1;
  const R = c * 0.86;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ell(ctx, c + 2, c + 4, c * 0.9, c * 0.9); ctx.fill();
  // Fluted edge: a scalloped outline.
  const flutes = 16;
  ctx.beginPath();
  for (let k = 0; k <= flutes * 2; k++) {
    const a = (k / (flutes * 2)) * Math.PI * 2;
    let r = k % 2 ? R : R - 2.2;
    if (broken && a > 0.4 && a < 1.3) r -= 6 * Math.sin(((a - 0.4) / 0.9) * Math.PI);
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  shade(ctx, broken ? '#8a8494' : '#efe6d2', broken ? '#3c3846' : '#8c8270', 2, s - 2, 2);
  // Capital: an inner disc with a gold inlay ring and a sun-eye at the centre.
  ell(ctx, c, c, R * 0.66, R * 0.66);
  shade(ctx, broken ? '#9a94a2' : '#fbf6ea', broken ? '#4a4652' : '#b8ad96', 8, s - 8, 1);
  ctx.save();
  ctx.strokeStyle = broken ? 'rgba(120,100,70,0.6)' : 'rgba(214,170,80,0.85)';
  ctx.lineWidth = 1.4;
  ell(ctx, c, c, R * 0.5, R * 0.5); ctx.stroke();
  ctx.restore();
  if (!broken) sunEye(ctx, c, c, 4.2, 'rgba(200,150,60,0.9)', 1);
  if (broken) {
    cracks(ctx, [[[c - 16, c - 8], [c - 5, c], [c + 2, c - 12]], [[c + 5, c + 14], [c + 12, c + 2], [c + 18, c + 6]], [[c - 12, c + 16], [c, c + 3], [c + 15, c + 9]]], 'rgba(20,10,30,0.95)', 2);
    // Rubble spilled from the chipped side.
    ctx.fillStyle = '#6a6474';
    for (const [x, y, r] of [[c + 22, c + 20, 2.4], [c + 26, c + 14, 1.8], [c + 17, c + 25, 1.6]] as [number, number, number][]) { ell(ctx, x, y, r, r * 0.8); ctx.fill(); }
  } else {
    cracks(ctx, [[[c - 13, c - 7], [c - 6, c - 3]], [[c + 6, c + 11], [c + 10, c + 5]]], 'rgba(214,170,80,0.55)', 1);
  }
}

function buildTextures(scene: Phaser.Scene): void {
  // Ground: dark basalt flagstones with faint ember seams. Tiles seamlessly and
  // stays low-contrast so creatures and telegraphs read on top of it.
  make(scene, 'ground', 384, (ctx, s) => {
    ctx.fillStyle = '#18100e';
    ctx.fillRect(0, 0, s, s);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const wrap = (fn: (ox: number, oy: number) => void) => { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); };
    // Soft mottling.
    for (let i = 0; i < 160; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const r = 10 + rnd() * 30;
      const a = 0.025 + rnd() * 0.04;
      const light = rnd() < 0.5;
      wrap((ox, oy) => {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, light ? `rgba(70,48,40,${a * 2})` : `rgba(0,0,0,${a * 3})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    // Flagstone seams: a jittered grid of plates.
    const n = 5;
    const cell = s / n;
    const pts: [number, number][][] = [];
    for (let i = 0; i <= n; i++) {
      pts.push([]);
      for (let j = 0; j <= n; j++) pts[i].push([(rnd() - 0.5) * cell * 0.6, (rnd() - 0.5) * cell * 0.6]);
    }
    for (let i = 0; i <= n; i++) { pts[i][n] = pts[i][0]; pts[n][i] = pts[0][i]; }
    const P = (i: number, j: number): [number, number] => [i * cell + pts[i][j][0], j * cell + pts[i][j][1]];
    ctx.lineCap = 'round';
    // Some seams are skipped so stones merge into irregular slabs; each seam
    // bends at its midpoint so the grid never reads as a mesh.
    const seams: [number, number][][] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = P(i, j);
      for (const b of [P(i + 1, j), P(i, j + 1)]) {
        if (rnd() < 0.22) continue;
        const m: [number, number] = [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 14, (a[1] + b[1]) / 2 + (rnd() - 0.5) * 14];
        seams.push([a, m, b]);
      }
    }
    for (const [col, w, dy] of [['rgba(0,0,0,0.38)', 2.6, 0], ['rgba(110,78,62,0.10)', 1, 1.5]] as [string, number, number][]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      for (const l of seams) wrap((ox, oy) => {
        ctx.beginPath();
        l.forEach(([x, y], k) => (k ? ctx.lineTo(x + ox, y + oy + dy) : ctx.moveTo(x + ox, y + oy + dy)));
        ctx.stroke();
      });
    }
    // A few seams that still glow.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,110,40,0.28)';
    ctx.shadowColor = 'rgba(255,90,30,0.8)';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 3; k++) {
      const l = seams[Math.floor(rnd() * seams.length)];
      wrap((ox, oy) => {
        ctx.beginPath();
        l.forEach(([x, y], q) => (q ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy)));
        ctx.stroke();
      });
    }
    ctx.restore();
    // Pebbles.
    for (let i = 0; i < 70; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(60,42,36,0.5)' : 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(x, y, 0.8 + rnd() * 1.4, 0, Math.PI * 2); ctx.fill();
    }
  });

  // Characters (sprite sheets, faced right).
  sheet(scene, 'player', 48, 4, drawPlayer);
  sheet(scene, 'duskblade', 48, 4, drawDuskblade);
  sheet(scene, 'lumen', 48, 4, drawLumen);
  sheet(scene, 'bulwark', 52, 4, drawBulwark);
  sheet(scene, 'slagbinder', 52, 4, drawSlagbinder);
  sheet(scene, 'slagbinderAnvil', 52, 4, (ctx, sz, f) => drawSlagbinder(ctx, sz, f, true));
  sheet(scene, 'ashling', 24, 4, drawAshling);
  sheet(scene, 'slagling', 26, 4, drawSlagling);
  sheet(scene, 'cinderhound', 36, 4, drawHound);
  sheet(scene, 'husk', 56, 4, drawWarden);
  sheet(scene, 'ashwall', 56, 4, drawPlatter); // the Platter
  sheet(scene, 'cinderBrute', 64, 4, drawBrute);
  sheet(scene, 'ashmaw', 60, 4, drawAshmaw);
  sheet(scene, 'kilnMother', 112, 4, drawKiln);
  sheet(scene, 'kilnBellows', 56, 4, drawKilnBellows);
  sheet(scene, 'acolyte', 34, 4, drawAcolyte);
  sheet(scene, 'emberSpitter', 50, 4, (ctx, sz, f) => { ctx.scale(1.25, 1.25); drawSpitter(ctx, sz, f); });
  sheet(scene, 'ashbuck', 56, 4, drawKettle); // the Kettle

  // The Drowned Foundry.
  sheet(scene, 'glassWarden', 56, 4, drawGlassWarden);
  sheet(scene, 'emberTwin', 40, 4, twinJug('#ffe2a0', '#f07a1f', 'rgba(240,122,31,0.5)', FD_RUST)); // the Twin Jugs
  sheet(scene, 'emberTwinB', 40, 4, twinJug('#e8fbff', '#5fd0ff', 'rgba(90,200,255,0.45)', FD_VERD));
  sheet(scene, 'sluiceCrawler', 48, 4, drawCrawler);
  sheet(scene, 'ballast', 56, 4, drawBallast);
  sheet(scene, 'maelra', 120, 4, drawMaelra);
  sheet(scene, 'vent', 64, 4, drawVent);
  make(scene, 'steam', 48, drawSteam);
  make(scene, 'water', 128, drawWater);
  sheet(scene, 'gate', 80, 1, drawGate);
  sheet(scene, 'slagCrone', 128, 4, drawSlagCrone);
  sheet(scene, 'colossus', 128, 4, drawColossus);
  sheet(scene, 'colossusRaid', 192, 4, (ctx, sz, f) => drawColossusRaid(ctx, sz, f));
  sheet(scene, 'colossusMelt', 192, 4, (ctx, sz, f) => drawColossusRaid(ctx, sz, f, true));
  sheet(scene, 'regent', 128, 4, drawRegent);
  sheet(scene, 'regentRaid', 192, 4, (ctx, sz, f) => drawRegentRaid(ctx, sz, f));
  sheet(scene, 'regentAbdicate', 192, 4, (ctx, sz, f) => drawRegentRaid(ctx, sz, f, true));
  // The raid's Grandmother Slag in person (EnemyKind 'grandmotherSlag' maps to this key).
  sheet(scene, 'slagCroneRaid', 192, 4, drawSlagCroneRaid);
  sheet(scene, 'portal', 80, 1, drawPortal);

  // The Glarewell.
  sheet(scene, 'lensbearer', 54, 4, drawLensbearer);
  sheet(scene, 'shade', 36, 4, drawShade);
  sheet(scene, 'lampeye', 44, 4, drawLampeye);
  sheet(scene, 'brandkeeper', 52, 4, drawBrandkeeper);
  sheet(scene, 'twinLamp', 44, 4, drawTwinLamp);
  sheet(scene, 'lensmother', 116, 4, drawLensmother);
  sheet(scene, 'pillar', 64, 2, drawPillar);

  // The Hammerdeep.
  sheet(scene, 'ondrel', 120, 4, drawOndrel);

  // The Ashvents.
  sheet(scene, 'ysmeret', 120, 4, drawYsmeret);

  // The Coldmarrow (drawn ahead of its sim; keys match design's EnemyKind ids).
  sheet(scene, 'rimehound', 36, 4, drawRimehound);
  sheet(scene, 'snuffer', 36, 4, drawSnuffer);
  sheet(scene, 'dimhorn', 44, 4, drawDimhorn);
  sheet(scene, 'frostWarden', 56, 4, drawFrostWarden);
  sheet(scene, 'hoarfrostWeaver', 48, 4, drawHoarfrostWeaver);
  sheet(scene, 'nhevra', 120, 4, drawNhevra);

  // The Wrackline (keys match design's EnemyKind ids).
  sheet(scene, 'shoalLurker', 36, 4, drawShoalLurker);
  sheet(scene, 'bargeHauler', 56, 4, drawBargeHauler);
  sheet(scene, 'conchblower', 48, 4, drawConchblower);
  // CP5 (docs/design/wrackline-foes.md): the Wrackline's spitter and brute wear the Spout's and the Urn Warden's
  // bodies re-glazed sea teal (near proposal-art.md's Wrackline slate) until visuals gives them their own.
  sheet(scene, 'bilgePot', 50, 4, drawBilgePot);
  sheet(scene, 'bollard', 56, 4, drawBollard);
  sheet(scene, 'hessa', 120, 4, drawHessa);
  sheet(scene, 'oskel', 120, 4, drawOskel);
  // Raid 2, the Hoard.
  sheet(scene, 'vorhulm', 192, 4, drawVorhulm);
  sheet(scene, 'craw', 56, 4, drawCraw);
  // The Wrackline's raft: a round deck of driftwood boards, gaps between them, nails, a wet edge
  // and a rope lashed round the rim. Drawn once; GameScene scales it to WRACK.raftR.
  make(scene, 'raft', 256, (ctx, s) => {
    const c = s / 2, r = s / 2 - 6;
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#2a1e14'; ctx.fillRect(0, 0, s, s);
    const boards = 7, bw = (r * 2) / boards;
    for (let k = 0; k < boards; k++) {
      const y = c - r + k * bw;
      const g = ctx.createLinearGradient(0, y, 0, y + bw);
      const tone = [0, 10, -8, 6, -4, 12, -10][k];
      g.addColorStop(0, `rgb(${196 + tone},${166 + tone},${124 + tone})`);
      g.addColorStop(1, `rgb(${142 + tone},${112 + tone},${78 + tone})`);
      ctx.fillStyle = g; ctx.fillRect(0, y + 2, s, bw - 4);
      // Grain: a few long, faint wavy lines per board.
      ctx.strokeStyle = 'rgba(90,64,40,0.35)'; ctx.lineWidth = 1.2;
      for (let j = 0; j < 3; j++) {
        const gy = y + 6 + j * (bw - 12) / 2;
        ctx.beginPath(); ctx.moveTo(0, gy);
        for (let x = 0; x <= s; x += 32) ctx.quadraticCurveTo(x + 16, gy + (((k + j + x / 32) % 2) ? 2.5 : -2.5), x + 32, gy);
        ctx.stroke();
      }
      // A knot, and nails at the cross-beams.
      ctx.fillStyle = 'rgba(80,56,34,0.6)';
      ctx.beginPath(); ctx.ellipse(40 + ((k * 53) % 170), y + bw / 2, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(40,36,34,0.9)';
      for (const x of [c - r * 0.55, c + r * 0.55]) { ctx.beginPath(); ctx.arc(x, y + bw / 2, 2.4, 0, Math.PI * 2); ctx.fill(); }
    }
    // Wet edge: the boards darken where the water laps them.
    const wet = ctx.createRadialGradient(c, c, r * 0.72, c, c, r);
    wet.addColorStop(0, 'rgba(20,40,44,0)'); wet.addColorStop(1, 'rgba(20,40,44,0.55)');
    ctx.fillStyle = wet; ctx.fillRect(0, 0, s, s);
    ctx.restore();
    // Rope round the rim: a dark core with twisted light strands.
    ctx.lineWidth = 9; ctx.strokeStyle = '#4a3a24';
    ctx.beginPath(); ctx.arc(c, c, r - 2, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c8aa74'; ctx.lineCap = 'round';
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c, c, r - 2, a, a + 0.05); ctx.stroke();
    }
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(12,8,6,0.9)';
    ctx.beginPath(); ctx.arc(c, c, r + 2.5, 0, Math.PI * 2); ctx.stroke();
  });
  // The raft's warning rim: a white ring, tinted and pulsed while the Ebb is coming.
  make(scene, 'raftRim', 256, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, c * 0.8, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  });
  // The drain: a dark whirlpool with foam arms spiralling in. GameScene turns it, faster in the Ebb.
  make(scene, 'drain', 256, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, 'rgba(1,6,10,1)'); g.addColorStop(0.35, 'rgba(4,20,28,0.95)'); g.addColorStop(0.8, 'rgba(14,52,62,0.55)'); g.addColorStop(1, 'rgba(14,52,62,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) {
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? 'rgba(191,233,255,0.75)' : 'rgba(127,208,224,0.35)';
        ctx.lineWidth = pass ? 2.2 : 6;
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.02) {
          const rr = c * (0.95 - 0.8 * t);
          const a = arm * (Math.PI / 2) + t * 4.2;
          const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
          if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  });

  // Hollow Rift: a violet tear with a swirling eye.
  const drawRift: FrameDraw = (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, '#f6e6ff');
    g.addColorStop(0.2, '#b06bff');
    g.addColorStop(0.55, 'rgba(70,20,120,0.8)');
    g.addColorStop(1, 'rgba(20,0,40,0)');
    ctx.fillStyle = g;
    ell(ctx, c, c, c * 0.95, c * 0.95);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(235,200,255,0.8)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      for (let t = 0; t <= 1.001; t += 0.05) {
        const a = k * (Math.PI / 2) + t * 2.6;
        const r = 4 + t * 20;
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  sheet(scene, 'rift', 56, 1, drawRift);
  // Top ten step 11 part 2, "Break the seals": the Court Seal in the 2D view, the same design as its pixel set
  // (client/hd2d/seal48.ts) on a 1-unit grid: a terracotta disc stood in a clay plinth, a ring of brass dots, the Court's
  // crown mark in its face lit a muted frost blue (never the Interrupt blue: its Ward can't be stopped). Frames 0-3 breathe.
  const drawCourtSeal: FrameDraw = (ctx, s, f) => {
    const px = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
    const cx = s / 2, cy = 19;
    // Plinth.
    ctx.fillStyle = '#261d19'; ctx.fillRect(cx - 14, 34, 28, 8);
    ctx.fillStyle = '#6b4a3a'; ctx.fillRect(cx - 13, 35, 26, 6);
    ctx.fillStyle = '#8e6248'; ctx.fillRect(cx - 10, 31, 20, 4);
    ctx.fillStyle = '#b5835e'; ctx.fillRect(cx - 10, 31, 20, 1);
    // Disc: outline, rim, sunken face, lit from the upper left.
    for (let y = cy - 16; y <= 31; y++) for (let x = cx - 16; x <= cx + 16; x++) {
      const u = (x + 0.5 - cx) / 15, v = (y + 0.5 - cy) / 15.5, d = u * u + v * v;
      if (d > 1.12) continue;
      if (d > 1) { px(x, y, '#120d0b'); continue; }
      const lit = -0.6 * u - 0.6 * v;
      px(x, y, d > 0.62 ? (lit > 0.25 ? '#d9ae82' : lit > -0.2 ? '#b5835e' : '#8e6248') : lit > 0.3 ? '#b5835e' : lit > -0.3 ? '#8e6248' : '#6b4a3a');
    }
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 12.8), y = Math.round(cy + Math.sin(a) * 13.2);
      if (y < 31) px(x, y, k % 5 === 2 ? '#646c76' : '#9c7a3c');
    }
    // The crown mark, its grooves lit cold; brighter on frames 1-2.
    const glow = ['#3e5168', '#a9c8d8', '#ede3cf', '#a9c8d8'][f % 4];
    const mark: [number, number][] = [[-5, -4], [-5, -3], [-5, -2], [0, -6], [0, -5], [0, -4], [0, -3], [0, -2], [5, -4], [5, -3], [5, -2], [-6, -5], [6, -5], [-1, -7], [1, -7], [0, 3], [-1, 4], [0, 4], [1, 4], [0, 5], [0, 6]];
    for (let dx = -5; dx <= 5; dx++) { mark.push([dx, -1], [dx, 1]); }
    mark.push([-5, 0], [5, 0]);
    for (const [dx, dy] of mark) px(Math.round(cx + dx), cy + dy, glow);
    // Wisps of the Ward rising off it.
    for (let k = 0; k < 4; k++) { const y = 2 + ((f + k * 2) % 5); if ((f + k) % 2 === 0) px(Math.round(cx - 9 + k * 6), y, '#a9c8d8'); }
  };
  sheet(scene, 'courtSeal', 44, 4, drawCourtSeal);
  // CP5 (docs/design/hammerdeep-foes.md): the Hammerdeep's own foes, Court clay fitted with stolen Wick iron. Each keeps
  // the sheet size of the Kiln foe it fights as. The Scrap Bin has 4 frames (its eyes blink, its scrap jigs).
  sheet(scene, 'andiron', 36, 4, drawAndiron);
  sheet(scene, 'anvilGuard', 64, 4, drawAnvilGuard);
  sheet(scene, 'solderPot', 34, 4, drawSolderPot);
  sheet(scene, 'bandedJar', 56, 4, drawBandedJar);
  sheet(scene, 'scrapBin', 56, 4, drawScrapBin);
  sheet(scene, 'filings', 24, 4, drawFilings);
  // Batch 5 step 1 (client/reglaze.ts): the Ashvents' and the Pressworks' foes wear the sheet of the foe they fight as,
  // re-glazed in their place's colour, until visuals draws their own (batch 5 step 4).
  for (const [key, g] of Object.entries(REGLAZE)) reglazeSheet(scene, key, g.from, g.glaze);

  // Soft contact shadow under every unit.
  make(scene, 'shadow', 32, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.6)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // The Coldmarrow's Hearthcoal light: warm and bright at the coal, a long even falloff,
  // and still faintly lit at the very edge, so the light's reach reads on the frozen floor.
  make(scene, 'coalLight', 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,214,150,0.62)');
    g.addColorStop(0.18, 'rgba(255,170,90,0.42)');
    g.addColorStop(0.6, 'rgba(255,130,60,0.24)');
    g.addColorStop(0.94, 'rgba(255,110,45,0.13)');
    g.addColorStop(1, 'rgba(255,110,45,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // P2 season glow under the hero: a soft disc with a brighter rim, white so it takes the glow's tint.
  make(scene, 'heroGlow', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.3)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // Marked season glows (GLOW_MARK in icons.ts): the same disc with an inner second ring ('double'), and one
  // with a dark outline outside the rim ('edge'), drawn with normal blending so the dark shows on any floor.
  make(scene, 'heroGlowDouble', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.48, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.58, 'rgba(255,255,255,0.15)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
  make(scene, 'heroGlowEdge', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.83, 'rgba(24,10,6,0.9)');
    g.addColorStop(0.95, 'rgba(24,10,6,0.75)');
    g.addColorStop(1, 'rgba(24,10,6,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // Season 3 glow marks (icons.ts GLOW_MARK). Facet: six crystal points stand on the ring, so Rime Blue reads apart
  // from Season 1's Tide Silver. The points are drawn tall because the scene squashes the glow to about a third
  // of its width under the hero.
  make(scene, 'heroGlowFacet', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.88, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const x = s / 2 + Math.cos(a) * s * 0.4;
      const y = s / 2 + Math.sin(a) * s * 0.36;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 4.5, y);
      ctx.lineTo(x, y + 10);
      ctx.lineTo(x - 4.5, y);
      ctx.closePath();
      ctx.fill();
    }
  });
  // Crack: the ring breaks into glowing pieces with dark seams, like a coal, so Coal Glow reads apart from the
  // Deep Bellows' smooth Bellows Orange.
  make(scene, 'heroGlowCrack', 128, (ctx, s) => {
    // The seams are cut by clipping (the whole square minus thin wedges, even-odd), not by erasing, so no dark
    // pixels are left behind for the additive blend to show.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, s, s);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3;
      const p = (r: number, d: number) => [s / 2 + Math.cos(a + d) * s * r, s / 2 + Math.sin(a + d) * s * r] as const;
      const pts = [p(0.32, -0.035), p(0.46, 0.06), p(0.46, 0.13), p(0.32, 0.035)];
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
      ctx.closePath();
    }
    ctx.clip('evenodd');
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.2)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.3)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    ctx.restore();
  });

  // Fill with bots: the bot mark (icons.ts BOT_GLYPH) in white, tinted by the scene to the ally's class colour.
  make(scene, 'botMark', 48, (ctx, s) => {
    ctx.scale(s / 24, s / 24);
    const p = new Path2D(BOT_GLYPH);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 5;
    ctx.stroke(p);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.stroke(p);
  });

  // Bot pings (client/botpings.ts): one badge per kind, drawn at 2x and shown at half scale over a bot's name.
  for (const kind of Object.keys(PING_ICON) as PingKind[]) {
    make(scene, `ping:${kind}`, 56, (ctx, s) => { ctx.translate(s / 2, s / 2); drawPing(ctx, kind, s); });
  }

  // Season trail mote: a small white glow, so the trail's tint shows true (the orange spark would darken a blue trail).
  make(scene, 'trailMote', 16, (ctx, s) => glow(ctx, s, '#ffffff', 'rgba(255,255,255,0.55)', 0.4));

  // Season 3 trail crystal (Rime Dust): a six-armed frost star in white with a dark outline, tinted by the scene,
  // drawn normal-blended so it still shows on the Coldmarrow's pale frost.
  make(scene, 'frostFlake', 16, (ctx, s) => {
    const c = s / 2;
    const arms = (r: number) => {
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        ctx.moveTo(c - Math.cos(a) * r, c - Math.sin(a) * r);
        ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
    };
    ctx.lineCap = 'round';
    arms(6.2);
    ctx.strokeStyle = 'rgba(8,16,32,0.85)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    arms(6);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  // Oil Sheen (the Falling Press trail): a dark oil drop with a rainbow sheen round its rim and a glint. It is emitted
  // untinted and tinted toward the trail's green as it settles, so the sheen fades into an oil slick.
  make(scene, 'oilDrop', 16, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath(); ctx.arc(c, c, 5.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,20,10,0.88)'; ctx.fill();
    const sheen = ['#ff6ad5', '#ffd36a', '#8dff7a', '#6ae0ff', '#8a7aff', '#ff6ad5'];
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath(); ctx.arc(c, c, 4.6, (k * 2 * Math.PI) / 5, ((k + 1) * 2 * Math.PI) / 5);
      ctx.strokeStyle = sheen[k]; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(c - 1.8, c - 1.8, 1.1, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  });

  // Raft Splinters (the Low Ebb trail): a wood sliver with a dark outline and one grain line, tinted the trail's brown.
  make(scene, 'woodChip', 16, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath(); ctx.moveTo(c - 6, c + 1.2); ctx.lineTo(c - 4, c - 1.8); ctx.lineTo(c + 6, c - 1); ctx.lineTo(c + 4.5, c + 1.8); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,10,4,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(c - 3.5, c + 0.2); ctx.lineTo(c + 4, c - 0.2); ctx.strokeStyle = 'rgba(90,60,30,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
  });

  // Ember Crumbs (the Long Hunger trail): a lumpy coal crumb with a dark outline and one shaded facet, tinted from hot
  // gold to the trail's ember red as it cools.
  make(scene, 'coalCrumb', 16, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath(); ctx.moveTo(c - 4.6, c + 0.6); ctx.lineTo(c - 2.4, c - 3.6); ctx.lineTo(c + 2.2, c - 3.8); ctx.lineTo(c + 4.8, c - 0.4); ctx.lineTo(c + 3, c + 3.6); ctx.lineTo(c - 2.6, c + 3.8); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(24,8,4,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(c + 4.8, c - 0.4); ctx.lineTo(c + 3, c + 3.6); ctx.lineTo(c - 2.6, c + 3.8); ctx.lineTo(c + 0.6, c + 0.6); ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill();
  });

  // Plate Shards (the Cracked Plate trail): an angular steel shard with a dark outline and a shaded bevel along one
  // edge. It is emitted crack cyan and settles to the trail's plate blue (the body is white, so it ends on that exact colour).
  make(scene, 'plateShard', 16, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath(); ctx.moveTo(c - 5.6, c + 3); ctx.lineTo(c + 1, c - 5.4); ctx.lineTo(c + 5.4, c + 2.4); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(4,8,20,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(c + 1, c - 5.4); ctx.lineTo(c + 5.4, c + 2.4); ctx.lineTo(c + 1.6, c + 0.6); ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  });

  // Raid 4's Decree (B2): a burning wax seal stamped with the Regent's crown, worn over the holder's head. Drawn
  // full colour (no tint); the 8 s countdown ring is drawn round it in GameScene.
  make(scene, 'decreeSeal', 48, (ctx, s) => {
    const c = s / 2;
    softGlow(ctx, c, c, 22, 'rgba(255,120,50,0.55)');
    // A wax blob with a scalloped rim.
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 14 + (i % 2 ? 1.6 : 0);
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath();
    shade(ctx, '#ff5a3a', '#8a1410', c - 15, c + 15, 2);
    ell(ctx, c, c, 9.5, 9.5); ctx.strokeStyle = 'rgba(60,8,6,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    // The crown stamp, glowing like a brand.
    ctx.save();
    ctx.fillStyle = '#ffe0a0'; ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(c - 6.5, c + 4); ctx.lineTo(c - 6.5, c - 3.5); ctx.lineTo(c - 3.2, c - 0.5); ctx.lineTo(c, c - 5.5);
    ctx.lineTo(c + 3.2, c - 0.5); ctx.lineTo(c + 6.5, c - 3.5); ctx.lineTo(c + 6.5, c + 4); ctx.closePath(); ctx.fill();
    ctx.restore();
    // A crest of three flame licks off its top edge, the middle one tallest, so it reads as burning.
    flameLick(ctx, c - 6.5, c - 11, 2.6, c - 8, c - 19);
    flameLick(ctx, c + 6.5, c - 11, 2.6, c + 8, c - 19);
    flameLick(ctx, c, c - 13, 3.2, c, c - 23);
  });

  // V5 (variety): the Kiln's arena layouts, drawn at 2x and shown at half scale.
  // A basalt stump that blocks movement: its base circle is the sim's stone (LAYOUT.stoneRadius 34 -> 68 here), a short
  // faceted side, a lighter top with an ember seam, so it reads as solid rock and not a hole or a soak circle.
  const stone = (ctx: CanvasRenderingContext2D, look: 'kiln' | 'wet' | 'ice' | 'iron' | 'press' | 'slag' | 'bone' | 'ingot' | 'brick' | 'pumice') => {
    const wet = look === 'wet', ice = look === 'ice', iron = look === 'iron', press = look === 'press';
    // Phase 13 E3, the raids: side colours [r, g, b] base and lit lift, and the top face's gradient.
    const RAID: Record<string, { side: number[]; lift: number[]; top: [string, string] }> = {
      slag: { side: [34, 24, 22], lift: [30, 18, 14], top: ['#6a564c', '#2c201c'] },
      bone: { side: [26, 22, 22], lift: [22, 18, 18], top: ['#4a4040', '#1e1a1a'] },
      ingot: { side: [40, 38, 40], lift: [34, 30, 28], top: ['#6e6a66', '#34302e'] },
      brick: { side: [70, 30, 24], lift: [50, 22, 16], top: ['#5a4a46', '#2a2222'] },
      pumice: { side: [70, 64, 62], lift: [52, 46, 42], top: ['#b4aaa4', '#6a605c'] },
    };
    const raid = RAID[look];
    const cx = 100, by = 128, r = 68, h = 30;
    // Contact shadow, offset down-right like the sprites' shadows.
    ell(ctx, cx + 8, by + 10, r + 4, r * 0.62 + 4); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    // The side: the base ellipse joined to the top ellipse, in hexagonal facets.
    const ry = r * 0.62;
    const sides = 7;
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2 + 0.2, a1 = ((i + 1) / sides) * Math.PI * 2 + 0.2;
      if (Math.sin(a0) < -0.2 && Math.sin(a1) < -0.2) continue;
      const x0 = cx + Math.cos(a0) * r, y0 = by + Math.sin(a0) * ry, x1 = cx + Math.cos(a1) * r, y1 = by + Math.sin(a1) * ry;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - h); ctx.lineTo(x0, y0 - h); ctx.closePath();
      const lit = 0.5 + 0.5 * Math.cos(a0 + 0.9);
      ctx.fillStyle = raid ? `rgb(${raid.side[0] + raid.lift[0] * lit},${raid.side[1] + raid.lift[1] * lit},${raid.side[2] + raid.lift[2] * lit})` : press ? `rgb(${40 + 30 * lit},${42 + 30 * lit},${40 + 24 * lit})` : iron ? `rgb(${50 + 34 * lit},${52 + 34 * lit},${62 + 36 * lit})` : ice ? `rgb(${92 + 70 * lit},${128 + 70 * lit},${158 + 64 * lit})` : wet ? `rgb(${26 + 22 * lit},${36 + 28 * lit},${42 + 32 * lit})` : `rgb(${38 + 30 * lit},${28 + 22 * lit},${30 + 22 * lit})`; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    // The top face.
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2 + 0.2;
      ctx.lineTo(cx + Math.cos(a) * r, by - h + Math.sin(a) * ry);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - r, by - h - ry, cx + r, by - h + ry);
    if (raid) { g.addColorStop(0, raid.top[0]); g.addColorStop(1, raid.top[1]); } else if (press) { g.addColorStop(0, '#7e8478'); g.addColorStop(1, '#3a3e38'); } else if (iron) { g.addColorStop(0, '#a4a8b6'); g.addColorStop(1, '#50525e'); } else if (ice) { g.addColorStop(0, '#f2fbff'); g.addColorStop(1, '#8fb6d4'); } else if (wet) { g.addColorStop(0, '#6f8a90'); g.addColorStop(1, '#2e4048'); } else { g.addColorStop(0, '#8a7468'); g.addColorStop(1, '#4e3e3a'); }
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    if (ice) {
      // Frozen: hairline cracks in the ice, a frost rim round the top, icicles down the lit side and a sparkle.
      ctx.save();
      ctx.strokeStyle = 'rgba(60,96,130,0.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 30, by - h - 12); ctx.lineTo(cx - 6, by - h - 4); ctx.lineTo(cx + 4, by - h - 16); ctx.moveTo(cx - 6, by - h - 4); ctx.lineTo(cx + 22, by - h + 6); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2 + 0.2; ctx.lineTo(cx + Math.cos(a) * (r - 5), by - h + Math.sin(a) * (ry - 4)); }
      ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(225,245,255,0.9)';
      for (const dx of [-44, -28, 26, 44]) {
        const ty = by - 4 + Math.abs(dx) * 0.12;
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, ty - 8); ctx.lineTo(cx + dx + 4, ty - 8); ctx.lineTo(cx + dx, ty + 8 + (dx % 3)); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2;
      const sx = cx - 26, sy = by - h - 20;
      ctx.beginPath(); ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy + 6); ctx.stroke();
      ctx.restore();
      return;
    }
    const top = by - h;
    if (look === 'slag') {
      // The Crucible: a block of cooled slag, glowing cracks across the crust and molten drips down the lit side.
      ctx.save();
      ctx.strokeStyle = '#ff7a2a'; ctx.shadowColor = '#ff5a14'; ctx.shadowBlur = 10; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 40, top - 4); ctx.lineTo(cx - 18, top + 6); ctx.lineTo(cx - 4, top - 10); ctx.lineTo(cx + 18, top - 2); ctx.lineTo(cx + 38, top - 14);
      ctx.moveTo(cx - 4, top - 10); ctx.lineTo(cx + 2, top - 26); ctx.moveTo(cx - 18, top + 6); ctx.lineTo(cx - 14, top + 22); ctx.stroke();
      ctx.shadowBlur = 6; ctx.fillStyle = '#ff8a3a';
      for (const [dx, len] of [[-40, 16], [-14, 24], [20, 12], [42, 18]]) {
        const y0 = top + ry * Math.sqrt(Math.max(0, 1 - (dx / r) ** 2)) - 2;
        ctx.beginPath(); ctx.moveTo(cx + dx - 4, y0); ctx.lineTo(cx + dx + 4, y0); ctx.quadraticCurveTo(cx + dx + 4, y0 + len, cx + dx, y0 + len + 4); ctx.quadraticCurveTo(cx + dx - 4, y0 + len, cx + dx - 4, y0); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(20,12,10,0.6)';
      for (const [dx, dy, rr] of [[-26, -14, 7], [24, 8, 6], [8, -24, 5]]) { ell(ctx, cx + dx, top + dy, rr, rr * 0.6); ctx.fill(); }
      return;
    }
    if (look === 'bone') {
      // The Hoard: a lump of fused coal and old bones from his meals, a rib cage and a thigh bone sticking out, two coins.
      ctx.save();
      ctx.strokeStyle = '#d8ccb4'; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx - 34 + i * 12, top + 6); ctx.quadraticCurveTo(cx - 40 + i * 12, top - 18, cx - 22 + i * 10, top - 28); ctx.stroke(); }
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(cx - 34 + i * 12 - 2.5, top + 6); ctx.quadraticCurveTo(cx - 40 + i * 12 - 2.5, top - 18, cx - 22 + i * 10 - 2.5, top - 28); ctx.stroke(); }
      ctx.lineWidth = 8; ctx.strokeStyle = '#e4dac4'; ctx.beginPath(); ctx.moveTo(cx + 8, top + 2); ctx.lineTo(cx + 44, top - 20); ctx.stroke();
      ctx.fillStyle = '#e4dac4'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      for (const [x, y] of [[cx + 44, top - 24], [cx + 48, top - 16]]) { ell(ctx, x, y, 6, 6); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = '#ff8a3a'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 8; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(cx - 10, top + 14); ctx.lineTo(cx + 8, top + 8); ctx.lineTo(cx + 22, top + 16); ctx.stroke();
      ctx.shadowBlur = 0; ctx.fillStyle = '#c9a050';
      for (const [dx, dy] of [[-12, 16], [30, 12]]) { ell(ctx, cx + dx, top + dy, 6, 3.2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.restore();
      return;
    }
    if (look === 'ingot') {
      // The Smeltery: a cast-iron plinth stacked with copper ingots, two courses crosswise.
      ctx.save();
      const bar = (x: number, y: number, w: number, hh: number) => {
        ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2 - 4, y - hh); ctx.lineTo(x - w / 2 + 4, y - hh); ctx.closePath();
        const bg = ctx.createLinearGradient(0, y - hh, 0, y); bg.addColorStop(0, '#e8a06a'); bg.addColorStop(1, '#8a4a28');
        ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,230,200,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - w / 2 + 6, y - hh + 2); ctx.lineTo(x + w / 2 - 10, y - hh + 2); ctx.stroke();
      };
      for (const dx of [-26, 0, 26]) bar(cx + dx, top + 14, 22, 12);
      for (const dx of [-14, 14]) bar(cx + dx, top + 2, 30, 12);
      bar(cx, top - 10, 30, 12);
      ctx.restore();
      return;
    }
    if (look === 'pumice') {
      // The Ashvents: a block of pale pumice, pitted all over, ash drifted on top and a dark glassy streak of obsidian.
      ctx.save();
      ctx.fillStyle = 'rgba(40,32,30,0.45)';
      for (const [dx, dy, rr] of [[-34, -6, 4], [-20, 8, 3], [-6, -16, 3.5], [10, 10, 3], [26, -10, 4], [38, 4, 2.5], [-40, 10, 2.5], [4, -2, 2.5]]) { ell(ctx, cx + dx, top + dy, rr, rr * 0.7); ctx.fill(); }
      for (const [dx, dy] of [[-46, 18], [-24, 26], [30, 24], [50, 14]]) { ell(ctx, cx + dx, top + dy + 12, 2.6, 2); ctx.fill(); }
      ell(ctx, cx + 12, top - 12, 30, 10); ctx.fillStyle = 'rgba(232,226,220,0.55)'; ctx.fill();
      ctx.strokeStyle = '#1c1820'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 30, top + 12); ctx.lineTo(cx - 12, top + 2); ctx.lineTo(cx + 2, top + 8); ctx.stroke();
      ctx.strokeStyle = 'rgba(200,190,230,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - 28, top + 10); ctx.lineTo(cx - 13, top + 1); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,250,240,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 44, top - 22); ctx.lineTo(cx - 20, top - 30); ctx.stroke();
      return;
    }
    if (look === 'brick') {
      // The Flue: the stump of an old brick flue, mortar courses round the side and a sooty mouth with embers deep inside.
      ctx.save();
      ctx.strokeStyle = 'rgba(200,170,150,0.45)'; ctx.lineWidth = 1.5;
      for (const yy of [8, 18]) { ctx.beginPath(); ctx.ellipse(cx, by - yy, r - 1, ry - 1, 0, 0.15, Math.PI - 0.15); ctx.stroke(); }
      for (let i = 0; i < 9; i++) { const a = 0.3 + (i / 9) * (Math.PI - 0.6); const x = cx + Math.cos(a) * (r - 1); const y = by + Math.sin(a) * (ry - 1); const o = i % 2 ? 0 : 10; ctx.beginPath(); ctx.moveTo(x, y - o - 2); ctx.lineTo(x, y - o - 8); ctx.stroke(); }
      ell(ctx, cx, top, r - 16, ry - 12); ctx.fillStyle = '#100a0a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      const mg = ctx.createRadialGradient(cx, top + 4, 2, cx, top + 4, 34); mg.addColorStop(0, 'rgba(255,130,60,0.32)'); mg.addColorStop(1, 'rgba(255,90,30,0)');
      ell(ctx, cx, top + 2, r - 22, ry - 16); ctx.fillStyle = mg; ctx.fill();
      ctx.strokeStyle = 'rgba(170,160,160,0.5)'; ctx.lineWidth = 4;
      ell(ctx, cx, top, r - 10, ry - 7); ctx.stroke();
      ctx.restore();
      return;
    }
    if (press) {
      // The Pressworks: an oiled steel bolster block, brass cap bolts round the top and a sheen of oil.
      ctx.save();
      ctx.fillStyle = '#d8b25a';
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; ell(ctx, cx + Math.cos(a) * (r - 14), by - h + Math.sin(a) * (ry - 9), 5, 3.6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
      ell(ctx, cx - 6, by - h + 2, 22, 8); ctx.fillStyle = 'rgba(120,140,110,0.35)'; ctx.fill();
      ctx.strokeStyle = 'rgba(240,230,190,0.45)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 20, by - h - 2); ctx.lineTo(cx + 2, by - h - 6); ctx.stroke();
      ctx.restore();
      return;
    }
    if (iron) {
      // The Hammerdeep: a dressed granite block bound with an iron hoop, rivets on the hoop, chisel marks on top.
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, by - 13, r + 1, ry + 1, 0, 0.12, Math.PI - 0.12); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, by - 13, r + 1, ry + 1, 0, 0.12, Math.PI - 0.12); ctx.strokeStyle = '#3a3c46'; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = '#c8d0e0';
      for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI; ell(ctx, cx + Math.cos(a) * (r + 1), by - 13 + Math.sin(a) * (ry + 1), 2.2, 2.2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(30,30,40,0.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const [x0, y0] of [[-30, -10], [-8, -18], [14, -6], [32, -14]]) { ctx.beginPath(); ctx.moveTo(cx + x0, by - h + y0); ctx.lineTo(cx + x0 + 9, by - h + y0 - 4); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(230,236,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 44, by - h - 22); ctx.lineTo(cx - 20, by - h - 30); ctx.stroke();
      return;
    }
    if (wet) {
      // Drowned: a waterline band round the side, a teal puddle with a glint on top, and a few drips.
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, by - 8, r - 1, ry - 1, 0, 0, Math.PI); ctx.strokeStyle = 'rgba(79,227,193,0.45)'; ctx.lineWidth = 3; ctx.stroke();
      ell(ctx, cx + 10, by - h - 4, 26, 11); ctx.fillStyle = 'rgba(40,120,120,0.55)'; ctx.fill();
      ctx.strokeStyle = 'rgba(160,240,225,0.6)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 4, by - h - 8); ctx.lineTo(cx + 14, by - h - 10); ctx.stroke();
      ctx.fillStyle = 'rgba(150,230,220,0.7)';
      for (const [dx, dy] of [[-40, -6], [-22, 4], [30, 2], [46, -8]]) { ell(ctx, cx + dx, by + dy, 2, 3.4); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(220,250,245,0.22)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 44, by - h - 22); ctx.lineTo(cx - 20, by - h - 30); ctx.stroke();
      return;
    }
    // An ember seam across the top, and a couple of chips.
    ctx.save();
    ctx.strokeStyle = '#ff8a3a'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 8; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 34, by - h - 10); ctx.lineTo(cx - 10, by - h - 2); ctx.lineTo(cx + 6, by - h - 14); ctx.lineTo(cx + 30, by - h - 6); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,230,200,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 44, by - h - 22); ctx.lineTo(cx - 20, by - h - 30); ctx.stroke();
  };
  make(scene, 'kilnStone', 200, (ctx) => stone(ctx, 'kiln'));
  // V8: the same stump in the Drowned Foundry, slate and wet, with a waterline instead of an ember seam.
  make(scene, 'foundryStone', 200, (ctx) => stone(ctx, 'wet'));
  // V8: the Coldmarrow's stones, pale blue ice with frost, cracks and icicles.
  make(scene, 'iceStone', 200, (ctx) => stone(ctx, 'ice'));
  // Phase 12 W2: the Hammerdeep's stones, dressed granite bound with a riveted iron hoop.
  make(scene, 'deepStone', 200, (ctx) => stone(ctx, 'iron'));
  // Phase 12 W2: the Pressworks' stones, oiled steel bolster blocks with brass cap bolts.
  make(scene, 'pressStone', 200, (ctx) => stone(ctx, 'press'));
  // Phase 13 E3: the raids' stones. The Crucible: cooled slag with glowing cracks and drips.
  make(scene, 'slagStone', 200, (ctx) => stone(ctx, 'slag'));
  // The Hoard: fused coal and bones from his meals (not gold, which reads as a soak).
  make(scene, 'boneStone', 200, (ctx) => stone(ctx, 'bone'));
  // The Smeltery: a cast-iron plinth stacked with copper ingots.
  make(scene, 'ingotStone', 200, (ctx) => stone(ctx, 'ingot'));
  // The Flue: an old brick flue stump; its sooty mouth glows only faintly, so it reads as a stone, not a hazard.
  make(scene, 'brickStone', 200, (ctx) => stone(ctx, 'brick'));
  // Phase 13 E2: the Ashvents' stones, pitted pale pumice with drifted ash and an obsidian streak.
  make(scene, 'pumiceStone', 200, (ctx) => stone(ctx, 'pumice'));
  // Phase 13 E2: an Ashvents vent, a little fumarole: a cone of ash-grey rock round a dark throat with a red ember glow.
  // Red-orange, never gold, since the Ysmeret's gold vents are soaks. Rests dim; GameScene brightens it while it flares.
  make(scene, 'fumaroleVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,100,60,0.3)');
    const cg = ctx.createRadialGradient(c - 10, c - 12, 6, c, c, 54); cg.addColorStop(0, '#9a908a'); cg.addColorStop(0.7, '#5a524e'); cg.addColorStop(1, '#3a3432');
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2; const rr = 52 + (i % 3 === 0 ? -4 : i % 2 ? 2 : 0); ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(30,24,22,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * 30, c + Math.sin(a) * 30); ctx.lineTo(c + Math.cos(a + 0.08) * 48, c + Math.sin(a + 0.08) * 48); ctx.stroke(); }
    const tg = ctx.createRadialGradient(c, c, 3, c, c, 28); tg.addColorStop(0, '#ffb070'); tg.addColorStop(0.45, '#e2442a'); tg.addColorStop(1, '#1a0c0a');
    ell(ctx, c, c, 28, 28); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(220,214,208,0.6)';
    for (const [dx, dy] of [[-38, -18], [30, -30], [36, 26], [-26, 36], [-44, 10]]) { ell(ctx, c + dx, c + dy, 4, 2.6); ctx.fill(); }
  });
  // Phase 13 E3: the raids' vents. Like the others, each rests dim and GameScene brightens it while its flare circle is up.
  // The Crucible: a crust ring round a molten pool with floating crust plates.
  make(scene, 'slagVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,110,30,0.35)');
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2; const rr = 52 + (i % 2 ? -3 : 2); ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = '#2c1e1a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    const mg = ctx.createRadialGradient(c, c, 4, c, c, 38); mg.addColorStop(0, '#ffe8a0'); mg.addColorStop(0.45, '#ff8a2a'); mg.addColorStop(1, '#7a1e08');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = mg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#3a2620'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const [dx, dy, w, hh] of [[-16, -12, 13, 8], [14, 6, 15, 9], [-6, 18, 10, 6], [18, -18, 8, 5]]) { ctx.beginPath(); ctx.ellipse(c + dx, c + dy, w, hh, dx * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  });
  // The Hoard: a ring of charred coal chunks round a bed of embers.
  make(scene, 'emberVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,120,50,0.32)');
    const eg = ctx.createRadialGradient(c, c, 4, c, c, 40); eg.addColorStop(0, '#ffd27a'); eg.addColorStop(0.5, '#ff6a1e'); eg.addColorStop(1, '#3a0e06');
    ell(ctx, c, c, 40, 40); ctx.fillStyle = eg; ctx.fill();
    ctx.fillStyle = '#1e1414'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; const x = c + Math.cos(a) * 46, y = c + Math.sin(a) * 46; ctx.beginPath(); for (let j = 0; j < 5; j++) { const b = (j / 5) * Math.PI * 2 + i; const rr = 8 + ((i * 7 + j * 3) % 4); ctx.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#2a1a16';
    for (const [dx, dy] of [[-12, -6], [10, 10], [4, -16]]) { ell(ctx, c + dx, c + dy, 6, 4); ctx.fill(); }
  });
  // The Smeltery: a tuyere set in the floor, a riveted iron ring round a diagonal grate over the blast.
  make(scene, 'tuyereVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,170,90,0.3)');
    ell(ctx, c, c, 52, 52); ctx.fillStyle = '#4a4440'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#a8906c';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ell(ctx, c + Math.cos(a) * 45, c + Math.sin(a) * 45, 2.4, 2.4); ctx.fill(); }
    const bg = ctx.createRadialGradient(c, c, 4, c, c, 38); bg.addColorStop(0, '#fff4d0'); bg.addColorStop(0.4, '#ffb050'); bg.addColorStop(1, '#5a1a08');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = bg; ctx.fill();
    ctx.save(); ell(ctx, c, c, 38, 38); ctx.clip();
    ctx.strokeStyle = '#1a1616'; ctx.lineWidth = 5;
    for (let d = -60; d <= 60; d += 15) { ctx.beginPath(); ctx.moveTo(c + d - 40, c + 40); ctx.lineTo(c + d + 40, c - 40); ctx.stroke(); }
    ctx.restore();
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });
  // The Flue: a brick ring round a bed of grey ash with embers glowing through.
  make(scene, 'ashVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,120,60,0.28)');
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 0.86) / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c, c, 52, a0, a1); ctx.arc(c, c, 38, a1, a0, true); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#6a2e24' : '#58261e'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    ell(ctx, c, c, 38, 38); ctx.fillStyle = '#5a5250'; ctx.fill();
    ctx.save(); ell(ctx, c, c, 38, 38); ctx.clip();
    for (const [dx, dy, rr] of [[-10, -8, 12], [12, 6, 10], [-4, 16, 8], [16, -14, 7]]) { const g2 = ctx.createRadialGradient(c + dx, c + dy, 1, c + dx, c + dy, rr); g2.addColorStop(0, 'rgba(255,200,110,0.95)'); g2.addColorStop(0.5, 'rgba(255,100,40,0.7)'); g2.addColorStop(1, 'rgba(255,80,30,0)'); ctx.fillStyle = g2; ctx.fillRect(c + dx - rr, c + dy - rr, rr * 2, rr * 2); }
    ctx.fillStyle = 'rgba(200,192,188,0.5)';
    for (const [dx, dy] of [[-22, 6], [4, -22], [22, 18], [-16, 24], [26, -4]]) { ell(ctx, c + dx, c + dy, 5, 3); ctx.fill(); }
    ctx.restore();
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });
  // Phase 12 W2: a Pressworks vent, a press exhaust in the floor: a brass ring round a slotted steel plate over a hot
  // glow. Like the others, it rests dim and GameScene brightens it while its flare circle is up.
  make(scene, 'pressVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,180,90,0.3)');
    ell(ctx, c, c, 52, 52); ctx.fillStyle = '#8a6a34'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#d9b46a';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; ell(ctx, c + Math.cos(a) * 45, c + Math.sin(a) * 45, 2.6, 2.6); ctx.fill(); }
    ell(ctx, c, c, 38, 38); ctx.fillStyle = '#2a2c2a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    // Slots glowing from below.
    const sg = ctx.createLinearGradient(0, c - 30, 0, c + 30); sg.addColorStop(0, '#ffb04a'); sg.addColorStop(0.5, '#ffe2a0'); sg.addColorStop(1, '#ff8a2a');
    ctx.fillStyle = sg;
    for (const d of [-21, -7, 7, 21]) { const half = Math.sqrt(34 * 34 - d * d) - 4; ctx.beginPath(); ctx.roundRect(c + d - 3.5, c - half, 7, half * 2, 3.5); ctx.fill(); }
  });
  // Phase 12 W2: a Hammerdeep vent, a forge hearth set in the floor: a riveted steel ring round a grate over white-hot
  // coals. Like the Kiln's, it rests dim and GameScene brightens it while its flare circle is up.
  make(scene, 'forgeVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,190,120,0.3)');
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * Math.PI * 2, a1 = ((i + 0.9) / 10) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c, c, 52, a0, a1); ctx.arc(c, c, 38, a1, a0, true); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#4c505e' : '#3a3c48'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = '#c8d0e0';
    for (let i = 0; i < 10; i++) { const a = ((i + 0.45) / 10) * Math.PI * 2; ell(ctx, c + Math.cos(a) * 45, c + Math.sin(a) * 45, 2.4, 2.4); ctx.fill(); }
    const cg = ctx.createRadialGradient(c, c, 4, c, c, 38);
    cg.addColorStop(0, '#fffbe8'); cg.addColorStop(0.35, '#ffd27a'); cg.addColorStop(0.7, '#ff7a2a'); cg.addColorStop(1, '#4a1206');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = cg; ctx.fill();
    // A crossed grate.
    ctx.strokeStyle = '#16161c'; ctx.lineWidth = 4.5; ctx.lineCap = 'butt';
    for (const d of [-20, 0, 20]) {
      const half = Math.sqrt(38 * 38 - d * d);
      ctx.beginPath(); ctx.moveTo(c + d, c - half); ctx.lineTo(c + d, c + half); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c - half, c + d); ctx.lineTo(c + half, c + d); ctx.stroke();
    }
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });

  // A kiln vent set in the floor: a brick ring round an iron grate over coals. It rests dim; GameScene brightens it
  // while its flare circle is up. 26 px across at half scale, the same as the placeholder.
  make(scene, 'kilnVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,110,40,0.35)');
    // Bricks round the rim.
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 0.86) / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c, c, 52, a0, a1); ctx.arc(c, c, 38, a1, a0, true); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#5a3428' : '#4a2a22'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    // Coals under the grate.
    const cg = ctx.createRadialGradient(c, c, 4, c, c, 38);
    cg.addColorStop(0, '#ffd27a'); cg.addColorStop(0.45, '#ff6a1e'); cg.addColorStop(1, '#5a1406');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = cg; ctx.fill();
    // The grate bars.
    ctx.strokeStyle = '#1c1210'; ctx.lineWidth = 5; ctx.lineCap = 'butt';
    for (const d of [-24, -12, 0, 12, 24]) {
      const half = Math.sqrt(38 * 38 - d * d);
      ctx.beginPath(); ctx.moveTo(c + d, c - half); ctx.lineTo(c + d, c + half); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(c - 38, c); ctx.lineTo(c + 38, c); ctx.stroke();
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });

  // V8: a Foundry vent: a brass ring round an iron grate over dark, teal-lit water. It rests calm; GameScene puffs steam
  // from it while its flare circle is up.
  make(scene, 'steamVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(79,227,193,0.22)');
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 0.86) / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(c, c, 52, a0, a1); ctx.arc(c, c, 38, a1, a0, true); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#8a6a34' : '#6e5228'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    // Rivets on the brass.
    ctx.fillStyle = '#d9b46a';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; ell(ctx, c + Math.cos(a) * 45, c + Math.sin(a) * 45, 2.6, 2.6); ctx.fill(); }
    const wg = ctx.createRadialGradient(c, c, 4, c, c, 38);
    wg.addColorStop(0, '#bff6ea'); wg.addColorStop(0.4, '#2fa596'); wg.addColorStop(1, '#0a2a2e');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = wg; ctx.fill();
    ctx.strokeStyle = '#141a1c'; ctx.lineWidth = 5; ctx.lineCap = 'butt';
    for (const d of [-24, -12, 0, 12, 24]) {
      const half = Math.sqrt(38 * 38 - d * d);
      ctx.beginPath(); ctx.moveTo(c + d, c - half); ctx.lineTo(c + d, c + half); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(c - 38, c); ctx.lineTo(c + 38, c); ctx.stroke();
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });

  // V5 in the Glarewell: a skylight lens set in the floor, a dark stone ring with brass studs round a pale glass disc,
  // cracked across. It rests dim; GameScene spills light rays from it while its flare circle is up.
  make(scene, 'lensVent', 128, (ctx) => {
    const c = 64;
    softGlow(ctx, c, c, 60, 'rgba(255,236,180,0.22)');
    ell(ctx, c, c, 52, 52); ctx.fillStyle = '#2a2630'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#c9a25a';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ell(ctx, c + Math.cos(a) * 45, c + Math.sin(a) * 45, 2.6, 2.6); ctx.fill(); }
    const lg = ctx.createRadialGradient(c - 10, c - 12, 3, c, c, 38);
    lg.addColorStop(0, '#fffbea'); lg.addColorStop(0.45, '#cfe2ee'); lg.addColorStop(1, '#5c6f86');
    ell(ctx, c, c, 38, 38); ctx.fillStyle = lg; ctx.fill();
    // Cracks from a strike point, and a glint.
    ctx.strokeStyle = 'rgba(40,46,66,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const ox = c + 9, oy = c + 6;
    for (const [dx, dy] of [[-30, -18], [-8, -32], [24, -20], [22, 22], [-20, 26]]) {
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + dx * 0.5 + 3, oy + dy * 0.5 - 2); ctx.lineTo(ox + dx, oy + dy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(c, c, 30, Math.PI * 1.1, Math.PI * 1.4); ctx.stroke();
    ell(ctx, c, c, 38, 38); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });

  // V8 Emberdrift: a live ember fallen on Nhevra's ice, a lumpy coal split by bright seams in a soft orange glow. Drawn at
  // 2x, shown at 0.8 scale (about 30 px across), so it reads as a pickup and not a danger circle.
  make(scene, 'driftEmber', 64, (ctx) => {
    const c = 32;
    softGlow(ctx, c, c, 30, 'rgba(255,138,58,0.55)');
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = 15 + (i % 3 === 0 ? 3 : i % 2 ? -1 : 1.5);
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r * 0.85);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(c - 4, c - 4, 2, c, c, 18);
    g.addColorStop(0, '#9a4420'); g.addColorStop(1, '#2a120c');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save();
    ctx.strokeStyle = '#ffd27a'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 8; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c - 10, c - 3); ctx.lineTo(c - 2, c + 1); ctx.lineTo(c + 4, c - 6); ctx.moveTo(c - 2, c + 1); ctx.lineTo(c + 2, c + 9); ctx.lineTo(c + 10, c + 5); ctx.stroke();
    ctx.restore();
    ell(ctx, c - 5, c - 7, 4, 2.4); ctx.fillStyle = 'rgba(255,226,160,0.55)'; ctx.fill();
  });

  // The Kiln's edge props, drawn at 2x and shown at half scale, standing just outside the arena rim.
  // A brick kiln furnace: a domed brick body with a short chimney and a glowing arched mouth.
  make(scene, 'kilnFurnace', 160, (ctx) => {
    const cx = 80, by = 136;
    ell(ctx, cx + 8, by + 4, 58, 14); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Chimney behind the dome.
    ctx.fillStyle = '#4a2a22'; ctx.fillRect(cx + 14, 18, 22, 60); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(cx + 14, 18, 22, 60);
    ctx.fillStyle = '#2a1612'; ctx.fillRect(cx + 10, 12, 30, 9); ctx.strokeRect(cx + 10, 12, 30, 9);
    // The dome.
    ctx.beginPath(); ctx.moveTo(cx - 56, by); ctx.lineTo(cx - 56, by - 34); ctx.bezierCurveTo(cx - 56, by - 100, cx + 56, by - 100, cx + 56, by - 34); ctx.lineTo(cx + 56, by); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    g.addColorStop(0, '#7a3e2c'); g.addColorStop(0.6, '#5a2c20'); g.addColorStop(1, '#3a1c16');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Brick courses.
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(20,8,6,0.55)'; ctx.lineWidth = 2;
    for (let y = by - 12, row = 0; y > by - 100; y -= 13, row++) {
      ctx.beginPath(); ctx.moveTo(cx - 60, y); ctx.lineTo(cx + 60, y); ctx.stroke();
      for (let x = cx - 60 + (row % 2) * 12; x < cx + 60; x += 24) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 13); ctx.stroke(); }
    }
    ctx.restore();
    // The mouth: an arch of fire.
    ctx.beginPath(); ctx.moveTo(cx - 24, by); ctx.lineTo(cx - 24, by - 22); ctx.arc(cx, by - 22, 24, Math.PI, 0); ctx.lineTo(cx + 24, by); ctx.closePath();
    const m = ctx.createRadialGradient(cx, by - 10, 3, cx, by - 14, 34);
    m.addColorStop(0, '#fff2b0'); m.addColorStop(0.4, '#ffa040'); m.addColorStop(1, '#a8300c');
    ctx.save(); ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 16; ctx.fillStyle = m; ctx.fill(); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    flameLick(ctx, cx - 8, by - 2, 7, cx - 10, by - 30);
    flameLick(ctx, cx + 8, by - 2, 6, cx + 9, by - 26);
    // Arch bricks round the mouth.
    ctx.strokeStyle = '#2a1410'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, by - 22, 28, Math.PI, 0); ctx.stroke();
  });

  // A brazier: an iron bowl of coals on three legs, flames licking up.
  make(scene, 'kilnBrazier', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 24, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    ctx.strokeStyle = '#1c1210'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(cx + dx * 0.6, 60); ctx.lineTo(cx + dx, 88); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - 26, 48); ctx.quadraticCurveTo(cx, 76, cx + 26, 48); ctx.closePath();
    ctx.fillStyle = '#3a3036'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ell(ctx, cx, 48, 26, 7); const cg = ctx.createRadialGradient(cx, 48, 2, cx, 48, 26); cg.addColorStop(0, '#ffd27a'); cg.addColorStop(0.5, '#ff6a1e'); cg.addColorStop(1, '#5a1406');
    ctx.fillStyle = cg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    flameLick(ctx, cx - 10, 48, 7, cx - 13, 16);
    flameLick(ctx, cx + 9, 48, 6, cx + 11, 20);
    flameLick(ctx, cx, 47, 9, cx + 1, 6);
  });

  // The Drowned Foundry's arena edge: a riveted brass boiler with a glowing sea-glass gauge, and a standpipe with a
  // valve wheel that vents steam. They stand outside the rim; coolLight is the teal pool they throw onto the floor.
  make(scene, 'foundryBoiler', 160, (ctx) => {
    const cx = 80, by = 138;
    ell(ctx, cx + 8, by + 4, 56, 13); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Flue pipe behind the tank.
    ctx.fillStyle = '#5a4428'; ctx.fillRect(cx - 34, 14, 18, 56); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(cx - 34, 14, 18, 56);
    ctx.fillStyle = '#3a2c1a'; ctx.fillRect(cx - 38, 10, 26, 8); ctx.strokeRect(cx - 38, 10, 26, 8);
    // The tank: an upright cylinder with a domed top.
    ctx.beginPath(); ctx.moveTo(cx - 50, by); ctx.lineTo(cx - 50, by - 70); ctx.bezierCurveTo(cx - 50, by - 104, cx + 50, by - 104, cx + 50, by - 70); ctx.lineTo(cx + 50, by); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 50, 0, cx + 50, 0);
    g.addColorStop(0, '#6e5228'); g.addColorStop(0.3, '#c99a4c'); g.addColorStop(0.55, '#8a6a34'); g.addColorStop(1, '#3e2e18');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Banding and rivets.
    ctx.save(); ctx.clip();
    for (const y of [by - 14, by - 46, by - 76]) {
      ctx.fillStyle = 'rgba(30,20,10,0.55)'; ctx.fillRect(cx - 52, y - 3, 104, 6);
      ctx.fillStyle = '#e2c27a';
      for (let x = cx - 44; x <= cx + 44; x += 11) { ell(ctx, x, y, 1.8, 1.8); ctx.fill(); }
    }
    // Green verdigris stains running down from the seams.
    ctx.fillStyle = 'rgba(70,170,140,0.35)';
    for (const x of [cx - 30, cx + 6, cx + 30]) { ctx.beginPath(); ctx.moveTo(x - 3, by - 76); ctx.quadraticCurveTo(x, by - 40, x + 2, by - 20); ctx.lineTo(x + 5, by - 76); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // The gauge: a round sea-glass window glowing teal.
    ell(ctx, cx, by - 40, 19, 19); ctx.fillStyle = '#2a2014'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    const wg = ctx.createRadialGradient(cx - 4, by - 44, 2, cx, by - 40, 15);
    wg.addColorStop(0, '#e4fff6'); wg.addColorStop(0.45, '#4fe3c1'); wg.addColorStop(1, '#0e4a48');
    ctx.save(); ctx.shadowColor = '#4fe3c1'; ctx.shadowBlur = 14; ell(ctx, cx, by - 40, 14, 14); ctx.fillStyle = wg; ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#1a2a2a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx, by - 40); ctx.lineTo(cx + 8, by - 48); ctx.stroke();
    // Feet.
    ctx.fillStyle = '#2a2014'; ctx.fillRect(cx - 46, by - 4, 16, 8); ctx.fillRect(cx + 30, by - 4, 16, 8);
  });

  make(scene, 'foundryValve', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 22, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The standpipe, flanged at the foot and the top.
    const pg = ctx.createLinearGradient(cx - 9, 0, cx + 9, 0);
    pg.addColorStop(0, '#5a4428'); pg.addColorStop(0.4, '#c99a4c'); pg.addColorStop(1, '#3e2e18');
    ctx.fillStyle = pg; ctx.fillRect(cx - 9, 22, 18, 64); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(cx - 9, 22, 18, 64);
    ctx.fillStyle = '#8a6a34';
    for (const y of [18, 80]) { ctx.fillRect(cx - 14, y, 28, 8); ctx.strokeRect(cx - 14, y, 28, 8); }
    // The nozzle, open to the side.
    ctx.fillRect(cx + 9, 26, 14, 9); ctx.strokeRect(cx + 9, 26, 14, 9);
    // Valve wheel: a red iron ring with four spokes.
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, 52, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#b8402c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, 52, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; ctx.beginPath(); ctx.moveTo(cx, 52); ctx.lineTo(cx + Math.cos(a) * 15, 52 + Math.sin(a) * 15); ctx.stroke(); }
    ell(ctx, cx, 52, 4, 4); ctx.fillStyle = '#2a1a14'; ctx.fill();
  });

  make(scene, 'coolLight', 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(170,255,232,0.55)');
    g.addColorStop(0.2, 'rgba(79,227,193,0.38)');
    g.addColorStop(0.6, 'rgba(50,170,180,0.2)');
    g.addColorStop(0.94, 'rgba(40,140,170,0.1)');
    g.addColorStop(1, 'rgba(40,140,170,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // The Hammerdeep's arena edge: a great anvil on a dressed stone block with a sledge leaning on it, and an iron
  // miner's lantern on a post burning a pale cold flame. paleLight is the steel-white pool they throw onto the floor.
  make(scene, 'deepAnvil', 160, (ctx) => {
    const cx = 80, by = 138;
    ell(ctx, cx + 8, by + 4, 58, 13); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Stone block.
    const sg = ctx.createLinearGradient(0, by - 50, 0, by);
    sg.addColorStop(0, '#5a5866'); sg.addColorStop(1, '#2e2c36');
    ctx.fillStyle = sg; ctx.fillRect(cx - 40, by - 50, 80, 50); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.strokeRect(cx - 40, by - 50, 80, 50);
    ctx.strokeStyle = 'rgba(14,10,16,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 40, by - 25); ctx.lineTo(cx + 40, by - 25); ctx.moveTo(cx - 6, by - 50); ctx.lineTo(cx - 6, by - 25); ctx.moveTo(cx + 18, by - 25); ctx.lineTo(cx + 18, by); ctx.stroke();
    // The anvil: waist, body and horn.
    ctx.beginPath();
    ctx.moveTo(cx - 20, by - 50); ctx.lineTo(cx - 14, by - 64); ctx.lineTo(cx + 14, by - 64); ctx.lineTo(cx + 20, by - 50); ctx.closePath();
    ctx.fillStyle = '#2a2a32'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 36, by - 64); ctx.lineTo(cx + 34, by - 64); ctx.lineTo(cx + 34, by - 82); ctx.lineTo(cx - 30, by - 82);
    ctx.quadraticCurveTo(cx - 58, by - 82, cx - 66, by - 76); ctx.quadraticCurveTo(cx - 52, by - 70, cx - 36, by - 64); ctx.closePath();
    const ag = ctx.createLinearGradient(0, by - 82, 0, by - 64);
    ag.addColorStop(0, '#8e94a6'); ag.addColorStop(0.35, '#4c505e'); ag.addColorStop(1, '#2a2c34');
    ctx.fillStyle = ag; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Bright worn face.
    ctx.strokeStyle = 'rgba(220,228,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 28, by - 81); ctx.lineTo(cx + 32, by - 81); ctx.stroke();
    // A sledge leaning on the block.
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + 52, by - 2); ctx.lineTo(cx + 38, by - 72); ctx.stroke();
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 52, by - 2); ctx.lineTo(cx + 38, by - 72); ctx.stroke();
    ctx.save(); ctx.translate(cx + 37, by - 76); ctx.rotate(-0.2);
    ctx.fillStyle = '#3c3e48'; ctx.fillRect(-14, -9, 28, 18); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-14, -9, 28, 18);
    ctx.restore();
  });

  make(scene, 'deepLantern', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 18, 5); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Post and arm.
    ctx.fillStyle = '#3a2e26'; ctx.fillRect(cx - 4, 16, 8, 72); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(cx - 4, 16, 8, 72);
    // Lantern cage hanging from the top.
    softGlow(ctx, cx, 40, 26, 'rgba(200,220,255,0.35)');
    ctx.fillStyle = '#d8e6ff'; ctx.beginPath(); ctx.moveTo(cx - 10, 30); ctx.lineTo(cx + 10, 30); ctx.lineTo(cx + 8, 52); ctx.lineTo(cx - 8, 52); ctx.closePath();
    ctx.save(); ctx.shadowColor = '#bcd4ff'; ctx.shadowBlur = 12; ctx.fill(); ctx.restore();
    const fg = ctx.createRadialGradient(cx, 44, 1, cx, 42, 9); fg.addColorStop(0, '#ffffff'); fg.addColorStop(1, 'rgba(150,190,255,0)');
    ell(ctx, cx, 43, 6, 8); ctx.fillStyle = fg; ctx.fill();
    ctx.strokeStyle = '#1c1c22'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(cx - 10, 30); ctx.lineTo(cx + 10, 30); ctx.lineTo(cx + 8, 52); ctx.lineTo(cx - 8, 52); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 30); ctx.lineTo(cx, 52); ctx.stroke();
    ctx.fillStyle = '#2a2a32'; ctx.fillRect(cx - 12, 24, 24, 7); ctx.strokeRect(cx - 12, 24, 24, 7); ctx.fillRect(cx - 10, 52, 20, 5);
  });

  make(scene, 'paleLight', 256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(225,235,255,0.5)');
    g.addColorStop(0.2, 'rgba(180,200,240,0.32)');
    g.addColorStop(0.6, 'rgba(130,150,210,0.17)');
    g.addColorStop(0.94, 'rgba(110,130,200,0.08)');
    g.addColorStop(1, 'rgba(110,130,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // Phase 12 W2, Ondrel's Ironload: the iron weight that hangs over the marked hero and comes down on them. A squat
  // tapered block with a ring handle, rivets and a bright worn edge; GameScene lowers it as the Ironload counts down.
  make(scene, 'ironWeight', 128, (ctx) => {
    const cx = 64;
    // Ring handle.
    ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(cx, 30, 16, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = '#4c505e'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, 30, 16, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    // The block: wider at the foot.
    ctx.beginPath(); ctx.moveTo(cx - 30, 30); ctx.lineTo(cx + 30, 30); ctx.lineTo(cx + 44, 108); ctx.lineTo(cx - 44, 108); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 44, 0, cx + 44, 0);
    g.addColorStop(0, '#2a2c34'); g.addColorStop(0.3, '#7a8092'); g.addColorStop(0.55, '#4c505e'); g.addColorStop(1, '#1e2028');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    // Bands and rivets.
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(14,12,18,0.55)'; ctx.fillRect(cx - 50, 46, 100, 7); ctx.fillRect(cx - 50, 90, 100, 7);
    ctx.fillStyle = '#c8d0e0';
    for (const [y, half] of [[49.5, 32], [93.5, 40]] as const) for (let x = cx - half + 6; x <= cx + half - 6; x += 13) { ell(ctx, x, y, 2, 2); ctx.fill(); }
    ctx.restore();
    // Bright worn top edge.
    ctx.strokeStyle = 'rgba(225,232,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx - 27, 33); ctx.lineTo(cx + 27, 33); ctx.stroke();
  });

  // The Ashvents' arena edge: a fumarole, a squat cone of cracked basalt with lava glowing in its throat and seams, and
  // a cairn of stacked basalt slabs with an ember smouldering on top. Their light is the warm coalLight.
  make(scene, 'ashFumarole', 160, (ctx) => {
    const cx = 80, by = 138;
    ell(ctx, cx + 8, by + 4, 58, 13); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 58, by); ctx.quadraticCurveTo(cx - 40, by - 50, cx - 18, by - 92); ctx.lineTo(cx + 18, by - 92); ctx.quadraticCurveTo(cx + 40, by - 50, cx + 58, by); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    g.addColorStop(0, '#5a4440'); g.addColorStop(0.4, '#3a2c2c'); g.addColorStop(1, '#1e1618');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Glowing seams down the cone.
    ctx.save(); ctx.clip();
    ctx.strokeStyle = '#ff7a3a'; ctx.shadowColor = '#ff5a1a'; ctx.shadowBlur = 8; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const [x0, x1, x2] of [[-10, -22, -30], [8, 16, 30], [-2, 4, -6]]) { ctx.beginPath(); ctx.moveTo(cx + x0, by - 88); ctx.lineTo(cx + x1, by - 50); ctx.lineTo(cx + x2, by - 14); ctx.stroke(); }
    ctx.restore();
    // The throat.
    ell(ctx, cx, by - 92, 18, 6);
    const tg = ctx.createRadialGradient(cx, by - 92, 1, cx, by - 92, 18); tg.addColorStop(0, '#fff2b0'); tg.addColorStop(0.5, '#ff8a3a'); tg.addColorStop(1, '#7a1e08');
    ctx.save(); ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 16; ctx.fillStyle = tg; ctx.fill(); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  });

  make(scene, 'ashCairn', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 26, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    const slab = (y: number, w: number, h: number, dx: number, c: string) => {
      ctx.beginPath(); ctx.moveTo(cx - w + dx, y); ctx.lineTo(cx + w + dx, y); ctx.lineTo(cx + w - 4 + dx, y - h); ctx.lineTo(cx - w + 5 + dx, y - h); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    };
    slab(86, 26, 16, 0, '#3a2e2e'); slab(70, 21, 14, 3, '#4a3a38'); slab(56, 16, 12, -2, '#3e3030');
    // The ember on top.
    softGlow(ctx, cx - 2, 40, 18, 'rgba(255,120,50,0.5)');
    ell(ctx, cx - 2, 41, 8, 5); const eg = ctx.createRadialGradient(cx - 2, 40, 1, cx - 2, 41, 8); eg.addColorStop(0, '#ffe2a0'); eg.addColorStop(1, '#c8401a');
    ctx.fillStyle = eg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    flameLick(ctx, cx - 2, 40, 5, cx - 3, 22);
  });

  // The Glarewell's arena edge: a great cracked lens in a brass mount, tilted toward the sky, and a cairn of mirror
  // shards. No floor light: in the Glarewell light is the mechanic (the Lensmother's beams and the Glintfall).
  make(scene, 'glareLens', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 6, by + 4, 48, 11); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The yoke: a brass fork on a squat stone base.
    ctx.beginPath(); ctx.moveTo(cx - 30, by); ctx.lineTo(cx - 22, by - 22); ctx.lineTo(cx + 22, by - 22); ctx.lineTo(cx + 30, by); ctx.closePath();
    ctx.fillStyle = '#5a5050'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineCap = 'round';
    for (const dx of [-36, 36]) { ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx + dx * 0.5, by - 22); ctx.lineTo(cx + dx, by - 76); ctx.stroke(); ctx.strokeStyle = '#c8a050'; ctx.lineWidth = 5; ctx.stroke(); }
    // The lens, tilted: a brass ring round glass, with a crack across it.
    ctx.save(); ctx.translate(cx, by - 78); ctx.rotate(-0.25);
    ell(ctx, 0, 0, 40, 30); const lg = ctx.createRadialGradient(-10, -8, 2, 0, 0, 40); lg.addColorStop(0, '#fffbe8'); lg.addColorStop(0.5, '#d8e8f0'); lg.addColorStop(1, '#8aa8c0');
    ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#d8b060'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = 'rgba(60,70,90,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-30, -12); ctx.lineTo(-8, 0); ctx.lineTo(-2, 14); ctx.moveTo(-8, 0); ctx.lineTo(14, -6); ctx.lineTo(30, 4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ell(ctx, -14, -12, 10, 4, -0.4); ctx.fill();
    ctx.restore();
    // Pivot bolts.
    ctx.fillStyle = '#8a7040'; for (const dx of [-36, 36]) { ctx.beginPath(); ctx.arc(cx + dx, by - 76, 4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
  });

  make(scene, 'glareShards', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 26, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    const shard = (x: number, y: number, w: number, h: number, lean: number, c: string) => {
      ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + lean + w * 0.15, y - h); ctx.lineTo(x + lean - w * 0.2, y - h * 0.85); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - w * 0.2, y - 4); ctx.lineTo(x + lean - w * 0.1, y - h * 0.8); ctx.stroke();
    };
    shard(cx - 14, 86, 16, 40, -6, '#a8c0d4'); shard(cx + 12, 86, 18, 52, 6, '#c8dae8'); shard(cx, 86, 14, 62, -2, '#e0ecf4'); shard(cx + 24, 86, 10, 26, 8, '#98b0c4');
    // Stones at the foot.
    for (const [x, r] of [[-22, 6], [-6, 5], [20, 6], [30, 4]]) { ell(ctx, cx + x, 86, r, r * 0.6); ctx.fillStyle = '#5a5452'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  });

  // The Coldmarrow's arena edge: a great rib bone arching out of the ice, frosted and hung with icicles, and a brazier
  // frozen over, its coals long dead under a cap of ice. No floor light: light is a mechanic in the Coldmarrow.
  make(scene, 'coldArch', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 4, by + 4, 62, 11); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    // Snow drift at the foot.
    ell(ctx, cx - 40, by - 2, 26, 8); ctx.fillStyle = '#c8dcec'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ell(ctx, cx + 42, by - 2, 22, 7); ctx.fill(); ctx.stroke();
    // The rib: a thick bone curving from one drift over to the other.
    ctx.lineCap = 'round';
    const rib = () => { ctx.beginPath(); ctx.moveTo(cx - 42, by - 4); ctx.bezierCurveTo(cx - 52, by - 120, cx + 34, by - 132, cx + 42, by - 4); };
    rib(); ctx.strokeStyle = INK; ctx.lineWidth = 17; ctx.stroke();
    rib(); ctx.strokeStyle = '#d8d0c0'; ctx.lineWidth = 11; ctx.stroke();
    rib(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.stroke();
    // Frost crusted along the top of the curve.
    ctx.strokeStyle = 'rgba(190,230,255,0.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 34, by - 82); ctx.bezierCurveTo(cx - 24, by - 108, cx + 10, by - 112, cx + 26, by - 80); ctx.stroke();
    // Icicles hanging from the arch.
    ctx.fillStyle = '#e8f6ff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    for (const [x, y, h] of [[-26, -92, 16], [-14, -100, 22], [-2, -103, 14], [10, -100, 20], [20, -92, 12]]) {
      ctx.beginPath(); ctx.moveTo(cx + x - 3, by + y); ctx.lineTo(cx + x + 3, by + y); ctx.lineTo(cx + x, by + y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  });

  make(scene, 'coldBrazier', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 24, 6); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    ctx.strokeStyle = '#1c1a20'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(cx + dx * 0.6, 62); ctx.lineTo(cx + dx, 88); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx - 26, 50); ctx.quadraticCurveTo(cx, 78, cx + 26, 50); ctx.closePath();
    ctx.fillStyle = '#3a3c48'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // The ice cap over dead coals.
    ell(ctx, cx, 50, 26, 7); ctx.fillStyle = '#2a2a30'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 26, 50); ctx.quadraticCurveTo(cx - 10, 30, cx + 4, 34); ctx.quadraticCurveTo(cx + 20, 32, cx + 26, 50); ctx.closePath();
    const ig = ctx.createLinearGradient(0, 30, 0, 52); ig.addColorStop(0, 'rgba(235,248,255,0.95)'); ig.addColorStop(1, 'rgba(150,200,235,0.85)');
    ctx.fillStyle = ig; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    // Icicles off the bowl's rim and frost on its side.
    ctx.fillStyle = '#e8f6ff'; ctx.lineWidth = 1.5;
    for (const [x, h] of [[-20, 10], [-8, 14], [6, 9], [18, 12]]) { ctx.beginPath(); ctx.moveTo(cx + x - 2.5, 54); ctx.lineTo(cx + x + 2.5, 54); ctx.lineTo(cx + x, 54 + h); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(190,230,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 18, 60); ctx.quadraticCurveTo(cx, 70, cx + 18, 60); ctx.stroke();
  });

  // The Flue's arena edge: a soot-black brick flue with the Regent's brass crown on its breast and a grate glowing at
  // its foot, and a tattered crimson banner of office on an iron stand. paleLight is the cold pool under them: a warm one
  // would look like the Scorch round a Decree's holder.
  make(scene, 'flueChimney', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 6, by + 4, 46, 11); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The stack, tapering, with a cap.
    ctx.beginPath(); ctx.moveTo(cx - 34, by); ctx.lineTo(cx - 22, by - 128); ctx.lineTo(cx + 22, by - 128); ctx.lineTo(cx + 34, by); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 34, 0, cx + 34, 0); g.addColorStop(0, '#4a3438'); g.addColorStop(0.5, '#2e2024'); g.addColorStop(1, '#1a1214');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Brick courses.
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(10,6,8,0.55)'; ctx.lineWidth = 1.5;
    for (let y = by - 8, r = 0; y > by - 128; y -= 9, r++) { ctx.beginPath(); ctx.moveTo(cx - 40, y); ctx.lineTo(cx + 40, y); ctx.stroke(); for (let x = cx - 40 + (r % 2) * 7; x < cx + 40; x += 14) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); ctx.stroke(); } }
    ctx.restore();
    ctx.fillStyle = '#3a2a2e'; ctx.fillRect(cx - 28, by - 136, 56, 10); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(cx - 28, by - 136, 56, 10);
    // The crown crest.
    ctx.beginPath(); ctx.moveTo(cx - 14, by - 70); ctx.lineTo(cx - 14, by - 84); ctx.lineTo(cx - 7, by - 77); ctx.lineTo(cx, by - 88); ctx.lineTo(cx + 7, by - 77); ctx.lineTo(cx + 14, by - 84); ctx.lineTo(cx + 14, by - 70); ctx.closePath();
    ctx.fillStyle = '#d8a848'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#e0607a'; ctx.beginPath(); ctx.arc(cx, by - 75, 2.5, 0, Math.PI * 2); ctx.fill();
    // The grate at the foot.
    softGlow(ctx, cx, by - 16, 26, 'rgba(255,110,60,0.55)');
    ctx.beginPath(); ctx.moveTo(cx - 16, by - 2); ctx.lineTo(cx - 16, by - 22); ctx.quadraticCurveTo(cx, by - 34, cx + 16, by - 22); ctx.lineTo(cx + 16, by - 2); ctx.closePath();
    const gg = ctx.createRadialGradient(cx, by - 10, 2, cx, by - 12, 20); gg.addColorStop(0, '#ffe08a'); gg.addColorStop(0.5, '#ff6a2a'); gg.addColorStop(1, '#5a1408');
    ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#1a1214'; ctx.lineWidth = 3; for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(cx + dx, by - 2); ctx.lineTo(cx + dx, by - 26 + Math.abs(dx) * 0.5); ctx.stroke(); }
    // Soot smudges up the stack.
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ell(ctx, cx - 4, by - 118, 14, 6); ctx.fill();
  });

  make(scene, 'flueBanner', 96, (ctx) => {
    const cx = 40;
    ell(ctx, cx + 6, 88, 20, 5); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Iron stand with a crossbar.
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, 88); ctx.lineTo(cx, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 12, 88); ctx.lineTo(cx + 12, 88); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 14); ctx.lineTo(cx + 38, 14); ctx.stroke();
    ctx.fillStyle = '#d8a848'; ctx.beginPath(); ctx.arc(cx, 8, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    // The banner, tattered at the foot.
    ctx.beginPath(); ctx.moveTo(cx + 4, 16); ctx.lineTo(cx + 36, 16); ctx.lineTo(cx + 36, 62); ctx.lineTo(cx + 30, 56); ctx.lineTo(cx + 26, 66); ctx.lineTo(cx + 20, 58); ctx.lineTo(cx + 14, 68); ctx.lineTo(cx + 8, 58); ctx.lineTo(cx + 4, 62); ctx.closePath();
    const bg = ctx.createLinearGradient(cx + 4, 0, cx + 36, 0); bg.addColorStop(0, '#a83048'); bg.addColorStop(1, '#5a1424');
    ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    // The crown on it.
    ctx.beginPath(); ctx.moveTo(cx + 12, 40); ctx.lineTo(cx + 12, 30); ctx.lineTo(cx + 16, 35); ctx.lineTo(cx + 20, 27); ctx.lineTo(cx + 24, 35); ctx.lineTo(cx + 28, 30); ctx.lineTo(cx + 28, 40); ctx.closePath();
    ctx.fillStyle = '#d8a848'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  });

  // The Smeltery's arena edge: an ore cart on a stub of rail, heaped with ore still glowing from the roast, and a stack
  // of fresh ingots cooling from orange at the bottom to dull iron on top. Their floor pools are the cold paleLight: a
  // warm pool next to him would blur the hot slice that marks his open back.
  make(scene, 'smeltCart', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 6, by + 4, 60, 11); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Rails and sleepers.
    ctx.fillStyle = '#3a2c20'; for (const x of [-52, -26, 0, 26, 52]) { ctx.fillRect(cx + x - 5, by - 6, 10, 8); }
    ctx.strokeStyle = INK; ctx.lineWidth = 5; for (const y of [by - 4, by + 2]) { ctx.beginPath(); ctx.moveTo(cx - 64, y); ctx.lineTo(cx + 64, y); ctx.stroke(); }
    ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = 2; for (const y of [by - 5, by + 1]) { ctx.beginPath(); ctx.moveTo(cx - 64, y); ctx.lineTo(cx + 64, y); ctx.stroke(); }
    // The heap of glowing ore, behind the tub's lip.
    softGlow(ctx, cx, by - 66, 46, 'rgba(255,120,40,0.55)');
    ctx.beginPath(); ctx.moveTo(cx - 40, by - 54); ctx.quadraticCurveTo(cx - 20, by - 86, cx + 2, by - 82); ctx.quadraticCurveTo(cx + 26, by - 84, cx + 40, by - 54); ctx.closePath();
    ctx.fillStyle = '#3a2a24'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save(); ctx.clip();
    let seed = 61; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 22; i++) {
      const x = cx - 38 + rnd() * 76, y = by - 84 + rnd() * 30, r = 4 + rnd() * 5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = rnd() < 0.45 ? '#ff8a2a' : '#4a3630'; ctx.fill(); ctx.strokeStyle = 'rgba(20,10,6,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.restore();
    // The tub: a riveted iron trough, wider at the top.
    ctx.beginPath(); ctx.moveTo(cx - 46, by - 58); ctx.lineTo(cx + 46, by - 58); ctx.lineTo(cx + 38, by - 18); ctx.lineTo(cx - 38, by - 18); ctx.closePath();
    const tg = ctx.createLinearGradient(cx - 46, 0, cx + 46, 0); tg.addColorStop(0, '#6a5a50'); tg.addColorStop(0.5, '#463a34'); tg.addColorStop(1, '#241c1a');
    ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#9a8a7a'; for (const x of [-36, -18, 0, 18, 36]) { ctx.beginPath(); ctx.arc(cx + x * 0.92, by - 52, 2, 0, Math.PI * 2); ctx.fill(); }
    // Wheels on the rail.
    for (const x of [-26, 26]) { ctx.beginPath(); ctx.arc(cx + x, by - 12, 10, 0, Math.PI * 2); ctx.fillStyle = '#2e2828'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.beginPath(); ctx.arc(cx + x, by - 12, 3, 0, Math.PI * 2); ctx.fillStyle = '#8a8a90'; ctx.fill(); }
  });

  make(scene, 'smeltIngots', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 28, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    softGlow(ctx, cx, 76, 30, 'rgba(255,110,40,0.45)');
    // Ingots in crossed layers: bottom still orange, top cooled.
    const bar = (x: number, y: number, w: number, hot: number) => {
      ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w / 2 - 4, y - 9); ctx.lineTo(x - w / 2 + 4, y - 9); ctx.closePath();
      const c = hot > 0.6 ? ['#ffb050', '#c8461a'] : hot > 0.3 ? ['#b8643a', '#6a3220'] : ['#7a7a82', '#3e3e46'];
      const g = ctx.createLinearGradient(0, y - 9, 0, y); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    };
    bar(cx - 14, 86, 26, 1); bar(cx + 14, 86, 26, 1);
    bar(cx, 76, 40, 0.5);
    bar(cx - 12, 66, 22, 0.1); bar(cx + 12, 66, 22, 0.1);
    bar(cx, 56, 30, 0);
  });

  // The Hoard's arena edge: a heap of tarnished coins and cups with a sword driven into it, and the bones of someone who
  // came for it, a dented shield across their ribs. paleLight is the cold shaft of light falling on them: a warm pool
  // would read as one of Old Vorhulm's gold circles.
  make(scene, 'hoardPile', 160, (ctx) => {
    const cx = 80, by = 138;
    ell(ctx, cx + 6, by + 4, 62, 12); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    let seed = 53; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // The sword, driven in behind the heap.
    ctx.save(); ctx.translate(cx + 18, by - 50); ctx.rotate(0.22);
    ctx.fillStyle = '#b8bcc8'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.lineTo(3, -64); ctx.lineTo(0, -70); ctx.lineTo(-3, -64); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#6a5030'; ctx.fillRect(-14, -70, 28, 6); ctx.strokeRect(-14, -70, 28, 6);
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(-3, -88, 6, 18); ctx.strokeRect(-3, -88, 6, 18);
    ctx.restore();
    // The mound.
    ctx.beginPath(); ctx.moveTo(cx - 62, by); ctx.quadraticCurveTo(cx - 30, by - 70, cx + 4, by - 66); ctx.quadraticCurveTo(cx + 40, by - 62, cx + 62, by); ctx.closePath();
    const g = ctx.createLinearGradient(0, by - 70, 0, by); g.addColorStop(0, '#c89a40'); g.addColorStop(0.6, '#8a6424'); g.addColorStop(1, '#4a3414');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // Coins, each a small ellipse, darker low down.
    ctx.save(); ctx.clip();
    for (let i = 0; i < 70; i++) {
      const x = cx - 58 + rnd() * 116, y = by - rnd() * 68;
      ell(ctx, x, y, 4, 2); ctx.fillStyle = y < by - 40 ? '#f0cc70' : '#b08838'; ctx.fill(); ctx.strokeStyle = 'rgba(40,24,8,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
    // A cup tipped on the slope and a few glints.
    ctx.beginPath(); ctx.moveTo(cx - 30, by - 40); ctx.lineTo(cx - 16, by - 46); ctx.lineTo(cx - 14, by - 34); ctx.lineTo(cx - 26, by - 30); ctx.closePath(); ctx.fillStyle = '#d8a848'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff6d0';
    for (const [x, y] of [[-8, -58], [24, -40], [-40, -22], [8, -30]]) { ctx.beginPath(); ctx.moveTo(cx + x, by + y - 4); ctx.lineTo(cx + x + 1.2, by + y); ctx.lineTo(cx + x, by + y + 4); ctx.lineTo(cx + x - 1.2, by + y); ctx.closePath(); ctx.fill(); }
  });

  make(scene, 'hoardBones', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 86, 30, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Ribs.
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const x = cx - 14 + k * 8;
      ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(x, 80); ctx.quadraticCurveTo(x - 8, 66, x + 2, 58); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#d8d0bc'; ctx.stroke();
    }
    ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(cx - 18, 80); ctx.lineTo(cx + 18, 80); ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#d8d0bc'; ctx.stroke();
    // The skull, rolled to one side.
    ell(ctx, cx - 26, 76, 9, 8); ctx.fillStyle = '#e0d8c4'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.arc(cx - 29, 75, 2, 0, Math.PI * 2); ctx.arc(cx - 23, 75, 2, 0, Math.PI * 2); ctx.fill();
    // The dented round shield across them.
    ell(ctx, cx + 14, 66, 16, 14, -0.3); const sg = ctx.createLinearGradient(cx, 52, cx + 28, 80); sg.addColorStop(0, '#7a8a9a'); sg.addColorStop(1, '#3a4450');
    ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ell(ctx, cx + 14, 66, 4, 4); ctx.fillStyle = '#a8b0b8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#2a3038'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + 4, 58); ctx.lineTo(cx + 10, 64); ctx.lineTo(cx + 8, 70); ctx.stroke();
  });

  // The Pressworks' arena edge: an idle stamping press (two steel columns, a crown and a raised ram over a die block),
  // and a stack of stamped plates under a caged work lamp. paleLight is the cold pool the lamps throw: a warm one would
  // read as a gold soak circle, which here means "stand in it".
  make(scene, 'pressFrame', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 6, by + 4, 58, 12); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    const steel = (x: number, y: number, w: number, h: number, c0: string, c1: string) => {
      const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
    };
    // Bed and die block.
    steel(cx - 54, by - 18, 108, 18, '#5a5a60', '#2e2e34');
    steel(cx - 28, by - 32, 56, 14, '#6a6458', '#3a362e');
    // Columns.
    steel(cx - 50, by - 118, 14, 100, '#7a7a84', '#3a3a42');
    steel(cx + 36, by - 118, 14, 100, '#7a7a84', '#3a3a42');
    // Crown with a gold-rimmed flywheel.
    steel(cx - 56, by - 132, 112, 20, '#6a6a72', '#2a2a30');
    ctx.beginPath(); ctx.arc(cx + 40, by - 132, 16, 0, Math.PI * 2); ctx.fillStyle = '#3a3a40'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#f0c66a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + 40, by - 132, 12, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.3; ctx.beginPath(); ctx.moveTo(cx + 40, by - 132); ctx.lineTo(cx + 40 + Math.cos(a) * 12, by - 132 + Math.sin(a) * 12); ctx.stroke(); }
    // The ram, raised, on its screw.
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, by - 112); ctx.lineTo(cx, by - 92); ctx.stroke();
    ctx.strokeStyle = '#8a8a90'; ctx.lineWidth = 3; ctx.stroke();
    steel(cx - 30, by - 92, 60, 22, '#8a8a92', '#44444c');
    // Hazard stripes on the ram's face.
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 30, by - 76, 60, 6); ctx.clip();
    for (let x = -34; x < 34; x += 8) { ctx.fillStyle = '#f0c66a'; ctx.beginPath(); ctx.moveTo(cx + x, by - 70); ctx.lineTo(cx + x + 4, by - 70); ctx.lineTo(cx + x + 10, by - 76); ctx.lineTo(cx + x + 6, by - 76); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // Oil streak down a column.
    ctx.strokeStyle = 'rgba(20,16,10,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 44, by - 110); ctx.lineTo(cx - 45, by - 60); ctx.stroke();
  });

  make(scene, 'pressStack', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 28, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // Stamped plates, each a little askew.
    for (let k = 0; k < 6; k++) {
      const y = 84 - k * 6, dx = (k % 2 ? 2 : -2) + (k === 4 ? 3 : 0);
      ctx.beginPath(); ctx.moveTo(cx - 26 + dx, y); ctx.lineTo(cx + 26 + dx, y); ctx.lineTo(cx + 22 + dx, y - 5); ctx.lineTo(cx - 22 + dx, y - 5); ctx.closePath();
      ctx.fillStyle = k % 2 ? '#6a6a72' : '#7e7e88'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    // The stamp on the top plate.
    ell(ctx, cx + 2, 52, 8, 2.5); ctx.strokeStyle = '#f0c66a'; ctx.lineWidth = 1.5; ctx.stroke();
    // A pole with a caged lamp.
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 30, 86); ctx.lineTo(cx + 30, 18); ctx.lineTo(cx + 20, 18); ctx.stroke();
    softGlow(ctx, cx + 20, 28, 18, 'rgba(225,235,255,0.6)');
    ctx.beginPath(); ctx.arc(cx + 20, 27, 6, 0, Math.PI * 2); ctx.fillStyle = '#f4f8ff'; ctx.fill();
    ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx + 20, 27, 7, 0, Math.PI * 2); ctx.stroke();
    for (const dx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(cx + 20 + dx, 20); ctx.lineTo(cx + 20 + dx, 34); ctx.stroke(); }
  });

  // The Wrackline's arena edge: the broken ribs of a wrecked hull hung with weed, and a tarred mooring post with a
  // lantern swinging from a hook. Their lamps throw warm coalLight pools: a teal pool here would read as the Ebb's water.
  make(scene, 'wrackWreck', 160, (ctx) => {
    const cx = 80, by = 138;
    ell(ctx, cx + 6, by + 4, 62, 12); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The keel, half sunk.
    ctx.beginPath(); ctx.moveTo(cx - 62, by - 2); ctx.quadraticCurveTo(cx, by + 8, cx + 60, by - 6); ctx.lineTo(cx + 58, by - 16); ctx.quadraticCurveTo(cx, by - 4, cx - 60, by - 12); ctx.closePath();
    ctx.fillStyle = '#4a3a2c'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // Ribs curving up, some snapped.
    ctx.lineCap = 'round';
    const ribs: [number, number, number][] = [[-46, 64, -0.35], [-26, 92, -0.2], [-6, 104, -0.05], [14, 70, 0.1], [34, 96, 0.25], [52, 52, 0.4]];
    for (const [x, h, lean] of ribs) {
      const x0 = cx + x, y0 = by - 8, x1 = x0 + lean * h + 14, y1 = y0 - h;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 - 10, y0 - h * 0.6, x1, y1);
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
      ctx.strokeStyle = '#6a5440'; ctx.lineWidth = 5; ctx.stroke();
      // Weed hanging off the tops.
      ctx.strokeStyle = 'rgba(70,130,100,0.85)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 2); ctx.quadraticCurveTo(x1 + 4, y1 + 14, x1 - 1, y1 + 24); ctx.stroke();
    }
    // A plank strake still nailed across the ribs.
    ctx.beginPath(); ctx.moveTo(cx - 50, by - 40); ctx.quadraticCurveTo(cx - 10, by - 52, cx + 30, by - 44); ctx.lineTo(cx + 30, by - 36); ctx.quadraticCurveTo(cx - 10, by - 44, cx - 50, by - 32); ctx.closePath();
    ctx.fillStyle = '#5a4634'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    // Wet sheen pooling at the foot.
    ell(ctx, cx - 10, by + 2, 40, 5); ctx.fillStyle = 'rgba(127,208,224,0.25)'; ctx.fill();
  });

  make(scene, 'wrackPost', 96, (ctx) => {
    const cx = 44;
    ell(ctx, cx + 6, 88, 20, 5); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The post: tarred timber with rope turns.
    ctx.fillStyle = '#3a2e26'; ctx.fillRect(cx - 7, 18, 14, 70); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(cx - 7, 18, 14, 70);
    ctx.strokeStyle = '#b8a07a'; ctx.lineWidth = 2;
    for (const y of [60, 65, 70]) { ctx.beginPath(); ctx.moveTo(cx - 7, y); ctx.lineTo(cx + 7, y + 2); ctx.stroke(); }
    // Barnacles near the foot.
    ctx.fillStyle = '#c8c0b0'; for (const [x, y] of [[-4, 80], [3, 83], [-1, 76], [5, 78]]) { ctx.beginPath(); ctx.arc(cx + x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
    // The hook arm and the lantern.
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + 6, 24); ctx.lineTo(cx + 26, 24); ctx.lineTo(cx + 26, 32); ctx.stroke();
    softGlow(ctx, cx + 26, 44, 20, 'rgba(255,200,120,0.55)');
    ctx.beginPath(); ctx.moveTo(cx + 20, 34); ctx.lineTo(cx + 32, 34); ctx.lineTo(cx + 30, 52); ctx.lineTo(cx + 22, 52); ctx.closePath();
    const lg = ctx.createLinearGradient(0, 34, 0, 52); lg.addColorStop(0, '#fff2c8'); lg.addColorStop(1, '#ffa040');
    ctx.fillStyle = lg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#2a2420'; ctx.fillRect(cx + 19, 31, 14, 4); ctx.fillRect(cx + 21, 52, 10, 3);
  });

  // The Crucible's arena edge: a great iron ladle tipped on its trunnion stand, pouring a thread of slag into a glowing
  // puddle, and a squat slag pot brimming with molten slag under a cracked crust. coalLight is the warm pool they throw.
  make(scene, 'crucibleLadle', 160, (ctx) => {
    const cx = 80, by = 140;
    ell(ctx, cx + 6, by + 4, 60, 12); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The puddle under the pour.
    softGlow(ctx, cx + 30, by - 4, 30, 'rgba(255,120,40,0.55)');
    ell(ctx, cx + 30, by - 4, 22, 6); const pg = ctx.createRadialGradient(cx + 30, by - 4, 1, cx + 30, by - 4, 22); pg.addColorStop(0, '#fff0b0'); pg.addColorStop(0.5, '#ff8a2a'); pg.addColorStop(1, '#7a1e08');
    ctx.fillStyle = pg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    // The stand: two iron legs and a cross beam.
    ctx.lineCap = 'round';
    for (const [x0, x1] of [[-44, -30], [-4, -14]]) { ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx + x0, by); ctx.lineTo(cx + x1, by - 70); ctx.stroke(); ctx.strokeStyle = '#4a4040'; ctx.lineWidth = 5; ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx - 40, by - 30); ctx.lineTo(cx - 8, by - 30); ctx.stroke(); ctx.strokeStyle = '#3a3232'; ctx.lineWidth = 4; ctx.stroke();
    // The ladle bowl, tipped toward the puddle.
    ctx.save(); ctx.translate(cx - 18, by - 74); ctx.rotate(0.42);
    ctx.beginPath(); ctx.moveTo(-34, -14); ctx.lineTo(34, -14); ctx.lineTo(28, 22); ctx.quadraticCurveTo(0, 34, -28, 22); ctx.closePath();
    const bg = ctx.createLinearGradient(-34, 0, 34, 0); bg.addColorStop(0, '#5a4a44'); bg.addColorStop(0.5, '#3a302e'); bg.addColorStop(1, '#1e1818');
    ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    // Bands and rivets.
    ctx.strokeStyle = '#1a1414'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-31, 4); ctx.lineTo(31, 4); ctx.stroke();
    ctx.fillStyle = '#8a7a70'; for (const x of [-22, -8, 8, 22]) { ctx.beginPath(); ctx.arc(x, 4, 2, 0, Math.PI * 2); ctx.fill(); }
    // The molten top and the lip it runs over.
    ell(ctx, 0, -14, 34, 8); const mg = ctx.createRadialGradient(4, -14, 2, 0, -14, 34); mg.addColorStop(0, '#fff2b0'); mg.addColorStop(0.45, '#ff8a2a'); mg.addColorStop(1, '#8a2408');
    ctx.save(); ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 14; ctx.fillStyle = mg; ctx.fill(); ctx.restore(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // Trunnion pin.
    ctx.beginPath(); ctx.arc(-34, 4, 6, 0, Math.PI * 2); ctx.fillStyle = '#4a4040'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
    // The pour: a thread of slag from the lip to the puddle.
    ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ff9a3a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx + 16, by - 84); ctx.quadraticCurveTo(cx + 30, by - 70, cx + 30, by - 6); ctx.stroke();
    ctx.strokeStyle = '#fff0b0'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  });

  make(scene, 'crucibleSlagPot', 96, (ctx) => {
    const cx = 48;
    ell(ctx, cx + 4, 88, 28, 6); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    // The pot: a squat iron bowl on a ring foot.
    ctx.beginPath(); ctx.moveTo(cx - 30, 46); ctx.lineTo(cx + 30, 46); ctx.quadraticCurveTo(cx + 30, 82, cx + 14, 86); ctx.lineTo(cx - 14, 86); ctx.quadraticCurveTo(cx - 30, 82, cx - 30, 46); ctx.closePath();
    const g = ctx.createLinearGradient(cx - 30, 0, cx + 30, 0); g.addColorStop(0, '#5a4a44'); g.addColorStop(0.45, '#3a302e'); g.addColorStop(1, '#1c1616');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    // Lugs either side.
    for (const dx of [-34, 34]) { ell(ctx, cx + dx, 54, 5, 7); ctx.fillStyle = '#3a3030'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); }
    // Slag brimming at the top, a cooled crust cracked open over the glow, and a drip down the side.
    softGlow(ctx, cx, 46, 30, 'rgba(255,120,40,0.5)');
    ell(ctx, cx, 46, 30, 8); const mg = ctx.createRadialGradient(cx, 46, 2, cx, 46, 30); mg.addColorStop(0, '#ffe08a'); mg.addColorStop(0.5, '#ff7a22'); mg.addColorStop(1, '#6a1806');
    ctx.fillStyle = mg; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(46,34,32,0.85)';
    for (const [x, y, rx, ry] of [[-14, -2, 9, 4], [6, 2, 11, 4], [18, -3, 6, 3], [-4, -5, 6, 2.5]]) { ell(ctx, cx + x, 46 + y, rx, ry); ctx.fill(); }
    ctx.restore();
    ell(ctx, cx, 46, 30, 8); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 6; ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 20, 51); ctx.quadraticCurveTo(cx + 24, 60, cx + 22, 68); ctx.stroke(); ctx.restore();
  });

  // Phase 12 W3: a cooling island in Grandmother Slag's Brimming: a raft of dark cooled slag, its crust plates split by
  // faintly glowing cracks, the edge still soft and hot. Drawn at 192 px for an 80 px island (a little edge overhang).
  make(scene, 'brimIsland', 192, (ctx, s) => {
    const c = s / 2, r = 84;
    let seed = 29; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // The soft hot edge, then the lumpy crust outline.
    softGlow(ctx, c, c, r + 10, 'rgba(255,110,40,0.55)');
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; const rr = r - 4 + Math.sin(a * 5 + 1) * 3 + Math.sin(a * 9) * 2; ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    ctx.closePath();
    const g = ctx.createRadialGradient(c - 18, c - 22, 6, c, c, r);
    g.addColorStop(0, '#4a403c'); g.addColorStop(0.6, '#2e2624'); g.addColorStop(1, '#1a1210');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    // Crust plates, lighter on top.
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * (r - 18), px = c + Math.cos(a) * d, py = c + Math.sin(a) * d;
      ell(ctx, px, py, 10 + rnd() * 14, 7 + rnd() * 9, rnd() * Math.PI);
      ctx.fillStyle = `rgba(${80 + Math.floor(rnd() * 30)},${66 + Math.floor(rnd() * 20)},${60 + Math.floor(rnd() * 16)},0.55)`; ctx.fill();
    }
    // Glowing cracks from the middle out to the edge.
    ctx.strokeStyle = '#ff7a2a'; ctx.shadowColor = '#ff5a12'; ctx.shadowBlur = 6; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 6; i++) {
      let a = (i / 6) * Math.PI * 2 + rnd() * 0.6, d = 10 + rnd() * 14;
      ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * d, c + Math.sin(a) * d);
      while (d < r) { d += 12 + rnd() * 10; a += (rnd() - 0.5) * 0.5; ctx.lineTo(c + Math.cos(a) * d, c + Math.sin(a) * d); }
      ctx.globalAlpha = 0.55 + rnd() * 0.3; ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    // Hot rim where the slag still laps the crust.
    ctx.strokeStyle = 'rgba(255,150,60,0.75)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(c, c, r - 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2; const rr = r - 4 + Math.sin(a * 5 + 1) * 3 + Math.sin(a * 9) * 2; ctx.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    ctx.closePath(); ctx.stroke();
  });

  // Phase 12 W3: Old Vorhulm's Banked Coals, a heap of coals glowing between the lumps (`coalBed`), and the same heap
  // smothered to grey ash (`coalAsh`), shown under a soak circle and left behind when a hero smothers it.
  for (const [key, hot] of [['coalBed', true], ['coalAsh', false]] as [string, boolean][]) {
    make(scene, key, 128, (ctx, s) => {
      const c = s / 2;
      let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      if (hot) softGlow(ctx, c, c, 60, 'rgba(255,120,40,0.6)');
      ell(ctx, c, c + 4, 50, 40); ctx.fillStyle = hot ? '#7a2408' : '#3a3634'; ctx.fill();
      if (hot) { const g = ctx.createRadialGradient(c, c, 4, c, c, 46); g.addColorStop(0, '#ffe08a'); g.addColorStop(0.5, '#ff8a2a'); g.addColorStop(1, 'rgba(160,40,8,0)'); ell(ctx, c, c + 2, 44, 34); ctx.fillStyle = g; ctx.fill(); }
      // The lumps, back to front, each a rough polygon with a lit top.
      const lumps: [number, number, number][] = [];
      for (let i = 0; i < 16; i++) { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 36; lumps.push([c + Math.cos(a) * d, c + Math.sin(a) * d * 0.78, 8 + rnd() * 6]); }
      lumps.sort((p, q) => p[1] - q[1]);
      for (const [x, y, r] of lumps) {
        ctx.beginPath();
        const n = 6 + Math.floor(rnd() * 3), a0 = rnd() * 6;
        for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2, rr = r * (0.75 + rnd() * 0.35); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
        ctx.closePath();
        const lg = ctx.createLinearGradient(x, y - r, x, y + r);
        if (hot) { lg.addColorStop(0, '#4a3430'); lg.addColorStop(1, '#1a0e0c'); } else { lg.addColorStop(0, '#8a8480'); lg.addColorStop(1, '#4a4644'); }
        ctx.fillStyle = lg; ctx.fill();
        ctx.strokeStyle = hot ? 'rgba(255,140,50,0.9)' : 'rgba(30,26,24,0.9)'; ctx.lineWidth = hot ? 2 : 1.5; ctx.stroke();
      }
      // A few lumps burning through, or white ash flecks once smothered.
      for (let i = 0; i < 7; i++) {
        const [x, y] = lumps[Math.floor(rnd() * lumps.length)];
        ctx.fillStyle = hot ? 'rgba(255,200,90,0.85)' : 'rgba(220,214,206,0.6)';
        ctx.beginPath(); ctx.arc(x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 4, hot ? 2.5 : 1.8, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  // Lava for the channel layout: a seamless 64 px tile of bright veins in a darker flow, scrolled along the strip.
  make(scene, 'lavaTile', 64, (ctx, s) => {
    ctx.fillStyle = '#b8320a'; ctx.fillRect(0, 0, s, s);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Crust plates, wrapped at the edges so the tile repeats.
    for (let i = 0; i < 9; i++) {
      const x = rnd() * s, y = rnd() * s, rx = 6 + rnd() * 9, ry = 4 + rnd() * 6;
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        ell(ctx, x + ox, y + oy, rx, ry, rnd() * 0.01); ctx.fillStyle = 'rgba(70,14,4,0.75)'; ctx.fill();
      }
    }
    // Bright veins.
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 5; i++) {
      const y = rnd() * s;
      ctx.beginPath();
      for (let x = -4; x <= s + 4; x += 8) ctx.lineTo(x, y + Math.sin((x / s) * Math.PI * 2 + i) * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });

  // Raid 4's Spent mark (B2): the same seal gone cold, grey ash with the crown stamp hollow and a crack across it,
  // over a hero who just passed the Decree on and can't take it back yet.
  make(scene, 'spentMark', 32, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 10.5 + (i % 2 ? 1.2 : 0);
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath();
    shade(ctx, '#9a948e', '#4a4644', c - 12, c + 12, 1.6);
    ctx.save();
    ctx.strokeStyle = '#2a2624'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(c - 5, c + 3); ctx.lineTo(c - 5, c - 2.5); ctx.lineTo(c - 2.4, c - 0.3); ctx.lineTo(c, c - 4.2);
    ctx.lineTo(c + 2.4, c - 0.3); ctx.lineTo(c + 5, c - 2.5); ctx.lineTo(c + 5, c + 3); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,26,24,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(c - 9, c - 6); ctx.lineTo(c - 3, c - 1); ctx.lineTo(c + 1, c + 2); ctx.lineTo(c + 8, c + 8); ctx.stroke();
    ctx.restore();
  });

  make(scene, 'aura', 128, (ctx, s) => glow(ctx, s, 'rgba(255,170,80,0.35)', 'rgba(255,90,30,0.10)', 0.02));

  // Ember Vein: a gatherable crystal cluster.
  sheet(scene, 'vein', 36, 1, (ctx, s) => {
    softGlow(ctx, s / 2, s - 8, 14, 'rgba(255,150,60,0.5)');
    const shard = (x: number, h: number, w: number, lean: number) => {
      ctx.beginPath();
      ctx.moveTo(x + lean, s - h);
      ctx.lineTo(x + w, s - 10);
      ctx.lineTo(x + w * 0.6, s - 4);
      ctx.lineTo(x - w * 0.6, s - 4);
      ctx.lineTo(x - w, s - 10);
      ctx.closePath();
      shade(ctx, '#fff1b8', '#a8381a', s - h, s - 4, 1.1);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(x + lean, s - h + 2); ctx.lineTo(x - w * 0.5, s - 10); ctx.lineTo(x - w * 0.15, s - 9); ctx.closePath();
      ctx.fill();
    };
    shard(s * 0.3, s * 0.5, 5, -2);
    shard(s * 0.7, s * 0.6, 5, 2);
    shard(s * 0.5, s * 0.88, 6.5, 0);
  });

  // Loot bag on the ground, white so it can be tinted by rarity.
  sheet(scene, 'loot', 24, 1, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c - 4, 6);
    ctx.quadraticCurveTo(c, 8.5, c + 4, 6);
    ctx.lineTo(c + 3, 9.5);
    ctx.quadraticCurveTo(s - 2, 13, c + 6, s - 2);
    ctx.lineTo(c - 6, s - 2);
    ctx.quadraticCurveTo(2, 13, c - 3, 9.5);
    ctx.closePath();
    shade(ctx, '#ffffff', '#9a9a9a', 6, s - 2, 1.3);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(c - 3.5, 9.5); ctx.lineTo(c + 3.5, 9.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ell(ctx, c - 2.5, 14, 1.6, 2.6, -0.4); ctx.fill();
  });

  make(scene, 'beam', 16, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // Player effects (warm palette).
  make(scene, 'orb', 34, (ctx, s) => glow(ctx, s, '#ffd27a', 'rgba(255,110,30,0.6)'));
  // Fire bolt: a bright head with a tapering tail, pointing right.
  const bolt = scene.textures.createCanvas('bolt', 64, 24);
  if (bolt && FLAT) {
    const ctx = bolt.getContext();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 8, 56, 8);
    bolt.refresh();
  } else if (bolt) {
    const ctx = bolt.getContext();
    const tail = ctx.createLinearGradient(0, 0, 52, 0);
    tail.addColorStop(0, 'rgba(255,80,20,0)');
    tail.addColorStop(0.6, 'rgba(255,130,40,0.55)');
    tail.addColorStop(1, 'rgba(255,220,130,0.95)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(2, 12); ctx.quadraticCurveTo(30, 5, 50, 5); ctx.lineTo(50, 19); ctx.quadraticCurveTo(30, 19, 2, 12);
    ctx.fill();
    const head = ctx.createRadialGradient(50, 12, 0, 50, 12, 12);
    head.addColorStop(0, '#ffffff');
    head.addColorStop(0.3, '#ffe39a');
    head.addColorStop(0.65, 'rgba(255,120,40,0.65)');
    head.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = head;
    ctx.fillRect(38, 0, 26, 24);
    bolt.refresh();
  }
  make(scene, 'ember', 32, (ctx, s) => glow(ctx, s, '#ffe3a1', 'rgba(255,120,40,0.7)', 0.2));
  make(scene, 'burn', 64, (ctx, s) => glow(ctx, s, 'rgba(255,150,60,0.55)', 'rgba(200,60,20,0.35)', 0.05));
  make(scene, 'blast', 64, (ctx, s) => glow(ctx, s, 'rgba(255,220,140,0.9)', 'rgba(255,100,30,0.5)', 0.1));
  make(scene, 'spark', 8, (ctx, s) => glow(ctx, s, '#ffcf70', 'rgba(255,100,30,0.6)', 0.3));
  // Impact star for hits.
  make(scene, 'hitstar', 32, (ctx, s) => {
    const c = s / 2;
    softGlow(ctx, c, c, c, 'rgba(255,220,150,0.8)');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? c * 0.95 : c * 0.2;
      ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
  });
  // Ash puff left behind by a kill (white, tinted per use).
  make(scene, 'puff', 48, (ctx, s) => {
    for (const [x, y, r] of [[24, 26, 14], [16, 22, 10], [32, 21, 11], [24, 16, 10]]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
  });
  // Shockwave ring.
  make(scene, 'ring', 128, (ctx, s) => {
    const c = s / 2;
    const g = ctx.createRadialGradient(c, c, c * 0.62, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  // XP: cool teal so it never blends with fire. A faceted crystal.
  make(scene, 'gem', 14, (ctx, s) => {
    const c = s / 2;
    ctx.beginPath();
    ctx.moveTo(c, 0.8); ctx.lineTo(s - 2, c - 1); ctx.lineTo(c, s - 0.8); ctx.lineTo(2, c - 1); ctx.closePath();
    ctx.fillStyle = '#2bb59a';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c, 0.8); ctx.lineTo(s - 2, c - 1); ctx.lineTo(c, c + 1); ctx.lineTo(2, c - 1); ctx.closePath();
    ctx.fillStyle = '#6ff5d6';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c, 0.8); ctx.lineTo(c, c + 1); ctx.lineTo(2, c - 1); ctx.closePath();
    ctx.fillStyle = '#d8fff4';
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(0,40,30,0.8)';
    ctx.beginPath();
    ctx.moveTo(c, 0.8); ctx.lineTo(s - 2, c - 1); ctx.lineTo(c, s - 0.8); ctx.lineTo(2, c - 1); ctx.closePath();
    ctx.stroke();
  });
}
