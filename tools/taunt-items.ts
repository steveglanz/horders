// Prints every boss taunt as JSON [{title, text}] for tools/tauntfit.cjs (batch 5 step 5, 15 Dec 2026).
import { ENEMIES } from '../sim/content/enemies';
import { COURT_TAUNTS } from '../sim/content/court';
import { KILN_TAUNTS } from '../sim/content/kilnmother';

const items = [
  // The Kiln Mother's lines are printed but not judged (KILN=1 judges them too): three were cut on main before this step.
  ...Object.values(KILN_TAUNTS).flat().map((text) => ({ title: ENEMIES.kilnMother.name, text, kiln: true })),
  ...Object.entries(COURT_TAUNTS).flatMap(([boss, says]) => Object.values(says).flat().map((text) => ({ title: ENEMIES[boss as keyof typeof ENEMIES].name, text }))),
];
console.log(JSON.stringify(items));
