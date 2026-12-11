import { describe, expect, it } from 'vitest';
import { BackNav, isEdgeSwipe } from '../client/backnav';

/** A fake page: a stack of open layers and a history that fires popstate on back, like a browser. */
function rig() {
  const layers: string[] = [];
  const stack: unknown[] = [null];
  let nav!: BackNav;
  const hist = {
    pushState: (d: unknown) => { stack.push(d); },
    back: () => { if (stack.length > 1) { stack.pop(); nav.pop(); } },
  };
  nav = new BackNav({ away: () => layers.length > 0, closeTop: () => { layers.pop(); } }, hist);
  const open = (l: string) => { layers.push(l); nav.sync(); };
  const closeByButton = () => { layers.pop(); nav.sync(); };
  return { layers, stack, nav, hist, open, closeByButton };
}

describe('phone back closes what is open over the town', () => {
  it('back closes the open building and leaves no entry', () => {
    const r = rig();
    r.open('trade');
    expect(r.stack.length).toBe(2);
    r.hist.back();
    expect(r.layers).toEqual([]);
    expect(r.stack.length).toBe(1);
  });
  it('one back per layer: the bags over the Trade Hall, then the Trade Hall', () => {
    const r = rig();
    r.open('trade'); r.open('bag');
    expect(r.stack.length).toBe(2);
    r.hist.back();
    expect(r.layers).toEqual(['trade']);
    expect(r.stack.length).toBe(2);
    r.hist.back();
    expect(r.layers).toEqual([]);
    expect(r.stack.length).toBe(1);
  });
  it('closing by a button takes the entry off, and the pop it causes closes nothing', () => {
    const r = rig();
    r.open('trade'); r.open('bag');
    r.closeByButton();
    expect(r.layers).toEqual(['trade']);
    r.closeByButton();
    expect(r.layers).toEqual([]);
    expect(r.stack.length).toBe(1);
  });
  it('the in-app swipe goes through history only when something is open', () => {
    const r = rig();
    expect(r.nav.back()).toBe(false);
    r.open('journal');
    expect(r.nav.back()).toBe(true);
    expect(r.layers).toEqual([]);
  });
  it('an edge swipe starts at the left edge and travels right', () => {
    expect(isEdgeSwipe(8, 300, 120, 320)).toBe(true);
    expect(isEdgeSwipe(60, 300, 200, 300)).toBe(false);
    expect(isEdgeSwipe(8, 300, 40, 300)).toBe(false);
    expect(isEdgeSwipe(8, 300, 100, 420)).toBe(false);
  });
});
