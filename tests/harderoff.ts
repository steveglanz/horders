import { afterAll } from 'vitest';
import { HARDER } from '../sim/world';

/**
 * Mechanism tests pin exact hit sizes and foe health from before HARDER (12 Dec 2026). Calling this in a test file turns
 * HARDER off for that file only (vitest gives each file its own modules); tests/harder.test.ts covers HARDER itself.
 */
export function harderOff(): void {
  const hit = { ...HARDER.hit };
  const hp = { ...HARDER.hp };
  // At once, not in beforeAll: some files play their runs while vitest collects the tests.
  for (const k of Object.keys(HARDER.hit) as (keyof typeof HARDER.hit)[]) HARDER.hit[k] = 1;
  for (const k of Object.keys(HARDER.hp) as (keyof typeof HARDER.hp)[]) delete HARDER.hp[k];
  afterAll(() => {
    Object.assign(HARDER.hit, hit);
    Object.assign(HARDER.hp, hp);
  });
}
