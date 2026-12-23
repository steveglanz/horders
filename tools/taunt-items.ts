// Prints every boss taunt and boss arrival brief as JSON [{title, text}] for tools/tauntfit.cjs (batch 5 step 5 and
// batch 6 step 3, 15 Dec 2026).
import { ENEMIES } from '../sim/content/enemies';
import { COURT_TAUNTS } from '../sim/content/court';
import { KILN_TAUNTS } from '../sim/content/kilnmother';
import { BOSS_VERSION, ENCOUNTERS, bossTrickTitle } from '../sim/content/dungeon';
import { BOSS_BRIEFS, SHORT_TIP, SHORT_TITLE } from '../client/shorttips';
import { GLUT_LINES, ROLE_BRIEF } from '../client/herowords';

const items = [
  // The Kiln Mother's lines are printed but not judged (KILN=1 judges them too): three were cut on main before this step.
  ...Object.values(KILN_TAUNTS).flat().map((text) => ({ title: ENEMIES.kilnMother.name, text, kiln: true })),
  ...Object.entries(COURT_TAUNTS).flatMap(([boss, says]) => Object.values(says).flat().map((text) => ({ title: ENEMIES[boss as keyof typeof ENEMIES].name, text }))),
  // Batch 6 step 3: each boss's one-line arrival brief, beside the title a short phone shows with it (GameScene
  // encounterStart: "Rolling version" for a version boss, else the short name or the name). The Kiln Mother's first
  // fights (no version) show her name, so her base line is judged beside both.
  ...BOSS_BRIEFS.flatMap((b) => {
    const name = SHORT_TITLE[b.boss] ?? ENCOUNTERS[b.boss].name;
    const titles = b.ver ? [bossTrickTitle(BOSS_VERSION[b.boss].v[b.ver]), ...(b.boss === 'kilnMother' && b.ver === 'cataclysm' ? [name] : [])] : [name];
    return titles.map((title) => ({ title, text: SHORT_TIP[b.tip], brief: true, full: b.tip }));
  }),
  // Batch 17 step 11n: and the lines only one role or class gets.
  ...[...Object.entries(ROLE_BRIEF).flatMap(([id, by]) => Object.values(by).map((text) => ({ id, text }))), ...GLUT_LINES.map((text) => ({ id: 'vorhulm', text }))].map(({ id, text }) => {
    const boss = id as keyof typeof ENCOUNTERS;
    return { title: SHORT_TITLE[boss] ?? ENCOUNTERS[boss].name, text, brief: true, full: ENCOUNTERS[boss].tip };
  }),
];
console.log(JSON.stringify(items));
