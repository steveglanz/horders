// Shared by tools/bagshand.cjs and tools/hallshand.cjs (batch 17 steps 6b, 6e): what a screen in the win screen's hand must
// not do. Serialised into the page, so it uses nothing from outside itself.
/** Runs in the page: fonts, cut words, small buttons and font-drawn marks inside `root`. */
function look(sel, phone) {
  const PIX = /^["']?(Jersey 10|Pixelify Sans|Silkscreen)/;
  const root = document.querySelector(sel);
  const vw = document.documentElement.clientWidth;
  const fonts = new Set(), cut = new Set(), small = new Set(), marks = new Set(), faint = new Set(); let words = 0;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, el = n.parentElement, t = n.textContent.trim();
    if (!t || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    words++;
    const cs = getComputedStyle(el);
    if (!PIX.test(cs.fontFamily)) fonts.add(`${el.className || el.id || el.tagName}: ${cs.fontFamily.split(',')[0]} "${t.slice(0, 24)}"`);
    // Words against the flat colour behind them (a gradient's own colour counts when it has one).
    for (let p = el; p; p = p.parentElement) {
      const c = getComputedStyle(p).backgroundColor.match(/[\d.]+/g).map(Number);
      if (c.length > 3 && c[3] < 1) continue;
      const lum = (q) => q.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
      const fg = cs.color.match(/[\d.]+/g).map(Number);
      if (cs.color.startsWith('rgb') && getComputedStyle(p).backgroundColor.startsWith('rgb')) { const [a, b] = [lum(fg), lum(c)].sort((x, y) => y - x); if ((a + 0.05) / (b + 0.05) < 3.5) faint.add(`${t.slice(0, 20)} ${((a + 0.05) / (b + 0.05)).toFixed(1)}`); }
      break;
    }
    if (/[✓✔✗❖◆★☆›‹→▲▼]|\p{Extended_Pictographic}/u.test(t)) marks.add(t.slice(0, 20));
    const r = document.createRange(); r.selectNodeContents(n);
    const box = r.getBoundingClientRect();
    if (box.left < -0.5 || box.right > vw + 0.5) cut.add(`off screen: ${t}`);
    for (let p = el; p && p !== root.parentElement; p = p.parentElement) {
      const b = p.getBoundingClientRect(), o = getComputedStyle(p);
      if ((o.overflowX !== 'visible' || o.clipPath !== 'none') && (box.right > b.right + 0.5 || box.left < b.left - 0.5)) cut.add(`cut: ${t}`);
      if (p.matches('button, .pill, .gtile, .bp-e, .seen-e, .item, .itile, .seat') && (box.right > b.right + 0.5 || box.left < b.left - 0.5 || box.bottom > b.bottom + 4 || box.top < b.top - 4)) cut.add(`over its plate: ${t}`);
    }
  }
  if (phone) for (const b of root.querySelectorAll('button, summary')) {
    const r = b.getBoundingClientRect();
    if (r.width && (r.height < 40 || r.width < 40)) small.add(`${b.textContent.trim().slice(0, 20) || b.id} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return { words, fonts: [...fonts], cut: [...cut], small: [...small], marks: [...marks], faint: [...faint], wide: document.documentElement.scrollWidth > vw + 1 || [root, ...root.querySelectorAll('#sheetBody, .sheet-panel, #bagList')].some((e) => e.scrollWidth > e.clientWidth + 1) };
}
module.exports = { look };
