/**
 * Vision v2, Checkpoint 1 (pillar 3, "short, fair, and it always pays"): the class-by-place bot matrix at average skill,
 * with the fight budgets and the 60% floor, and the merge gate built on it.
 *
 *   npx tsx tools/matrix.ts                      fast subset (MATRIX=fast): 5 classes x 6 launch places, a few seeds
 *   MATRIX=full npx tsx tools/matrix.ts          the full matrix (40 seeds per cell), run nightly in CI
 *   CHECK=1 npx tsx tools/matrix.ts              the merge gate: compares with tools/matrix-baseline.json, exit 1 on a fail
 *   UPDATE=1 npx tsx tools/matrix.ts             rewrites the baseline (commit it, and say why in the PR)
 *   PLACES=kiln,foundry CLASSES=lumen SEEDS=1-4  any slice; OUT=report.json writes the cell results as JSON
 *   BLUEPRINTS=all (or a,b ids)                  the main hero holds every Blueprint of its class and all 8 Relic Blueprints (a full CP4 pool)
 *   OMENS=a,b (or none, rotate)                  force Omens instead of the client's rotation (CP5 Omen grids)
 *   RULES=a,b (or none, tier)                    force tier rules instead of the tier's own (CP5 tier-rule grids)
 *   SLOW=1.5                                     test only: every foe has 1.5x health, to prove the gate fails a slow PR
 *   BOSSSLOW=1.3                                 test only: every boss has 1.3x health (a slower boss), same purpose
 *   SWEEP=1 [TIERS=4-15]                         batch 13 step 2: every tier a solo door offers (unlock tier to MAX_TIER,
 *                                                or TIERS), five classes, the nearest hero file at or under the tier; prints
 *                                                a place x tier x class table of boss medians and wins (no gate, no baseline);
 *                                                PLACES=hammerdeep,ashvents,... adds group places, each class leading its own
 *                                                Fill party (batch 13 step 3); PLACES=all sweeps all 12
 *   FIRST=1 (with SWEEP=1)                       batch 17 step 12f: a first visit to tier 15 in the five solo places, by climb-t15
 *   REPORT=dir                                   merges the OUT files in dir (the nightly jobs) into one report; sweep files
 *                                                (batch 13 step 4) get the sweep table and exit 1 on a boss outside SWEEP_BAND
 *
 * Average skill is reactBot(0.3 s, skill 1, forget 0.2, stepErr 0.5) for every hero (design.md), Halls maps (what
 * players get), Omens as the client rolls them (one week per seed), gear from tools/heroes/matrix (the skills team's
 * heroes-r2 files, n=0: a fresh climber at that tier). The Kiln at tier 1 plays a hero with no gear.
 *
 * Budgets (docs/design/vision/vision.md, "Fight budgets as a merge gate"): trash 15-30 s, named 30-45 s, boss 60-90 s.
 * The gate reads the median of each cell. Rules, see docs/design/fight-budgets.md:
 *   1. a cell inside a budget's ceiling may not go over it;
 *   2. a cell already over (the baseline says so) may not get more than 10% slower;
 *   3. the floor: in every place, each class wins at least 60% as often as the best class. A class over the floor may
 *      not drop under it, and one already under may not fall further (ratio down by more than 0.1);
 *   4. a boss fight inside its budget may not get more than 20% (and 5 s) slower than the baseline, so a slower boss
 *      fails even while it stays under 90 s (batch 4 step 1: most bosses at these tiers run 15-60 s).
 *   5. a bot-party cell (one `lead` per place and tier, batch 7 step 4; the raids also at tier 15, RAID_TOP) has no floor; its wins may not fall by more than WORSE_WINS
 *      (worseWins on the rows that play `gateSeeds`, 24 seeds, not 6).
 *   6. the boss budget's floor (batch 12 step 2): a boss cell at or over 60 s may not go under it, and one already under
 *      (the baseline says so) may not get more than 10% shorter. A boss is a fight, not a speed bump; trash and named
 *      keep their ceilings only.
 * The sim is deterministic per seed, so a changed number on the same seeds is the PR's doing, not noise.
 */
import { execSync } from 'child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { PLACE_HP, World, WorldOptions } from '../sim/world';
import { botChoose, reactBot } from '../sim/bot';
import { equippedItems, HeroProfile, toTreasures } from '../sim/hero';
import { DUNGEONS, DungeonId } from '../sim/content/dungeon';
import { ENEMIES } from '../sim/content/enemies';
import { BLUEPRINTS } from '../sim/content/emberwright';
import { BlueprintId, RELIC_BLUEPRINTS } from '../sim/content/relics';
import { BOT_FILL, fillClasses, standInGear } from '../sim/content/botfill';
import { botTree } from '../sim/content/trees';
import type { ClassId } from '../sim/content/emberwright';
import { toolOmens, toolRules } from './omenopt';
import { MAX_TIER } from '../sim/content/scaling';

export const CLASSES: ClassId[] = ['emberwright', 'duskblade', 'bulwark', 'lumen', 'slagbinder'];
/**
 * The six launch places (vision.md section 10, decision 4), each at its unlock tier, with the hero file for it, and
 * (batch 7 step 4) the six places batch 4 step 6c opened by level: one bot-party cell each (`lead`: an average-skill
 * lead with Fill with bots, as a solo player meets them), at a tier batch 6 step 1 measured and tuned (ENTRY_BOSS rows),
 * with that step's hero files (hero-t10 for the Ashvents and Pressworks, hero-t13 for the raids).
 */
export const PLACES: { place: DungeonId; tier: number; hero?: string; lead?: ClassId; /** Plays seeds 1 to this in the per-PR gate, where 6 say little (batch 16 step 5zzzzq). */ gateSeeds?: number }[] = [
  { place: 'kiln', tier: 1 },
  { place: 'foundry', tier: 4, hero: 'hero-t4' },
  // 24 seeds since the Fusion on the spot (25 Dec 2026), as Coldmarrow: on 6, bosses here swung 11-20 s while 24-40 seeds moved 1-6 s.
  { place: 'hammerdeep', tier: 4, hero: 'hero-t4', gateSeeds: 24 },
  { place: 'glarewell', tier: 7, hero: 'hero-t7', gateSeeds: 24 },
  // 24 seeds since batch 16 step 5zzzzzj: the Emberwright's boss swung 60 -> 37 s on 6 and 72 -> 77 s on 24 fresh ones.
  { place: 'coldmarrow', tier: 10, hero: 'hero-t10', gateSeeds: 24 },
  { place: 'wrackline', tier: 13, hero: 'climb-t13', gateSeeds: 24 },
  { place: 'ashvents', tier: 9, hero: 'hero-t10', lead: 'lumen', gateSeeds: 24 },
  { place: 'pressworks', tier: 10, hero: 'hero-t10', lead: 'lumen' },
  { place: 'crucible', tier: 12, hero: 'hero-t13', lead: 'lumen' },
  { place: 'hoard', tier: 12, hero: 'hero-t13', lead: 'lumen' },
  { place: 'smeltery', tier: 12, hero: 'hero-t13', lead: 'lumen', gateSeeds: 24 },
  { place: 'flue', tier: 12, hero: 'hero-t13', lead: 'lumen' },
];
/**
 * Batch 17 step 11m: the raids where a player first meets them. Their doors open by hero level (15-18) and a hero of that
 * level holds tier 15, so each raid also plays one Emberwright-led bot party there, with a hero of the door's own level
 * (hero-l15 to l18: tools/progression.ts played to that level). Every class has these files; the sweep plays them all (raidHero). The class differs from the row in PLACES, so a cell's
 * place/class key stays its own.
 */
export const RAID_TOP: typeof PLACES = [
  { place: 'crucible', tier: MAX_TIER, hero: 'hero-l15', lead: 'emberwright' },
  { place: 'hoard', tier: MAX_TIER, hero: 'hero-l16', lead: 'emberwright' },
  { place: 'smeltery', tier: MAX_TIER, hero: 'hero-l17', lead: 'emberwright' },
  { place: 'flue', tier: MAX_TIER, hero: 'hero-l18', lead: 'emberwright' },
];
/**
 * Batch 13 step 2: the tier sweep. The gate plays one tier per place; a solo door offers every tier from the place's
 * unlock tier to MAX_TIER. The sweep plays the five solo places (not the group/bot-party ones) at each of those tiers
 * with the nearest matrix hero file at or under the tier (hero-t2/t3/t4/t6/t7/t8/t9/t10/t13; tier 1 is the opening's gearless
 * hero).
 * Batch 16 step 3: hero-t2 and hero-t3 are a hero a player has there, not a gearless one. The Emberwright's are real
 * saves of the built game (tools/firsthour.cjs SAVE_DIR=... SEED=7, average-skill autopilot): go-2 entering the Foundry
 * at tier 2, go-4 entering Glarewell at tier 3. The other classes are a second character (switchClass: own level and
 * gear, starts at the Kiln tier 1 with nothing): tools/progression.ts SNAP=2,3, the way the t4-t13 files were made.
 * 22 Dec 2026: hero-t7/8/9 too (tiers 7-9 played hero-t6, up to three tiers behind on gear). The Emberwright's are real
 * saves (tools/firsthour.cjs SAVE_DIR=... SEED=8: go-10, go-11, go-12, unworn items dropped), the other classes'
 * tools/progression.ts SNAP=7,8,9. The Hammerdeep's rows and the solo places' shares at tiers 7-9 are fitted to them.
 */
export const SWEEP_HEROES = [2, 3, 4, 6, 7, 8, 9, 10, 13];
export const sweepHero = (tier: number): string | undefined => {
  const h = [...SWEEP_HEROES].reverse().find((t) => t <= tier);
  return h ? `hero-t${h}` : undefined;
};
/**
 * Batch 17 step 12b (23 Dec 2026): the Wrackline is where a hero climbs through hour two, and hero-t10/hero-t13 are not that
 * hero (the Emberwright's hero-t13 is level 19, a real save at tier 13 is level 9-11). Its tiers 11-14, and its gate row,
 * play climb-t11 to climb-t14. The Emberwright's are real saves (tools/firsthour.cjs SAVE_DIR=... SEED=8: go-15, go-19,
 * go-20, go-29, unworn items dropped), the other classes' tools/progression.ts SNAP=11,12,13,14.
 * Batch 17 step 12d: so do the other four solo places' tiers 11-14. Tier 15 plays hero-t13 everywhere: a hero stays there for good.
 * Batch 17 step 12f: the first visit to tier 15 plays climb-t15 (FIRST=1). The Emberwright's is seed 8's go-33, level 11.
 */
export const CLIMB_TIERS: Partial<Record<DungeonId, number[]>> = Object.fromEntries(['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'].map((p) => [p, [11, 12, 13, 14]]));
const soloHero = (place: DungeonId, tier: number): string | undefined => (CLIMB_TIERS[place]?.includes(tier) ? `climb-t${tier}` : sweepHero(tier));
/**
 * A door that opens by hero level (openLevel: the Ashvents at 9, the Pressworks at 12, the raids 15-18) never sees a hero
 * under that level, so its sweep never plays a file under the gate row's own (hero-t10 for the Ashvents at t7-9, whose
 * hero-t6 files are level 4-5).
 */
const lateHero = (tier: number, floor?: string): string | undefined => {
  const t = sweepHero(tier);
  const n = (h?: string) => Number(h?.slice(6) ?? 0);
  return n(floor) > n(t) ? floor : t;
};
/**
 * 24 Dec 2026: the raids' sweep plays each class at the door's own level (RAID_TOP's file: hero-l15 to l18) at every tier.
 * hero-t13 is gear 22-28 there, no hero who can open the door (gear 30-34), and read the Emberwright's tier 15 bosses at
 * 125-142 s (really 67-70) and her lower tiers' at 48-71 s (really 24-41).
 */
const raidHero = (place: DungeonId): string | undefined => RAID_TOP.find((r) => r.place === place)?.hero;
/**
 * Batch 13 step 3: a group place joins the sweep only when PLACES names it. Each class then leads its own party as the
 * gate plays that place: the Hammerdeep with the classes fillClasses gives it, each in its own hero file; a bot-party
 * place (a `lead` row: Ashvents, Pressworks, raids) with Fill with bots (`bots`).
 */
export function sweepCells(tiers?: number[], only?: DungeonId[]): { place: DungeonId; tier: number; hero?: string; bots?: boolean }[] {
  const out: { place: DungeonId; tier: number; hero?: string; bots?: boolean }[] = [];
  for (const p of PLACES) {
    const group = !!p.lead || DUNGEONS[p.place].style === 'group';
    if (only ? !only.includes(p.place) : group) continue;
    for (let t = DUNGEONS[p.place].unlockTier; t <= MAX_TIER; t++) if (!tiers || tiers.includes(t)) out.push({ place: p.place, tier: t, hero: p.lead ? raidHero(p.place) ?? lateHero(t, p.hero) : soloHero(p.place, t), ...(p.lead ? { bots: true } : {}) });
  }
  return out;
}

/** Batch 17 step 12f: a first visit to the last tier (FIRST_TOP in sim/world.ts), played by climb-t15, a hero who just opened it. */
export function firstTopCells(only?: DungeonId[]): { place: DungeonId; tier: number; hero?: string; bots?: boolean }[] {
  return sweepCells([MAX_TIER]).filter((c) => !only || only.includes(c.place)).map((c) => ({ ...c, hero: `climb-t${MAX_TIER}` }));
}

/**
 * Batch 13 step 4: the nightly sweep's fail band. It plays 1-2 seeds a tier, so it fails only a boss median under 50 s or
 * over 100 s (a margin for few seeds); outside 60-90 s and under the floor are listed, not failed. The per-PR gate keeps
 * the 60-90 s rule on its own tiers.
 */
export const SWEEP_BAND = [50, 100] as const;

/** The sweep's misses: `fails` (boss median outside SWEEP_BAND, the job goes red) and `notes` (outside 60-90 s, under the floor, no win). */
export function sweepMisses(cells: Cell[]): { fails: string[]; notes: string[] } {
  const fails: string[] = [], notes: string[] = [];
  for (const k of new Set(cells.map((c) => `${c.place}:${c.tier}`))) {
    const here = cells.filter((c) => `${c.place}:${c.tier}` === k);
    const best = Math.max(...here.map((c) => c.wins / c.seeds));
    for (const c of here) {
      const at = `${c.place} t${c.tier} ${c.cls}`, b = c.median.boss;
      if (b === null) notes.push(`${at}: no win (${c.wins}/${c.seeds})`);
      else if (b < SWEEP_BAND[0] || b > SWEEP_BAND[1]) fails.push(`${at}: boss ${b} s (fail band ${SWEEP_BAND.join('-')} s)`);
      else if (b < BUDGET.boss[0] || b > BUDGET.boss[1]) notes.push(`${at}: boss ${b} s (budget ${BUDGET.boss.join('-')} s)`);
      if (best > 0 && c.wins / c.seeds / best < FLOOR) notes.push(`${at}: wins ${c.wins}/${c.seeds}, ${pct(c.wins / c.seeds / best)} of the best class (floor ${pct(FLOOR)})`);
    }
  }
  return { fails, notes };
}

/** The sweep's report: the table, then the fails and the notes. */
export function sweepReport(cells: Cell[], seeds: string): string {
  const { fails, notes } = sweepMisses(cells);
  return `## Boss tier sweep (seeds ${seeds}, average skill)\n\nBoss median s (wins). Budget ${BUDGET.boss.join('-')} s: ▽ under, ▲ over; ✗ under the ${pct(FLOOR)} floor at that tier.\n\n${sweepTable(cells)}\n\n`
    + `### Outside the ${SWEEP_BAND.join('-')} s fail band: ${fails.length}\n\n${fails.map((f) => `- ${f}`).join('\n')}\n\n`
    + `### Outside ${BUDGET.boss.join('-')} s, under the floor or no win (listed, not failed): ${notes.length}\n\n${notes.map((f) => `- ${f}`).join('\n')}\n`;
}

/** The sweep's table: one row per place and tier, each class's boss median (s) and wins, a mark outside 60-90 s or under the floor. */
export function sweepTable(cells: Cell[]): string {
  const rows = [`| Place | Tier | ${CLASSES.join(' | ')} |`, `|---|---|${CLASSES.map(() => '---').join('|')}|`];
  const keys = [...new Set(cells.map((c) => `${c.place}:${c.tier}`))];
  for (const k of keys) {
    const here = cells.filter((c) => `${c.place}:${c.tier}` === k);
    const best = Math.max(...here.map((c) => c.wins / c.seeds));
    const cell = (cls: ClassId) => {
      const c = here.find((x) => x.cls === cls);
      if (!c) return '';
      const b = c.median.boss;
      const t = b === null ? '-' : b < BUDGET.boss[0] ? `${b} ▽` : b > BUDGET.boss[1] ? `**${b}** ▲` : `${b}`;
      const floor = best > 0 && c.wins / c.seeds / best < FLOOR ? ' ✗' : '';
      return `${t} (${c.wins}/${c.seeds}${floor})`;
    };
    const [place, tier] = k.split(':');
    rows.push(`| ${place} | ${tier} | ${CLASSES.map(cell).join(' | ')} |`);
  }
  return rows.join('\n');
}

export const BUDGET = { trash: [15, 30], named: [30, 45], boss: [60, 90] } as const;
export type Kind = keyof typeof BUDGET;
export const FLOOR = 0.6;
/** Rule 2 and 3 slack for cells that already miss. */
export const WORSE_TIME = 1.1;
export const WORSE_RATIO = 0.1;
/** Rule 4: a boss inside its budget may grow by this share of its baseline median, and by at least BOSS_SLACK_S seconds. */
export const WORSE_BOSS = 1.2;
export const BOSS_SLACK_S = 5;
/** Rule 5: a lone bot-party cell (no other class to hold a floor against) may lose at most this many more seeds. */
export const WORSE_WINS = 2;
/** Rule 5 on a row that plays more than 6 seeds: luck grows with the square root of the runs, so 24 seeds may lose 4. */
export const worseWins = (seeds: number): number => Math.floor(WORSE_WINS * Math.sqrt(Math.max(1, seeds / 6)));

export interface Cell {
  place: DungeonId;
  tier: number;
  cls: ClassId;
  seeds: number;
  wins: number;
  /** Median seconds per fight kind (trash and named over every cleared pack, boss over wins), null if none. */
  median: Record<Kind, number | null>;
  /** Fights measured per kind. */
  n: Record<Kind, number>;
  /** Median delve length on wins, s. */
  delve: number | null;
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

const heroFile = (cls: ClassId, file?: string): HeroProfile | null => {
  if (!file) return null;
  const f = new URL(`./heroes/matrix/${cls}/${file}.json`, import.meta.url);
  // The files go through the CP6 Treasure converter, as a player's save does on load (treasures.md "Old saves").
  return existsSync(f) ? toTreasures(JSON.parse(readFileSync(f, 'utf8'))) : null;
};

/** One run: wins, and seconds per fight by kind. */
/** `spy` sees every draft before the pick (tools/sparkshare.ts counts what was offered and taken); `world` is the run's end state. */
export function playRun(place: DungeonId, tier: number, cls: ClassId, seed: number, hero?: string, bots = false, spy?: (w: World, hero: number, pick: number) => void, firstClear = false): { win: boolean; time: number; fights: Record<Kind, number[]>; world: World } {
  const gearOf = (c: ClassId) => {
    const h = heroFile(c, hero);
    return h ? { gear: equippedItems(h), passives: h.passives } : {};
  };
  const main = heroFile(cls, hero);
  const group = DUNGEONS[place].style === 'group';
  // A group place: the class plays with the party Fill with bots gives it (batch 12 step 3a), the classes the game picks
  // (fillClasses), each in its own matrix hero file.
  const rest = group ? fillClasses([{ cls }]) : [];
  // Fill with bots (batch 7 step 4): bot allies as the client builds them (sim/content/botfill.ts), stand-in gear from
  // the lead's file, the lead's level and a bot talent tree, and the fill guardrails on (fillBots).
  const fill = bots && main ? fillClasses([{ cls }]).map((c) => ({
    cls: c, name: `${c} (bot)`, gear: standInGear(equippedItems(main), BOT_FILL.gearScale), passives: botTree(c, main.level - 1), unlockLevel: main.level,
  })) : undefined;
  const opts: WorldOptions = {
    seed, dungeon: place, tier, cls, halls: true, ...(firstClear ? { firstClear } : {}), omens: toolOmens(tier, seed, { OMENS: process.env.OMENS ?? 'rotate' }), rules: toolRules(tier),
    ...(main ? { gear: equippedItems(main), passives: main.passives, heroLevel: main.level, nextItemId: main.nextItemId } : {}),
    ...(fill ? { party: fill, partySize: 1 + fill.length, fillBots: fill.length, unlockLevel: main!.level }
      : group ? { party: rest.map((c, k) => ({ cls: c, name: `${c}${k + 1}`, ...gearOf(c) })) } : {}),
    // BLUEPRINTS=all: the main hero holds every Blueprint of its class (1.0 CP4, a full pool), for a one-off check.
    ...(process.env.BLUEPRINTS ? { blueprints: process.env.BLUEPRINTS === 'all' ? [...BLUEPRINTS[cls].map((b) => b.id), ...RELIC_BLUEPRINTS] : process.env.BLUEPRINTS.split(',') as BlueprintId[] } : {}),
  };
  const w = new World(opts);
  const drive = w.heroes.map((_, i) => reactBot(0.3, 1, { forget: 0.2, stepErr: 0.5, salt: seed * 16 + i }));
  const fights: Record<Kind, number[]> = { trash: [], named: [], boss: [] };
  const woke: number[] = [];
  let bossAt = 0;
  while (w.state !== 'ended' && w.time < 1500) {
    if (w.state === 'draft') {
      const h = Math.max(0, w.heroes.findIndex((_, i) => w.choicesOf(i).length > 0));
      w.use(h);
      const pick = botChoose(w);
      if (spy) { w.use(h); spy(w, h, pick); w.use(0); }
      w.choose(pick, h);
      continue;
    }
    const inputs = w.heroes.map((_, i) => {
      w.use(i);
      const inp = drive[i](w);
      w.use(0);
      return inp;
    });
    w.step(inputs.length === 1 ? inputs[0] : inputs);
    for (const ev of w.events) if (ev.type === 'bossSpawn' && !bossAt) bossAt = w.time;
    w.halls?.packs.forEach((p, k) => {
      if (p.state === 'awake' && woke[k] === undefined) woke[k] = w.time;
      if (p.state === 'cleared' && woke[k] !== undefined && woke[k] >= 0) {
        // C (named), D (hard) and E (door guard) are the named-fight budget; A, B and side packs are trash.
        // Job rooms (top ten idea 6) keep their own 25-45 s budget (a hearth holds 25 s by rule), so they stay out of the
        // trash median; the job probe checks them, /mnt/project-files/horders/design/job-places/jobplaces.ts (docs/design/top-ten.md idea 6).
        if (p.enc !== 'shrine' && !p.job) fights[p.gate === 'named' || p.role === 'C' || p.role === 'D' || p.role === 'E' ? 'named' : 'trash'].push(w.time - woke[k]);
        woke[k] = -1;
      }
    });
  }
  const win = w.summary().victory;
  if (win && bossAt) fights.boss.push(w.time - bossAt);
  return { win, time: w.time, fights, world: w };
}

export function playCell(place: DungeonId, tier: number, cls: ClassId, seeds: number[], hero?: string, bots = false, firstClear = false): Cell {
  const all: Record<Kind, number[]> = { trash: [], named: [], boss: [] };
  const delves: number[] = [];
  let wins = 0;
  for (const seed of seeds) {
    const r = playRun(place, tier, cls, seed, hero, bots, undefined, firstClear);
    if (r.win) { wins++; delves.push(r.time); }
    for (const k of Object.keys(all) as Kind[]) all[k].push(...r.fights[k]);
  }
  const kinds = Object.keys(all) as Kind[];
  return {
    place, tier, cls, seeds: seeds.length, wins,
    median: Object.fromEntries(kinds.map((k) => [k, median(all[k])])) as Cell['median'],
    n: Object.fromEntries(kinds.map((k) => [k, all[k].length])) as Cell['n'],
    delve: median(delves),
  };
}

/** Cells that are compared with each other: the same place at the same tier. */
const rowOf = (c: Cell) => `${c.place}:${c.tier}`;

/** Each class's wins as a share of the best class's wins in that place and tier (1 if nobody wins). */
export function floorRatios(cells: Cell[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of new Set(cells.map(rowOf))) {
    const here = cells.filter((c) => rowOf(c) === row);
    const best = Math.max(...here.map((c) => c.wins / c.seeds));
    for (const c of here) out.set(`${c.place}/${c.cls}`, best > 0 ? c.wins / c.seeds / best : 1);
  }
  return out;
}

/** The gate: every rule a cell breaks against the baseline (empty = pass). */
export function gate(now: Cell[], base: Cell[]): string[] {
  const fails: string[] = [];
  const key = (c: Cell) => `${c.place}/${c.cls}`;
  const was = new Map(base.map((c) => [key(c), c]));
  const rNow = floorRatios(now), rWas = floorRatios(base);
  for (const c of now) {
    const b = was.get(key(c));
    if (!b) continue;
    for (const k of Object.keys(BUDGET) as Kind[]) {
      const t = c.median[k], tb = b.median[k], cap = BUDGET[k][1];
      if (t === null) continue;
      // Rule 6: the boss floor.
      if (k === 'boss') {
        const floor = BUDGET.boss[0];
        if ((tb === null || tb >= floor) && t < floor) fails.push(`${key(c)} boss: median ${t} s is under the ${floor} s budget floor (was ${tb ?? '-'} s)`);
        else if (tb !== null && tb < floor && t < tb / WORSE_TIME) fails.push(`${key(c)} boss: median ${t} s, already under the ${floor} s floor at ${tb} s, is more than ${Math.round((WORSE_TIME - 1) * 100)}% shorter`);
      }
      if (tb === null || tb <= cap) {
        if (t > cap) fails.push(`${key(c)} ${k}: median ${t} s is over the ${cap} s budget (was ${tb ?? '-'} s)`);
        else if (k === 'boss' && tb !== null && t > Math.max(tb * WORSE_BOSS, tb + BOSS_SLACK_S)) fails.push(`${key(c)} boss: median ${t} s is more than ${Math.round((WORSE_BOSS - 1) * 100)}% slower than the baseline's ${tb} s`);
      } else if (t > tb * WORSE_TIME) fails.push(`${key(c)} ${k}: median ${t} s, already over budget at ${tb} s, is more than ${Math.round((WORSE_TIME - 1) * 100)}% slower`);
    }
    // Rule 5: a place and tier with one cell (a bot-party place) has no floor to hold; its wins may not fall by more than WORSE_WINS.
    if (now.filter((o) => rowOf(o) === rowOf(c)).length === 1 && base.filter((o) => rowOf(o) === rowOf(b)).length === 1) {
      if (c.wins < b.wins - worseWins(b.seeds)) fails.push(`${key(c)} wins: ${c.wins}/${c.seeds}, down more than ${worseWins(b.seeds)} from the baseline's ${b.wins}/${b.seeds}`);
      continue;
    }
    const r = rNow.get(key(c))!, rb = rWas.get(key(c)) ?? 1;
    if (rb >= FLOOR && r < FLOOR) fails.push(`${key(c)} floor: wins ${c.wins}/${c.seeds} are ${pct(r)} of the best class (floor ${pct(FLOOR)}, was ${pct(rb)})`);
    else if (rb < FLOOR && r < rb - WORSE_RATIO - 1e-9) fails.push(`${key(c)} floor: already under, fell from ${pct(rb)} to ${pct(r)} of the best class`);
  }
  return fails;
}

/** tools/matrix-baseline.json: the gate's reference cells, with how and from what they were made. */
export interface Baseline { seeds: string; made?: { commit: string; date: string; command: string }; cells: Cell[] }

/** The cells of `prev` with every cell in `now` put in its place, in PLACES then CLASSES order. */
export function mergeBaseline(prev: Cell[], now: Cell[], seeds: string, madeBy?: Baseline['made']): Baseline {
  const key = (c: Cell) => `${c.place}/${c.cls}`;
  const by = new Map(prev.map((c) => [key(c), c]));
  for (const c of now) by.set(key(c), c);
  const order = (c: Cell) => PLACES.findIndex((p) => p.place === c.place) * 10 + CLASSES.indexOf(c.cls);
  return { seeds, ...(madeBy ? { made: madeBy } : {}), cells: [...by.values()].sort((a, b) => order(a) - order(b)) };
}

/** The commit the baseline was played on (plus "+ changes" when the tree is dirty), the date and the command. */
function made(): Baseline['made'] {
  let commit = 'unknown';
  try {
    commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    if (execSync('git status --porcelain -- sim tools ":!tools/matrix-baseline.json"', { encoding: 'utf8' }).trim()) commit += ' + uncommitted changes';
  } catch { /* not a git checkout */ }
  const vars = ['PLACES', 'CLASSES', 'SEEDS'].filter((k) => process.env[k]).map((k) => `${k}=${process.env[k]} `).join('');
  return { commit, date: new Date().toISOString().slice(0, 10), command: `UPDATE=1 ${vars}npx tsx tools/matrix.ts` };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** A markdown table: wins, floor ratio and median seconds per kind, with a mark on every miss. */
export function table(cells: Cell[]): string {
  const ratios = floorRatios(cells);
  const mark = (k: Kind, t: number | null) => (t === null ? '-' : t > BUDGET[k][1] ? `**${t}** ▲` : t < BUDGET[k][0] ? `${t} ▽` : `${t}`);
  const rows = ['| Place (tier) | Class | Wins | Floor | Trash | Named | Boss | Delve |', '|---|---|---|---|---|---|---|---|'];
  for (const c of cells) {
    const r = ratios.get(`${c.place}/${c.cls}`)!;
    rows.push(`| ${c.place} (t${c.tier}) | ${c.cls} | ${c.wins}/${c.seeds} | ${r < FLOOR ? `**${pct(r)}** ✗` : pct(r)} | ${mark('trash', c.median.trash)} | ${mark('named', c.median.named)} | ${mark('boss', c.median.boss)} | ${c.delve === null ? '-' : `${Math.floor(c.delve / 60)}:${String(Math.round(c.delve % 60)).padStart(2, '0')}`} |`);
  }
  return rows.join('\n');
}

const range = (s: string): number[] => s.split(',').flatMap((p) => {
  const [a, b] = p.split('-').map(Number);
  return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a];
});

/** Seeds per cell: the fast subset per PR, the full matrix nightly. */
export const SEEDS = { fast: '1-6', full: '1-40' };

function main(): void {
  const env = process.env;
  // REPORT=dir: merge the OUT files in dir (the nightly jobs, one per cell) into one table, floor and budget list.
  if (env.REPORT) {
    const files = readdirSync(env.REPORT).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${env.REPORT}/${f}`, 'utf8')) as { mode?: string; seeds?: number[]; cells: Cell[] });
    // Batch 13 step 4: sweep files (the nightly tier sweep) get the sweep report, and a boss outside SWEEP_BAND fails it.
    const sweep = files.filter((f) => f.mode === 'sweep');
    if (sweep.length) {
      const order = (c: Cell) => PLACES.findIndex((p) => p.place === c.place) * 100 + c.tier;
      const sc = sweep.flatMap((f) => f.cells).sort((a, b) => order(a) - order(b) || CLASSES.indexOf(a.cls) - CLASSES.indexOf(b.cls));
      const s = sweep[0].seeds ?? [];
      const out = sweepReport(sc, s.length > 1 ? `${s[0]}-${s[s.length - 1]}` : `${s[0] ?? '-'}`);
      console.log(out);
      if (env.SUMMARY) writeFileSync(env.SUMMARY, out, { flag: 'a' });
      if (sweepMisses(sc).fails.length) process.exitCode = 1;
      if (sweep.length === files.length) return;
    }
    const cells = files.filter((f) => f.mode !== 'sweep').flatMap((f) => f.cells);
    const order = (c: Cell) => PLACES.findIndex((p) => p.place === c.place) * 10 + CLASSES.indexOf(c.cls);
    cells.sort((a, b) => order(a) - order(b));
    const ratios = floorRatios(cells);
    const misses = cells.flatMap((c) => [
      ...(Object.keys(BUDGET) as Kind[]).filter((k) => (c.median[k] ?? 0) > BUDGET[k][1]).map((k) => `${c.place}/${c.cls} ${k} ${c.median[k]} s (budget ${BUDGET[k][1]} s)`),
      ...(c.median.boss !== null && c.median.boss < BUDGET.boss[0] ? [`${c.place}/${c.cls} boss ${c.median.boss} s (floor ${BUDGET.boss[0]} s)`] : []),
      ...(ratios.get(`${c.place}/${c.cls}`)! < FLOOR ? [`${c.place}/${c.cls} floor ${pct(ratios.get(`${c.place}/${c.cls}`)!)} of the best class`] : []),
    ]);
    const out = `## Fight-budget matrix (${cells[0]?.seeds ?? 0} seeds per cell, average skill)\n\nMedian seconds. Budgets: trash ${BUDGET.trash.join('-')}, named ${BUDGET.named.join('-')}, boss ${BUDGET.boss.join('-')}; ▲ over, ▽ under. Floor: wins as a share of the best class in that place, ${pct(FLOOR)} minimum.\n\n${table(cells)}\n\n### Out of budget or under the floor: ${misses.length}\n\n${misses.map((m) => `- ${m}`).join('\n')}\n`;
    console.log(out);
    if (env.SUMMARY) writeFileSync(env.SUMMARY, out, { flag: 'a' });
    return;
  }
  if (env.SLOW) for (const e of Object.values(ENEMIES)) e.hp *= Number(env.SLOW);
  if (env.BOSSSLOW) for (const id of Object.keys(DUNGEONS) as DungeonId[]) PLACE_HP[id] = { ...PLACE_HP[id], foes: PLACE_HP[id]?.foes ?? 1, boss: (PLACE_HP[id]?.boss ?? 1) * Number(env.BOSSSLOW) };
  if (env.SWEEP === '1') {
    const seeds = range(env.SEEDS ?? '1-3');
    const classes = env.CLASSES ? (env.CLASSES.split(',') as ClassId[]) : CLASSES;
    const cells: Cell[] = [];
    const t0 = Date.now();
    const only = env.PLACES === 'all' ? PLACES.map((p) => p.place) : env.PLACES ? (env.PLACES.split(',') as DungeonId[]) : undefined;
    const first = env.FIRST === '1';
    for (const p of first ? firstTopCells(only) : sweepCells(env.TIERS ? range(env.TIERS) : undefined, only)) for (const cls of classes) {
      const c = playCell(p.place, p.tier, cls, seeds, p.hero, !!p.bots, first);
      cells.push(c);
      console.error(`${p.place} t${p.tier} ${cls} (${p.hero ?? 'no gear'}): ${c.wins}/${c.seeds} boss ${c.median.boss} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
    const out = sweepReport(cells, env.SEEDS ?? '1-3');
    console.log(out);
    if (env.OUT) writeFileSync(env.OUT, JSON.stringify({ mode: 'sweep', seeds, cells }, null, 1) + '\n');
    if (env.SUMMARY) writeFileSync(env.SUMMARY, out, { flag: 'a' });
    return;
  }
  const mode = env.MATRIX === 'full' ? 'full' : 'fast';
  const seeds = range(env.SEEDS ?? SEEDS[mode]);
  const all = [...PLACES, ...RAID_TOP];
  const places = env.PLACES ? all.filter((p) => env.PLACES!.split(',').includes(p.place)) : all;
  const classes = env.CLASSES ? (env.CLASSES.split(',') as ClassId[]) : CLASSES;
  const cells: Cell[] = [];
  const t0 = Date.now();
  for (const p of places) for (const cls of classes) {
    if (p.lead && p.lead !== cls) continue;
    const c = playCell(p.place, p.tier, cls, !env.SEEDS && mode === 'fast' && p.gateSeeds ? range(`1-${p.gateSeeds}`) : seeds, p.hero, !!p.lead);
    cells.push(c);
    console.error(`${p.place} t${p.tier} ${cls}: ${c.wins}/${c.seeds} trash ${c.median.trash} named ${c.median.named} boss ${c.median.boss} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  const report = `## Fight-budget matrix (${mode}, seeds ${env.SEEDS ?? SEEDS[mode]}, average skill)\n\nMedian seconds. Budgets: trash ${BUDGET.trash.join('-')}, named ${BUDGET.named.join('-')}, boss ${BUDGET.boss.join('-')}; ▲ over, ▽ under. Floor: wins as a share of the best class in that place, ${pct(FLOOR)} minimum.\n\n${table(cells)}\n`;
  console.log(report);
  if (env.OUT) writeFileSync(env.OUT, JSON.stringify({ mode, seeds, cells }, null, 1) + '\n');
  if (env.SUMMARY) writeFileSync(env.SUMMARY, report, { flag: 'a' });
  const basePath = new URL('./matrix-baseline.json', import.meta.url);
  if (env.UPDATE === '1') {
    // A PLACES/CLASSES slice replaces only its own cells, so places can be refreshed one at a time (or in parallel runs).
    const seedsUsed = env.SEEDS ?? SEEDS[mode];
    const prev = existsSync(basePath) ? (JSON.parse(readFileSync(basePath, 'utf8')) as Baseline) : undefined;
    if (prev && prev.seeds !== seedsUsed && (env.PLACES || env.CLASSES)) throw new Error(`the baseline uses seeds ${prev.seeds}; a slice must use the same seeds`);
    writeFileSync(basePath, JSON.stringify(mergeBaseline(prev?.seeds === seedsUsed ? prev.cells : [], cells, seedsUsed, made()), null, 1) + '\n');
    console.log('baseline written: tools/matrix-baseline.json');
  }
  if (env.CHECK === '1') {
    const base = JSON.parse(readFileSync(basePath, 'utf8')) as Baseline;
    if (base.seeds !== (env.SEEDS ?? SEEDS[mode])) throw new Error(`the baseline uses seeds ${base.seeds}; run the check with the same seeds`);
    const fails = gate(cells, base.cells);
    const out = fails.length ? `### Fight-budget gate: FAIL\n\n${fails.map((f) => `- ${f}`).join('\n')}\n\nIf the change is meant (a deliberate retune), re-run with UPDATE=1, commit tools/matrix-baseline.json and say why in the PR.\n` : '### Fight-budget gate: pass\n';
    console.log(out);
    if (env.SUMMARY) writeFileSync(env.SUMMARY, out, { flag: 'a' });
    if (fails.length) process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('matrix.ts')) main();
