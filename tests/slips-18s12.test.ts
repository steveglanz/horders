import { describe, expect, it } from 'vitest';
import { ABILITY_ROLE, ALT_LIST_PIX, ALT_ROLE, LIST_PIX } from '../client/roleicons';
import { ALT_OPTIONS, CLASS_IDS } from '../sim/content/classes';

// Batch 18 step 12: "Flame Wave and Combustion use the identical starburst" in the pause list.
describe('the pause list gives each move of a class its own picture', () => {
  it.each(CLASS_IDS)('%s, its own moves and every option', (cls) => {
    const own = ABILITY_ROLE[cls].map((role, i) => LIST_PIX[cls]?.[i] ?? role);
    const options = ALT_OPTIONS[cls].map((o) => ALT_LIST_PIX[o.id] ?? ALT_ROLE[o.id]);
    const all = [...own, ...options];
    expect(new Set(all).size).toBe(all.length);
  });
});
