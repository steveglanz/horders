/**
 * The class pick (Steve 23 Dec 2026: "Right after the first win"; docs/design/opening.md "Pick your class"). The opening is
 * always the Emberwright; its Home card's one button comes here once, before the town. One row per class: the hero as the
 * delve draws them, the role and one line on how the class plays. Pillar 1 (a dungeon night in your pocket).
 *
 * `due` is kept in this browser from the opening's win until a class is picked, so an app closed on the end card still
 * asks. The pick is only a class switch (sim/hero.ts switchClass): the Trade Hall offers the same switch from delve 3 on.
 */
import './classpick.css';
import { CLASSES } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import { characterOf, HeroProfile } from '../sim/hero';
import { hd2dWanted, whenHd2dModule } from './hd2d/api';
import { CLASS_ICON } from './icons';
import { homeHub, pickClasses, PICK_FOOT, PICK_LINES, PICK_TITLE } from './opening';
import { pix } from './pixicons';

const DUE_KEY = 'horders.classPick.v1';
/** The opening was won: the pick is due. */
export function pickDue(): void {
  try { localStorage.setItem(DUE_KEY, '1'); } catch { /* private mode: the Trade Hall still switches classes */ }
}
export function clearPick(): void {
  try { localStorage.removeItem(DUE_KEY); } catch { /* nothing stored */ }
}
/** Whether to ask now: due, and still between the opening and the second delve. */
export function asksPick(h: HeroProfile): boolean {
  try { return homeHub(h) && localStorage.getItem(DUE_KEY) === '1'; } catch { return false; }
}

/** Draws the hero's standing frame, feet on the bottom edge, at a whole-number scale. False without art. */
function drawHero(c: HTMLCanvasElement, art: HTMLCanvasElement | null | undefined): boolean {
  const ctx = c.getContext('2d');
  if (!art || !ctx) return false;
  const d = art.getContext('2d')?.getImageData(0, 0, art.width, art.height).data;
  if (!d) return false;
  let x0 = art.width, y0 = art.height, x1 = -1, y1 = -1;
  for (let y = 0; y < art.height; y++) for (let x = 0; x < art.width; x++) {
    if (d[(y * art.width + x) * 4 + 3] < 40) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return false;
  // The canvas is the figure's own size; CSS scales it by whole numbers.
  c.width = x1 - x0 + 1;
  c.height = y1 - y0 + 1;
  c.style.setProperty('--w', String(c.width));
  c.style.setProperty('--h', String(c.height));
  ctx.drawImage(art, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
  return true;
}

/** Shows the pick in `root` (#classPick). `onPick` gets the class; the screen closes itself. */
export function showClassPick(root: HTMLElement, h: HeroProfile, onPick: (cls: ClassId) => void): void {
  root.innerHTML = `<h2 id="cpTitle">${PICK_TITLE}</h2><div class="cp-list">${pickClasses(h).map((id) => {
    const ic = CLASS_ICON[id];
    return `<button data-pick="${id}" data-sfx="click" style="--gc:${ic.color}"><span class="cp-art">${pix(ic.px, 32)}</span>`
      + `<span class="cp-txt"><b>${CLASSES[id].name}</b><i>${CLASSES[id].role}<span class="cp-lv"> · Lv ${characterOf(h, id)?.level ?? 1}</span></i><span>${PICK_LINES[id]}</span></span></button>`;
  }).join('')}</div><p class="cp-foot">${PICK_FOOT}</p>`;
  const rows = [...root.querySelectorAll<HTMLButtonElement>('[data-pick]')];
  for (const b of rows) b.addEventListener('click', () => {
    if (root.hidden) return;
    root.hidden = true;
    clearPick();
    onPick(b.dataset.pick as ClassId);
  });
  root.hidden = false;
  // The 3D look's own heroes, once its file is in (it is, after a delve); the 2D look keeps the class icons.
  if (hd2dWanted()) whenHd2dModule((m) => {
    for (const b of rows) {
      const c = document.createElement('canvas');
      if (b.isConnected && drawHero(c, m?.standingFrame?.(`hero:${b.dataset.pick}`))) b.querySelector('.cp-art')!.replaceChildren(c);
    }
  });
  root.focus({ preventScroll: true });
}
