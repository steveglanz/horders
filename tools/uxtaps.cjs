// Tap every button once (batch 15 step 4, 18 Dec 2026; polish.md S3). Used by tools/uxaudit.cjs with TAPS=1.
//
// For one screen: list every visible, tappable thing inside the screen's roots (the same list uxaudit's tap-size
// check reads), then for each one: bring the screen back (`back`), take a picture of the page's state, tap it the way
// a thumb does (a touch at its middle after scrolling it into view and clear of a sticky bar, so a button that stays
// covered taps what covers it), wait, take the picture again and say
// what changed:
//   opens / closes  an element with an id shows or hides (a sheet, a card, a line);
//   text            the words on screen change (a number moves, a "why not" line, a button's own label);
//   shows its tip   the tip box shows the tapped button's own tip (it may have been up already for another one);
//   state           a button or a box changes class, pressed, expanded, selected, checked, value or open;
//   save            something in the save (localStorage) changes;
//   run             the run starts, pauses, resumes or ends;
//   scroll          a scroll box moves; asks (a confirm dialog), link (an <a href>, not followed).
// A tap that changes none of these is "nothing": a dead button, and it fails. Changes the screen makes with no tap
// (the run's clock, a foe's health, a cooldown counting) are measured first with the same wait and left out.
//
// A native disabled button can't be tapped and is listed as "disabled"; it fails only if its own words don't say why
// (a reason in its label or title, or a line beside it: uxaudit's table shows the label so a person can judge).
//
// Leaving taps: a button that starts a run, ends one or goes to another screen is tapped like any other; when the
// tap leaves the screen in a state `back` can't fix (a run started from the hub, the save changed), `reset` reloads
// the page with the save as it was when the screen began.

const TAP_SEL = 'button, summary, [role=button], a[href], select, input:not([type=hidden])';

/** Installed in the page once (addInitScript): what's shown, a button list, and the page's state in one object. */
const HELPERS = () => {
  const folded = (e) => { const d = e.parentElement?.closest('details:not([open])'); return !!d && !e.closest('summary'); };
  const shown = (e) => {
    if (!e || e.hidden || folded(e)) return false;
    for (let a = e; a; a = a.parentElement) { if (a.hidden) return false; const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; }
    const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  };
  const name = (e) => (e.id ? `#${e.id}` : e.className && typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : e.tagName.toLowerCase());
  const label = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 48);
  window.__ux = {
    shown,
    /** Every visible tappable thing inside `roots`, in page order, each marked data-uxt="<n>". */
    list(roots, sel) {
      for (const e of document.querySelectorAll('[data-uxt]')) e.removeAttribute('data-uxt');
      const seen = new Set(), outl = [];
      for (const s of roots) {
        const root = document.querySelector(s);
        if (!shown(root)) continue;
        for (const e of [root, ...root.querySelectorAll(sel)]) {
          if (seen.has(e) || !e.matches(sel) || !shown(e) || e.closest('[inert]')) continue;
          seen.add(e);
          const n = outl.length;
          e.setAttribute('data-uxt', String(n));
          // Rows of alike buttons (bag items, Journal entries): same kind in the same list.
          const p = e.parentElement;
          const kind = `${name(e)}<${p ? name(p) : ''}`;
          outl.push({ n, kind, name: name(e), label: label(e), tag: e.tagName.toLowerCase(), type: e.type || '', href: e.getAttribute('href') || '',
            current: e.classList.contains('on') || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-pressed') === 'true' || !!e.getAttribute('aria-current'),
            disabled: !!e.disabled, ariaDisabled: e.getAttribute('aria-disabled') === 'true', title: e.getAttribute('title') || '' });
        }
      }
      return outl;
    },
    /**
     * Batch 16 step 4b: a button scrolled only into view can sit under a sticky bar (the Long Hall's cards under the
     * Delve button at 568x320), where a thumb would scroll it clear first. If the middle of button `n` is under
     * something else, scroll its scroll box until it is clear (a few steps). True if it is clear (or never covered).
     */
    clear(n) {
      const me = document.querySelector(`[data-uxt="${n}"]`);
      if (!me) return false;
      for (let i = 0; i < 4; i++) {
        const r = me.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        // A middle off the screen: bring it in first (elementFromPoint sees nothing there).
        if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) { me.scrollIntoView({ block: 'center' }); continue; }
        const e = document.elementFromPoint(x, y);
        if (!e || me === e || me.contains(e) || e.contains(me)) return true;
        // The cover: the sticky or fixed box the thumb lands in (else what it lands on).
        let c = e;
        for (let a = e; a && a !== document.body; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'sticky' || p === 'fixed') { c = a; break; } }
        const cr = c.getBoundingClientRect();
        let s = me.parentElement;
        while (s && !(s.scrollHeight > s.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
        s = s || document.scrollingElement;
        // A cover in the screen's lower half (a sticky footer): scroll the button up above it; in the upper half (a
        // pinned header): down below it.
        const dy = cr.top + cr.height / 2 > innerHeight / 2 ? r.bottom - cr.top + 8 : -(cr.bottom - r.top + 8);
        const before = s.scrollTop;
        s.scrollTop += dy;
        if (s.scrollTop === before) return false;
      }
      return false;
    },
    /** The page's state: shown ids, words on screen, control states, the save, scroll, the run. */
    // Left out: the run's banner (it fades by itself) and the resume save (written every few seconds in a run).
    sig(n) {
      const ban = document.getElementById('banner');
      const ids = [...document.querySelectorAll('[id]')].filter((e) => !(e instanceof SVGElement) && !(ban && ban.contains(e)) && shown(e)).map((e) => e.id);
      const banText = new Set(ban && shown(ban) ? (ban.innerText || '').split('\n').map((s) => s.trim()) : []);
      const text = (document.body.innerText || '').split('\n').map((s) => s.trim()).filter((s) => s && !banText.has(s));
      const states = [...document.querySelectorAll('button, input, select, summary, details, [aria-pressed], [aria-expanded], [aria-selected], [role=tab]')]
        .filter(shown).map((e, i) => `${i}:${name(e)}|${typeof e.className === 'string' ? e.className : ''}|${e.getAttribute('aria-pressed')}|${e.getAttribute('aria-expanded')}|${e.getAttribute('aria-selected')}|${e.checked ?? ''}|${e.tagName === 'SELECT' || e.tagName === 'INPUT' ? e.value : ''}|${e.open ?? ''}|${e.disabled ?? ''}`);
      const save = Object.keys(localStorage).filter((k) => k !== 'horders.resume.v1').sort().map((k) => `${k}=${localStorage.getItem(k)}`);
      const scroll = [...document.querySelectorAll('*')].filter((e) => e.scrollTop > 0 && shown(e)).map((e) => `${name(e)}:${Math.round(e.scrollTop)}`);
      if (document.scrollingElement?.scrollTop) scroll.push(`page:${Math.round(document.scrollingElement.scrollTop)}`);
      const sc = window.__ember?.scene?.();
      const run = sc?.world ? `${sc.world.state}${sc.paused ? ' paused' : ''}` : '';
      const f = document.activeElement;
      const focus = f && f.matches('input, textarea, select') ? name(f) : '';
      // The tapped button's own classes and words (data-uxt="<n>"), for screens where the fight changes everything else.
      const me = n === undefined ? null : document.querySelector(`[data-uxt="${n}"]`);
      const own = me ? { cls: [...me.classList], text: (me.textContent || '').trim() } : null;
      // Batch 16 step 4b: whether the tip box (client/tips.ts #tip) shows the tapped button's own tip (its data-tip
      // words). A tip that was already up for something else only changes its words, which a fight's screen hides.
      const tipBox = document.getElementById('tip');
      const tipFor = me?.getAttribute('data-tip')?.trim();
      const ownTip = !!(tipFor && tipBox && shown(tipBox) && (tipBox.textContent || '').trim() === tipFor);
      return { ids, text, states, save, scroll, run, focus, own, ownTip, url: location.pathname + location.search + location.hash };
    },
  };
};

/** Installed after HELPERS: a reset (sessionStorage uxReset) puts the save back before the game's code runs, since
 * the reload's own pagehide writes the run's resume save after anything the reset does on the old page. */
const RESET_HOOK = () => {
  const r = sessionStorage.getItem('uxReset');
  if (r) { sessionStorage.removeItem('uxReset'); localStorage.clear(); for (const kv of JSON.parse(r)) { const i = kv.indexOf('='); localStorage.setItem(kv.slice(0, i), kv.slice(i + 1)); } }
};
/** Reload `page` with `save` (sig().save lines) and wait for the hub. */
async function reloadWith(page, save) {
  await page.evaluate((save) => sessionStorage.setItem('uxReset', JSON.stringify(save)), save);
  await page.reload();
  await page.waitForFunction(() => !!window.__ember?.hub(), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
}

const setDiff = (a, b) => { const sb = new Set(b); return a.filter((x) => !sb.has(x)); };

/** What changed from `a` to `b`, leaving out what changed by itself (`noise`, the same diff with no tap). */
function diff(a, b, noise, { ownOnly = false } = {}) {
  const n = noise || { opened: [], closed: [], added: [], removed: [], states: [], save: false, scroll: false, run: false };
  const out = [];
  const opened = setDiff(setDiff(b.ids, a.ids), n.opened), closed = setDiff(setDiff(a.ids, b.ids), n.closed);
  if (opened.length) out.push(`opens #${opened.slice(0, 3).join(' #')}${opened.length > 3 ? ` +${opened.length - 3}` : ''}`);
  if (closed.length) out.push(`closes #${closed.slice(0, 3).join(' #')}${closed.length > 3 ? ` +${closed.length - 3}` : ''}`);
  const added = ownOnly ? [] : setDiff(setDiff(b.text, a.text), n.added), removed = ownOnly ? [] : setDiff(setDiff(a.text, b.text), n.removed);
  // ownOnly (a running fight): words and controls change all over the screen every frame, so only the tapped button's
  // own change counts, beside what opens, closes, the run and the save.
  if (ownOnly && a.own && b.own) {
    const cls = setDiff(setDiff(b.own.cls, a.own.cls), n.ownCls || []);
    if (cls.length) out.push(`button ${cls.map((c) => `.${c}`).join(' ')}`);
    else if (b.own.text !== a.own.text && !n.ownText) out.push(`button "${b.own.text.slice(0, 30)}"`);
  }
  if (added.length || removed.length) out.push(`text${added.length ? ` "${added[0].slice(0, 40)}"${added.length > 1 ? ` +${added.length - 1}` : ''}` : ''}${removed.length ? ` (-${removed.length})` : ''}`);
  const st = ownOnly ? [] : setDiff(setDiff(b.states, a.states), n.states);
  if (st.length && !opened.length && !closed.length && !added.length) out.push(`state ${st[0].split('|')[0].replace(/^\d+:/, '')}`);
  if (!n.ownTip && b.ownTip && !a.ownTip && !opened.includes('tip')) out.push('shows its tip');
  if (!n.save && a.save.join('\n') !== b.save.join('\n')) {
    const keys = [...new Set([...setDiff(b.save, a.save), ...setDiff(a.save, b.save)].map((s) => s.split('=')[0]))];
    out.push(`save ${keys.join(',')}`);
  }
  if (!n.scroll && a.scroll.join() !== b.scroll.join()) out.push('scroll');
  if (!n.run && a.run !== b.run) out.push(`run ${a.run || 'none'} -> ${b.run || 'none'}`);
  if (a.url !== b.url) out.push(`goes ${b.url}`);
  // A text box that takes the caret (the phone's keyboard comes up).
  if (b.focus && a.focus !== b.focus) out.push(`focus ${b.focus} (keyboard)`);
  return out;
}
const noiseOf = (a, b) => ({
  opened: setDiff(b.ids, a.ids), closed: setDiff(a.ids, b.ids), added: setDiff(b.text, a.text), removed: setDiff(a.text, b.text),
  states: setDiff(b.states, a.states), ownTip: a.ownTip !== b.ownTip, ownCls: a.own && b.own ? setDiff(b.own.cls, a.own.cls) : [], ownText: !!(a.own && b.own && a.own.text !== b.own.text), save: a.save.join('\n') !== b.save.join('\n'), scroll: a.scroll.join() !== b.scroll.join(), run: a.run !== b.run,
});

/**
 * Tap every button of one screen once. `back()` brings the screen back from wherever the last tap left it (and is
 * called after the last tap too, so the caller's script goes on from the same screen). `reset()` (optional) reloads
 * the page with the screen's starting save, for taps `back` can't undo: the save changed, or a run started.
 * `skip(b)` (optional) leaves a button out with a reason (returned as a string).
 * Returns rows { n, name, label, what, dead }.
 */
async function tapAll(page, roots, back, { reset, skip, wait = 450, dialogs, ownOnly = false } = {}) {
  await back();
  const first = await page.evaluate(({ roots, sel }) => window.__ux.list(roots, sel), { roots, sel: TAP_SEL });
  const save0 = (await page.evaluate(() => window.__ux.sig())).save;
  const rows = [];
  // A row of more than 6 alike buttons (580 bag items) is tapped for its first ALIKE ones; the rest get one line.
  const ALIKE = 2;
  const kinds = {};
  for (const b of first) kinds[b.kind] = (kinds[b.kind] || 0) + 1;
  // Disabled ones are listed every time (no tap needed); of the rest, the first ALIKE are tapped.
  const tappedKind = {}, skipped = {};
  for (const b0 of first) {
    if (kinds[b0.kind] > 6 && b0.name[0] !== '#' && !b0.disabled) {
      tappedKind[b0.kind] = (tappedKind[b0.kind] || 0) + 1;
      if (tappedKind[b0.kind] > ALIKE) { (skipped[b0.kind] ??= { n: b0.n, name: b0.name, count: 0 }).count++; continue; }
    }
    if (rows.length) await back();
    // Find it again (the list can re-render): same place in the list with the same label, else the first such label.
    const list = await page.evaluate(({ roots, sel }) => window.__ux.list(roots, sel), { roots, sel: TAP_SEL });
    let b = list.find((x) => x.label === b0.label && x.name === b0.name);
    // A label that moves on its own (a "New" badge gone after the first look, a fresh Spark draft): same place, same kind.
    if (!b && list[b0.n]?.name === b0.name) b = list[b0.n];
    const row = { n: b0.n, name: b0.name, label: b0.label, what: '', dead: false };
    rows.push(row);
    if (!b) { row.what = 'gone after the screen came back (not tapped)'; continue; }
    const why = skip?.(b);
    if (why) { row.what = `not tapped: ${why}`; continue; }
    if (b.disabled) { row.what = `disabled${b.title ? ` ("${b.title}")` : ''}`; continue; }
    if (b.tag === 'a' && b.href && !b.href.startsWith('#')) { row.what = `link ${b.href} (not followed)`; continue; }
    const h = await page.$(`[data-uxt="${b.n}"]`);
    await h.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
    // Then clear of a sticky bar, as a thumb would scroll it (batch 16 step 4b).
    await page.evaluate((n) => window.__ux.clear(n), b.n);
    // What changes by itself in the same wait, then the tap.
    const s0 = await page.evaluate((n) => window.__ux.sig(n), b.n);
    await page.waitForTimeout(wait);
    const s1 = await page.evaluate((n) => window.__ux.sig(n), b.n);
    const noise = noiseOf(s0, s1);
    if (dialogs) dialogs.length = 0;
    let how = 'tap', hit = '';
    // tap(): a thumb on the button's middle; `hit` names what the thumb landed on when it isn't the button.
    const tap = async () => {
      const r = await h.boundingBox();
      if (!r) throw new Error('no box');
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      hit = await page.evaluate(([x, y, n]) => { const e = document.elementFromPoint(x, y); const me = document.querySelector(`[data-uxt="${n}"]`); return !e || !me || me === e || me.contains(e) || e.contains(me) ? '' : (e.id ? `#${e.id}` : e.tagName.toLowerCase()); }, [x, y, b.n]);
      await page.touchscreen.tap(x, y);
    };
    try {
      if (b.tag === 'select') await page.evaluate((e) => { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); }, h);
      // Touch, pointer and click events land on whatever is on top there, as on a phone (Playwright's own tap() waits
      // for a still page, which a running 3D fight never is).
      else await tap();
    } catch (e) {
      how = 'click (no tap: off screen)';
      await page.evaluate((e) => e.click(), h).catch(() => {});
    }
    await page.waitForTimeout(wait);
    let s2 = await page.evaluate((n) => window.__ux.sig(n), b.n);
    let what = diff(s1, s2, noise, { ownOnly });
    // Nothing: tap once more (a player would), and say so. Only a button dead on both taps fails.
    if (!what.length && b.tag !== 'select' && how === 'tap' && !b.current) {
      const first = hit ? ` (thumb landed on ${hit})` : '';
      await tap().catch(() => {});
      await page.waitForTimeout(wait);
      s2 = await page.evaluate((n) => window.__ux.sig(n), b.n);
      const again = diff(s1, s2, noise, { ownOnly });
      if (again.length) { what = [`first tap did nothing${first}, second: ${again.join('; ')}`]; row.missed = true; }
      else if (hit || first) what = [];
      if (!again.length && first) row.hit = first;
    }
    if (dialogs?.length) what.unshift(`asks "${dialogs[0].slice(0, 40)}"`);
    row.what = (how === 'tap' ? '' : `${how}: `) + (what.length ? what.join('; ') : `nothing${row.hit || ''}`);
    // Tapping the tab or option already chosen changes nothing by design.
    if (!what.length && b.current) row.what = 'already chosen (nothing to change)';
    else row.dead = !what.length;
    // A tap back() can't undo: start over from the screen's save.
    const startedRun = (s2.ids.includes('hud') && !s1.ids.includes('hud')) || (s2.run === 'running' && s1.run !== 'running');
    if (reset && (startedRun || s2.save.join('\n') !== save0.join('\n'))) await reset(save0);
  }
  for (const k of Object.values(skipped)) rows.push({ n: k.n, name: k.name, label: `and ${k.count} more alike`, what: `not tapped: alike to the ${ALIKE} tapped above`, dead: false });
  await back();
  return rows;
}

module.exports = { HELPERS, RESET_HOOK, reloadWith, tapAll, TAP_SEL };
