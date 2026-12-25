/**
 * Tooltips everywhere: press and hold on a phone, hover with a mouse.
 *
 * Any element with a `title` gets one automatically (the title moves to `data-tip`, so the
 * browser's own tooltip doesn't double up). For rich content, call `setTip(el, () => html)`.
 * A long press that opened a tip swallows the tap that follows, so holding a talent
 * button explains it without spending a point.
 *
 * Batch 16 step 5zzzzzt (both veterans, 5zzzzzq panel: chips and icons "that answer a tap"): a tap does the same on anything
 * with a tip that isn't a button. A button does its job on a tap, and explains itself on a hold.
 */

const HOLD_MS = 380;
const HOVER_MS = 260;
const MOVE_PX = 10;

/** What a tap already does something to. */
const ACTS = 'button, a, input, select, textarea, summary, label, [role="button"]';

const rich = new WeakMap<Element, () => string>();
/** How long a run HUD tip stays up (setTipLife), however it opened. */
const life = new WeakMap<Element, number>();
/**
 * Batch 16 step 5zt (5zr panel, kid: the Run level tip stayed over the Urn Warden's bar for 12 s): a tip over the run's
 * HUD closes on its own after this long, whether a tap or a long press opened it. Only the tap had a timer: a press
 * held past HOLD_MS opened the tip by the hold path and swallowed the tap, so nothing ever closed it until the next
 * touch (a keyboard player, or a phone held still, kept it over the fight).
 */
const HUD_TIP_MS = 6000;
let lifeTimer = 0;
let box: HTMLDivElement | null = null;
let holdTimer = 0;
let hoverTimer = 0;
let holdFrom: { x: number; y: number; el: Element; /** The press is on something a tap works (ACTS). */ acts: boolean } | null = null;
let shownFor: Element | null = null;
/** The tip up was opened by a mouse resting on it, so a click on it keeps it (toggleTip). */
let hovered = false;
let swallowClickUntil = 0;

/** A run HUD tip that stays up longer than HUD_TIP_MS (the Omen chip's list). */
export function setTipLife(el: Element, ms: number): void {
  life.set(el, ms);
}

/** Rich tooltip HTML for an element (game data only: never put another player's text in here). */
export function setTip(el: Element, html: () => string): void {
  rich.set(el, html);
  el.setAttribute('data-tip', '');
}

function tipTarget(t: EventTarget | null): Element | null {
  return t instanceof Element ? t.closest('[data-tip]') : null;
}

function content(el: Element): HTMLElement | null {
  const div = document.createElement('div');
  const html = rich.get(el);
  if (html) div.innerHTML = html();
  else {
    const text = el.getAttribute('data-tip');
    if (!text) return null;
    div.textContent = text;
  }
  return div;
}

function show(el: Element): void {
  const c = content(el);
  if (!c) return;
  if (!box) {
    box = document.createElement('div');
    box.id = 'tip';
    box.setAttribute('role', 'tooltip');
    document.body.appendChild(box);
  }
  box.replaceChildren(c);
  box.hidden = false;
  shownFor = el;
  hovered = false;
  clearTimeout(lifeTimer);
  if (life.has(el) || el.closest('#hud')) lifeTimer = window.setTimeout(() => hideTipFor(el), life.get(el) ?? HUD_TIP_MS);
  // Above the element if there's room, else below; clamped to the screen.
  const r = el.getBoundingClientRect();
  const W = window.innerWidth;
  const H = window.innerHeight;
  box.style.left = '0px';
  box.style.top = '0px';
  const b = box.getBoundingClientRect();
  let x = r.left + r.width / 2 - b.width / 2;
  x = Math.max(8, Math.min(W - b.width - 8, x));
  let y = r.top - b.height - 10;
  // A foe frame's tip goes under the frame: over it, on a phone, it lay on your own health bar.
  const foe = el.closest('#target')?.getBoundingClientRect();
  if (foe) y = foe.bottom + 8;
  else if (y < 8) {
    y = r.bottom + 10;
    // Batch 16 step 5r (veteran, 5o panel: the Door guard line's tip hid the run's chip row, so the Omens strip read as
    // one icon): a run HUD line's tip that drops below goes under the chip row too, unless that's off the screen.
    const fx = el.closest('#hud') && !el.closest('#fxRow') ? document.getElementById('fxRow') : null;
    const fr = fx?.getClientRects().length ? fx.getBoundingClientRect() : null;
    if (fr && fr.height > 0 && fr.bottom + 8 + b.height < H) y = Math.max(y, fr.bottom + 8);
    y = Math.min(H - b.height - 8, y);
  }
  box.style.left = `${Math.round(x)}px`;
  box.style.top = `${Math.round(Math.max(8, y))}px`;
}

/** A tap toggles this element's tip (for chips that only explain, such as the in-run Omen chips). */
export function toggleTip(el: Element): boolean {
  if (shownFor === el && box && !box.hidden) {
    if (hovered) { hovered = false; return true; }
    hideTip();
    return false;
  }
  show(el);
  return true;
}

/** Hides the tip only if it is still the one for `el`. */
export function hideTipFor(el: Element): void {
  if (shownFor === el) hideTip();
}

export function hideTip(): void {
  if (box) box.hidden = true;
  shownFor = null;
}

function clearHold(): void {
  clearTimeout(holdTimer);
  holdFrom = null;
}

/** Moves `title` attributes to `data-tip` under `root`, so they get our tooltip instead of the browser's. */
function adoptTitles(root: ParentNode): void {
  root.querySelectorAll?.('[title]').forEach((el) => {
    const t = el.getAttribute('title');
    el.removeAttribute('title');
    if (t && !rich.has(el)) el.setAttribute('data-tip', t);
  });
}

export function installTips(): void {
  adoptTitles(document);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'attributes' && m.target instanceof Element && m.target.hasAttribute('title')) adoptTitles(m.target.parentNode ?? document);
      m.addedNodes.forEach((n) => { if (n instanceof Element) { if (n.hasAttribute('title')) adoptTitles(n.parentNode ?? document); adoptTitles(n); } });
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

  document.addEventListener('pointerdown', (e) => {
    const el = tipTarget(e.target);
    if (shownFor && shownFor !== el) hideTip();
    clearHold();
    // Combat buttons (data-tip-touch="off") act on press, so a hold must not pop a tip over the fight.
    if (!el || e.pointerType === 'mouse' || el.getAttribute('data-tip-touch') === 'off') return;
    holdFrom = { x: e.clientX, y: e.clientY, el, acts: !!(e.target as Element).closest(ACTS) };
    holdTimer = window.setTimeout(() => {
      if (!holdFrom) return;
      show(holdFrom.el);
      holdFrom = null;
      swallowClickUntil = performance.now() + 1200;
      navigator.vibrate?.(8);
    }, HOLD_MS);
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (holdFrom && Math.hypot(e.clientX - holdFrom.x, e.clientY - holdFrom.y) > MOVE_PX) clearHold();
  }, true);
  document.addEventListener('pointerup', (e) => {
    const from = holdFrom;
    clearHold();
    if (!from || from.acts) return; // it moved, a hold has opened its tip, or a button's own click follows
    if (shownFor === from.el) { hideTip(); return; }
    // A chip that counts down is drawn again each second: the finger is then on its new copy.
    const el = from.el.isConnected ? from.el : tipTarget(document.elementFromPoint(e.clientX, e.clientY));
    if (el) show(el);
  }, true);
  document.addEventListener('pointercancel', clearHold, true);
  // The tap that ends a long press must not also press the button.
  document.addEventListener('click', (e) => {
    if (performance.now() < swallowClickUntil) {
      swallowClickUntil = 0;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  // iOS: a long press would otherwise open the text/link callout.
  document.addEventListener('contextmenu', (e) => { if (tipTarget(e.target)) e.preventDefault(); });

  // Mouse: hover.
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = tipTarget(e.target);
    clearTimeout(hoverTimer);
    if (!el) { if (shownFor) hideTip(); return; }
    if (el === shownFor) return;
    // Phone-sized screens (a mouse on a small window, or a phone that reports one): no hover tips on combat buttons
    // mid-fight, where one covered the resource bar (QA, 23 Nov). Pause lists the abilities with their tips.
    if (el.getAttribute('data-tip-touch') === 'off' && matchMedia('(max-width: 560px), (max-height: 520px)').matches) return;
    hoverTimer = window.setTimeout(() => { show(el); hovered = true; }, HOVER_MS);
  });
  document.addEventListener('pointerout', (e) => {
    if (e.pointerType !== 'mouse') return;
    const to = tipTarget(e.relatedTarget);
    if (to && to === tipTarget(e.target)) return;
    clearTimeout(hoverTimer);
    hideTip();
  });
  window.addEventListener('scroll', hideTip, true);
  window.addEventListener('resize', hideTip);
}
