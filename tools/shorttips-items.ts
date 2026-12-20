// Prints the one-line phone fight banners as JSON [{title, text}] for tools/shorttips.cjs (13 Dec 2026).
import * as D from '../sim/content/dungeon';
import { BOSS_BRIEFS, SHORT_TIP, SHORT_TITLE } from '../client/shorttips';

const E = D.ENCOUNTERS;
/**
 * Boss-version tips and the boss they belong to. On a short phone a version boss's banner title is "<Version> version"
 * (GameScene's brief.shortTitle, batch 4 step 3), so that is the title checked here (batch 15 step 2: this list used
 * the old "<Boss> · <Version>" title, longer than any the game shows, and failed 3 tips that fit in play).
 */
const VERSION_TIPS: [string, D.EncounterId][] = [
  [D.KILN_DRAW_TIP, 'kilnMother'], [D.TURNING_FIRE_TIP, 'kilnMother'],
  [D.SEALED_VENTS_TIP, 'maelra'], [D.SLUICETIDE_TIP, 'maelra'], [D.CARRIED_LIGHT_TIP, 'lensmother'], [D.GLINTFALL_TIP, 'lensmother'],
  [D.CREEPING_RIME_TIP, 'nhevra'], [D.EMBERDRIFT_TIP, 'nhevra'], [D.OUTSURGE_TIP, 'hessa'], [D.WHIRL_TIP, 'hessa'],
  [D.HOMEWARD_TIP, 'ondrel'], [D.IRONLOAD_TIP, 'ondrel'], [D.ROLLING_TIP, 'ysmeret'], [D.WANDER_TIP, 'ysmeret'],
  [D.DIECUT_TIP, 'oskel'], [D.PUNCH_TIP, 'oskel'], [D.BANKED_TIP, 'vorhulm'], [D.INHALE_TIP, 'vorhulm'],
  [D.BRIMMING_TIP, 'grandmotherSlag'], [D.OVERFLOW_TIP, 'grandmotherSlag'], [D.COURT_TIP, 'regent'], [D.TITHE_TIP, 'regent'],
  [D.PLATE_SHIFT_TIP, 'colossus'], [D.MILLSTONE_TIP, 'colossus'],
];
/** The title the game shows over a version tip on a short phone: "<Version> version" when the boss has that version. */
const versionShortTitle = (tip: string, boss: D.EncounterId): string => {
  const brief = BOSS_BRIEFS.find((b) => b.tip === tip && b.boss === boss);
  const ver = brief?.ver ? D.BOSS_VERSION[boss]?.v[brief.ver] : undefined;
  return ver ? D.bossTrickTitle(ver) : E[boss].name;
};
const VARIANTS: [string, string][] = VERSION_TIPS.map(([tip, boss]) => [tip, versionShortTitle(tip, boss)]);
const items = [
  ...Object.values(E).map((e) => ({ title: SHORT_TITLE[e.id] ?? e.name, text: SHORT_TIP[e.tip] ?? '(missing)' })),
  ...VARIANTS.map(([tip, title]) => ({ title, text: SHORT_TIP[tip] ?? '(missing)' })),
  ...Object.values(D.VISITORS).map((v) => ({ title: 'Visitors', text: D.visitorBanner(v.id, 'shrine', true).short })),
];
console.log(JSON.stringify(items));
