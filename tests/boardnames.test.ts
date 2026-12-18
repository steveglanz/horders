// Security batch S step 4: migration 0015 keeps a board name only if it is "<class name> <level>" for the row's own
// class. The game's names come from client/main.ts myCard (`${CLASSES[cls].name} ${hero.level}`), so a class
// renamed here without 0015's list would put "A hero" on that class's board rows. tools/securitysqlcheck.sh runs the
// SQL itself on a scratch Postgres.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS } from '../sim/content/classes';
import { heroMaxLevel } from '../sim/hero';

const sql = readFileSync(new URL('../supabase/migrations/0015_board_names.sql', import.meta.url), 'utf8');
const shape = new RegExp(sql.match(/p_name ~ '([^']+)'/)![1]);

describe('board names (migration 0015)', () => {
  it('lists every class under its display name', () => {
    for (const id of CLASS_IDS) expect(sql).toMatch(new RegExp(`when '${id}'\\s+then '${CLASSES[id].name}'`));
  });
  it("lets every name the game sends through the shape check", () => {
    for (const id of CLASS_IDS) for (let lvl = 1; lvl <= heroMaxLevel(); lvl++) expect(`${CLASSES[id].name} ${lvl}`).toMatch(shape);
  });
});
