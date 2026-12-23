import { describe, expect, it } from 'vitest';
import { speaker, VOICE_ORDER, type Voices } from '../client/onemsg';

// Batch 16 step 5zzj (Steve, 22 Dec 2026: keep the UI tight): one message at a time in a fight.
const quiet: Voices = { hold: false, pop: false, warn: false, urgent: false, order: false, banner: false, coach: false };

describe('batch 16 step 5zzj', () => {
  it('the most pressing message speaks, and nobody does when all are quiet', () => {
    expect(speaker(quiet)).toBeUndefined();
    expect(speaker({ ...quiet, order: true, warn: true, coach: true })).toBe('warn'); // casual's cas-027
    expect(speaker({ ...quiet, banner: true, order: true })).toBe('order');
    expect(speaker({ ...quiet, banner: true, urgent: true })).toBe('urgent');
    expect(speaker({ hold: true, pop: true, warn: true, urgent: true, order: true, banner: true, coach: true })).toBe('hold');
    expect(new Set(VOICE_ORDER)).toEqual(new Set(Object.keys(quiet)));
  });
});
