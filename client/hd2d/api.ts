/**
 * The 3D (HD-2D) look (Steve picked it 23 Nov 2026: "3d just looks so much better"), the default since then;
 * the 2D look stays as a battery-saving setting and the fallback (hd2dWanted).
 *
 * The 3D renderer and three.js are their own file, dist/hd2d.js, built by vite.hd2d.config.ts. The first page
 * load never fetches it: pressing Delve with the 3D look on shows a short loading screen while the browser fetches
 * ./hd2d.js, and then the run starts. If the file can't load, the run starts in the normal 2D look.
 *
 * This file is in the main bundle, so it stays tiny and imports nothing from three.js: only the types the
 * renderer and GameScene share.
 */
import type { World } from '../../sim/world';
import type { RoomSound } from '../audio/cues';

/** What GameScene hands the renderer each run. */
export interface Hd2dAdapter {
  world(): World;
  /** How far between the last two sim steps this frame is (0..1), as the 2D render lerps. */
  alpha(): number;
  /** The texture key the 2D scene draws enemy slot `i` with (GameScene.enemyTex). */
  enemyTex(i: number): string;
  /** Frame `n` of a 2D texture, cropped into its own canvas (null if the key is missing). */
  frame(key: string, n: number): HTMLCanvasElement | null;
  /** How many frames that texture's walk or idle cycle has. */
  frames(key: string): number;
  /** World units per texture pixel (GameScene BASE), so a foe stands at its 2D size. */
  texScale: number;
  /**
   * The floor bridge: the 2D scene's floor layer (every floor tell the 3D view doesn't draw yet: rafts, vents, the
   * Glarewell's light, coals, wave marks, boss tells), drawn top-down into a square canvas `span` world units across,
   * centred on (x, y) (on a Halls map it follows the hero), else (0, 0). The renderer lays it on its floor. `stamp` changes whenever the canvas was redrawn.
   */
  floor?(): { canvas: HTMLCanvasElement; span: number; stamp: number; x?: number; y?: number } | null;
  /** Phase 18 Halls: the texture key the 2D scene draws a foe of `kind` with, for sleeping packs (not in World.enemies yet). */
  kindTex?(kind: string): string;
  /** Phase 18 Halls: how much more than today's view the camera shows (1 = today's), for the room zoom. */
  zoom?(): number;
  /** Batch 16 step 5zzzzk: the foe the target frame shows (its enemy slot), or -1: scenery before it opens a window. */
  framedFoe?(): number;
  /** Batch 16 step 5zzzzv: the boss has fallen, so its last marks never land and aren't drawn (as in 2D). */
  bossFell?(): boolean;
  /** Run time (World.time) of the boss's last echoed cast (the 'echo' event, Phase 16 U1), or -Infinity for none. */
  echoAt?(): number;
  /** How far (world units) the camera looks past your hero this frame ({0, 0} when it doesn't): phones' boss framing. */
  focus?(): { x: number; y: number };
  /**
   * CP2 feel kit (client/feel.ts): enemy i's hit feel this frame, its push from the last hit (world units, drawn only)
   * and how white it flashes (0 to 1), or null when it has none.
   */
  hitFx?(i: number): { x: number; y: number; flash: number; /** The part of `x` its feet follow: its step aside from your hero. */ aside?: number } | null;
  /**
   * Batch 9 step 7: the telegraph colours as CSS hex (client/settings.ts palette(): standard, or the colour-blind
   * Okabe-Ito set). The view repaints its telegraph art when they change.
   */
  palette?(): { hit: string; soak: string; bloom: string };
  /**
   * Cold start fix 3c: whether the title's warm-up (prewarmHd2d) finished for this run's place and is still mounted, so
   * every program the run's first frame needs is built and held: the first frame then skips its whole-scene warm-up draw.
   */
  warmedAhead?(): boolean;
}

export interface Hd2dStats { calls: number; triangles: number; /** The shared renderer's live GPU geometries, textures and shader programs (it outlives runs: tools/soakcheck.cjs watches them grow). */ geometries: number; textures: number; programs: number; ms: number; fx: boolean; pixelRatio: number; /** Graphics: Light is drawing (from the mount or switched mid-run, lighten). */ light: boolean; /** Attacks your hero has started this run (the attack pose). */ attacks: number; /** Foe attacks (lunges) started this run. */ foeAttacks: number; /** Smears (blow crescents, muzzle bursts) drawn this frame. */ smears: number; /** Your hero's figure height on screen, CSS px. */ heroPx: number; /** The run's late shader warm-up (warmLater) is waiting to start or still building programs. */ warming: boolean }

export interface Hd2dView {
  /** Draws one frame from the world as it is now. `dt` is seconds since the last frame. */
  frame(dt: number): void;
  destroy(): void;
  stats(): Hd2dStats;
  /** Draw breakdown (shot tools only): first call hooks the scene, later calls give draws per object since the last call. */
  draws?(): { calls: number; list: { name: string; n: number }[] };
  /**
   * Where world point (x, y) on the floor shows on screen this frame, in CSS px from the 3D view's top left,
   * or null when it is behind the camera. For overlays drawn over the 3D view (the phone edge chevrons).
   */
  project(x: number, y: number): { x: number; y: number } | null;
  /** The art frame hero `i` was drawn with this frame, as 'bw:roll2' (tools/heromoves.cjs checks the moves show). */
  heroPose?(i: number): string;
  /**
   * Where the top of enemy i's drawn sprite shows on screen this frame (CSS px, as project), or null when it was not
   * drawn. The overlay hangs that foe's health and cast bar here, right over the sprite (QA 23 Nov: they floated high).
   */
  foeHead?(i: number): { x: number; y: number } | null;
  /** Half the widths, and half the heights, of your figure and foe slot i together as drawn last frame (floor units), or null when either wasn't: how far apart they must stand to clear each other (GameScene.standAside). */
  foeBeside?(i: number): { rx: number; ry: number } | null;
  /**
   * Where the name over hero i goes on screen this frame (just over the figure's head; CSS px, as project), or null when
   * the hero was not drawn. The overlay prints allies' names here (batch 15 step 11).
   */
  heroHead?(i: number): { x: number; y: number } | null;
  /**
   * What the room did since the last call that sound can follow (client/audio/cues.ts roomCues): drips landing,
   * forge chains at the end of a sway, and foe lunges starting. Drains the list.
   */
  sounds?(): RoomSound[];
  /** How tall your own hero's figure shows on screen this frame, CSS px (the camera rule, client/camera.ts). */
  heroPx?(): number;
  /** The live three.js scene and camera (check tools only: tools/bossroomcheck.cjs casts rays at the scenery). */
  inspect?(): { scene: unknown; camera: unknown; /** What stands over your figure this frame, in floor-plane units (tools/heroclear5zzzzzc.cjs). */ cover: unknown; /** Your own sprite (tools/heroalone5zzzzzr.cjs). */ hero?: unknown };
  /** CP2 feel kit: a kill at world (x, y) breaks into n clay shards that fly out and stay on the floor (r: the foe's radius). */
  shatter?(x: number, y: number, n: number, r: number): void;
  /** Batch 16 step 5zzzzz: a skill trick's own look (smears.ts TRICK_LOOKS), from the sim's 'trick' event (world units). */
  trick?(ev: { id: string; x: number; y: number; angle: number; r: number; echo?: true }): void;
  /**
   * Graphics: Light from now on (batch 3 step 7; Auto's drop, or Light picked mid-run): no bloom, tilt-shift or rim
   * light, shadows stop, fewer particles, 1x render scale. One way: the run stays Light; the next mounts with saver.
   */
  lighten?(): void;
  /**
   * Builds the shader programs of everything the view draws (off the main thread where the browser can), in pieces:
   * awaits `pause` between them (the title's warm-up waits for a quiet moment there, and stops if it rejects).
   * `pause(true)` comes before a piece that is one long block the view can't split (cold start fix 3e: the first frame's
   * build, the shadow pass): the warm-up may hold it back for a better moment (a new line on the wake screen).
   */
  prepare?(pause?: (long?: boolean) => Promise<void>): Promise<void>;
}

export interface Hd2dModule {
  /** `saver`: Graphics: Light (client/gfxauto.ts lightNow; the name is from its Battery saver days). */
  mount(host: HTMLElement, a: Hd2dAdapter, opts: { fx: boolean; saver: boolean }): Hd2dView;
  /**
   * Batch 13 step 6c: draws a world boss (by its server name) from the 3D look's own pixel set into a 2D canvas `px`
   * square, for the hub's world boss card. False for a name it doesn't know.
   */
  drawBossPortrait?(ctx: CanvasRenderingContext2D, px: number, name: string): boolean;
  /** The win screen's fallen boss and hero (renderer.ts standingFrame): a pixel set's standing frame, or null. */
  standingFrame?(key: string): HTMLCanvasElement | null;
  /** Batch 16 step 2: the shared renderer's live geometries, textures and programs (tools/soakcheck.cjs reads it in town). */
  memory?(): { geometries: number; textures: number; programs: number } | null;
}

const params = new URLSearchParams(location.search);
/** Whether this browser can make a WebGL context at all (asked once). Without one the 3D look can't run. */
let gl: boolean | undefined;
export function webglAvailable(): boolean {
  if (gl === undefined) {
    try {
      const c = document.createElement('canvas');
      gl = !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch {
      gl = false;
    }
  }
  return gl;
}

/**
 * The 3D look is the baseline (Steve, 23 Nov 2026: "You can ditch non 3d, that should be our baseline").
 * It is off only when the player picked the 2D look (Settings, saves battery), with ?hd2d=0 or ?flat=1, or when the browser has
 * no WebGL. ?hd2d=1 turns it on whatever the setting says. If hd2d.js fails to load, the run plays in 2D (loadHd2d).
 * `look` is the saved setting (settings.ts display.look), read from storage so this file stays free of imports.
 */
export function lookWanted(look: '3d' | '2d' = lookSetting()): boolean {
  // ?flat=1 is the QA debug view (client/flatart.ts): flat shapes in the 2D scene, never the 3D look.
  if (params.get('hd2d') === '0' || params.get('flat') === '1') return false;
  if (!webglAvailable()) return false;
  if (params.has('hd2d')) return true;
  return look === '3d';
}

/**
 * The look this page load uses, decided once: the game canvas is made see-through for the 3D look at boot
 * (client/main.ts) and can't change after, so a new choice in Settings applies when the page reloads.
 */
let decided: boolean | undefined;
export const hd2dWanted = (): boolean => (decided ??= lookWanted());

/** The saved look, read straight from storage (settings.ts owns it; this avoids importing it here). */
function lookSetting(): '3d' | '2d' {
  try {
    const v = JSON.parse(localStorage.getItem('horders.display.v1') ?? '{}') as { look?: string };
    return v.look === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}
/** ?hd2dfx=0 turns off bloom and tilt-shift (a cheaper frame, for comparing on phones). */
export const hd2dFx = (): boolean => params.get('hd2dfx') !== '0';

let mod: Hd2dModule | null = null;
let pending: Promise<Hd2dModule | null> | null = null;
/** Milliseconds the last load took, from Delve to the module being ready. */
export let hd2dLoadMs = 0;

/** Whether a 3D view has been mounted yet (the first mount compiles the shaders, behind the loading screen). */
let mounted = false;

export const hd2dMounted = (): boolean => mounted;

/** Hides the loading screen; GameScene calls it once the 3D view has drawn (or failed and fell back to 2D). */
export function hideHd2dLoading(): void {
  mounted = true;
  dropWarm();
  const screen = document.getElementById('hd2dLoad');
  if (screen) screen.hidden = true;
}

/** The renderer once it has loaded, or null (GameScene then draws in 2D as always). */
export const hd2dModule = (): Hd2dModule | null => mod;

let fetching: Promise<Hd2dModule | null> | null = null;
let waiting: ((m: Hd2dModule | null) => void)[] = [];
const tellLoaded = (m: Hd2dModule | null): void => { const w = waiting; waiting = []; w.forEach((f) => f(m)); };
/**
 * Calls `f` with the renderer once it has loaded (at once if it has), or with null if the load fails. It starts no
 * load of its own (the title's quiet prefetch or a Delve does), so the title's cold start is untouched.
 */
export function whenHd2dModule(f: (m: Hd2dModule | null) => void): void {
  if (mod) f(mod);
  else waiting.push(f);
}
const fetchModule = (): Promise<Hd2dModule | null> => {
  if (!fetching) {
    const url = new URL('hd2d.js', document.baseURI).href;
    fetching = (import(/* @vite-ignore */ url) as Promise<Hd2dModule>)
      .then((m) => { mod = m; tellLoaded(m); return m; })
      .catch((err: unknown) => { console.warn('HD-2D look failed to load, playing in 2D', err); fetching = null; tellLoaded(null); return null; });
  }
  return fetching;
};

/**
 * With the test on, starts fetching ./hd2d.js quietly once the title screen is up and the page has gone idle,
 * so the first Delve waits less. Never before: the title screen's load stays exactly as it is.
 */
export function prefetchHd2d(): void {
  if (!hd2dWanted() || mod) return;
  const go = () => { void fetchModule(); };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  setTimeout(() => (idle ? idle(go, { timeout: 3000 }) : go()), 1500);
}

/**
 * Batch 8 step 2a (cold start): the 3D view's first frame compiles every shader program the run draws with (3-4 s on
 * a software GPU, the biggest cost between Delve and play). So once the title is up and the 3D file has come in, a
 * stand-in view of the coming delve is mounted out of sight and builds them: while the player reads "Tap to wake."
 * and the Hearthkeeper's lines. It stays mounted (three.js frees a program once no material uses it) until the real
 * run's view has drawn, which finds every program already built, and is then freed.
 * Cold start fix 3a (17 Dec): the build ran as two long blocks (mount, then one hidden frame of 2.5 s at 4x CPU) that
 * held the wake screen's taps. Now the view builds in pieces (Hd2dView.prepare), each in its own quiet moment.
 * `make` gives the stand-in's world and adapter (client/prewarm3d.ts), and where to mount it.
 */
let warmView: Hd2dView | null = null;
let warmHost: HTMLElement | null = null;
/** The place (dungeon id) the stand-in view was built for. */
let warmPlace: string | null = null;
/** Whether the stand-in view finished building for `place` and still holds its programs (Hd2dAdapter.warmedAhead). */
export const hd2dWarmedFor = (place: string): boolean => !!warmView && hd2dWarmMs !== null && warmPlace === place;
/**
 * How the stand-in view's build went, for tools/coldstart.cjs; null until it is done. ms: `mount` (one block), `prepare`
 * (from the end of the mount to done, quiet moments included), `frame` (the longest piece after the mount), `pieces`.
 */
export let hd2dWarmMs: { mount: number; prepare: number; frame: number; pieces: number[] } | null = null;

/** A user-timing measure for the trace (tools/coldstart.cjs); old browsers without the options form skip it. */
function measure(name: string, start: number, duration: number): void {
  try { performance.measure(name, { start, duration }); } catch { /* only for the trace */ }
}

/**
 * Cold start fix 3e (17 Dec): the warm-up's three long blocks (the mount, the first frame's build, the shadow pass; 0.4-0.9 s
 * each at 4x CPU) can't be cut into pieces, and a tap on the wake screen that lands in one waits for its end. So while
 * the wake screen shows (`step` gives its step, null when it is not up), each long block after the mount waits until the
 * screen has moved on (a tap, or a line's own timer) since the last long block began: each then runs as a new line comes
 * up, while the player starts reading it, one per line, instead of wherever the quiet moments fell.
 */
export function prewarmHd2d(make: () => { parent: HTMLElement; adapter: Hd2dAdapter; saver: boolean; place: string; step?: () => string | null } | null): void {
  if (!hd2dWanted() || mounted || warmView) return;
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  const later = (fn: () => void) => (idle ? idle(fn, { timeout: 2000 }) : setTimeout(fn, 200));
  // A run that started first (a fast tap) builds its own; nothing to warm any more.
  const late = () => mounted || pending !== null;
  const go = () => {
    if (late() || warmView || !mod) return;
    const m = make();
    if (!m) return;
    const host = document.createElement('div');
    host.className = 'hd2d-warm';
    host.setAttribute('aria-hidden', 'true');
    // Tiny (a shader program doesn't depend on the size, and a software GPU's draw cost does), never seen, never in the way.
    host.style.cssText = 'position:absolute;left:0;top:0;width:32px;height:32px;visibility:hidden;pointer-events:none;z-index:-1;overflow:hidden';
    m.parent.appendChild(host);
    const t0 = performance.now();
    const fail = (err: unknown) => { console.warn('3D warm-up skipped', err); dropWarm(); host.remove(); };
    let v: Hd2dView;
    try {
      v = mod.mount(host, m.adapter, { fx: hd2dFx(), saver: m.saver });
    } catch (err) { fail(err); return; }
    const mountMs = Math.round(performance.now() - t0);
    measure('warm3d mount', t0, mountMs);
    warmView = v;
    warmHost = host;
    warmPlace = m.place;
    // Each piece starts in a quiet moment of its own; the time from a resume to the next pause is that piece's block.
    const pieces: number[] = [];
    const LATE = new Error('late');
    let from = performance.now();
    // Fix 3e: the wake screen's step when the last long block began (the mount's), and a wait for it to move on.
    const step = m.step ?? (() => null);
    let lastLong = step();
    const moved = () => new Promise<void>((ok) => {
      const look = () => { const now = step(); if (now === null || now !== lastLong || late()) ok(); else setTimeout(look, 50); };
      look();
    });
    const pause = (long = false) => {
      const ms = performance.now() - from;
      pieces.push(Math.round(ms));
      measure('warm3d piece', from, ms);
      return (long ? moved() : Promise.resolve()).then(() => new Promise<void>((ok, no) => later(() => {
        from = performance.now();
        // The run started (it builds what is left on its own first frame), or the stand-in was freed.
        if (late() || warmView !== v) no(LATE); else { if (long) lastLong = step(); ok(); }
      })));
    };
    const t1 = performance.now();
    // A piece already waits for the next quiet moment, so the mount's block and the first piece's don't run back to back.
    void pause().then(() => (v.prepare?.(pause) ?? Promise.resolve())).then(() => {
      const ms = performance.now() - from;
      pieces.push(Math.round(ms));
      measure('warm3d piece', from, ms);
      pieces.shift(); // the empty piece before the first pause
      hd2dWarmMs = { mount: mountMs, prepare: Math.round(performance.now() - t1), frame: Math.max(0, ...pieces), pieces };
    }, (err: unknown) => { if (err !== LATE) fail(err); });
  };
  void fetchModule().then((m) => { if (m) later(go); });
}

/** Frees the stand-in view (the real run's view now holds the shader programs). */
function dropWarm(): void {
  const v = warmView, host = warmHost;
  warmView = null; warmHost = null; warmPlace = null;
  try { v?.destroy(); } catch (err) { console.warn('3D warm-up free failed', err); }
  host?.remove();
}

/**
 * Loads ./hd2d.js once (or finishes the quiet prefetch), showing the loading screen while it comes in. Resolves to the module, or to null
 * if it fails (the screen says so for a moment, and the run goes ahead in 2D).
 */
export function loadHd2d(dungeon?: string): Promise<Hd2dModule | null> {
  if (mounted) return Promise.resolve(mod);
  if (pending) return pending;
  const screen = document.getElementById('hd2dLoad');
  // Names the dungeon being entered ("Entering the Kiln Depths"): a fixed raid name read as the wrong dungeon.
  const title = screen?.querySelector('.hl-title');
  if (title) title.textContent = dungeon ? `Entering ${dungeon.replace(/^The /, 'the ')}` : 'Entering the depths';
  const t0 = performance.now();
  if (screen) { screen.hidden = false; screen.classList.remove('failed'); }
  pending = fetchModule()
    .then(async (m) => {
      hd2dLoadMs = Math.round(performance.now() - t0);
      if (!m && screen) { screen.classList.add('failed'); await new Promise((r) => setTimeout(r, 1200)); screen.hidden = true; }
      // Two frames so the screen has painted before the run's first frame builds the room and compiles its shaders
      // (that blocks for a moment); GameScene hides the screen once the 3D view has drawn (hideHd2dLoading).
      if (m) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      pending = null;
      return m;
    });
  return pending;
}
