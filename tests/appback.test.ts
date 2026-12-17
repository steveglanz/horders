import { describe, expect, it } from 'vitest';
import { backAction, type BackScreen } from '../client/appback';

const at = (s: Partial<BackScreen>): BackScreen => ({
  layer: false, sheet: false, run: false, end: false, draft: false, paused: false, home: false, ...s,
});

describe("Android's back button (batch 9 step 8)", () => {
  it('closes what is open over the town first', () => {
    expect(backAction(at({ layer: true, sheet: true, home: true }))).toBe('layer');
  });
  it('closes a sheet or Settings anywhere else', () => {
    expect(backAction(at({ sheet: true, run: true, end: true }))).toBe('sheet');
  });
  it('pauses a running delve', () => {
    expect(backAction(at({ run: true }))).toBe('pause');
  });
  it('never quits a delve: nothing on the pause menu or a Spark pick', () => {
    expect(backAction(at({ run: true, paused: true }))).toBe('stay');
    expect(backAction(at({ run: true, draft: true }))).toBe('stay');
  });
  it('goes to the town from the end screen', () => {
    expect(backAction(at({ run: true, end: true }))).toBe('town');
  });
  it('asks before leaving from the town or the wake screen', () => {
    expect(backAction(at({ home: true }))).toBe('ask');
  });
  it('does nothing on a screen it does not know (the 3D loading screen)', () => {
    expect(backAction(at({}))).toBe('stay');
  });
});
