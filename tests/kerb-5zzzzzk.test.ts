import { describe, expect, it } from 'vitest';
import { KERB } from '../client/hd2d/halls3d';
import { PLAYER_RADIUS } from '../sim/world';

describe('batch 16 step 5zzzzzk: the near walls are a kerb', () => {
  it('hides next to no floor where a hero can stand', () => {
    // The camera looks down so that a wall h tall hides 0.88 h of floor behind it (halls3d.ts); 70 world units to one of 3D.
    // Your feet stop PLAYER_RADIUS short of the wall, so only what is hidden past that covers them (it was 35).
    const hidden = (KERB.wall + KERB.cap) * 0.88 * 70;
    expect(hidden - PLAYER_RADIUS).toBeLessThan(5);
  });
});
