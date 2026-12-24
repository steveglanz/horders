/**
 * Phase 18 Halls H1 (design spec: /mnt/project-files/horders/design/halls/h1-prototype-spec.md): a WoW-style dungeon
 * map (every dungeon and raid now; HALLS_ON). Rooms joined by corridors, with packs standing asleep in them; walk the map,
 * pick your fights, then go through the boss door into the dungeon's boss arena.
 *
 * This file is pure: the map template, its geometry (where heroes and foes may stand, and how a foe walks round a
 * wall), and the pack plan rolled from a run's route. World (sim/world.ts) owns the state as it plays.
 */
import { datan2, dcos, dhypot, dsin, sq } from './dmath';
import { DUNGEONS, DungeonId, ENCOUNTERS, EncounterId, GateKind, PLACE_VISITORS, VISITORS, VisitorId, rollFork } from './content/dungeon';
import type { EnemyKind } from './content/enemies';
import { FIRST_DELVE } from './content/firstdelve';

export const HALLS = {
  /** Corridor width (world units). */
  corridor: 160,
  /** A sleeping pack wakes when a hero steps this close to its centre. */
  reach: 200,
  /** ...or when an awake foe comes this close to its centre (pulling two packs at once). */
  pull: 350,
  /** The client shows a sleeping pack's red ring only with a hero this close. */
  showRing: 400,
  /** Walking this close to the boss door, with the door guard cleared, starts the boss fight. */
  door: 80,
  /** The fade from the map into the boss arena (s). */
  fade: 0.8,
  /** The camera leads this far ahead along a corridor. */
  lead: 120,
  /**
   * Bots in a fight keep this far from another sleeping pack's centre: past `pull`, so the foes chasing them don't
   * wake it (that, not the hero stepping in its ring, was most double pulls).
   */
  ringKeep: 400,
  /**
   * "Catch breath" on the map: after `delay` s with nothing awake, heroes recover `hp` of max hp a second and their class
   * resource builds `res` a second faster than its own regen (design, 24 Nov: aims at the arena's arrival state).
   */
  rest: { delay: 3, hp: 0.01, res: 4 },
  /** H2a: heroes and foes move this much faster on a Halls run, its boss fight included (shots and casts don't change). */
  moveScale: 1.25,
  /**
   * H2b: a room seals this long after a pack in it wakes (the doorways glow red until then). Its rolled lava, cooled
   * crust while the pack sleeps, heats to burning over the same time, so the room goes hot in one moment.
   */
  lockDelay: 1.0,
  /** How far apart a sleeping pack stands round its centre. */
  spread: 64,
};

/** F (1.0 CP2): the easy door of the Kiln run's fork; C is its hard door there (KILN_RUN). */
export type PackRole = 'A' | 'B' | 'C' | 'D' | 'E' | 'S' | 'F';

/** H2c: the five room shapes the generator picks from (design's h2-plan.md, "Rooms"), and the places' own (OWN_ROOMS). */
export type RoomShape = 'round' | 'hall' | 'cross' | 'ring' | 'twin' | OwnShape;
/** Batch 18 step 4: shapes only one place builds: round vats, a cut lens, a chapel, a press frame, a cave. */
export type OwnShape = 'vats' | 'facet' | 'chapel' | 'press' | 'cave';

/** H2d: the five Kiln room themes (visuals' ids, client/hallsthemes.ts ThemeId). */
export type RoomTheme = 'ash' | 'bellows' | 'slag' | 'cooling' | 'shrine' | FoundryTheme | GlarewellTheme | ColdmarrowTheme | WracklineTheme | HammerdeepTheme | AshventsTheme | PressworksTheme | RaidTheme;
/** H3a: the four Drowned Foundry room themes (visuals' ids, 25 Nov); R2 stays the shrine. */
export type FoundryTheme = 'boiler' | 'cistern' | 'pump' | 'anchor';
/** H3b (visuals, 25 Nov): the Glarewell's rooms: lens gallery, star vault, shade colonnade, mirror hall. */
export type GlarewellTheme = 'lens' | 'orrery' | 'colonnade' | 'mirror';
/** H3c: the Coldmarrow's rooms (engineering's names, 25 Nov, for visuals to rename): a dead hearth, rime, snowdrift, a cold crypt. */
export type ColdmarrowTheme = 'hearthless' | 'rime' | 'drift' | 'crypt';
/** H3d: the Wrackline's quay rooms (engineering's names, 25 Nov, for visuals to rename): a harbour quay, a wreck yard, a kelp bed, a sluice. */
export type WracklineTheme = 'quay' | 'wreck' | 'kelp' | 'sluice';
/** H4a (visuals, 25 Nov): the Hammerdeep's cold forge rooms: an anvil hall, a chain gallery, a quench trough, an ingot store. */
export type HammerdeepTheme = 'anvil' | 'chain' | 'quench' | 'ingot';
/** H4b (visuals, 25 Nov): the Ashvents' rooms: a fumarole field, an obsidian gallery, a cairn walk, a pumice drift. */
export type AshventsTheme = 'fumarole' | 'obsidian' | 'cairn' | 'pumice';
/** H4c (visuals, 25 Nov): the Pressworks' rooms: a press floor, a gear room, a plate store, an oil sump. */
export type PressworksTheme = 'press' | 'gear' | 'plate' | 'oil';

/** H5 (visuals, 25 Nov): the raids' rooms. Crucible: ladle hall, crane bay, mould floor, clinker heap. Hoard: coal
 * bunker, scale hall, coffer vault, tithe store. Smeltery: tapping floor, flywheel hall, billet rack, hoist shaft. Flue:
 * firebox row, damper hall, soot chamber, sweeps' gallery. */
export type RaidTheme = 'ladle' | 'crane' | 'mould' | 'clinker' | 'bunker' | 'scale' | 'coffer' | 'tithe' | 'tap' | 'flywheel' | 'billet' | 'hoist' | 'firebox' | 'damper' | 'soot' | 'sweep';

/**
 * H2c: a walkable piece of a room's floor: a circle {c: [x, y, r]}, an axis-aligned box {b: [x, y, half w, half h]} or
 * (batch 18 step 4) a box with its corners cut off at 45 degrees {o: [x, y, half w, half h, cut]}.
 */
export type RoomPart = { c: [number, number, number] } | { b: [number, number, number, number] } | { o: [number, number, number, number, number] };

export interface HallsRoom {
  id: string;
  /** The room's bounding circle: its whole floor fits inside it (for a round room, the floor itself). */
  x: number;
  y: number;
  r: number;
  /** On the main path (R0, R1, R3, R5 and the door); R2 and R4 are side rooms. */
  main: boolean;
  /** H2c: the room's shape; undefined is round (the circle x, y, r). */
  shape?: RoomShape;
  /** H2c: the floor as the union of these pieces; undefined is the circle x, y, r. */
  parts?: RoomPart[];
  /** H2c: solid pieces cut out of the floor (the ring's hearth island, the cross's pillars): they block walking. */
  holes?: RoomPart[];
  /**
   * H2c, for the clients: the floor's outline as flat [x0, y0, x1, y1, ...] loops, the outer wall first, then each
   * island. Every generated room has one; template rooms don't (draw the circle).
   */
  edge?: number[][];
  /**
   * H2d: the room's look (floor, walls, props, light, sound bed): Ash store, Bellows hall, Slag channel, Cooling yard,
   * Kiln shrine. Names and art are visuals' (client/hallsthemes.ts); hallsThemes rolls it.
   */
  theme?: RoomTheme;
  /** H2c: walking waypoints on the room's floor (hallsWay); undefined is its centre. */
  nav?: [number, number][];
  /** H2b: seconds since the room began to seal (grates drop at HALLS.lockDelay), or -1 / undefined while open. */
  lock?: number;
  /** H2b: seconds since the room last opened again (undefined if it never sealed), for the client's lift. */
  lifted?: number;
}

export interface HallsCorridor {
  /** Room indices at either end. */
  a: number;
  b: number;
  /**
   * H2c: where the corridor's centre line ends, inside room a (ax, ay) and room b (bx, by), just past each doorway;
   * undefined is the room's centre (the template). Use corridorEnds.
   */
  ax?: number;
  ay?: number;
  bx?: number;
  by?: number;
}

/** Rooms and corridors: all the walking geometry needs. */
export type HallsGeo = { rooms: HallsRoom[]; corridors: HallsCorridor[] };

export interface HallsPack {
  role: PackRole;
  room: number;
  x: number;
  y: number;
  /** Today's encounter this pack is (its spawn list, name and tip). */
  enc: EncounterId;
  /** The route slot it stands for: foe hp depth (1 + 0.12 x slot) and its bag's rarity use it. */
  slot: number;
  /** A main-path pack (A, B, C, E): it counts toward the run's fights cleared. */
  main: boolean;
  /** The door guard: the boss door opens only once it is cleared. */
  guard: boolean;
  /** R2 rolls a gate as rollFork does: 'named' pays as a named fight, 'shrine' heals instead of fighting. */
  gate?: GateKind;
  /** Loot bags each hero gets for clearing it (D pays a second). */
  bags: number;
  /** KILNTRASH (design, 25 Nov): a Kiln opener pack as trash, with more foes at KILNTRASH.hp health and no bag. */
  trash?: boolean;
  /** Variety V5: a pair of foes from a neighbouring place joined this trash pack (VISITORS, addVisitors). */
  visit?: VisitorId;
  state: 'asleep' | 'awake' | 'cleared';
  /**
   * 1.0 CP2, the Kiln run's fork (KILN_RUN): 'hard' is the named foe behind one door (pays an extra roll on the rare
   * loot table), 'easy' a trash pack behind the other (pays an extra Spark). Waking one sends the other away.
   */
  fork?: 'hard' | 'easy';
  /** The other fork door was taken: this pack left without a fight (state 'cleared', no reward, not shown). */
  skipped?: boolean;
  /**
   * It wakes as soon as a hero steps into its room, so no pull can be walked round. 1.0 CP2 put it on the Kiln run; Steve
   * (11 Dec 2026, "walking into a room and being able to skip mobs ... is kind of weird") picked it for every map: the
   * opening, Quick Delve, every place, group dungeon and raid. Every pack hallsPlan builds has it.
   */
  roomWake?: boolean;
  /**
   * Top ten step 4 (docs/design/top-ten.md idea 6, "Carry the ember"): the Kiln fork's easy door is a job room. Embers lie
   * on its floor; carry each to the brazier by the far doorway while the pack hunts the carrier (EMBER_JOB in
   * sim/world.ts). The room clears when the last ember is set, not when its foes fall.
   */
  job?: HallsJob;
  /** Where each foe stands while asleep (spawned there when the pack wakes). */
  /** `trash`: an escort foe (KILN_ESCORT) at trash health in a pack that is not itself trash. */
  foes: { kind: EnemyKind; x: number; y: number; trash?: true }[];
}

export interface HallsMap {
  rooms: HallsRoom[];
  corridors: HallsCorridor[];
  packs: HallsPack[];
  /** The boss door, at the end of R5's north corridor. */
  door: { x: number; y: number };
  /** Whether this run's map is the template mirrored on x (seed & 1); a generated map is never mirrored. */
  mirror: boolean;
  /** The rooms that roll a layout (pillars, vents, lava) as fights do, and the route slot whose roll they take. */
  layoutRooms: { room: number; slot: number }[];
  /** Rooms a hero has stood in (the corner map shows only these). */
  seen: boolean[];
  /** The party went through the boss door: the map is left behind and today's arena takes over. */
  done: boolean;
  /** Flare vents of the rooms that rolled the vents layout; they flare only while a pack in their room is awake. */
  vents: { room: number; x: number; y: number }[];
  /**
   * Variety V6 part 2 (12 Dec 2026): the Kiln run's optional side room holds a chest, off the walk and with no fight.
   * A hero who walks up to it opens it (World.hallsChestStep): elite loot. `open` rides in the co-op snapshot.
   */
  chest?: { room: number; x: number; y: number; open: boolean };
}

/**
 * KILN_HALLS_A: the one hand-made template for H1 (spec table "The map"), drawn at the spec's sizes and scaled by
 * KILN_SCALE (positions and room radii; corridors stay HALLS.corridor wide). Room 6 is the boss door's alcove.
 * Design, 24 Nov: x1.3 gives kiting heroes room (Kiln t2 average bot, 120 seeds: Emberwright 33 -> 44, Slagbinder
 * 108 -> 117; the arena is 58 and 118).
 */
export const KILN_SCALE = 1.3;
const K = (v: number): number => v * KILN_SCALE;
export const KILN_HALLS_A = {
  rooms: [
    { id: 'R0', x: 0, y: K(0), r: K(300), main: true },
    { id: 'R1', x: 0, y: K(-900), r: K(380), main: true },
    { id: 'R2', x: K(-850), y: K(-1500), r: K(340), main: false },
    { id: 'R3', x: 0, y: K(-1800), r: K(420), main: true },
    { id: 'R4', x: K(800), y: K(-2500), r: K(360), main: false },
    { id: 'R5', x: 0, y: K(-2800), r: K(380), main: true },
    { id: 'door', x: 0, y: K(-3300), r: K(100), main: true },
  ] as HallsRoom[],
  corridors: [
    { a: 0, b: 1 }, { a: 1, b: 3 }, { a: 1, b: 2 }, { a: 3, b: 4 }, { a: 3, b: 5 }, { a: 5, b: 6 },
  ] as HallsCorridor[],
  /**
   * Pack spots: A in R1; B and C in R3, 520 apart (before scaling) so B's foes stand outside C's pull (350), with C to
   * the west, 260 off the path, so a careful hero walks past its ring (200); D in R4; E in R5's north doorway.
   */
  packs: [
    { role: 'A', room: 1, x: 0, y: K(-900) },
    { role: 'S', room: 2, x: K(-850), y: K(-1500) },
    { role: 'B', room: 3, x: K(60), y: K(-1600) },
    { role: 'C', room: 3, x: K(-260), y: K(-2010) },
    { role: 'D', room: 4, x: K(800), y: K(-2500) },
    { role: 'E', room: 5, x: 0, y: K(-3060) },
  ] as { role: PackRole; room: number; x: number; y: number }[],
  door: { x: 0, y: K(-3300) },
  /** The rooms that roll a layout (pillars, vents, lava) as fights do today, and the route slot whose roll they take. */
  layoutRooms: [{ room: 1, slot: 0 }, { room: 3, slot: 1 }, { room: 5, slot: 3 }],
};

/** Room index of the door alcove on a dungeon's map (a raid's map has no R4 or R6, so use doorRoom(m) for any map). */
export const DOOR_ROOM = 6;
/** Room index of the room with id `id` ('R0'-'R6', 'door'), or -1. */
export const roomIx = (m: { rooms: { id: string }[] }, id: string): number => m.rooms.findIndex((r) => r.id === id);
/** H5 (design's h5-plan.md): the door alcove's room index on this map (6, or 5 on a raid's map). */
export const doorRoom = (m: { rooms: { id: string }[] }): number => { const i = roomIx(m, 'door'); return i < 0 ? DOOR_ROOM : i; };

const hash = (seed: number, k: number): number => {
  let h = (Math.imul(seed ^ 0x48616c6c, 0x9e3779b1) + Math.imul(k + 1, 0x85ebca77)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae3d) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
};

/**
 * The dungeons with a Halls map for players: H1 the Kiln; H3a the Drowned Foundry (on 25 Nov once skills' #706 closed its
 * crawler split); H3b the Glarewell (on 25 Nov once QA and the phone pass cleared it and phones' #720 merged); H3c the Coldmarrow (on 25 Nov once QA, the phone pass
 * #724 #726 and the co-op grate fix #723 were in); H3d the Wrackline (on 25 Nov once QA cleared #727 and the phone pass #734 was in); H4a the Hammerdeep, the first group
 * map (on 25 Nov once QA's two-tab co-op run, the themes #744, the beds #745 and the phone pass #750 were in); H4c the
 * Pressworks (on 25 Nov once the grid, QA solo and co-op, the themes #747 and the phone pass #759 were in); H4b the
 * Ashvents (on 25 Nov once the stuck-bot fix #760, QA's Ysmeret v2 pass and its fixes #772 and the phone pass #771 were in);
 * H5a the Crucible, the first raid map (on 25 Nov once the grid with named in B #797, QA solo and four-tab co-op, the
 * phone pass #800, the themes #788 and the beds #790 were in); H5b the Hoard (on 25 Nov once the grid, QA solo and
 * four-tab co-op and the phone pass #807 were in); H5c the Smeltery (on 25 Nov once the grid, QA solo and four-tab
 * co-op and the phone pass #811 were in); H5d the Flue (on 25 Nov once the grid, QA solo and four-tab co-op and the
 * phone pass #813 were in), so every dungeon and raid now has its map.
 */
export const HALLS_ON: DungeonId[] = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep', 'pressworks', 'ashvents', 'crucible', 'hoard', 'smeltery', 'flue'];
/** Whether a run of `dungeon` gets a Halls map (solo, bot-filled and hosted online co-op alike). */
export const hallsFor = (dungeon: DungeonId): boolean => HALLS_ON.includes(dungeon);

/** Where a map's packs stand before they are rolled (template spots, or the generator's). */
type Spot = { role: PackRole; room: number; x: number; y: number; guard?: boolean; fork?: 'hard' | 'easy' };

/**
 * Builds this run's map from today's route ([opener, opener, named, hard, boss]): A and B are the openers, C the named
 * slot, E (the door guard) the hard slot. R2 takes the gate rollFork would offer before fight 2 (a named fight or a
 * shrine), and D a hard or named fight not already on the map. `pick` and `chance` are the run's rng, as for rollFork.
 * H2c: the rooms come from genHalls (hashes of the seed only); `template` keeps H1's hand-made KILN_HALLS_A.
 */
/** Where the foes of the map's `k`th pack (encounter `enc`, standing at x, y) sleep: round its spot, turned by the seed. */
export function packFoes(seed: number, k: number, enc: EncounterId, x: number, y: number, trash = false, counts?: Partial<Record<EnemyKind, number>>, trashFoes = KILNTRASH.foes): { kind: EnemyKind; x: number; y: number }[] {
  const kinds: EnemyKind[] = [];
  for (const sp of ENCOUNTERS[enc].spawns) {
    const n = counts?.[sp.kind] ?? (trash && !KILNTRASH_ONE.includes(sp.kind) ? Math.round(sp.n * trashFoes) : sp.n);
    for (let j = 0; j < n; j++) kinds.push(sp.kind);
  }
  const turn = ((hash(seed, k) >>> 4) % 360) * (Math.PI / 180);
  return kinds.map((kind, j) => {
    if (kinds.length === 1) return { kind, x, y };
    const a = turn + (j * 2 * Math.PI) / kinds.length;
    const r = HALLS.spread * (j % 2 ? 1.25 : 1);
    return { kind, x: x + dcos(a) * r, y: y + dsin(a) * r };
  });
}

/**
 * KILNTRASH (design, 25 Nov, /mnt/project-files/horders/design/halls/kiln-trash-plan.md): on the Kiln's map, the packs
 * drawn from its openers list (A, B and the steady side fight, never a named gate) are trash: `foes` times as many foes
 * (a pack's single special foe, KILNTRASH_ONE, stays at one), each with `hp` of its health (design's plan said 40%;
 * its lever, 30%, measured 25 Nov: engineering/kiln-trash-grid.md), and they drop no bag. The
 * level and draft per clear stay. Named, hard, D, elites, the rare and the boss don't change.
 * A trash clear still gives a level (design, 25 Nov: its XP step measured worse and was dropped).
 * `named` (design, 25 Nov, measured in engineering/kiln-trash-grid.md): on a map with trash, every other pack's foes and
 * the rare get this share of their health, so named and hard fights take about a minute or less (1 turns it off).
 */
export const KILNTRASH = { foes: 2, hp: 0.3, named: 0.8 };
/**
 * The ease-in after the opening (design, 27 Nov 2026, "Smooth the jump into delve 2"; World.easeIn): a save's 2nd and
 * 3rd delves (solo Kiln tier 1) multiply a trash pack's foes by these in place of KILNTRASH.foes, so the first pack
 * after the can't-lose opening is 4 foes, not 8 (the CP3 panel's impatient casual fell 18 s into delve 2 with 6-8
 * awake). From the 4th delve the packs are full.
 */
export const EASE_IN_FOES = [1, 1.5];
/**
 * Pack sizes on the Kiln run (design, 29 Nov 2026, "Add variety to dungeon maps and packs"): until then a Kiln trash
 * pack always had KILNTRASH.foes times its foes, so the same opener was the same pull every run. Now, on a full-size run
 * (not the ease-in), A and B roll one of `pairs` from the seed: one small and one big pack, either way round, or two of
 * the usual size, so the two trash fights every run takes still hold about the same foes in all (the fight budgets
 * stay as measured). The easy door's pack (F) rolls any one of `sizes`. A pack's special foe (KILNTRASH_ONE) stays one.
 */
export const KILN_PACK_SIZE = { pairs: [[1.5, 2.5], [2.5, 1.5], [2, 2]] as [number, number][], sizes: [1.5, 2, 2.5] };
/**
 * Fewer, bigger fights (Steve, 21 Dec 2026: "two harder rooms before the boss instead of four, each still a Spark and a
 * heal"): on the Kiln run the hard door's named fight (C) and the door guard's fight (E) each bring an escort, the trash
 * pack of a room the run no longer walks through (`of`: C takes route[0]'s, E route[1]'s), `size` times its foes (as
 * KILN_PACK_SIZE) at trash health, standing `out` times further out than the pack's own foes. The easy door's trash pack
 * (F) grows instead (KILN_PACK_SIZE.sizes). The ease-in delves scale the escort as their trash.
 */
export const KILN_ESCORT = { of: { E: 1 } as Partial<Record<PackRole, number>>, size: 1, out: 1.5 };
/**
 * Fewer, bigger fights everywhere (roadmap batch F, 21 Dec 2026): the solo places whose map is two fights before the
 * boss, as the Kiln run is. genOnce drops R1 (A) and R6 (C): the walk is R0, R3 (B, the trash room with the place's job)
 * and R5 (E, the door guard); S hangs off R0 and D stays off R3. The door guard brings route[0]'s trash (the dropped A)
 * as an escort (KILN_ESCORT's size and spread), B stays the job room at every tier (no tier 4+ named gate on the path:
 * the named or shrine gate stays in the optional side room S), and each hero picks a Spark at the entrance
 * (KILN_RUN.startSparks). One place per step: F1 the Foundry.
 * F8 the raids (genRaid): no R1 (A), so R0, R3 (B, the named gate) and R5 (C, the named door guard, with route[0]'s
 * whole pack as its escort); S hangs off R0.
 */
export const TWO_FIGHTS: DungeonId[] = ['foundry', 'glarewell', 'coldmarrow', 'wrackline', 'hammerdeep', 'pressworks', 'ashvents', 'crucible', 'hoard', 'smeltery', 'flue'];
/**
 * Per place on a TWO_FIGHTS map: `sparks` at the entrance (default KILN_RUN.startSparks), the door guard's `escort`
 * size (default KILN_ESCORT.size), and `visitB` (the visitors join B's trash room, never the door guard's escort).
 * `heal` is the share of max health each room clear gives back (default 0.3, clearEncounterFor); `escortSkip` foe kinds
 * never join the escort. `namedB` keeps the tier 4+ named gate on the path in B (the S side room keeps the steady fight);
 * `escortFull` gives a place with no trash packs (trashFor false) the escort too, as route[0]'s whole pack at full health;
 * `escortLast` keeps only that many of it, from the end of the pack's list (its plain foe, not its caster).
 * F2 the Glarewell (21 Dec 2026, probe in project files horders/design/fewer-fights-21dec/glarewell/, geared heroes,
 * average skill, Omens rotated, 5 classes at t3/7/12): with 1 Spark a hero met the Lens Mother at level 4 (main 5) and
 * her fight ran 99-129 s for the Emberwright and Slagbinder, so 2 Sparks (level 5 at her, as on main). The door guard
 * killed a Duskblade most: the visitors joined its escort (11 foes; visitB moves them to B), an escort Lampeye's Searing
 * Look hit for ~200 from behind Lens and Shades while a melee hero can't reach it (escortSkip), and with no room between B
 * and the guard a melee hero walked in at ~50% health (heal 0.6).
 * `guardHp` (by tier, solo) is the health share of everything in the door guard's room, and `guardHit` one class's share of
 * the hits there on the tiers `guardHp` lists. Batch 16 step 5zzzzd (23 Dec 2026): at these places' first tiers the last room before
 * the boss was the softest of the run (12-14 s, about half the casual's rooms cost it under 15% of its health; the
 * Emberwright, who shoots the pack down on its way in, lost 3-6%). Table: docs/design/fight-danger.md "Step 5zzzzd".
 * `guardLob` (step 5zzzzw, 24 Dec 2026; GUARD_LOB in sim/world.ts): a foe there Lobs at a hero the room has left alone for a
 * moment, for this share of its max health; `guardLobIn` limits it to these fights. The Glarewell has it for the Twin Lamps
 * alone: with it on Lens and Shades too, a casual won 17 fewer of 160 at tier 4 (131 -> 114).
 */
export const TWO_FIGHT_TUNE: Partial<Record<DungeonId, { sparks?: number; escort?: number; visitB?: boolean; escortSkip?: EnemyKind[]; heal?: number; guardRare?: boolean; namedB?: boolean; escortFull?: boolean; escortLast?: number; guardHp?: Partial<Record<number, number>>; guardHit?: Partial<Record<'emberwright' | 'duskblade' | 'bulwark' | 'lumen' | 'slagbinder', number>>; guardLob?: number; guardLobIn?: EncounterId[] }>> = {
  glarewell: { sparks: 2, heal: 0.6, visitB: true, escortSkip: ['lampeye'], guardRare: true, guardHp: { 3: 1.25, 4: 1.5 }, guardHit: { emberwright: 2.5, slagbinder: 1.4 }, guardLob: 0.14, guardLobIn: ['lamps'] },
  // F3 the Coldmarrow (21 Dec 2026, probe as F2, t4/10/13): with 1 Spark a hero met the Banked Queen at level 4 and 13 of 180
  // runs died in a room (main 17); a Dimhorn (the place's twist) in the escort killed 4 Lumen/Slagbinder runs at the guard.
  // Glarewell's set minus visitB (its visitors stay in the escort): wins 177/180 (main 160), gate bosses all 73-81 s.
  coldmarrow: { sparks: 2, heal: 0.6, escortSkip: ['dimhorn'], guardRare: true, guardHp: { 4: 1.5, 5: 1.5 }, guardHit: { emberwright: 2.5 }, guardLob: 0.14 },
  // F4 the Wrackline (21 Dec 2026, probe as F3, t5/10/13, seeds 1-8): the Coldmarrow's set with no Conchblower (its twist)
  // in the escort. With the visitors (Kettles/Spouts) in the escort, 3 runs died at the guard; visitB put them in B:
  // wins 112/120 (main 109), room deaths 6 (main 11), time to boss 25-90 s shorter.
  wrackline: { sparks: 2, heal: 0.6, visitB: true, escortSkip: ['conchblower'], guardRare: true, guardHp: { 5: 1 }, guardHit: { emberwright: 2.5 }, guardLob: 0.14 },
  // F5 the Hammerdeep (group, 21 Dec 2026; probe as F2 with each lead's party as tools/matrix.ts plays it, t4/6/10, seeds
  // 1-6): it has no trash packs, so B is a full pack. With B a plain opener the party met the Iron Uncle 1-2 drafts short
  // (no Brute chests) and won 28/90 at 1 Spark, 46/90 at 2; `namedB` keeps the tier 4+ named gate on the path (B, as its full map),
  // `escortFull` brings route[0]'s whole pack (not trash) round the door guard, 2 Sparks as F2/F3. ENTRY_BOSS t4-6 hp
  // x0.77 (his fight ran 84-106 s). Wins 82/90 (main 87), time to the boss 72-96 s (main 135-210), boss 66-90 s at t4-6.
  hammerdeep: { sparks: 2, namedB: true, escortFull: true },
  // F6 the Pressworks (group, 21 Dec 2026, probe as F5 at t10/13/16): the Hammerdeep's set as it is; with it Oskel's
  // fight ran 92-102 s at t10 and the party won 63/90 (main 74), so ENTRY_BOSS pressworks hp x0.8 at every tier: 76/90.
  // Batch 17 step 2 (22 Dec 2026): the Ashvents' answer here too. The whole pack made the door guard's room end 48 of 80
  // casual runs (roomfeel, t10, five classes); with one foe of it and HARDER.group 1.6 -> 1.2, 1 of 80 (fight-danger.md).
  pressworks: { sparks: 2, namedB: true, escortFull: true, escortLast: 1 },
  // F7 the Ashvents (group, 21 Dec 2026; probe as F5, t7/10/13, seeds 1-6): no trash packs either, so the Hammerdeep's tune
  // as it is, and Cousin Fork's ENTRY_BOSS rows x0.85 (with the map alone wins were 81/90, every loss in her fight). Wins
  // 87/90 (main 89), time to the boss 54-82 s (main 110-164), boss 48-80 s.
  // Batch 16 step 5zzi (22 Dec 2026): the whole pack made the door guard's room 5-7 elites after a first room of 2-3, and
  // 24 of 32 runs played by hand (roomfeel casual + driver, t9) ended there. One foe of it: 6 of 32 (fight-danger.md).
  ashvents: { sparks: 2, namedB: true, escortFull: true, escortLast: 1 },
  // F8 the raids (21 Dec 2026; probe as F7, each lead's bot party, hero-t13, t12, seeds 1-6, Crucible and Smeltery 1-12):
  // a raid had three fights (A, B named, C the named door guard), so dropping A leaves two; the door guard brings
  // route[0]'s whole pack. One entrance Spark, not two: three clears made a hero level 4 at the boss and so do one Spark
  // and two clears (2 Sparks = level 5, every boss fight under 60 s). Boss shares unchanged. Wins 102/120 vs main 107
  // (Crucible and Smeltery on 12 seeds 100/120 vs 103), time to the boss 86-123 s -> 63-93 s, boss fights as main.
  crucible: { sparks: 1, namedB: true, escortFull: true },
  hoard: { sparks: 1, namedB: true, escortFull: true },
  smeltery: { sparks: 1, namedB: true, escortFull: true },
  flue: { sparks: 1, namedB: true, escortFull: true },
};
/**
 * Whether a built map is two fights before the boss: the Kiln run (its fork) or a TWO_FIGHTS place's map (a B and no A).
 * The opening, Quick Delve and raids all have an A.
 */
export const twoFightMap = (m: { packs: { role: PackRole; fork?: unknown }[] }): boolean =>
  m.packs.some((p) => p.fork) || (!m.packs.some((p) => p.role === 'A') && m.packs.some((p) => p.role === 'B'));
/** How many times its foes the Kiln run's trash pack in role `role` has on seed `seed` (KILN_PACK_SIZE). */
export function kilnPackSize(seed: number, role: PackRole): number {
  const h = hash(seed ^ 0x5061636b, 0);
  if (role === 'F') return KILN_PACK_SIZE.sizes[(h >>> 8) % KILN_PACK_SIZE.sizes.length];
  const pair = KILN_PACK_SIZE.pairs[h % KILN_PACK_SIZE.pairs.length];
  return role === 'A' ? pair[0] : pair[1];
}
/**
 * A pack's special foes, which keep their count in a trash pack: the Kiln's Rift and Ashwall, and (trash rollout,
 * design 25 Nov, trash-rollout-plan.md) the Foundry's Glass Warden (Mirror Ward), Sluice Crawler (its blue ring), the
 * Ballast, and the Ember Twins (the pair is the mechanic: with four, each death starts another Rekindle); the Glarewell's
 * Lensbearer (Glare), Brandkeeper (Brand) and Lampeye (gaze), each its pack's one mechanic, and the Twin Lamps (CP5: the pair is the beam); the Coldmarrow's Hoarfrost Weaver
 * (Frost Lace), Dimhorn (Dark Call) and Frost Warden (cracks in the light; the Frost Wardens pair stays a pair); the
 * Wrackline's Barge Hauler (Haul) and Conchblower (calls the Ebb). Hounds, spitters, Inkpots, Snuffers, Lurkers, Hollow
 * Wardens and the Ashbuck double as the Kiln's do.
 */
export const KILNTRASH_ONE: EnemyKind[] = ['rift', 'ashwall', 'glassWarden', 'sluiceCrawler', 'ballast', 'emberTwin', 'lensbearer', 'brandkeeper', 'lampeye', 'twinLamp', 'hoarfrostWeaver', 'dimhorn', 'frostWarden', 'bargeHauler', 'conchblower', 'scrapBin', 'fireScreen', 'smoker', 'splitPot', 'mould', 'skimPot', 'spillPan', 'tithePot', 'flywheel', 'crier', 'damper'];
/**
 * The dungeons whose map's openers are trash, for every run on the map: the Kiln (design, 25 Nov, kiln-trash-plan.md)
 * and the Foundry (grid passed, engineering/foundry-trash-grid.md; on since Steve's "nothing should be a switch",
 * 25 Nov), the Glarewell, the Coldmarrow and the Wrackline (1.0 M3, design grids 25 Nov: design/halls/trash-rollout-plan.md). Group dungeons and raids keep full packs (design's ruling). A measuring tool may push a dungeon here.
 */
export const TRASH_ON: DungeonId[] = ['kiln', 'foundry', 'glarewell', 'coldmarrow', 'wrackline'];
/** Whether `dungeon`'s map has trash packs. */
export const trashFor = (dungeon: DungeonId): boolean => TRASH_ON.includes(dungeon);

export function buildHalls(seed: number, route: EncounterId[], dungeon: DungeonId, pick: (n: number) => number, chance: (p: number) => boolean, template = false, tier = 4, tutorial = false, trashFoes = KILNTRASH.foes, quick = false): HallsMap {
  let rooms: HallsRoom[], corridors: HallsCorridor[], spots: Spot[], door: { x: number; y: number }, layoutRooms: { room: number; slot: number }[];
  let mirror = false;
  let chest: HallsMap['chest'];
  if (template) {
    const T = KILN_HALLS_A;
    mirror = (seed & 1) === 1;
    const mx = (x: number) => (mirror && x !== 0 ? -x : x);
    rooms = T.rooms.map((r) => ({ ...r, x: mx(r.x) }));
    // H2c: the corridors end just inside each room's doorway (not at its centre), as on a generated map, so walkers head
    // for the doorway; the alcove end stays at the door.
    corridors = T.corridors.map((c) => {
      const a = rooms[c.a], b = rooms[c.b], d = dhypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
      const ka = c.a === DOOR_ROOM ? 0 : a.r - 40, kb = c.b === DOOR_ROOM ? 0 : b.r - 40;
      return { ...c, ax: a.x + ux * ka, ay: a.y + uy * ka, bx: b.x - ux * kb, by: b.y - uy * kb };
    });
    spots = T.packs.map((s) => ({ ...s, x: mx(s.x) }));
    door = { x: mx(T.door.x), y: T.door.y };
    layoutRooms = T.layoutRooms.map((l) => ({ ...l }));
  } else if (tutorial) {
    ({ rooms, corridors, spots, door, layoutRooms } = genTutorial());
  } else if (quick) {
    ({ rooms, corridors, spots, door, layoutRooms } = genQuick());
  } else {
    let g: { room: number; x: number; y: number } | undefined;
    ({ rooms, corridors, spots, door, layoutRooms, chest: g } = genHalls(seed, dungeon));
    if (g) chest = { ...g, open: false };
  }
  // Quick Delve: two trash rooms, two fights and the boss, no side room, so no fork roll (the map takes nothing from the run's rng).
  const fork = quick ? null : rollFork(route, 1, pick, chance, dungeon);
  const side = fork ? fork[1] : { kind: 'shrine' as GateKind, encounter: 'shrine' as EncounterId };
  const used = new Set<EncounterId>([...route, side.encounter]);
  const { hard, named } = DUNGEONS[dungeon];
  const pool = [...hard, ...named].filter((e, i, a) => !used.has(e) && a.indexOf(e) === i);
  const dEnc = quick ? route[0] : pool.length ? pool[pick(pool.length)] : route[3];
  // H4a (design, 25 Nov): from tier 4, on every map a named gate goes on the main path, as an arena run takes it (its
  // Brutes' elite chests are drafts the party needs for the boss), and the side room keeps the steady fight instead.
  // Tiers 1-3 are the novice tiers (noviceAid) and keep it in the side room (a Kiln t2 Emberwright lost 8 of 80 to it).
  // H5: a raid's map follows the same rule (design, 25 Nov: without it the Crucible's party met Grandmother Slag with
  // 0.8 fewer elite chests than in the arena, engineering/h5a-crucible-grid.md); C, its named fight, guards the door.
  // Fewer, bigger fights (batch F): a TWO_FIGHTS map has no A, so B stays the trash job room and the gate stays in S.
  const two = twoFightMap({ packs: spots });
  const onPath = !quick && (!two || !!TWO_FIGHT_TUNE[dungeon]?.namedB) && side.kind === 'named' && tier >= 4;
  // 1.0 CP2, the Kiln run (KILN_RUN): the fork's easy door is an opener this route doesn't already have. Rolled only on
  // a map with a fork, so every other map takes the run's rng as before.
  const run = spots.some((s) => s.fork);
  const easyFrom = DUNGEONS[dungeon].openers.filter((e) => !route.includes(e));
  const easy = run && easyFrom.length ? easyFrom[pick(easyFrom.length)] : route[1];
  const plan: Record<PackRole, { enc: EncounterId; slot: number; main: boolean; bags: number; gate?: GateKind }> = {
    A: { enc: route[0], slot: 0, main: true, bags: 1 },
    B: onPath ? { enc: side.encounter, slot: 1, main: true, bags: 1, gate: 'named' } : { enc: route[1], slot: 1, main: true, bags: 1 },
    C: { enc: route[2], slot: 2, main: true, bags: 1 },
    E: { enc: route[3], slot: 3, main: true, bags: 1 },
    S: onPath ? { enc: route[1], slot: 1, main: false, bags: 1, gate: 'steady' } : { enc: side.encounter, slot: 1, main: false, bags: 1, gate: side.kind },
    D: { enc: dEnc, slot: 3, main: false, bags: 2 },
    F: { enc: easy, slot: 2, main: true, bags: 1 },
  };
  const packs: HallsPack[] = spots.map((s, k) => {
    const p = plan[s.role];
    const { x, y } = s;
    // On the Kiln run's map the openers' slots are A, B and F only (C is the named foe even when it's also an opener).
    // The opening (tutorial): no trash packs, and its own foe counts (FIRST_DELVE.counts: three hounds, one slammer).
    const trash = !tutorial && trashFor(dungeon) && p.gate !== 'named' && DUNGEONS[dungeon].openers.includes(p.enc) && (!run || s.role !== 'C');
    const size = trash && run && trashFoes === KILNTRASH.foes ? kilnPackSize(seed, s.role) : trashFoes;
    const foes: HallsPack['foes'] = packFoes(seed, k, p.enc, x, y, trash, tutorial ? FIRST_DELVE.counts : undefined, size);
    // Fewer, bigger fights (21 Dec 2026): on the Kiln run the hard door (C) and the door guard (E) bring the trash of the
    // two rooms the run no longer has (route[0], route[1]) as an escort round them, at trash health.
    // Batch F: a TWO_FIGHTS map's door guard brings route[0]'s trash (the dropped A's).
    // TWO_FIGHT_TUNE escortFull (a place with no trash packs, the Hammerdeep): the escort is route[0]'s whole pack at full health.
    const full = !run && !trashFor(dungeon) && !!TWO_FIGHT_TUNE[dungeon]?.escortFull;
    const esc = !tutorial && KILN_ESCORT.size > 0 && (trashFor(dungeon) || full) ? (run ? KILN_ESCORT.of[s.role] : two && (s.role === 'E' || s.guard) ? 0 : undefined) : undefined;
    if (esc !== undefined && DUNGEONS[dungeon].openers.includes(route[esc])) {
      const n = (run ? KILN_ESCORT.size : TWO_FIGHT_TUNE[dungeon]?.escort ?? KILN_ESCORT.size) * (trashFoes === KILNTRASH.foes ? 1 : trashFoes / KILNTRASH.foes);
      let ring = packFoes(seed, k + 50, route[esc], x, y, !full, undefined, n);
      const last = run ? undefined : TWO_FIGHT_TUNE[dungeon]?.escortLast;
      if (full && last !== undefined) ring = ring.slice(-last);
      const skip = run ? undefined : TWO_FIGHT_TUNE[dungeon]?.escortSkip;
      for (const f of ring) if (!skip?.includes(f.kind)) foes.push({ kind: f.kind, x: x + (f.x - x) * KILN_ESCORT.out, y: y + (f.y - y) * KILN_ESCORT.out, ...(full ? {} : { trash: true }) });
    }
    return {
      role: s.role, room: s.room, x, y, enc: p.enc, slot: p.slot, main: p.main, guard: s.guard ?? s.role === 'E', gate: p.gate, bags: p.bags, state: 'asleep', foes,
      ...(trash ? { trash } : {}), ...(s.fork ? { fork: s.fork } : {}), roomWake: true,
      ...(s.fork === 'easy' && dungeon === 'kiln' && !tutorial ? { job: jobFor({ rooms, corridors }, s.room, jobRoll(seed, dungeon), true) } : {}),
    };
  });
  // Top ten step 11 part 3: every other solo place (JOB_ROLL) has no fork, so its job goes on a main-path trash room:
  // B's room, or A's when B is the named gate (tier 4+). The far doorway is the one on toward the boss (side rooms left out).
  if (!run && !tutorial && !quick && JOB_ROLL[dungeon]?.length) {
    const at = packs.find((p) => p.role === 'B' && p.trash) ?? packs.find((p) => p.role === 'A' && p.trash);
    if (at) {
      const side = new Set(packs.filter((p) => !p.main).map((p) => p.room));
      at.job = jobFor({ rooms, corridors: corridors.filter((c) => !side.has(c.b)) }, at.room, jobRoll(seed, dungeon));
    }
  }
  return { rooms, corridors, packs, door, mirror, layoutRooms, seen: rooms.map((_, i) => i === 0), done: false, vents: [], ...(chest ? { chest } : {}) };
}

/**
 * Variety V5 (VISITORS in sim/content/dungeon.ts): one of the map's main-path trash packs (A or B) takes a pair of foes
 * from a neighbouring place, both picked from the map seed, so the run's rng is untouched. They stand round the pack at
 * VISIT.out of its spread, between its own foes. `World` calls this only on a full delve (not the opening, the ease-in,
 * Quick Delve, Boss Rush or a stress run). `force` (tests, probes) picks the visitor.
 */
/** Variety V6 part 2: a hero this close to the side-room chest opens it; its bag lands `bagOut` south of it. */
export const HALLS_CHEST = { reach: 70, bagOut: 46 };

export const VISIT = { out: 1.6, force: '' as VisitorId | '' };
export function addVisitors(m: HallsMap, seed: number, dungeon: DungeonId): VisitorId | undefined {
  const list = PLACE_VISITORS[dungeon];
  if (!list?.length) return undefined;
  // Fewer, bigger fights (21 Dec 2026): the Kiln run has no A or B, so its visitors join the door guard's escort (KILN_ESCORT).
  // TWO_FIGHT_TUNE visitB (the Glarewell): never the door guard's escort while B's trash room is there.
  const vb = TWO_FIGHT_TUNE[dungeon]?.visitB;
  const at = m.packs.filter((p) => (p.trash && p.main && !p.fork && (p.role === 'A' || p.role === 'B')) || (!vb && p.role === 'E' && p.foes.some((f) => f.trash)));
  if (!at.length) return undefined;
  const h = hash(seed ^ 0x56697369, 1), h2 = hash(seed ^ 0x56697369, 2);
  const id = VISIT.force || list[(h >>> 8) % list.length];
  const pk = at[(h2 >>> 8) % at.length];
  const v = VISITORS[id];
  const turn = ((h >>> 4) % 360) * (Math.PI / 180);
  for (let j = 0; j < v.n; j++) {
    const a = turn + (j * 2 * Math.PI) / v.n;
    const r = HALLS.spread * VISIT.out;
    pk.foes.push({ kind: v.kind, x: pk.x + dcos(a) * r, y: pk.y + dsin(a) * r, ...(pk.trash ? {} : { trash: true as const }) });
  }
  pk.visit = id;
  return id;
}

/** A job room's job (top ten idea 6): Carry the ember (step 4), Hold the hearth or Break the seals (step 11). */
export type HallsJob =
  | { kind: 'ember'; embers: { x: number; y: number }[]; brazier: { x: number; y: number } }
  | { kind: 'hearth'; brazier: { x: number; y: number } }
  | { kind: 'seals'; seals: { x: number; y: number }[] };
export type JobKind = HallsJob['kind'];

/**
 * Top ten step 11 (docs/design/top-ten.md idea 6): each place rolls one of its jobs per delve, from the jobs that fit it.
 * The Kiln's job room is its fork's easy door (Carry the ember, Hold the hearth or Break the seals). The other solo places
 * (part 3) put theirs on a main-path trash room: the Foundry carries embers to its forge or keeps it lit, the Glarewell
 * breaks seals or carries light, the Coldmarrow keeps a coal fire lit or carries embers, the Wrackline holds a lantern
 * against the tide or breaks seals. A place not listed has no job room. `force` (tests, probes) picks one.
 */
export const JOB_ROLL: Partial<Record<DungeonId, JobKind[]>> & { kiln: JobKind[]; force: JobKind | '' } = {
  kiln: ['ember', 'hearth', 'seals'],
  foundry: ['ember', 'hearth'],
  glarewell: ['seals', 'ember'],
  coldmarrow: ['hearth', 'ember'],
  wrackline: ['hearth', 'seals'],
  force: '',
};
/** Which job a delve's job room gets: from the map seed's high bits (the Kiln fork's door goes by its low bit). */
export function jobRoll(seed: number, dungeon: DungeonId): JobKind {
  if (JOB_ROLL.force) return JOB_ROLL.force;
  const list = JOB_ROLL[dungeon];
  if (!list?.length) return 'ember';
  return list[(Math.imul(seed | 0, 0x9e3779b1) >>> 20) % list.length];
}
/** Room `room`'s job of kind `kind`, with its spots. */
export function jobFor(m: HallsGeo, room: number, kind: JobKind, half = false): HallsJob {
  if (kind === 'hearth') return { kind: 'hearth', brazier: hearthSpot(m, room) };
  if (kind === 'seals') return { kind: 'seals', seals: sealSpots(m, room, half) };
  return emberJobSpots(m, room);
}
/**
 * Break the seals: three Court seals in a wide triangle round the room's middle, one toward the far doorway and two out
 * to the sides nearer the way in, each `SEAL_SPOTS.out` of the room's radius from the middle, so the hero has to cross
 * the room between them while the pack follows.
 */
export const SEAL_SPOTS = { out: 0.58, pad: 70 };
export function sealSpots(m: HallsGeo, room: number, half = false): { x: number; y: number }[] {
  const rm = m.rooms[room];
  // Fewer, bigger fights (21 Dec 2026): `half` (the Kiln run's fork rooms) rings the seals round a Twin's first half, where
  // the pack stands: a seal in the far half left bots shooting a Rift's Ashlings at the neck for minutes (seeds 6, 94).
  const f = half && rm.shape === 'twin' ? layoutFrame(rm) : { x: rm.x, y: rm.y, r: rm.r };
  const c = m.corridors.find((q) => q.a === room);
  let a = 0;
  if (c) { const e = corridorEnds(m, c); a = datan2(e.y1 - f.y, e.x1 - f.x); }
  const out: { x: number; y: number }[] = [];
  for (let k = 0; k < 3; k++) {
    const t = a + (k * 2 * Math.PI) / 3;
    const q = roomClamp(rm, f.x + dcos(t) * f.r * SEAL_SPOTS.out, f.y + dsin(t) * f.r * SEAL_SPOTS.out, SEAL_SPOTS.pad);
    out.push({ x: Math.round(q.x), y: Math.round(q.y) });
  }
  return out;
}
/**
 * Hold the hearth: the brazier stands in the room's middle (pulled `HEARTH_SPOT.back` of the way back toward the near
 * doorway, so the hero walks in to it and foes come from every side).
 */
export const HEARTH_SPOT = { back: 0.1, pad: 90 };
export function hearthSpot(m: HallsGeo, room: number): { x: number; y: number } {
  const rm = m.rooms[room];
  const c = m.corridors.find((q) => q.b === room);
  let x = rm.x, y = rm.y;
  if (c) { const e = corridorEnds(m, c); x += (e.x2 - rm.x) * HEARTH_SPOT.back; y += (e.y2 - rm.y) * HEARTH_SPOT.back; }
  const q = roomClamp(rm, x, y, HEARTH_SPOT.pad);
  return { x: Math.round(q.x), y: Math.round(q.y) };
}

/**
 * Top ten step 4, "Carry the ember": where room `room`'s embers lie and its brazier stands. The brazier is just inside the
 * far doorway (the corridor on toward the door guard); one ember by the near doorway, the others out to either side of
 * the room's middle, so each carry crosses the room. EMBER_SPOTS sets how many and how far.
 * Batch 16 step 5zzzi: the one by the doorway lies `doorSide` of the room's radius off to the side. It lay on the way in,
 * so every hero held it 0.6 s after the pack woke, attack off with all seven Rimehounds up (small phone: 34 of 259 health
 * left). Now taking one is a choice: fight first, or carry with the pack on you.
 */
export const EMBER_SPOTS = { count: 4, doorIn: 90, doorSide: 0.5, side: 0.75, pad: 70 };
export function emberJobSpots(m: HallsGeo, room: number): Extract<HallsJob, { kind: 'ember' }> {
  const rm = m.rooms[room];
  // The near doorway is the corridor in from the room before (it ends in this room as its b), the far one the corridor on
  // (it starts here as its a).
  const end = (far: boolean) => {
    const c = m.corridors.find((q) => (far ? q.a : q.b) === room);
    if (!c) return { x: rm.x, y: rm.y };
    const e = corridorEnds(m, c);
    return far ? { x: e.x1, y: e.y1 } : { x: e.x2, y: e.y2 };
  };
  const near = end(false), far = end(true);
  const ax = far.x - near.x, ay = far.y - near.y, al = dhypot(ax, ay) || 1, ux = ax / al, uy = ay / al;
  const S = EMBER_SPOTS;
  const at = (x: number, y: number) => { const q = roomClamp(rm, x, y, S.pad); return { x: Math.round(q.x), y: Math.round(q.y) }; };
  const brazier = at(far.x - ux * S.doorIn, far.y - uy * S.doorIn);
  const off = rm.r * S.doorSide;
  const embers = [at(near.x + ux * S.doorIn + uy * off, near.y + uy * S.doorIn - ux * off)];
  const mx = (near.x + far.x) / 2, my = (near.y + far.y) / 2, w = rm.r * S.side;
  for (let k = 1; k < S.count; k++) {
    const side = k % 2 ? 1 : -1, back = Math.floor((k - 1) / 2) * 0.15;
    embers.push(at(mx - uy * w * side - ux * al * back, my + ux * w * side - uy * al * back));
  }
  return { kind: 'ember', embers, brazier };
}

/**
 * Batch 16 step 5zc (20 Dec panel, veteran at Kiln t15: "two embers sat in the lava column", a quit risk): a job room's
 * spots never lie in a hazard. The room's layout (lava, pillars) is rolled after its spots (World.hallsLayouts), so each
 * ember or brazier that stands within `lava` of a channel's edge, or `stone` of a pillar's, moves to the nearest clear
 * floor (rings out from where it was, `step` apart), still `pad` inside the room. `lava` is past EMBER_JOB.pickR (44),
 * so a hero picks every ember up without setting foot in the lava.
 */
export const JOB_SPOT_CLEAR = { lava: 60, stone: 40, pad: 70, step: 20, rings: 16, around: 16 };
export function clearJobSpots(
  rm: HallsRoom,
  spots: { x: number; y: number }[],
  lava: { x1: number; y1: number; x2: number; y2: number; w: number }[],
  stones: { x: number; y: number; r: number }[],
): number {
  const C = JOB_SPOT_CLEAR;
  const clear = (x: number, y: number) => {
    if (roomGap(rm, x, y) < C.pad - 0.5) return false;
    for (const c of lava) { const q = segClosest(x, y, c.x1, c.y1, c.x2, c.y2); if (dhypot(x - q.x, y - q.y) < c.w / 2 + C.lava) return false; }
    for (const s of stones) if (dhypot(x - s.x, y - s.y) < s.r + C.stone) return false;
    return true;
  };
  let moved = 0;
  for (const p of spots) {
    if (clear(p.x, p.y)) continue;
    search: for (let k = 1; k <= C.rings; k++) {
      for (let a = 0; a < C.around; a++) {
        const t = (a * 2 * Math.PI) / C.around;
        const x = Math.round(p.x + dcos(t) * k * C.step), y = Math.round(p.y + dsin(t) * k * C.step);
        if (clear(x, y)) { p.x = x; p.y = y; moved++; break search; }
      }
    }
  }
  return moved;
}

// ---------------------------------------------------------------- geometry

function segClosest(px: number, py: number, x1: number, y1: number, x2: number, y2: number): { x: number; y: number } {
  const vx = x2 - x1, vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / len2));
  return { x: x1 + vx * t, y: y1 + vy * t };
}

/** Where corridor `c`'s centre line ends: (x1, y1) in room a, (x2, y2) in room b. */
export function corridorEnds(m: HallsGeo, c: HallsCorridor): { x1: number; y1: number; x2: number; y2: number } {
  const a = m.rooms[c.a], b = m.rooms[c.b];
  return { x1: c.ax ?? a.x, y1: c.ay ?? a.y, x2: c.bx ?? b.x, y2: c.by ?? b.y };
}

function partGap(p: RoomPart, x: number, y: number): number {
  if ('c' in p) return p.c[2] - dhypot(x - p.c[0], y - p.c[1]);
  const [cx, cy, hx, hy] = 'o' in p ? p.o : p.b;
  const dx = Math.abs(x - cx) - hx, dy = Math.abs(y - cy) - hy;
  const g = -(dhypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0));
  return 'o' in p ? Math.min(g, -(dx + dy + p.o[4]) * Math.SQRT1_2) : g;
}

/** How far (x, y) stands inside room `rm`'s floor from its nearest wall or island (negative: outside it, by that much). */
export function roomGap(rm: HallsRoom, x: number, y: number): number {
  let g: number;
  if (!rm.parts) g = rm.r - dhypot(x - rm.x, y - rm.y);
  else {
    g = -Infinity;
    for (const p of rm.parts) g = Math.max(g, partGap(p, x, y));
  }
  if (rm.holes) for (const h of rm.holes) g = Math.min(g, -partGap(h, x, y));
  return g;
}

/** The unit direction from (x, y) that leads most directly further into room `rm`'s floor. */
export function roomInward(rm: HallsRoom, x: number, y: number): { x: number; y: number } {
  if (!rm.parts && !rm.holes) {
    const dx = rm.x - x, dy = rm.y - y, d = dhypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  const gx = roomGap(rm, x + 1, y) - roomGap(rm, x - 1, y), gy = roomGap(rm, x, y + 1) - roomGap(rm, x, y - 1);
  const d = dhypot(gx, gy);
  if (d < 1e-6) {
    const dx = rm.x - x, dy = rm.y - y, e = dhypot(dx, dy) || 1;
    return { x: dx / e, y: dy / e };
  }
  return { x: gx / d, y: gy / d };
}

/** The nearest point at least `pad` inside room `rm`'s floor to (x, y) (exact for a round room; a few steps otherwise). */
export function roomClamp(rm: HallsRoom, x: number, y: number, pad: number): { x: number; y: number } {
  if (!rm.parts && !rm.holes) {
    const dx = x - rm.x, dy = y - rm.y, d = dhypot(dx, dy) || 1, max = Math.max(0, rm.r - pad);
    return d <= max ? { x, y } : { x: rm.x + (dx / d) * max, y: rm.y + (dy / d) * max };
  }
  for (let k = 0; k < 8; k++) {
    const g = roomGap(rm, x, y);
    if (g >= pad - 0.5) break;
    const n = roomInward(rm, x, y);
    x += n.x * (pad - g + 0.5);
    y += n.y * (pad - g + 0.5);
  }
  return { x, y };
}

/** Which room (index) holds (x, y) with `pad` to spare, or -1. */
export function roomAt(m: HallsGeo, x: number, y: number, pad = 0): number {
  for (let i = 0; i < m.rooms.length; i++) {
    const r = m.rooms[i];
    if (sq(x - r.x) + sq(y - r.y) > sq(r.r - pad)) continue;
    if ((!r.parts && !r.holes) || roomGap(r, x, y) >= pad) return i;
  }
  return -1;
}

/**
 * H2b: a sealed room's grates (rm.lock past HALLS.lockDelay) close its doorways: nothing inside its floor gets out, and
 * nothing outside gets in (`letIn`, co-op heroes only: design 25 Nov, "Grates let heroes in, never out"). `o` (radius `r`)
 * is kept wholly on its own side of the room's wall. The side is where `o`
 * started the tick (`px`, `py`, when it has them), so a dash or leap that lands past the grates (Blink, Glimmer Step,
 * Interpose, Sidestep, Charge, Rending Dash) stops at them instead.
 */
/** How far off a sealed grate clampGrates keeps anything, on either side. */
export const GRATE_SKIN = 2;
export function clampGrates(m: HallsGeo, o: { x: number; y: number; px?: number; py?: number }, r: number, letIn = false): void {
  for (const rm of m.rooms) {
    if (rm.lock === undefined || rm.lock < HALLS.lockDelay) continue;
    const from = o.px !== undefined && o.py !== undefined;
    if (!from && sq(o.x - rm.x) + sq(o.y - rm.y) > sq(rm.r + r)) continue;
    const g = roomGap(rm, o.x, o.y);
    const wasIn = from ? roomGap(rm, o.px!, o.py!) >= 0 : g >= 0;
    // QA, 25 Nov: each side stays GRATE_SKIN off the grate, so a hero and a foe pressed on its two sides never meet at
    // exactly radius + radius (a touch passed there on float error, through a sealed grate).
    const k = r + GRATE_SKIN;
    if (wasIn) {
      if (g >= k) continue;
      const q = roomClamp(rm, o.x, o.y, k);
      o.x = q.x;
      o.y = q.y;
    } else {
      // Design, 25 Nov ("Grates let heroes in, never out"): in co-op a hero shut outside can walk in through a grate.
      if (g <= -k || letIn) continue;
      const n = roomInward(rm, o.x, o.y);
      o.x -= n.x * (k + g);
      o.y -= n.y * (k + g);
    }
  }
}

/**
 * H2b: does a step from (ax, ay) to (bx, by) cross a sealed room's grates (in to out or out to in)? Hero shots stop
 * there, so nothing crosses a sealed room's doorways (h2-plan.md, "Room lock").
 */
export function grateCut(m: HallsGeo, ax: number, ay: number, bx: number, by: number): boolean {
  for (const rm of m.rooms) {
    if (rm.lock === undefined || rm.lock < HALLS.lockDelay) continue;
    if ((roomGap(rm, ax, ay) >= 0) !== (roomGap(rm, bx, by) >= 0)) return true;
  }
  return false;
}

/** Which corridor (index) holds (x, y) with `pad` to spare, or -1. */
export function corridorAt(m: HallsGeo, x: number, y: number, pad = 0): number {
  const hw = HALLS.corridor / 2 - pad;
  for (let i = 0; i < m.corridors.length; i++) {
    const e = corridorEnds(m, m.corridors[i]);
    const q = segClosest(x, y, e.x1, e.y1, e.x2, e.y2);
    if (sq(x - q.x) + sq(y - q.y) <= hw * hw) return i;
  }
  return -1;
}

/** Whether a circle of radius `pad` at (x, y) stands wholly inside the map's rooms and corridors (one shape at least). */
export function inside(m: HallsGeo, x: number, y: number, pad = 0): boolean {
  return roomAt(m, x, y, pad) >= 0 || corridorAt(m, x, y, pad) >= 0;
}

/**
 * Batch 16 step 5zzzzk: the floor within `reach` of (x, y) as closed outlines ([x0, y0, x1, y1, ...]: rooms without their islands,
 * and corridors), all wound the same way, so that filled together (non-zero) they are its union.
 */
export function floorNear(m: HallsGeo, x: number, y: number, reach: number): number[][] {
  const out: number[][] = [];
  for (const rm of m.rooms) {
    if (dhypot(rm.x - x, rm.y - y) > rm.r + reach) continue;
    out.push(rm.edge?.[0] && rm.edge[0].length >= 6 ? rm.edge[0] : Array.from({ length: 48 }, (_, k) => { const a = (k / 48) * Math.PI * 2; return [rm.x + dcos(a) * rm.r, rm.y + dsin(a) * rm.r]; }).flat());
  }
  const hw = HALLS.corridor / 2;
  for (const c of m.corridors) {
    const e = corridorEnds(m, c), q = segClosest(x, y, e.x1, e.y1, e.x2, e.y2);
    if (dhypot(x - q.x, y - q.y) > hw + reach) continue;
    const d = dhypot(e.x2 - e.x1, e.y2 - e.y1) || 1, nx = (-(e.y2 - e.y1) / d) * hw, ny = ((e.x2 - e.x1) / d) * hw;
    out.push([e.x1 + nx, e.y1 + ny, e.x2 + nx, e.y2 + ny, e.x2 - nx, e.y2 - ny, e.x1 - nx, e.y1 - ny]);
  }
  const area = (l: number[]) => { let a = 0; for (let k = 0; k < l.length; k += 2) { const j = (k + 2) % l.length; a += l[k] * l[j + 1] - l[j] * l[k + 1]; } return a; };
  return out.map((l) => (area(l) >= 0 ? l : l.reduce<number[]>((r, _, k) => (k % 2 ? r : [l[k], l[k + 1], ...r]), [])));
}

/** Keeps `o` (radius `r`) inside the map: outside every room and corridor, it moves to the nearest point inside one. */
export function clampHalls(m: HallsGeo, o: { x: number; y: number }, r: number): void {
  if (inside(m, o.x, o.y, r)) return;
  let bx = o.x, by = o.y, bd = Infinity;
  for (const rm of m.rooms) {
    // A far room can't hold the nearest point (its bounding circle is further than the best so far).
    const far = dhypot(o.x - rm.x, o.y - rm.y) - rm.r;
    if (far > 0 && far * far > bd) continue;
    const q = roomClamp(rm, o.x, o.y, Math.min(r, rm.r));
    const dd = sq(q.x - o.x) + sq(q.y - o.y);
    if (dd < bd && roomGap(rm, q.x, q.y) >= Math.min(r, rm.r) - 1) { bd = dd; bx = q.x; by = q.y; }
  }
  const hw = Math.max(0, HALLS.corridor / 2 - r);
  for (const c of m.corridors) {
    const e = corridorEnds(m, c);
    const q = segClosest(o.x, o.y, e.x1, e.y1, e.x2, e.y2);
    const dx = o.x - q.x, dy = o.y - q.y, d = dhypot(dx, dy) || 1;
    const x = q.x + (dx / d) * Math.min(d, hw), y = q.y + (dy / d) * Math.min(d, hw);
    const dd = sq(x - o.x) + sq(y - o.y);
    if (dd < bd) { bd = dd; bx = x; by = y; }
  }
  o.x = bx;
  o.y = by;
}

/**
 * Batch 16 step 5zn (20 Dec panel, co-op duo Flue t12 + survivors fan Ashvents t9: "move up does nothing" under a
 * square room's top wall, its way out up and off to one side). Out of a fight, a hero whose stick pushes into a wall
 * that holds a doorway is slid along it to that doorway. `blocked`: a step whose headway along the push is under this
 * share of it was stopped by a wall, and a slide starts. `touch`: once sliding, it goes on while the headway stays under
 * this share and the stick within `hold` radians of where it was (on a curved wall, a twin's halves, the push alone
 * slid back away from the doorway at any lower share, and cancelled the slide). `align`: the corridor must leave the room within ~53 degrees of the push
 * (cos). `reach`: the doorway's axis may be this far along the wall (900: a twin's far half). `done`: within this of
 * the axis the push itself walks in. `hole`: within this of a ring's island or a cross's pillar, no slide.
 */
export const DOOR_ASSIST = { blocked: 0.35, touch: 0.9, hold: 0.1, align: 0.6, reach: 900, done: 4, hole: 20 };

/**
 * The unit direction to slide a hero at (x, y) pushing (ux, uy) (unit) into a wall toward the doorway in that wall:
 * along the wall (square to the push) toward the axis of the room's corridor that leaves the way of the push. Null when
 * the hero isn't in a room, no corridor leaves that way, or the hero already stands on its axis.
 */
export function doorAssist(m: HallsGeo, x: number, y: number, ux: number, uy: number): { x: number; y: number } | null {
  const ri = roomAt(m, x, y);
  if (ri < 0) return null;
  // Stopped by a ring's island or a cross's pillar, not the room's wall: a hero walks round those (the arrow shows how).
  const rm = m.rooms[ri];
  if (rm.holes?.some((h) => -partGap(h, x, y) < DOOR_ASSIST.hole)) return null;
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (const c of m.corridors) {
    if (c.a !== ri && c.b !== ri) continue;
    const e = corridorEnds(m, c);
    const [ex, ey, ox, oy] = c.a === ri ? [e.x1, e.y1, e.x2, e.y2] : [e.x2, e.y2, e.x1, e.y1];
    const dl = dhypot(ox - ex, oy - ey) || 1, dx = (ox - ex) / dl, dy = (oy - ey) / dl;
    if (dx * ux + dy * uy < DOOR_ASSIST.align) continue;
    // Where the corridor's axis meets the line through the hero square to the push: slide along that line to it.
    const t = ((x - ex) * ux + (y - ey) * uy) / (dx * ux + dy * uy);
    const ax = ex + dx * t, ay = ey + dy * t;
    const lx = ax - x, ly = ay - y, l = dhypot(lx, ly);
    if (l > DOOR_ASSIST.reach || l >= bd) continue;
    if (l < DOOR_ASSIST.done) return null;
    bd = l;
    best = { x: lx / l, y: ly / l };
  }
  return best;
}

/** Whether the straight walk from (x1, y1) to (x2, y2) stays inside the map (sampled every 40 units). */
export function clearWalk(m: HallsGeo, x1: number, y1: number, x2: number, y2: number, pad = 0, step = 40): boolean {
  const d = dhypot(x2 - x1, y2 - y1);
  // `step`: how far apart the line is sampled. Bots check their own walk every BOT_WALK_STEP (see hallsWay).
  const n = Math.max(1, Math.ceil(d / step));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (!inside(m, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, pad)) return false;
  }
  return true;
}

/**
 * QA, 25 Nov: bots check their own straight walks (to the goal, to a bag) every 16 units, not 40. At 40 a hole's corner
 * could fall between samples from one step and not the next, so a bot's way flipped every tick and it stood still short
 * of the door (Ashvents t8 seed 1). Foes and the walking graph keep 40 (cheaper; a foe chasing a hero doesn't stall).
 */
export const BOT_WALK_STEP = 16;

/** The rooms from `from` to `to` along the corridors, both ends included (the map is a tree, so this is the only way). */
export function roomPath(m: HallsGeo, from: number, to: number): number[] {
  const prev = new Array<number>(m.rooms.length).fill(-2);
  prev[from] = -1;
  const queue = [from];
  while (queue.length) {
    const r = queue.shift()!;
    if (r === to) break;
    for (const c of m.corridors) {
      const n = c.a === r ? c.b : c.b === r ? c.a : -1;
      if (n >= 0 && prev[n] === -2) { prev[n] = r; queue.push(n); }
    }
  }
  if (prev[to] === -2) return [from];
  const out: number[] = [];
  for (let r = to; r !== -1; r = prev[r]) out.unshift(r);
  return out;
}

// ---------------------------------------------------------------- walking (H2c: rooms that aren't convex)

/**
 * The map's walking graph: every room's waypoints (HallsRoom.nav, or its centre) and both ends of every corridor, joined
 * where the walk between two of them is clear, with the shortest walk between every pair (Floyd). Built once a map.
 */
interface Nav {
  pts: { x: number; y: number }[];
  /** Rooms (index) and corridors (100 + index) each point stands in. */
  area: number[][];
  d: Float64Array;
  next: Int16Array;
  /** The first point of each room's waypoints. */
  roomStart: number[];
}
const NAV_PAD = 12;
/** A straight walk counts as clear with this much room to spare (a walker is about this wide). */
const WAY_PAD = 16;
const NAVS = new WeakMap<object, Nav>();

function areasAt(m: HallsGeo, x: number, y: number): number[] {
  const out: number[] = [];
  m.rooms.forEach((rm, i) => { if (roomGap(rm, x, y) >= 0) out.push(i); });
  const hw = HALLS.corridor / 2;
  m.corridors.forEach((c, i) => {
    const e = corridorEnds(m, c);
    const q = segClosest(x, y, e.x1, e.y1, e.x2, e.y2);
    if (sq(x - q.x) + sq(y - q.y) <= hw * hw) out.push(100 + i);
  });
  return out;
}

function navOf(m: HallsGeo): Nav {
  let nav = NAVS.get(m.rooms);
  if (nav) return nav;
  const pts: { x: number; y: number }[] = [];
  const roomStart: number[] = [];
  m.rooms.forEach((rm) => { roomStart.push(pts.length); for (const [x, y] of rm.nav ?? [[rm.x, rm.y]]) pts.push({ x, y }); });
  for (const c of m.corridors) { const e = corridorEnds(m, c); pts.push({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }); }
  const n = pts.length;
  const area = pts.map((p) => areasAt(m, p.x, p.y));
  const d = new Float64Array(n * n).fill(Infinity);
  const next = new Int16Array(n * n).fill(-1);
  for (let i = 0; i < n; i++) { d[i * n + i] = 0; next[i * n + i] = i; }
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!area[i].some((a) => area[j].includes(a))) continue;
      const a = pts[i], b = pts[j];
      if (!clearWalk(m, a.x, a.y, b.x, b.y, NAV_PAD)) continue;
      const l = dhypot(a.x - b.x, a.y - b.y);
      d[i * n + j] = d[j * n + i] = l;
      next[i * n + j] = j;
      next[j * n + i] = i;
    }
  }
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      const ik = d[i * n + k];
      if (ik === Infinity) continue;
      for (let j = 0; j < n; j++) {
        const v = ik + d[k * n + j];
        if (v < d[i * n + j]) { d[i * n + j] = v; next[i * n + j] = next[i * n + k]; }
      }
    }
  }
  nav = { pts, area, d, next, roomStart };
  NAVS.set(m.rooms, nav);
  return nav;
}

/** How far (x, y) stands from the nearest wall of the roomiest room or corridor it is in (negative: off the floor). */
function floorGap(m: HallsGeo, x: number, y: number): number {
  let g = -Infinity;
  for (const rm of m.rooms) if (sq(x - rm.x) + sq(y - rm.y) <= rm.r * rm.r) g = Math.max(g, roomGap(rm, x, y));
  const hw = HALLS.corridor / 2;
  for (const c of m.corridors) {
    const e = corridorEnds(m, c);
    const q = segClosest(x, y, e.x1, e.y1, e.x2, e.y2);
    g = Math.max(g, hw - dhypot(x - q.x, y - q.y));
  }
  return g;
}

/** The walking-graph points the walk from (x, y) reaches in a straight line, with how far each is. */
function seen(m: HallsGeo, nav: Nav, x: number, y: number, step = 40, room = WAY_PAD): [number, number][] {
  const here = areasAt(m, x, y);
  const out: [number, number][] = [];
  // With room to spare first (a walker aiming past a jutting corner, as where a twin's halves meet, snags on it).
  for (const pad of [Math.max(0, Math.min(room, floorGap(m, x, y))), 0]) {
    nav.pts.forEach((p, i) => {
      if (here.length && !nav.area[i].some((a) => here.includes(a))) return;
      if (clearWalk(m, x, y, p.x, p.y, pad, step)) out.push([i, dhypot(p.x - x, p.y - y)]);
    });
    if (out.length) return out;
  }
  // Off the floor, or nothing in sight: the nearest point.
  let best = 0, bd = Infinity;
  nav.pts.forEach((p, i) => { const dd = dhypot(p.x - x, p.y - y); if (dd < bd) { bd = dd; best = i; } });
  return [[best, bd]];
}

/**
 * Where a walker at (x, y) should head to reach (tx, ty): the target itself when the straight walk is clear, else the
 * next point on the shortest walk through the map's walking graph (round a ring's island, a cross's pillars, the
 * corridors). Used by awake foes (World.updateEnemies) and bots (sim/bot.ts), who pass a `memo` so they keep to it.
 */
export function hallsWay(m: HallsGeo, x: number, y: number, tx: number, ty: number, step = 40, bot = false, memo?: WayMemo): { x: number; y: number } {
  const room = Math.max(WAY_PAD, memo?.r ?? 0);
  let i = wayPoint(m, x, y, tx, ty, step, bot, room);
  if (memo) {
    if (memo.to !== i && memo.to !== WAY_NONE && wayKept(m, memo.to, x, y, tx, ty, step, room)) i = memo.to;
    memo.to = i;
  }
  if (i === WAY_STRAIGHT) return { x: tx, y: ty };
  const p = navOf(m).pts[i];
  return { x: p.x, y: p.y };
}

/**
 * Where a walker was last heading (one per foe or bot): a walking-graph point, WAY_STRAIGHT at its target, or WAY_NONE.
 * 23 Dec 2026: without it the way is picked fresh each tick with as much wall margin as the walker has right there, so
 * one step could shut the line it was walking, the next step open it again, and a foe shook on the spot for good while
 * its hero stood still (a Glarewell ring room, 230-290 s; about 1 walk in 100 on all 12 places). `r`: the walker's
 * radius, so a wide foe doesn't pick a line past a corner that its body can't follow.
 */
export interface WayMemo { to: number; r?: number }
export const WAY_NONE = -2;
export const WAY_STRAIGHT = -1;
/** A kept way point may cost this much more walking than the best one. */
const WAY_SLACK = 60;

/** Whether a walker keeps to its last heading: the line there is still open, it isn't there yet, and it's no real detour. */
function wayKept(m: HallsGeo, to: number, x: number, y: number, tx: number, ty: number, step: number, room: number): boolean {
  const pad = Math.max(0, Math.min(floorGap(m, x, y), floorGap(m, tx, ty), room) - 1);
  if (to === WAY_STRAIGHT) return clearWalk(m, x, y, tx, ty, pad, step);
  const nav = navOf(m), n = nav.pts.length, p = nav.pts[to];
  const d = dhypot(p.x - x, p.y - y);
  if (d < 30 || !clearWalk(m, x, y, p.x, p.y, pad, step)) return false;
  const ends = seen(m, nav, tx, ty, step, room);
  const cost = (from: [number, number][]) => { let c = Infinity; for (const [i, di] of from) for (const [j, dj] of ends) c = Math.min(c, di + nav.d[i * n + j] + dj); return c; };
  return cost([[to, d]]) <= cost(seen(m, nav, x, y, step, room)) + WAY_SLACK;
}

/** hallsWay's pick from where the walker stands: a walking-graph point's index, or WAY_STRAIGHT. */
function wayPoint(m: HallsGeo, x: number, y: number, tx: number, ty: number, step: number, bot: boolean, room = WAY_PAD): number {
  // Room to spare, but no more than either end has (a bag dropped against a wall is still walked straight to).
  const pad = Math.max(0, Math.min(room, floorGap(m, x, y), floorGap(m, tx, ty)));
  if (clearWalk(m, x, y, tx, ty, pad, step)) return WAY_STRAIGHT;
  const nav = navOf(m), n = nav.pts.length;
  const from = seen(m, nav, x, y, step, room), to = seen(m, nav, tx, ty, step, room);
  let best = Infinity, bi = from[0][0], bj = to[0][0];
  for (const [i, di] of from) for (const [j, dj] of to) {
    const c = di + nav.d[i * n + j] + dj;
    if (c < best) { best = c; bi = i; bj = j; }
  }
  const p = nav.pts[bi];
  // QA, 25 Nov (Ashvents t7 seed 1, Lumen + Lumen): within 30 of a nav point that sees the target too, a walker goes
  // straight at the target (below), but one step on it is past 30 and the padded line fails (a hole's corner near the
  // bag), so it turned back to the point, and so on forever. A bot whose nav point sees the target walks straight at it
  // whenever the unpadded line is clear, from both sides of that 30.
  if (bot && bi === bj && clearWalk(m, x, y, tx, ty, 0, step)) return WAY_STRAIGHT;
  if (dhypot(p.x - x, p.y - y) < 30) {
    // Already there: on to the next point (or the target, from the last one).
    if (bi === bj) return WAY_STRAIGHT;
    const k = nav.next[bi * n + bj];
    if (k >= 0) return k;
  }
  return bi;
}

/**
 * Batch 16 step 5zw (casual and kid testers: an empty start room, then a corridor before the first foe): a run starts
 * this many world units of walking short of where its first room wakes (`lead`), on the walking line from the
 * entrance's middle to the first main-path room, so the first foe is up in about 2-2.5 s (it was 3.9-5.2 s). A map
 * whose first wake is closer than `lead` keeps the entrance's middle. The map itself doesn't change.
 *
 * Batch 16 step 5zzzzc: on a map whose first room is a fork (the Kiln run) that spot was inside the hard door's corridor,
 * past the choice. Such a run starts in the entrance midway between the two doorways, `forkBack` short of their line, so
 * both signs are ahead of the hero and the doors cost the same walk (the first foe is up in about 6 s).
 */
export const HALLS_START = { lead: 400, forkBack: 90 };

/** Batch 16 step 5zw: where a run's party starts on map `m` (see HALLS_START). */
export function hallsStart(m: HallsMap): { x: number; y: number } {
  const first = mainRooms(m)[1];
  if (first === undefined || first < 0) return { x: 0, y: 0 };
  const doors = m.packs.filter((p) => p.fork).map((p) => m.corridors.find((c) => c.a === 0 && c.b === p.room));
  if (doors.length === 2 && doors[0] && doors[1]) {
    const a = corridorEnds(m, doors[0]), b = corridorEnds(m, doors[1]);
    return { x: (a.x1 + b.x1) / 2, y: (a.y1 + b.y1) / 2 + HALLS_START.forkBack };
  }
  const rm = m.rooms[first];
  const goal = m.packs.find((p) => p.room === first) ?? rm;
  const line = hallsWalkLine(m, 0, 0, goal.x, goal.y);
  // Walk the line in 5-unit steps to the first spot a hero there would wake a pack: inside a room-wake pack's room, or
  // within reach of any pack.
  const wakes = (x: number, y: number) => m.packs.some((p) => (p.roomWake && roomAt(m, x, y) === p.room) || sq(p.x - x) + sq(p.y - y) <= sq(HALLS.reach));
  const pts: { x: number; y: number; d: number }[] = [];
  let d = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], len = dhypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t < len; t += 5) {
      const x = a.x + ((b.x - a.x) * t) / len, y = a.y + ((b.y - a.y) * t) / len;
      if (wakes(x, y)) {
        const at = d + t - HALLS_START.lead;
        if (at <= 0) return { x: 0, y: 0 };
        // Back along the line to `at`.
        let k = pts.length - 1;
        while (k > 0 && pts[k].d > at) k--;
        const p = pts[k], q = k + 1 < pts.length ? pts[k + 1] : { x, y, d: d + t };
        const f = q.d > p.d ? Math.min(1, (at - p.d) / (q.d - p.d)) : 0;
        return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
      }
      pts.push({ x, y, d: d + t });
    }
    d += len;
  }
  return { x: 0, y: 0 };
}

/** H2c: the walking-graph path from (x1, y1) to (x2, y2), both ends included (the checker's walking line). */
export function hallsWalkLine(m: HallsGeo, x1: number, y1: number, x2: number, y2: number): { x: number; y: number }[] {
  const out = [{ x: x1, y: y1 }];
  let x = x1, y = y1;
  for (let k = 0; k < 200; k++) {
    const w = hallsWay(m, x, y, x2, y2);
    // Step to the waypoint itself (then hallsWay moves on from it).
    out.push(w);
    if (w.x === x2 && w.y === y2) return out;
    x = w.x;
    y = w.y;
  }
  out.push({ x: x2, y: y2 });
  return out;
}

/**
 * A push away from the nearest wall when within `within` of it, scaled 0 to 1 by how close (bots use it in place of
 * the arena's "don't get pinned against the wall").
 */
export function wallPush(m: HallsGeo, x: number, y: number, within: number): { x: number; y: number; k: number } {
  let gap = -Infinity, cx = x, cy = y, room = -1;
  // The roomiest shape the point is in decides the wall it is near.
  m.rooms.forEach((r, i) => {
    const g = roomGap(r, x, y);
    if (g > gap) { gap = g; room = i; }
  });
  for (const c of m.corridors) {
    const e = corridorEnds(m, c);
    const q = segClosest(x, y, e.x1, e.y1, e.x2, e.y2);
    const g = HALLS.corridor / 2 - dhypot(x - q.x, y - q.y);
    if (g > gap) { gap = g; cx = q.x; cy = q.y; room = -1; }
  }
  if (gap >= within) return { x: 0, y: 0, k: 0 };
  const k = Math.min(1, (within - gap) / within);
  if (room >= 0) { const n = roomInward(m.rooms[room], x, y); return { x: n.x, y: n.y, k }; }
  const dx = cx - x, dy = cy - y, d = dhypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d, k };
}

/** The main-path room order the bots and the edge arrow follow (R0, R1, R3, R5, door). */
export const MAIN_ROOMS = [0, 1, 3, 5, DOOR_ROOM];

/**
 * H2c: where a room's rolled layout stands. Pillars and vents go on a ring round `x, y` at the arena's spacing scaled by
 * `r / ARENA`; a lava channel crosses through it. World.hallsLayouts drops any piece that would stand off the floor.
 */
export function layoutFrame(rm: HallsRoom): { x: number; y: number; r: number } {
  if (rm.shape === 'hall' && rm.parts) { const [x, y, hx] = (rm.parts[0] as { b: number[] }).b; return { x, y, r: hx }; }
  if (rm.shape === 'twin' && rm.parts) { const [x, y, r] = (rm.parts[0] as { c: number[] }).c; return { x, y, r }; }
  if (rm.shape && rm.shape in OWN_FRAME) return { x: rm.x, y: rm.y, r: OWN_FRAME[rm.shape as OwnShape] };
  if (rm.shape === 'cross' || rm.shape === 'ring') return { x: rm.x, y: rm.y, r: rm.shape === 'ring' ? rm.r : 450 };
  return { x: rm.x, y: rm.y, r: rm.r };
}

// ---------------------------------------------------------------- H2c generator

/**
 * Design's room sizes (h2-plan.md, H2c "Rooms"): round radius 390-550, hall 700-900 long by 420-520 wide (long axis
 * north-south), cross a 900 box with four 200-square pillars set 120 in from its walls (260-wide arms between them,
 * a loop round each), ring radius 520 round a 160 hearth island, twin two rounds of
 * radius 360-420 meeting in a 300-wide gap. Main-path corridors 300-400 (design, 25 Nov: short, so the walk stays
 * inside 3,600-5,600 now C has its own room; the checker allows 300-700) and east-west ones 300-400. Doorways end `port` inside a room's wall.
 */
export const HALLS_GEN = {
  round: [390, 550] as [number, number],
  hallLen: [700, 900] as [number, number],
  hallWide: [420, 520] as [number, number],
  crossBox: 900,
  /** The cross's four pillars: this square, set this far in from the walls (so the arms between them are 260 wide). */
  pillar: 200,
  pillarIn: 120,
  ring: 520,
  island: 160,
  twin: [360, 420] as [number, number],
  twinGap: 300,
  /** Main-path corridors (rim to rim) and side ones (east-west). */
  corridor: [300, 400] as [number, number],
  sideCorridor: [300, 400] as [number, number],
  /** A main corridor's sideways drift, at most this share of its length (they run mostly north-south). */
  drift: 0.35,
  port: 40,
  /** The boss door's alcove: its radius, and the gap from the door guard's room to it (as the template). */
  alcove: 130,
  alcoveGap: 26,
  /** The door guard stands this far inside the doorway to the boss door. */
  guardIn: 156,
  /** Design's checker (h2-plan.md, H2c "Rules"). */
  walk: [3600, 5600] as [number, number],
  /** The Kiln run's walk (entrance, a fork room, the door guard's room): fewer, bigger fights, 21 Dec 2026. */
  runWalk: [2800, 3800] as [number, number],
  /** A TWO_FIGHTS place's walk (R0, R3, R5): fewer, bigger fights, batch F. */
  twoWalk: [2600, 4000] as [number, number],
  roomGap: 80,
  cOff: 260,
  packApart: 700,
  minAcross: 420,
  tries: 400,
  /** H5 (design's h5-plan.md): a raid's rooms, for four heroes. Round radius and Hall width. */
  raidRound: [450, 550] as [number, number],
  raidWide: [480, 520] as [number, number],
};

const G = HALLS_GEN;

/**
 * Batch 18 step 4 (Steve, 23 Dec 2026, "still screaming heavily of 'ai generated' ... weird awkward environment details";
 * the audit: five places opened on the same room, since every place rolled the same shapes from the same seed). Each
 * place has a room shape of its own: `entrance` is always it, and `first` is what its first fight room (R3) rolls
 * from. The other rooms still roll as before, so runs keep differing. The Kiln (the fork's two doors), the Wrackline
 * (open water, rafts) and the raids are not listed and keep their rolls.
 */
export const OWN_ROOMS: Partial<Record<DungeonId, { entrance: RoomShape; first: RoomShape[] }>> = {
  foundry: { entrance: 'vats', first: ['vats', 'hall'] },
  glarewell: { entrance: 'facet', first: ['ring', 'facet'] },
  coldmarrow: { entrance: 'chapel', first: ['chapel', 'twin'] },
  hammerdeep: { entrance: 'cross', first: ['cross', 'hall'] },
  ashvents: { entrance: 'cave', first: ['cave', 'round'] },
  pressworks: { entrance: 'press', first: ['press', 'cross'] },
};
/** The own shapes' sizes, half widths and heights, before `scale` (rolled per room, so two rooms of a kind differ a little). */
export const OWN_SIZE = {
  scale: [0.96, 1.06] as [number, number],
  /** Foundry: a square-cornered hall with two round vats, one up-path and one down-path of the middle. */
  vats: { hx: 440, hy: 420, vat: 105, vx: 205, vy: 170 },
  /** Glarewell: a cut lens, eight straight facets. */
  facet: { h: 460, cut: 330 },
  /** Coldmarrow: a chapel, nave north-south and transepts, no islands. */
  chapel: { nave: 225, hy: 460, transept: 210, hx: 450 },
  /** Pressworks: a press frame, two wide beds joined by a waist. */
  press: { hx: 420, hy: 450, bed: 175, waist: 215 },
  /** Ashvents: a cave of four overlapping hollows, [x, y, r] (mirrored on x by `spotSide`). */
  cave: [[0, 0, 310], [70, -250, 235], [255, 150, 245], [-240, 80, 255]] as [number, number, number][],
};
/** How far from an own room's middle its rolled layout (pillars, vents) is spaced, as a radius (layoutFrame). */
const OWN_FRAME: Record<OwnShape, number> = { vats: 420, facet: 430, chapel: 420, press: 420, cave: 420 };

/** A room as the generator lays it out: where its path axis stands, and how far its wall is on each side of it. */
interface GenRoom {
  room: HallsRoom;
  ax: number;
  ay: number;
  ext: { n: number; s: number; e: number; w: number };
  /** A twin's C half is on this side (+1 east, -1 west): nothing branches off that side. */
  cSide?: number;
  /** Where its pack stands (a twin's C half holds `spot2`). */
  spot: [number, number];
  spot2?: [number, number];
}

const loop = (x: number, y: number, r: number, n = 48): number[] => {
  const out: number[] = [];
  for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI; out.push(Math.round(x + dcos(a) * r), Math.round(y + dsin(a) * r)); }
  return out;
};

/** An own shape's floor (OWN_SIZE), its middle at (0, 0): the pieces, the outline and the walking points. */
function ownRoom(shape: OwnShape, k: number, side: number): Pick<HallsRoom, 'parts' | 'holes'> & { edge: number[][]; nav: [number, number][] } {
  const v = (n: number) => Math.round(n * k);
  // A chapel and a press are a box with blocks cut out at its walls, not boxes joined: roomGap is only right about how
  // near a wall is where pieces are cut out, and a joined floor stops a big foe at the seam (tests/ownrooms.test.ts).
  const corners = (hx: number, hy: number, n: number, t: number): RoomPart[] =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ b: [a * (n + hx) / 2, b * (t + hy) / 2, (hx - n) / 2, (hy - t) / 2] }));
  const box = (hx: number, hy: number) => [-hx, -hy, hx, -hy, hx, hy, -hx, hy];
  if (shape === 'vats') {
    const Z = OWN_SIZE.vats, hx = v(Z.hx), hy = v(Z.hy), r = v(Z.vat), x = v(Z.vx) * side, y = v(Z.vy);
    // Points round each vat: between it and the walls, and on the open floor beside it.
    const ox = (Math.abs(x) + r + hx) / 2, oy = (y + r + hy) / 2;
    const nav: [number, number][] = [[0, 0]];
    for (const s of [-1, 1]) nav.push([0, s * oy], [s * ox, 0], [s * ox, oy], [s * ox, -oy]);
    return { parts: [{ b: [0, 0, hx, hy] }], holes: [{ c: [x, -y, r] }, { c: [-x, y, r] }], edge: [box(hx, hy), loop(x, -y, r, 24), loop(-x, y, r, 24)], nav };
  }
  if (shape === 'facet') {
    const h = v(OWN_SIZE.facet.h), c = v(OWN_SIZE.facet.cut), i = h - c;
    return { parts: [{ o: [0, 0, h, h, c] }], edge: [[-i, -h, i, -h, h, -i, h, i, i, h, -i, h, -h, i, -h, -i]], nav: [[0, 0]] };
  }
  if (shape === 'chapel') {
    const Z = OWN_SIZE.chapel, n = v(Z.nave), hy = v(Z.hy), t = v(Z.transept), hx = v(Z.hx);
    return {
      parts: [{ b: [0, 0, hx, hy] }], holes: corners(hx, hy, n, t),
      edge: [[-n, -hy, n, -hy, n, -t, hx, -t, hx, t, n, t, n, hy, -n, hy, -n, t, -hx, t, -hx, -t, -n, -t]],
      nav: [[0, 0], [n, 0], [-n, 0], [0, t], [0, -t]],
    };
  }
  if (shape === 'press') {
    const Z = OWN_SIZE.press, hx = v(Z.hx), hy = v(Z.hy), w = v(Z.waist), d = v(Z.bed), i = hy - d, m = hy - d / 2;
    return {
      parts: [{ b: [0, 0, hx, hy] }], holes: [-1, 1].map((q) => ({ b: [(q * (w + hx)) / 2, 0, (hx - w) / 2, i] as [number, number, number, number] })),
      edge: [[-hx, -hy, hx, -hy, hx, -i, w, -i, w, i, hx, i, hx, hy, -hx, hy, -hx, i, -w, i, -w, -i, -hx, -i]],
      nav: [[0, 0], [0, -m], [0, m]],
    };
  }
  const c = OWN_SIZE.cave.map(([x, y, r]) => [v(x) * side, v(y), v(r)] as [number, number, number]);
  // Every hollow overlaps the middle one, so the outline is the furthest wall in each direction from the middle.
  const edge: number[] = [];
  for (let q = 0; q < 72; q++) {
    const a = (q / 72) * 2 * Math.PI, ux = dcos(a), uy = dsin(a);
    let far = 0;
    for (const [x, y, r] of c) { const b = x * ux + y * uy, h = b * b - (x * x + y * y - r * r); if (h > 0) far = Math.max(far, b + Math.sqrt(h)); }
    edge.push(Math.round(ux * far), Math.round(uy * far));
  }
  return { parts: c.map((p) => ({ c: p })), edge: [edge], nav: c.map(([x, y]) => [x, y] as [number, number]) };
}

/** Builds room `shape` with its path axis at (0, 0); shiftRoom moves it into place. */
function genRoom(id: string, main: boolean, shape: RoomShape, rnd: () => number, o: { r?: [number, number]; wide?: [number, number]; cSide?: number; spotSide?: number; twinR?: [number, number] } = {}): GenRoom {
  const lerp = (lh: [number, number]) => Math.round(lh[0] + (lh[1] - lh[0]) * rnd());
  if (shape === 'hall') {
    const hy = lerp(G.hallLen) / 2, hx = lerp(o.wide ?? G.hallWide) / 2;
    return {
      room: { id, main, shape, x: 0, y: 0, r: dhypot(hx, hy), parts: [{ b: [0, 0, hx, hy] }], edge: [[-hx, -hy, hx, -hy, hx, hy, -hx, hy]], nav: [[0, 0]] },
      ax: 0, ay: 0, ext: { n: hy, s: hy, e: hx, w: hx }, spot: [0, 0],
    };
  }
  if (shape === 'cross') {
    // Design, 25 Nov: a box with four free-standing pillars, so the open floor reads as a cross with a loop round every
    // pillar (no dead-end arms). The arms between the pillars are crossArm wide.
    const H = G.crossBox / 2, P = G.pillar / 2, c = H - G.pillarIn - P, band = H - G.pillarIn / 2;
    const holes: RoomPart[] = [], edge: number[][] = [[-H, -H, H, -H, H, H, -H, H]], nav: [number, number][] = [[0, 0]];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      holes.push({ b: [sx * c, sy * c, P, P] });
      edge.push([sx * c - P, sy * c - P, sx * c + P, sy * c - P, sx * c + P, sy * c + P, sx * c - P, sy * c + P]);
      nav.push([sx * band, sy * band]);
    }
    nav.push([band, 0], [-band, 0], [0, band], [0, -band]);
    return { room: { id, main, shape, x: 0, y: 0, r: dhypot(H, H), parts: [{ b: [0, 0, H, H] }], holes, edge, nav }, ax: 0, ay: 0, ext: { n: H, s: H, e: H, w: H }, spot: [0, 0] };
  }
  if (shape === 'ring') {
    const R = G.ring, I = G.island, mid = (R + I) / 2;
    const nav: [number, number][] = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; nav.push([Math.round(dcos(a) * mid), Math.round(dsin(a) * mid)]); }
    const side = o.spotSide ?? 1;
    return {
      room: { id, main, shape, x: 0, y: 0, r: R, holes: [{ c: [0, 0, I] }], edge: [loop(0, 0, R), loop(0, 0, I, 24)], nav },
      ax: 0, ay: 0, ext: { n: R, s: R, e: R, w: R }, spot: [side * mid, 0],
    };
  }
  if (shape === 'twin') {
    const r1 = lerp(o.twinR ?? G.twin), r2 = lerp(G.twin), cs = o.cSide ?? 1, h = G.twinGap / 2;
    const d1 = Math.sqrt(r1 * r1 - h * h), d2 = Math.sqrt(r2 * r2 - h * h), D = d1 + d2;
    const a = datan2(h, d1), b = datan2(h, d2);
    const edge: number[] = [];
    for (let k = 0; k <= 32; k++) { const t = a + ((2 * Math.PI - 2 * a) * k) / 32; edge.push(Math.round(cs * r1 * dcos(t)), Math.round(r1 * dsin(t))); }
    for (let k = 1; k < 32; k++) { const t = -(Math.PI - b) + ((2 * (Math.PI - b)) * k) / 32; edge.push(Math.round(cs * (D + r2 * dcos(t))), Math.round(r2 * dsin(t))); }
    const lo = -r1, hi = D + r2;
    return {
      room: {
        id, main, shape, x: (cs * (lo + hi)) / 2, y: 0, r: (hi - lo) / 2, parts: [{ c: [0, 0, r1] }, { c: [cs * D, 0, r2] }],
        edge: [edge], nav: [[0, 0], [cs * D, 0], [Math.round(cs * d1), 0]],
      },
      ax: 0, ay: 0, cSide: cs, ext: { n: r1, s: r1, e: cs > 0 ? hi : r1, w: cs > 0 ? r1 : hi }, spot: [0, 0], spot2: [cs * D, 0],
    };
  }
  if (shape in OWN_FRAME) {
    const k = OWN_SIZE.scale[0] + (OWN_SIZE.scale[1] - OWN_SIZE.scale[0]) * rnd();
    const g = ownRoom(shape as OwnShape, k, o.spotSide ?? 1);
    const room: HallsRoom = { id, main, shape, x: 0, y: 0, r: 0, ...g };
    for (let q = 0; q < g.edge[0].length; q += 2) room.r = Math.max(room.r, dhypot(g.edge[0][q], g.edge[0][q + 1]));
    // How far the floor runs from the middle to each side (a doorway stands on that axis).
    const out = (ux: number, uy: number) => { let d = 0; while (roomGap(room, ux * (d + 1), uy * (d + 1)) >= 0) d++; return d; };
    return { room, ax: 0, ay: 0, ext: { n: out(0, -1), s: out(0, 1), e: out(1, 0), w: out(-1, 0) }, spot: [0, 0] };
  }
  const r = lerp(o.r ?? G.round);
  return { room: { id, main, shape: 'round', x: 0, y: 0, r, edge: [loop(0, 0, r)], nav: [[0, 0]] }, ax: 0, ay: 0, ext: { n: r, s: r, e: r, w: r }, spot: [0, 0] };
}

function shiftRoom(g: GenRoom, dx: number, dy: number): GenRoom {
  const rm = g.room;
  rm.x += dx; rm.y += dy;
  const move = (p: RoomPart): RoomPart => ('c' in p ? { c: [p.c[0] + dx, p.c[1] + dy, p.c[2]] }
    : 'o' in p ? { o: [p.o[0] + dx, p.o[1] + dy, p.o[2], p.o[3], p.o[4]] } : { b: [p.b[0] + dx, p.b[1] + dy, p.b[2], p.b[3]] });
  rm.parts = rm.parts?.map(move);
  rm.holes = rm.holes?.map(move);
  rm.edge = rm.edge?.map((l) => l.map((v, i) => Math.round(v + (i % 2 ? dy : dx))));
  rm.nav = rm.nav?.map(([x, y]) => [x + dx, y + dy]);
  g.ax += dx; g.ay += dy;
  g.spot = [g.spot[0] + dx, g.spot[1] + dy];
  if (g.spot2) g.spot2 = [g.spot2[0] + dx, g.spot2[1] + dy];
  return g;
}

type Side = 'n' | 's' | 'e' | 'w';
/** The point just inside room g's doorway on side `side` (on its path axis). */
const port = (g: GenRoom, side: Side): [number, number] => {
  const k = g.ext[side] - G.port;
  return side === 'n' ? [g.ax, g.ay - k] : side === 's' ? [g.ax, g.ay + k] : side === 'e' ? [g.ax + k, g.ay] : [g.ax - k, g.ay];
};

export interface GenMap {
  rooms: HallsRoom[];
  corridors: HallsCorridor[];
  spots: Spot[];
  door: { x: number; y: number };
  layoutRooms: { room: number; slot: number }[];
  /** Which roll passed the checker (0 = the first). */
  tries: number;
  /** V6 part 2, the Kiln run: the optional side room's chest (room index and where it stands). */
  chest?: { room: number; x: number; y: number };
}

/** Room index of C's own room on a generated map (design, 25 Nov: one pack per room); H1's template has none. */
export const C_ROOM = 7;

/**
 * The main-path room order the bots and the edge arrow follow: R0, R1, R3, C's room R6 (generated maps), R5, door. A
 * raid's map (H5) has no R6: C guards the door from R5.
 */
export const mainRooms = (m: { rooms: { id: string }[]; packs?: HallsPack[] }): number[] => {
  // 1.0 CP2, the Kiln run: its fork rooms are R6 (hard) and R4 (easy); the path goes through whichever was taken (R6 until then).
  const easy = m.packs?.find((p) => p.fork === 'easy');
  const fork = easy && easy.state !== 'asleep' && !easy.skipped ? 'R4' : 'R6';
  return ['R0', 'R1', 'R3', fork, 'R5', 'door'].map((id) => roomIx(m, id)).filter((i) => i >= 0);
};

/**
 * Where the room arrow leads (client/hallsview.ts drawArrow, tools/doorcheck.ts): the next main-path room past the
 * furthest one any hero has seen, or null once you stand in the door alcove. hallsWay finds the way there from anywhere.
 */
export function arrowGoal(m: HallsMap, x: number, y: number): { x: number; y: number } | null {
  if (roomAt(m, x, y) === doorRoom(m)) return null;
  let far = 0;
  const main = mainRooms(m);
  main.forEach((r, i) => { if (m.seen[r]) far = i; });
  const r = m.rooms[main[Math.min(main.length - 1, far + 1)]];
  return { x: r.x, y: r.y };
}

/**
 * Batch 16 step 5d (19 Dec panel: the kid read "Find the door guard" as stuck, since it stayed up after the Urn Warden,
 * a big foe that was not the guard): the HUD's goal line between fights. While the door guard stands it counts the
 * main-path rooms still to walk to its room from the furthest one seen, so it changes after every fight: "Door guard:
 * 2 rooms on" (short: "ahead" pushed the health bar at 320 px), "Door guard: next room"; then "The boss door is open". A map whose guard is off the main path (none
 * today) keeps the old line.
 */
export function guardLine(m: HallsMap): string {
  const guard = m.packs.find((p) => p.guard);
  if (!guard || guard.state === 'cleared') return 'The boss door is open';
  const main = mainRooms(m);
  let far = 0;
  main.forEach((r, i) => { if (m.seen[r]) far = i; });
  const n = main.indexOf(guard.room) - far;
  // Batch 16 step 5q (5o panel: 6 of 8 never read "Door guard: N rooms on" without its tip; "what guards what door?"):
  // the line counts to the thing everyone knows, the boss. The guard's room is the last one before the boss door.
  return n === 1 ? '1 room to the boss' : n > 1 ? `${n} rooms to the boss` : 'Boss after this room';
}

/** The arrow's last way point and the goal it led to (arrowWay's memory, one per walker or view). */
export interface ArrowMemo { x: number; y: number; gx: number; gy: number }

/**
 * The way point the room arrow points at, toward `goal` (hallsWay), kept from the last call while it is still ahead
 * and walkable in a straight line. Batch 4 step 5 (tools/doorcheck.ts): pressed on a standing stone (Hammerdeep guard
 * room, seed 1), hallsWay's best nav point flipped every step between two on either side of the stone (it plans round
 * walls, not stones), so the arrow swung 35 degrees each frame and a hero holding the stick its way never got past.
 */
export function arrowWay(m: HallsGeo, x: number, y: number, goal: { x: number; y: number }, memo?: ArrowMemo): { x: number; y: number } {
  const wp = hallsWay(m, x, y, goal.x, goal.y);
  // Batch 16 step 5d (19 Dec panel, 3 testers: "after the Urn Warden the arrow pointed behind me"): the kept point must
  // still be AHEAD, within 60 degrees of the fresh way point. Walking out of a room off its axis, the room's
  // far doorway stayed kept after the hero passed it (more than 30 away and still in a straight line), so the arrow
  // pointed back down the corridor, 47 of 207 sampled frames of the opening's walk (bot, seeds 1-3). A stone's two
  // sides are ~35 degrees apart, so the kept point still wins there and the arrow doesn't swing.
  if (memo && memo.gx === goal.x && memo.gy === goal.y && dhypot(memo.x - x, memo.y - y) >= 30 && clearWalk(m, x, y, memo.x, memo.y)
    && (memo.x - x) * (wp.x - x) + (memo.y - y) * (wp.y - y) > 0.5 * dhypot(memo.x - x, memo.y - y) * dhypot(wp.x - x, wp.y - y)) return { x: memo.x, y: memo.y };
  if (memo) { memo.x = wp.x; memo.y = wp.y; memo.gx = goal.x; memo.gy = goal.y; }
  return wp;
}

/**
 * One roll of the layout from `rnd`: R0 entrance, R1 (A), R2 (S), R3 (B), R4 (D), R5 (E), the door alcove, then R6
 * (C, index C_ROOM) between R3 and R5. Design, 25 Nov: one pack per room, so a sealed room only ever holds one pack and C
 * can't join B's fight; C still stands 260 off the walk (the far half of a twin, or the side of a big round room), so a
 * careful hero walks past it.
 */
/** Per dungeon, the shapes an any-shape room rolls from (design, 25 Nov: the Glarewell weights up Cross and Ring, which give cover). */
const ANY_SHAPES: Partial<Record<DungeonId, RoomShape[]>> = { glarewell: ['round', 'hall', 'cross', 'cross', 'ring', 'ring'], wrackline: ['round'] };
/** H3d (design, 25 Nov): the Wrackline's rooms are all quays, Round or Twin only, since the rafts need open water. */
const QUAY_DUNGEONS: DungeonId[] = ['wrackline'];

/** `own` rolls the place's own rooms (OWN_ROOMS), apart from `rnd`, so a seed's other rooms are what they were without them. */
function genOnce(rnd: () => number, dungeon: DungeonId = 'kiln', own: () => number = rnd): GenMap {
  if (DUNGEONS[dungeon].raid) return genRaid(rnd, TWO_FIGHTS.includes(dungeon));
  if (dungeon === 'kiln') return genKilnRun(rnd);
  // Fewer, bigger fights (batch F, TWO_FIGHTS): no R1 (A) or R6 (C), so the walk is R0, R3 (B), R5 (E).
  const two = TWO_FIGHTS.includes(dungeon);
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const sgn = () => (rnd() < 0.5 ? -1 : 1);
  const len = (lh: [number, number]) => lh[0] + (lh[1] - lh[0]) * rnd();
  const anyShape: RoomShape[] = ANY_SHAPES[dungeon] ?? ['round', 'hall', 'cross', 'ring'];
  const quay = QUAY_DUNGEONS.includes(dungeon);
  // Batch 4 step 3: a quay map's entrance and side rooms can be Twin quays too (the Wrackline rolled only 4 room-shape maps).
  // The fight rooms on the walk keep their shapes, so the Wrackline's fight budgets don't move.
  const mine = OWN_ROOMS[dungeon];
  const ownSide = () => (own() < 0.5 ? -1 : 1);
  let r0 = genRoom('R0', true, pick<RoomShape>(quay ? ['round', 'twin'] : ['round', 'round', 'hall']), rnd, { r: [390, 450] });
  // Design, 25 Nov: A's room is Round or Ring, so the first sealed fight is in a simple room.
  const r1 = two ? undefined : genRoom('R1', true, pick<RoomShape>(quay ? ['round'] : ['round', 'ring']), rnd, { spotSide: sgn() });
  // B's room: any shape; a twin keeps both halves, with B in the half on the walk.
  const bs = sgn();
  let r3 = genRoom('R3', true, pick<RoomShape>([...anyShape, 'twin']), rnd, { cSide: bs, spotSide: sgn() });
  if (mine) {
    r0 = genRoom('R0', true, mine.entrance, own, { spotSide: ownSide() });
    r3 = genRoom('R3', true, mine.first[Math.floor(own() * mine.first.length)], own, { cSide: bs, spotSide: ownSide() });
  }
  // C's room: a round one big enough for C to stand 260 off the walk with floor round its foes, or a twin (C in the far half).
  const cs = sgn();
  const r6 = two ? undefined : genRoom('R6', true, pick<RoomShape>(['round', 'twin']), rnd, { r: [470, 510], cSide: cs });
  const r5 = genRoom('R5', true, pick(anyShape), rnd, { spotSide: sgn() });
  const sSide = sgn();
  const sideShape: RoomShape[] = quay ? ['round', 'twin'] : anyShape;
  const r2 = genRoom('R2', false, pick(sideShape), rnd, { r: [390, 500], spotSide: sSide });
  const r4 = genRoom('R4', false, pick(sideShape), rnd, { r: [390, 500], spotSide: -bs });
  // The main path, south to north (north is -y), each room's axis drifting a little from the last.
  const chain = r1 && r6 ? [r0, r1, r3, r6, r5] : [r0, r3, r5];
  for (let k = 1; k < chain.length; k++) {
    const a = chain[k - 1], b = chain[k];
    const gap = len(G.corridor);
    const drift = (rnd() * 2 - 1) * gap * G.drift;
    shiftRoom(b, a.ax + drift, a.ay - a.ext.n - gap - b.ext.s);
  }
  // Side rooms: S off A's room (either side), D off B's room (away from a twin's second half).
  const branch = (parent: GenRoom, child: GenRoom, side: number) => {
    const gap = len(G.sideCorridor);
    const out = side > 0 ? parent.ext.e : parent.ext.w, back = side > 0 ? child.ext.w : child.ext.e;
    shiftRoom(child, parent.ax + side * (out + gap + back), parent.ay);
  };
  branch(r1 ?? r0, r2, sSide);
  branch(r3, r4, -bs);
  const doorY = r5.ay - r5.ext.n - G.alcoveGap - G.alcove;
  const alcove: HallsRoom = { id: 'door', main: true, shape: 'round', x: r5.ax, y: doorY, r: G.alcove, edge: [loop(r5.ax, doorY, G.alcove, 24)], nav: [[r5.ax, doorY]] };
  const cor = (a: number, b: number, pa: [number, number], pb: [number, number]): HallsCorridor => ({ a, b, ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] });
  const sideOut: Side = sSide > 0 ? 'e' : 'w', sideIn: Side = sSide > 0 ? 'w' : 'e';
  const dOut: Side = -bs > 0 ? 'e' : 'w', dIn: Side = -bs > 0 ? 'w' : 'e';
  if (!r1 || !r6) {
    // Batch F (TWO_FIGHTS): indexes 0 R0, 1 R2 (S, off R0), 2 R3 (B), 3 R4 (D), 4 R5 (E), 5 the door alcove (doorRoom finds it by id).
    const rooms2 = [r0.room, r2.room, r3.room, r4.room, r5.room, alcove];
    const corridors2 = [
      cor(0, 2, port(r0, 'n'), port(r3, 's')),
      cor(0, 1, port(r0, sideOut), port(r2, sideIn)),
      cor(2, 3, port(r3, dOut), port(r4, dIn)),
      cor(2, 4, port(r3, 'n'), port(r5, 's')),
      cor(4, 5, port(r5, 'n'), [r5.ax, doorY]),
    ];
    const spots2: Spot[] = [
      { role: 'S', room: 1, x: r2.spot[0], y: r2.spot[1] },
      { role: 'B', room: 2, x: r3.spot[0], y: r3.spot[1] },
      { role: 'D', room: 3, x: r4.spot[0], y: r4.spot[1] },
      { role: 'E', room: 4, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn },
    ];
    for (const s of spots2) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
    return { rooms: rooms2, corridors: corridors2, spots: spots2, door: { x: r5.ax, y: doorY }, layoutRooms: [{ room: 2, slot: 1 }, { room: 4, slot: 3 }], tries: 0 };
  }
  const rooms = [r0.room, r1.room, r2.room, r3.room, r4.room, r5.room, alcove, r6.room];
  const corridors = [
    cor(0, 1, port(r0, 'n'), port(r1, 's')),
    cor(1, 3, port(r1, 'n'), port(r3, 's')),
    cor(1, 2, port(r1, sideOut), port(r2, sideIn)),
    cor(3, 4, port(r3, dOut), port(r4, dIn)),
    cor(3, C_ROOM, port(r3, 'n'), port(r6, 's')),
    cor(C_ROOM, 5, port(r6, 'n'), port(r5, 's')),
    cor(5, 6, port(r5, 'n'), [r5.ax, doorY]),
  ];
  // C: a twin's far half, or in a round room off to its side, level with the middle.
  const C: [number, number] = r6.spot2 ?? [r6.ax + cs * 0.62 * r6.room.r, r6.ay];
  const spots: Spot[] = [
    { role: 'A', room: 1, x: r1.spot[0], y: r1.spot[1] },
    { role: 'S', room: 2, x: r2.spot[0], y: r2.spot[1] },
    { role: 'B', room: 3, x: r3.spot[0], y: r3.spot[1] },
    { role: 'C', room: C_ROOM, x: C[0], y: C[1] },
    { role: 'D', room: 4, x: r4.spot[0], y: r4.spot[1] },
    { role: 'E', room: 5, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn },
  ];
  for (const s of spots) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
  const layoutRooms = [{ room: 1, slot: 0 }, { room: 3, slot: 1 }, { room: C_ROOM, slot: 2 }, { room: 5, slot: 3 }];
  return { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms, tries: 0 };
}

/**
 * H5 (design's h5-plan.md, "Only what raids need"): a raid's route is two openers and a named fight, then the boss, so
 * its map is R0 entrance, R1 (A), R2 (S, off A's room), R3 (B), R5 (C, the named fight, guarding the boss door) and the
 * door alcove: no D room, no E room, no R6. Every room is big enough for four heroes: Round at least radius
 * HALLS_GEN.raidRound[0], a Hall at least raidWide[0] wide (Cross and Ring are wider already); no Twin.
 */
function genRaid(rnd: () => number, two = false): GenMap {
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const sgn = () => (rnd() < 0.5 ? -1 : 1);
  const len = (lh: [number, number]) => lh[0] + (lh[1] - lh[0]) * rnd();
  const any: RoomShape[] = ['round', 'hall', 'cross', 'ring'];
  const big = { r: G.raidRound, wide: G.raidWide };
  const r0 = genRoom('R0', true, pick<RoomShape>(['round', 'round', 'hall']), rnd, { r: [G.raidRound[0], 500], wide: G.raidWide });
  const r1 = genRoom('R1', true, pick<RoomShape>(['round', 'ring']), rnd, { ...big, spotSide: sgn() });
  const r3 = genRoom('R3', true, pick(any), rnd, { ...big, spotSide: sgn() });
  const r5 = genRoom('R5', true, pick(any), rnd, { ...big, spotSide: sgn() });
  const sSide = sgn();
  const r2 = genRoom('R2', false, pick(any), rnd, { r: [G.raidRound[0], 500], wide: G.raidWide, spotSide: sSide });
  // Batch F step F8 (TWO_FIGHTS): no R1 (A), so the walk is R0, R3 (B), R5 (C, the door guard) and S hangs off R0.
  const chain = two ? [r0, r3, r5] : [r0, r1, r3, r5];
  for (let k = 1; k < chain.length; k++) {
    const a = chain[k - 1], b = chain[k];
    const gap = len(G.corridor);
    const drift = (rnd() * 2 - 1) * gap * G.drift;
    shiftRoom(b, a.ax + drift, a.ay - a.ext.n - gap - b.ext.s);
  }
  const sFrom = two ? r0 : r1;
  {
    const gap = len(G.sideCorridor);
    const out = sSide > 0 ? sFrom.ext.e : sFrom.ext.w, back = sSide > 0 ? r2.ext.w : r2.ext.e;
    shiftRoom(r2, sFrom.ax + sSide * (out + gap + back), sFrom.ay);
  }
  const doorY = r5.ay - r5.ext.n - G.alcoveGap - G.alcove;
  const alcove: HallsRoom = { id: 'door', main: true, shape: 'round', x: r5.ax, y: doorY, r: G.alcove, edge: [loop(r5.ax, doorY, G.alcove, 24)], nav: [[r5.ax, doorY]] };
  const cor = (a: number, b: number, pa: [number, number], pb: [number, number]): HallsCorridor => ({ a, b, ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] });
  const sideOut: Side = sSide > 0 ? 'e' : 'w', sideIn: Side = sSide > 0 ? 'w' : 'e';
  if (two) {
    // Indexes 0 R0, 1 R2 (S), 2 R3 (B), 3 R5 (C, the door guard), 4 the door alcove.
    const rooms = [r0.room, r2.room, r3.room, r5.room, alcove];
    const corridors = [
      cor(0, 2, port(r0, 'n'), port(r3, 's')),
      cor(0, 1, port(r0, sideOut), port(r2, sideIn)),
      cor(2, 3, port(r3, 'n'), port(r5, 's')),
      cor(3, 4, port(r5, 'n'), [r5.ax, doorY]),
    ];
    const spots: Spot[] = [
      { role: 'S', room: 1, x: r2.spot[0], y: r2.spot[1] },
      { role: 'B', room: 2, x: r3.spot[0], y: r3.spot[1] },
      { role: 'C', room: 3, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn, guard: true },
    ];
    for (const s of spots) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
    return { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms: [{ room: 2, slot: 1 }, { room: 3, slot: 2 }], tries: 0 };
  }
  const rooms = [r0.room, r1.room, r2.room, r3.room, r5.room, alcove];
  const corridors = [
    cor(0, 1, port(r0, 'n'), port(r1, 's')),
    cor(1, 3, port(r1, 'n'), port(r3, 's')),
    cor(1, 2, port(r1, sideOut), port(r2, sideIn)),
    cor(3, 4, port(r3, 'n'), port(r5, 's')),
    cor(4, 5, port(r5, 'n'), [r5.ax, doorY]),
  ];
  const spots: Spot[] = [
    { role: 'A', room: 1, x: r1.spot[0], y: r1.spot[1] },
    { role: 'S', room: 2, x: r2.spot[0], y: r2.spot[1] },
    { role: 'B', room: 3, x: r3.spot[0], y: r3.spot[1] },
    { role: 'C', room: 4, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn, guard: true },
  ];
  for (const s of spots) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
  const layoutRooms = [{ room: 1, slot: 0 }, { room: 3, slot: 1 }, { room: 4, slot: 2 }];
  return { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms, tries: 0 };
}

/**
 * Steve, 26 Nov ("your first ever game should have a very small tutorial kiln"): the first delve's map. Fixed (no
 * rolls), four plain round rooms in a straight line, south to north: R0 entrance, R1 (A), R3 (B), R5 (C, the door
 * guard), then the boss door's alcove. No side rooms, no layouts (pillars, lava, vents), so the only thing to learn is
 * one fight per room. Room ids follow the full map's, so mainRooms, doorRoom and the themes find them.
 */
export const TUTORIAL_HALLS = { entrance: 400, room: 470, corridor: 300 };
export function genTutorial(): GenMap {
  const T = TUTORIAL_HALLS;
  const mid = () => 0.5;
  const r0 = genRoom('R0', true, 'round', mid, { r: [T.entrance, T.entrance] });
  const r1 = genRoom('R1', true, 'round', mid, { r: [T.room, T.room] });
  const r3 = genRoom('R3', true, 'round', mid, { r: [T.room, T.room] });
  const r5 = genRoom('R5', true, 'round', mid, { r: [T.room, T.room] });
  const chain = [r0, r1, r3, r5];
  for (let k = 1; k < chain.length; k++) {
    const a = chain[k - 1], b = chain[k];
    shiftRoom(b, a.ax, a.ay - a.ext.n - T.corridor - b.ext.s);
  }
  const doorY = r5.ay - r5.ext.n - G.alcoveGap - G.alcove;
  const alcove: HallsRoom = { id: 'door', main: true, shape: 'round', x: r5.ax, y: doorY, r: G.alcove, edge: [loop(r5.ax, doorY, G.alcove, 24)], nav: [[r5.ax, doorY]] };
  const rooms = [r0.room, r1.room, r3.room, r5.room, alcove];
  const cor = (a: number, b: number, pa: [number, number], pb: [number, number]): HallsCorridor => ({ a, b, ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] });
  const corridors = [
    cor(0, 1, port(r0, 'n'), port(r1, 's')),
    cor(1, 2, port(r1, 'n'), port(r3, 's')),
    cor(2, 3, port(r3, 'n'), port(r5, 's')),
    cor(3, 4, port(r5, 'n'), [r5.ax, doorY]),
  ];
  const spots: Spot[] = [
    { role: 'A', room: 1, x: r1.ax, y: r1.ay },
    { role: 'B', room: 2, x: r3.ax, y: r3.ay },
    { role: 'C', room: 3, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn, guard: true },
  ];
  for (const s of spots) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
  return { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms: [], tries: 0 };
}

/**
 * 1.0 CP6 Quick Delve (docs/design/quick-delve.md): the daily seeded run on the Notice Board (vision.md section 4, "about
 * 4 min ... in a normal Halls map"). Fixed like the opening's map, so every player gets the same walk: R0 entrance, R1
 * (A) and R2 (B), two trash rooms of the day's place, R3 (C, the day's named fight), R5 (E, the day's hard fight,
 * guarding the door), then the boss door: a full delve's main path with no side rooms. Room sizes are the opening's
 * (TUTORIAL_HALLS), the trash rooms a little smaller (QUICK_TRASH_R) so the walk stays inside a full map's G.walk.
 * Batch 8 fix 6a (16 Dec 2026): the two trash rooms are new; before them the run was two fights and the boss and
 * measured a median 1:41 against the 3-5 min aim.
 */
export const QUICK_TRASH_R = 400;
export function genQuick(): GenMap {
  const T = TUTORIAL_HALLS;
  const mid = () => 0.5;
  const r0 = genRoom('R0', true, 'round', mid, { r: [T.entrance, T.entrance] });
  const r1 = genRoom('R1', true, 'round', mid, { r: [QUICK_TRASH_R, QUICK_TRASH_R] });
  const r2 = genRoom('R2', true, 'round', mid, { r: [QUICK_TRASH_R, QUICK_TRASH_R] });
  const r3 = genRoom('R3', true, 'round', mid, { r: [T.room, T.room] });
  const r5 = genRoom('R5', true, 'round', mid, { r: [T.room, T.room] });
  const chain = [r0, r1, r2, r3, r5];
  for (let k = 1; k < chain.length; k++) {
    const a = chain[k - 1], b = chain[k];
    shiftRoom(b, a.ax, a.ay - a.ext.n - T.corridor - b.ext.s);
  }
  const doorY = r5.ay - r5.ext.n - G.alcoveGap - G.alcove;
  const alcove: HallsRoom = { id: 'door', main: true, shape: 'round', x: r5.ax, y: doorY, r: G.alcove, edge: [loop(r5.ax, doorY, G.alcove, 24)], nav: [[r5.ax, doorY]] };
  const rooms = [...chain.map((c) => c.room), alcove];
  const cor = (a: number, b: number, pa: [number, number], pb: [number, number]): HallsCorridor => ({ a, b, ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] });
  const corridors = chain.slice(1).map((c, k) => cor(k, k + 1, port(chain[k], 'n'), port(c, 's')));
  corridors.push(cor(chain.length - 1, chain.length, port(r5, 'n'), [r5.ax, doorY]));
  const spots: Spot[] = [
    { role: 'A', room: 1, x: r1.ax, y: r1.ay },
    { role: 'B', room: 2, x: r2.ax, y: r2.ay },
    { role: 'C', room: 3, x: r3.ax, y: r3.ay },
    { role: 'E', room: 4, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn, guard: true },
  ];
  for (const s of spots) { s.x = Math.round(s.x); s.y = Math.round(s.y); }
  return { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms: [], tries: 0 };
}

/**
 * Fewer, bigger fights (Steve, 21 Dec 2026, after "why are we killing anything in the dungeon?"): R1 and R3 are gone.
 * The entrance R0 (always Round now) opens straight onto the fork, so the run is two fights before the boss, the fork room
 * and the door guard (with its escort, KILN_ESCORT), and each hero picks a Spark at the entrance (KILN_RUN.startSparks).
 * The text below tells the map as it was before that.
 *
 * 1.0 CP2, the Kiln run (docs/design/checkpoint-2-grey-box.md, "The run"): 5 rooms with one fork, short corridors, no
 * side rooms and no pull that can be walked round (each pack wakes when a hero steps into its room). South to north:
 * R0 entrance, R1 (A, trash), R3 (B, trash), then two doors out of R3's north wall, both in sight: R6 (C, the hard door: a
 * named foe) and R4 (F, the easy door: a trash pack), which both lead on to R5 (E, the door guard), then the boss door.
 * `forkX` is how far each fork room's centre stands east or west of the path; `door` how far R3's and R5's two doorways
 * stand either side of it; `forkCorridor` the north-south run of each fork corridor (rim to rim it is about 550-640,
 * inside the checker's 300-700, and it runs mostly north-south as a main corridor must).
 *
 * Room shapes (design, 29 Nov 2026, "Add variety to dungeon maps and packs"): until then every Kiln room was round, so
 * all runs had the same map (tools/mapvariety.ts: 1 room-shape map in 200 seeds). Now the rooms that have one doorway
 * at each end roll a shape: the entrance R0 is Round or a Hall (`entrance`) and each fork room Round or a long Hall
 * (`fork`; `forkWide` wide, so the two fork rooms stay apart). R3 and R5 stay Round, since each has two doorways in one
 * curved wall (`rimDoor`). A's room stays Round: a Ring (the checker's other choice for A) walks round its island and puts
 * the walk over the checker's 5,600 on nearly every roll (measured 29 Nov: 3 of 60 rolls passed).
 *
 * V6 (12 Dec 2026, Steve: "same rooms every run"): the entrance also rolls a Cross or a Twin, and each fork room a Twin
 * (its second half pointing away from the other fork room; the pack stands in the half on the path). R1/R3/R5 are a
 * little smaller (round 380-430, was 400-450) so a Cross entrance still fits under the 5,600 walk. Room-shape maps in
 * 200 seeds (tools/mapvariety.ts): 8 -> 35.
 */
export const KILN_RUN = {
  forkR: [380, 410] as [number, number], forkX: 460, door: 220, forkCorridor: [540, 580] as [number, number], round: [380, 430] as [number, number], corridor: [300, 340] as [number, number],
  entrance: ['round', 'hall', 'cross', 'twin'] as RoomShape[], fork: ['round', 'hall', 'twin'] as RoomShape[],
  forkWide: [420, 480] as [number, number], forkLen: [700, 820] as [number, number],
  /** A twin's first half (the one on the path) in a fork room: small enough to stay 80 from the other fork room. */
  forkTwin: [360, 390] as [number, number],
  /** V6 part 2: the chest room, a small round room off R0 (either side), on a side corridor. */
  chestR: [250, 290] as [number, number],
  /** Fewer, bigger fights (21 Dec 2026): the entrance's radius (Round, the fork's two doors in its north wall). */
  entranceR: [380, 420] as [number, number],
  /** Sparks each hero picks at the entrance (World), since the first room (the fork) meets a level 1 hero otherwise. */
  startSparks: 1,
};
function genKilnRun(rnd: () => number): GenMap {
  const K = KILN_RUN;
  const len = (lh: [number, number]) => lh[0] + (lh[1] - lh[0]) * rnd();
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const sgn = () => (rnd() < 0.5 ? -1 : 1);
  // Fewer, bigger fights (Steve, 21 Dec 2026): the fork's two doors open straight out of the entrance, so the entrance is
  // Round (its two doorways stand in one curved wall, rimDoor) and the run is two fights before the boss: the fork room
  // and the door guard. R1 (A) and R3 (B) are gone.
  const r0 = genRoom('R0', true, 'round', rnd, { r: K.entranceR });
  const r5 = genRoom('R5', true, 'round', rnd, { r: K.round });
  const hardSide = sgn();
  const forkRoom = (id: string, side: number) => {
    const shape = pick(K.fork);
    // V6: a fork Twin's second half points away from the other fork room, so the pack stands in the half on the path.
    if (shape === 'twin') return genRoom(id, true, 'twin', rnd, { twinR: K.forkTwin, cSide: side });
    if (shape !== 'hall') return genRoom(id, true, shape, rnd, { r: K.forkR });
    const g = genRoom(id, true, 'hall', rnd, { wide: K.forkWide });
    // A fork Hall's length: shorter than a plain Hall's, so the walk stays inside the checker's range.
    const hy = Math.round(len(K.forkLen) / 2), hx = g.ext.e;
    g.room.parts = [{ b: [0, 0, hx, hy] }]; g.room.edge = [[-hx, -hy, hx, -hy, hx, hy, -hx, hy]]; g.room.r = dhypot(hx, hy);
    g.ext = { n: hy, s: hy, e: hx, w: hx };
    return g;
  };
  const rh = forkRoom('R6', hardSide);
  const re = forkRoom('R4', -hardSide);
  // A doorway in a round room's north (or south) wall (R0 and R5 are always round), `dx` east of its axis, `G.port` inside the wall.
  const rimDoor = (g: GenRoom, dx: number, north: boolean): [number, number] => {
    const r = g.room.r - G.port;
    return [g.ax + dx, g.ay + (north ? -1 : 1) * Math.sqrt(r * r - dx * dx)];
  };
  const out0 = rimDoor(r0, 0, true)[1];
  const runA = len(K.forkCorridor);
  for (const [g, side] of [[rh, hardSide], [re, -hardSide]] as [GenRoom, number][]) shiftRoom(g, r0.ax + side * K.forkX, out0 - runA - (g.ext.s - G.port));
  // R5 above the fork, its south doorways as far north of the fork rooms' north doorways as R0's are south of theirs.
  const forkTop = Math.min(rh.ay - (rh.ext.n - G.port), re.ay - (re.ext.n - G.port));
  const runB = len(K.forkCorridor);
  shiftRoom(r5, r0.ax, forkTop - runB - (r5.ext.s - G.port));
  const doorY = r5.ay - r5.ext.n - G.alcoveGap - G.alcove;
  const alcove: HallsRoom = { id: 'door', main: true, shape: 'round', x: r5.ax, y: doorY, r: G.alcove, edge: [loop(r5.ax, doorY, G.alcove, 24)], nav: [[r5.ax, doorY]] };
  // Indexes: 0 R0, 1 R6 (hard), 2 R4 (easy), 3 R5, 4 the door alcove (doorRoom finds it by id).
  const rooms = [r0.room, rh.room, re.room, r5.room, alcove];
  const cor = (a: number, b: number, pa: [number, number], pb: [number, number]): HallsCorridor => ({ a, b, ax: pa[0], ay: pa[1], bx: pb[0], by: pb[1] });
  const corridors = [
    cor(0, 1, rimDoor(r0, hardSide * K.door, true), port(rh, 's')),
    cor(0, 2, rimDoor(r0, -hardSide * K.door, true), port(re, 's')),
    cor(1, 3, port(rh, 'n'), rimDoor(r5, hardSide * K.door, false)),
    cor(2, 3, port(re, 'n'), rimDoor(r5, -hardSide * K.door, false)),
    cor(3, 4, port(r5, 'n'), [r5.ax, doorY]),
  ];
  const spots: Spot[] = [
    { role: 'C', room: 1, x: rh.ax, y: rh.ay, fork: 'hard' },
    { role: 'F', room: 2, x: re.ax, y: re.ay, fork: 'easy' },
    { role: 'E', room: 3, x: r5.ax, y: r5.ay - r5.ext.n + G.guardIn },
  ];
  for (const sp of spots) { sp.x = Math.round(sp.x); sp.y = Math.round(sp.y); }
  const layoutRooms = [{ room: 1, slot: 2 }, { room: 2, slot: 2 }, { room: 3, slot: 3 }];
  const base: GenMap = { rooms, corridors, spots, door: { x: r5.ax, y: doorY }, layoutRooms, tries: 0 };
  return withChestRoom(base, [[r0, 0]], rnd);
}

/**
 * Variety V6 part 2 (12 Dec 2026): the Kiln run's optional side room with a chest, off R1 (else R0), on whichever side
 * fits. Its numbers are drawn after every other roll and it is only added when the map still passes the checker, so
 * each seed's main path, packs and rooms are the same as without it (a roll that fails stays failed; one with no room
 * for it keeps no chest room). Room index 7 (after the door alcove), id 'R2', not on the main path, no pack.
 */
function withChestRoom(base: GenMap, parents: [GenRoom, number][], rnd: () => number): GenMap {
  if (genFaults(base).length) return base;
  const side0 = rnd() < 0.5 ? -1 : 1, gap = G.sideCorridor[0] + (G.sideCorridor[1] - G.sideCorridor[0]) * rnd();
  const r2 = genRoom('R2', false, 'round', rnd, { r: KILN_RUN.chestR });
  for (const [parent, pi] of parents) {
    for (const side of [side0, -side0]) {
      const out = side > 0 ? parent.ext.e : parent.ext.w;
      shiftRoom(r2, parent.ax + side * (out + gap + r2.ext.w) - r2.ax, parent.ay - r2.ay);
      const ix = base.rooms.length;
      const room = { ...r2.room };
      const c: HallsCorridor = { a: pi, b: ix, ax: port(parent, side > 0 ? 'e' : 'w')[0], ay: port(parent, side > 0 ? 'e' : 'w')[1], bx: port(r2, side > 0 ? 'w' : 'e')[0], by: port(r2, side > 0 ? 'w' : 'e')[1] };
      const g: GenMap = { ...base, rooms: [...base.rooms, room], corridors: [...base.corridors, c], chest: { room: ix, x: Math.round(r2.ax), y: Math.round(r2.ay) } };
      if (!genFaults(g).length) return g;
    }
  }
  return base;
}

/** Roll `t` of seed `seed`'s layout (before the checker). */
export function genRoll(seed: number, t: number, dungeon: DungeonId = 'kiln'): GenMap {
  let k = 0, j = 0;
  const g = genOnce(() => hash(seed ^ 0x47656e48, t * 4096 + k++) / 4294967296, dungeon, () => hash(seed ^ 0x4f776e52, t * 4096 + j++) / 4294967296);
  g.tries = t;
  return g;
}

/** What design's checker finds wrong with a roll ([] = it passes). */
export const genFaults = (g: GenMap): string[] => hallsCheck({ rooms: g.rooms, corridors: g.corridors, door: g.door, packs: g.spots, layoutRooms: g.layoutRooms });

/**
 * H2c: this seed's map. Rolls a layout from hashes of the seed alone (the run's rng is untouched, so co-op stays in step)
 * and re-rolls until design's checker passes; after HALLS_GEN.tries it falls back to the template.
 */
export function genHalls(seed: number, dungeon: DungeonId = 'kiln'): GenMap {
  for (let t = 0; t < G.tries; t++) {
    const g = genRoll(seed, t, dungeon);
    if (!genFaults(g).length) return g;
  }
  const T = KILN_HALLS_A;
  return { rooms: T.rooms.map((r) => ({ ...r })), corridors: T.corridors.map((c) => ({ ...c })), spots: T.packs.map((s) => ({ ...s })), door: { ...T.door }, layoutRooms: T.layoutRooms.map((l) => ({ ...l })), tries: -1 };
}

/** The highest gap of room `rm`'s floor along the segment (sampled every 20): below 0, the segment stays out of it. */
function segRoomGap(rm: HallsRoom, x1: number, y1: number, x2: number, y2: number): number {
  const n = Math.max(1, Math.ceil(dhypot(x2 - x1, y2 - y1) / 20));
  let worst = -Infinity;
  for (let k = 0; k <= n; k++) worst = Math.max(worst, roomGap(rm, x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n));
  return worst;
}

function segSeg(a: { x1: number; y1: number; x2: number; y2: number }, b: { x1: number; y1: number; x2: number; y2: number }): number {
  const n = 24;
  let best = Infinity;
  for (let k = 0; k <= n; k++) {
    const x = a.x1 + ((a.x2 - a.x1) * k) / n, y = a.y1 + ((a.y2 - a.y1) * k) / n;
    const q = segClosest(x, y, b.x1, b.y1, b.x2, b.y2);
    best = Math.min(best, dhypot(x - q.x, y - q.y));
  }
  return best;
}

/**
 * Design's checker (h2-plan.md, H2c "Rules"): every way the map breaks a rule, or [] when it passes. Rooms never overlap
 * (80 apart; the door alcove sits at its gap); every corridor clears every other room and corridor by 80; corridors are
 * 300-700 rim to rim (east-west ones at most 400, main ones mostly north-south); the walk from the entrance to the boss
 * door is 3,600-5,600; C stands 260 off that walk; packs in different rooms are 700 apart; the door guard's ring spans
 * the doorway to the boss door; A, B, C and E stand on reachable floor with room for their foes; layout rooms are 420
 * across; A's room is Round or Ring (design, 25 Nov: the first sealed fight is in a simple room); no room holds two
 * packs (design, 25 Nov).
 */
export function hallsCheck(m: HallsGeo & { door: { x: number; y: number }; packs: Spot[]; layoutRooms: { room: number; slot: number }[] }): string[] {
  const out: string[] = [];
  const R = m.rooms;
  const DR = doorRoom(m);
  for (let i = 0; i < R.length; i++) {
    for (let j = i + 1; j < R.length; j++) {
      const min = i === DR || j === DR ? G.alcoveGap - 6 : G.roomGap;
      const pts = (rm: HallsRoom) => rm.edge?.[0] ?? loop(rm.x, rm.y, rm.r);
      let worst = -Infinity;
      const pi = pts(R[i]), pj = pts(R[j]);
      for (let k = 0; k < pi.length; k += 2) worst = Math.max(worst, roomGap(R[j], pi[k], pi[k + 1]));
      for (let k = 0; k < pj.length; k += 2) worst = Math.max(worst, roomGap(R[i], pj[k], pj[k + 1]));
      if (worst > -min) out.push(`rooms ${R[i].id} and ${R[j].id} are ${Math.round(-worst)} apart`);
    }
  }
  const ends = m.corridors.map((c) => corridorEnds(m, c));
  m.corridors.forEach((c, i) => {
    const e = ends[i];
    R.forEach((rm, j) => {
      if (j === c.a || j === c.b) return;
      const g = segRoomGap(rm, e.x1, e.y1, e.x2, e.y2);
      if (g > -(HALLS.corridor / 2 + G.roomGap)) out.push(`corridor ${R[c.a].id}-${R[c.b].id} passes ${Math.round(-g - HALLS.corridor / 2)} from ${rm.id}`);
    });
    m.corridors.forEach((o, k) => {
      if (k <= i || o.a === c.a || o.a === c.b || o.b === c.a || o.b === c.b) return;
      const d = segSeg(e, ends[k]);
      if (d < HALLS.corridor + G.roomGap) out.push(`corridors ${R[c.a].id}-${R[c.b].id} and ${R[o.a].id}-${R[o.b].id} are ${Math.round(d - HALLS.corridor)} apart`);
    });
    // 1.0 CP2: each end stands on its own room's floor, or the walking graph can't join the corridor to the room.
    if (roomGap(R[c.a], e.x1, e.y1) < 0) out.push(`corridor ${R[c.a].id}-${R[c.b].id} starts off ${R[c.a].id}'s floor`);
    if (c.b !== DR && roomGap(R[c.b], e.x2, e.y2) < 0) out.push(`corridor ${R[c.a].id}-${R[c.b].id} ends off ${R[c.b].id}'s floor`);
    if (c.b === DR || c.a === DR) return;
    // Rim to rim: the part of the centre line outside both its rooms.
    const n = Math.ceil(dhypot(e.x2 - e.x1, e.y2 - e.y1) / 10);
    let open = 0;
    for (let k = 0; k < n; k++) {
      const x = e.x1 + ((e.x2 - e.x1) * (k + 0.5)) / n, y = e.y1 + ((e.y2 - e.y1) * (k + 0.5)) / n;
      if (roomGap(R[c.a], x, y) < 0 && roomGap(R[c.b], x, y) < 0) open += dhypot(e.x2 - e.x1, e.y2 - e.y1) / n;
    }
    const ew = Math.abs(e.x2 - e.x1) > Math.abs(e.y2 - e.y1);
    const max = ew ? 400 : 700;
    if (open < 300 - 15 || open > max + 15) out.push(`corridor ${R[c.a].id}-${R[c.b].id} is ${Math.round(open)} long`);
    if (!ew && R[c.a].main && R[c.b].main && Math.abs(e.x2 - e.x1) > 0.45 * Math.abs(e.y2 - e.y1)) out.push(`corridor ${R[c.a].id}-${R[c.b].id} runs too far east-west`);
  });
  const start = R[0];
  const line = hallsWalkLine(m, start.x, start.y, m.door.x, m.door.y);
  let walk = 0;
  for (let k = 1; k < line.length; k++) walk += dhypot(line[k].x - line[k - 1].x, line[k].y - line[k - 1].y);
  const pk = (role: PackRole) => m.packs.find((p) => p.role === role)!;
  // Batch 8 fix 6a: Quick Delve's map (genQuick) is a full main path now (A, B, C, E), so every map walks G.walk.
  const C = m.packs.some((p) => p.role === 'C') ? pk('C') : undefined;
  // Fewer, bigger fights (21 Dec 2026): the Kiln run (the map with a fork) is two rooms long, so it walks less.
  // Batch F: a TWO_FIGHTS place's map (R0, R3, R5) walks HALLS_GEN.twoWalk.
  const wk = m.packs.some((p) => p.fork) ? G.runWalk : twoFightMap(m) ? G.twoWalk : G.walk;
  if (walk < wk[0] || walk > wk[1]) out.push(`the walk is ${Math.round(walk)}`);
  let off = Infinity;
  if (C) for (let k = 1; k < line.length; k++) { const q = segClosest(C.x, C.y, line[k - 1].x, line[k - 1].y, line[k].x, line[k].y); off = Math.min(off, dhypot(C.x - q.x, C.y - q.y)); }
  // H5: on a raid's map C is the door guard, so it stands on the walk.
  // 1.0 CP2: on the Kiln run's map C is behind one of the fork's doors, and the walk may go through it.
  // Batch 8 fix 6a: a map with no side rooms (Quick Delve's) has nothing to walk round C to, so it stands on the walk.
  if (C && !C.guard && !m.packs.some((p) => p.fork) && R.some((r) => !r.main) && off < G.cOff) out.push(`C stands ${Math.round(off)} off the walk`);
  // Design, 25 Nov: one pack per room, so a sealed room only ever holds one fight.
  for (const p of m.packs) {
    const n = m.packs.filter((q) => q.room === p.room).length;
    if (n > 1 && p === m.packs.find((q) => q.room === p.room)) out.push(`room ${R[p.room].id} holds ${n} packs`);
  }
  for (let i = 0; i < m.packs.length; i++) {
    for (let j = i + 1; j < m.packs.length; j++) {
      const a = m.packs[i], b = m.packs[j];
      if (a.room === b.room) continue;
      const d = dhypot(a.x - b.x, a.y - b.y);
      if (d < G.packApart) out.push(`packs ${a.role} and ${b.role} are ${Math.round(d)} apart`);
    }
  }
  // The door guard: both edges of the doorway to the boss door stand inside its ring.
  const dc = m.corridors.find((c) => c.a === DR || c.b === DR);
  const E = m.packs.find((p) => p.guard) ?? pk('E');
  if (dc) {
    const e = corridorEnds(m, dc), rm = R[dc.a === DR ? dc.b : dc.a];
    const vx = e.x2 - e.x1, vy = e.y2 - e.y1, l = dhypot(vx, vy) || 1;
    // Walk out along the corridor to the room's wall: the doorway.
    let t = 0;
    while (t < l && roomGap(rm, e.x1 + (vx / l) * t, e.y1 + (vy / l) * t) >= 0) t += 2;
    const mx = e.x1 + (vx / l) * t, my = e.y1 + (vy / l) * t, hw = HALLS.corridor / 2;
    for (const s of [-1, 1]) {
      const d = dhypot(mx - (vy / l) * hw * s - E.x, my + (vx / l) * hw * s - E.y);
      if (d > HALLS.reach - 10) out.push(`the door guard can be walked round (${Math.round(d)} to the doorway's edge)`);
    }
  }
  const foeRoom = HALLS.spread * 1.25 + 30;
  for (const p of m.packs) {
    const g = roomGap(R[p.room], p.x, p.y);
    if (g < foeRoom) out.push(`pack ${p.role} has ${Math.round(g)} of floor round it`);
    if (roomPath(m, 0, p.room).length < 2 && p.room !== 0) out.push(`pack ${p.role} can't be reached`);
  }
  for (const { room } of m.layoutRooms) {
    const rm = R[room];
    let across = 2 * rm.r;
    if (rm.shape === 'hall' && rm.parts) { const b = (rm.parts[0] as { b: number[] }).b; across = 2 * Math.min(b[2], b[3]); }
    if (across < G.minAcross) out.push(`layout room ${rm.id} is ${Math.round(across)} across`);
  }
  if (roomAt(m, start.x, start.y, 30) !== 0) out.push('the entrance has no floor at its centre');
  const aRoom = m.packs.some((p) => p.role === 'A') ? R[pk('A').room] : undefined;
  if (aRoom?.shape && aRoom.shape !== 'round' && aRoom.shape !== 'ring') out.push(`A's room is a ${aRoom.shape}`);
  return out;
}

// ---------------------------------------------------------------- H2d themes

/** Which themes suit which shape (design's h2-plan.md, H2d table "Fits"). */
/**
 * Each dungeon's room themes: the door guard's room, the theme a vents or lava room takes, the boss door alcove's, the
 * themes that fit each shape and the spares. Every map's R2 is the shrine.
 */
interface ThemeKit { guard: RoomTheme; byLayout: Partial<Record<string, RoomTheme>>; alcove: RoomTheme; fits: Record<BaseShape, RoomTheme[]>; rest: RoomTheme[] }
type BaseShape = Exclude<RoomShape, OwnShape>;
/** Batch 18 step 4: the shape whose themes an own shape takes. */
const THEME_SHAPE: Partial<Record<string, BaseShape>> = { vats: 'round', facet: 'round', chapel: 'hall', press: 'hall', cave: 'round' };
const THEME_KITS: Partial<Record<DungeonId, ThemeKit>> = {
  kiln: {
    guard: 'slag', byLayout: { channel: 'slag', vents: 'cooling' }, alcove: 'bellows',
    fits: { round: ['ash', 'slag', 'cooling'], hall: ['ash', 'bellows'], cross: ['slag', 'ash'], ring: ['cooling', 'ash'], twin: ['bellows', 'ash'] },
    rest: ['ash', 'bellows', 'slag', 'cooling'],
  },
  // H3a (visuals, 25 Nov): the boiler guards the door and pairs with vents; the anchor fits any shape and is the spare.
  foundry: {
    guard: 'boiler', byLayout: { vents: 'boiler' }, alcove: 'anchor',
    fits: { round: ['boiler', 'cistern', 'anchor'], hall: ['boiler', 'pump', 'anchor'], cross: ['anchor'], ring: ['anchor'], twin: ['cistern', 'pump', 'anchor'] },
    rest: ['anchor', 'cistern', 'pump', 'boiler'],
  },
  // H3b (visuals, 25 Nov): the lens gallery guards the door, the star vault is the alcove, the colonnade is the cover room.
  glarewell: {
    guard: 'lens', byLayout: {}, alcove: 'orrery',
    fits: { round: ['lens', 'orrery'], hall: ['mirror', 'lens'], cross: ['colonnade'], ring: ['colonnade', 'orrery'], twin: ['mirror', 'orrery'] },
    rest: ['orrery', 'colonnade', 'mirror', 'lens'],
  },
  // H3c: the dead hearth guards the door, the crypt is the alcove and the cross room; any shape (design's h3-plan.md).
  coldmarrow: {
    guard: 'hearthless', byLayout: {}, alcove: 'crypt',
    fits: { round: ['hearthless', 'rime', 'drift'], hall: ['crypt', 'rime'], cross: ['crypt'], ring: ['hearthless', 'drift'], twin: ['drift', 'crypt'] },
    rest: ['rime', 'drift', 'crypt', 'hearthless'],
  },
  // H3d: every room is a quay (Round or Twin only); the quay guards the door, the sluice is the alcove.
  wrackline: {
    guard: 'quay', byLayout: {}, alcove: 'sluice',
    fits: { round: ['quay', 'wreck', 'kelp'], hall: ['quay'], cross: ['quay'], ring: ['quay'], twin: ['kelp', 'wreck', 'sluice'] },
    rest: ['wreck', 'kelp', 'sluice', 'quay'],
  },
  // H4a (visuals, 25 Nov): cold forge iron like Ondrel's arena. The anvil hall guards the door, the chain gallery is
  // the alcove; the ingot store is the quiet room and fits any shape.
  hammerdeep: {
    guard: 'anvil', byLayout: {}, alcove: 'chain',
    fits: { round: ['anvil', 'quench', 'ingot'], hall: ['chain', 'ingot'], cross: ['ingot', 'anvil'], ring: ['quench', 'chain'], twin: ['chain', 'quench'] },
    rest: ['ingot', 'quench', 'chain', 'anvil'],
  },
  // H4b (visuals, 25 Nov): pale ash and rose stone like Ysmeret's arena. The fumarole field guards the door and takes a
  // vents room; the obsidian gallery is the alcove; the cairn walk is the quiet room and fits any shape.
  ashvents: {
    guard: 'fumarole', byLayout: { vents: 'fumarole' }, alcove: 'obsidian',
    fits: { round: ['fumarole', 'pumice', 'cairn'], hall: ['obsidian', 'cairn'], cross: ['cairn', 'fumarole'], ring: ['pumice', 'obsidian'], twin: ['obsidian', 'pumice'] },
    rest: ['cairn', 'pumice', 'obsidian', 'fumarole'],
  },
  // H4c (visuals, 25 Nov, ready before the map is switched on): oily olive brass like Oskel's arena. The press floor
  // guards the door, the gear room is the alcove; the plate store is the quiet room and fits any shape.
  pressworks: {
    guard: 'press', byLayout: {}, alcove: 'gear',
    fits: { round: ['press', 'oil', 'plate'], hall: ['gear', 'plate'], cross: ['plate', 'press'], ring: ['oil', 'gear'], twin: ['gear', 'oil'] },
    rest: ['plate', 'oil', 'gear', 'press'],
  },
  // H5 (visuals, 25 Nov, ready before each raid's map is switched on; design's h5-plan.md). Raids have no D or E room,
  // so the guard theme goes to the boss door guard's room wherever the generator puts it (R5, as for every map).
  // H5a, the Crucible: rose stone and copper. The ladle hall guards the door, the crane bay is the alcove, the clinker
  // heap is the quiet room and fits any shape.
  crucible: {
    guard: 'ladle', byLayout: {}, alcove: 'crane',
    fits: { round: ['ladle', 'mould', 'clinker'], hall: ['crane', 'clinker'], cross: ['clinker', 'ladle'], ring: ['mould', 'crane'], twin: ['crane', 'mould'] },
    rest: ['clinker', 'mould', 'crane', 'ladle'],
  },
  // H5b, the Hoard: coal-brown stone, gold light. The coal bunker guards the door, the scale hall is the alcove.
  hoard: {
    guard: 'bunker', byLayout: {}, alcove: 'scale',
    fits: { round: ['bunker', 'coffer', 'tithe'], hall: ['scale', 'tithe'], cross: ['tithe', 'bunker'], ring: ['coffer', 'scale'], twin: ['scale', 'coffer'] },
    rest: ['tithe', 'coffer', 'scale', 'bunker'],
  },
  // H5c, the Smeltery: blue-grey steel. The tapping floor guards the door, the flywheel hall is the alcove.
  smeltery: {
    guard: 'tap', byLayout: {}, alcove: 'flywheel',
    fits: { round: ['tap', 'hoist', 'billet'], hall: ['flywheel', 'billet'], cross: ['billet', 'tap'], ring: ['hoist', 'flywheel'], twin: ['flywheel', 'hoist'] },
    rest: ['billet', 'hoist', 'flywheel', 'tap'],
  },
  // H5d, the Flue: sooty brick, amber light. The firebox row guards the door, the damper hall is the alcove.
  flue: {
    guard: 'firebox', byLayout: {}, alcove: 'damper',
    fits: { round: ['firebox', 'soot', 'sweep'], hall: ['damper', 'sweep'], cross: ['sweep', 'firebox'], ring: ['soot', 'damper'], twin: ['damper', 'soot'] },
    rest: ['sweep', 'soot', 'damper', 'firebox'],
  },
};

/**
 * H2d: rolls each room's theme (design's h2-plan.md, H2d), from hashes of the seed alone. R2 (S, the shrine or named
 * room) is the shrine, and the shrine is nowhere else. The door guard's room is always the dungeon's guard theme (the
 * Kiln's Slag channel, the Foundry's boiler). A room that rolled a layout with a theme of its own (the Kiln: lava is a
 * Slag channel, vents a Cooling yard; the Foundry: vents are a boiler) takes it unless a neighbour already has it; any
 * other room takes a theme that fits its shape. No two rooms joined by a corridor share a theme. `layout(room)` is the
 * layout the room rolled (World.hallsLayouts).
 */
export function hallsThemes(m: HallsGeo, seed: number, layout: (room: number) => string | undefined, dungeon: DungeonId = 'kiln'): void {
  // H4 (design's h4-plan.md): every dungeon on the map has its own kit; one without (a raid, later) takes the Kiln's.
  const kit = THEME_KITS[dungeon] ?? THEME_KITS.kiln!;
  const R = m.rooms;
  const near = (i: number) => m.corridors.flatMap((c) => (c.a === i ? [c.b] : c.b === i ? [c.a] : []));
  const free = (i: number, t: RoomTheme) => near(i).every((j) => R[j].theme !== t);
  for (const r of R) r.theme = undefined;
  const DR = doorRoom(m);
  // The first delve's tutorial map (genTutorial) has no side room.
  const shrine = roomIx(m, 'R2');
  if (shrine >= 0) R[shrine].theme = 'shrine';
  R[roomIx(m, 'R5')].theme = kit.guard;
  for (const i of ['R3', 'R6', 'R1', 'R4', 'R0', 'door'].map((id) => roomIx(m, id)).filter((k) => k >= 0)) {
    const lay = layout(i);
    const want = lay === undefined ? undefined : kit.byLayout[lay];
    if (want && free(i, want)) { R[i].theme = want; continue; }
    const fits = (i === DR ? [kit.alcove] : kit.fits[THEME_SHAPE[R[i].shape ?? 'round'] ?? (R[i].shape as BaseShape | undefined) ?? 'round']).filter((t) => free(i, t));
    const rest = kit.rest.filter((t) => free(i, t));
    const pool = fits.length ? fits : rest;
    R[i].theme = pool[hash(seed ^ 0x54686d65, i) % pool.length];
  }
}
