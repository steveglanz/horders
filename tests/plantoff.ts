import { afterAll } from 'vitest';
import { PLANT } from '../sim/world';
import { BOT_PLANT } from '../sim/bot';

/**
 * Mechanism tests play seeded bot fights from before PLANT (plant to shoot, 13 Dec 2026). Calling this in a test file
 * turns PLANT off for that file only (vitest gives each file its own modules): ranged heroes shoot on the move at full
 * damage and bots never stop to shoot. tests/plant.test.ts covers PLANT itself; the fight-budget gate measures it.
 */
export function plantOff(): void {
  const classes = [...PLANT.classes];
  const pull = BOT_PLANT.pull;
  // At once, not in beforeAll: some files play their runs while vitest collects the tests.
  PLANT.classes.length = 0;
  BOT_PLANT.pull = -1;
  afterAll(() => {
    PLANT.classes.push(...classes);
    BOT_PLANT.pull = pull;
  });
}
