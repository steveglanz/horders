/**
 * Display options (roadmap L3, accessibility): screen shake strength, a
 * colour-blind telegraph palette and text size. Saved per browser; shown in the pause menu
 * and on the main menu, and every copy of the controls stays in sync.
 */

import { webglAvailable } from './hd2d/api';
import { telemetry } from './telemetry';

export type ShakeSetting = 'full' | 'reduced' | 'off';
export type PaletteSetting = 'standard' | 'colorblind';
/** Which side of the screen the ability buttons sit on (touch screens). */
export type HandSetting = 'right' | 'left';
/**
 * Graphics (batch 3 step 7): Full is the whole look; Light keeps the same look with fewer costs (no tilt-shift, bloom
 * or rim light, no moving shadows, fewer particles, 1x render scale); Auto starts Full and drops to Light for the
 * session when frames stay slow (client/gfxauto.ts). 'saver' (Battery saver, before 14 Dec 2026) loads as Light.
 */
export type GraphicsSetting = 'auto' | 'light' | 'full';
/** Text size (L3): Large grows combat text, the fight HUD's words and the menus' small print. */
export type TextSetting = 'normal' | 'large';
/** The 3D look (the default) or the 2D look, which saves battery (client/hd2d/api.ts hd2dWanted). */
export type LookSetting = '3d' | '2d';
/** 1.0 CP2: how a touch player rolls: the Roll button (the default) or a flick of the stick. Cold testers pick the default. */
export type DodgeSetting = 'button' | 'flick';

export interface DisplaySettings {
  shake: ShakeSetting;
  palette: PaletteSetting;
  hand: HandSetting;
  graphics: GraphicsSetting;
  text: TextSetting;
  look: LookSetting;
  dodge: DodgeSetting;
}

const KEY = 'horders.display.v1';

/** Players whose OS asks for less motion start on reduced shake. */
function osReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function load(): DisplaySettings {
  const base: DisplaySettings = { shake: osReducedMotion() ? 'reduced' : 'full', palette: 'standard', hand: 'right', graphics: 'auto', text: 'normal', look: '3d', dodge: 'button' };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const v = JSON.parse(raw) as Partial<DisplaySettings>;
    return {
      shake: v.shake === 'full' || v.shake === 'reduced' || v.shake === 'off' ? v.shake : base.shake,
      palette: v.palette === 'colorblind' ? 'colorblind' : 'standard',
      hand: v.hand === 'left' ? 'left' : 'right',
      graphics: (v.graphics as string) === 'saver' || v.graphics === 'light' ? 'light' : v.graphics === 'full' ? 'full' : 'auto',
      text: v.text === 'large' ? 'large' : 'normal',
      look: v.look === '2d' ? '2d' : '3d',
      dodge: v.dodge === 'flick' ? 'flick' : 'button',
    };
  } catch {
    return base;
  }
}

export const display: DisplaySettings = load();

/** How much of the normal screen shake to apply. */
export function shakeScale(): number {
  return display.shake === 'full' ? 1 : display.shake === 'reduced' ? 0.3 : 0;
}

/**
 * Batch 9 step 7 (accessibility pass, 3D): the same setting governs screen-wide flashes (the Glare and boss-kill
 * washes, the Crack's warm flash, the red hurt flash at the screen's edge, the frost flash). Reduced halves the washes;
 * Off shows none of them (body.calm-fx in client/index.html, set in main.ts). A foe's own small white hit flash stays.
 */
export function flashScale(): number {
  return display.shake === 'full' ? 1 : display.shake === 'reduced' ? 0.5 : 0;
}

/** How much bigger world text (nameplates, damage numbers) draws. */
export function textScale(): number {
  return display.text === 'large' ? 1.25 : 1;
}

/**
 * Telegraph colours. The colour-blind palette is built from the Okabe-Ito set,
 * which stays distinct for the common kinds of colour blindness: enemy attacks
 * are a bright reddish purple (not red against gold), soak circles yellow and
 * blooms sky blue. Attack zones also get a hatch so they never rely on colour alone.
 */
export function palette(): { danger: number; soak: number; bloom: number; hatch: boolean } {
  return display.palette === 'colorblind'
    ? { danger: 0xe86bd0, soak: 0xf0e442, bloom: 0x56b4e9, hatch: true }
    : { danger: 0xff3b6b, soak: 0xffc861, bloom: 0x5fe0c8, hatch: false };
}

/**
 * A hurting mark's colour where the standard look has its own (ember rims, molten rings): `std` as it is, or the
 * palette's danger colour with Colour-blind on, so every mark that hurts looks the same (batch 16 step 5zzzzzh).
 */
export function hurtColour(std: number): number {
  return display.palette === 'colorblind' ? palette().danger : std;
}

/** The ember ramp's steps in the colour-blind palette's danger colour (palette(), 0xe86bd0 in the middle). */
export const HURT_CB: readonly string[] = ['#4a1440', '#8f2f7c', '#e86bd0', '#f59be3', '#ffd6f5'];

const listeners: (() => void)[] = [];

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(display));
  } catch {
    // Private mode or blocked storage: the choice still holds for this session.
  }
  for (const l of listeners) l();
}

/** Called after any change (GameScene re-reads the palette). */
export function onDisplayChange(fn: () => void): void {
  listeners.push(fn);
}

function segmented<T extends string>(label: string, value: () => T, options: [T, string][], set: (v: T) => void): { el: HTMLElement; sync: () => void } {
  const el = document.createElement('div');
  el.className = 'opt-row';
  el.innerHTML = `<span>${label}</span><div class="seg" role="radiogroup" aria-label="${label}">${options
    .map(([v, name]) => `<button type="button" role="radio" data-v="${v}">${name}</button>`)
    .join('')}</div>`;
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('button')];
  for (const b of buttons) {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      set(b.dataset.v as T);
      save();
    });
  }
  const sync = () => {
    for (const b of buttons) {
      const on = b.dataset.v === value();
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    }
  };
  return { el, sync };
}

/** Fill a container with the display controls. */
export function mountDisplayOptions(box: HTMLElement): void {
  const shake = segmented<ShakeSetting>('Shake and flashes', () => display.shake, [['full', 'Full'], ['reduced', 'Reduced'], ['off', 'Off']], (v) => { display.shake = v; });
  shake.el.setAttribute('data-tip', 'How hard the screen shakes on big hits, and how bright the screen flashes (a boss falling, a Glare, a hard hit). Off stops both.');
  const pal = segmented<PaletteSetting>('Danger colours', () => display.palette, [['standard', 'Standard'], ['colorblind', 'Colour-blind']], (v) => { display.palette = v; });
  const gfx = segmented<GraphicsSetting>('Graphics', () => display.graphics, [['auto', 'Auto'], ['full', 'Full'], ['light', 'Light']], (v) => { display.graphics = v; });
  gfx.el.setAttribute('data-tip', 'Light draws the same game with fewer effects, for older phones. Auto starts on Full and switches to Light if the game runs slow. Full never switches.');
  const text = segmented<TextSetting>('Text size', () => display.text, [['normal', 'Normal'], ['large', 'Large']], (v) => { display.text = v; });
  text.el.setAttribute('data-tip', 'Large grows nameplates, damage numbers, the fight HUD and the small print in menus.');
  // Without WebGL the 3D look can't run (client/hd2d/api.ts lookWanted), so the row shows 2D and 3D is greyed out.
  const gl = webglAvailable();
  const look = segmented<LookSetting>('Look', () => (gl ? display.look : '2d'), [['3d', '3D'], ['2d', '2D (saves battery)']], (v) => { if (gl) display.look = v; });
  if (gl) look.el.setAttribute('data-tip', 'The 3D look is the full game. The 2D look draws the same fights flat, which is lighter on the battery. Switching restarts the game screen from the main menu.');
  else {
    look.el.setAttribute('data-tip', "This device can't draw the 3D look, so the game uses the 2D look.");
    const b3 = look.el.querySelector<HTMLButtonElement>('button[data-v="3d"]');
    if (b3) { b3.disabled = true; b3.setAttribute('aria-disabled', 'true'); }
  }
  // The play event log (client/telemetry.ts): Off clears what is waiting and sends nothing more.
  const stats = segmented<'on' | 'off'>('Play stats', () => (telemetry.enabled ? 'on' : 'off'), [['on', 'On'], ['off', 'Off']], (v) => { telemetry.enabled = v === 'on'; });
  stats.el.setAttribute('data-tip', 'Sends anonymous play stats (which place you delved, how long fights took, how runs ended) so we can see what is too hard or too long. Never your name or location, never sold. See the privacy policy.');
  const rows = [shake, pal, text, gfx, look, stats];
  // Only touch screens have on-screen ability buttons to move.
  if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
    const hand = segmented<HandSetting>('Ability buttons', () => display.hand, [['right', 'Right'], ['left', 'Left']], (v) => { display.hand = v; });
    hand.el.setAttribute('data-tip', 'Put the ability buttons under your left thumb and steer with your right.');
    const dodge = segmented<DodgeSetting>('Dodge', () => display.dodge, [['button', 'Roll button'], ['flick', 'Flick the stick']], (v) => { display.dodge = v; });
    dodge.el.setAttribute('data-tip', 'Roll with its own button, or by flicking the stick fast the way you want to go.');
    rows.push(dodge);
    rows.push(hand);
  }
  box.append(...rows.map((r) => r.el));
  const sync = () => { for (const r of rows) r.sync(); };
  listeners.push(sync);
  sync();
}

/**
 * Credits (docs/design/top-ten.md item 9, roadmap top-ten step 8). The music line says up front that the songs
 * are made with Suno; it left the first-load title on 24 Dec 2026 (Steve's pick, batch 18 step 7). Suno's terms don't require it (help.suno.com
 * 9601665, suno.com/legal/terms, checked 11 Dec 2026): we say it because players punish finding out later.
 * Steve approves the exact wording. The art line is required by chierit's CC BY 4.0 packs (docs/art/credits.md):
 * CC BY 4.0 section 3(a)(1)(C) asks for a link to the licence, so "CC BY 4.0" links to ART_LICENCE_URL.
 */
export const MUSIC_CREDIT = 'Music by Steve Glanz, made with Suno, an AI music tool.';
export const ART_CREDIT = 'Character art: chierit (chierit.itch.io, CC BY 4.0), IvoryRed (ivoryred.itch.io, CC BY 4.0), LuizMelo, Clembod, CraftPix, Admurin, Gadgames, Peter Zhang and Atari Boy, recoloured for Horders.';
const ART_LICENCE = 'CC BY 4.0';
export const ART_LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** Fill a Credits box (Settings sheet and pause menu). */
export function mountCredits(box: HTMLElement): void {
  const line = (): HTMLParagraphElement => {
    const p = document.createElement('p');
    p.className = 'hint';
    return p;
  };
  const music = line();
  music.textContent = MUSIC_CREDIT;
  const art = line();
  const at = ART_CREDIT.indexOf(ART_LICENCE);
  const a = document.createElement('a');
  a.href = ART_LICENCE_URL;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = ART_LICENCE;
  art.append(ART_CREDIT.slice(0, at), a, ART_CREDIT.slice(at + ART_LICENCE.length));
  box.replaceChildren(music, art);
}
