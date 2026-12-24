/**
 * Every sound effect in Horders, as a synth recipe (see synth.ts). All of them
 * are designed for this game; none are sampled or copied from anywhere.
 *
 * Loudness guide: frequent sounds (hits, swings) stay quiet and short so a big
 * fight doesn't turn to mush; rare moments (boss horn, level up) are loud.
 */
import { note, Recipe } from './synth';

// Pitches used for chimes and fanfares (semitones from A4).
const C5 = note(3), D5 = note(5), E5 = note(7), G5 = note(10), A5 = note(12), C6 = note(15), E6 = note(19), G6 = note(22);

const chime = (f: number, delay = 0, vol = 0.35, dur = 0.5): Recipe => [
  { wave: 'sine', f, dur, delay, vol, curve: 3 },
  { wave: 'sine', f: f * 2.01, dur: dur * 0.6, delay, vol: vol * 0.3, curve: 4 },
  { wave: 'tri', f: f * 3, dur: dur * 0.3, delay, vol: vol * 0.12, curve: 5 },
];

const clang = (f: number, vol = 0.4, dur = 0.45): Recipe => [
  // Inharmonic partials read as struck metal.
  { wave: 'sine', f, dur, vol: vol * 0.6, curve: 3 },
  { wave: 'sine', f: f * 1.47, dur: dur * 0.8, vol: vol * 0.4, curve: 4 },
  { wave: 'sine', f: f * 2.09, dur: dur * 0.6, vol: vol * 0.3, curve: 5 },
  { wave: 'sine', f: f * 2.76, dur: dur * 0.4, vol: vol * 0.2, curve: 6 },
  { wave: 'noise', f: 0, dur: 0.04, vol: vol * 0.6, lp: 6000 },
];

const boom = (low: number, dur: number, vol = 0.7): Recipe => [
  { wave: 'sine', f: low * 2.2, f2: low * 0.6, dur, vol: vol * 0.55, a: 0.005, curve: 2 },
  { wave: 'noise', f: 0, dur: dur * 0.9, vol: vol * 0.7, lp: 2400, lp2: 200, curve: 2.5 },
  { wave: 'tri', f: low * 1.1, f2: low * 0.5, dur: dur * 0.6, vol: vol * 0.3, curve: 2 },
  // Phone speakers can't play the sub: a growl in the 200-600 Hz range carries the weight there.
  { wave: 'saw', f: low * 6, f2: low * 3, dur: dur * 0.6, vol: vol * 0.45, lp: 1600, lp2: 400, curve: 2.5 },
  { wave: 'noise', f: 0, dur: 0.03, vol: vol * 0.5, lp: 5000 },
];

const whoosh = (from: number, to: number, dur: number, vol = 0.3): Recipe => [
  { wave: 'noise', f: 0, dur, vol, a: dur * 0.3, lp: from, lp2: to, curve: 1.5 },
];

/** The Lampeye's gaze, step k of 5: a short glassy hum two semitones above the last, brighter as it climbs. */
const gazeTone = (k: number): Recipe => [
  { wave: 'sine', f: note(5 + 2 * k), dur: 0.55, vol: 0.12 + 0.02 * k, a: 0.06, curve: 1.6, vib: [6, 0.006] },
  { wave: 'tri', f: note(17 + 2 * k), dur: 0.45, vol: 0.05 + 0.012 * k, a: 0.05, curve: 2 },
  { wave: 'sine', f: note(24 + 2 * k) * 1.003, dur: 0.3, vol: 0.03 + 0.01 * k, a: 0.02, curve: 2.5 },
];

const horn = (f: number, dur: number, vol = 0.45): Recipe => [
  { wave: 'saw', f: f * 0.97, f2: f, dur, vol: vol * 0.5, a: 0.12, lp: 900, lp2: 2200, curve: 1.2, vib: [5, 0.006] },
  { wave: 'saw', f: f * 1.005, dur, vol: vol * 0.4, a: 0.15, lp: 1200, curve: 1.2, vib: [4.4, 0.008] },
  { wave: 'sine', f: f / 2, dur, vol: vol * 0.3, a: 0.1, curve: 1.2 },
];

const join = (...parts: Recipe[]): Recipe => parts.flat();

/**
 * 1.0 CP3: the ember motif, four notes that tie the stings together (docs/design/vision/vision.md "ember motif"):
 * root, step, fifth, octave (D, E, A, D from D5). Steve's Suno songs measure on D with A, G and C strong and an
 * unclear third (chroma of client/public/music/*.m4a, 11 Dec 2026), at about 144 BPM, so the motif stays on D and
 * leaves the third out: it sits over the song in either mode. `step` is the gap between notes; the last note rings `last` s.
 */
const emberMotif = (root: number, step: number, vol: number, last: number): Recipe => join(
  chime(root, 0, vol, 0.3), chime(root * 2 ** (2 / 12), step, vol, 0.3), chime(root * 2 ** (7 / 12), step * 2, vol, 0.34),
  chime(root * 2, step * 3, vol * 1.1, last),
);
/** The songs' beat (about 144 BPM, measured): a sixteenth and an eighth in seconds. */
const SIXTEENTH = 60 / 144 / 4, EIGHTH = 60 / 144 / 2;
/** Embers crackling up: five tiny bright ticks, each a little higher, starting at `at` s. */
const emberSparks = (at: number, vol: number): Recipe => [0, 0.05, 0.11, 0.16, 0.23].map((d, k) => (
  { wave: 'noise' as const, f: 0, dur: 0.02, delay: at + d, vol: vol * (1 - k * 0.12), lp: 9000, hp: 2500 + k * 700, curve: 3 }
));

/** The first `n` notes of the ember motif an octave up (D6, E6, A6, D7) on the songs' sixteenths; the last rings `last` s. */
const lootMotif = (n: number, vol: number, last: number): Recipe => [0, 2, 7, 12].slice(0, n).flatMap((st, k) => (
  chime(D5 * 2 * 2 ** (st / 12), k * SIXTEENTH, k === n - 1 ? vol * 1.1 : vol, k === n - 1 ? last : 0.3)
));

/** A world boss's shadow arrives: a dark, swelling chord, then a deep landing. Each boss's shadow adds its own mark. */
const phaseShadow = (): Recipe => [
  { wave: 'saw', f: note(-17), dur: 1.4, vol: 0.14, a: 0.9, curve: 0.8, lp: 900 },
  { wave: 'saw', f: note(-16), dur: 1.4, vol: 0.14, a: 0.9, curve: 0.8, lp: 900 },
  { wave: 'saw', f: note(-11), dur: 1.4, vol: 0.12, a: 0.9, curve: 0.8, lp: 1200 },
  { wave: 'noise', f: 0, dur: 1.4, vol: 0.25, a: 1.1, curve: 0.6, lp: 400, lp2: 3000 },
  ...boom(40, 0.8, 0.5).map((v) => ({ ...v, delay: 1.2 })),
];
const B5 = () => note(14);

/** A named elite joins the fight: a short minor fanfare (low, then a minor third and a fifth up) under a cold bell. */
const namedCall = (): Recipe => join(
    horn(note(-21), 0.35, 0.3),
    horn(note(-18), 0.35, 0.3).map((v) => ({ ...v, delay: 0.22 })),
    horn(note(-14), 0.9, 0.34).map((v) => ({ ...v, delay: 0.44 })),
    clang(note(15), 0.2, 0.9).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.44 })),
    // A brassy edge on the three-step call, so a phone hears a named elite arrive mid-fight.
    [0, 0.22, 0.44].map((delay, i) => ({ wave: 'saw' as const, f: note([-9, -6, -2][i]), dur: i === 2 ? 0.7 : 0.3, delay, vol: 0.12, a: 0.02, lp: 2400, curve: 1.5 })),
);

/** One of Ysmeret's ash vents builds: a dry rising hiss with embers crackling through it (ashVentWarn, flameAlone). */
const ASH_VENT_WARN: Recipe = join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.18, a: 0.85, lp: 2500, lp2: 7000, hp: 900, curve: 0.8 }],
    ...[0.15, 0.32, 0.5, 0.63, 0.76, 0.86, 0.95].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.14, lp: 8000, hp: 2500, curve: 3 }]),
  );

// ---- Hits by material (11 Dec 2026, sound brief B4; vision v2's five materials). SOUNDS.hit and .crit are clay, the
// dull knock most foes make. Each other material keeps about the clay hit's energy (tests/material-hits.test.ts) and
// shares its throttle clock (THROTTLE_KEY in cues.ts), so a mixed pack is no louder or busier than before.
/** A hit on iron (the Hammerdeep's iron-fitted foes, the Iron Uncle, Cousin Stamp): a short, bright, uneven ring. */
const HIT_IRON: Recipe = [
  ...clang(1150, 0.15, 0.16),
  { wave: 'noise', f: 0, dur: 0.02, vol: 0.1, lp: 7000, hp: 1500 },
];
/** A hit on fire (Hounds, Censers, slag, the fire-keepers): a soft low whump with a spit of sparks. */
const HIT_FIRE: Recipe = [
  { wave: 'noise', f: 0, dur: 0.09, vol: 0.26, a: 0.008, lp: 2600, lp2: 700, hp: 250, curve: 2 },
  { wave: 'sine', f: 260, f2: 140, dur: 0.07, vol: 0.12, curve: 2.5 },
  ...[0.02, 0.05, 0.075].map((delay) => ({ wave: 'noise' as const, f: 0, dur: 0.014, delay, vol: 0.15, lp: 5000, hp: 1500, curve: 3 })),
];
/** A hit on water or steam (the Foundry and the Wrackline): a wet slap, then a short hiss. */
const HIT_STEAM: Recipe = [
  { wave: 'sine', f: 330, f2: 180, dur: 0.035, vol: 0.16, curve: 3 },
  { wave: 'noise', f: 0, dur: 0.025, vol: 0.16, lp: 2200, hp: 400 },
  { wave: 'noise', f: 0, dur: 0.17, delay: 0.015, vol: 0.14, a: 0.01, lp: 10000, hp: 4000, curve: 1.4 },
];
/** A hit on glass or frost (the Glarewell's lenses and lamps, the Coldmarrow's frost foes): a small high, uneven chime. */
const HIT_GLASS: Recipe = [
  { wave: 'sine', f: 2350, dur: 0.14, vol: 0.105, curve: 3.5 },
  { wave: 'sine', f: 3490, dur: 0.1, vol: 0.08, curve: 4 },
  { wave: 'sine', f: 5130, dur: 0.07, vol: 0.06, curve: 5 },
  { wave: 'noise', f: 0, dur: 0.015, vol: 0.12, lp: 9000, hp: 3000 },
];
/** The clay crit's snap and ping (SOUNDS.crit's square and sine), laid over a material's hit for its crit. */
const critOf = (hit: Recipe): Recipe => join(hit.map((v) => ({ ...v, vol: (v.vol ?? 0.5) * 1.4 })), [
  { wave: 'square', f: 880, f2: 560, dur: 0.06, vol: 0.075, lp: 4000, curve: 3 },
  { wave: 'sine', f: 1760, dur: 0.1, vol: 0.07, curve: 4 },
]);

export const SOUNDS = {
  // ---- combat, frequent (keep these tiny)
  hit: [
    { wave: 'tri', f: 420, f2: 220, dur: 0.05, vol: 0.22, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.03, vol: 0.18, lp: 3500 },
  ],
  crit: [
    { wave: 'square', f: 880, f2: 560, dur: 0.07, vol: 0.16, lp: 4000, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.25, lp: 5000 },
    { wave: 'sine', f: 1760, dur: 0.12, vol: 0.12, curve: 4 },
  ],
  // ---- Hits by material (11 Dec 2026, sound brief B4; vision v2's five materials). `hit` and `crit` above are clay,
  // the dull knock most foes make. Each other material keeps about the clay hit's energy (tests/material-hits.test.ts),
  // and shares its throttle clock (THROTTLE_KEY in cues.ts), so a mixed pack is no louder or busier than before.
  hitIron: HIT_IRON, hitFire: HIT_FIRE, hitSteam: HIT_STEAM, hitGlass: HIT_GLASS,
  /** A crit on each material: its hit a little louder, under the clay crit's bright snap and ping, so "crit" reads the same everywhere. */
  critIron: critOf(HIT_IRON), critFire: critOf(HIT_FIRE), critSteam: critOf(HIT_STEAM), critGlass: critOf(HIT_GLASS),
  kill: [
    { wave: 'noise', f: 0, dur: 0.1, vol: 0.25, lp: 1600, lp2: 300 },
    { wave: 'sine', f: 240, f2: 90, dur: 0.1, vol: 0.25 },
  ],
  bigKill: join(boom(55, 1.1, 0.8), chime(E5, 0.15, 0.2, 0.8)),
  // Melee autos (11 Dec 2026; one shared swing before): a shield blow is low and heavy, a blade cut thin and bright.
  /** Bulwark's shield sweep: a broad low swoosh and a dull thud as the rim lands. */
  shieldSwing: join(whoosh(1800, 500, 0.13, 0.15), [
    { wave: 'tri', f: 180, f2: 95, dur: 0.09, delay: 0.07, vol: 0.09, curve: 2.5 },
    { wave: 'noise', f: 0, dur: 0.04, delay: 0.07, vol: 0.07, lp: 1800, hp: 300, curve: 3 },
  ]),
  /** Cutwick's blades: a quick thin swish with a short steel ring. */
  bladeSwing: join(whoosh(7000, 2600, 0.07, 0.12), [
    { wave: 'sine', f: 3300, f2: 3100, dur: 0.1, delay: 0.03, vol: 0.035, curve: 3 },
    { wave: 'sine', f: 4900, dur: 0.07, delay: 0.03, vol: 0.02, curve: 4 },
  ]),
  /** The Emberwright's auto-attack: a soft puff of flame as the orbs leave the hand (about one every 0.9 s, so quiet). */
  emberVolley: [
    { wave: 'noise', f: 0, dur: 0.11, vol: 0.08, a: 0.015, lp: 3800, lp2: 1400, hp: 500, curve: 2 },
    { wave: 'sine', f: 420, f2: 760, dur: 0.07, vol: 0.04, curve: 2.5 },
  ],
  mote: [{ wave: 'sine', f: 1500, f2: 2100, dur: 0.05, vol: 0.06, curve: 3 }],
  hurt: [
    { wave: 'sine', f: 170, f2: 70, dur: 0.18, vol: 0.35 },
    { wave: 'tri', f: 420, f2: 200, dur: 0.12, vol: 0.3 },
    { wave: 'noise', f: 0, dur: 0.1, vol: 0.3, lp: 1800 },
  ],
  hurtBig: [
    { wave: 'sine', f: 140, f2: 45, dur: 0.35, vol: 0.3 },
    { wave: 'noise', f: 0, dur: 0.22, vol: 0.45, lp: 2200, lp2: 300 },
    { wave: 'square', f: 260, f2: 120, dur: 0.2, vol: 0.18, lp: 1500 },
  ],
  /** Slagbinder in the Anvil stance (SLAG_KIT.anvilArmor): a hit lands on thick slag plate, a dull clank instead of a body blow. */
  hurtAnvil: join(clang(330, 0.34, 0.25), [
    { wave: 'noise', f: 0, dur: 0.06, vol: 0.38, lp: 2600, hp: 500, curve: 3 },
    { wave: 'sine', f: 150, f2: 70, dur: 0.12, vol: 0.3 },
  ]),
  /** A big hit on the Anvil: the plate rings and the weight goes through it. */
  hurtBigAnvil: join(clang(220, 0.34, 0.45), [
    { wave: 'sine', f: 120, f2: 45, dur: 0.3, vol: 0.26 },
    { wave: 'noise', f: 0, dur: 0.18, vol: 0.38, lp: 2400, lp2: 400, curve: 2 },
    { wave: 'saw', f: 240, f2: 130, dur: 0.18, vol: 0.12, lp: 1600 },
  ]),
  heal: [
    { wave: 'sine', f: A5, f2: E6, dur: 0.3, vol: 0.12, a: 0.05, curve: 2 },
    { wave: 'sine', f: E5, dur: 0.3, vol: 0.08, a: 0.06 },
  ],
  explode: boom(70, 0.5, 0.5),
  slam: join(boom(45, 0.7, 0.7), [{ wave: 'noise', f: 0, dur: 0.06, vol: 0.4, lp: 3000 }]),
  parry: clang(1250, 0.45, 0.5),
  ward: join(chime(G6, 0, 0.18, 0.4), chime(E6, 0.05, 0.12, 0.4)),

  // ---- abilities by class (slot 0..3)
  emberWave: [
    { wave: 'noise', f: 0, dur: 0.4, vol: 0.4, a: 0.02, lp: 2800, lp2: 500 },
    { wave: 'saw', f: 140, f2: 70, dur: 0.3, vol: 0.12, lp: 900 },
  ],
  emberBlink: [
    { wave: 'sine', f: 300, f2: 1300, dur: 0.18, vol: 0.2 },
    ...whoosh(800, 5000, 0.18, 0.18),
  ],
  emberNova: join(boom(60, 0.9, 0.75), whoosh(4000, 300, 0.7, 0.3)),
  zap: [
    { wave: 'square', f: 1600, f2: 2400, dur: 0.07, vol: 0.12, lp: 6000 },
    { wave: 'sine', f: 2400, f2: 1800, dur: 0.15, vol: 0.12, curve: 3 },
  ],
  // The F button, one per class (11 Dec 2026; all but Clinker shared zap). The interrupt's own sting plays when it lands, so
  // these stay as quiet and short as zap was (busycheck: a louder Shield Toss cost the must-hear cues 2-3 dB).
  /** Quench (Emberwright): water thrown on a fire, a sharp steam hiss over a falling drip. */
  quench: [
    { wave: 'noise', f: 0, dur: 0.3, vol: 0.22, a: 0.01, lp: 9000, lp2: 4000, hp: 2200, curve: 2.2 },
    { wave: 'sine', f: 1300, f2: 450, dur: 0.1, vol: 0.12, curve: 2 },
  ],
  /** Hush (Lumen): two soft bells stepping down, hushing the cast, over a low breath. */
  hush: join(chime(G5, 0, 0.09, 0.22), chime(C5, 0.1, 0.09, 0.26), [
    { wave: 'noise', f: 0, dur: 0.28, vol: 0.045, a: 0.06, lp: 3500, lp2: 1500, hp: 700, curve: 1.6 },
  ]),
  /** Shield Toss (Bulwark): the shield whirs through the air and rings off the caster. */
  shieldToss: join(
    [{ wave: 'saw', f: 260, f2: 300, dur: 0.14, vol: 0.06, lp: 1600, trem: [24, 0.7] }],
    clang(620, 0.17, 0.18).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.12 })),
  ),
  /** Kick (Cutwick): a quick boot thump with a snap. */
  kick: [
    { wave: 'sine', f: 210, f2: 80, dur: 0.09, vol: 0.2, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.18, lp: 3200, hp: 400, curve: 3 },
    { wave: 'square', f: 900, f2: 500, dur: 0.03, delay: 0.01, vol: 0.04, lp: 4000 },
  ],
  // ---- skill tricks (batch 16 step 5zzzzz): short layers over the skill's own sound, each its class's material.
  /** Brush Fire: dry grass catching, a crackle that spreads. */
  trickBrushFire: [0, 0.07, 0.12, 0.2, 0.25].map((delay, k) => ({ wave: 'noise' as const, f: 0, dur: 0.06, delay, vol: 0.2 - 0.02 * k, lp: 9000 - 900 * k, hp: 3000, curve: 3 })),
  /** Poker Step: the iron poker rings as it goes through. */
  trickPokerStep: clang(1250, 0.24, 0.3),
  /** Red Spill: a wet splash and three drops. */
  trickRedSpill: [
    { wave: 'noise', f: 0, dur: 0.14, vol: 0.2, lp: 1500, lp2: 500, hp: 250, curve: 2 },
    ...[0.12, 0.19, 0.25].map((delay, k) => ({ wave: 'sine' as const, f: 620 + 130 * k, f2: 1150 + 180 * k, dur: 0.05, delay, vol: 0.14 })),
  ],
  /** Shear Spin: the shears sing all the way round, up and back. */
  trickShearSpin: [
    { wave: 'tri', f: 1500, f2: 3100, dur: 0.16, vol: 0.12, a: 0.02, trem: [30, 0.6] },
    { wave: 'tri', f: 3100, f2: 1700, dur: 0.16, delay: 0.14, vol: 0.1, trem: [30, 0.6] },
  ],
  /** Rim Rush: the rim struck twice. */
  trickRimRush: join(clang(700, 0.22, 0.18), clang(940, 0.22, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.1 }))),
  /** Spike Bloom: iron points shot out, a ratchet of clicks. */
  trickSpikeBloom: [0, 0.03, 0.06, 0.09, 0.12].map((delay, k) => ({ wave: 'square' as const, f: 1900 + 260 * k, f2: 1200 + 260 * k, dur: 0.035, delay, vol: 0.11, lp: 7000, curve: 3 })),
  /** Noon Flash: a sunbeam, a clear held note that opens. */
  trickNoonFlash: [
    { wave: 'saw', f: note(10), f2: note(10), dur: 0.34, vol: 0.12, a: 0.02, lp: 1200, lp2: 6000 },
    { wave: 'sine', f: note(17), dur: 0.34, vol: 0.12, a: 0.02 },
  ],
  /** Lamp Walk: the lamp's light carried over, a soft slide up to a bell. */
  trickLampWalk: join([{ wave: 'sine', f: 440, f2: 880, dur: 0.24, vol: 0.16, a: 0.04, curve: 1 }], chime(A5, 0.22, 0.13, 0.35)),
  /** Crack Line: clay splitting along the shot. */
  trickCrackLine: [0, 0.05, 0.09, 0.15, 0.24].map((delay, k) => ({ wave: 'noise' as const, f: 0, dur: 0.05, delay, vol: 0.26 - 0.03 * k, lp: 3800 - 350 * k, hp: 900, curve: 3 })),
  /** Hot Coat: slag flung off the plates, a hiss over a hot thud. */
  trickHotCoat: [
    { wave: 'tri', f: 420, f2: 150, dur: 0.16, vol: 0.24, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.3, delay: 0.05, vol: 0.13, lp: 9000, lp2: 5000, hp: 3500, curve: 2 },
  ],
  duskDash: join(whoosh(1500, 6000, 0.2, 0.35), [{ wave: 'saw', f: 400, f2: 900, dur: 0.12, vol: 0.06, lp: 3000 }]),
  duskStep: whoosh(5000, 1800, 0.22, 0.22),
  /** 1.0 CP2 Overheat: the Emberwright's own fire scorches it, a sharp sizzle and a vented hiss. */
  overheatScorch: join(whoosh(6000, 2500, 0.45, 0.3), [
    { wave: 'saw', f: 180, f2: 90, dur: 0.25, vol: 0.18, lp: 2200 },
  ]),
  /** 1.0 CP2 Snip (id backstab): a quick shear snip under the crit. */
  backstab: [
    { wave: 'square', f: 2600, f2: 3400, dur: 0.04, vol: 0.12, lp: 7000 },
    { wave: 'square', f: 2200, f2: 3000, dur: 0.04, delay: 0.06, vol: 0.12, lp: 7000 },
  ],
  /** 1.0 CP2 Parry (Bulwark): iron on iron, a bright ring over a deep anvil thud. */
  shieldParry: join(clang(900, 0.6, 0.55), [{ wave: 'sine', f: 90, f2: 55, dur: 0.22, vol: 0.3 }]),
  /** 1.0 CP2 light motes (Lumen): a small glass bell when a hero takes a mote. */
  lightMote: [
    { wave: 'sine', f: 1760, f2: 1760, dur: 0.22, vol: 0.12 },
    { wave: 'sine', f: 2640, f2: 2640, dur: 0.18, delay: 0.05, vol: 0.06 },
  ],
  /** 1.0 CP2 charged shot (Slagbinder): a heavy cannon thump with a long hiss. */
  chargedShot: join(whoosh(3000, 700, 0.5, 0.3), [
    { wave: 'sine', f: 70, f2: 35, dur: 0.35, vol: 0.4 },
    { wave: 'noise', f: 0, dur: 0.15, vol: 0.35, lp: 2500, lp2: 400 },
  ]),
  /** 1.0 CP2 charged shot on a Brittle foe: the clay cracks apart. */
  shatter: [
    { wave: 'noise', f: 0, dur: 0.25, vol: 0.45, lp: 7000, lp2: 1200 },
    { wave: 'square', f: 1400, f2: 600, dur: 0.12, vol: 0.1, lp: 5000 },
  ],
  /** 1.0 CP2 dodge roll (every class): a low cloth tumble and a soft landing thump. */
  dodgeRoll: join(whoosh(1400, 500, 0.26, 0.24), [
    { wave: 'sine', f: 120, f2: 70, dur: 0.12, delay: 0.22, vol: 0.22 },
  ]),
  duskExecute: [
    { wave: 'saw', f: 220, f2: 50, dur: 0.35, vol: 0.3, lp: 1800, lp2: 300 },
    { wave: 'noise', f: 0, dur: 0.2, vol: 0.45, lp: 5000, lp2: 800 },
    { wave: 'sine', f: 80, f2: 40, dur: 0.4, vol: 0.3 },
  ],
  bulwarkSlam: join(clang(420, 0.35, 0.35), boom(60, 0.35, 0.45)),
  bulwarkCharge: join(whoosh(600, 3000, 0.25, 0.3), [{ wave: 'sine', f: 90, f2: 50, dur: 0.25, delay: 0.18, vol: 0.3 }, { wave: 'tri', f: 320, f2: 160, dur: 0.18, delay: 0.18, vol: 0.3 }]),
  bulwarkBastion: join(clang(330, 0.4, 0.9), horn(165, 0.6, 0.25)),
  lumenBurst: join(chime(C6, 0, 0.18, 0.45), chime(G5, 0.02, 0.14, 0.45), [{ wave: 'noise', f: 0, dur: 0.2, vol: 0.12, lp: 6000, hp: 2000 }]),
  lumenSanctuary: join(chime(C5, 0, 0.25, 1.2), chime(E5, 0.08, 0.2, 1.1), chime(G5, 0.16, 0.18, 1.0), chime(C6, 0.24, 0.15, 0.9)),
  lumenStep: [{ wave: 'sine', f: E6, f2: G6, dur: 0.2, vol: 0.14, curve: 3 }, ...whoosh(2000, 6000, 0.18, 0.12)],

  // Slagbinder: molten slag poured, hardening and cracking.
  /** Slag Lob: a wet molten glob that lands with a splat. */
  slagLob: [
    { wave: 'sine', f: 700, f2: 220, dur: 0.12, vol: 0.14, curve: 2 },
    { wave: 'tri', f: 1400, f2: 500, dur: 0.08, vol: 0.06, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.12, delay: 0.06, vol: 0.18, lp: 2600, lp2: 700, curve: 2.5 },
  ],
  /** Molten Plating: slag pours over a hero with a sizzle, then hardens with a dull clink. */
  slagPlate: join(
    [{ wave: 'noise', f: 0, dur: 0.45, vol: 0.22, a: 0.05, lp: 5000, lp2: 2500, hp: 1200, trem: [22, 0.4] },
     { wave: 'saw', f: 180, f2: 120, dur: 0.35, vol: 0.12, a: 0.04, lp: 1400 }],
    clang(520, 0.22, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.32 })),
  ),
  /** Interpose: a heavy leap, landing in front of a friend with a thud. */
  slagLeap: join(whoosh(500, 3500, 0.22, 0.3), boom(70, 0.35, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 }))),
  /** Cooling Shell: a quenching hiss as the slag sets hard, with crackles and a deep ring. */
  coolingShell: join(
    [{ wave: 'noise', f: 0, dur: 0.9, vol: 0.3, a: 0.03, lp: 8000, lp2: 1800, hp: 900, curve: 1.6 }],
    clang(260, 0.35, 0.9),
    ...[0.25, 0.4, 0.62].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.05, delay: d, vol: 0.25, lp: 7000, hp: 2000, curve: 3 }]),
  ),
  /** Clinker: a lump of slag hurled hard, cracking on impact. */
  clinker: join(whoosh(2500, 900, 0.14, 0.25), [
    { wave: 'noise', f: 0, dur: 0.1, delay: 0.12, vol: 0.45, lp: 4500, lp2: 900, curve: 2.5 },
    { wave: 'tri', f: 300, f2: 140, dur: 0.18, delay: 0.12, vol: 0.25, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.04, delay: 0.2, vol: 0.25, lp: 7000, hp: 2500, curve: 3 },
  ]),
  /** A foe turns Brittle: hardened slag cracking like glass. */
  brittle: join(
    ...[0, 0.05, 0.11].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.3 - k * 0.06, lp: 9000, hp: 2500, curve: 3 }]),
    [{ wave: 'tri', f: 2600, f2: 2200, dur: 0.2, vol: 0.08, curve: 3 }],
  ),

  // Ability options (one per class, chosen instead of a slot's own ability).
  /** Ember Mantle: a ring of fire flares up around you, crackling. */
  emberWard: join(whoosh(400, 4500, 0.4, 0.3), [
    { wave: 'saw', f: 160, f2: 320, dur: 0.45, vol: 0.12, a: 0.08, lp: 2200, vib: [13, 0.03] },
    ...[0.12, 0.22, 0.35, 0.5].map((d) => ({ wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.18, lp: 7000, hp: 2000, curve: 3 })),
  ]),
  /** Hamstring: a quick low cut, then the foe drags, slowed. */
  hamstring: join(whoosh(5000, 1500, 0.12, 0.3), [
    { wave: 'saw', f: 500, f2: 140, dur: 0.12, vol: 0.18, lp: 3500 },
    { wave: 'tri', f: 260, f2: 130, dur: 0.5, delay: 0.1, vol: 0.14, a: 0.05, curve: 1.5, vib: [4, 0.03] },
  ]),
  /** Muster: a rising two-horn call over a stamp. */
  rallyingCry: join(
    horn(note(-16), 0.35, 0.32),
    horn(note(-9), 0.8, 0.36).map((v) => ({ ...v, delay: 0.25 })),
    boom(70, 0.4, 0.4),
  ),
  /** Glow Pool: a spring of light opens, a bright rising arpeggio with shimmer, then bubbles welling up. */
  lightwell: join(chime(C5, 0, 0.22, 0.9), chime(G5, 0.1, 0.2, 0.9), chime(C6, 0.2, 0.2, 1.0), chime(E6, 0.3, 0.16, 1.1), [
    { wave: 'noise', f: 0, dur: 1.0, vol: 0.12, a: 0.4, lp: 10000, hp: 5000, trem: [5, 0.5] },
  ],
  // The spring welling up: small bright bubbles after the notes, so it never reads as Sanctuary's arpeggio (M4, 26 Nov).
  ...[0.42, 0.55, 0.66, 0.78, 0.88].map((d, k) => [{ wave: 'sine' as const, f: 1500 + k * 120, f2: 2600 + k * 150, dur: 0.06, delay: d, vol: 0.13, curve: 2 }])),
  /** Cinder Sump: a pool of slag spreads, glugging and bubbling. */
  slagPit: join(
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.22, a: 0.08, lp: 1800, lp2: 600, trem: [9, 0.6] }],
    ...[0.05, 0.2, 0.33, 0.5, 0.62].map((d, k) => [{ wave: 'sine' as const, f: 260 + k * 40, f2: 520 + k * 60, dur: 0.07, delay: d, vol: 0.16, curve: 2 }]),
  ),

  // The gunner's Cannon (PR #821): one heavy shot every 1.6 s, so it is short and punchy, not a boss boom.
  /** Cannon: a hard muzzle crack, a deep barrel thump with a growl a phone can carry, and the shot tearing away. */
  cannonShot: join(
    [{ wave: 'noise', f: 0, dur: 0.035, vol: 0.5, lp: 9000, hp: 1800, curve: 3 }],
    [{ wave: 'square', f: 190, f2: 70, dur: 0.16, vol: 0.2, lp: 1800, lp2: 500, curve: 2.2 },
     { wave: 'sine', f: 120, f2: 45, dur: 0.28, vol: 0.32, curve: 2 },
     { wave: 'saw', f: 330, f2: 150, dur: 0.18, vol: 0.18, lp: 2200, lp2: 600, curve: 2.4 },
     { wave: 'noise', f: 0, dur: 0.3, delay: 0.02, vol: 0.3, lp: 3000, lp2: 400, curve: 2.6 }],
    whoosh(4500, 1500, 0.2, 0.12).map((v) => ({ ...v, delay: 0.05 })),
  ),

  // The level 12 and 16 ability options (PRs #836-#840), each its own sound, unlike the ability it replaces.
  /** Wide Cut: blades spin all the way round (three fast whips) and ring off. */
  wideCut: join(
    ...[0, 0.08, 0.16].map((d, k) => whoosh(6500 - k * 800, 1600, 0.1, 0.24).map((v) => ({ ...v, delay: d }))),
    [{ wave: 'saw', f: 700, f2: 300, dur: 0.24, vol: 0.12, lp: 4000, curve: 2 }],
    clang(1900, 0.16, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.2 })),
  ),
  /** Quicken: the blades start ticking, faster and higher, under a rising whir. */
  quicken: join(
    ...[0, 0.09, 0.16, 0.215, 0.26, 0.3, 0.335].map((d, k) => [{ wave: 'tri' as const, f: 1300 + k * 160, dur: 0.03, delay: d, vol: 0.16, curve: 3 },
      { wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.12, lp: 8000, hp: 3000, curve: 3 }]),
    [{ wave: 'saw', f: 300, f2: 900, dur: 0.4, vol: 0.08, a: 0.1, lp: 3000, curve: 1.4 }],
  ),
  /** Clout: a blunt club blow (a thick wooden-iron thump) and a dazed wobble as the foe is stunned. */
  clout: join(
    [{ wave: 'tri', f: 260, f2: 110, dur: 0.14, vol: 0.4, curve: 2.4 },
     { wave: 'square', f: 180, f2: 90, dur: 0.1, vol: 0.14, lp: 1500, curve: 2.5 },
     { wave: 'noise', f: 0, dur: 0.07, vol: 0.45, lp: 2200, lp2: 600, curve: 2.5 }],
    [{ wave: 'sine', f: 1100, dur: 0.5, delay: 0.1, vol: 0.14, a: 0.02, curve: 1.4, vib: [9, 0.05] },
     { wave: 'sine', f: 1650, dur: 0.35, delay: 0.12, vol: 0.06, a: 0.02, curve: 1.8, vib: [9, 0.05] }],
  ),
  /** Gather: a pull that drags in toward you (a falling, swelling rush) and slams home on the shield. ('gather' is the loot pickup.) */
  gatherPull: join(
    [{ wave: 'noise', f: 0, dur: 0.38, vol: 0.32, a: 0.3, lp: 1200, lp2: 4800, hp: 400, curve: 0.8 },
     { wave: 'saw', f: 520, f2: 200, dur: 0.38, vol: 0.1, a: 0.25, lp: 2500, curve: 0.9 }],
    clang(380, 0.36, 0.45).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.36 })),
    [{ wave: 'sine', f: 110, f2: 60, dur: 0.2, delay: 0.36, vol: 0.25 }],
  ),
  /** Sunlance: a thin beam of light thrown fast (a rising glassy streak), striking with a bright ping. */
  sunlance: join(
    [{ wave: 'sine', f: 900, f2: 2600, dur: 0.12, vol: 0.18, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 0.12, vol: 0.1, a: 0.02, lp: 9000, hp: 3500, curve: 1.5 }],
    chime(E6, 0.11, 0.2, 0.35),
  ),
  /** Canopy: a dome of light settles over the party: one wide, held chord that swells and hums, with no rising notes (it does not heal). */
  canopy: join(
    [{ wave: 'tri', f: C5, dur: 1.3, vol: 0.14, a: 0.35, curve: 1.3, trem: [3, 0.25] },
     { wave: 'tri', f: G5, dur: 1.3, vol: 0.12, a: 0.4, curve: 1.3, trem: [3, 0.25] },
     { wave: 'sine', f: C6, dur: 1.2, vol: 0.1, a: 0.45, curve: 1.4 },
     { wave: 'noise', f: 0, dur: 1.2, vol: 0.06, a: 0.5, lp: 7000, hp: 3000, curve: 1.2 }],
    clang(C6, 0.12, 0.7).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.3 })),
  ),
  /** Ember Dart: a small fire dart hisses off and pops on the target, then a short crackle as it burns. */
  emberDart: join(
    whoosh(2000, 7000, 0.12, 0.22),
    [{ wave: 'sine', f: 600, f2: 1400, dur: 0.1, vol: 0.12, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.05, delay: 0.12, vol: 0.32, lp: 5000, hp: 900, curve: 3 }],
    ...[0.2, 0.27, 0.36].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.14, lp: 8000, hp: 2500, curve: 3 }]),
  ),
  /** White Heat: a blinding flash of heat around you, a bright searing roar rather than Combustion's deep boom, with a spark leaping off. */
  whiteHeat: join(
    [{ wave: 'noise', f: 0, dur: 0.55, vol: 0.4, a: 0.02, lp: 10000, lp2: 2500, hp: 1200, curve: 1.8 },
     { wave: 'saw', f: 440, f2: 220, dur: 0.45, vol: 0.12, lp: 3500, curve: 1.8, vib: [17, 0.04] },
     { wave: 'sine', f: 160, f2: 70, dur: 0.3, vol: 0.2, curve: 2 }],
    [{ wave: 'square', f: 1800, f2: 3200, dur: 0.08, delay: 0.25, vol: 0.08, lp: 7000, curve: 2.5 }],
  ),
  /** Slag Spray: molten slag sprays out in a wet, sputtering hiss and spatters down. */
  slagSpray: join(
    [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.32, a: 0.02, lp: 6000, lp2: 1600, hp: 700, curve: 1.6, trem: [28, 0.55] },
     { wave: 'saw', f: 220, f2: 140, dur: 0.3, vol: 0.1, lp: 1500, curve: 2 }],
    ...[0.22, 0.3, 0.37, 0.45].map((d, k) => [{ wave: 'sine' as const, f: 900 - k * 90, f2: 350, dur: 0.05, delay: d, vol: 0.14, curve: 2 }]),
  ),
  /** Slag Mortar: a hollow tube thunk, the shell whistling down, then a crunching blast where it lands. */
  slagMortar: join(
    [{ wave: 'sine', f: 240, f2: 110, dur: 0.12, vol: 0.32, curve: 2.2 },
     { wave: 'noise', f: 0, dur: 0.06, vol: 0.3, lp: 1800, curve: 2.5 }],
    [{ wave: 'sine', f: 2200, f2: 900, dur: 0.42, delay: 0.12, vol: 0.09, a: 0.05, curve: 0.9 }],
    boom(55, 0.5, 0.6).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.55 })),
    [{ wave: 'noise', f: 0, dur: 0.12, delay: 0.56, vol: 0.28, lp: 6000, hp: 1500, curve: 2.5 }],
  ),

  // ---- interrupts and enemy casts
  interrupt: join(clang(1480, 0.5, 0.45), [
    { wave: 'square', f: 2000, f2: 600, dur: 0.12, vol: 0.12, lp: 5000 },
    { wave: 'noise', f: 0, dur: 0.08, vol: 0.35, lp: 7000, hp: 1500 },
  ]),
  castWarn: [
    // Two-tone alarm: read at a glance even with the screen busy.
    { wave: 'tri', f: E5, dur: 0.16, vol: 0.3, curve: 1 },
    { wave: 'tri', f: A5, dur: 0.22, delay: 0.17, vol: 0.32, curve: 1.4 },
    { wave: 'sine', f: A5 / 2, dur: 0.4, vol: 0.12, a: 0.05 },
  ],
  castDone: boom(50, 0.45, 0.45),
  glare: [
    { wave: 'noise', f: 0, dur: 0.6, vol: 0.35, a: 0.25, lp: 2000, lp2: 9000, curve: 1.2 },
    { wave: 'sine', f: 2000, f2: 3000, dur: 0.6, vol: 0.12, a: 0.3, curve: 1.2 },
  ],
  glareHit: join(boom(50, 0.5, 0.55), [{ wave: 'sine', f: 3000, f2: 1500, dur: 0.3, vol: 0.15 }]),
  crack: [
    { wave: 'noise', f: 0, dur: 0.12, vol: 0.5, lp: 7000, hp: 1200, curve: 3 },
    { wave: 'tri', f: 180, f2: 90, dur: 0.15, vol: 0.2 },
  ],
  brand: join(boom(80, 0.4, 0.45), [{ wave: 'saw', f: 300, f2: 120, dur: 0.3, vol: 0.12, lp: 1500 }]),

  // ---- loot and progress
  /**
   * 1.0 CP3 ember motif in the loot sting (vision v2 sound item 2): the rarer the drop, the more of the motif it plays,
   * an octave above level-up and on the songs' sixteenths (D6, E6, A6, D7). Common rings the root, Uncommon adds the
   * step, Rare reaches the fifth, Epic lands the octave; Legendary and Mythic play the whole motif and ring on an open
   * D/A fifth (Mythic climbs it twice, low then high). No third, so it sits over the Suno songs (on D) in either mode.
   */
  drop: lootMotif(1, 0.16, 0.25),
  dropUncommon: lootMotif(2, 0.16, 0.3),
  dropRare: lootMotif(3, 0.17, 0.42),
  dropEpic: lootMotif(4, 0.2, 0.6),
  dropLegendary: join(
    lootMotif(4, 0.22, 0.9),
    chime(A5 * 2, SIXTEENTH * 3, 0.14, 0.9),
    horn(D5 / 2, 0.8, 0.24).map((v) => ({ ...v, delay: (v.delay ?? 0) + SIXTEENTH * 3 })),
    emberSparks(SIXTEENTH * 3, 0.06),
  ),
  dropMythic: join(
    [D5, E5, A5, D5 * 2].flatMap((f, k) => chime(f, k * SIXTEENTH / 2, 0.2, 0.3)),
    lootMotif(4, 0.26, 1.2).map((v) => ({ ...v, delay: (v.delay ?? 0) + SIXTEENTH * 2 })),
    chime(A5 * 2, SIXTEENTH * 5, 0.18, 1.2),
    [{ wave: 'tri', f: D5 / 2, dur: 1.3, vol: 0.1, a: 0.25, curve: 1.6 }, { wave: 'tri', f: A5 / 2, dur: 1.3, vol: 0.07, a: 0.25, curve: 1.6 }],
    emberSparks(SIXTEENTH * 5, 0.07),
  ),
  equip: [
    { wave: 'square', f: 1200, dur: 0.05, vol: 0.08, lp: 4000 },
    { wave: 'square', f: 1800, dur: 0.12, delay: 0.06, vol: 0.08, lp: 4000, curve: 3 },
  ],
  /** A chest (or a Sealed Jar) shows: the motif's notes as a quick rolled chord from the fifth below (A, D, E, A) and a glint. */
  chest: join(chime(A5, 0, 0.2, 0.4), chime(D5 * 2, 0.06, 0.2, 0.4), chime(E6, 0.12, 0.2, 0.5), chime(A5 * 2, 0.18, 0.2, 0.7), [{ wave: 'noise', f: 0, dur: 0.3, vol: 0.1, lp: 9000, hp: 4000 }]),
  gather: [{ wave: 'noise', f: 0, dur: 0.3, vol: 0.2, a: 0.05, lp: 1500, lp2: 5000 }, { wave: 'sine', f: 300, f2: 600, dur: 0.3, vol: 0.12 }],
  /**
   * 1.0 CP3 ember motif (vision v2 sound item 2): a level gained. The motif's four notes as quick sixteenths at the
   * songs' 144 BPM (D, E, A, D: root, step, fifth, octave), a few sparks crackling up, over a soft open fifth.
   */
  levelUp: join(
    emberMotif(D5, SIXTEENTH, 0.34, 0.62),
    [{ wave: 'tri', f: note(-7), dur: 0.9, vol: 0.09, a: 0.05, curve: 1.8 }, { wave: 'tri', f: note(0), dur: 0.9, vol: 0.07, a: 0.05, curve: 1.8 }],
    emberSparks(0.02, 0.07),
    [{ wave: 'noise', f: 0, dur: 0.8, vol: 0.08, a: 0.3, lp: 9000, hp: 5000 }],
  ),
  /** An achievement unlocked at the end of a run: a bright four-note rise over a warm horn, with a sparkle. */
  achievement: join(
    horn(note(-21), 1.2, 0.22),
    chime(G5, 0, 0.26, 0.5), chime(C6, 0.1, 0.26, 0.5), chime(E6, 0.2, 0.26, 0.6), chime(G6, 0.3, 0.3, 1.2),
    [{ wave: 'noise', f: 0, dur: 0.9, delay: 0.3, vol: 0.08, a: 0.2, lp: 11000, hp: 6000 }],
  ),
  /** A party card taken (Season 2, offered only in a party): two voices answer each other, then ring together. */
  partyCard: join(chime(E5, 0, 0.18, 0.4), chime(A5, 0.1, 0.18, 0.4), chime(C6, 0.24, 0.16, 0.6), chime(E6, 0.24, 0.14, 0.7)),
  /** A capstone taken: a low anvil ring, then a deep rising horn and a bell, as the branch opens up below. */
  capstone: join(
    clang(note(-9), 0.3, 1.2),
    horn(note(-21), 0.9, 0.28).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.12 })),
    horn(note(-14), 0.9, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.32 })),
    chime(G6, 0.5, 0.2, 0.9),
  ),
  /** A new season-track level: a quick climbing run of five notes into a bright bell, over a whoosh. */
  seasonUp: join(
    chime(C5, 0, 0.2, 0.3), chime(E5, 0.06, 0.2, 0.3), chime(G5, 0.12, 0.2, 0.3), chime(C6, 0.18, 0.22, 0.3),
    clang(note(22), 0.2, 1.0).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.26 })),
    whoosh(800, 7000, 0.4, 0.1),
  ),
  /** A win in the season's own dungeon paid the in-season marks: a puff of sparks and two bright notes. */
  inSeason: join(whoosh(1500, 6000, 0.25, 0.12), chime(G5, 0.05, 0.16, 0.35), chime(D5 * 2, 0.13, 0.17, 0.45)),
  /** P3: the Delver's Key went up: a key turns in its lock (two clicks), then the lock rings open on a rising pair. */
  keyUp: join(
    ...[0, 0.09].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.3, lp: 7000, hp: 2000, curve: 3 }]),
    clang(note(10), 0.2, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 })),
    chime(D5 * 2, 0.28, 0.2, 0.6),
  ),
  /** A fast clear moved the key two or more: the same turn, and a third, higher note rings out. */
  keyFast: join(
    ...[0, 0.09].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.3, lp: 7000, hp: 2000, curve: 3 }]),
    clang(note(10), 0.2, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 })),
    chime(D5 * 2, 0.28, 0.2, 0.5), chime(G6, 0.4, 0.22, 0.8),
  ),
  /** The key went down: the lock drops shut, a dull clunk under two falling notes. */
  keyDown: join(
    [{ wave: 'noise', f: 0, dur: 0.05, vol: 0.28, lp: 3000, hp: 500, curve: 3 }],
    clang(note(-2), 0.18, 0.45).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.04 })),
    chime(E5, 0.12, 0.14, 0.3), chime(C5, 0.26, 0.14, 0.5),
  ),
  /** The daily bounty paid out: embers drop into the purse, a quick run of bright pings. */
  bountyPaid: join(
    ...[0, 0.07, 0.13, 0.2, 0.26].map((d, k) => [
      { wave: 'sine' as const, f: [2093, 1760, 2349, 1976, 2637][k], dur: 0.12, delay: d, vol: 0.2, curve: 4 },
      { wave: 'noise' as const, f: 0, dur: 0.015, delay: d, vol: 0.12, lp: 9000, hp: 3000, curve: 3 },
    ]),
    chime(E6, 0.32, 0.16, 0.5),
  ),
  /**
   * Step 4 of the 11 Dec batch: a new best time on the mastery card (or a Boss Rush best). A stopwatch stops (two dry
   * ticks), then a bright clang, a glide up the octave on D and a held high E (the ember motif's notes), so it sits over the songs.
   */
  newBest: join(
    ...[0, 0.06].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.32, lp: 9000, hp: 3500, curve: 3 }]),
    clang(note(5), 0.14, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.12 })),
    [{ wave: 'tri', f: D5, f2: D5 * 2, dur: 0.22, delay: 0.16, vol: 0.18, a: 0.01, curve: 2 }],
    chime(E6, 0.38, 0.2, 0.8),
  ),
  /** A passive point spent in the hub: a spark catches and climbs two notes. */
  passive: join([{ wave: 'noise', f: 0, dur: 0.05, vol: 0.08, lp: 9000, hp: 3000, curve: 3 }], chime(A5, 0.02, 0.1, 0.18), chime(E6, 0.08, 0.1, 0.3)),
  /**
   * A world boss reward claimed (an Epic item and embers): the hub's biggest moment, a low horn under a
   * rising five-note run and a shimmer. Still well under the victory fanfare, so it sits under the hub theme.
   */
  bossClaim: join(
    horn(note(-9), 1.0, 0.16),
    chime(C5, 0, 0.14, 0.4), chime(E5, 0.08, 0.14, 0.4), chime(G5, 0.16, 0.15, 0.4), chime(C6, 0.24, 0.16, 0.5), chime(E6, 0.32, 0.18, 1.0),
    [{ wave: 'noise', f: 0, dur: 0.8, delay: 0.3, vol: 0.05, a: 0.2, lp: 11000, hp: 6000 }],
  ),
  /** Picking the Anvil stance in the hub: one heavy strike on the anvil. */
  anvilPick: join(clang(260, 0.2, 0.5), boom(70, 0.25, 0.18)),
  /** Picking the Bellows stance in the hub: the bellows breathe once and the coals brighten. */
  bellowsPick: join(whoosh(300, 3200, 0.4, 0.3), chime(E5 * 2, 0.25, 0.12, 0.3)),
  /**
   * 1.0 CP4: a Blueprint found (docs/design/blueprints.md step 5): a plan sheet unrolls (a rising paper rustle), a
   * soft kiln-iron tap, then a figure that climbs a fifth and lifts one step to rest (D, A, B), apart from unlock's straight
   * rise and seenNew's question. Played once on the end screen, right after any achievement.
   */
  blueprint: join(
    [{ wave: 'noise', f: 0, dur: 0.22, vol: 0.12, a: 0.12, lp: 1800, lp2: 7000, hp: 900, curve: 1.6 }],
    clang(note(10), 0.14, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 })),
    chime(D5, 0.2, 0.22, 0.35), chime(A5, 0.32, 0.22, 0.35), chime(B5(), 0.5, 0.2, 0.9),
  ),
  /** A title or reward unlocked: a smaller three-note chime. */
  unlock: join(chime(E5, 0, 0.22, 0.4), chime(A5, 0.08, 0.22, 0.4), chime(E6, 0.16, 0.24, 0.8)),
  /** Phase 15 Y4: something new went into your Seen log this run. A page turns, then a soft questioning figure that
   *  answers itself (a fourth up and back to the fifth), apart from unlock's straight rise. */
  seenNew: join(
    [{ wave: 'noise', f: 0, dur: 0.12, vol: 0.12, a: 0.03, lp: 7000, lp2: 3000, hp: 1200, curve: 2 }],
    chime(D5 * 2, 0.12, 0.2, 0.4), chime(G5 * 2, 0.24, 0.18, 0.4), chime(A5 * 2, 0.4, 0.2, 0.8)),
  quest: join(chime(G5, 0, 0.25, 0.4), chime(D5 * 2, 0.1, 0.25, 0.7)),
  /**
   * 1.0 CP3 ember motif: a run won. The same four notes as level-up, but as eighths on a horn over a low D, landing
   * on an open fifth (D and A, no third) that rings out as the song bows out; sparks rise into it.
   */
  victory: join(
    horn(note(-19), 0.7, 0.22),
    emberMotif(D5, EIGHTH, 0.32, 1.1),
    horn(note(-7), 0.55, 0.12).map((v) => ({ ...v, delay: (v.delay ?? 0) + EIGHTH * 2 })),
    horn(note(-12), 1.1, 0.2).map((v) => ({ ...v, delay: (v.delay ?? 0) + EIGHTH * 3 })),
    chime(note(24), EIGHTH * 3, 0.14, 1.1),
    emberSparks(EIGHTH * 3, 0.06),
  ),
  /**
   * 1.0 CP3 ember motif: a run lost. A setback, not a punishment (the opening's first loss is scripted: "She boiled
   * over", then the Forge and a rematch). The motif starts its climb (D, E) but breaks off, falls a fifth to A and
   * settles on a low open D/A (no third, so no minor-key dirge) while the embers cool; one last spark on the high D
   * says the fire is still lit.
   */
  defeat: join(
    chime(D5, 0, 0.3, 0.32), chime(E5, EIGHTH, 0.3, 0.36),
    chime(note(0), EIGHTH * 2, 0.3, 0.55),
    [
      { wave: 'sine', f: note(-19), dur: 1.1, delay: EIGHTH * 3, vol: 0.3, a: 0.04, curve: 1.4, vib: [3.5, 0.008] },
      { wave: 'sine', f: note(-7), dur: 1.0, delay: EIGHTH * 3, vol: 0.12, a: 0.05, curve: 1.5 },
      { wave: 'sine', f: note(-12), dur: 1.0, delay: EIGHTH * 3, vol: 0.14, a: 0.05, curve: 1.5 },
      { wave: 'sine', f: note(-31), dur: 1.1, delay: EIGHTH * 3, vol: 0.22, a: 0.08, curve: 1.4 },
      { wave: 'noise', f: 0, dur: 0.9, delay: EIGHTH * 2.5, vol: 0.07, a: 0.05, lp: 3500, lp2: 300, hp: 200, curve: 1.8 },
    ],
    chime(D5 * 4, EIGHTH * 3 + 0.7, 0.07, 0.36),
  ),
  /** G6: an ally starts picking a downed hero up: a soft rising pair. */
  reviveStart: join(chime(C5, 0, 0.2, 0.4), chime(G5, 0.1, 0.2, 0.5)),
  /** Each second of a pick-up: a quiet ember pulse (louder as it nears the end). */
  reviveTick: [
    { wave: 'tri', f: E6, dur: 0.14, vol: 0.12, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.08, vol: 0.06, lp: 8000, hp: 3000, curve: 3 },
  ],
  /** The pick-up broke off (the ally stepped out): a fizzling fall. */
  reviveLost: [
    { wave: 'tri', f: G5, f2: C5, dur: 0.35, vol: 0.18, curve: 1.5 },
    { wave: 'noise', f: 0, dur: 0.3, vol: 0.1, lp: 4000, lp2: 800, hp: 600, curve: 2 },
  ],
  /** The boss fight's one pick-up is spent: a low toll, so everyone knows the next fall is for good. */
  revivesSpent: join(clang(note(-2), 0.4, 1.4), clang(note(-14), 0.25, 1.4), horn(note(-14), 1.0, 0.22), [
    // A falling two-note toll in the 500 Hz-2 kHz band, so a phone hears "no revives left" over a 4-hero fight.
    { wave: 'saw', f: note(10), f2: note(9), dur: 0.35, vol: 0.16, a: 0.01, lp: 2600, curve: 2 },
    { wave: 'saw', f: note(3), f2: note(2), dur: 0.6, delay: 0.3, vol: 0.16, a: 0.01, lp: 2200, curve: 2 },
  ]),
  revive: join(chime(C5, 0, 0.25, 0.8), chime(G5, 0.1, 0.25, 0.8), chime(C6, 0.2, 0.3, 1.0), whoosh(500, 6000, 0.6, 0.15)),

  // ---- encounters
  bossSpawn: join(horn(note(-28) * 2, 1.6, 0.4), horn(note(-28), 1.6, 0.25), horn(note(-21), 1.4, 0.3).map((v) => ({ ...v, delay: 0.25 })), boom(40, 1.2, 0.5)),
  eliteSpawn: horn(note(-21), 0.8, 0.35),
  /** A named elite joins the fight: a short minor fanfare (low, then a minor third and a fifth up) under a cold bell. */
  namedSpawn: namedCall(),
  /** Phase 14 X2: a Brood named foe (its pack comes out when it dies) arrives: the same call, with a brood skittering under it. */
  namedBrood: join(namedCall(),
    ...[0.5, 0.56, 0.63, 0.69, 0.78, 0.84, 0.93, 1.0, 1.08, 1.15].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.018, delay: d, vol: 0.12, lp: 7000 + (k % 3) * 1200, hp: 2200, curve: 3 }]),
    [{ wave: 'tri', f: 1300, f2: 1700, dur: 0.06, delay: 1.2, vol: 0.06, curve: 3 }, { wave: 'tri', f: 1500, f2: 2000, dur: 0.06, delay: 1.27, vol: 0.05, curve: 3 }]),
  /** Phase 14 X2: a Smoldering named foe (drops a fire circle every 4 s) arrives: the same call, with embers catching under it. */
  namedSmolder: join(namedCall(),
    [{ wave: 'noise', f: 0, dur: 0.9, delay: 0.5, vol: 0.12, a: 0.3, lp: 1500, lp2: 3800, hp: 400, curve: 1.2 }],
    ...[0.62, 0.75, 0.83, 0.99, 1.1, 1.24].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.12, lp: 9000, hp: 3000, curve: 3 }])),
  /** A named elite falls: a heavy thud, then a rising sparkle for the loot it drops. */
  namedKill: join(boom(60, 0.6, 0.45), chime(E5, 0.15, 0.22, 0.5), chime(B5(), 0.25, 0.22, 0.5), chime(E6, 0.35, 0.26, 0.9)),
  /** Phase 14 X2: a Brood named foe falls and its pack spills out: the same thud, then the brood scrabbling free, then the loot. */
  namedKillBrood: join(boom(60, 0.6, 0.45),
    ...[0.08, 0.13, 0.19, 0.24, 0.31, 0.36, 0.43].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.16, lp: 7000 + (k % 3) * 1200, hp: 2200, curve: 3 }]),
    [{ wave: 'tri', f: 1300, f2: 1800, dur: 0.07, delay: 0.3, vol: 0.08, curve: 3 }, { wave: 'tri', f: 1500, f2: 2100, dur: 0.07, delay: 0.4, vol: 0.07, curve: 3 }],
    chime(E5, 0.5, 0.2, 0.5), chime(B5(), 0.6, 0.2, 0.5), chime(E6, 0.7, 0.24, 0.9)),
  rareSpawn: join(horn(note(-16), 0.8, 0.3), chime(E6, 0.3, 0.15, 0.6)),
  enrage: [
    { wave: 'saw', f: 70, f2: 55, dur: 1.0, vol: 0.4, a: 0.1, lp: 900, lp2: 2000, vib: [9, 0.05] },
    { wave: 'saw', f: 141, f2: 111, dur: 1.0, vol: 0.3, a: 0.1, lp: 2000, vib: [9, 0.05] },
    { wave: 'noise', f: 0, dur: 0.9, vol: 0.3, a: 0.2, lp: 1200 },
    { wave: 'sine', f: 45, dur: 1.0, vol: 0.25, a: 0.1 },
    // A snarl in the 500 Hz-2 kHz band, so a phone speaker hears the enrage over a busy fight.
    { wave: 'square', f: 282, f2: 222, dur: 0.9, vol: 0.2, a: 0.1, lp: 2400, vib: [9, 0.05] },
    { wave: 'saw', f: 564, f2: 444, dur: 0.8, vol: 0.08, a: 0.1, lp: 3000, vib: [9, 0.05] },
  ],
  phase: join(boom(45, 0.8, 0.55), [{ wave: 'saw', f: 110, f2: 220, dur: 0.6, vol: 0.12, lp: 900, a: 0.2 }]),
  riftOpen: [
    { wave: 'sine', f: 220, f2: 55, dur: 0.9, vol: 0.25, a: 0.2, vib: [7, 0.04] },
    { wave: 'tri', f: 660, f2: 220, dur: 0.9, vol: 0.2, a: 0.2, vib: [7, 0.04] },
    { wave: 'noise', f: 0, dur: 0.9, vol: 0.25, a: 0.4, lp: 600, lp2: 2400 },
  ],
  riftClosed: join(boom(90, 0.4, 0.4), chime(E6, 0.05, 0.15, 0.4)),
  fork: join(chime(E5, 0, 0.2, 0.5), chime(A5, 0.12, 0.2, 0.6)),
  gate: [{ wave: 'tri', f: 660, dur: 0.06, vol: 0.18 }, { wave: 'tri', f: 990, dur: 0.1, delay: 0.06, vol: 0.18 }],
  soakOk: chime(A5, 0, 0.22, 0.4),
  soakFail: [{ wave: 'square', f: 280, f2: 200, dur: 0.3, vol: 0.14, lp: 1800 }],
  /**
   * The Pressworks: you took a Downstroke and are Pressed (OSKEL.pressed s): a clamp bites shut on you.
   * It waits 0.25 s so the soak chime lands first; standing under the next one now crushes you.
   */
  pressed: join(
    clang(note(-5), 0.5, 0.6).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.25 })),
    // A bright two-note lock in the 500 Hz-2 kHz band: it lands in the middle of a Downstroke's slam.
    [{ wave: 'noise', f: 0, dur: 0.05, delay: 0.25, vol: 0.45, lp: 5000, hp: 900, curve: 3 },
     { wave: 'saw', f: 320, f2: 240, dur: 0.4, delay: 0.25, vol: 0.26, lp: 2600, curve: 2 },
     { wave: 'square', f: note(7), dur: 0.09, delay: 0.27, vol: 0.14, lp: 3500, curve: 2 },
     { wave: 'square', f: note(3), dur: 0.16, delay: 0.38, vol: 0.14, lp: 3500, curve: 2 }],
  ),
  /** Pressed wears off: the clamp lets go with a puff of steam and a lifting note, so you can take the next one. */
  pressedClear: join(
    [{ wave: 'noise', f: 0, dur: 0.35, vol: 0.22, a: 0.02, lp: 7000, lp2: 2500, hp: 1500, curve: 1.6 },
     { wave: 'noise', f: 0, dur: 0.03, vol: 0.25, lp: 6000, hp: 1500, curve: 3 }],
    chime(E5, 0.12, 0.18, 0.3), chime(A5, 0.2, 0.2, 0.45),
  ),

  // ---- the Hammerdeep (group dungeon): Ondrel of the Hammerdeep
  /** Anvilfall wind-up (2.5 s): a swelling, rising grind the whole party learns to fear. */
  anvilWarn: [
    { wave: 'saw', f: 90, f2: 260, dur: 2.5, vol: 0.3, a: 2.2, curve: 0.6, lp: 400, lp2: 2600 },
    { wave: 'saw', f: 181, f2: 523, dur: 2.5, vol: 0.12, a: 2.2, curve: 0.6, lp: 800, lp2: 3000 },
    { wave: 'noise', f: 0, dur: 2.5, vol: 0.18, a: 2.3, curve: 0.5, lp: 500, lp2: 4000 },
    { wave: 'tri', f: E5, dur: 0.16, vol: 0.25, curve: 1 },
    { wave: 'tri', f: E5, dur: 0.16, delay: 1.2, vol: 0.3, curve: 1 },
    { wave: 'tri', f: A5, dur: 0.22, delay: 2.1, vol: 0.35, curve: 1 },
  ],
  anvilfall: join(clang(196, 0.6, 1.2), boom(40, 1.1, 0.8)),
  /** Ironload winds up (Ondrel's second version): chains rattle and an iron weight is hauled up overhead. */
  ironloadWarn: join(
    ...[0, 0.18, 0.34, 0.48, 0.6].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.06, delay: d, vol: 0.16 + k * 0.02, lp: 7000, hp: 1800, curve: 3 },
      { wave: 'sine' as const, f: 1250 + k * 60, dur: 0.08, delay: d, vol: 0.05, curve: 3 }]),
    [{ wave: 'saw', f: 70, f2: 140, dur: 1.4, vol: 0.18, a: 0.9, lp: 900, lp2: 2000, curve: 0.8 },
      // The weight creaks up overhead, and the chains keep rattling under it: both sit in the phone band so a busy fight can't bury the wind-up.
      { wave: 'square', f: 220, f2: 440, dur: 1.3, vol: 0.07, a: 0.6, lp: 2400, curve: 0.8 },
      { wave: 'noise', f: 0, dur: 1.2, vol: 0.06, a: 0.4, lp: 6000, hp: 1600, curve: 1 }],
  ),
  /** Ironload is marked on a hero: one heavy chain clank as the weight swings into place (5 s to stack up under it). */
  ironloadMark: join(clang(147, 0.4, 0.8), [{ wave: 'noise', f: 0, dur: 0.12, vol: 0.2, lp: 6000, hp: 1500, curve: 3 }]),
  /** Ironload lands: a crushing iron weight on everyone under it. Deeper and longer than a slam. */
  ironload: join(clang(110, 0.55, 1.1), boom(35, 1.0, 0.85), [{ wave: 'noise', f: 0, dur: 0.08, vol: 0.4, lp: 5000, hp: 800, curve: 3 }]),
  /** Choir of Iron: the party-wide pulse, a dissonant iron chord that thumps everyone. */
  choir: join(
    [note(-17), note(-11), note(-10)].flatMap((f) => [
      { wave: 'saw' as const, f, dur: 0.9, vol: 0.14, a: 0.25, curve: 1.6, lp: 1600, vib: [5.5, 0.012] as [number, number] },
    ]),
    boom(55, 0.5, 0.45).map((v) => ({ ...v, delay: 0.3 })),
  ),
  /** The Homeward Hammer (Ondrel, home runs) is thrown: a hammer spinning end over end through the air toward the farthest hero (panned there). */
  homeOut: join(
    [{ wave: 'noise', f: 0, dur: 0.9, vol: 0.22, a: 0.08, lp: 1800, lp2: 4500, hp: 500, curve: 1.4, trem: [9, 0.7] },
     { wave: 'saw', f: 140, f2: 90, dur: 0.8, vol: 0.08, a: 0.05, lp: 1200, curve: 1.6, trem: [9, 0.6] }],
  ),
  /** It lands and rings through the floor, then starts home: an anvil ring (every hero is hurt) and a whoosh that builds
   *  toward his hand, peaking as the return line lands HOMEWARD.back (1.2 s) later. The line's own slam is the catch. */
  homeBack: join(
    clang(392, 0.32, 0.9), clang(523, 0.14, 0.7),
    [{ wave: 'sine', f: note(-5), dur: 1.0, vol: 0.1, curve: 1.2, vib: [6, 0.006] },
     { wave: 'noise', f: 0, dur: 0.85, delay: 0.3, vol: 0.24, a: 0.8, lp: 1200, lp2: 6000, hp: 600, curve: 0.4, trem: [12, 0.6] },
     { wave: 'sine', f: 500, f2: 1100, dur: 0.85, delay: 0.3, vol: 0.06, a: 0.8, curve: 0.4 }],
  ),
  /** Slag Grip: molten slag clamps on, a sizzle that gets angrier with each stack. */
  slag: [
    { wave: 'noise', f: 0, dur: 0.45, vol: 0.3, a: 0.01, lp: 6000, lp2: 2500, hp: 1500, trem: [22, 0.6] },
    { wave: 'saw', f: 220, f2: 130, dur: 0.25, vol: 0.14, lp: 1400 },
    { wave: 'tri', f: 380, f2: 180, dur: 0.12, vol: 0.2 },
  ],
  /** Cleanse: an ally's heal knocks the slag loose, a bright rinse upward. */
  cleanse: join(chime(E6, 0, 0.18, 0.4), chime(A5 * 2, 0.06, 0.16, 0.5), whoosh(1500, 8000, 0.3, 0.14)),
  sweep: join(whoosh(900, 4500, 0.35, 0.4), [{ wave: 'saw', f: 160, f2: 90, dur: 0.3, vol: 0.12, lp: 1500 }]),

  /** You are Anvilfall's target: a sharp, rising triple ping that cuts through everything. */
  targeted: [
    { wave: 'square', f: note(19), dur: 0.09, vol: 0.16, lp: 5000, curve: 1 },
    { wave: 'square', f: note(19), dur: 0.09, delay: 0.12, vol: 0.18, lp: 5000, curve: 1 },
    { wave: 'square', f: note(24), dur: 0.2, delay: 0.24, vol: 0.2, lp: 5000, curve: 1.5 },
    { wave: 'sine', f: note(12), dur: 0.5, vol: 0.12, a: 0.02 },
  ],

  // ---- boss phase changes (one per boss; 'phase' above is the fallback)
  phaseKiln: join(boom(45, 0.9, 0.55), [
    { wave: 'noise', f: 0, dur: 0.9, vol: 0.4, a: 0.3, lp: 600, lp2: 5000, curve: 1.2 },
    { wave: 'saw', f: 90, f2: 180, dur: 0.8, vol: 0.18, a: 0.2, lp: 1400, vib: [8, 0.03] },
  ]),
  phaseMaelra: join(boom(40, 0.8, 0.5), [
    { wave: 'noise', f: 0, dur: 1.1, vol: 0.35, a: 0.5, lp: 300, lp2: 3000, curve: 1.3, trem: [3, 0.4] },
    { wave: 'sine', f: 330, f2: 110, dur: 1.0, vol: 0.2, a: 0.1 },
  ], chime(E6, 0.6, 0.12, 0.4), chime(A5 * 2, 0.75, 0.1, 0.4)),
  phaseLens: join(
    chime(E5, 0, 0.18, 1.2), chime(note(11), 0.05, 0.16, 1.2), chime(note(18), 0.1, 0.15, 1.2),
    whoosh(2000, 10000, 0.9, 0.18), boom(38, 0.9, 0.45).map((v) => ({ ...v, delay: 0.5 })),
  ),
  phaseOndrel: join(clang(196, 0.5, 0.7), clang(147, 0.55, 0.9).map((v) => ({ ...v, delay: 0.32 })), boom(42, 0.9, 0.55).map((v) => ({ ...v, delay: 0.32 }))),
  phaseShadow: phaseShadow(),

  // World boss shadows: the shared phaseShadow swell (a dark chord and a deep landing) with each boss's own mark on it.
  /** Shadow of Grandmother Slag: the raid's molten glugs and a brass call under the swell. */
  shadowSlag: join(
    phaseShadow(),
    ...[0.2, 0.45, 0.7].map((d, k) => [{ wave: 'sine' as const, f: 140 + k * 40, f2: 420 + k * 80, dur: 0.12, delay: d, vol: 0.22, curve: 2 }]),
    horn(note(-14), 0.9, 0.24).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.9 })),
  ),
  /** Shadow of the Cinder Colossus: two giant footfalls of hot stone, cinders raining off each. */
  shadowColossus: join(
    phaseShadow(),
    ...[0.15, 0.7].map((d) => boom(55, 0.5, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
    ...[0.2, 0.28, 0.75, 0.84].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.05, delay: d, vol: 0.2, lp: 7000, hp: 2000, curve: 3 }]),
  ),
  /** Shadow of Old Vorhulm: the Hoard's chew carried over, a crunch of coal and a deep gulp. */
  shadowCoal: join(
    phaseShadow(),
    ...[0.15, 0.22, 0.31, 0.55, 0.63].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.3, lp: 2800, hp: 500, curve: 3 }]),
    [{ wave: 'sine', f: 300, f2: 60, dur: 0.6, delay: 0.75, vol: 0.4, curve: 1.6 },
     { wave: 'saw', f: 220, f2: 95, dur: 0.5, delay: 0.75, vol: 0.18, lp: 2000, lp2: 600, curve: 1.6 }],
  ),
  /** Shadow of the Furnace Regent: a stately call over the furnace's roar, a crown of a bright ring on top. */
  shadowRegent: join(
    phaseShadow(),
    whoosh(300, 4500, 1.0, 0.22),
    horn(note(-9), 0.5, 0.22), horn(note(-2), 0.8, 0.22).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.4 })),
    clang(note(15), 0.2, 0.9).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.4 })),
  ),

  // ---- the Ashvents: Ysmeret, the Twofold Flame
  /** Twin Vents opening: two hot breaths, one each side, and a gold rising call to split up. */
  ventWarn: join(
    whoosh(400, 3500, 0.55, 0.35), whoosh(400, 3500, 0.55, 0.3).map((v) => ({ ...v, delay: 0.45 })),
    chime(E5, 0.1, 0.2, 0.5), chime(B5(), 0.55, 0.22, 0.7),
  ),
  /** Wandering Vents (Ysmeret's second version, Phase 12 W2): the same two vents open, then a turning figure says
   *  "they move": a chime that circles up and back down while a long whoosh sweeps round, so the soakers walk with them. */
  wanderVentWarn: join(
    whoosh(400, 3500, 0.55, 0.35), whoosh(400, 3500, 0.55, 0.3).map((v) => ({ ...v, delay: 0.45 })),
    ...[E5, G5, B5(), G5, E5].map((f, k) => chime(f, 0.5 + k * 0.14, 0.2, 0.4)),
    whoosh(1800, 900, 1.0, 0.18).map((v) => ({ ...v, delay: 0.9 })),
  ),
  /** Rolling Vents (Ysmeret's third version, Phase 15 Y3): one vent opens, and two more will follow round her one at a time.
   *  The vent's whoosh, then three rising chimes that count the roll ("one, two, three"). */
  rollVentWarn: join(
    whoosh(400, 3500, 0.55, 0.35),
    ...[E5, G5, B5()].map((f, k) => chime(f, 0.35 + k * 0.2, 0.2, 0.45)),
  ),
  /** Rolling Vents: the next vent opens round her as the last closes. A short whoosh and the next step of the count. */
  ventRollNext: join(
    whoosh(500, 3200, 0.35, 0.3),
    chime(G5, 0.08, 0.22, 0.5),
  ),
  /** Rolling Vents: the last of the three. The same step a note higher, with a closing ring so the soakers know it ends here. */
  ventRollLast: join(
    whoosh(500, 3200, 0.35, 0.3),
    chime(B5(), 0.08, 0.22, 0.5), chime(E6, 0.22, 0.14, 0.7),
  ),
  /** Scatter Embers (and the raid's Cinder Marks): a crackling sparkle that says "get apart". */
  scatterWarn: [
    { wave: 'noise', f: 0, dur: 1.2, vol: 0.25, a: 0.9, curve: 0.7, lp: 3000, lp2: 9000, hp: 1200, trem: [14, 0.7] },
    { wave: 'square', f: note(14), dur: 0.08, vol: 0.12, lp: 5000 },
    { wave: 'square', f: note(14), dur: 0.08, delay: 0.5, vol: 0.12, lp: 5000 },
    { wave: 'square', f: note(17), dur: 0.12, delay: 1.0, vol: 0.14, lp: 5000 },
  ],
  scatter: join(...[0, 0.05, 0.11, 0.16].map((d, k) => boom(90 + k * 20, 0.3, 0.3).map((v) => ({ ...v, delay: d })))),
  /** Bellow Slam wind-up: shorter cousin of Anvilfall's, a growl with a single alarm. */
  bellowWarn: [
    { wave: 'saw', f: 110, f2: 240, dur: 1.5, vol: 0.28, a: 1.3, curve: 0.6, lp: 500, lp2: 2400 },
    { wave: 'noise', f: 0, dur: 1.5, vol: 0.2, a: 1.3, curve: 0.5, lp: 600, lp2: 3500 },
    { wave: 'tri', f: A5, dur: 0.2, delay: 1.25, vol: 0.3, curve: 1 },
  ],
  bellow: join(boom(45, 0.9, 0.75), whoosh(5000, 400, 0.6, 0.35)),
  phaseYsmeret: join(whoosh(300, 6000, 0.7, 0.4), whoosh(300, 6000, 0.7, 0.35).map((v) => ({ ...v, delay: 0.35 })), boom(45, 0.9, 0.55).map((v) => ({ ...v, delay: 0.6 }))),

  // ---- the Coldmarrow: Nhevra, the Cold Hearth
  /** Long Night wind-up: a choir-like wind swelling as the cold closes in. */
  longNightWarn: [
    ...[note(-9), note(-6), note(-2), note(3)].map((f) => ({ wave: 'tri' as const, f, dur: 2.2, vol: 0.1, a: 1.8, curve: 0.6, lp: 1800, vib: [5, 0.01] as [number, number] })),
    { wave: 'noise', f: 0, dur: 2.2, vol: 0.25, a: 1.9, curve: 0.5, lp: 800, lp2: 6000, hp: 300 },
  ],
  /** Long Night lands: the room freezes with a glassy crack. */
  longNight: [
    { wave: 'noise', f: 0, dur: 0.2, vol: 0.5, lp: 9000, hp: 2000, curve: 3 },
    { wave: 'sine', f: note(27), dur: 1.2, vol: 0.12, curve: 3 },
    { wave: 'sine', f: note(27) * 2.76, dur: 0.8, vol: 0.06, curve: 4 },
    { wave: 'sine', f: note(22), dur: 1.4, delay: 0.05, vol: 0.12, curve: 3 },
    ...boom(40, 0.8, 0.4),
  ],
  /** Snuff: your coal's light shrinks (a fire hissing down). */
  snuff: [
    { wave: 'noise', f: 0, dur: 0.6, vol: 0.35, lp: 6000, lp2: 300, curve: 1.5 },
    { wave: 'sine', f: 400, f2: 120, dur: 0.5, vol: 0.15 },
  ],
  snufferTide: join(whoosh(200, 1500, 0.9, 0.3), whoosh(1500, 5000, 0.8, 0.18), [
    { wave: 'tri', f: note(-2), f2: note(-7), dur: 0.9, vol: 0.18, a: 0.2, vib: [6, 0.02] },
    { wave: 'saw', f: note(10), f2: note(5), dur: 0.8, vol: 0.08, a: 0.2, lp: 2400, vib: [6, 0.02] },
  ]),
  /** Frost Lace: a ring of ice knitting itself at your feet, high glassy notes closing in. */
  frostLace: join(
    ...[0, 0.09, 0.18, 0.27, 0.36].map((d, k) => chime(note(27 - k * 2), d, 0.16, 0.35)),
    [{ wave: 'noise', f: 0, dur: 0.6, vol: 0.12, a: 0.4, lp: 9000, hp: 3000 }],
  ),
  /** Ice cracking: Nhevra's phase change. */
  phaseIce: join(
    ...[0, 0.12, 0.2, 0.38].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.4 - k * 0.05, lp: 8000, hp: 1500, curve: 3 }]),
    [{ wave: 'saw', f: 70, f2: 50, dur: 1.2, delay: 0.1, vol: 0.2, a: 0.3, lp: 700, vib: [3, 0.04] }],
    boom(40, 0.7, 0.35).map((v) => ({ ...v, delay: 0.38 })),
  ),

  // ---- the Wrackline: Hessa of the Ebb
  /** The Ebb is coming (3 s warning): the sea draws in, a rising inrush over the water sucking back. */
  ebbWarn: [
    { wave: 'noise', f: 0, dur: 2.8, vol: 0.35, a: 2.4, curve: 0.5, lp: 300, lp2: 4500, hp: 200 },
    { wave: 'tri', f: 220, f2: 110, dur: 2.8, vol: 0.14, a: 1.0, curve: 0.8, vib: [3, 0.03] },
    { wave: 'sine', f: 600, f2: 1500, dur: 2.6, vol: 0.08, a: 2.0, curve: 0.6 },
  ],
  /** The Ebb pulls: a heavy, churning drag toward the drain. */
  ebbPull: [
    { wave: 'saw', f: 75, f2: 60, dur: 2.2, vol: 0.3, a: 0.15, lp: 900, trem: [5, 0.5] },
    { wave: 'saw', f: 150, f2: 120, dur: 2.2, vol: 0.14, a: 0.15, lp: 1800, trem: [5, 0.5] },
    { wave: 'noise', f: 0, dur: 2.2, vol: 0.3, a: 0.1, lp: 1800, lp2: 700, trem: [5, 0.6] },
    // A churning surface hiss on the same tremolo: phone speakers lose the rumble, so this carries the pull (busycheck had it 2.5 dB over a party).
    { wave: 'noise', f: 0, dur: 2.1, vol: 0.26, a: 0.12, lp: 5000, lp2: 2500, hp: 900, trem: [5, 0.7] },
    { wave: 'saw', f: 300, f2: 240, dur: 2.1, vol: 0.11, a: 0.2, lp: 2400, trem: [5, 0.5] },
  ],
  /** The Outsurge winds up (Hessa's second version, phase 2): the water draws in under you, then rears to rush outward, a falling swell with a bright crest. */
  outsurgeWarn: [
    { wave: 'noise', f: 0, dur: 2.8, vol: 0.32, a: 2.2, curve: 0.5, lp: 4500, lp2: 700, hp: 250 },
    { wave: 'tri', f: 110, f2: 240, dur: 2.8, vol: 0.13, a: 1.0, curve: 0.8, vib: [3, 0.03] },
    { wave: 'sine', f: 1500, f2: 700, dur: 2.6, vol: 0.08, a: 1.8, curve: 0.6 },
    { wave: 'noise', f: 0, dur: 0.3, delay: 2.4, vol: 0.2, lp: 9000, hp: 2500, curve: 2 },
  ],
  /** The Whirl (Hessa, phase 2+ on whirl runs) winds up: the water starts to turn. Three swells of churn that circle faster and faster,
   *  a low tone that wobbles like a spinning drain, and a whistle that climbs into the pull. Same length as ebbWarn. */
  whirlWarn: [
    { wave: 'noise', f: 0, dur: 1.2, vol: 0.24, a: 0.6, lp: 600, lp2: 3000, hp: 250, curve: 0.8, trem: [2, 0.6] },
    { wave: 'noise', f: 0, dur: 1.0, delay: 0.9, vol: 0.27, a: 0.4, lp: 1200, lp2: 4500, hp: 300, curve: 0.8, trem: [3.5, 0.6] },
    { wave: 'noise', f: 0, dur: 1.0, delay: 1.8, vol: 0.3, a: 0.3, lp: 2000, lp2: 6000, hp: 400, curve: 0.9, trem: [6, 0.6] },
    { wave: 'tri', f: 160, f2: 200, dur: 2.8, vol: 0.13, a: 1.0, curve: 0.8, vib: [2.5, 0.08] },
    { wave: 'sine', f: 700, f2: 1400, dur: 2.6, vol: 0.07, a: 1.8, curve: 0.6, vib: [4, 0.05] },
  ],
  /** The Whirl turns: a churning round-and-round swirl, not the Ebb's straight drag or the Outsurge's backwash. */
  whirlPull: [
    { wave: 'noise', f: 0, dur: 2.2, vol: 0.28, a: 0.1, lp: 1400, lp2: 900, hp: 250, trem: [3, 0.6] },
    { wave: 'saw', f: 110, f2: 95, dur: 2.2, vol: 0.12, a: 0.15, lp: 1400, vib: [3, 0.06], trem: [3, 0.4] },
    { wave: 'noise', f: 0, dur: 2.1, vol: 0.24, a: 0.12, lp: 6000, lp2: 3000, hp: 1200, trem: [6, 0.6] },
    { wave: 'sine', f: 900, f2: 700, dur: 2.0, vol: 0.06, a: 0.2, curve: 1.2, vib: [3, 0.12] },
  ],
  /** The Outsurge throws you out: a backwash that surges and breaks on the burning rim, not the Ebb's churning drag. */
  outsurgePull: [
    { wave: 'noise', f: 0, dur: 2.2, vol: 0.3, a: 0.05, lp: 700, lp2: 3500, hp: 300, curve: 1.2 },
    { wave: 'saw', f: 120, f2: 200, dur: 2.0, vol: 0.12, a: 0.1, lp: 1600, curve: 1.2, vib: [2, 0.04] },
    { wave: 'noise', f: 0, dur: 2.1, vol: 0.22, a: 0.1, lp: 7000, lp2: 3000, hp: 1500, trem: [2.5, 0.6] },
    // The rim burns: a hiss that crackles in as the water hits it.
    { wave: 'noise', f: 0, dur: 1.2, delay: 0.8, vol: 0.14, a: 0.3, lp: 10000, hp: 4000, curve: 1.4, trem: [16, 0.5] },
  ],
  /** Sink winds up (2.2 s): a raft's planks groan and bubbles rise under it. */
  sinkWarn: join(
    [{ wave: 'saw', f: 180, f2: 120, dur: 1.9, vol: 0.14, a: 0.3, lp: 1800, vib: [2.5, 0.06] }],
    // The bubbles carry the warning on a phone (a busy party masked them at 0.13), so they sit brighter and louder.
    ...[0.2, 0.5, 0.75, 1.0, 1.2, 1.4, 1.6, 1.75].map((d, k) => [{ wave: 'sine' as const, f: 420 + k * 55, f2: 820 + k * 90, dur: 0.07, delay: d, vol: 0.18, curve: 2 }]),
  ),
  /** Sink lands: a raft goes under with a splash and a deep glug. */
  sink: join(whoosh(3000, 500, 0.5, 0.4), boom(50, 0.7, 0.45), [{ wave: 'sine', f: 400, f2: 120, dur: 0.4, delay: 0.15, vol: 0.2 }]),
  /** Haul winds up (1.6 s): a hawser creaks taut. */
  haulWarn: [
    { wave: 'saw', f: 140, f2: 260, dur: 1.5, vol: 0.14, a: 0.5, lp: 1600, vib: [9, 0.03] },
    { wave: 'noise', f: 0, dur: 1.5, vol: 0.12, a: 1.0, lp: 2500, hp: 600, trem: [13, 0.7] },
  ],
  /** Haul lands: the rope snaps tight, a yank and a thud. */
  haul: join(whoosh(800, 4000, 0.2, 0.35), [{ wave: 'saw', f: 300, f2: 90, dur: 0.18, vol: 0.2, lp: 2500 }], boom(70, 0.35, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.15 }))),
  /** Call the Shoal: a hollow conch call, then splashes as Lurkers swim in. */
  shoalCall: join(
    horn(note(-17), 0.8, 0.3),
    ...[0.6, 0.8].map((d) => whoosh(4000, 900, 0.25, 0.25).map((v) => ({ ...v, delay: d }))),
  ),
  /** Hessa's phase 2, Riptide: a wave breaks over the harbour under a falling horn. */
  phaseHessa: join(whoosh(500, 6000, 1.0, 0.45), boom(40, 1.0, 0.5), horn(note(-14), 1.2, 0.3), horn(note(-19), 1.0, 0.28).map((v) => ({ ...v, delay: 0.5 }))),
  // ---- the Pressworks: Oskel of the Pressworks
  /** Downstroke winds up (4 s fuse; this runs 2.6 s so it stays under 3 s): the press head rises on a hydraulic hiss, its ratchet clanks speed up, and a gold ping says "stand under it". */
  downstrokeWarn: join(
    [{ wave: 'noise', f: 0, dur: 2.6, vol: 0.26, a: 2.1, curve: 0.7, lp: 1500, lp2: 7000, hp: 600 }],
    [{ wave: 'saw', f: 110, f2: 220, dur: 2.6, vol: 0.12, a: 1.9, curve: 0.8, lp: 1800 }],
    ...[0, 0.6, 1.1, 1.5, 1.8, 2.05, 2.25, 2.4].map((d, k) => clang(700 + k * 40, 0.22 + k * 0.015, 0.18).map((v) => ({ ...v, delay: d }))),
    chime(E6, 0.05, 0.26, 0.5), chime(E6, 2.45, 0.3, 0.45),
  ),
  /** Rivets (every 9 s, keep it light): a short rivet-gun burst, rising. */
  rivetsWarn: join(...[0, 0.07, 0.14, 0.21].map((d, k) => [
    { wave: 'square' as const, f: 1500 + k * 180, dur: 0.04, delay: d, vol: 0.15, lp: 6000, curve: 3 },
    { wave: 'noise' as const, f: 0, dur: 0.035, delay: d, vol: 0.2, lp: 8000, hp: 2500, curve: 3 },
  ])),
  /** Stamp winds up (2 s) on the tank: a flywheel spins up under a tightening whine. */
  stampWarn: [
    { wave: 'saw', f: 55, f2: 140, dur: 1.9, vol: 0.22, a: 1.6, curve: 0.7, lp: 700, lp2: 1800, trem: [6, 0.5] },
    // The whine and the hiss carry it on a phone; the flywheel's weight is felt more than heard there.
    { wave: 'saw', f: 440, f2: 880, dur: 1.9, vol: 0.13, a: 1.5, curve: 0.8, lp: 3500 },
    { wave: 'noise', f: 0, dur: 1.9, vol: 0.2, a: 1.6, curve: 0.8, lp: 4000, hp: 1000, trem: [12, 0.6] },
  ],
  /** Stamp lands: the die comes down, a heavy iron clang and a thud. */
  stamp: join(clang(240, 0.55, 0.9), boom(45, 0.8, 0.7), [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.05, vol: 0.18, lp: 5000, lp2: 1500, hp: 800 }]),
  /** Oskel's phase 2: the works' steam whistle shrieks two tones over a press slam. */
  phaseOskel: join(
    boom(42, 0.9, 0.55),
    [{ wave: 'square', f: note(14), dur: 0.9, delay: 0.15, vol: 0.08, a: 0.06, lp: 4000, vib: [7, 0.01] }, { wave: 'square', f: note(17), dur: 0.9, delay: 0.15, vol: 0.07, a: 0.06, lp: 4000, vib: [6.3, 0.01] }],
    whoosh(2500, 9000, 1.0, 0.18).map((v) => ({ ...v, delay: 0.15 })),
    horn(note(-17), 1.0, 0.24).map((v) => ({ ...v, delay: 0.6 })),
  ),
  // Verb-set procs (sim/content/sets.ts). Short and mid-loud: they reward a habit, so they repeat often.
  /** Wrackrider: Planted. Two stakes knock into wet timber. */
  planted: join(
    [{ wave: 'sine', f: 240, f2: 150, dur: 0.12, vol: 0.2, curve: 3 }, { wave: 'noise', f: 0, dur: 0.03, vol: 0.22, lp: 4000, hp: 600 }],
    [{ wave: 'sine', f: 300, f2: 180, dur: 0.1, delay: 0.07, vol: 0.16, curve: 3 }, { wave: 'noise', f: 0, dur: 0.025, delay: 0.07, vol: 0.18, lp: 4500, hp: 700 }],
  ),
  /** Tidewalker: the 30% surge is ready. A quick rising swell of water. */
  surgeReady: join(whoosh(700, 5000, 0.28, 0.18), [{ wave: 'sine', f: E5, f2: A5, dur: 0.22, vol: 0.1, a: 0.04, curve: 2 }]),
  /** Kilnstopper: an interrupt sharpens you. A whetstone scrape that rings. */
  sharpen: join([{ wave: 'noise', f: 0, dur: 0.14, vol: 0.16, lp: 9000, hp: 3000, curve: 2 }], clang(1900, 0.18, 0.3).map((v) => ({ ...v, delay: 0.08 }))),
  /** Glarewarden: stepped out of a marked attack in time. A light sidestep and a teal ping. */
  dodged: join(whoosh(4500, 1400, 0.16, 0.16), chime(E6, 0.05, 0.14, 0.3)),
  /** Kinbound (2): Covered. A soft warm shimmer closes round you, like a cloak drawn tight. */
  covered: join(whoosh(1200, 3800, 0.22, 0.12), [{ wave: 'tri', f: A5, f2: E6, dur: 0.25, vol: 0.09, a: 0.05, curve: 2 }, { wave: 'sine', f: E5, dur: 0.3, vol: 0.07, a: 0.06, curve: 2 }]),
  /** Kinbound (3): Bonded. Two notes a fifth apart ring together, then a bright glint. */
  bonded: join(chime(D5 * 2, 0, 0.14, 0.4), chime(A5 * 2, 0.06, 0.13, 0.4), [{ wave: 'saw', f: 880, f2: 1320, dur: 0.12, delay: 0.1, vol: 0.05, lp: 4000, curve: 2 }]),
  /** Relayer: Relayed. A quick handoff, two bright notes passing upward like a baton. */
  relayed: join(whoosh(2000, 6500, 0.16, 0.12), chime(A5, 0.02, 0.14, 0.3), chime(E6, 0.1, 0.15, 0.4)),
  /** Crawsplitter (3): Freed. Lands just after the Craw's break: a link snapping loose and two notes leaping up. */
  freed: join(
    [{ wave: 'noise', f: 0, dur: 0.05, delay: 0.35, vol: 0.16, lp: 9000, hp: 2500, curve: 3 }],
    clang(1500, 0.14, 0.2).map((v) => ({ ...v, delay: 0.35 })),
    chime(D5 * 2, 0.42, 0.15, 0.35), chime(A5 * 2, 0.52, 0.16, 0.45),
  ),
  /** Handover (3): you passed the Decree and your hands are free to strike (+damage while Spent). A seal let go, then a bright rising pair. */
  handedOver: join(
    // It waits 0.3 s for the pass's own handoff (decreePass) on the same tick.
    whoosh(2500, 7000, 0.14, 0.12).map((v) => ({ ...v, delay: 0.3 })),
    chime(G5, 0.35, 0.14, 0.3), chime(D5 * 2, 0.43, 0.15, 0.4),
    [{ wave: 'saw', f: 660, f2: 990, dur: 0.12, delay: 0.43, vol: 0.05, lp: 4000, curve: 2 }],
  ),
  /** Platewalker (2): you slipped round behind the Colossus. A soft stone knock and a small rising glint, "in the gap". */
  behindPlate: join(
    [{ wave: 'tri', f: 260, f2: 380, dur: 0.1, vol: 0.18, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.04, vol: 0.12, lp: 4000, hp: 800, curve: 3 }],
    chime(E5 * 2, 0.08, 0.12, 0.3),
  ),
  /** Hearthkeeper: Warmth reaches 5. A low fire swells and two warm notes settle. */
  warmthFull: join(
    [{ wave: 'noise', f: 0, dur: 0.45, vol: 0.18, a: 0.15, lp: 2200, hp: 400, trem: [18, 0.5] }],
    chime(C5, 0.1, 0.16, 0.5), chime(G5, 0.22, 0.14, 0.5),
  ),

  // ---- the raid: Grandmother Slag
  ladleWarn: [
    { wave: 'sine', f: 180, f2: 90, dur: 1.0, vol: 0.15, a: 0.3, vib: [9, 0.05] },
    { wave: 'tri', f: 540, f2: 270, dur: 1.0, vol: 0.15, a: 0.3, vib: [9, 0.05] },
    { wave: 'noise', f: 0, dur: 1.0, vol: 0.3, a: 0.5, lp: 900, lp2: 4000, trem: [9, 0.6] },
    // The ladle's iron creaks as it tips: a rising, bright edge that carries over a raid's hits on a phone.
    { wave: 'saw', f: 620, f2: 1050, dur: 0.95, vol: 0.14, a: 0.25, lp: 3800, vib: [9, 0.04] },
  ],
  /** Ladle Pour lands: a heavy molten glug and splash. */
  ladle: join(boom(50, 0.8, 0.6), [
    { wave: 'sine', f: 140, f2: 360, dur: 0.15, delay: 0.05, vol: 0.25 },
    { wave: 'sine', f: 120, f2: 300, dur: 0.15, delay: 0.25, vol: 0.2 },
    { wave: 'noise', f: 0, dur: 0.5, delay: 0.05, vol: 0.25, lp: 2500, lp2: 600 },
  ]),
  /** The Pour winds up (1.6 s): the crucible tips, a deepening molten roar with a rising hiss. */
  pourWarn: [
    { wave: 'saw', f: 220, f2: 110, dur: 1.5, vol: 0.14, a: 0.6, lp: 1600, vib: [7, 0.04] },
    { wave: 'noise', f: 0, dur: 1.5, vol: 0.3, a: 1.2, curve: 0.6, lp: 1200, lp2: 5000, hp: 400 },
    { wave: 'tri', f: note(-2), f2: note(5), dur: 1.5, vol: 0.12, a: 0.8, curve: 0.8 },
  ],
  /** Crucible Vents: two soak circles. A bright two-bell call that says "stand here". */
  soakCall: join(chime(note(10), 0, 0.3, 0.45), chime(note(15), 0.18, 0.3, 0.45), chime(note(10), 0.5, 0.26, 0.45), chime(note(15), 0.68, 0.3, 0.7), [
    { wave: 'noise', f: 0, dur: 0.9, vol: 0.12, a: 0.3, lp: 3000, hp: 800, trem: [6, 0.5] },
  ]),
  /** Last Ember (a 5 s hard enrage): a low drone climbing a fifth under a racing pulse. */
  lastEmberWarn: join(
    [{ wave: 'saw', f: note(-26), f2: note(-19), dur: 2.6, vol: 0.2, a: 0.5, lp: 1200, lp2: 2400, vib: [5, 0.02] },
     { wave: 'square', f: note(-14), f2: note(-7), dur: 2.6, vol: 0.14, a: 1.0, lp: 3000 },
     { wave: 'saw', f: note(-2), f2: note(5), dur: 2.6, vol: 0.08, a: 1.4, lp: 3500 }],
    ...[0, 0.55, 1.0, 1.4, 1.75, 2.05, 2.3].map((d) => boom(70, 0.2, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
  ),
  /** Last Ember goes off: everything burns. */
  lastEmber: join(boom(40, 1.6, 0.7), whoosh(200, 6000, 1.4, 0.5), horn(note(-21), 1.4, 0.3)),
  calledOut: join(horn(note(-16), 0.6, 0.3), chime(E5, 0.1, 0.2, 0.4)),
  /** Phase 2, The Pour: brass rises as the pit floods. */
  phaseRaid2: join(horn(note(-21), 1.6, 0.4), horn(note(-14), 1.4, 0.3).map((v) => ({ ...v, delay: 0.3 })),
    [{ wave: 'noise', f: 0, dur: 1.6, vol: 0.3, a: 0.6, lp: 300, lp2: 2500, trem: [7, 0.5] }], boom(40, 0.8, 0.5)),
  /** Phase 3, Last Ember: a bell, then a drum roll into double time. */
  phaseRaid3: join(clang(note(-9), 0.5, 1.4), ...[0.3, 0.42, 0.54, 0.62, 0.7, 0.76, 0.82].map((d) => boom(70, 0.18, 0.35).map((v) => ({ ...v, delay: d }))),
    horn(note(-14), 1.2, 0.3).map((v) => ({ ...v, delay: 0.85 }))),

  // ---- burnout (every fight ends: a 30 s warning, then the fire drains everyone)
  /** 30 s left: a rising heat alarm over a building sizzle. */
  burnoutWarn: [
    { wave: 'noise', f: 0, dur: 1.4, vol: 0.25, a: 1.0, curve: 0.7, lp: 1500, lp2: 7000, hp: 600 },
    { wave: 'square', f: note(7), dur: 0.14, vol: 0.13, lp: 4000, curve: 1 },
    { wave: 'square', f: note(10), dur: 0.14, delay: 0.3, vol: 0.14, lp: 4000, curve: 1 },
    { wave: 'square', f: note(14), dur: 0.14, delay: 0.6, vol: 0.15, lp: 4000, curve: 1 },
    { wave: 'square', f: note(19), dur: 0.35, delay: 0.9, vol: 0.17, lp: 4000, curve: 1.5 },
  ],
  /** The fire takes hold: a roaring ignition. */
  burnout: join(whoosh(300, 5000, 0.9, 0.45), boom(55, 0.9, 0.5), [
    { wave: 'saw', f: 110, f2: 220, dur: 0.9, vol: 0.15, a: 0.3, lp: 1500, vib: [11, 0.04] },
  ]),

  // ---- co-op
  /** G4: the party's tank or healer went down: the ally-down fall over a low alarm horn, because the fight just changed. */
  roleDown: join(
    [{ wave: 'tri', f: A5, f2: note(5), dur: 0.25, vol: 0.3, curve: 1.5 },
     { wave: 'tri', f: note(5), f2: note(0), dur: 0.4, delay: 0.22, vol: 0.3, curve: 1.5 }],
    horn(note(-14), 0.5, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.15 })),
    horn(note(-15), 0.6, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.55 })),
  ),
  allyDown: [
    { wave: 'tri', f: A5, f2: note(5), dur: 0.25, vol: 0.3, curve: 1.5 },
    { wave: 'tri', f: note(5), f2: note(0), dur: 0.4, delay: 0.22, vol: 0.3, curve: 1.5 },
    { wave: 'noise', f: 0, dur: 0.15, delay: 0.22, vol: 0.2, lp: 1500 },
    // A square edge on the same two-step fall: triangles carry little above 1 kHz on a phone.
    { wave: 'square', f: A5, f2: note(5), dur: 0.25, vol: 0.09, lp: 3200, curve: 1.5 },
    { wave: 'square', f: note(5), f2: note(0), dur: 0.4, delay: 0.22, vol: 0.09, lp: 3200, curve: 1.5 },
  ],
  selfDown: join(boom(50, 0.8, 0.6), [
    { wave: 'tri', f: note(0), f2: note(-12), dur: 0.9, vol: 0.3, a: 0.02, curve: 1.2 },
    // The same fall as a filtered saw, so the phone speaker carries it over a busy fight.
    { wave: 'saw', f: note(12), f2: note(0), dur: 0.7, vol: 0.18, a: 0.01, lp: 3000, lp2: 1200, curve: 1.5 },
  ]),
  allyUp: join(chime(G5, 0, 0.2, 0.5), chime(C6, 0.09, 0.22, 0.7)),
  matchFound: join(chime(C5, 0, 0.25, 0.4), chime(G5, 0.09, 0.25, 0.4), chime(C6, 0.18, 0.3, 0.9), whoosh(800, 7000, 0.4, 0.12)),
  partyJoin: join(chime(E5, 0, 0.22, 0.4), chime(A5, 0.08, 0.22, 0.6)),
  partyLeave: join(chime(A5, 0, 0.18, 0.4), chime(E5, 0.08, 0.18, 0.5)),

  // ---- interface
  click: [{ wave: 'tri', f: 1100, f2: 900, dur: 0.035, vol: 0.12, curve: 3 }],
  /** Picking one of a set (class, dungeon, tier): a bright, short double tick. */
  select: [
    { wave: 'tri', f: 1320, dur: 0.03, vol: 0.12, curve: 3 },
    { wave: 'sine', f: 1980, dur: 0.06, delay: 0.025, vol: 0.1, curve: 3 },
  ],
  /** Delve / Delve again: a confident rising pair with a breath of air. */
  confirm: join(chime(G5, 0, 0.18, 0.25), chime(D5 * 2, 0.07, 0.2, 0.4), whoosh(1200, 6000, 0.25, 0.08)),
  /** Back, close, main menu: the same pair, falling and softer. */
  back: [
    { wave: 'tri', f: 990, dur: 0.04, vol: 0.1, curve: 2 },
    { wave: 'tri', f: 740, dur: 0.07, delay: 0.04, vol: 0.09, curve: 3 },
  ],
  /** Opening a panel (bags, pause): a soft upward swell. */
  open: [{ wave: 'sine', f: 600, f2: 1100, dur: 0.12, vol: 0.12, a: 0.03 }, { wave: 'noise', f: 0, dur: 0.1, vol: 0.05, lp: 5000, hp: 1500 }],

  // ---- variety (Phase 11, V6): new foes, hazards and the Kiln Mother's Kiln Draw
  /** Ember Spitter lob: a wet cough and a rising arc of hiss, so you look up before it lands. */
  spitLob: join(
    [{ wave: 'noise', f: 0, dur: 0.06, vol: 0.3, lp: 2600, hp: 500, curve: 3 },
     { wave: 'sine', f: 420, f2: 900, dur: 0.35, delay: 0.04, vol: 0.12, curve: 1.6 }],
    whoosh(1800, 5200, 0.4, 0.12),
  ),
  /** The lob lands: a soft splat, then the fire circle catching. */
  spitLand: join(
    [{ wave: 'noise', f: 0, dur: 0.12, vol: 0.32, lp: 3000, lp2: 800, hp: 350, curve: 2.5 },
     { wave: 'sine', f: 300, f2: 160, dur: 0.12, vol: 0.18, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.45, delay: 0.08, vol: 0.16, a: 0.08, lp: 7000, lp2: 2500, hp: 1500, curve: 1.6 }],
  ),
  /** A Charger lines up: a rising scrape and snort, the dodge warning. */
  chargeWindup: join(
    [{ wave: 'saw', f: 160, f2: 420, dur: 0.55, vol: 0.16, a: 0.2, lp: 1800, lp2: 3200, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 0.5, vol: 0.14, a: 0.25, lp: 2500, lp2: 6000, hp: 900, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 0.08, delay: 0.5, vol: 0.3, lp: 4000, hp: 700, curve: 3 }],
  ),
  /** Phase 16 U2: the Ashwall winds up its Shield Bash (a cone off its front, ASHWALL.bashCast 0.8 s): iron scraping on
   *  stone as the shield draws back, and a short rising grunt of effort. Ends before the bash lands. */
  bashWarn: join(
    [{ wave: 'noise', f: 0, dur: 0.5, vol: 0.2, a: 0.15, lp: 3000, lp2: 6500, hp: 800, curve: 1.3, trem: [30, 0.5] },
     { wave: 'saw', f: 110, f2: 190, dur: 0.45, vol: 0.12, a: 0.1, lp: 900, lp2: 1600, curve: 1.2 }],
    clang(note(-7), 0.16, 0.25).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.45 })),
  ),
  /** Phase 16 U2: the Ballast winds up Anchor Slam (a ring round it, BALLAST.slamCast 0.9 s): its chain draws taut with
   *  a rising rattle over a deep strain, and a bright ring of iron at the top. Ends before the slam lands. */
  anchorWarn: join(
    ...[0, 0.1, 0.19, 0.27, 0.34, 0.4, 0.46, 0.51, 0.56].map((d, k) => clang(1500 + k * 90, 0.09 + k * 0.012, 0.08).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
    [{ wave: 'saw', f: 75, f2: 150, dur: 0.65, vol: 0.14, a: 0.25, lp: 700, lp2: 1500, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 0.55, vol: 0.1, a: 0.3, lp: 2500, lp2: 5000, hp: 1200, curve: 1.3 }],
    clang(note(-5), 0.2, 0.2).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.62 })),
  ),
  /** The Ballast drops anchor (stops and plants, hits now glance): a short run of chain paying out, then a heavy thunk. */
  anchorDrop: join(
    ...[0, 0.04, 0.08, 0.115, 0.15].map((d, k) => clang(1700 - k * 120, 0.06, 0.06).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
    [{ wave: 'sine', f: 130, f2: 55, dur: 0.2, delay: 0.19, vol: 0.2 },
     { wave: 'noise', f: 0, dur: 0.1, delay: 0.19, vol: 0.24, lp: 2400, hp: 500, curve: 3 },
     { wave: 'tri', f: 420, f2: 260, dur: 0.12, delay: 0.19, vol: 0.2, curve: 3 }],
  ),
  /** The Ballast weighs anchor (walks again, hits land in full): the chain hauled in, a few slow ratchet clicks rising. */
  anchorWeigh: join(
    ...[0, 0.11, 0.21, 0.3].map((d, k) => clang(1200 + k * 160, 0.07, 0.07).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
    [{ wave: 'noise', f: 0, dur: 0.35, vol: 0.07, a: 0.05, lp: 3000, lp2: 5000, hp: 900, curve: 1.5 }],
  ),
  /** Phase 16 U2: the Lampeye's gaze builds (Enemy.aux toward LAMPEYE.full 6 s) while it can see your hero. Each whole
   *  second plays the next step of a rising glassy hum (gazeCues), so the climb itself says "get behind a pillar". */
  gaze1: gazeTone(1), gaze2: gazeTone(2), gaze3: gazeTone(3), gaze4: gazeTone(4), gaze5: gazeTone(5),
  /** Its gaze is full: Searing Look (LAMPEYE.lookCast 1 s, can't be interrupted). The hum flares into a bright,
   *  rising searing hiss; a hero it can still see when it ends is burned. Ends before the cast does. */
  searingWarn: join(
    [{ wave: 'saw', f: note(17), f2: note(24), dur: 0.8, vol: 0.12, a: 0.1, lp: 2500, lp2: 7000, curve: 1.1, vib: [9, 0.01] },
     { wave: 'sine', f: note(29), f2: note(31), dur: 0.8, vol: 0.12, a: 0.05, curve: 1.1, vib: [7, 0.012] },
     { wave: 'noise', f: 0, dur: 0.75, vol: 0.16, a: 0.45, lp: 9000, hp: 3000, curve: 1.2 }],
    chime(note(24), 0.78, 0.14, 0.15),
  ),
  /** Phase 16 U2: the Dimhorn's Dark Call (DIMHORN.callCast 2 s, can't be interrupted; drag it into a coal's light to
   *  silence it): a hollow horn far off in the dark, two falling notes, each answered by a fainter echo off the ice.
   *  Unlike the war horn of reinforceWarn it falls, and it's colder. Ends before the cast does. */
  dimhornCall: join(
    horn(note(-12), 0.85, 0.42).map((v) => ({ ...v, a: 0.22 })),
    horn(note(-17), 0.8, 0.4).map((v) => ({ ...v, a: 0.18, delay: (v.delay ?? 0) + 0.8 })),
    horn(note(-12), 0.5, 0.09).map((v) => ({ ...v, a: 0.15, delay: (v.delay ?? 0) + 0.38 })),
    horn(note(-17), 0.5, 0.08).map((v) => ({ ...v, a: 0.15, delay: (v.delay ?? 0) + 1.2 })),
    [{ wave: 'noise', f: 0, dur: 1.5, vol: 0.05, a: 0.6, lp: 9000, hp: 4500, curve: 1.2 }],
  ),
  /** The Dimhorn is silenced (in a coal's light as its call ends, castDone 'darkCallLost'): the horn starts and chokes
   *  off, a short strangled note and a muffled gulp. Good news, so ordinary. */
  dimhornSilenced: join(
    [{ wave: 'saw', f: note(-12), f2: note(-15), dur: 0.2, vol: 0.18, a: 0.03, lp: 1800, lp2: 500, curve: 3 },
     { wave: 'sine', f: note(0), f2: note(-6), dur: 0.16, vol: 0.1, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.08, delay: 0.17, vol: 0.14, lp: 1200, hp: 350, curve: 3 }],
  ),
  /** Phase 16 U2: the Conchblower raises its shell (Conch Call, CONCH.cast 1.8 s, can be interrupted): a deep, breathy
   *  shell note that bends up into pitch and buzzes, with the sea's hiss behind it. Kick it before it ends, or the Ebb
   *  comes sooner. Ends before the cast does. */
  conchWarn: join(
    [{ wave: 'saw', f: note(-19), f2: note(-17), dur: 1.35, vol: 0.28, a: 0.25, lp: 900, lp2: 2400, curve: 1.1, vib: [4.5, 0.008] },
     { wave: 'square', f: note(-5), f2: note(-5) * 1.004, dur: 1.2, delay: 0.1, vol: 0.1, a: 0.3, lp: 2600, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 1.3, vol: 0.09, a: 0.2, lp: 3500, hp: 900, curve: 1.2, trem: [7, 0.4] }],
  ),
  /** The blast lands (castDone 'conchBlown': the next Ebb comes sooner, or the one running holds longer): a low swell of
   *  water rising and drawing back. */
  conchSwell: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.24, a: 0.45, lp: 900, lp2: 3500, hp: 380, curve: 1.3 },
     { wave: 'sine', f: 70, f2: 95, dur: 1.0, vol: 0.12, a: 0.4, curve: 1.4 },
     { wave: 'tri', f: note(-17), f2: note(-19), dur: 0.7, delay: 0.25, vol: 0.06, a: 0.2, lp: 1500, curve: 1.5 }],
  ),
  // ---- Halls (Phase 18): a delve you walk through (sim/halls.ts). Plan: /mnt/project-files/horders/sound/halls-sound-plan.md ----
  /** A sleeping pack wakes (hallsWake): a short rising snarl and a stamp, the fight starts now. */
  packWake: join(
    [{ wave: 'saw', f: 150, f2: 300, dur: 0.34, vol: 0.3, a: 0.03, lp: 1800, lp2: 4200, curve: 1.3, vib: [26, 0.05] },
     { wave: 'saw', f: 225, f2: 450, dur: 0.3, vol: 0.12, a: 0.03, lp: 2600, curve: 1.4, vib: [31, 0.05] },
     { wave: 'noise', f: 0, dur: 0.3, vol: 0.22, a: 0.03, lp: 4500, hp: 900, curve: 1.6, trem: [24, 0.5] }],
    [{ wave: 'sine', f: 120, f2: 60, dur: 0.14, delay: 0.3, vol: 0.26 },
     { wave: 'noise', f: 0, dur: 0.07, delay: 0.3, vol: 0.2, lp: 2200, hp: 400, curve: 3 }],
  ),
  /** A second pack wakes while one is already awake (you pulled two): the same snarl, with a sharp alarm tick on top. */
  packWakeExtra: join(
    [{ wave: 'saw', f: 150, f2: 300, dur: 0.34, vol: 0.3, a: 0.03, lp: 1800, lp2: 4200, curve: 1.3, vib: [26, 0.05] },
     { wave: 'saw', f: 225, f2: 450, dur: 0.3, vol: 0.12, a: 0.03, lp: 2600, curve: 1.4, vib: [31, 0.05] },
     { wave: 'noise', f: 0, dur: 0.3, vol: 0.22, a: 0.03, lp: 4500, hp: 900, curve: 1.6, trem: [24, 0.5] }],
    ...[0, 0.11].map((d) => [{ wave: 'square' as const, f: note(19), dur: 0.06, delay: d, vol: 0.12, lp: 5000, curve: 2.5 }]),
    [{ wave: 'sine', f: 120, f2: 60, dur: 0.14, delay: 0.3, vol: 0.26 }],
  ),
  /** The boss door closes behind you (hallsDoor, the fade into the boss arena): stone and iron slam, a long rumble. */
  doorSeal: join(
    boom(48, 1.1, 0.55),
    clang(note(-14), 0.3, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.18, vol: 0.26, lp: 2600, hp: 300, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.9, delay: 0.12, vol: 0.08, a: 0.1, lp: 900, hp: 150, curve: 1.5 }],
  ),
  /** Catch breath starts (World.hallsResting: nothing awake for a few seconds, hp and resource come back): a slow, soft
   *  out-breath and a warm low chime. Quiet, never over the fight that just ended. */
  catchBreath: join(
    [{ wave: 'noise', f: 0, dur: 0.9, vol: 0.07, a: 0.35, lp: 2400, lp2: 900, hp: 400, curve: 1.6 }],
    chime(C5, 0.25, 0.1, 0.9),
    chime(G5, 0.4, 0.06, 0.8),
  ),
  /** A room starts to seal (hallsGrateWarn, the same moment a pack in it wakes): ember grates in the doorways glow red for
   *  1.0 s, then drop. A hot hiss and a rattle of iron swell under the wake snarl and peak as the bars fall. */
  grateWarn: [
    { wave: 'noise', f: 0, dur: 1.0, delay: 0.05, vol: 0.13, a: 0.85, lp: 1800, lp2: 6000, hp: 1100, curve: 3 },
    { wave: 'square', f: note(-2), dur: 0.85, delay: 0.15, vol: 0.05, a: 0.65, lp: 2400, curve: 2.5, trem: [17, 0.9] },
    { wave: 'saw', f: note(-14), f2: note(-9), dur: 0.9, delay: 0.1, vol: 0.06, a: 0.75, lp: 1400, curve: 3 },
  ],
  /** The grates drop (hallsGrateDrop): iron bars slam into the floor of every doorway. The room is locked until it clears. */
  grateDrop: join(
    clang(note(-9), 0.36, 0.55),
    clang(note(-4) * 1.03, 0.2, 0.4),
    [{ wave: 'sine', f: 110, f2: 55, dur: 0.18, vol: 0.3 },
     { wave: 'noise', f: 0, dur: 0.12, vol: 0.28, lp: 3600, hp: 350, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.08, delay: 0.07, vol: 0.12, lp: 3000, hp: 600, curve: 3 }],
  ),
  /** The room clears and the grates sink (hallsGrateLift): a grinding scrape of iron going down and a light, open clink. */
  grateLift: join(
    [{ wave: 'saw', f: note(-2), f2: note(-11), dur: 0.55, vol: 0.14, a: 0.06, lp: 2600, curve: 1.6, trem: [23, 0.6] },
     { wave: 'noise', f: 0, dur: 0.55, vol: 0.2, a: 0.06, lp: 4500, lp2: 1800, hp: 900, curve: 1.6, trem: [23, 0.5] },
     { wave: 'sine', f: 140, f2: 70, dur: 0.12, delay: 0.5, vol: 0.2 }],
    clang(E5, 0.14, 0.4).map((v) => ({ ...v, delay: 0.52 })),
  ),
  /** A hit glances off the Ashwall's shield (its front, or a foe sheltered behind it): a dull, damped thunk with no ring,
   *  so "that did little" is heard without looking. Takes the place of the hit sound. */
  glance: [
    { wave: 'tri', f: 210, f2: 150, dur: 0.07, vol: 0.2, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.14, lp: 1800, hp: 400, curve: 3 },
  ],
  /** The Charger dashes: a fast thudding rush past you. */
  chargeDash: join(
    whoosh(800, 7000, 0.35, 0.3),
    ...[0, 0.08, 0.16].map((d) => [{ wave: 'sine' as const, f: 180, f2: 90, dur: 0.07, delay: d, vol: 0.2, curve: 2 },
      { wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.2, lp: 3000, hp: 500, curve: 3 }]),
  ),
  /** A lava channel flares: a bubbling surge that rises and spits. */
  lavaFlare: join(
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.22, a: 0.2, lp: 1200, lp2: 4500, hp: 350, curve: 1.4 }],
    ...[0.1, 0.22, 0.31, 0.45].map((d, k) => [{ wave: 'sine' as const, f: 380 + k * 80, f2: 800 + k * 90, dur: 0.05, delay: d, vol: 0.1, curve: 2 }]),
  ),
  /** A Rift spits out Ashlings (every 3 s): a small hollow pop, kept quiet so it never crowds the fight. */
  riftSpit: [
    { wave: 'sine', f: 520, f2: 260, dur: 0.12, vol: 0.12, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.08, vol: 0.12, lp: 3000, hp: 600, curve: 3 },
  ],
  /** A Kiln vent's warning circle goes up: a rising rumble-hiss that lands as lavaFlare 1.2 s later. */
  kilnVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.2, a: 0.9, lp: 700, lp2: 4000, hp: 350, curve: 0.8 },
     { wave: 'saw', f: 140, f2: 280, dur: 1.1, vol: 0.1, a: 0.8, lp: 1400, curve: 0.8 }],
  ),
  /** Standing in lava: a short hot sizzle, repeated while a hero is inside. */
  /** The Brimming (Grandmother Slag's second version, phase 2): the pit fills with slag, a deep rising churn with
   *  bubbles popping up through it, and three islands crack up out of it. */
  brimWarn: join(
    [{ wave: 'saw', f: 50, f2: 110, dur: 1.6, vol: 0.2, a: 1.2, lp: 600, lp2: 1600, curve: 0.8, trem: [5, 0.4] },
     { wave: 'noise', f: 0, dur: 1.6, vol: 0.16, a: 1.2, lp: 1500, lp2: 5000, hp: 500, curve: 0.8 }],
    ...[0.2, 0.45, 0.62, 0.8, 0.95, 1.08, 1.2].map((d, k) => [{ wave: 'sine' as const, f: 500 + k * 70, f2: 1100 + k * 90, dur: 0.05, delay: d, vol: 0.12, curve: 2 }]),
    clang(196, 0.18, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 1.25 })),
  ),
  /** The Overflow (Grandmother Slag's third version, phase 2): the pit is about to flood in from the rim. A deep molten swell
   *  that builds from the edges, and a two-note horn that rises "come in to her". Ends before it rises (OVERFLOW.warn 2.5 s). */
  overflowWarn: join(
    [{ wave: 'saw', f: 45, f2: 90, dur: 2.2, vol: 0.2, a: 1.6, lp: 500, lp2: 1400, curve: 0.7, trem: [3, 0.4] },
     { wave: 'noise', f: 0, dur: 2.2, vol: 0.18, a: 1.7, lp: 1200, lp2: 5000, hp: 400, curve: 0.7, trem: [3, 0.4] }],
    horn(note(-7), 0.5, 0.34).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.7 })),
    horn(note(0), 0.8, 0.36).map((v) => ({ ...v, delay: (v.delay ?? 0) + 1.25 })),
    // Slag bubbling up through it, quickening: the phone band carries the warning under a busy raid.
    ...[0.3, 0.6, 0.85, 1.05, 1.25, 1.4, 1.55, 1.7, 1.82, 1.94].map((d, k) => [{ wave: 'sine' as const, f: 600 + k * 60, f2: 1300 + k * 80, dur: 0.05, delay: d, vol: 0.12, curve: 2 }]),
  ),
  /** The Overflow rises: molten slag pours over the rim and burns anyone far out. A heavy crash with a long sizzle. */
  overflowRise: join(
    boom(55, 0.6, 0.55),
    [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.3, a: 0.04, lp: 9000, lp2: 3000, hp: 1500, curve: 1.2, trem: [14, 0.4] },
     { wave: 'saw', f: 120, f2: 70, dur: 0.8, vol: 0.1, a: 0.05, lp: 1200, curve: 1.4 },
     // A bright hiss as it meets the stone, for phone speakers.
     { wave: 'noise', f: 0, dur: 0.5, vol: 0.18, a: 0.02, lp: 10000, hp: 3500, curve: 1.6, trem: [22, 0.5] }],
  ),
  /** The Overflow ebbs: the slag drains back into the pit. A falling hiss and a sinking tone (safe to spread again). */
  overflowEbb: [
    { wave: 'noise', f: 0, dur: 0.9, vol: 0.18, a: 0.1, lp: 6000, lp2: 1200, hp: 600, curve: 1.2 },
    { wave: 'sine', f: 700, f2: 300, dur: 0.8, vol: 0.08, a: 0.08, curve: 1.3 },
  ],
  /** Phase 15 Y3: Old Vorhulm's Inhale (the Hoard, phase 3). The warning (INHALE.warn, 1.5 s): a deep throat rumble as his
   *  jaw opens, three quick snuffs, and two rising horn calls that say walk away now. */
  inhaleWarn: join(
    [{ wave: 'saw', f: 48, f2: 62, dur: 1.3, vol: 0.2, a: 0.3, lp: 420, lp2: 900, curve: 1.0, trem: [7, 0.5] },
     { wave: 'noise', f: 0, dur: 1.3, vol: 0.12, a: 0.4, lp: 700, lp2: 1600, hp: 200, curve: 1.0, trem: [7, 0.5] }],
    ...[0.15, 0.32, 0.49].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.2, a: 0.03, lp: 5000, lp2: 2500, hp: 900, curve: 1.6 }]),
    horn(note(-5), 0.35, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.65 })),
    horn(note(2), 0.5, 0.32).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.95 })),
  ),
  /** He breathes in (INHALE.time, 3 s), pulling every hero toward his mouth: a long rising in-breath, its filter opening as
   *  the pull goes on, with embers rattling in his throat. Ends before the all-clear. */
  inhaleDraw: join(
    [{ wave: 'noise', f: 0, dur: 2.9, vol: 0.3, a: 2.2, lp: 500, lp2: 4500, hp: 300, curve: 0.6, trem: [5, 0.25] },
     { wave: 'saw', f: 55, f2: 82, dur: 2.9, vol: 0.14, a: 2.0, lp: 700, lp2: 1800, curve: 0.6 },
     { wave: 'sine', f: 330, f2: 660, dur: 2.9, vol: 0.07, a: 2.2, curve: 0.6, vib: [4, 0.01] }],
    ...[0.4, 0.9, 1.3, 1.65, 1.95, 2.2, 2.45, 2.65].map((d, k) => [{ wave: 'sine' as const, f: 900 + k * 90, f2: 1500 + k * 110, dur: 0.04, delay: d, vol: 0.08, curve: 2 }]),
  ),
  /** The all-clear: his jaw shuts and he breathes out, a falling sigh. */
  inhaleEnd: join(
    clang(180, 0.12, 0.25),
    [{ wave: 'noise', f: 0, dur: 0.8, delay: 0.05, vol: 0.16, a: 0.06, lp: 3000, lp2: 600, hp: 250, curve: 1.3 },
     { wave: 'saw', f: 70, f2: 45, dur: 0.6, delay: 0.05, vol: 0.08, a: 0.05, lp: 500, curve: 1.4 }],
  ),
  /** A cooling island starts to sink (its last BRIM.warn s): a long hiss of slag closing over stone, falling. */
  islandSink: [
    { wave: 'noise', f: 0, dur: 1.3, vol: 0.2, a: 0.15, lp: 8000, lp2: 2500, hp: 1200, curve: 0.9, trem: [7, 0.3] },
    { wave: 'sine', f: 900, f2: 450, dur: 1.0, vol: 0.07, a: 0.1, curve: 1.2 },
  ],
  /** A new island rises: a stone knock and a short steam breath as it breaks the surface. */
  islandRise: join(clang(262, 0.14, 0.3), [{ wave: 'noise', f: 0, dur: 0.3, delay: 0.05, vol: 0.1, a: 0.05, lp: 6000, hp: 1500, curve: 1.6 }]),
  /** The Furnace Regent's Summons (court version, 2.5 s to come before the throne): a herald's two-note brass call,
   *  rising, with a staff struck on stone under it. */
  summonsWarn: join(horn(note(-5), 0.6, 0.4), horn(note(0), 0.9, 0.42).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.55 })),
    clang(147, 0.2, 0.4), clang(147, 0.2, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.55 }))),
  /** The Summons lands: judgement on all who did not come, a gavel-like boom with a court bell. */
  summonsFall: join(boom(50, 0.6, 0.6), clang(233, 0.3, 0.9), chime(note(3), 0.05, 0.12, 0.8)),
  /** The Brimming's Churn (harmless; on the Pour's timer): she stirs the pit, a slow deep bubbling. Ordinary, not a warning. */
  churn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.12, a: 0.3, lp: 1400, hp: 400, curve: 1.2, trem: [4, 0.4] }],
    ...[0.1, 0.35, 0.55, 0.8].map((d, k) => [{ wave: 'sine' as const, f: 300 + k * 50, f2: 600 + k * 60, dur: 0.08, delay: d, vol: 0.1, curve: 2 }]),
  ),
  lavaSizzle: [
    { wave: 'noise', f: 0, dur: 0.3, vol: 0.16, a: 0.03, lp: 9000, lp2: 4000, hp: 2000, curve: 1.6 },
    { wave: 'sine', f: 700, f2: 500, dur: 0.12, vol: 0.06, curve: 2 },
  ],
  /** The Drowned Foundry's vents vent steam, not fire: a rising hiss with a pressure whine as the warning circle goes up. */
  steamVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.2, a: 0.8, lp: 3000, lp2: 9000, hp: 1500, curve: 0.8 },
     { wave: 'sine', f: 700, f2: 1300, dur: 1.1, vol: 0.06, a: 0.8, curve: 0.8, vib: [7, 0.01] }],
  ),
  /** The steam vent bursts: a sharp blast of hiss that thins out. */
  steamBurst: join(
    [{ wave: 'noise', f: 0, dur: 0.05, vol: 0.32, lp: 7000, hp: 900, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.6, vol: 0.24, a: 0.01, lp: 10000, lp2: 3000, hp: 1800, curve: 1.6 }],
    boom(70, 0.25, 0.2),
  ),
  /** The Foundry's vents layout: three steam breaths and a low pipe note. */
  layoutSteam: join(
    ...[0, 0.22, 0.44].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.18, delay: d, vol: 0.2, lp: 9000, lp2: 4000, hp: 1800, curve: 2 }]),
    horn(196, 0.5, 0.22).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.5 })),
  ),
  /** Sealed Vents (Maelra, phase 2+ on seal runs): the steam is about to move. A hiss that builds over 2 s under a rising pipe whistle, so it is heard before the next vent opens (MAELRA_SEAL.warn 2.5 s). */
  steamMoveWarn: join(
    [{ wave: 'noise', f: 0, dur: 2.0, vol: 0.22, a: 1.6, lp: 2500, lp2: 9000, hp: 1400, curve: 0.7 },
     { wave: 'sine', f: 600, f2: 1400, dur: 2.0, vol: 0.07, a: 1.4, curve: 0.7, vib: [6, 0.012] },
     { wave: 'tri', f: 880, f2: 1320, dur: 0.6, delay: 1.4, vol: 0.06, a: 0.3, curve: 1.2 }],
  ),
  /** Sealed Vents: the steam arrives at the new vent. A valve knock, then a full blast of steam that thins out. */
  steamMoveOpen: join(
    clang(330, 0.18, 0.25),
    [{ wave: 'noise', f: 0, dur: 0.06, vol: 0.34, lp: 8000, hp: 900, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.8, vol: 0.26, a: 0.02, lp: 10000, lp2: 2800, hp: 1600, curve: 1.4 }],
    boom(65, 0.3, 0.25),
  ),
  /** Carried Light (the Lensmother, phase 2+ on walk runs): she takes the light with her and every shadow swings round.
   *  Starts 0.45 s in, once the Glare's own warning (glareWarn, 0.32 s; castWarn's 0.4 s before) has finished, so it isn't ducked under it: a glassy sweep that rises and falls, with a bright shimmer on top. */
  lightSwing: join(
    [{ wave: 'noise', f: 0, dur: 0.7, delay: 0.45, vol: 0.22, a: 0.3, lp: 1800, lp2: 7000, hp: 900, curve: 1.3 },
     { wave: 'sine', f: 1200, f2: 2400, dur: 0.35, delay: 0.45, vol: 0.08, a: 0.2, curve: 1 },
     { wave: 'sine', f: 2400, f2: 1600, dur: 0.35, delay: 0.8, vol: 0.08, curve: 1.4 }],
    chime(E6, 0.6, 0.05, 0.4), chime(B5(), 0.75, 0.04, 0.4),
  ),
  /** Creeping Rime (Nhevra, phase 2 on rime runs): the frost rises under her. It waits 1.4 s for her phase sting (phaseIce, priority) to finish,
   *  then a cold swell with frost cracking through it, rising in pitch as the patch spreads. */
  rimeRise: join(
    [{ wave: 'noise', f: 0, dur: 1.0, delay: 1.4, vol: 0.2, a: 0.5, lp: 2500, lp2: 8000, hp: 1200, curve: 1 },
     { wave: 'sine', f: 520, f2: 880, dur: 1.0, delay: 1.4, vol: 0.07, a: 0.5, curve: 1, vib: [5, 0.01] }],
    ...[1.5, 1.62, 1.7, 1.86, 1.95, 2.08, 2.2].map((d, k) => [{ wave: 'tri' as const, f: 3200 + k * 260, dur: 0.03, delay: d, vol: 0.06, curve: 4 }]),
    chime(B5() * 2, 1.9, 0.06, 0.5),
  ),
  /** Standing in the Creeping Rime: a dry crackle of frost underfoot (throttled like lavaSizzle). */
  rimeCrackle: join(
    ...[0, 0.05, 0.13, 0.2].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.14 - k * 0.02, lp: 9000, hp: 2500, curve: 4 }]),
    [{ wave: 'tri', f: 3600, dur: 0.04, delay: 0.08, vol: 0.04, curve: 4 }],
  ),
  /** Sluicetide (Maelra, phase 2+ on tide runs): the current turns. A deep water rush swells and drains, with a bright splash on top for a phone. */
  tideTurn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.3, a: 0.35, lp: 500, lp2: 2600, hp: 350, curve: 1.2 },
     { wave: 'sine', f: 180, f2: 320, dur: 0.9, vol: 0.12, a: 0.3, curve: 1.2, vib: [4, 0.03] },
     { wave: 'noise', f: 0, dur: 0.12, delay: 0.32, vol: 0.22, lp: 8000, hp: 2500, curve: 2.5 }],
    ...[0.38, 0.5, 0.6].map((d, k) => [{ wave: 'sine' as const, f: 900 + k * 260, f2: 1500 + k * 300, dur: 0.05, delay: d, vol: 0.08, curve: 2 }]),
  ),
  /** The Glarewell's vents are cracked skylight lenses: a glassy rising shimmer as the warning circle goes up. */
  lensVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.1, a: 0.8, lp: 9000, hp: 3500, curve: 0.8, trem: [11, 0.5] }],
    ...[0, 0.25, 0.5, 0.75].map((d, k) => [{ wave: 'sine' as const, f: [E6, G6, B5() * 2, E6 * 2][k], dur: 0.35, delay: d, vol: 0.06 + k * 0.02, a: 0.05, curve: 2 }]),
  ),
  /** The lens flares: a bright gold glint and a ring of glass. */
  lensFlare: join(
    [{ wave: 'noise', f: 0, dur: 0.06, vol: 0.28, lp: 12000, hp: 3000, curve: 3 }],
    chime(E6 * 1.5, 0, 0.2, 0.6), chime(B5() * 2, 0.03, 0.14, 0.7),
    boom(80, 0.25, 0.18),
  ),
  /** The Glarewell's vents layout: a rising glass arpeggio as light catches the lenses. */
  layoutLens: join(chime(E6, 0, 0.14, 0.5), chime(G6, 0.12, 0.13, 0.5), chime(B5() * 2, 0.24, 0.13, 0.5), chime(E6 * 2, 0.36, 0.12, 0.8)),
  /** Glintfall wind-up (the Lensmother, glint runs): light gathers in the lenses overhead, a rising glassy swell (1.8 s cast). */
  glintWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.7, vol: 0.14, a: 1.3, lp: 4000, lp2: 11000, hp: 2500, curve: 0.8, trem: [9, 0.4] },
     { wave: 'saw', f: note(7), f2: note(12), dur: 1.7, vol: 0.08, a: 1.2, lp: 3000, curve: 0.8, vib: [6, 0.008] }],
    ...[0.3, 0.7, 1.1, 1.45].map((d, k) => chime([E6, G6, B5() * 2, E6 * 2][k], d, 0.08 + k * 0.03, 0.35)),
  ),
  /** Glintfall lands: shards rain down on every standing pillar at once, one sound for all of them. */
  glintfall: join(
    boom(60, 0.45, 0.4),
    [{ wave: 'noise', f: 0, dur: 0.07, vol: 0.32, lp: 12000, hp: 2500, curve: 3 }],
    ...[0.02, 0.06, 0.11, 0.17, 0.24, 0.32].map((d, k) => chime([E6 * 2, B5() * 2, G6, E6 * 1.5, C6 * 2, E6][k], d, 0.12, 0.3)),
  ),
  /** The Coldmarrow's pillars layout: frosted ice stones, a cold glassy clink pair instead of struck stone. */
  layoutIce: join(
    chime(B5() * 2, 0, 0.16, 0.6), chime(E6, 0.16, 0.14, 0.7),
    [{ wave: 'noise', f: 0, dur: 0.5, vol: 0.06, a: 0.05, lp: 12000, hp: 5000, curve: 1.6 }],
  ),
  /** Emberdrift (Nhevra, drift runs): three embers drift down into the cold, soft falling sparks. */
  emberDriftFall: join(
    ...[0, 0.18, 0.36].map((d, k) => [{ wave: 'sine' as const, f: [G6, E6, C6][k] * 2, f2: [G6, E6, C6][k], dur: 0.4, delay: d, vol: 0.07, a: 0.04, curve: 1.6 },
      { wave: 'noise' as const, f: 0, dur: 0.25, delay: d, vol: 0.05, lp: 9000, hp: 3000, curve: 2 }]),
  ),
  /** An ember picked up in the Coldmarrow: a warm bloom as your coal brightens. */
  emberPickUp: join(
    [{ wave: 'noise', f: 0, dur: 0.35, vol: 0.14, a: 0.05, lp: 2500, lp2: 6000, hp: 400, curve: 1.6 },
     { wave: 'sine', f: 330, f2: 440, dur: 0.4, vol: 0.12, a: 0.06, curve: 1.6 }],
    chime(E5 * 2, 0.08, 0.16, 0.5), chime(A5 * 2, 0.16, 0.14, 0.6),
  ),
  /** The Hammerdeep's vents are forge vents: a bellows draw with a metal whine as the warning circle goes up. */
  forgeVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.22, a: 0.9, lp: 800, lp2: 5000, hp: 350, curve: 0.8, trem: [4, 0.4] },
     { wave: 'saw', f: 220, f2: 330, dur: 1.1, vol: 0.07, a: 0.8, lp: 2600, curve: 0.8, vib: [6, 0.01] }],
  ),
  /** The forge vent bursts: a roar of fire off an anvil ring. */
  forgeFlare: join(clang(392, 0.25, 0.5), whoosh(1500, 6000, 0.45, 0.25), boom(60, 0.3, 0.25)),
  /** The Hammerdeep's vents layout: two hammer strikes and a bellows breath. */
  layoutForge: join(clang(523, 0.24, 0.35), clang(392, 0.24, 0.45).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.2 })),
    [{ wave: 'noise', f: 0, dur: 0.45, delay: 0.4, vol: 0.14, a: 0.2, lp: 4000, hp: 500, curve: 1.4 }]),
  /** Die Cut winds up (Oskel's second version, 2.4 s fuse): a press die is drawn back with a long rising metal scrape and a
   *  ratchet, so the half of the floor about to be stamped has time to run for the other side. */
  dieCutWarn: join(
    [{ wave: 'saw', f: 300, f2: 900, dur: 1.6, vol: 0.12, a: 1.2, lp: 3500, curve: 0.8, vib: [9, 0.01] },
     { wave: 'noise', f: 0, dur: 1.6, vol: 0.18, a: 1.3, lp: 3000, lp2: 8000, hp: 1500, curve: 0.8 }],
    ...[0, 0.3, 0.55, 0.75, 0.92, 1.06].map((d) => [{ wave: 'square' as const, f: 1400, dur: 0.03, delay: d, vol: 0.12, lp: 6000, curve: 3 }]),
  ),
  /** Die Cut lands: the die shears through half the floor, a sharp cut over a heavy press thump. */
  dieCut: join(whoosh(6000, 1200, 0.35, 0.35), clang(220, 0.4, 0.8), boom(45, 0.7, 0.7)),
  /** Punch Line (Oskel's third version, Phase 15 Y3) winds up: the presses draw breath. A pneumatic hiss that rises under a
   *  ratchet ticking at the punches' own 0.25 s beat, so the rhythm is heard before the first lands (PUNCH.first 1.4 s). */
  punchLineWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.2, vol: 0.2, a: 0.9, lp: 1500, lp2: 6000, hp: 700, curve: 0.7 },
     { wave: 'saw', f: 90, f2: 130, dur: 1.2, vol: 0.1, a: 0.6, lp: 900, curve: 0.8 }],
    ...[0.4, 0.65, 0.9, 1.15].map((d, k) => [{ wave: 'square' as const, f: 900 + k * 120, dur: 0.04, delay: d, vol: 0.1, lp: 5000, curve: 3 }]),
  ),
  /** Punch Line lands: one press punch, a hard metal thunk. Short, so each step of the march (0.25 s apart) stays its own. */
  punchHit: join(
    [{ wave: 'noise', f: 0, dur: 0.05, vol: 0.32, lp: 6000, hp: 600, curve: 3 }],
    clang(330, 0.18, 0.16), boom(70, 0.2, 0.35),
  ),
  /** The Pressworks' steam-press vents: a hydraulic hiss builds against a valve tick. */
  pressVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.2, a: 0.9, lp: 2000, lp2: 7000, hp: 900, curve: 0.8 }],
    ...[0, 0.35, 0.7].map((d) => [{ wave: 'square' as const, f: 1100, dur: 0.035, delay: d, vol: 0.1, lp: 5000, curve: 3 }]),
  ),
  /** The press vent bursts: a piston thump and a blast of steam. */
  pressBurst: join(clang(165, 0.25, 0.4), whoosh(2500, 7000, 0.5, 0.25), boom(55, 0.25, 0.3)),
  /** The Pressworks' vents layout: a piston stroke down and back, and a valve letting go. */
  layoutPress: join(clang(294, 0.22, 0.35), clang(294, 0.2, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.28 })),
    [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.5, vol: 0.14, a: 0.05, lp: 7000, hp: 1200, curve: 1.6 }]),
  // ---- arena-edge ambience (EDGE_SOUNDS in cues.ts): quiet one-shots from the props round each rim, between boss fights ----
  /** The Kiln's brick furnace draws: a low roar swelling and falling. */
  edgeFurnace: [{ wave: 'noise', f: 0, dur: 1.6, vol: 0.2, a: 0.6, lp: 700, lp2: 2200, hp: 350, curve: 1.2, trem: [6, 0.3] }],
  /** A brazier crackles. */
  edgeBrazier: join(...[0, 0.11, 0.19, 0.34, 0.41].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.18, lp: 7000, hp: 1800, curve: 3 }])),
  /** The Foundry's boiler knocks twice and bubbles. */
  edgeBoiler: join(clang(220, 0.16, 0.3), clang(208, 0.12, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.25 })),
    ...[0.5, 0.62, 0.7].map((d, k) => [{ wave: 'sine' as const, f: 420 + k * 60, f2: 700 + k * 70, dur: 0.05, delay: d, vol: 0.08, curve: 2 }])),
  /** A valve lets off a thin hiss. */
  edgeValve: [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.12, a: 0.15, lp: 9000, lp2: 5000, hp: 2500, curve: 1.4 }],
  /** The Hammerdeep: a far anvil rings once. */
  edgeAnvil: clang(392, 0.16, 1.2),
  /** A miner's lantern creaks on its hook. */
  edgeLantern: [{ wave: 'saw', f: 620, f2: 480, dur: 0.35, vol: 0.08, a: 0.05, lp: 2400, curve: 1.4, vib: [18, 0.03] },
    { wave: 'saw', f: 560, f2: 700, dur: 0.3, delay: 0.45, vol: 0.065, a: 0.05, lp: 2400, curve: 1.4, vib: [18, 0.03] }],
  /** The Ashvents: a fumarole huffs out. */
  edgeFumarole: [{ wave: 'noise', f: 0, dur: 0.9, vol: 0.15, a: 0.08, lp: 3500, lp2: 900, hp: 400, curve: 1.6 }],
  /** An ember cairn spits a spark. */
  edgeCairn: join([{ wave: 'noise', f: 0, dur: 0.04, vol: 0.18, lp: 8000, hp: 2500, curve: 3 }], [{ wave: 'sine', f: 1800, f2: 2600, dur: 0.12, delay: 0.03, vol: 0.05, curve: 2 }]),
  /** The Wrackline: a wrecked hull creaks as the water moves it. */
  edgeHull: [{ wave: 'saw', f: 180, f2: 140, dur: 1.2, vol: 0.08, a: 0.3, lp: 1400, curve: 1.2, vib: [9, 0.04] },
    { wave: 'noise', f: 0, dur: 1.2, vol: 0.06, a: 0.4, lp: 2500, hp: 600, curve: 1.2 }],
  /** A mooring-post lantern's chain clinks. */
  edgePost: join(...[0, 0.16].map((d, k) => [{ wave: 'sine' as const, f: 2100 - k * 140, dur: 0.18, delay: d, vol: 0.06, curve: 3 }])),
  /** The Pressworks: a far press stamps, then breathes out steam. */
  edgePress: join(boom(60, 0.35, 0.22), [{ wave: 'noise', f: 0, dur: 0.6, delay: 0.25, vol: 0.1, a: 0.05, lp: 7000, hp: 1500, curve: 1.6 }]),
  /** A plate on the stack settles with a clink. */
  edgePlate: clang(660, 0.1, 0.5),
  /** The Hoard: a coin heap shifts and slides. */
  edgeCoins: join(...[0, 0.07, 0.12, 0.2, 0.26, 0.37].map((d, k) => [{ wave: 'sine' as const, f: 3000 + ((k * 7) % 5) * 260, dur: 0.07, delay: d, vol: 0.07, curve: 4 }])),
  /** An old challenger's bones settle. */
  edgeBones: join(...[0, 0.09, 0.22].map((d, k) => [{ wave: 'tri' as const, f: 900 - k * 120, dur: 0.05, delay: d, vol: 0.12, lp: 3000, curve: 3 }])),
  /** The Smeltery: an ore cart rolls a little on its rails. */
  edgeCart: [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.16, a: 0.25, lp: 1800, hp: 400, curve: 1.2, trem: [14, 0.5] }],
  /** A cooling ingot ticks. */
  edgeIngot: join(...[0, 0.5].map((d) => [{ wave: 'sine' as const, f: 2600, dur: 0.06, delay: d, vol: 0.12, curve: 4 }])),
  /** The Flue: wind draws up a brick flue, a hollow moan. */
  edgeFlue: [{ wave: 'noise', f: 0, dur: 1.8, vol: 0.14, a: 0.7, lp: 900, lp2: 1500, hp: 500, curve: 1.1 },
    { wave: 'sine', f: 330, f2: 349, dur: 1.6, vol: 0.04, a: 0.6, curve: 1.2 }],
  /** A banner of office flaps. */
  edgeBanner: join(...[0, 0.12, 0.22].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.07, delay: d, vol: 0.12, lp: 3500, hp: 700, curve: 2 }])),
  /** The Glarewell: a cracked lens hums. */
  edgeLens: [{ wave: 'sine', f: 1320, dur: 1.4, vol: 0.04, a: 0.5, curve: 1.2, trem: [3, 0.4] },
    { wave: 'sine', f: 1980, dur: 1.4, vol: 0.02, a: 0.6, curve: 1.2 }],
  /** Mirror shards tinkle. */
  edgeShards: join(chime(C6 * 2, 0, 0.04, 0.3), chime(G6, 0.09, 0.04, 0.3), chime(E6 * 2, 0.17, 0.035, 0.3)),
  /** The Coldmarrow: a frosted rib arch creaks with cold. */
  edgeRib: [{ wave: 'saw', f: 400, f2: 320, dur: 0.8, vol: 0.08, a: 0.1, lp: 2200, curve: 1.3, vib: [24, 0.05] }],
  /** Frost cracks on a frozen brazier. */
  edgeFrost: join(...[0, 0.05, 0.13].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.2, lp: 9000, hp: 3500, curve: 3 }])),
  /** The Crucible: a far ladle pours, a heavy liquid rush. */
  edgeLadle: [{ wave: 'noise', f: 0, dur: 1.3, vol: 0.14, a: 0.3, lp: 1600, lp2: 2600, hp: 350, curve: 1.2, trem: [8, 0.25] }],
  /** A brimming slag pot blurps. */
  edgeSlagPot: join(...[0, 0.18].map((d, k) => [{ wave: 'sine' as const, f: 260 + k * 90, f2: 520 + k * 120, dur: 0.09, delay: d, vol: 0.12, curve: 2 }])),
  // ---- room life (3D, PR #602): the quiet motion visuals added to every room, heard now and then (cues.ts roomCues) ----
  /** A drip lands on the floor of a wet room: a small falling plink and a fainter one off the walls. */
  roomDrip: join(
    [{ wave: 'sine', f: 1500, f2: 850, dur: 0.08, vol: 0.18, curve: 2.5 }, { wave: 'sine', f: 2900, f2: 2300, dur: 0.035, vol: 0.05, curve: 3 }],
    [{ wave: 'sine', f: 1450, f2: 900, dur: 0.07, delay: 0.16, vol: 0.05, curve: 2.5 }],
  ),
  /** A chain on a forge wall swings to the end of its sway: two or three light links knocking. */
  roomChain: join(...[0, 0.09, 0.17].map((d, k) => clang(2100 - k * 260, 0.11 - k * 0.03, 0.12).map((v) => ({ ...v, delay: (v.delay ?? 0) + d })))),
  /** A foe's melee lunge (3D) lands: a short rush of air into a soft thud. Under the hero's own hurt sound when it is you. */
  lungeHit: join(whoosh(2600, 900, 0.07, 0.12), [
    { wave: 'noise', f: 0, dur: 0.06, delay: 0.05, vol: 0.2, lp: 1800, hp: 300, curve: 3 },
    { wave: 'sine', f: 190, f2: 80, dur: 0.09, delay: 0.05, vol: 0.18 },
  ]),
  // ---- raid trash-fight vents (Phase 13 E4): each raid's own warn (inside LAYOUT.ventCast 1.2 s), burst and layout sting ----
  /** The Crucible: a slag vent thickens, slow fat bubbles rising under a hot hiss. */
  slagVentWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.18, a: 0.8, lp: 1500, lp2: 4500, hp: 400, curve: 0.8 }],
    ...[0.1, 0.35, 0.55, 0.72, 0.86, 0.97].map((d, k) => [{ wave: 'sine' as const, f: 280 + k * 45, f2: 560 + k * 60, dur: 0.07, delay: d, vol: 0.1 + k * 0.01, curve: 2 }]),
  ),
  /** The slag vent bursts: a heavy molten splash over a thump. */
  slagBurst: join(boom(55, 0.35, 0.3), whoosh(5000, 1200, 0.4, 0.3), [{ wave: 'sine', f: 500, f2: 260, dur: 0.15, delay: 0.05, vol: 0.12, curve: 2 }]),
  /** The Crucible's vents layout: a ladle tips and slag glugs out. */
  layoutSlag: join(clang(196, 0.22, 0.5), ...[0.3, 0.45, 0.6].map((d, k) => [{ wave: 'sine' as const, f: 320 - k * 30, f2: 650 - k * 40, dur: 0.1, delay: d, vol: 0.12, curve: 2 }])),
  /** The Hoard: an ember vent in his lair draws a long growling breath. */
  hoardVentWarn: [
    { wave: 'saw', f: 75, f2: 110, dur: 1.1, vol: 0.14, a: 0.8, lp: 800, lp2: 1800, curve: 0.8, trem: [9, 0.4] },
    { wave: 'noise', f: 0, dur: 1.1, vol: 0.16, a: 0.8, lp: 1200, lp2: 4000, hp: 500, curve: 0.8 },
  ],
  /** The Hoard's vent bursts: a belch of embers that sets loose coins chiming. */
  hoardBurst: join(whoosh(1500, 5000, 0.4, 0.28), boom(60, 0.3, 0.22), ...[0.08, 0.14, 0.23].map((d, k) => chime(2800 + k * 320, d, 0.05, 0.25))),
  /** The Hoard's vents layout: a coin heap slides as something stirs under it. */
  layoutHoard: join(...[0, 0.05, 0.1, 0.17, 0.22, 0.3].map((d, k) => chime(2600 + ((k * 5) % 4) * 300, d, 0.07, 0.25)),
    [{ wave: 'saw', f: 70, f2: 60, dur: 0.6, delay: 0.25, vol: 0.12, a: 0.2, lp: 900, curve: 1.2 }]),
  /** The Smeltery: a tuyere vent gathers air, a rising roar like a bellows-fed furnace. */
  smeltVentWarn: [
    { wave: 'noise', f: 0, dur: 1.1, vol: 0.2, a: 0.9, lp: 900, lp2: 6000, hp: 450, curve: 0.8 },
    { wave: 'saw', f: 110, f2: 220, dur: 1.1, vol: 0.06, a: 0.8, lp: 2000, curve: 0.8 },
  ],
  /** The Smeltery's vent bursts: a shower of sparks off hot ore. */
  smeltBurst: join(clang(330, 0.2, 0.35), whoosh(3000, 8000, 0.35, 0.25), ...[0.05, 0.11, 0.16, 0.24].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.12, lp: 9000, hp: 3000, curve: 3 }])),
  /** The Smeltery's vents layout: an ore cart clanks to a stop and the furnace breathes. */
  layoutSmelt: join(clang(247, 0.22, 0.4), clang(185, 0.2, 0.45).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.16 })),
    [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.4, vol: 0.14, a: 0.2, lp: 3000, hp: 450, curve: 1.4 }]),
  /** The Flue: a draught vent pulls, the chimney's hollow moan rising. */
  flueVentWarn: [
    { wave: 'noise', f: 0, dur: 1.1, vol: 0.18, a: 0.8, lp: 700, lp2: 2600, hp: 450, curve: 0.8 },
    { wave: 'sine', f: 300, f2: 420, dur: 1.1, vol: 0.06, a: 0.7, curve: 0.9, vib: [5, 0.01] },
  ],
  /** The Flue's vent bursts: a plume of hot ash and a cracking brick. */
  flueBurst: join(whoosh(1200, 4500, 0.45, 0.3), [{ wave: 'noise', f: 0, dur: 0.05, vol: 0.2, lp: 7000, hp: 1500, curve: 3 }], boom(65, 0.25, 0.2)),
  /** The Flue's vents layout: a court bell, then the draught breathes up the flues. */
  layoutFlue: join(chime(note(3), 0, 0.14, 0.6), chime(note(7), 0.15, 0.12, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.6, delay: 0.3, vol: 0.12, a: 0.25, lp: 1800, hp: 450, curve: 1.2 }]),
  /** The Ashvents (Phase 13 E2): one of Ysmeret's ash vents builds, a dry rising hiss with embers crackling through it.
   *  Kept apart from her Twin Vents call (ventWarn: two whooshes and two chimes). */
  ashVentWarn: ASH_VENT_WARN,
  /** YSMERETV2 stage 2: a flame no hero is near builds to its flare. The ash vent's dry rising hiss (ashVentWarn), under
   *  its own id so it can be must-hear: the flare hits every hero. */
  flameAlone: ASH_VENT_WARN,
  /** YSMERETV2: a lone flame flares and hits every hero, a deep fiery whump that roars up and out. */
  ysFlare: join(boom(48, 0.7, 0.6), whoosh(500, 7000, 0.6, 0.38),
    [{ wave: 'saw', f: 220, f2: 440, dur: 0.35, vol: 0.12, a: 0.04, lp: 2600, curve: 1.6 }],
    ...[0.1, 0.18, 0.3, 0.41].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.1 - k * 0.015, lp: 9000, hp: 3000, curve: 3 }])),
  /** The ash vent bursts: a choking puff of ash and a spray of embers. */
  ashBurst: join(whoosh(900, 3500, 0.45, 0.3), boom(60, 0.25, 0.2),
    ...[0.06, 0.12, 0.2, 0.27].map((d, k) => [{ wave: 'sine' as const, f: 1700 + k * 220, f2: 2500 + k * 200, dur: 0.08, delay: d, vol: 0.05, curve: 2 }])),
  /** The Ashvents' vents layout: a fumarole huffs and a cairn spits sparks. */
  layoutAsh: join([{ wave: 'noise', f: 0, dur: 0.6, vol: 0.18, a: 0.06, lp: 3000, lp2: 900, hp: 400, curve: 1.6 }],
    ...[0.5, 0.58, 0.7].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.16, lp: 8000, hp: 2500, curve: 3 }]),
    chime(note(8), 0.45, 0.1, 0.5)),
  /** Phase 13 E2/E3: a stones layout sounds like the stones visuals drew for it (client/GameScene.ts RAID_STONE). */
  /** The Crucible's slag blocks: a crust settles with a thump, glassy cracks tick, and a little hiss. */
  stoneSlag: join(clang(175, 0.2, 0.4),
    ...[0.12, 0.2, 0.31].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.14 - k * 0.02, lp: 9000, hp: 3000, curve: 3 }]),
    [{ wave: 'noise', f: 0, dur: 0.45, delay: 0.3, vol: 0.1, a: 0.1, lp: 7000, hp: 2500, curve: 1.6 }]),
  /** The Hoard's coal-and-bone lumps: a dull coal thud, hollow bone knocks, and one coin left on top. */
  stoneBone: join(
    [{ wave: 'tri', f: 160, f2: 110, dur: 0.22, vol: 0.2, curve: 2.5 }, { wave: 'noise', f: 0, dur: 0.12, vol: 0.16, lp: 1800, hp: 300, curve: 2.5 }],
    ...[0.16, 0.27, 0.34].map((d, k) => [{ wave: 'tri' as const, f: [920, 760, 1040][k], f2: [820, 700, 950][k], dur: 0.07, delay: d, vol: 0.14, curve: 3.5 }]),
    chime(3100, 0.48, 0.08, 0.25)),
  /** The Smeltery's ingot plinths: copper bars set down crosswise, two warm clanks and a ring. */
  stoneIngot: join(clang(294, 0.2, 0.35), clang(262, 0.18, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.14 })),
    chime(note(10), 0.3, 0.08, 0.5)),
  /** The Flue's brick stumps: two dull brick knocks, mortar crumbling, then a faint draught. */
  stoneBrick: join(
    ...[0, 0.15].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.07, delay: d, vol: 0.24, lp: 1600, hp: 450, curve: 3 }, { wave: 'tri' as const, f: 330, f2: 260, dur: 0.08, delay: d, vol: 0.12, curve: 3 }]),
    ...[0.27, 0.32, 0.39, 0.44, 0.52].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.08, lp: 6000, hp: 1500, curve: 3 }]),
    [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.35, vol: 0.08, a: 0.2, lp: 1400, hp: 400, curve: 1.2 }]),
  /** The Ashvents' pumice blocks: two soft crunching thuds, ash sifting off, and the obsidian streak's glassy tick. */
  stonePumice: join(
    ...[0, 0.14].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.1, delay: d, vol: 0.22, lp: 3200, hp: 500, curve: 2.5 }]),
    [{ wave: 'noise', f: 0, dur: 0.55, delay: 0.2, vol: 0.07, a: 0.15, lp: 10000, hp: 4000, curve: 1.6 }],
    chime(note(15), 0.42, 0.07, 0.3)),
  /** Kiln layouts: a short sting as the fight starts, so the player notices the arena (nothing for 'open'). */
  layoutPillars: join(clang(330, 0.3, 0.5), clang(247, 0.22, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 }))),
  layoutChannel: join(
    [{ wave: 'noise', f: 0, dur: 0.8, vol: 0.2, a: 0.2, lp: 1000, lp2: 3500, hp: 350, curve: 1.2 }],
    chime(A5, 0.1, 0.14, 0.5), chime(E5, 0.3, 0.12, 0.6),
  ),
  layoutVents: join(
    ...[0, 0.22, 0.44].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.16, delay: d, vol: 0.22, lp: 5000, lp2: 1500, hp: 500, curve: 2 }]),
    chime(D5 * 2, 0.5, 0.12, 0.5),
  ),
  /** Kiln Draw: the Kiln Mother's long inhale pulling heroes in (about 2.2 s). */
  kilnDraw: join(
    [{ wave: 'noise', f: 0, dur: 2.2, vol: 0.28, a: 1.6, lp: 600, lp2: 5000, hp: 350, curve: 0.8 },
     { wave: 'saw', f: note(-14), f2: note(-9), dur: 2.2, vol: 0.12, a: 1.4, lp: 1600, curve: 0.8, vib: [3, 0.01] },
     { wave: 'sine', f: 220, f2: 440, dur: 2.2, vol: 0.1, a: 1.4, curve: 0.8 }],
  ),
  /** Phase 15 Y3: the Kiln Mother's Turning Fire (her third phase-2 version). She draws breath and the fire starts to
   *  turn: a roar swelling under a swirl (tremolo speeding up), with four rising pips, one for each cone to come. */
  turnFireWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.4, vol: 0.24, a: 0.9, lp: 900, lp2: 5000, hp: 380, curve: 0.8, trem: [4, 0.5] as [number, number] },
     { wave: 'saw', f: note(-12), f2: note(-7), dur: 1.4, vol: 0.1, a: 0.9, lp: 1800, curve: 0.8, trem: [6, 0.4] as [number, number] }],
    ...[0.5, 0.7, 0.9, 1.1].map((d, k) => [{ wave: 'sine' as const, f: note(10 + k * 2) * 2, dur: 0.12, delay: d, vol: 0.09, curve: 3 }])),
  /** Each Turning Fire cone lands (0.7 s apart): a short fire whoosh that cuts off clean, so four in a row stay four. */
  turnCone: join(
    [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.24, a: 0.01, lp: 6000, lp2: 1400, hp: 400, curve: 2 },
     { wave: 'saw', f: 160, f2: 90, dur: 0.3, vol: 0.1, lp: 1500, curve: 2 }],
    ...[0.08, 0.16].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.12, lp: 9000, hp: 3000, curve: 3 }])),
  /** Kiln Draw lands: the 150-radius fire circle around the Kiln Mother snaps shut with a roar (played as the cast ends). */
  ringClose: join(
    [{ wave: 'noise', f: 0, dur: 0.1, vol: 0.35, lp: 5000, hp: 600, curve: 3 }],
    boom(55, 0.45, 0.35),
    whoosh(6000, 1500, 0.5, 0.18),
  ),
  /** Today's Heat (Quick Study, Rich Haul): a small warm rising figure as the first Kiln fight starts. The floor Heats sound their layout sting instead. */
  heatSting: join(chime(C6, 0, 0.18, 0.4), chime(E6, 0.1, 0.16, 0.4), chime(G6, 0.2, 0.15, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.05, a: 0.1, lp: 6000, hp: 2000, curve: 2 }]),
  /** Phase 14 X1/X7: Today's Heat in the other solo dungeons. The same rising C-E-G figure, so it reads as the Heat,
   *  over each dungeon's own texture (HEAT_STING in cues.ts). The Foundry: a steam hiss settles under it. */
  heatFoundry: join(chime(C6, 0, 0.17, 0.4), chime(E6, 0.1, 0.15, 0.4), chime(G6, 0.2, 0.14, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.1, a: 0.08, lp: 9000, lp2: 3500, hp: 1800, curve: 1.6 }]),
  /** The Glarewell: the figure catches the light, a glass shimmer an octave up. */
  heatGlarewell: join(chime(C6, 0, 0.17, 0.4), chime(E6, 0.1, 0.15, 0.4), chime(G6, 0.2, 0.14, 0.6),
    ...[0.24, 0.31, 0.38].map((d, k) => [{ wave: 'sine' as const, f: [C6, E6, G6][k] * 2, dur: 0.35, delay: d, vol: 0.05, curve: 3, vib: [7, 0.004] as [number, number] }])),
  /** The Coldmarrow: the figure in the cold, with ice tinkling after it. */
  heatColdmarrow: join(chime(C6, 0, 0.17, 0.4), chime(E6, 0.1, 0.15, 0.4), chime(G6, 0.2, 0.14, 0.6),
    ...[0.36, 0.42, 0.5].map((d, k) => [{ wave: 'tri' as const, f: [3600, 4300, 3900][k], dur: 0.06, delay: d, vol: 0.05, curve: 4 }])),
  /** The Wrackline: the figure over a slow wash of water. */
  heatWrackline: join(chime(C6, 0, 0.17, 0.4), chime(E6, 0.1, 0.15, 0.4), chime(G6, 0.2, 0.14, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.8, vol: 0.12, a: 0.3, lp: 1400, lp2: 3200, hp: 400, curve: 1.2, trem: [3, 0.5] as [number, number] }]),
  /** Phase 14 X3 arena events (ARENA_EVENT_SOUNDS in cues.ts): a warning as it starts, and a landing. */
  /** Cave-in: the roof groans and grit trickles down where the rocks will fall. */
  caveInWarn: join(
    [{ wave: 'saw', f: 55, f2: 70, dur: 1.0, vol: 0.14, a: 0.4, lp: 700, curve: 1, trem: [7, 0.5] as [number, number] },
     // The groan itself sits at 220-330 Hz and up, where a phone can play it.
     { wave: 'saw', f: 220, f2: 280, dur: 1.0, vol: 0.12, a: 0.4, lp: 1800, curve: 1, trem: [7, 0.5] as [number, number] },
     { wave: 'noise', f: 0, dur: 1.0, vol: 0.22, a: 0.5, lp: 2200, hp: 450, curve: 1, trem: [7, 0.5] as [number, number] }],
    ...[0.3, 0.42, 0.5, 0.63, 0.7, 0.81, 0.9].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.18, lp: 7000, hp: 2500, curve: 3 }])),
  /** Cave-in lands: rocks crash down, then settle as the new stones. */
  caveInLand: join(boom(60, 0.6, 0.45),
    ...[0.05, 0.14, 0.22].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.2, lp: 2600, hp: 500, curve: 2.5 }]),
    ...[0.35, 0.44, 0.56].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.09, lp: 6000, hp: 2000, curve: 3 }])),
  /** Vent surge: every vent draws breath together, a wide rising roar. */
  ventSurgeWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.22, a: 0.95, lp: 900, lp2: 7000, hp: 450, curve: 0.7 },
     { wave: 'saw', f: 90, f2: 180, dur: 1.1, vol: 0.08, a: 0.9, lp: 2200, curve: 0.7 },
     { wave: 'saw', f: 135, f2: 270, dur: 1.1, vol: 0.06, a: 0.9, lp: 2600, curve: 0.7 }]),
  /** Vent surge lands: every vent erupts at once. */
  ventSurgeLand: join(boom(70, 0.7, 0.4),
    [{ wave: 'noise', f: 0, dur: 0.6, vol: 0.24, a: 0.01, lp: 8000, lp2: 2000, hp: 600, curve: 1.8 }],
    ...[0.1, 0.2, 0.28].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.15, delay: d, vol: 0.14, lp: 5000, lp2: 1500, hp: 500, curve: 2 }])),
  /** Each dungeon's own landing (ARENA_LAND in cues.ts). The Foundry's cave-in: rocks crash into the flooded floor. */
  caveInWet: join(boom(60, 0.5, 0.4),
    ...[0.05, 0.15].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.18, lp: 2600, hp: 500, curve: 2.5 }]),
    [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.12, vol: 0.18, a: 0.02, lp: 6000, lp2: 1500, hp: 700, curve: 1.6 }],
    ...[0.4, 0.5, 0.62].map((d, k) => [{ wave: 'sine' as const, f: 900 - k * 120, f2: 1400 - k * 150, dur: 0.06, delay: d, vol: 0.07, curve: 2 }])),
  /** The Coldmarrow's cave-in: ice breaks off the roof and shatters. */
  caveInIce: join(boom(65, 0.45, 0.35),
    [{ wave: 'noise', f: 0, dur: 0.25, delay: 0.04, vol: 0.2, lp: 12000, hp: 3000, curve: 2.5 }],
    chime(E6 * 2, 0.06, 0.1, 0.5), chime(B5() * 2, 0.12, 0.09, 0.5), chime(G6 * 2, 0.2, 0.08, 0.5)),
  /** The Foundry's vent surge: every steam vent blows at once. */
  surgeSteam: join(boom(70, 0.5, 0.3),
    [{ wave: 'noise', f: 0, dur: 0.05, vol: 0.3, lp: 7000, hp: 900, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.8, vol: 0.26, a: 0.01, lp: 10000, lp2: 3000, hp: 1600, curve: 1.4 }]),
  /** The Glarewell's vent surge: every lens flares together, a bright glassy burst. */
  surgeLens: join(boom(80, 0.4, 0.25),
    [{ wave: 'noise', f: 0, dur: 0.08, vol: 0.28, lp: 12000, hp: 3000, curve: 3 }],
    chime(E6 * 1.5, 0, 0.18, 0.7), chime(B5() * 2, 0.04, 0.14, 0.7), chime(G6 * 1.5, 0.08, 0.12, 0.7)),
  /** Group dungeons (X3 part 2). The Hammerdeep's cave-in: dead-forge rock and iron slag clatter down. */
  caveInDeep: join(boom(55, 0.6, 0.45),
    ...[0.05, 0.15].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.18, lp: 2400, hp: 450, curve: 2.5 }]),
    clang(220, 0.14, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.25 })),
    clang(165, 0.12, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.4 }))),
  /** The Ashvents' cave-in: pumice drops in soft crunches and the ash it sheds hangs in the air. */
  caveInAsh: join(boom(60, 0.5, 0.35),
    ...[0.04, 0.13, 0.2].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.1, delay: d, vol: 0.22, lp: 3200, hp: 500, curve: 2.5 }]),
    [{ wave: 'noise', f: 0, dur: 0.7, delay: 0.2, vol: 0.1, a: 0.15, lp: 10000, hp: 3500, curve: 1.4 }]),
  /** The Pressworks' cave-in: rock lands on sheet steel, a dull ring under the crash. */
  caveInPress: join(boom(60, 0.5, 0.4),
    ...[0.05, 0.14].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.18, lp: 2600, hp: 500, curve: 2.5 }]),
    clang(131, 0.2, 0.6).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.06 }))),
  /** The Hammerdeep's vent surge: every forge vent roars back to life at once. */
  surgeDeep: join(boom(60, 0.6, 0.35),
    [{ wave: 'saw', f: 110, f2: 70, dur: 0.6, vol: 0.12, lp: 1800, lp2: 600, curve: 1.6 },
     { wave: 'noise', f: 0, dur: 0.7, vol: 0.22, a: 0.02, lp: 4000, lp2: 1200, hp: 450, curve: 1.6 }],
    ...[0.15, 0.24, 0.36].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.12, lp: 9000, hp: 3000, curve: 3 }])),
  /** The Ashvents' vent surge: every fumarole coughs ash and embers together. */
  surgeAsh: join(boom(70, 0.4, 0.3),
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.22, a: 0.02, lp: 5000, lp2: 1500, hp: 450, curve: 1.6 }],
    ...[0.12, 0.2, 0.27, 0.38, 0.47].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.13, lp: 9000, hp: 3000, curve: 3 }])),
  /** The Pressworks' vent surge: every steam press blows its valves at once. */
  surgePress: join(clang(165, 0.2, 0.4), clang(196, 0.16, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.08 })),
    whoosh(2500, 8000, 0.7, 0.3), boom(55, 0.3, 0.3)),
  /** Phase 15 Y1 wave shapes (WAVE_SOUNDS in cues.ts). A pincer: two calls answer each other from either side. */
  wavePincer: join(horn(note(-14), 0.35, 0.28), horn(note(-7), 0.4, 0.26).map((v) => ({ ...v, delay: 0.3 })),
    [{ wave: 'saw', f: note(-2), dur: 0.3, vol: 0.08, a: 0.02, lp: 2400, curve: 1.5 }, { wave: 'saw', f: note(5), dur: 0.35, delay: 0.3, vol: 0.08, a: 0.02, lp: 2400, curve: 1.5 }]),
  /** A ring: a whoosh circles you while a low drum rolls, closing in. */
  waveRing: join(
    [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.18, a: 0.3, lp: 1500, lp2: 5000, hp: 450, curve: 1, trem: [5, 0.6] as [number, number] }],
    ...[0, 0.12, 0.22, 0.31, 0.39, 0.46, 0.52].map((d, k) => [{ wave: 'tri' as const, f: 140, f2: 90, dur: 0.1, delay: d + 0.2, vol: 0.12 + k * 0.015, curve: 3 }, { wave: 'noise' as const, f: 0, dur: 0.04, delay: d + 0.2, vol: 0.08, lp: 2500, hp: 500, curve: 3 }])),
  /** Reinforcements are coming (2 s before they arrive, panned to their flank): a distant war horn swells. */
  reinforceWarn: join(horn(note(-9), 1.2, 0.34).map((v) => ({ ...v, a: 0.35 })),
    [{ wave: 'saw', f: note(3), f2: note(5), dur: 1.0, delay: 0.15, vol: 0.1, a: 0.3, lp: 2600, curve: 1, vib: [5, 0.01] as [number, number] }],
    ...[0.9, 1.05, 1.2].map((d) => [{ wave: 'tri' as const, f: 160, f2: 110, dur: 0.09, delay: d, vol: 0.14, curve: 3 }])),
  /** They arrive: a rush of feet and claws, and a thump as they hit the floor. */
  reinforceLand: join(boom(70, 0.35, 0.3),
    ...[0, 0.04, 0.09, 0.13, 0.18, 0.22, 0.27, 0.32].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.12, lp: 4000 + (k % 3) * 1500, hp: 800, curve: 3 }])),
  /** Phase 15 Y2, raid trash (matched to the raids' stones and vents, #464). The Crucible's cave-in: crusted slag
   *  drops and cracks, molten drips hissing. */
  caveInSlag: join(boom(55, 0.6, 0.45),
    ...[0.05, 0.14].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.12, delay: d, vol: 0.18, lp: 2400, hp: 450, curve: 2.5 }]),
    ...[0.22, 0.3, 0.41].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.025, delay: d, vol: 0.14, lp: 9000, hp: 3000, curve: 3 }]),
    [{ wave: 'noise', f: 0, dur: 0.5, delay: 0.3, vol: 0.1, a: 0.08, lp: 7000, hp: 2500, curve: 1.6 }]),
  /** The Hoard's cave-in: coal and old bones tumble down, loose coins chiming. */
  caveInBone: join(boom(60, 0.5, 0.4),
    [{ wave: 'noise', f: 0, dur: 0.12, delay: 0.04, vol: 0.18, lp: 1800, hp: 300, curve: 2.5 }],
    ...[0.15, 0.24, 0.3, 0.39].map((d, k) => [{ wave: 'tri' as const, f: [900, 760, 1040, 820][k], f2: [800, 700, 950, 760][k], dur: 0.06, delay: d, vol: 0.13, curve: 3.5 }]),
    chime(2900, 0.45, 0.08, 0.25), chime(3300, 0.52, 0.07, 0.25)),
  /** The Smeltery's cave-in: ore and copper ingots crash down onto iron. */
  caveInIngot: join(boom(60, 0.5, 0.4),
    [{ wave: 'noise', f: 0, dur: 0.12, delay: 0.04, vol: 0.18, lp: 2400, hp: 450, curve: 2.5 }],
    clang(294, 0.16, 0.35).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.12 })), clang(247, 0.14, 0.4).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.26 }))),
  /** The Flue's cave-in: old brickwork gives way, mortar crumbling after it. */
  caveInBrick: join(boom(60, 0.5, 0.4),
    ...[0.03, 0.13, 0.22].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.07, delay: d, vol: 0.22, lp: 1600, hp: 450, curve: 3 }, { wave: 'tri' as const, f: 320, f2: 250, dur: 0.08, delay: d, vol: 0.1, curve: 3 }]),
    ...[0.32, 0.38, 0.45, 0.5, 0.58, 0.66].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.08, lp: 6000, hp: 1500, curve: 3 }])),
  /** The Crucible's vent surge: every slag pool spits at once, a thick molten splash. */
  surgeSlag: join(boom(60, 0.6, 0.35),
    ...[0.02, 0.12, 0.2].map((d, k) => [{ wave: 'sine' as const, f: 260 - k * 30, f2: 560 - k * 50, dur: 0.12, delay: d, vol: 0.14, curve: 2 }]),
    [{ wave: 'noise', f: 0, dur: 0.6, vol: 0.2, a: 0.02, lp: 3500, lp2: 1000, hp: 400, curve: 1.6 }]),
  /** The Hoard's vent surge: every ember bed belches at once, sparks and coins scattering. */
  surgeHoard: join(boom(65, 0.5, 0.35),
    [{ wave: 'noise', f: 0, dur: 0.6, vol: 0.2, a: 0.02, lp: 4000, lp2: 1200, hp: 450, curve: 1.6 }],
    ...[0.1, 0.16, 0.23, 0.3].map((d, k) => chime(2600 + (k % 3) * 350, d, 0.07, 0.22))),
  /** The Smeltery's vent surge: every tuyere blasts together, a roar and a shower of sparks. */
  surgeTuyere: join(boom(60, 0.5, 0.35),
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.24, a: 0.02, lp: 6000, lp2: 1500, hp: 450, curve: 1.4 },
     { wave: 'saw', f: 150, f2: 90, dur: 0.6, vol: 0.08, lp: 2000, curve: 1.6 }],
    ...[0.15, 0.22, 0.3, 0.37, 0.45].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.12, lp: 10000, hp: 3500, curve: 3 }])),
  /** The Flue's vent surge: every ash bed blows at once, a chimney's cough and grey ash. */
  surgeFlue: join(boom(65, 0.45, 0.3),
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.22, a: 0.02, lp: 3000, lp2: 900, hp: 400, curve: 1.6 },
     { wave: 'sine', f: 330, f2: 220, dur: 0.6, vol: 0.08, curve: 1.6 }]),
  /** Phase 15 Y10: the dungeon stirs and notices you. A slow stone groan and a long breath through the walls, starting
   *  0.6 s in so it follows the fight's own stings (layout, Heat, wave) instead of landing on them. */
  dungeonStir: join(
    [{ wave: 'saw', f: 62, f2: 50, dur: 1.1, delay: 0.6, vol: 0.14, a: 0.45, lp: 600, curve: 1 },
     { wave: 'saw', f: 196, f2: 165, dur: 1.0, delay: 0.65, vol: 0.14, a: 0.45, lp: 1400, curve: 1, vib: [3, 0.012] as [number, number] },
     { wave: 'noise', f: 0, dur: 1.1, delay: 0.6, vol: 0.14, a: 0.5, lp: 1100, lp2: 2600, hp: 380, curve: 1, trem: [1.6, 0.5] as [number, number] }],
    ...[1.25, 1.36, 1.5].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.08, lp: 7000, hp: 2500, curve: 3 }])),
  /** Cold snap (the Coldmarrow): the cold rushes in, a falling wind with frost crackling. */
  coldSnapWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.16, a: 0.5, lp: 9000, lp2: 3000, hp: 1500, curve: 1 }],
    chime(E6 * 2, 0, 0.08, 0.5), chime(B5() * 2, 0.25, 0.08, 0.5), chime(G6, 0.5, 0.08, 0.6),
    ...[0.4, 0.55, 0.62, 0.78, 0.9].map((d) => [{ wave: 'tri' as const, f: 4200, dur: 0.03, delay: d, vol: 0.05, curve: 4 }])),
  /** Cold snap lands: every coal dims, a sinking fizzle. */
  coldSnapLand: join(
    [{ wave: 'noise', f: 0, dur: 0.7, vol: 0.16, a: 0.02, lp: 6000, lp2: 800, hp: 400, curve: 1.6 },
     { wave: 'sine', f: 520, f2: 260, dur: 0.7, vol: 0.12, curve: 1.6 }]),
  /** High water (the Wrackline): a swell builds out past the quay. An ordinary cue: the Ebb's own call (ebbPull) is the warning. */
  highWaterWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.1, vol: 0.2, a: 0.9, lp: 600, lp2: 3500, hp: 380, curve: 0.8, trem: [2.5, 0.35] as [number, number] },
     { wave: 'sine', f: 330, f2: 440, dur: 1.1, vol: 0.06, a: 0.8, curve: 0.8 }]),

  /** End screen: a loot card dealt onto the list, a soft quick flick (it sits under the victory fanfare). */
  lootDeal: [
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.09, lp: 7000, hp: 1800, curve: 3 },
    { wave: 'tri', f: 1400, f2: 1900, dur: 0.04, vol: 0.04, curve: 3 },
  ],
  /** End screen: the shine across an Epic or Mythic card, a bright rising sparkle. */
  lootShine: join(
    [{ wave: 'noise', f: 0, dur: 0.5, vol: 0.06, a: 0.15, lp: 12000, hp: 5000, curve: 1.6 }],
    ...[0, 0.08, 0.16].map((d, k) => chime([E6, G6, B5() * 2][k], d, 0.07, 0.3)),
  ),

  // ---- the ember purse (shared by every class): embers in, embers spent
  /** Salvage: the item crumbles to cinders and embers clink into the purse. */
  salvage: join(
    [{ wave: 'noise', f: 0, dur: 0.22, vol: 0.18, lp: 3500, lp2: 900, hp: 400, curve: 2 }],
    chime(E6, 0.12, 0.14, 0.25), chime(A5 * 2, 0.2, 0.14, 0.35),
  ),
  /** Salvage all: a heavier break (a pile crumbles at once) and a run of embers pouring into the purse, about 0.9 s to sit under the purse animation. */
  salvageAll: join(
    boom(70, 0.35, 0.35),
    [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.24, lp: 3200, lp2: 700, hp: 350, curve: 1.8 },
     { wave: 'noise', f: 0, dur: 0.05, delay: 0.02, vol: 0.2, lp: 7000, hp: 1500, curve: 3 }],
    ...[E6, A5 * 2, C6 * 2, E6, G6, A5 * 2, C6 * 2].map((f, k) => chime(f, 0.16 + k * 0.07, 0.17 - k * 0.012, 0.25)),
  ),
  /** Upgrade at the Forge: one ringing hammer strike on the anvil, with sparks. */
  forge: join(clang(880, 0.32, 0.6), [
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.35, lp: 6000, hp: 1200, curve: 3 },
    ...[0.06, 0.12, 0.2].map((d) => ({ wave: 'noise' as const, f: 0, dur: 0.03, delay: d, vol: 0.12, lp: 11000, hp: 5000, curve: 3 })),
  ]),
  /** Temper: a hammer strike, then the quench hiss as the reforged bonus sets. */
  temper: join(clang(660, 0.28, 0.4), [
    { wave: 'noise', f: 0, dur: 0.6, delay: 0.15, vol: 0.2, a: 0.02, lp: 9000, lp2: 2500, hp: 1500, curve: 1.6 },
  ]),
  /** Brew a potion: bubbles rise and a cork pops. */
  brew: join(
    ...[0, 0.07, 0.13, 0.2, 0.26].map((d, k) => [{ wave: 'sine' as const, f: 500 + k * 90, f2: 900 + k * 120, dur: 0.06, delay: d, vol: 0.12, curve: 2 }]),
    [{ wave: 'noise', f: 0, dur: 0.04, delay: 0.36, vol: 0.3, lp: 5000, hp: 900, curve: 3 }, { wave: 'sine', f: 900, f2: 500, dur: 0.06, delay: 0.36, vol: 0.12 }],
  ),

  // ---- the Hoard (raid 2): Old Vorhulm
  /** Swallow: a big wet gulp, the fight's main alarm. The throat drops, then a bright smack so a phone hears it. */
  swallowed: join(
    [{ wave: 'sine', f: 320, f2: 55, dur: 0.7, vol: 0.5, a: 0.01, curve: 1.6 },
     { wave: 'saw', f: 240, f2: 95, dur: 0.6, vol: 0.22, a: 0.01, lp: 2200, lp2: 600, curve: 1.6 },
     { wave: 'noise', f: 0, dur: 0.08, vol: 0.45, lp: 6000, hp: 1200, curve: 3 },
     { wave: 'noise', f: 0, dur: 0.5, delay: 0.08, vol: 0.3, lp: 2600, lp2: 300, curve: 2 }],
    ...[0.18, 0.3, 0.44].map((d, k) => [{ wave: 'sine' as const, f: 260 + k * 70, f2: 640 + k * 120, dur: 0.08, delay: d, vol: 0.22, curve: 2 }]),
  ),
  /** One heartbeat inside the belly (lub-dub), played past the muffle so it stays close. */
  heartbeat: [
    // The thump itself is mostly sub, so a knock in the 400 Hz-2 kHz band carries each beat on a phone.
    { wave: 'sine', f: 70, f2: 42, dur: 0.14, vol: 0.3, a: 0.004, curve: 2 },
    { wave: 'saw', f: 220, f2: 120, dur: 0.12, vol: 0.32, lp: 1600, curve: 2.5 },
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.3, lp: 2500, hp: 500, curve: 3 },
    { wave: 'sine', f: 60, f2: 40, dur: 0.12, delay: 0.2, vol: 0.2, a: 0.004, curve: 2 },
    { wave: 'saw', f: 190, f2: 110, dur: 0.1, delay: 0.2, vol: 0.24, lp: 1400, curve: 2.5 },
    { wave: 'noise', f: 0, dur: 0.04, delay: 0.2, vol: 0.22, lp: 2200, hp: 500, curve: 3 },
  ],
  /** Spat out: a cough and a spit, then a small relieved lift. */
  spatOut: join(
    [{ wave: 'noise', f: 0, dur: 0.12, vol: 0.4, lp: 5000, hp: 700, curve: 2 },
     { wave: 'saw', f: 200, f2: 150, dur: 0.1, vol: 0.12, lp: 1800, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.18, delay: 0.16, vol: 0.32, lp: 7000, lp2: 2500, hp: 900, curve: 2 }],
    chime(G5, 0.3, 0.16, 0.3), chime(C6, 0.4, 0.18, 0.5),
  ),
  /** Digested: a short, grim gurgle that sinks. */
  digested: join(
    [{ wave: 'saw', f: note(-14), f2: note(-21), dur: 0.9, vol: 0.18, a: 0.02, lp: 1400, lp2: 500, curve: 1.4 }],
    ...[0, 0.14, 0.3, 0.5].map((d, k) => [{ wave: 'sine' as const, f: 180 - k * 20, f2: 420 - k * 50, dur: 0.11, delay: d, vol: 0.3 - k * 0.04, curve: 2 }]),
  ),
  /** The Craw breaks: a pop and a burst, the switch paid off. */
  crawBreak: join(
    boom(90, 0.35, 0.45),
    [{ wave: 'noise', f: 0, dur: 0.12, vol: 0.45, lp: 9000, hp: 1500, curve: 3 }],
    clang(note(15), 0.22, 0.5),
    chime(E6, 0.08, 0.16, 0.4),
  ),
  /** Gorge (3 s, interrupt it): a rising, rhythmic slurp that says "stop him". */
  gorgeWarn: [
    { wave: 'noise', f: 0, dur: 2.6, vol: 0.5, a: 0.3, lp: 500, lp2: 3800, hp: 250, trem: [7, 0.85], curve: 0.6 },
    { wave: 'saw', f: 110, f2: 230, dur: 2.6, vol: 0.26, a: 0.3, lp: 1400, lp2: 2600, trem: [7, 0.6], curve: 0.6 },
    { wave: 'square', f: note(5), f2: note(12), dur: 2.4, delay: 0.2, vol: 0.1, a: 0.4, lp: 3000, trem: [7, 0.9], curve: 0.8 },
  ],
  /** Gorge went through and he healed: a satisfied gulp. */
  gorge: join(
    [{ wave: 'sine', f: 260, f2: 70, dur: 0.45, vol: 0.4, curve: 1.8 },
     { wave: 'saw', f: 200, f2: 100, dur: 0.35, vol: 0.14, lp: 1800, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.06, vol: 0.3, lp: 5000, hp: 900, curve: 3 }],
    chime(note(3), 0.25, 0.12, 0.4),
  ),
  /** A hero takes a spilled ember: a bright pick-up tick. */
  /** Banked Coals (Old Vorhulm's second version, phase 3): three coals banked to a glow round the room, a low ember
   *  crackle with three rising glows (one per coal), so the party splits up to smother them before he eats them. */
  bankWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.3, vol: 0.16, a: 0.5, lp: 4000, hp: 900, curve: 0.9, trem: [11, 0.6] }],
    chime(G5, 0.15, 0.18, 0.5), chime(B5(), 0.45, 0.18, 0.5), chime(E6, 0.75, 0.2, 0.7),
    [{ wave: 'saw', f: 90, f2: 130, dur: 1.2, vol: 0.12, a: 0.6, lp: 900, curve: 0.9 }],
  ),
  emberTaken: join(
    [{ wave: 'noise', f: 0, dur: 0.02, vol: 0.2, lp: 9000, hp: 3000, curve: 3 }],
    chime(E6, 0, 0.16, 0.18), chime(A5 * 2, 0.05, 0.14, 0.22),
  ),
  /** He eats an ember: a dark crunch of coal. */
  emberEaten: join(
    ...[0, 0.05, 0.12].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.35, lp: 2800, hp: 500, curve: 3 }]),
    [{ wave: 'sine', f: 140, f2: 80, dur: 0.22, vol: 0.3, curve: 2 },
     { wave: 'saw', f: 180, f2: 110, dur: 0.18, vol: 0.12, lp: 1200, curve: 2 }],
  ),
  /** Last Meal (the enrage): one long inhale, everything in the cave pulled toward his mouth. */
  lastMealWarn: [
    { wave: 'noise', f: 0, dur: 2.8, vol: 0.4, a: 2.4, lp: 300, lp2: 6000, hp: 200, curve: 0.4 },
    { wave: 'saw', f: note(-26), f2: note(-14), dur: 2.8, vol: 0.2, a: 2.0, lp: 900, lp2: 2400, vib: [5, 0.02], curve: 0.4 },
    { wave: 'square', f: note(-2), f2: note(5), dur: 2.6, delay: 0.2, vol: 0.06, a: 2.0, lp: 3000, curve: 0.5 },
  ],
  /** Last Meal lands: one huge bite. */
  lastMeal: join(boom(40, 1.2, 0.7), [{ wave: 'noise', f: 0, dur: 0.1, vol: 0.5, lp: 6000, hp: 800, curve: 3 }], horn(note(-21), 1.0, 0.3)),
  /** Phase 2, Swallow: his jaw opens, a slow wet growl. */
  phaseSwallow: join(
    boom(45, 0.9, 0.5),
    [{ wave: 'saw', f: 98, f2: 70, dur: 1.2, vol: 0.36, a: 0.1, lp: 1600, vib: [6, 0.05], curve: 1.2 },
     { wave: 'square', f: 196, f2: 140, dur: 1.0, vol: 0.16, a: 0.1, lp: 2400, vib: [6, 0.05], curve: 1.2 }],
    ...[0.5, 0.7].map((d) => [{ wave: 'sine' as const, f: 220, f2: 520, dur: 0.1, delay: d, vol: 0.2, curve: 2 }]),
  ),
  /** Phase 3, Ember Feast: his hoard spills, a crash of coals scattering. */
  phaseFeast: join(
    boom(55, 0.8, 0.5),
    ...[0.05, 0.12, 0.2, 0.26, 0.35, 0.43, 0.55].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.05, delay: d, vol: 0.3 - k * 0.02, lp: 7000, hp: 1200, curve: 3 }]),
    horn(note(-17), 1.1, 0.26),
    chime(G5, 0.3, 0.14, 0.4), chime(D5 * 2, 0.45, 0.14, 0.5),
  ),
  // ---- Raid 3, the Smeltery: the Cinder Colossus (docs/design/raid3.md)
  /** Slag Sweep wind-up (1.5 s, a cone out of his front): a huge arm of slag drawn back, scraping and rising. */
  sweepWarn: [
    { wave: 'noise', f: 0, dur: 1.35, vol: 0.42, a: 0.2, lp: 500, lp2: 4200, hp: 250, curve: 0.7 },
    { wave: 'saw', f: 90, f2: 200, dur: 1.35, vol: 0.24, a: 0.15, lp: 1300, lp2: 2600, vib: [9, 0.03], curve: 0.7 },
    { wave: 'square', f: note(-2), f2: note(5), dur: 1.2, delay: 0.1, vol: 0.09, a: 0.3, lp: 3200, curve: 0.8 },
  ],
  /** Slag Sweep lands: a heavy molten swipe that hisses as it passes. */
  slagSweep: join(
    whoosh(800, 4200, 0.4, 0.42),
    [{ wave: 'saw', f: 150, f2: 80, dur: 0.35, vol: 0.16, lp: 1500 },
     { wave: 'noise', f: 0, dur: 0.5, delay: 0.12, vol: 0.2, lp: 7000, hp: 2200, trem: [24, 0.5], curve: 1.5 }],
  ),
  /** Wheel wind-up (2 s): the giant turns on his heel, stone grinding on stone with a slow ratchet. */
  /** Plate Shift (the Cinder Colossus's second version, 2 s cast): his front plate grinds round his body, a rising
   *  steel-on-steel slide with a rough grind through it, set apart from the Wheel's low turning rumble. */
  plateShiftWarn: [
    { wave: 'saw', f: 260, f2: 520, dur: 1.8, vol: 0.12, a: 0.2, lp: 2600, lp2: 4200, curve: 0.9, vib: [7, 0.015] },
    { wave: 'noise', f: 0, dur: 1.8, vol: 0.22, a: 0.2, lp: 6000, hp: 1600, curve: 0.9, trem: [23, 0.6] },
    { wave: 'square', f: 130, f2: 175, dur: 1.8, vol: 0.06, a: 0.3, lp: 1200, curve: 0.9 },
  ],
  /** Plate Shift lands: the plate locks into its new place with a heavy clunk. */
  plateLock: join(clang(175, 0.35, 0.6), [{ wave: 'noise', f: 0, dur: 0.08, vol: 0.25, lp: 6000, hp: 1200, curve: 3 }]),
  wheelWarn: join(
    [{ wave: 'saw', f: 70, f2: 105, dur: 1.9, vol: 0.26, a: 0.2, lp: 900, lp2: 1800, trem: [11, 0.5], curve: 0.8 },
     { wave: 'noise', f: 0, dur: 1.9, vol: 0.36, a: 0.25, lp: 1200, lp2: 3200, hp: 400, trem: [11, 0.7], curve: 0.8 }],
    ...[0.15, 0.55, 0.95, 1.35, 1.7].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.035, delay: d, vol: 0.24 + k * 0.03, lp: 5000, hp: 1400, curve: 3 }]),
  ),
  /** Phase 16 U1: a boss's echo, the move she borrows from another of her versions, is about to come. A ghostly shimmer
   *  rising in the high band, as if the move were heard twice: it rides over the move's own warning (which says what to
   *  do) rather than under it, so it is ordinary and quiet. One sound for every boss. */
  echoSting: join(
    [{ wave: 'sine', f: note(22), f2: note(29), dur: 0.55, vol: 0.06, a: 0.35, curve: 2, vib: [7, 0.01] },
     { wave: 'sine', f: note(22) * 1.006, f2: note(29) * 1.006, dur: 0.55, vol: 0.05, a: 0.35, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.5, vol: 0.06, a: 0.3, lp: 9000, hp: 4000, curve: 2 }],
  ),
  /** Phase 15 Y3: the Furnace Regent's Tithe (his third phase-2 version). The gold circle appears and he demands payment:
   *  a struck gong of office, a ripple of coins, and a two-note call that says "together". */
  titheWarn: join(
    clang(note(2), 0.3, 1.0), clang(note(9), 0.14, 0.8),
    // A rolling shimmer of coins under it all, so the phone band carries the call through a busy raid.
    [{ wave: 'noise', f: 0, dur: 1.4, vol: 0.16, a: 0.2, lp: 9000, hp: 3000, curve: 0.9, trem: [16, 0.7] }],
    ...[0.2, 0.28, 0.35, 0.41, 0.47, 0.52, 0.6, 0.68].map((d, k) => chime(note(17 + (k % 3) * 2) * 2, d, 0.07, 0.14)),
    horn(note(-2), 0.3, 0.34).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.65 })),
    horn(note(5), 0.5, 0.36).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.95 })),
  ),
  /** Shared: the heroes in the circle pay their part. Coins counted out into a dish, and a settled major chord. */
  titheShared: join(
    ...[0, 0.07, 0.14, 0.21].map((d, k) => chime(note(19 + k) * 2, d, 0.06, 0.15)),
    chime(C5, 0.3, 0.12, 0.7), chime(E5, 0.3, 0.1, 0.7), chime(G5, 0.3, 0.1, 0.7),
  ),
  /** Missed: too few paid, so every hero pays (TITHE.miss). A heavy fall of gold and a dark minor stamp, louder than a
   *  soakFail, so the whole party knows why they all just lost a third of their health. */
  titheMissed: join(
    boom(50, 0.6, 0.5), clang(note(-2), 0.3, 0.8), clang(note(1), 0.2, 0.7),
    [{ wave: 'saw', f: note(-2), dur: 0.7, vol: 0.12, a: 0.02, lp: 2400, curve: 1.4 },
     { wave: 'saw', f: note(1), dur: 0.7, vol: 0.1, a: 0.02, lp: 2400, curve: 1.4 },
     // Gold spilling everywhere: a long bright scatter the phone band carries.
     { wave: 'noise', f: 0, dur: 0.75, vol: 0.24, a: 0.01, lp: 9000, lp2: 4000, hp: 2500, curve: 1.1, trem: [22, 0.6] }],
    ...[0.08, 0.17, 0.27, 0.38, 0.5].map((d, k) => chime(note(19 - k * 2) * 2, d, 0.06, 0.15)),
  ),
  /** Phase 15 Y3: the Colossus's Millstone (his third phase-2 version). The 2 s cast: a great stone wheel straining to
   *  start, slow heavy knocks speeding up, and a low horn that says get to his back. */
  millWarn: join(
    [{ wave: 'saw', f: 52, f2: 78, dur: 1.8, vol: 0.22, a: 0.3, lp: 700, lp2: 1500, trem: [4, 0.6], curve: 0.8 },
     { wave: 'noise', f: 0, dur: 1.8, vol: 0.3, a: 0.35, lp: 900, lp2: 2600, hp: 350, trem: [4, 0.7], curve: 0.8 }],
    ...[0.1, 0.55, 0.9, 1.18, 1.4, 1.58].map((d, k) => clang(note(-17 + k), 0.16 + k * 0.02, 0.25).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
    horn(note(-10), 0.7, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.9 })),
  ),
  /** He starts to grind: the wheel lurches round with a heavy stone thud. */
  millStart: join(boom(60, 0.4, 0.4), clang(130, 0.2, 0.5), [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.2, a: 0.02, lp: 2500, lp2: 800, hp: 300, curve: 1.4 }]),
  /** The grind itself, every half second while he turns (as often as the slag ticks): stone on stone with a pour of slag
   *  hissing off his front. Panned to where his front faces on screen, so it sweeps round with him. */
  millGrind: [
    { wave: 'noise', f: 0, dur: 0.55, vol: 0.24, a: 0.06, lp: 1400, lp2: 900, hp: 250, curve: 1.0, trem: [18, 0.6] },
    { wave: 'saw', f: 58, f2: 54, dur: 0.55, vol: 0.12, a: 0.06, lp: 600, curve: 1.0, trem: [18, 0.5] },
    { wave: 'noise', f: 0, dur: 0.4, delay: 0.05, vol: 0.12, a: 0.05, lp: 9000, hp: 2500, curve: 1.3 },
  ],
  /** The grind stops: the wheel settles with a last knock and a falling scrape. */
  millEnd: join(clang(110, 0.22, 0.6), [{ wave: 'noise', f: 0, dur: 0.6, vol: 0.16, a: 0.03, lp: 2000, lp2: 500, hp: 250, curve: 1.3 }]),
  /** Wheel picked you: he is facing you now and the Sweep is coming. Two stone knocks and a hard rising ping. */
  wheelOnMe: join(
    clang(note(-5), 0.3, 0.3), clang(note(-5), 0.32, 0.3).map((v) => ({ ...v, delay: 0.14 })),
    [{ wave: 'square', f: note(17), f2: note(22), dur: 0.22, delay: 0.28, vol: 0.18, lp: 5000, curve: 1.5 }],
  ),
  /** Pour Out (the enrage, 5 s): the Smeltery's channels open, a molten roar that keeps rising. */
  pourOutWarn: [
    { wave: 'noise', f: 0, dur: 2.9, vol: 0.42, a: 2.2, lp: 300, lp2: 5000, hp: 200, trem: [5, 0.3], curve: 0.4 },
    { wave: 'saw', f: note(-29), f2: note(-17), dur: 2.9, vol: 0.22, a: 2.0, lp: 900, lp2: 2400, vib: [4, 0.02], curve: 0.4 },
    { wave: 'saw', f: note(-22), f2: note(-10), dur: 2.7, delay: 0.2, vol: 0.12, a: 2.0, lp: 1400, lp2: 3000, curve: 0.5 },
  ],
  /** Pour Out lands: the floor floods with slag. */
  pourOut: join(boom(38, 1.3, 0.7), whoosh(600, 7000, 1.0, 0.3), horn(note(-22), 1.1, 0.28)),
  /** Meltdown pulse (every 3 s in phase 3): the cracked plate throbs and spits heat. Louder as the pulses grow. */
  meltPulse: [
    { wave: 'sine', f: 120, f2: 70, dur: 0.3, vol: 0.28, curve: 2 },
    { wave: 'saw', f: 220, f2: 140, dur: 0.25, vol: 0.12, lp: 1600, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.4, vol: 0.2, a: 0.02, lp: 6500, hp: 1800, trem: [20, 0.5], curve: 1.6 },
  ],
  /** Your hit lands on his plated front (half damage): a dull, quiet clank, "wrong side". */
  plateHit: join(clang(300, 0.16, 0.14), [{ wave: 'noise', f: 0, dur: 0.03, vol: 0.12, lp: 3000, hp: 600 }]),
  /** Your hit lands on his open back (half again): a meaty crunch of cracked stone, "right side". */
  backHit: [
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.26, lp: 4200, hp: 700, curve: 3 },
    { wave: 'noise', f: 0, dur: 0.04, delay: 0.035, vol: 0.2, lp: 3200, hp: 500, curve: 3 },
    { wave: 'tri', f: 460, f2: 210, dur: 0.07, vol: 0.22, curve: 3 },
  ],
  /** Phase 2, Wheel: the giant turns for the first time, a grinding heave and a footfall. */
  phaseWheel: join(
    [{ wave: 'saw', f: 60, f2: 95, dur: 1.0, vol: 0.3, a: 0.1, lp: 1100, trem: [11, 0.5], curve: 1 },
     { wave: 'noise', f: 0, dur: 1.0, vol: 0.32, a: 0.1, lp: 1500, lp2: 3500, hp: 400, trem: [11, 0.6], curve: 1 }],
    boom(48, 0.8, 0.55).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.8 })),
    horn(note(-14), 0.9, 0.24).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.8 })),
  ),
  /** Phase 3, Meltdown: the plate cracks open, a split and a long hiss of heat. */
  phaseMeltdown: join(
    clang(note(-3), 0.4, 0.5), clang(note(-8), 0.42, 0.7).map((v) => ({ ...v, delay: 0.18 })),
    boom(42, 0.9, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.18 })),
    [{ wave: 'noise', f: 0, dur: 1.3, delay: 0.3, vol: 0.28, a: 0.1, lp: 8000, hp: 2000, trem: [18, 0.4], curve: 1.2 }],
  ),
  // ---- Raid 4, the Flue: the Furnace Regent (docs/design/raid4.md). Its world is the shadowRegent sting: a stately call over a furnace roar.
  /** A Decree lands on you (8 s to pass it on): a seal stamped down, the Regent's two-note call, and the burn starting to hiss. */
  decreeOnMe: join(
    [{ wave: 'sine', f: 180, f2: 70, dur: 0.18, vol: 0.4, curve: 2 },
     { wave: 'noise', f: 0, dur: 0.06, vol: 0.32, lp: 4000, hp: 600, curve: 3 }],
    horn(note(-9), 0.3, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.1 })),
    horn(note(-2), 0.45, 0.32).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.32 })),
    [{ wave: 'noise', f: 0, dur: 0.6, delay: 0.25, vol: 0.18, a: 0.1, lp: 8000, hp: 2500, trem: [20, 0.5], curve: 1.4 }],
    chime(E6, 0.36, 0.16, 0.4),
  ),
  /** A Decree is handed on: a quick flick of parchment and a falling-then-rising pair, the seal changing hands. */
  decreePass: join(
    whoosh(1800, 6500, 0.18, 0.2),
    chime(A5, 0.04, 0.16, 0.25), chime(E6, 0.12, 0.17, 0.35),
  ),
  /** A Decree was held too long and burst (heavy party fire): a sealed blast with a broken horn stab. */
  decreeBurst: join(
    boom(50, 0.8, 0.6),
    [{ wave: 'noise', f: 0, dur: 0.35, vol: 0.4, lp: 7000, lp2: 1500, hp: 700, curve: 2 }],
    horn(note(-8), 0.35, 0.3).map((v) => ({ ...v, f2: (v.f2 ?? v.f) * 0.9, delay: (v.delay ?? 0) + 0.05 })),
  ),
  /** A Decree lands on an ally: only the seal's stamp, quieter, so you know someone may hand it your way. */
  decreeLands: [
    { wave: 'sine', f: 200, f2: 90, dur: 0.14, vol: 0.3, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.05, vol: 0.24, lp: 4500, hp: 700, curve: 3 },
    { wave: 'tri', f: note(3), dur: 0.2, delay: 0.04, vol: 0.1, curve: 3 },
  ],
  /** Embers of Office (phase 3, every 3 s): the throne's embers flare across the hall. Softer than Meltdown, louder as they grow. */
  officePulse: [
    { wave: 'sine', f: 140, f2: 80, dur: 0.28, vol: 0.24, curve: 2 },
    { wave: 'saw', f: 260, f2: 170, dur: 0.22, vol: 0.1, lp: 1800, curve: 2 },
    { wave: 'noise', f: 0, dur: 0.35, vol: 0.18, a: 0.03, lp: 7000, hp: 2000, curve: 1.6 },
  ],
  /** Spent wears off: you can take a Decree again. A small, warm ready tick. */
  spentEnd: join(
    [{ wave: 'noise', f: 0, dur: 0.02, vol: 0.12, lp: 9000, hp: 3000, curve: 3 }],
    chime(D5 * 2, 0, 0.13, 0.25), chime(G5 * 2, 0.07, 0.12, 0.3),
  ),
  /** Phase 2, Edict: two seals stamp at once and the call doubles, a fifth over itself. */
  phaseEdict: join(
    boom(46, 0.8, 0.5),
    ...[0, 0.12].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.06, delay: d, vol: 0.32, lp: 4500, hp: 700, curve: 3 }]),
    horn(note(-9), 0.5, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.15 })),
    horn(note(-2), 0.9, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.45 })),
    horn(note(5), 0.8, 0.18).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.55 })),
  ),
  /** Phase 3, Abdication: the crown falls. A descending call, a ringing crash, and the furnace roars up behind it. */
  phaseAbdication: join(
    horn(note(-2), 0.4, 0.26), horn(note(-9), 0.5, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.3 })),
    clang(note(10), 0.32, 0.8).map((v) => ({ ...v, delay: 0.75 })),
    boom(42, 0.9, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.75 })),
    whoosh(300, 5000, 1.0, 0.24).map((v) => ({ ...v, delay: 0.85 })),
  ),
  /** Last Word (the enrage, 5 s): the Regent's final proclamation, a horn swelling over a furnace roar that keeps climbing. */
  lastWordWarn: join(
    [{ wave: 'noise', f: 0, dur: 2.9, vol: 0.38, a: 2.2, lp: 300, lp2: 5500, hp: 200, curve: 0.4 },
     { wave: 'saw', f: note(-26), f2: note(-14), dur: 2.9, vol: 0.2, a: 2.0, lp: 900, lp2: 2400, vib: [4, 0.02], curve: 0.4 }],
    horn(note(-9), 1.2, 0.26).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.3 })),
    horn(note(-2), 1.4, 0.3).map((v) => ({ ...v, delay: (v.delay ?? 0) + 1.4 })),
  ),
  /** Last Word lands: the furnace door thrown open on everyone. */
  lastWord: join(boom(36, 1.3, 0.7), whoosh(500, 8000, 1.0, 0.32), horn(note(-21), 1.1, 0.28)),

  // ---- Epic bosses (11 Dec 2026): every Fury boss's Crack, its Fury steps and its Fury moves. Before this they all
  // played the generic castWarn / castDone, so a boss's new move sounded like any other cast.
  /** Crack: she reels at a health step and every hit counts double for 2 s. A fired pot splitting, a heavy thud under it,
   *  then a bright two-note "now" so the window reads as good news, not a hit on you. */
  bossCrack: join(
    boom(60, 0.45, 0.5),
    ...[0, 0.035, 0.08, 0.13].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.07, delay: d, vol: 0.42 - k * 0.05, lp: 8000, hp: 1500, curve: 3 }]),
    [{ wave: 'tri', f: 520, f2: 170, dur: 0.18, vol: 0.22, curve: 2 }],
    chime(E6, 0.2, 0.16, 0.3), chime(A5 * 2, 0.3, 0.16, 0.4),
  ),
  /** A Fury step: the boss rises into a new move. A rising roar (the opposite way from enrage's falling snarl) on a drum hit. */
  furyStep: join(
    [{ wave: 'saw', f: 85, f2: 150, dur: 0.8, vol: 0.26, a: 0.08, lp: 900, lp2: 2400, vib: [7, 0.04], curve: 1.3 },
     { wave: 'square', f: 340, f2: 680, dur: 0.7, vol: 0.14, a: 0.06, lp: 3200, vib: [7, 0.04], curve: 1.4 },
     { wave: 'noise', f: 0, dur: 0.6, vol: 0.18, a: 0.3, lp: 1500, lp2: 6000, hp: 600, curve: 1.2, trem: [14, 0.5] }],
    // A struck iron ring on top as the roar peaks: the step is a boss getting stronger, not a phase change or an enrage.
    clang(note(-2), 0.32, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.45 })),
    clang(note(5), 0.24, 0.45).map((v) => ({ ...v, delay: (v.delay ?? 0) + 0.6 })),
  ),
  /** The Dowager Bellows' Gust (and Twin Gust): air drawn into the bellows, two leather flaps, then the blast building. */
  gustWarn: join(
    [{ wave: 'noise', f: 0, dur: 0.95, vol: 0.4, a: 0.6, lp: 400, lp2: 4200, hp: 250, curve: 0.8, trem: [4, 0.3] },
     { wave: 'saw', f: 55, f2: 82, dur: 0.95, vol: 0.18, a: 0.4, lp: 700, lp2: 1500, curve: 0.9 }],
    ...[0.12, 0.34].map((d) => [{ wave: 'noise' as const, f: 0, dur: 0.06, delay: d, vol: 0.3, lp: 2200, hp: 500, curve: 2.5 }]),
  ),
  /** The Glass Heir's Glare Lanes: two glassy beams crossing (one rising, one falling) over a humming lens, a ping as they set. */
  lanesWarn: join(
    [{ wave: 'sine', f: 1700, f2: 3200, dur: 0.75, vol: 0.13, a: 0.2, curve: 1.2 },
     { wave: 'sine', f: 3200, f2: 1700, dur: 0.75, vol: 0.11, a: 0.2, curve: 1.2 },
     { wave: 'tri', f: 660, dur: 0.85, vol: 0.18, a: 0.1, trem: [12, 0.6], curve: 1.1 },
     { wave: 'noise', f: 0, dur: 0.7, vol: 0.1, a: 0.3, lp: 9000, hp: 3000, curve: 1.2 }],
    chime(E6, 0.72, 0.16, 0.35),
  ),
  /** The Banked Queen's Snuffed Out: every light going out, a falling tone and a darkening hiss with three dimming ticks. */
  snuffOutWarn: join(
    [{ wave: 'sine', f: 900, f2: 200, dur: 1.1, vol: 0.2, a: 0.05, curve: 1.1, vib: [5, 0.01] },
     { wave: 'tri', f: 450, f2: 110, dur: 1.1, vol: 0.18, a: 0.05, curve: 1.2 },
     { wave: 'noise', f: 0, dur: 1.1, vol: 0.26, a: 0.05, lp: 5000, lp2: 300, curve: 1.1 }],
    ...[0.2, 0.45, 0.7].map((d, k) => [{ wave: 'noise' as const, f: 0, dur: 0.04, delay: d, vol: 0.26 - k * 0.06, lp: 6000, hp: 1600, curve: 3 }]),
  ),
  /** The Banked Queen's All Flare: every coal flares at once. A rising crackle under a climbing flame. */
  allFlareWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.36, a: 0.7, lp: 1500, lp2: 7500, hp: 700, curve: 0.8, trem: [22, 0.5] },
     { wave: 'saw', f: 110, f2: 330, dur: 1.0, vol: 0.18, a: 0.5, lp: 1200, lp2: 3200, curve: 0.9 },
     { wave: 'tri', f: 1320, dur: 0.25, delay: 0.8, vol: 0.12, curve: 2 }],
  ),
  /** Aunt Ebb's Tide Lane (and Crosstide): a wave rolling in from the rim, surf swelling over a low swell. */
  tideLaneWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.38, a: 0.55, lp: 500, lp2: 2800, hp: 180, curve: 1.0, trem: [2.5, 0.45] },
     { wave: 'sine', f: 160, f2: 100, dur: 1.0, vol: 0.22, a: 0.3, curve: 1.2 },
     { wave: 'tri', f: 392, f2: 330, dur: 0.8, vol: 0.12, a: 0.25, curve: 1.3, vib: [3, 0.02] }],
  ),
  /** Cousin Stamp's Afterstroke: a ring of rivets springing round the stamp's mark, ticking round fast. */
  afterstrokeWarn: join(
    ...[0, 0.07, 0.14, 0.21, 0.28, 0.35].map((d, k) => [
      { wave: 'sine' as const, f: 1250 + k * 90, dur: 0.12, delay: d, vol: 0.14, curve: 3 },
      { wave: 'sine' as const, f: (1250 + k * 90) * 1.47, dur: 0.08, delay: d, vol: 0.08, curve: 4 },
      { wave: 'noise' as const, f: 0, dur: 0.02, delay: d, vol: 0.22, lp: 6000, hp: 1500 },
    ]),
    [{ wave: 'saw', f: 140, f2: 110, dur: 0.6, vol: 0.12, lp: 1200, curve: 1.5 }],
  ),
  /** Cousin Stamp's Platen Drop: the press's great plate raised, a ratchet climbing under a hydraulic hiss. */
  platenWarn: join(
    [{ wave: 'square', f: 70, f2: 120, dur: 1.1, vol: 0.16, a: 0.1, lp: 1400, trem: [14, 0.8], curve: 0.9 },
     { wave: 'noise', f: 0, dur: 1.1, vol: 0.24, a: 0.6, lp: 3000, lp2: 7000, hp: 1200, curve: 0.8 },
     { wave: 'saw', f: 220, f2: 330, dur: 1.0, vol: 0.12, a: 0.3, lp: 1800, curve: 1.0 }],
    clang(note(-14), 0.22, 0.4),
  ),
  /** The Kiln Mother's Swipe wind-up: short and frequent, so a quick claw draw-back and a growl, not an alarm. */
  swipeWarn: [
    { wave: 'noise', f: 0, dur: 0.32, vol: 0.3, a: 0.22, lp: 1000, lp2: 5000, hp: 300, curve: 1.2 },
    { wave: 'saw', f: 120, f2: 175, dur: 0.32, vol: 0.18, a: 0.05, lp: 1500, vib: [11, 0.05], curve: 1.4 },
    { wave: 'square', f: 480, f2: 700, dur: 0.25, vol: 0.07, a: 0.05, lp: 2600, curve: 1.6 },
  ],
  /** The Kiln Mother's Fire Rings: a ring of heat pulsing outward from her, a wobbling rise over a low rumble. */
  rippleWarn: join(
    // Three rings of heat pushing out from her, each a short swell that rises and dies, louder each time.
    ...[0, 0.3, 0.6].map((d, k) => [
      { wave: 'sine' as const, f: 240, f2: 520, dur: 0.26, delay: d, vol: 0.2 + k * 0.04, a: 0.1, curve: 2 },
      { wave: 'noise' as const, f: 0, dur: 0.28, delay: d, vol: 0.2 + k * 0.05, a: 0.12, lp: 500, lp2: 3500, hp: 200, curve: 2 },
    ]),
    boom(42, 0.5, 0.3),
  ),

  // ---- Foe and boss casts that still played the generic castWarn (11 Dec 2026, sound brief B6). Each says what is coming
  // in the place it plays in; trash wind-ups are short (many foes cast at once), boss ones longer.
  /** A Hound's (and an Andiron's) Snap: a quick snarl and a jaw clack as it lunges its 0.8 s cone. */
  snapWarn: [
    { wave: 'saw', f: 210, f2: 330, dur: 0.36, vol: 0.2, a: 0.02, lp: 2200, vib: [24, 0.06], curve: 1.2 },
    { wave: 'noise', f: 0, dur: 0.34, vol: 0.16, a: 0.1, lp: 3000, hp: 700, curve: 1.3 },
    // A bright rasp on top: the slams and shield blows it lands among sit low, so this is what a phone keeps.
    { wave: 'square', f: 640, f2: 1000, dur: 0.34, vol: 0.06, a: 0.03, lp: 4200, vib: [24, 0.05], curve: 1.3 },
    // And a yelp that climbs: a tone cuts through the noisy slams where a growl alone was 2.6 dB over the Hammerdeep mix.
    { wave: 'tri', f: 1100, f2: 1500, dur: 0.3, delay: 0.04, vol: 0.13, a: 0.03, curve: 1.4 },
    { wave: 'noise', f: 0, dur: 0.03, delay: 0.36, vol: 0.32, lp: 7000, hp: 2000, curve: 3 },
    { wave: 'tri', f: 900, f2: 500, dur: 0.05, delay: 0.36, vol: 0.12, curve: 3 },
  ],
  /** A Crock's (and an Anvil Guard's) Ground Pound: a heavy pot heaved up, the strain rising, a thud at the top. */
  poundWarn: join(
    [{ wave: 'saw', f: 70, f2: 130, dur: 0.75, vol: 0.2, a: 0.3, lp: 900, lp2: 1800, curve: 1.0 },
     { wave: 'square', f: 260, f2: 390, dur: 0.6, vol: 0.07, a: 0.25, lp: 1600, curve: 1.2, trem: [9, 0.4] }],
    [{ wave: 'tri', f: 200, f2: 120, dur: 0.12, delay: 0.62, vol: 0.2, curve: 2.5 },
     { wave: 'noise', f: 0, dur: 0.06, delay: 0.62, vol: 0.22, lp: 2500, hp: 400, curve: 3 }],
  ),
  /** A Warden's Slam (Urn Warden, Bollard, Banded Jar) and the Glass Warden's Glass Shatter: two stamping steps
   *  as it rears up, then a grinding scrape before the ring around it lands. */
  slamWarn: join(
    ...[0, 0.2].map((d, k) => [
      { wave: 'tri' as const, f: 150 - k * 20, f2: 90, dur: 0.11, delay: d, vol: 0.24, curve: 2.5 },
      { wave: 'noise' as const, f: 0, dur: 0.05, delay: d, vol: 0.24, lp: 2000, hp: 350, curve: 3 },
    ]),
    [{ wave: 'noise', f: 0, dur: 0.45, delay: 0.38, vol: 0.2, a: 0.3, lp: 1200, lp2: 4000, hp: 500, curve: 1.2, trem: [30, 0.6] }],
  ),
  /** The Glass Warden's Mirror Ward (interrupt it): a glass rim rubbed into a ringing tone that climbs. */
  mirrorWarn: [
    { wave: 'sine', f: 1320, f2: 1760, dur: 0.9, vol: 0.14, a: 0.25, curve: 1.1, vib: [6, 0.004] },
    { wave: 'sine', f: 1320 * 2.76, f2: 1760 * 2.76, dur: 0.8, vol: 0.05, a: 0.3, curve: 1.3 },
    { wave: 'tri', f: 660, f2: 880, dur: 0.9, vol: 0.1, a: 0.2, curve: 1.2, trem: [7, 0.5] },
  ],
  /** A Twin Jug's Twin Flare: flame sucked in through the jug's neck, then a quick whump. */
  flareWarn: join(
    [{ wave: 'noise', f: 0, dur: 0.4, vol: 0.28, a: 0.3, lp: 600, lp2: 3800, hp: 300, curve: 1.0 },
     { wave: 'sine', f: 180, f2: 360, dur: 0.4, vol: 0.14, a: 0.2, curve: 1.2 }],
    [{ wave: 'noise', f: 0, dur: 0.12, delay: 0.4, vol: 0.26, lp: 3000, lp2: 800, curve: 2.5 }],
  ),
  /** A Twin Jug Rekindles its fallen twin (interrupt it): an ember breathed back to life, three warm notes climbing. */
  rekindleWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.0, vol: 0.16, a: 0.6, lp: 1500, lp2: 5000, hp: 500, curve: 0.9, trem: [18, 0.5] }],
    ...[0, 0.25, 0.5].map((d, k) => [
      { wave: 'tri' as const, f: note(-2 + k * 4), dur: 0.3, delay: d, vol: 0.16 + k * 0.03, a: 0.04, curve: 2 },
      { wave: 'sine' as const, f: note(10 + k * 4), dur: 0.2, delay: d, vol: 0.06, curve: 3 },
    ]),
  ),
  /** The Dowager Bellows' Undertow (interrupt it): water drawn down a drain, a falling gurgle that pulls inward. */
  undertowWarn: join(
    [{ wave: 'noise', f: 0, dur: 1.2, vol: 0.34, a: 0.15, lp: 3200, lp2: 500, hp: 200, curve: 1.0, trem: [6, 0.55] },
     { wave: 'sine', f: 520, f2: 140, dur: 1.2, vol: 0.18, a: 0.1, curve: 1.1, vib: [9, 0.05] }],
    ...[0.15, 0.4, 0.7].map((d, k) => [{ wave: 'sine' as const, f: 900 - k * 180, f2: 500 - k * 100, dur: 0.07, delay: d, vol: 0.12, curve: 2.5 }]),
  ),
  /** The Lensbearer's and the Glass Heir's Glare: a lens shutter snapping open (short: the glare's own sweep follows at 0.45 s). */
  glareWarn: [
    { wave: 'noise', f: 0, dur: 0.04, vol: 0.3, lp: 9000, hp: 3000, curve: 3 },
    { wave: 'sine', f: 2640, dur: 0.3, vol: 0.14, curve: 2.5 },
    { wave: 'sine', f: 3960, dur: 0.22, delay: 0.1, vol: 0.12, curve: 2.5 },
    { wave: 'tri', f: 880, dur: 0.32, vol: 0.12, curve: 2 },
  ],
  /** A Brand (the Brandkeeper's, and the Glass Heir's Twin Brand): an iron heating in a fire, a sizzle and two hot pings. */
  brandWarn: join(
    [{ wave: 'noise', f: 0, dur: 0.9, vol: 0.24, a: 0.5, lp: 4000, lp2: 9000, hp: 2200, curve: 0.9, trem: [25, 0.4] },
     { wave: 'saw', f: 160, f2: 240, dur: 0.9, vol: 0.12, a: 0.4, lp: 1200, curve: 1.0 }],
    ...[0.45, 0.7].map((d) => [{ wave: 'square' as const, f: 1050, dur: 0.12, delay: d, vol: 0.08, lp: 3500, curve: 2.5 }]),
  ),
  /** The Glass Heir's Lens Sweep: one beam swinging across the room, a glassy tone sliding up and back under a hum. */
  lensSweepWarn: [
    { wave: 'sine', f: 900, f2: 2400, dur: 0.5, vol: 0.14, a: 0.1, curve: 1.2 },
    { wave: 'sine', f: 2400, f2: 1100, dur: 0.5, delay: 0.45, vol: 0.14, curve: 1.4 },
    { wave: 'noise', f: 0, dur: 0.95, vol: 0.18, a: 0.45, lp: 2000, lp2: 8000, hp: 1200, curve: 1.0 },
    { wave: 'saw', f: 110, dur: 0.95, vol: 0.08, a: 0.2, lp: 900, trem: [5, 0.5], curve: 1.2 },
  ],
  /** The Iron Uncle's Homeward Hammer: chain paid out and spun, the hammer whirring faster before the throw. */
  homewardWarn: join(
    ...[0, 0.22, 0.4, 0.54, 0.65, 0.74].map((d, k) => [
      { wave: 'noise' as const, f: 0, dur: 0.07, delay: d, vol: 0.12 + k * 0.025, lp: 2400 + k * 500, hp: 600, curve: 1.5 },
      { wave: 'sine' as const, f: 1900 + k * 120, dur: 0.04, delay: d + 0.03, vol: 0.06, curve: 3 },
    ]),
    clang(note(-9), 0.2, 0.5),
  ),
  /** The Banked Queen's Thin Ice: the floor creaking, then sharp cracks racing out in lanes. */
  thinIceWarn: join(
    [{ wave: 'saw', f: 95, f2: 75, dur: 0.6, vol: 0.14, a: 0.1, lp: 1400, vib: [3, 0.08], curve: 1.3 }],
    ...[0.32, 0.46, 0.55, 0.62, 0.68].map((d, k) => [
      { wave: 'noise' as const, f: 0, dur: 0.035, delay: d, vol: 0.34 - k * 0.03, lp: 9000, hp: 1800, curve: 3 },
      { wave: 'sine' as const, f: 3200 - k * 250, f2: 1600, dur: 0.06, delay: d, vol: 0.08, curve: 3 },
    ]),
  ),
  /** The Iron Uncle's Choir of Iron wind-up: hanging irons set humming, a swelling beat between two close tones. */
  choirWarn: [
    { wave: 'sine', f: note(-5), dur: 1.2, vol: 0.16, a: 0.7, curve: 0.9 },
    { wave: 'sine', f: note(-5) * 1.012, dur: 1.2, vol: 0.16, a: 0.7, curve: 0.9 },
    { wave: 'tri', f: note(2), dur: 1.1, vol: 0.12, a: 0.6, curve: 1.0, vib: [5, 0.01] },
    { wave: 'sine', f: note(2) * 2.76, dur: 0.9, vol: 0.05, a: 0.5, curve: 1.2 },
  ],
  /** A room's seals start their Court Ward (break them before it lands): a low hum with three dull bell tolls. */
  sealWard: join(
    [{ wave: 'tri', f: 147, dur: 1.4, vol: 0.08, a: 0.3, curve: 1.2, trem: [3, 0.3] }],
    ...[0, 0.35, 0.7].map((d) => clang(note(-14), 0.16, 0.5).map((v) => ({ ...v, delay: (v.delay ?? 0) + d }))),
  ),
  // ---- Foe swings (FOE_SWING, 11 Dec 2026; were silent, only a landed hit played `hurt`). Ordinary, quiet and short:
  // a pack can swing at once. The draw-back fills the wind-up; the whoosh falls on the swing itself.
  /** A trash foe's swing (0.3 s wind-up): a short grunt of a draw-back, then a dull whoosh. */
  foeSwing: join(
    [{ wave: 'saw', f: 150, f2: 200, dur: 0.12, vol: 0.06, a: 0.03, lp: 1300, curve: 1.5 }],
    whoosh(900, 3200, 0.16, 0.13).map((v) => ({ ...v, delay: 0.22 })),
  ),
  /** A boss's melee swing at its tank (0.8 s wind-up): a heavy haul back, then a broad low whoosh as it comes round. */
  bossSwing: join(
    [{ wave: 'saw', f: 70, f2: 110, dur: 0.6, vol: 0.12, a: 0.35, lp: 900, lp2: 1500, curve: 1.0 },
     { wave: 'noise', f: 0, dur: 0.5, vol: 0.08, a: 0.35, lp: 800, lp2: 1800, hp: 250, curve: 1.0 }],
    whoosh(700, 2600, 0.28, 0.2).map((v) => ({ ...v, delay: 0.62 })),
  ),
} satisfies Record<string, Recipe>;

export type SoundId = keyof typeof SOUNDS;

/**
 * Must-hear cues (PRIORITY in cues.ts) that came out quieter than the rest on a
 * phone speaker, and how many dB they are raised by. tools/busycheck.ts found them
 * buried in 4-hero fights; tests/audio.test.ts keeps every priority cue at or above
 * PHONE_FLOOR_DB so a new warning can't fall below the pack.
 */
export const PHONE_FLOOR_DB = -26.5;
// Polish pass (22 Nov 2026): busycheck with the skills team's t8 heroes (HEROES=heroes-r2 HERO_FILE=hero-t8-0.json) found
// ten warnings under 6 dB over the mix in the Crucible, Hammerdeep, Coldmarrow and Wrackline; each is lifted to about 6.5 dB.
const PHONE_LIFT: Partial<Record<SoundId, number>> = {
  // Phase 11: the Ember Spitter's lob and the Ashbuck's charge are cast wind-ups, so they must clear the phone floor (measured -30.1 and -29.6 dB).
  spitLob: 4.5,
  // +2 (Phase 16): it was 4.0 dB over the Foundry mix, under the slams (busycheck t8 heroes, SEEDS=1-24, n=8).
  chargeWindup: 6.0,
  // The Ashvents' Bellow Slam wind-up was 4.0 dB over the mix (busycheck SEEDS=1,2, n=16). +1.3 (25 Nov): QA's Ysmeret v2 pass
  // measured it 5.2 dB over the duo mix; lifted to about 6.5 dB.
  bellowWarn: 4.3,
  // YSMERETV2's lone-flame warning shares the ash vent's hiss, which is -29.4 dB alone; raised above the floor (-25.4 dB).
  flameAlone: 4.0,
  // Kiln Draw's inhale is a cast wind-up: right on the floor (-26.5 dB) and only 3.7 dB over the Kiln mix at +1.0.
  kilnDraw: 4.0,
  // The Sluicetide's turn is a must-hear push warning (measured -31.0 dB; 5.7 dB over the Foundry mix at +5.5, so +6.5).
  tideTurn: 6.5,
  // Glintfall's wind-up is a cast start (measured -28.6 dB).
  glintWarn: 3.0,
  ebbPull: 1.9,
  // Hessa's Outsurge (Phase 12 W1): -26.9 and -29.2 dB alone; raised again to about 6.5 dB over the Wrackline mix (busycheck SEEDS=4,5).
  outsurgeWarn: 4.0,
  outsurgePull: 5.0,
  // Hessa's Whirl (Phase 15 Y3).
  whirlWarn: 5.0, whirlPull: 5.2, // level with the Outsurge's pair
  // Ondrel's Ironload wind-up (Phase 12 W2) is a cast start: -33.5 dB alone and 1.0 dB over the Hammerdeep mix (busycheck SEEDS=1,3,9, n=13); now creaks and rattles in the phone band too.
  ironloadWarn: 10.5,
  // Oskel's Die Cut wind-up (Phase 12 W2) is a cast start: -27.3 dB alone.
  dieCutWarn: 2.0,
  // Grandmother Slag's Brimming (Phase 12 W3) opens with a cast start: -29.7 dB alone, mostly a low churn.
  brimWarn: 4.0,
  // Old Vorhulm's Banked Coals (Phase 12 W3): 5.4 dB over the Hoard mix (heroes-r2 t8, SEEDS=1,2,7, n=32).
  bankWarn: 1.5,
  // The Colossus's Plate Shift (Phase 12 W3) is a cast start: -28.7 dB alone.
  // The Regent's Summons call (Phase 12 W3) is a cast start: -27.1 dB alone.
  summonsWarn: 3.5, // and 5.2 dB over the Flue mix at +2.0 (heroes-r2 t8, SEEDS=1-6, n=46)
  // Ysmeret's Twin and Wandering Vents: 4.1 and 3.2 dB over the Ashvents mix with heroes-r2 t8 (SEEDS=1-4, n=9 each), right on the floor alone.
  ventWarn: 3.0,
  wanderVentWarn: 4.0, // 5.5 at +3.0
  // Phase 13 E4 raid vents, matched to the other vent sets (warns about -30, stings about -31 dB on a phone).
  hoardVentWarn: 1.8,
  flueVentWarn: 2.6,
  layoutSlag: 5.0,
  layoutSmelt: 3.0,
  layoutAsh: 1.0,
  // Phase 13 stones stings, level with layoutPillars (about -30.5 dB on a phone).
  stoneSlag: 6.9, stoneBone: 4.2, stoneIngot: 3.0, stoneBrick: 8.6, stonePumice: 4.6,
  plateShiftWarn: 4.0, // and 5.7 dB over the Smeltery mix at +3.0 (heroes-r2 t8, SEEDS=1-6, n=14)
  haulWarn: 8.9,
  ladleWarn: 3.4,
  lastEmberWarn: 2.5,
  namedSpawn: 2.1,
  // Phase 14: the marked foes' calls and the arena-event warnings, at or above PHONE_FLOOR_DB like every must-hear cue.
  namedKillBrood: 1.6,
  bashWarn: 7.2, glance: 4.0, // U2 Ashwall: the wind-up 6.1 dB over the Kiln mix (busycheck t8 heroes, SEEDS=1-16, n=9), level with chargeWindup; the glance a little over plateHit, under the plain hit
  anchorWarn: 4.5, anchorDrop: 3.0, anchorWeigh: 3.0, // U2 Ballast: the wind-up ~8 dB over the Foundry mix (busycheck t8 heroes, SEEDS=1-24); drop and weigh ordinary
  gaze1: 3.0, gaze2: 3.0, gaze3: 3.0, gaze4: 3.0, gaze5: 3.0, searingWarn: 3.0, // U2 Lampeye: see busycheck in the PR
  dimhornCall: 4.5, dimhornSilenced: 2.0, // U2 Dimhorn: the call 7.8 dB over the Coldmarrow party mix (t8 heroes, forced, callAt 2, n=14), 20.2 solo
  conchWarn: 4.0, conchSwell: 2.0, // U2 Conchblower: the shell note 10.9 dB over the Wrackline party mix (t8 heroes, forced, n=161), 17.0 solo
  packWake: 5.0, packWakeExtra: 5.0, doorSeal: 2.0, catchBreath: 2.0, // Halls: see busycheck HALLS=1 in the PR
  grateWarn: 3.0, grateDrop: 3.0, grateLift: 2.0, // Halls H2b room lock
  echoSting: 1.0, // U1 echo: about -29.6 dB, under every warning it rides with (busycheck, Kiln t8, echoes forced, seeds 1-8: the move's own warning loses 0.1 dB with it)
  titheWarn: 3.0, titheShared: 3.5, titheMissed: 2.0, // Y3 Tithe: warning 6.3 dB over the Flue raid mix (busycheck t8 heroes, SEEDS=1-6, n=67); missed 6.1 dB (TITHE.need forced to 9 so every one misses, SEEDS=1-3, n=18); shared level with soakOk
  millWarn: 5.0, millStart: 3.0, millGrind: 4.5, millEnd: 4.0, // Y3 Millstone: the warning 6.8 dB over the Smeltery raid mix (busycheck t8 heroes, SEEDS=1-6, n=24); start level with slam, the grind (every 0.5 s) a little under it
  inhaleWarn: 5.5, inhaleDraw: 3.0, inhaleEnd: 4.0, // Y3 Inhale: warning 6.9 dB and in-breath (priority) 7.9 dB over the Hoard raid mix (busycheck t8 heroes, SEEDS=1-6, n=51); the all-clear a quieter exhale
  overflowWarn: 4.1, overflowRise: 2.4, overflowEbb: 2.0, // Y3 the Overflow: warn 6.5 dB and rise 7.1 dB over the Crucible raid mix (busycheck t8 heroes, SEEDS=1-6, n=37); the ebb a quieter all-clear
  punchLineWarn: 3.5, punchHit: 1.5, // Y3 Punch Line: the wind-up level with dieCutWarn, each punch level with slam
  rollVentWarn: 4.0, ventRollNext: 2.7, ventRollLast: 2.4, // Y3 Rolling Vents: the opening level with wanderVentWarn, each next vent a little under it
  homeOut: 7.0, homeBack: 4.2, // Y3 Homeward Hammer: the throw near slam, the ring-and-return (priority) lands with the circle's slam, so it sits 6.6 dB over the Hammerdeep mix (busycheck SEEDS=1,3,9, n=11)
  rimeRise: 2.0, rimeCrackle: 7.0, // Y3 Creeping Rime: the swell (after its 1.4 s wait) near slam, the crackle a little under lavaSizzle
  steamMoveWarn: 3.0, steamMoveOpen: 0.4, // Y3 Sealed Vents: the warning level with tideTurn, the burst level with slam
  lightSwing: 3.2, // Y3 Carried Light: level with slam
  turnFireWarn: 5.5, turnCone: 2.1, // Y3 Turning Fire: the warning near the Kiln's other boss calls, each cone level with slam
  // Phase 15 Y2 raid landings, level with the others (cave-ins about -28.5, surges about -26 dB).
  caveInSlag: 1.6, caveInBone: 1.5, caveInIngot: 1.8, caveInBrick: 2.5, surgeSlag: 2.2, surgeHoard: 1.5, surgeTuyere: 0.6, surgeFlue: 3.5,
  dungeonStir: 4.5, // about -30.5 dB counting its 0.6 s lead-in, level with layoutPillars
  // Phase 15 Y1 waves: the warning 1.5 dB over the floor (landing slams mask it: busycheck WHO), 6.8 dB over the Foundry and Pressworks mix; the start calls and landing about -28 dB, over a layout sting.
  reinforceWarn: 4.8, wavePincer: 3.7, waveRing: 6.0, reinforceLand: 2.8,
  seenNew: 1.7, // level with unlock (-23.8 dB)
  newBest: 3.5, // 11 Dec batch step 4, the mastery card's new-best chime: -27.3 dB raw, lifted level with unlock (-23.8 dB)
  blueprint: 2.4, // 1.0 CP4 Blueprint sting: -26.2 dB raw, lifted level with unlock (-23.8 dB)
  // X3 part 2 landings, level with the solo dungeons' (cave-ins about -28.5, surges about -26 dB).
  caveInDeep: 1.8, caveInAsh: 3.0, caveInPress: 2.2, surgeDeep: 2.0, surgeAsh: 2.3,
  namedBrood: 2.1, namedSmolder: 2.1, ventSurgeWarn: 2.0, coldSnapWarn: 2.8, highWaterWarn: 5.9, caveInWarn: 6.0, // cave-in +1.5 and surge +1.0 for raid trash (Y2): party sounds held them near 6 dB over the mix
  phase: 2.2,
  phaseIce: 5.9,
  phaseMaelra: 0.7,
  phaseOndrel: 1.2,
  phaseRaid2: 9.0,
  phaseRaid3: 3.3,
  phaseShadow: 1.8,
  // +1.8 (25 Nov): QA's Ysmeret v2 pass measured her split sting 4.7 dB over the duo mix; lifted to about 6.5 dB.
  phaseYsmeret: 3.5,
  // Rare and important (once a boss fight), and it lands mid-fight: tools/busycheck.ts had it at about 0 dB over the rest.
  // Raised again (22 Nov W5 polish): 3.4-7.2 dB over raid and group mixes at +4 (heroes-r2 t8, SEEDS=1-4, n=13).
  revivesSpent: 6,
  // You're down: 2.6 (Ashvents, n=2) and 3.4 (Crucible, default gear, n=9) dB over the mix in busycheck, 22 Nov.
  selfDown: 4.0, // and 3.7 / 4.6 dB at +2.0: it lands on the same tick as the hit that downs you
  reviveStart: 2.1,
  rivetsWarn: 3.0, // 4.7 dB over the Pressworks mix at +1.4 (busycheck, 22 Nov)
  scatterWarn: 6.0,
  shadowCoal: 0.6,
  shadowSlag: 1.5,
  shoalCall: 4.5,
  sinkWarn: 5.7,
  snufferTide: 4.0,
  stampWarn: 1.6,
  wheelWarn: 3.6, // was 2.8 (5.6 dB over the Smeltery raid mix, crit and bulwarkSlam over it); now 6.4 dB (busycheck t8 heroes, SEEDS=1-12, n=17)
  phaseWheel: 3.8, // was 2.3 (4.9 dB); now 6.3 dB over the Smeltery raid mix (same check, n=12)
  allyDown: 4.8,
  anvilWarn: 1.2,
  enrage: 1.9,
  // Epic bosses (11 Dec 2026): the Fury sounds replace castWarn (-22.7 dB on a phone), so each is lifted to about -24 dB,
  // a little under it, measured with tools/mixcheck phoneDb (before: crack -24.9, fury -25.2, gust -27.0, flare -25.2,
  // tide -28.9, afterstroke -27.5, platen -26.6, swipe -25.8, ripple -27.0).
  bossCrack: 1, furyStep: 1.2, gustWarn: 3, allFlareWarn: 1.2, tideLaneWarn: 4.9, afterstrokeWarn: 3.5, platenWarn: 2.6, swipeWarn: 1.8, rippleWarn: 3,
  // B6 casts (11 Dec 2026): each replaces castWarn (-22.7 dB), so the boss wind-ups sit about -24 dB like the Fury ones and the
  // trash wind-ups about -24.5 (tools/mixcheck phoneDb; before: snap -29.8, pound -33.2, slam -35.3, mirror -25.5, flare -28.4,
  // rekindle -28.5, undertow -26.4, glare -25.8, brand -29.2, lens sweep -25.4, homeward -31.7, thin ice -32.5, choir -26.4).
  snapWarn: 4.0, poundWarn: 8.7, slamWarn: 10.8, mirrorWarn: 1.0, flareWarn: 3.9, rekindleWarn: 4.0, glareWarn: 1.3, brandWarn: 4.7,
  undertowWarn: 2.4, lensSweepWarn: 1.4, homewardWarn: 7.7, thinIceWarn: 8.5, choirWarn: 2.4,
  // Ordinary: the seals' ward about -30 dB (an ordinary room sound); a trash swing about -36 (under hurt's -28, near the heroes'
  // own swings), a boss swing about -32 (raw -38.7, -40.6, -36.9).
  sealWard: 8.7, foeSwing: 4.6, bossSwing: 4.9,
  // Raid 4, the Flue: its must-hear cues, lifted to about 6.5 dB over a t8 party fight (tools/busycheck.ts HEROES=heroes-r2).
  decreeOnMe: 6.3,
  phaseEdict: 4.5,
  phaseAbdication: 2.9,
};
for (const [id, db] of Object.entries(PHONE_LIFT) as [SoundId, number][]) {
  const g = Math.pow(10, db / 20);
  (SOUNDS as Record<SoundId, Recipe>)[id] = SOUNDS[id].map((v) => ({ ...v, vol: (v.vol ?? 0.5) * g }));
}
