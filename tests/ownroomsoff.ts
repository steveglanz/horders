import { OWN_ROOMS } from '../sim/halls';

/**
 * Some tests pin exact spots on a seed's map from before each place had its own opening room (OWN_ROOMS, 23 Dec 2026).
 * Calling this rolls those old maps for the rest of the file (vitest gives each file its own modules), or until the
 * function it returns is called. tests/ownrooms.test.ts covers the new rooms.
 */
export function ownRoomsOff(): () => void {
  const was = { ...OWN_ROOMS };
  for (const k of Object.keys(OWN_ROOMS) as (keyof typeof OWN_ROOMS)[]) delete OWN_ROOMS[k];
  return () => { Object.assign(OWN_ROOMS, was); };
}
