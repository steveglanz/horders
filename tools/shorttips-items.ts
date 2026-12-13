// Prints the one-line phone fight banners as JSON [{title, text}] for tools/shorttips.cjs (13 Dec 2026).
import * as D from '../sim/content/dungeon';
import { SHORT_TIP, SHORT_TITLE } from '../client/shorttips';

const E = D.ENCOUNTERS;
/** Boss-version tips and the banner title they show under. */
const VARIANTS: [string, string][] = [
  [D.KILN_DRAW_TIP, `${E.kilnMother.name} · ${D.KILN_VERSION.draw.name}`], [D.TURNING_FIRE_TIP, `${E.kilnMother.name} · ${D.KILN_VERSION.turning.name}`],
  [D.SEALED_VENTS_TIP, E.maelra.name], [D.SLUICETIDE_TIP, E.maelra.name], [D.CARRIED_LIGHT_TIP, E.lensmother.name], [D.GLINTFALL_TIP, E.lensmother.name],
  [D.CREEPING_RIME_TIP, E.nhevra.name], [D.EMBERDRIFT_TIP, E.nhevra.name], [D.OUTSURGE_TIP, E.hessa.name], [D.WHIRL_TIP, E.hessa.name],
  [D.HOMEWARD_TIP, E.ondrel.name], [D.IRONLOAD_TIP, E.ondrel.name], [D.ROLLING_TIP, E.ysmeret.name], [D.WANDER_TIP, E.ysmeret.name],
  [D.DIECUT_TIP, E.oskel.name], [D.PUNCH_TIP, E.oskel.name], [D.BANKED_TIP, E.vorhulm.name], [D.INHALE_TIP, E.vorhulm.name],
  [D.BRIMMING_TIP, E.grandmotherSlag.name], [D.OVERFLOW_TIP, E.grandmotherSlag.name], [D.COURT_TIP, E.regent.name], [D.TITHE_TIP, E.regent.name],
  [D.PLATE_SHIFT_TIP, E.colossus.name], [D.MILLSTONE_TIP, E.colossus.name],
];
const items = [
  ...Object.values(E).map((e) => ({ title: SHORT_TITLE[e.id] ?? e.name, text: SHORT_TIP[e.tip] ?? '(missing)' })),
  ...VARIANTS.map(([tip, title]) => ({ title, text: SHORT_TIP[tip] ?? '(missing)' })),
  ...Object.values(D.VISITORS).map((v) => ({ title: 'Visitors', text: D.visitorBanner(v.id, 'shrine', true).short })),
];
console.log(JSON.stringify(items));
