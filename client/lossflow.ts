/**
 * The loss screen, hand-crafted UI step 2 (batch 17 step 4, docs/design/roadmap.md): the win screen's hand (its pixel
 * fonts, hand-drawn letters and icons, shaped plates) for a lost delve. One screen, nothing to tap through:
 *
 *  1. The picture is what felled you: the foe (or the boss, or the fire or water) standing over your fallen hero, with
 *     YOU FELL in hand-drawn letters.
 *  2. What felled you in words. What to do about it is the player's to work out (docs/design/mystery.md); the last lesson
 *     line waits behind More.
 *  3. What you kept: the lines client/endbrief.ts chose, then embers, XP and pieces, each with its own pixel icon.
 *  4. One big Delve again, with Back to town, Try tier N (when it is offered) and More about this delve under it.
 *
 * It lies over the end screen like client/winflow.ts does: every button presses the end screen's own, so their rules
 * stay in one place, and More lifts this layer off. It chooses no words of its own beyond the kept
 * embers, XP and pieces: Hud.showEnd hands it what the end screen says.
 *
 * The same layer draws the small end screens (batch 17 steps 6c and 6d, words in client/endcards.ts): the opening's lost
 * and won fights, a Boss Rush and the Deeper Door's room. A won one is in gold: your hero standing before the broken boss, or
 * beside the piece the room gave.
 */
import './lossflow.css';
import { ART_W, C, GOLD, ICONS, IPAL, P, cooled, drawIcon, drawWord, drawWordDrop, opaqueBox, rampOf, reduced, rng, setShakeOff, wordWidth, type Ctx } from './winflow';
import { ground, Shaft } from './chestart';

/** The figures, from main.ts. */
export interface LossArt {
  /** The foe that felled you, standing; null when a hazard did (then the hazard itself is drawn). */
  foe?: HTMLCanvasElement | null;
  /** Your hero's fallen frame, or the standing one with `lay` to turn it on its side. */
  heroArt?: HTMLCanvasElement | null;
  lay?: boolean;
  /** The rest of a party that all fell, each one's fallen frame, best three first. */
  others?: HTMLCanvasElement[];
  /** Screen shake Off in Settings: as still as reduced motion. */
  still?: boolean;
}

export interface LossFlowInput extends LossArt {
  /** The end screen's title and headline ("You fell", "You fell in fight 2 of 3."; a party's: downline.ts lossTitle). */
  title: string;
  sub: string;
  /** "Felled by Ground Pound (Morrowfang)", when the headline doesn't already name the foe. */
  blow?: string;
  /** What a tap on that line says the thing was (sim/mastery.ts felledWhat), or ''. */
  blowTip?: string;
  /** endbrief.ts's lines, the blow among them, most important first. */
  lines: string[];
  embers: number;
  /** "2 pieces, 1 better than yours", or '' with none. */
  pieces: string;
  /** How many pieces the Wear button puts on. */
  better: number;
  xp?: { level: number; gained: number; share: number };
  /** Player.lastHurtBy: which hazard to draw when there is no foe. */
  cause?: string;
}

export interface LossRow {
  /** Its icon (LOSS_ICONS), or `num` for a boss's place in a Rush. */
  icon?: string;
  num?: number;
  text: string;
  /** The row's number, at its right end. */
  value?: string;
  tone?: 'new' | 'felled' | 'stopped' | 'unseen';
  /** An item's name wears its rarity's colour. */
  color?: string;
  /** May give way on a short phone. */
  spare?: boolean;
}

/** What the screen says: the drawn word, `head` over the big `lead`, the plate's meter and rows, and a line of voice. */
export interface LossView {
  word: string[]; head: string; lead: string; rows: LossRow[];
  meter?: { name: string; text: string; share: number };
  voice?: string;
}

/** Everything one showing needs: the words, the figures, and which ways on it has. */
export interface EndCard extends LossArt {
  title: string;
  view: LossView;
  /** What the prize does for you, under its kind (a won deep room's best piece). Never fight advice. */
  tip?: string;
  tipHead?: string;
  better?: number;
  /** The row that gives way to the Wear button on a phone on its side. */
  pieces?: string;
  xp?: LossFlowInput['xp'];
  cause?: string;
  /** Won: gold letters, your hero on their feet, the foe broken (cooled dark). */
  won?: boolean;
  /** The piece a won room gave: its picture (winflow.ts ICONS) and its rarity's colour, which its name wears too. */
  prize?: { icon: string; color: string };
  /** The button that lifts this layer off the end screen; false when that screen says nothing more. */
  more?: string | false;
  /** False leaves the one big button alone (the opening has no town to go back to yet). */
  back?: boolean;
}

/** Icons for the kept lines, one character a pixel, drawn by hand on their own grid (winflow.ts IPAL's colours). */
export const LOSS_ICONS: Record<string, string[]> = {
  flame: ['....k.....', '...kok....', '...kork...', '..korrk.k.', '..koyrkkok', '.koyyorkok', '.koyyyorrk', 'kroyyyyork', 'kroyyyyork', 'kroyYyyrk.', '.krooyork.', '..kkkkkk..'],
  key: ['..kkkk....', '.kssggk...', 'ksgkkggk..', 'kgk..kgk..', 'kggkkgdk..', '.kggddk...', '..kgdk....', '..kgdkkk..', '..kgdggdk.', '..kgdkkk..', '..kgdggk..', '...kkkk...'],
  up: ['....kk....', '...ksgk...', '..ksggdk..', '.ksggggdk.', 'ksggggggdk', 'kkkkggdkkk', '...kgdk...', '...kgdk...', '...kkkk...', '...kgdk...', '...kddk...', '....kk....'],
  anvil: ['..........', 'kkkkkkkkkk', 'kBBBBBBBbk', 'kkbbbbbbik', '..kbbbbik.', '...kbbik..', '...kbbik..', '..kbbbiik.', '.kBbbbbiik', '.kbbiiiiik', '.kkkkkkkkk', '..........'],
  flag: ['.kk.......', 'kwkkkk....', 'kwkrrokkk.', 'kwkrroorok', 'kwkrroorok', 'kwkrrkkrok', 'kwkkk..kkk', 'kwk.......', 'kwk.......', 'kwk.......', 'kwk.......', '.k........'],
  medal: ['.kk....kk.', 'krrk..krrk', '.krrkkrrk.', '..krrrrk..', '...kkkk...', '..kssggk..', '.ksggggdk.', '.kggYYgdk.', '.kggYYgdk.', '.kgggggdk.', '..kgdddk..', '...kkkk...'],
  spark: ['....kk....', '....kYk...', '...kyyk...', 'kkkkyykkkk', '.kYyyyyyk.', '..kyYYyk..', '..kyYYok..', '.kyyyyook.', '.kyokkook.', 'kyok..kook', 'kkk....kkk', '..........'],
  piece: ['.kkk..kkk.', 'kBBbkkBbdk', 'kBbbbbbbdk', 'kBbbbbbbdk', '.kbbggbdk.', '.kBbgdbdk.', '.kBbbbbdk.', '.kBbbbbdk.', '..kBbbdk..', '..kBbbdk..', '..kkkkkk..', '..........'],
  swords: ['kk......kk', 'kBk....kbk', '.kBk..kbk.', '..kBkkbk..', '...kBbk...', '...kbBk...', '..kbkkBk..', '.gbk..kBg.', '.kgk..kgk.', 'kgkg..gkgk', 'kk......kk', '..........'],
};

/** The icon a line of endbrief.ts gets, from its own words. */
export function lineIcon(line: string): string {
  if (/\bKey\b/.test(line)) return 'key';
  if (/^Level \d/.test(line)) return 'up';
  if (/^Your share/.test(line)) return 'swords';
  if (/^Grit/.test(line)) return 'anvil';
  if (/closest try|best/i.test(line)) return 'flag';
  if (/^Deed/.test(line)) return 'medal';
  if (/ember/i.test(line)) return 'flame';
  if (/iLvl|rank|better roll|loot/.test(line)) return 'piece';
  return 'spark';
}

/** Lines past this many (the blow counted) give way on a short phone, as they always did (endbrief.ts END_BRIEF_LINES). */
const KEEP_LINES = 2;

/**
 * What the screen says: `head` over the big `lead` (what felled you), then the kept rows. Every line of endbrief.ts is
 * there once; the embers and the pieces always are, since they are what a loss keeps.
 */
export function lossView(i: LossFlowInput): LossView {
  // The Foundry's "The Tide took you" (or "you all") is too wide for one line of the drawn letters.
  const up = i.title.toUpperCase();
  const word = up.startsWith('THE TIDE ') ? ['THE TIDE', up.slice(9)] : [up];
  const rows: LossRow[] = [];
  i.lines.forEach((l, k) => { if (l !== i.blow) rows.push({ icon: lineIcon(l), text: l, spare: k >= KEEP_LINES }); });
  if (i.embers) {
    const text = `Kept ${i.embers} ${i.embers === 1 ? 'ember' : 'embers'} for the Forge`;
    const said = rows.find((r) => r.text === text);
    if (said) said.spare = false;
    else rows.push({ icon: 'flame', text });
  }
  if (i.pieces) rows.push({ icon: 'piece', text: i.pieces });
  return { word, head: i.blow ? i.sub : '', lead: i.blow ?? i.sub, rows };
}

/** The floor's row on the drawing grid, the rows under it for one line of letters, and what a second line adds. */
const FLOOR = 104;
const UNDER = 24;
const LINE_H = 13;
/** The grid's width behind a small foe, so a Hound fills the picture as a boss does. */
const NEAR_W = 104;
/** The fall: the blow lands (ms), then the hero is down. */
const HIT_MS = 260;
/** The smallest art scale on a phone held upright before spare rows give way. */
const MIN_K = 1.3;
const RED = rampOf('#e0502a');

/** A figure cut to its drawn pixels, at most `maxW` x `maxH` (whole-pixel steps down), laid on its back if asked. */
function figure(src: HTMLCanvasElement, maxW: number, maxH: number, how: { lay?: boolean } = {}): HTMLCanvasElement {
  const b = opaqueBox(src);
  const [bw, bh] = how.lay ? [b.h, b.w] : [b.w, b.h];
  let k = 1;
  while (bw / k > maxW || bh / k > maxH) k++;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bw / k)); c.height = Math.max(1, Math.round(bh / k));
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  if (how.lay) { g.translate(0, c.height); g.rotate(-Math.PI / 2); g.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, c.height, c.width); }
  else g.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
  return c;
}

/** A figure lying further back: the same pixels, darker. */
function shaded(c: HTMLCanvasElement): HTMLCanvasElement {
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(20, 12, 14, 0.35)';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function icon(name: string): HTMLCanvasElement {
  const rows = LOSS_ICONS[name] ?? LOSS_ICONS.spark;
  const cv = document.createElement('canvas');
  cv.width = 10; cv.height = 12;
  cv.className = 'lf-icon';
  cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d')!;
  rows.forEach((r, j) => [...r].forEach((ch, x) => { if (IPAL[ch]) P(g, x, j, 1, 1, IPAL[ch]); }));
  return cv;
}

function make(tag: string, text: string, cls = ''): HTMLElement {
  return Object.assign(document.createElement(tag), { textContent: text, className: cls });
}

/** A name, a number and a bar under them (`share` 0 to 1). */
function bar(cls: string, name: string, text: string, share: number): HTMLElement {
  const d = make('div', '', cls), i = document.createElement('i');
  i.style.setProperty('--w', `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`);
  d.append(make('span', name), make('b', text), i);
  return d;
}

class LossFlow {
  private root: HTMLElement;
  private cv: HTMLCanvasElement;
  private ctx: Ctx;
  private raf = 0;
  private t0 = 0;
  private input: EndCard | null = null;
  private word: string[] = [];
  private down: HTMLCanvasElement | null = null;
  private others: HTMLCanvasElement[] = [];
  private foe: HTMLCanvasElement | null = null;
  private prize: HTMLCanvasElement | null = null;
  private shaft = new Shaft();
  /** The first row of the grid the canvas shows: a low scene drops the empty air over it. */
  private top = 0;
  private watch: MutationObserver | null = null;
  private feet: MutationObserver | null = null;

  constructor() {
    const root = document.createElement('div');
    root.id = 'lossflow';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.innerHTML = `
      <div class="lf-stage"><canvas class="lf-art" width="${ART_W}" height="${FLOOR + UNDER}" aria-hidden="true"></canvas></div>
      <div class="lf-body">
        <p class="lf-head"></p><p class="lf-lead"></p>
        <p class="lf-tip"><b></b><span></span></p>
        <div class="lf-kept"></div>
        <p class="lf-voice"></p>
        <button type="button" class="lf-wear" data-sfx="equip" hidden></button>
        <div class="lf-after">
          <button type="button" class="lf-go" data-sfx="confirm">Delve again</button>
          <div class="lf-row"><button type="button" class="lf-back" data-sfx="back">Back to town</button><button type="button" class="lf-lower" data-sfx="confirm" hidden></button><button type="button" class="lf-more">More about this delve</button></div>
        </div>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    this.cv = root.querySelector('.lf-art')!;
    this.ctx = this.cv.getContext('2d')!;
    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.lf-go')) this.press('#againBtn');
      else if (t.closest('.lf-back')) this.press('#menuBtn');
      else if (t.closest('.lf-lower')) this.press('#lowerBtn');
      else if (t.closest('.lf-more')) this.close(true);
      else if (t.closest('.lf-wear')) this.wear();
    });
    addEventListener('resize', () => { if (!this.root.hidden) this.fit(); });
    // The pixel fonts change the words' height when they arrive: fit again then.
    document.fonts?.addEventListener?.('loadingdone', () => { if (!this.root.hidden) this.fit(); });
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T { return this.root.querySelector<T>(sel)!; }

  private press(sel: string): void {
    const b = document.querySelector<HTMLButtonElement>(sel);
    if (!b || b.disabled) return;
    this.close();
    b.click();
  }

  private wear(): void {
    document.querySelector<HTMLButtonElement>('#rewards .eqUp')?.click();
    this.worn();
  }

  private worn(): void {
    const b = this.q<HTMLButtonElement>('.lf-wear');
    b.disabled = true;
    b.textContent = (this.input?.better ?? 1) > 1 ? 'Wearing them now' : 'Wearing it now';
  }

  /** More about this delve lifted this layer: Show less puts it back (reopen). */
  private lifted = false;

  /** Batch 16 step 5zzzzf: Show less comes back here when More was tapped here, as on the win screen (winflow.ts reopen). */
  reopen(): boolean {
    const end = document.getElementById('end');
    if (!this.lifted || !end || end.hidden || !this.input) return false;
    this.lifted = false;
    this.cover(end);
    this.names();
    if (!this.q('.lf-wear').hidden && !document.querySelector('#rewards .eqUp:not(:disabled)')) this.worn();
    this.root.hidden = false;
    this.fit();
    this.raf = requestAnimationFrame((n) => this.frame(n));
    this.q('.lf-more').focus({ preventScroll: true });
    return true;
  }

  show(input: EndCard): void {
    this.lifted = false;
    this.input = input;
    setShakeOff(!!input.still);
    const v = input.view, won = !!input.won;
    this.foe = input.foe ? figure(won ? cooled(input.foe) : input.foe, 104, 124) : null;
    this.down = input.heroArt ? figure(input.heroArt, won ? 40 : 84, won ? 56 : 50, { lay: input.lay }) : null;
    // Batch 16 step 5zzzzzp (six picture testers: "You all fell" over one fallen hero): the others lie behind, in shadow.
    this.others = won ? [] : (input.others ?? []).slice(0, 3).map((o) => shaded(figure(o, 60, 34)));
    this.prize = null;
    if (input.prize) {
      const g = ICONS[input.prize.icon] ? input.prize.icon : 'ring', c = document.createElement('canvas');
      c.width = ICONS[g][0].length; c.height = ICONS[g].length;
      drawIcon(c.getContext('2d')!, g, 0, 0);
      this.prize = c;
    }
    this.word = v.word;
    const near = this.foe ? this.foe.width + Math.min(40, this.down?.width ?? 0) <= NEAR_W - 8 && this.foe.height <= 72 : won;
    this.cv.width = near && Math.max(...v.word.map(wordWidth)) <= NEAR_W - 6 ? NEAR_W : ART_W;
    this.top = FLOOR - Math.max(this.foe?.height ?? 62, this.down?.height ?? 0) - 12;
    this.cv.height = FLOOR - this.top + UNDER + LINE_H * (v.word.length - 1);
    this.ctx.imageSmoothingEnabled = false;
    this.root.setAttribute('aria-label', input.title);
    this.root.classList.toggle('won', won);
    this.root.style.setProperty('--rc', input.prize?.color ?? '');
    this.q('.lf-head').textContent = v.head;
    this.q('.lf-lead').textContent = v.lead;
    const what = (input as Partial<LossFlowInput>).blowTip;
    if (what) this.q('.lf-lead').setAttribute('data-tip', what);
    else this.q('.lf-lead').removeAttribute('data-tip');
    this.q('.lf-tip').hidden = !input.tip;
    this.q('.lf-tip b').textContent = input.tipHead ?? '';
    this.q('.lf-tip span').textContent = input.tip ?? '';
    this.q('.lf-voice').textContent = v.voice ?? '';
    const kept = this.q('.lf-kept');
    kept.replaceChildren(...v.rows.map((r) => {
      const d = document.createElement('div');
      d.className = `lf-line${r.spare ? ' spare' : ''}${r.text === input.pieces ? ' pieces' : ''}${r.tone ? ` ${r.tone}` : ''}`;
      d.append(r.num ? make('b', String(r.num), 'lf-num') : icon(r.icon ?? 'spark'), make('span', r.text));
      if (r.color) (d.children[1] as HTMLElement).style.color = r.color;
      if (r.value) d.append(make('em', r.value));
      return d;
    }));
    if (v.meter) kept.prepend(bar('lf-xp lf-foe', v.meter.name, v.meter.text, v.meter.share));
    if (input.xp) kept.append(bar('lf-xp', `Hero level ${input.xp.level}`, `+${input.xp.gained.toLocaleString()} XP`, input.xp.share));
    kept.hidden = !kept.childElementCount;
    const wear = this.q<HTMLButtonElement>('.lf-wear');
    wear.hidden = !input.better || !document.querySelector('#rewards .eqUp');
    wear.disabled = false;
    wear.textContent = input.better === 1 ? 'Wear the better piece' : `Wear all ${input.better} better pieces`;

    this.q('.lf-back').hidden = input.back === false;
    this.q('.lf-more').hidden = input.more === false;

    this.cover(document.getElementById('end')!);
    this.names();
    this.root.classList.toggle('still', reduced());
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.t0 = performance.now();
    this.fit();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((n) => this.frame(n));
    this.root.tabIndex = -1;
    this.root.focus({ preventScroll: true });
  }

  /** Lays this layer over the end screen, and keeps up with it. */
  private cover(end: HTMLElement): void {
    this.watch?.disconnect();
    this.feet?.disconnect();
    end.classList.add('flowing');
    document.body.classList.add('lf-on');
    // Whatever leaves the end screen (Delve again, Back to town, Android's back) takes this layer with it.
    this.watch = new MutationObserver(() => { if (end.hidden) this.close(); });
    this.watch.observe(end, { attributes: true, attributeFilter: ['hidden'] });
    // main.ts names the end screen's buttons after Hud.showEnd ("Key +12 again", "Try tier 3", "Waiting for the host"),
    // and a co-op host can change them later: this screen's say the same at all times.
    this.feet = new MutationObserver(() => { this.names(); this.fit(); });
    this.feet.observe(end.querySelector('.end-foot')!, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
  }

  private names(): void {
    for (const [mine, its] of [['.lf-go', 'againBtn'], ['.lf-lower', 'lowerBtn'], ['.lf-back', 'menuBtn']]) {
      const a = this.q<HTMLButtonElement>(mine), b = document.getElementById(its) as HTMLButtonElement;
      a.textContent = b.textContent!.trim();
      a.disabled = b.disabled;
      if (mine === '.lf-lower') a.hidden = b.hidden;
    }
    // Three ways on share a 320 px row, so More goes short then (its full name stays for screen readers).
    const more = this.q('.lf-more');
    if (this.input?.more) { more.textContent = this.input.more; more.setAttribute('aria-label', this.input.more); return; }
    more.textContent = this.q('.lf-lower').hidden ? 'More about this delve' : 'See more';
    more.setAttribute('aria-label', 'See more about this delve');
  }

  /** Lifts this layer off the end screen; `expand` opens that at its whole length (More about this delve). */
  close(expand = false): void {
    this.lifted = expand && !this.root.hidden;
    if (this.root.hidden) return;
    this.root.hidden = true;
    cancelAnimationFrame(this.raf);
    this.watch?.disconnect();
    this.feet?.disconnect();
    const end = document.getElementById('end');
    end?.classList.remove('flowing');
    document.body.classList.remove('lf-on');
    if (expand && end && !end.hidden && !end.classList.contains('more')) document.getElementById('endMore')?.click();
  }

  /**
   * Fills the screen without a scroll: the words keep their size and the art takes what is left. When that would make
   * the art a stamp, the spare rows go, last first, then the XP bar; on its side, a phone with a better piece to wear
   * also leaves out the headline and the pieces' row (the Wear button says it). All of it stays behind More.
   */
  private fit(): void {
    const W = innerWidth, H = innerHeight, tall = this.cv.height, wide = this.cv.width;
    const landscape = W > H && H <= 500;
    const body = this.q('.lf-body');
    const cs = getComputedStyle(this.root);
    const inner = this.root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const spare = [...this.root.querySelectorAll<HTMLElement>('.lf-line.spare')];
    for (const r of spare) r.hidden = false;
    const room = () => { body.style.flex = 'none'; const n = inner - body.offsetHeight - 2; body.style.flex = ''; return n; };
    const over = () => room() < (landscape ? 0 : MIN_K * tall);
    this.root.classList.remove('tight', 'tighter');
    while (spare.length && over()) spare.pop()!.hidden = true;
    if (over()) this.root.classList.add('tight');
    if (landscape && over()) this.root.classList.add('tighter');
    let k = Math.min(W / wide, (H * (H <= W ? 0.62 : 0.46)) / tall);
    if (landscape) k = Math.min((W * 0.42) / wide, inner / tall);
    else k = Math.min(k, room() / tall);
    k = Math.max(0.75, k);
    this.cv.style.width = `${Math.floor(wide * k)}px`;
    this.cv.style.height = `${Math.floor(tall * k)}px`;
  }

  private frame(now: number): void {
    if (this.root.hidden) return;
    this.draw(now - this.t0);
    // Still: one drawing is the whole picture.
    if (!reduced()) this.raf = requestAnimationFrame((n) => this.frame(n));
  }

  private draw(t: number): void {
    const c = this.ctx, i = this.input!, W = this.cv.width, foe = this.foe, down = this.down;
    const still = reduced();
    const u = still ? 9999 : t;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, this.cv.height);
    // Drawn on the whole grid; the canvas shows it from row `top` down.
    c.setTransform(1, 0, 0, 1, 0, -this.top);
    ground(c, W, FLOOR, i.won ? C.gold2 : /water|Tide|Frozen/.test(i.cause ?? '') && !foe ? C.glaze2 : C.ember);
    if (i.won) { this.drawWon(c, W, t, still); return; }
    const water = /water|Tide|Frozen/.test(i.cause ?? '');
    // Your hero lies in front, to the right of a foe (over its feet when both are long), or in the middle of a hazard.
    const hw = down?.width ?? 0;
    const hx = foe ? Math.round(Math.min(W - 4 - hw, W * 0.76 - hw / 2)) : Math.round((W - hw) / 2);
    if (foe) {
      // It steps in with the blow and stays, breathing.
      const step = u < 140 ? Math.round(10 * (1 - u / 140)) : 0;
      const breath = still || u < 700 ? 0 : Math.round(0.5 + 0.5 * Math.sin((u - 700) / 420));
      const fx = Math.max(4, Math.min(Math.round(W * 0.36 - foe.width / 2), hx + 8 - foe.width));
      c.drawImage(foe, fx - step, FLOOR + 1 - foe.height - breath);
    } else this.hazard(c, W, u, water, false);
    // Embers (or drops) hanging in the air.
    const r = rng(3 + (still ? 0 : Math.floor(t / 140)));
    for (let k = 0; k < 10; k++) P(c, 8 + Math.floor(r() * (W - 16)), FLOOR - 4 - Math.floor(r() * (FLOOR - this.top - 6)), 1, 1, water ? (r() < 0.5 ? C.glaze2 : C.glaze) : r() < 0.5 ? C.ember2 : C.ember);
    // Behind you, a step up the floor each, spread over its width; they were down first, so they don't drop in.
    this.others.forEach((o, k) => c.drawImage(o, Math.round((W - o.width - 4) * [0, 1, 0.5][k]) + 2, FLOOR - [2, 2, 9][k] - o.height));
    if (down) c.drawImage(down, hx, (foe ? FLOOR + 5 : water ? FLOOR - 2 : FLOOR + 1) - down.height - (u < HIT_MS ? Math.round(12 * (1 - u / HIT_MS)) : 0));
    if (!foe) this.hazard(c, W, u, water, true);
    if (!still && u >= HIT_MS && u < HIT_MS + 380) {
      // Dust where the hero landed.
      const d = u - HIT_MS, R = rng(31);
      for (let k = 0; k < 10; k++) {
        const v = 0.03 + R() * 0.05, up = Math.round(R() * 5 + d / 110), out = 14 + d * v;
        if (R() < 1 - d / 380) P(c, Math.round(hx + hw / 2 + (k % 2 ? out : -out)), FLOOR + 3 - up, 1, 1, C.ash3);
      }
    }
    this.word.forEach((s, k) => {
      const y = FLOOR + 9 + LINE_H * k;
      if (still) drawWord(c, s, W / 2, y, RED);
      else drawWordDrop(c, s, W / 2, y, u - HIT_MS + 80 - k * 160, RED);
    });
  }

  /** Won: the broken boss behind your hero, or the room's piece hanging in its own light beside them. */
  private drawWon(c: Ctx, W: number, t: number, still: boolean): void {
    const { foe, down, prize } = this, col = this.input?.prize?.color ?? C.gold2;
    if (foe) c.drawImage(foe, Math.max(4, Math.round(W * 0.38 - foe.width / 2)), FLOOR + 1 - foe.height);
    if (prize) {
      const x = Math.round(W * 0.68), y = FLOOR - 40 + (still ? 0 : Math.round(Math.sin(t / 320))), grow = still ? 1 : Math.min(1, t / 300);
      // The light it stands in, as over the chest (winflow.ts).
      this.shaft.draw(c, { cx: x, foot: FLOOR, top: this.top, w: W, wide: 12, col, grow, fan: 0, t: still ? 0 : t });
      c.drawImage(prize, Math.round(x - prize.width / 2), y);
    }
    const r = rng(3 + (still ? 0 : Math.floor(t / 140)));
    for (let k = 0; k < 10; k++) P(c, 8 + Math.floor(r() * (W - 16)), FLOOR - 4 - Math.floor(r() * (FLOOR - this.top - 6)), 1, 1, r() < 0.5 ? C.ember2 : C.ember);
    if (down) c.drawImage(down, Math.round((foe ? Math.min(W - 6 - down.width, W * 0.78 - down.width / 2) : prize ? W * 0.32 - down.width / 2 : (W - down.width) / 2)), FLOOR + (foe ? 4 : 2) - down.height);
    this.word.forEach((s, k) => {
      const y = FLOOR + 9 + LINE_H * k;
      if (still) drawWord(c, s, W / 2, y, GOLD);
      else drawWordDrop(c, s, W / 2, y, t - k * 160, GOLD);
    });
  }

  /** No foe to show: the fire or the water that took you, behind your hero (`front`: its low edge before them). */
  private hazard(c: Ctx, W: number, u: number, water: boolean, front: boolean): void {
    const f = Math.floor(u / 110);
    if (water) {
      // A dark swell from edge to edge, a broken line of foam on it.
      const y0 = FLOOR - (front ? 5 : 26);
      for (let x = 5; x < W - 5; x++) {
        const y = y0 + Math.round((front ? 1.4 : 3) * Math.sin(x / 9 + f / (front ? 2 : 4)) + Math.sin(x / 3.7 - f / 3));
        P(c, x, y, 1, FLOOR + (front ? 5 : 1) - y, front ? '#1a2f35' : '#1f3f45');
        if ((x + f) % 9 < 7) P(c, x, y, 1, 1, C.glaze2);
        P(c, x, y + 1, 1, 1, C.glaze);
        if (!front && (x * 7 + f) % 23 < 4) P(c, x, y + 8 + (x % 3) * 4, 1, 1, C.glaze);
      }
      return;
    }
    // Tongues of flame, each on its own beat: a lean point, ragged sides, three colours in.
    const n = front ? 7 : 13;
    for (let k = 0; k < n; k++) {
      const R = rng(200 + k * 977 + (front ? 5000 : 0));
      R();
      const cx = 12 + ((k + 0.5) * (W - 24)) / n + (R() - 0.5) * 6, w = 5 + R() * 4;
      const tall = (front ? 5 : 22 + 26 * Math.sin((Math.PI * (k + 0.5)) / n)) * (0.65 + R() * 0.35 + 0.16 * Math.sin(f * 0.9 + k * 2.1));
      const lean = Math.sin(f * 0.6 + k) * 2.5;
      [[1, C.red], [0.66, C.ember], [0.36, C.ember2]].forEach(([s, col]) => {
        const h = tall * (s as number);
        for (let y = 0; y < h; y++) {
          const q = y / h, half = w * (s as number) ** 0.6 * (1 - q) ** 0.8 * (1 + 0.18 * Math.sin(y * 0.9 + f + k));
          P(c, Math.round(cx + lean * q * q - half), FLOOR + (front ? 4 : 0) - y, Math.max(1, Math.round(half * 2)), 1, col as string);
        }
      });
    }
  }
}

let flow: LossFlow | null = null;

/** Shows the loss screen over the end screen (Hud.showEnd). */
export function showLossFlow(input: LossFlowInput): void {
  showEndCard({ ...input, view: lossView(input) });
}

/** Shows one of the small end screens in the same hand (client/endcards.ts has their words). */
export function showEndCard(card: EndCard): void {
  flow ??= new LossFlow();
  flow.show(card);
}

/** Show less on the end screen: back to the loss screen More was tapped on (false: it wasn't opened from there). */
export function reopenLossFlow(): boolean {
  return flow?.reopen() ?? false;
}

/** Takes it away (a new result, or the end screen left by any way). */
export function hideLossFlow(): void {
  flow?.close();
}
