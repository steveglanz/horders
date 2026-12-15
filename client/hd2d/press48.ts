// Batch 5 step 4 follow-up (teams/visuals.md item 25): the Pressworks' own foes in 3D, drawn as clay press tools
// (tools/kit/kitpress.py -> kitpress.ts) instead of the re-glazed set of the foe each fights as (client/reglaze.ts, which
// the 2D flat QA view still uses). The renderer lays these over the re-glazed sets.
import { kitAll, KIT_FOE_K, KIT_NO_RIM, type KitSet } from './kit';
import { PRESS_WEIGHT_KIT, MALLET_KIT, HAND_PRESS_KIT, GREASE_POT_KIT, MOULD_KIT, BLANK_KIT } from './kitpress';

const PRESS: Record<string, KitSet> = {
  pressWeight: PRESS_WEIGHT_KIT, mallet: MALLET_KIT, handPress: HAND_PRESS_KIT, greasePot: GREASE_POT_KIT, mould: MOULD_KIT, blank: BLANK_KIT,
};

/** The six Pressworks pixel sets, keyed by foe kind (frames decode lazily, on first read). */
export function pressSets(): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [key, kit] of Object.entries(PRESS)) {
    out[key] = kitAll({} as Record<string, unknown>, kit, KIT_FOE_K);
    KIT_NO_RIM.add(key);
  }
  return out;
}
