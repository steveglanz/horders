import { expect, it } from 'vitest';
import * as D from '../sim/content/dungeon';
import { SHORT_TITLE } from '../client/shorttips';

// Short phones (13 Dec 2026): a fight's banner is one line, so a long name has a shorter one.
it('short titles are for real fights and are shorter', () => {
  for (const [id, t] of Object.entries(SHORT_TITLE)) {
    const e = D.ENCOUNTERS[id as D.EncounterId];
    expect(e, id).toBeTruthy();
    expect(t!.length).toBeLessThan(e.name.length);
  }
});
