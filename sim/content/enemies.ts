/** Enemy definitions. Content is data so new zones are mostly data work. */
export interface EnemyDef {
  id: EnemyKind;
  name: string;
  hp: number;
  speed: number; // world units per second
  damage: number; // per contact hit
  radius: number;
  xp: number;
  /** Bosses, elites and rares run scripted abilities instead of only chasing. */
  rank: 'normal' | 'elite' | 'rare' | 'boss';
  /** Does not move (rifts, channelers). */
  stationary?: boolean;
  /** Shown under the name on nameplates and the target frame. */
  title?: string;
  /** Drawn this much bigger than its art (the opening's big, slow hounds, FIRST_DELVE.hound). */
  size?: number;
}

export type EnemyKind =
  | 'ashling' | 'cinderhound' | 'husk'
  | 'rift' | 'acolyte'
  | 'cinderBrute' | 'ashmaw' | 'kilnMother' | 'kilnBellows'
  | 'glassWarden' | 'emberTwin' | 'sluiceCrawler' | 'maelra'
  | 'lensbearer' | 'shade' | 'brandkeeper' | 'twinLamp' | 'lensmother' | 'glassDouble'
  | 'worldShadow' | 'ondrel' | 'ysmeret' | 'oskel'
  | 'rimehound' | 'snuffer' | 'frostWarden' | 'hoarfrostWeaver' | 'nhevra'
  | 'grandmotherSlag' | 'slagling'
  | 'vorhulm' | 'craw'
  | 'colossus'
  | 'regent'
  | 'shoalLurker' | 'bargeHauler' | 'hessa'
  | 'emberSpitter' | 'ashbuck'
  | 'ashwall' | 'ballast' | 'lampeye' | 'dimhorn' | 'conchblower'
  | 'bilgePot' | 'bollard'
  | 'andiron' | 'anvilGuard' | 'solderPot' | 'bandedJar' | 'scrapBin' | 'filings'
  | 'clinker' | 'chimneyPot' | 'fireScreen' | 'firebox' | 'smoker' | 'splitPot'
  | 'mallet' | 'handPress' | 'greasePot' | 'pressWeight' | 'mould' | 'blank'
  | 'dross' | 'skimPot' | 'stirrer' | 'spillPan' | 'drip'
  | 'coalScuttle' | 'tallyJar' | 'strongJar' | 'tithePot'
  | 'billet' | 'tapPot' | 'platehand' | 'flywheel' | 'swarf'
  | 'sootBrush' | 'crier' | 'beadle' | 'damper'
  | 'courtSeal';

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  ashling: { id: 'ashling', name: 'Sherd', hp: 10, speed: 52, damage: 5, radius: 9, xp: 1, rank: 'normal', title: 'Swarm' },
  // V1 (variety): a ranged foe that keeps its distance, and a charger that dashes down a lane.
  emberSpitter: { id: 'emberSpitter', name: 'Spout', hp: 420, speed: 48, damage: 8, radius: 14, xp: 4, rank: 'elite', title: 'Spitter' },
  ashbuck: { id: 'ashbuck', name: 'Kettle', hp: 520, speed: 52, damage: 12, radius: 18, xp: 5, rank: 'elite', title: 'Charger' },
  // Phase 16 U2: a great clay platter carried as a shield (was the Ashwall; the Foundry's shielder since CP5,
  // docs/design/foundry-foes.md). It turns to face you and shelters the foes behind it.
  ashwall: { id: 'ashwall', name: 'Platter', hp: 900, speed: 40, damage: 12, radius: 22, xp: 6, rank: 'elite', title: 'Shielder' },
  // Phase 16 U2 (the Foundry): it drops anchor when you stand in its reach, and planted it shrugs off hits. Keep it walking.
  ballast: { id: 'ballast', name: 'Ballast', hp: 950, speed: 46, damage: 14, radius: 21, xp: 6, rank: 'elite', title: 'Brute' },
  // Phase 16 U2 (the Glarewell): a lamp with an eye in it. While it can see you its gaze builds, and when it is full it sears you. Look away behind a pillar.
  lampeye: { id: 'lampeye', name: 'Lampeye', hp: 800, speed: 28, damage: 10, radius: 18, xp: 6, rank: 'elite', title: 'Spitter' },
  conchblower: { id: 'conchblower', name: 'Conchblower', hp: 560, speed: 50, damage: 9, radius: 17, xp: 6, rank: 'elite', title: 'Quench its call' },
  dimhorn: { id: 'dimhorn', name: 'Dimhorn', hp: 750, speed: 70, damage: 9, radius: 17, xp: 6, rank: 'elite', title: 'Keep it in your light' },
  cinderhound: { id: 'cinderhound', name: 'Hound', hp: 150, speed: 100, damage: 7, radius: 11, xp: 1, rank: 'elite', title: 'Charger' },
  husk: { id: 'husk', name: 'Urn Warden', hp: 700, speed: 40, damage: 14, radius: 20, xp: 4, rank: 'elite', title: 'Brute' },
  rift: { id: 'rift', name: 'Wall Crack', hp: 420, speed: 0, damage: 0, radius: 22, xp: 12, rank: 'normal', stationary: true, title: 'Break it first' },
  acolyte: { id: 'acolyte', name: 'Censer', hp: 380, speed: 0, damage: 8, radius: 14, xp: 8, rank: 'elite', stationary: true, title: 'Mender' },
  cinderBrute: { id: 'cinderBrute', name: 'Crock', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  ashmaw: { id: 'ashmaw', name: 'The Taster', hp: 1700, speed: 58, damage: 14, radius: 24, xp: 50, rank: 'rare', title: 'Rare' },
  glassWarden: { id: 'glassWarden', name: 'Glass Warden', hp: 950, speed: 42, damage: 14, radius: 20, xp: 6, rank: 'elite', title: 'Caster' },
  emberTwin: { id: 'emberTwin', name: 'Twin Jug', hp: 620, speed: 62, damage: 10, radius: 16, xp: 5, rank: 'elite', title: 'Break both together' },
  sluiceCrawler: { id: 'sluiceCrawler', name: 'Sluice Crawler', hp: 820, speed: 50, damage: 12, radius: 18, xp: 6, rank: 'elite', title: 'Bomber' },
  maelra: { id: 'maelra', name: 'Dowager Bellows', hp: 6000, speed: 36, damage: 24, radius: 40, xp: 0, rank: 'boss', title: 'Boss' },
  // The Glarewell: light hurts, shadow hides you, and shadow has things in it.
  lensbearer: { id: 'lensbearer', name: 'Lensbearer', hp: 1000, speed: 34, damage: 12, radius: 20, xp: 6, rank: 'elite', title: 'Caster' },
  // CP5 (docs/design/glarewell-foes.md): a black-glazed pot that hides in shadow (was the Shade, a WoW creature type).
  shade: { id: 'shade', name: 'Inkpot', hp: 300, speed: 70, damage: 8, radius: 13, xp: 2, rank: 'elite', title: 'Swarm' },
  brandkeeper: { id: 'brandkeeper', name: 'Brandkeeper', hp: 900, speed: 44, damage: 12, radius: 19, xp: 6, rank: 'elite', title: 'Bomber' },
  twinLamp: { id: 'twinLamp', name: 'Twin Lamp', hp: 760, speed: 30, damage: 10, radius: 17, xp: 5, rank: 'elite', title: 'Stay out of the beam' },
  lensmother: { id: 'lensmother', name: 'The Glass Heir', hp: 6200, speed: 32, damage: 22, radius: 40, xp: 0, rank: 'boss', title: 'Boss' },
  // RESTLESS: the Glass Heir's Glass Doubles (World.restlessMove): a small glass copy of her that beams at you. One hit breaks it.
  glassDouble: { id: 'glassDouble', name: 'Glass Double', hp: 1, speed: 0, damage: 0, radius: 18, xp: 0, rank: 'elite', stationary: true, title: 'One hit breaks it', size: 0.45 },
  // A shadow of the shared world boss: it can't be killed, only hurt for 60 seconds.
  worldShadow: { id: 'worldShadow', name: 'Shadow of the World Boss', hp: 1e9, speed: 34, damage: 22, radius: 48, xp: 0, rank: 'boss', title: 'World boss' },
  // The Hammerdeep's group boss: role checks rather than dodge checks.
  oskel: { id: 'oskel', name: 'Cousin Stamp', hp: 6400, speed: 32, damage: 16, radius: 44, xp: 0, rank: 'boss', title: 'Group boss' },
  ysmeret: { id: 'ysmeret', name: 'Cousin Fork', hp: 5800, speed: 36, damage: 15, radius: 42, xp: 0, rank: 'boss', title: 'Group boss' },
  // The Coldmarrow (C1): frost-touched foes. Killing one feeds your Hearthcoal.
  // CP5 (docs/design/coldmarrow-foes.md): nameplates show the job; the Dimhorn is the twist.
  rimehound: { id: 'rimehound', name: 'Rimehound', hp: 260, speed: 92, damage: 9, radius: 14, xp: 2, rank: 'elite', title: 'Charger' },
  snuffer: { id: 'snuffer', name: 'Snuffer', hp: 200, speed: 40, damage: 4, radius: 15, xp: 3, rank: 'elite', title: 'Swarm' },
  // A cold-fired jar that cracks in your coal's light (was the Frost Warden: "Drakkari Frost Warden" is a WoW foe).
  frostWarden: { id: 'frostWarden', name: 'Frost Jar', hp: 700, speed: 30, damage: 16, radius: 24, xp: 8, rank: 'elite', title: 'Brute' },
  hoarfrostWeaver: { id: 'hoarfrostWeaver', name: 'Hoarfrost Weaver', hp: 700, speed: 36, damage: 8, radius: 18, xp: 6, rank: 'elite', title: 'Caster' },
  nhevra: { id: 'nhevra', name: 'The Banked Queen', hp: 3400, speed: 30, damage: 20, radius: 42, xp: 0, rank: 'boss', title: 'Boss' },
  ondrel: { id: 'ondrel', name: 'The Iron Uncle', hp: 4800, speed: 34, damage: 16, radius: 44, xp: 0, rank: 'boss', title: 'Group boss' },
  // The raid (C3): the world boss in person, and her adds.
  grandmotherSlag: { id: 'grandmotherSlag', name: 'Grandmother Slag', hp: 22000, speed: 30, damage: 18, radius: 56, xp: 0, rank: 'boss', title: 'Raid boss' },
  // Raid 2 (Phase 7): the next world boss in person, and the Craw that holds a swallowed hero.
  regent: { id: 'regent', name: 'The Furnace Regent', hp: 15500, speed: 24, damage: 20, radius: 52, xp: 0, rank: 'boss', title: 'Raid boss' },
  colossus: { id: 'colossus', name: 'The Colossus', hp: 19500, speed: 26, damage: 20, radius: 56, xp: 0, rank: 'boss', title: 'Raid boss' },
  vorhulm: { id: 'vorhulm', name: 'Uncle Glut', hp: 18000, speed: 30, damage: 18, radius: 56, xp: 0, rank: 'boss', title: 'Raid boss' },
  craw: { id: 'craw', name: 'Craw', hp: 120, speed: 0, damage: 0, radius: 22, xp: 0, rank: 'elite', stationary: true, title: 'Break it to free your ally' },
  slagling: { id: 'slagling', name: 'Slagling', hp: 120, speed: 70, damage: 6, radius: 11, xp: 1, rank: 'normal' },
  // The Wrackline (fifth solo dungeon): the Ebb drags everything to the drain, except what swims in it.
  // CP5 (docs/design/wrackline-foes.md): nameplates show the job; the Conchblower is the twist.
  shoalLurker: { id: 'shoalLurker', name: 'Shoal Lurker', hp: 280, speed: 84, damage: 6, radius: 14, xp: 2, rank: 'elite', title: 'Charger' },
  bargeHauler: { id: 'bargeHauler', name: 'Barge Hauler', hp: 950, speed: 34, damage: 15, radius: 22, xp: 8, rank: 'elite', title: 'Caster' },
  // CP5: the Wrackline's own spitter and brute, in place of the Kiln's Spout and Urn Warden (same stats and moves).
  bilgePot: { id: 'bilgePot', name: 'Bilge Pot', hp: 420, speed: 48, damage: 8, radius: 14, xp: 4, rank: 'elite', title: 'Spitter' },
  bollard: { id: 'bollard', name: 'Bollard', hp: 700, speed: 40, damage: 14, radius: 20, xp: 4, rank: 'elite', title: 'Brute' },
  // CP5 (docs/design/hammerdeep-foes.md): the Hammerdeep's own foes, Court clay fitted with Wick's stolen iron. Each
  // moves and fights as the Kiln or Foundry foe it replaces (LIKE below), with the same stats, so the fights measure the same.
  andiron: { id: 'andiron', name: 'Andiron', hp: 150, speed: 100, damage: 7, radius: 11, xp: 1, rank: 'elite', title: 'Charger' },
  anvilGuard: { id: 'anvilGuard', name: 'Anvil Guard', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  solderPot: { id: 'solderPot', name: 'Solder Pot', hp: 380, speed: 0, damage: 8, radius: 14, xp: 8, rank: 'elite', stationary: true, title: 'Mender' },
  bandedJar: { id: 'bandedJar', name: 'Banded Jar', hp: 700, speed: 40, damage: 14, radius: 20, xp: 4, rank: 'elite', title: 'Brute' },
  scrapBin: { id: 'scrapBin', name: 'Scrap Bin', hp: 420, speed: 0, damage: 0, radius: 22, xp: 12, rank: 'normal', stationary: true, title: 'Break it first' },
  filings: { id: 'filings', name: 'Filings', hp: 10, speed: 52, damage: 5, radius: 9, xp: 1, rank: 'normal', title: 'Swarm' },
  // Batch 5 step 1 (docs/design/ashvents-foes.md): the Ashvents' own foes, Court clay from Cousin Fork's twin vents.
  // Each fights as the foe in LIKE below, with its stats, so the fights measure the same.
  clinker: { id: 'clinker', name: 'Clinker', hp: 150, speed: 100, damage: 7, radius: 11, xp: 1, rank: 'elite', title: 'Charger' },
  chimneyPot: { id: 'chimneyPot', name: 'Chimney Pot', hp: 420, speed: 48, damage: 8, radius: 14, xp: 4, rank: 'elite', title: 'Spitter' },
  fireScreen: { id: 'fireScreen', name: 'Fire Screen', hp: 950, speed: 42, damage: 14, radius: 20, xp: 6, rank: 'elite', title: 'Caster' },
  firebox: { id: 'firebox', name: 'Firebox', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  smoker: { id: 'smoker', name: 'Smoker', hp: 820, speed: 50, damage: 12, radius: 18, xp: 6, rank: 'elite', title: 'Bomber' },
  splitPot: { id: 'splitPot', name: 'Split Pot', hp: 620, speed: 62, damage: 10, radius: 16, xp: 5, rank: 'elite', title: 'Break both together' },
  // Batch 5 step 1 (docs/design/pressworks-foes.md): the Pressworks' own foes, the tools of Cousin Stamp's presses.
  mallet: { id: 'mallet', name: 'Mallet', hp: 520, speed: 52, damage: 12, radius: 18, xp: 5, rank: 'elite', title: 'Charger' },
  handPress: { id: 'handPress', name: 'Hand Press', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  greasePot: { id: 'greasePot', name: 'Grease Pot', hp: 380, speed: 0, damage: 8, radius: 14, xp: 8, rank: 'elite', stationary: true, title: 'Mender' },
  pressWeight: { id: 'pressWeight', name: 'Press Weight', hp: 700, speed: 40, damage: 14, radius: 20, xp: 4, rank: 'elite', title: 'Brute' },
  mould: { id: 'mould', name: 'Mould', hp: 420, speed: 0, damage: 0, radius: 22, xp: 12, rank: 'normal', stationary: true, title: 'Break it first' },
  blank: { id: 'blank', name: 'Blank', hp: 10, speed: 52, damage: 5, radius: 9, xp: 1, rank: 'normal', title: 'Swarm' },
  // Batch 5 step 2 (docs/design/raid-foes.md): the four raids' own foes, three jobs and a twist each. Each fights as the
  // foe in LIKE below, with its stats, so the fights measure the same. The Crucible: Grandmother Slag's pot.
  dross: { id: 'dross', name: 'Dross', hp: 150, speed: 100, damage: 7, radius: 11, xp: 1, rank: 'elite', title: 'Charger' },
  skimPot: { id: 'skimPot', name: 'Skim Pot', hp: 820, speed: 50, damage: 12, radius: 18, xp: 6, rank: 'elite', title: 'Bomber' },
  stirrer: { id: 'stirrer', name: 'Stirrer', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  spillPan: { id: 'spillPan', name: 'Spill Pan', hp: 420, speed: 0, damage: 0, radius: 22, xp: 12, rank: 'normal', stationary: true, title: 'Break it first' },
  drip: { id: 'drip', name: 'Drip', hp: 10, speed: 52, damage: 5, radius: 9, xp: 1, rank: 'normal', title: 'Swarm' },
  // The Strongroom: Uncle Glut's vault of embers.
  coalScuttle: { id: 'coalScuttle', name: 'Coal Scuttle', hp: 700, speed: 40, damage: 14, radius: 20, xp: 4, rank: 'elite', title: 'Brute' },
  tallyJar: { id: 'tallyJar', name: 'Tally Jar', hp: 380, speed: 0, damage: 8, radius: 14, xp: 8, rank: 'elite', stationary: true, title: 'Mender' },
  strongJar: { id: 'strongJar', name: 'Strong Jar', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  tithePot: { id: 'tithePot', name: 'Tithe Pot', hp: 620, speed: 62, damage: 10, radius: 16, xp: 5, rank: 'elite', title: 'Break both together' },
  // The Smeltery: where the Colossus was fired.
  billet: { id: 'billet', name: 'Billet', hp: 520, speed: 52, damage: 12, radius: 18, xp: 5, rank: 'elite', title: 'Charger' },
  tapPot: { id: 'tapPot', name: 'Tap Pot', hp: 420, speed: 48, damage: 8, radius: 14, xp: 4, rank: 'elite', title: 'Spitter' },
  platehand: { id: 'platehand', name: 'Platehand', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  flywheel: { id: 'flywheel', name: 'Flywheel', hp: 420, speed: 0, damage: 0, radius: 22, xp: 12, rank: 'normal', stationary: true, title: 'Break it first' },
  swarf: { id: 'swarf', name: 'Swarf', hp: 10, speed: 52, damage: 5, radius: 9, xp: 1, rank: 'normal', title: 'Swarm' },
  // The Flue: the Furnace Regent's chimney and its officials.
  sootBrush: { id: 'sootBrush', name: 'Soot Brush', hp: 150, speed: 100, damage: 7, radius: 11, xp: 1, rank: 'elite', title: 'Charger' },
  crier: { id: 'crier', name: 'Crier', hp: 950, speed: 42, damage: 14, radius: 20, xp: 6, rank: 'elite', title: 'Caster' },
  beadle: { id: 'beadle', name: 'Beadle', hp: 1500, speed: 46, damage: 18, radius: 26, xp: 40, rank: 'elite', title: 'Caster' },
  damper: { id: 'damper', name: 'Damper', hp: 620, speed: 62, damage: 10, radius: 16, xp: 5, rank: 'elite', title: 'Break both together' },
  hessa: { id: 'hessa', name: 'Aunt Ebb', hp: 3400, speed: 0, damage: 9, radius: 44, xp: 0, rank: 'boss', title: 'Boss' },
  kilnMother: { id: 'kilnMother', name: 'The Kiln Mother', hp: 3800, speed: 30, damage: 25, radius: 42, xp: 0, rank: 'boss', title: 'Boss' },
  /** BOSSV2 (design, 25 Nov): the Kiln Mother's stage 2 bellows. They don't attack; break all 3 and she falls out stunned. */
  /**
   * Top ten step 11 (docs/design/top-ten.md idea 6), "Break the seals": a fired-clay Court seal on a plinth. It never moves
   * or hits; it casts a slow Court Ward that can't be stopped (SEAL_JOB in sim/world.ts). Break all three before one lands.
   */
  courtSeal: { id: 'courtSeal', name: 'Court Seal', hp: 420, speed: 0, damage: 0, radius: 20, xp: 6, rank: 'normal', stationary: true, title: 'Break it before it wards' },
  kilnBellows: { id: 'kilnBellows', name: 'Kiln Bellows', hp: 200, speed: 0, damage: 0, radius: 24, xp: 0, rank: 'normal', stationary: true },
};

/**
 * CP5 (docs/design/hammerdeep-foes.md): foes that move and fight as another kind. The Hammerdeep's own foes keep their
 * own ids, names and art, and the sim runs them as the Kiln or Foundry foe whose place they took.
 */
export const LIKE: Partial<Record<EnemyKind, EnemyKind>> = {
  andiron: 'cinderhound', anvilGuard: 'cinderBrute', solderPot: 'acolyte', bandedJar: 'husk', scrapBin: 'rift', filings: 'ashling',
  // Batch 5 step 1: the Ashvents (ashvents-foes.md) and the Pressworks (pressworks-foes.md).
  clinker: 'cinderhound', chimneyPot: 'emberSpitter', fireScreen: 'glassWarden', firebox: 'cinderBrute', smoker: 'sluiceCrawler', splitPot: 'emberTwin',
  mallet: 'ashbuck', handPress: 'cinderBrute', greasePot: 'acolyte', pressWeight: 'husk', mould: 'rift', blank: 'ashling',
  // Batch 5 step 2 (raid-foes.md): the Crucible, the Strongroom, the Smeltery and the Flue.
  dross: 'cinderhound', skimPot: 'sluiceCrawler', stirrer: 'cinderBrute', spillPan: 'rift', drip: 'ashling',
  coalScuttle: 'husk', tallyJar: 'acolyte', strongJar: 'cinderBrute', tithePot: 'emberTwin',
  billet: 'ashbuck', tapPot: 'emberSpitter', platehand: 'cinderBrute', flywheel: 'rift', swarf: 'ashling',
  sootBrush: 'cinderhound', crier: 'glassWarden', beadle: 'cinderBrute', damper: 'emberTwin',
};
/** The swarm a spawner twist spills (the Kiln's Wall Crack spills Sherds). */
export const SPILLS: Partial<Record<EnemyKind, EnemyKind>> = { rift: 'ashling', scrapBin: 'filings', mould: 'blank', spillPan: 'drip', flywheel: 'swarf' };
/** The kind a foe fights as: itself, or the kind it is LIKE. */
export function like(k: EnemyKind): EnemyKind { return LIKE[k] ?? k; }
