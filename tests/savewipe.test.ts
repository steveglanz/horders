import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HeroProfile, newerHero, newHero, resetProgress, savedRuns } from '../sim/hero';
import { SAVE_WIPE, wipeSave, wipesSave } from '../sim/savewipe';

// Batch 7 step 6 (docs/design/save-wipe.md): the launch save wipe, built and off. Fixtures in tests/fixtures/savewipe/
// are also what tools/savewipe-db.sh feeds the SQL version (migration 0012), which must give the same saves.
const fixture = (name: string): HeroProfile => JSON.parse(readFileSync(join(__dirname, 'fixtures', 'savewipe', `${name}.json`), 'utf8'));
const T = 'the Early Kindler';

describe('launch save wipe', () => {
  it('is off in this build (epoch 0 wipes nothing)', () => {
    expect(SAVE_WIPE.epoch).toBe(0);
    const h = fixture('old-played');
    expect(wipesSave(h)).toBe(false);
    expect(wipeSave(h)).toBe(h);
  });

  it('wipes an old played save to the thank-you title only', () => {
    const w = wipeSave(fixture('old-played'), 1, T);
    expect(w).toEqual({ ...newHero(), epoch: 1, resets: 3, titles: [T], wear: { title: T } });
    expect(savedRuns(w)).toBe(0);
    expect(w.roster).toBeUndefined();
    expect(w.embers).toBe(0);
  });

  it('counts delves on any class, not only the one being played', () => {
    expect(wipeSave(fixture('old-roster-only'), 1, T).titles).toEqual([T]);
  });

  it('gives no title to a save that never delved', () => {
    const w = wipeSave(fixture('old-unplayed'), 1, T);
    expect(w).toEqual({ ...newHero(), epoch: 1, resets: 1 });
  });

  it('leaves a save from the launch epoch untouched', () => {
    const h = fixture('new-played');
    expect(wipeSave(h, 1, T)).toBe(h);
  });

  it('never wipes the same save twice', () => {
    const once = wipeSave(fixture('old-played'), 1, T);
    once.runs = 3; // played a little after the wipe
    expect(wipeSave(once, 1, T)).toBe(once);
  });

  it('a wiped save wins over an old copy with more progress, both ways round', () => {
    const old = fixture('old-played');
    const wiped = wipeSave(fixture('old-played'), 1, T);
    expect(newerHero(old, wiped)).toBe(wiped);
    expect(newerHero(wiped, old)).toBe(wiped);
    // An older build that only compares resets prefers it too (main.ts mergeCloud before epochs).
    expect(wiped.resets!).toBeGreaterThan(old.resets ?? 0);
  });

  it('a reset after the wipe keeps the epoch, so the wipe does not run again', () => {
    const wiped = wipeSave(fixture('old-played'), 1, T);
    const reset = resetProgress(wiped);
    expect(reset.epoch).toBe(1);
    expect(wipeSave(reset, 1, T)).toBe(reset);
  });

  it('the thank-you title passes the banned-word rules', () => {
    expect(SAVE_WIPE.title).toBe(T);
    expect(T).not.toMatch(/ancient|shadow|breaker|bane|sworn|born|forged|ember|cinder|ash|smolder|delver/i);
  });
});
