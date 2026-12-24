/**
 * The opening (CP3, docs/design/opening.md): a new save's first run, in the Kiln at tier 1. Four small rooms on the
 * tutorial map (sim/halls.ts genTutorial), each teaching one answer, then the Kiln Mother. You can't lose it: the hero's
 * health never drops below 1 (World.hurtPlayer), and the blows that would have felled you are counted (floorSaves).
 * Pillar 2 (read it, answer it).
 */
import type { EncounterId } from './dungeon';
import type { EnemyKind } from './enemies';
import type { KilnSay } from './kilnmother';

export const FIRST_DELVE = {
  /**
   * One answer per room (opening.md, "The opening, beat by beat"): R1 three hounds (your attack and Q), R3 one slammer
   * (red on the floor: roll), R5 one caster (a blue bar: Quench), then the Kiln Mother.
   */
  route: ['pack', 'wardens', 'brute', 'kilnMother'] as EncounterId[],
  /** Foes per kind in the opening's rooms, in place of the encounter's own counts (no trash doubling either). */
  counts: { cinderhound: 3, husk: 1 } as Partial<Record<EnemyKind, number>>,
  /** Banner names for rooms whose count above makes the encounter's own name wrong (kid playtest 13 Dec: "Urn Wardens" for one). */
  names: { wardens: 'The Urn Warden' } as Partial<Record<EncounterId, string>>,
  /** R1's hounds are bigger and slower than the normal pack, and don't lunge (red is taught in R3). */
  hound: { speed: 0.7, size: 1.3 },
  /** R3's slammer slams every this many seconds. */
  slamEvery: 5,
  /**
   * Health per kind on top of `hp`, so each room lasts about as long as the spec asks: the slammer through about 4 slams,
   * the caster through about 3 casts (opening.md).
   * cinderBrute 0.8 -> 2.4 (14 Dec 2026): with plant-to-shoot (#1189) every class killed the Crock after ONE Ground
   * Pound (bot, seeds 1-12: 1.0-1.5 casts), and that cast goes to the roll freeze, so the Quench freeze slipped to the
   * Kiln Mother's Fire Rings after Combustion. At 2.4: Ember 2.5, Cutwick 2.5, Slag 2.7, Lumen 3.0, Bulwark 4.1 casts.
   */
  kindHp: { cinderhound: 1, husk: 1.5, cinderBrute: 2.4 } as Partial<Record<EnemyKind, number>>,
  /** A Quenched cast staggers the caster: it takes `taken` times the damage for `time` seconds (R5, opening.md). */
  stagger: { time: 3, taken: 2 },
  /** Foe health and damage multipliers for the opening. */
  hp: 0.85,
  dmg: 0.5,
  /**
   * Batch 15 step 13a1 (docs/design/fight-danger.md): the rooms hit for real. They can't be lost (the 1-health floor,
   * opening.md rule 1), so in the rooms only, every hit on the hero is `hit` x (on top of `dmg`) and walking foes walk
   * `walk` x faster (FOE_PACE's walk), R1's hounds `houndWalk` x (so they stay slower than a normal pack's). The Kiln Mother's fight keeps its own
   * numbers, and the hero walks through her door at full health (`doorHeal`), so what the rooms take doesn't carry in.
   */
  room: { hit: 3, walk: 2.4, houndWalk: 1.4, doorHeal: true },
  /**
   * The Kiln Mother's health share in the opening (with `hp` on top), tuned so her short fight lasts about 60-90 s.
   * 2.7 -> 2.5 (27 Nov 2026, CP3 panel: 2 of 3 testers called her a sponge with a dead last 15 s): tools/kmfight.ts
   * FIRST=1 ULVL=1, 20 seeds, median 71 -> 65 s at average skill, 70 -> 65 s at novice, range 58-81 s.
   */
  bossHp: 2.5,
  /**
   * The short Kiln Mother (opening.md, "The short Kiln Mother"; World.runKilnOpening). Stage 1 to half health: a Swipe
   * every swipeEvery[0] s, shown swipeShow s ahead. Stage 2: a Swipe every swipeEvery[1] s plus one blue cast (Kiln
   * Ripple, interruptible) every castEvery s, the first castFirst s into the stage (after her stage line has been read); un-Quenched it lands as one light
   * ring (rippleDamage, before `dmg`). Her Swipe reaches past a caster's usual range, so the roll is the answer from
   * anywhere in front of her; her sides and back are safe. Engineering's picks: swipeFirst, castFirst, the reach, arc
   * and damages.
   */
  boss: {
    /** Epic bosses (BOSS_FURY): 0.5 -> 0.6, so her blue cast comes with her second Fury step. */
    stage2At: 0.6,
    swipeEvery: [6, 8] as [number, number],
    swipeFirst: 3,
    swipeShow: 1.2,
    swipeReach: 340,
    swipeArc: (90 * Math.PI) / 180,
    swipeDamage: 24,
    /** Combat pass step 2: her Swipe aims this share of the hero's run over its wind-up ahead of them. */
    swipeLead: 0.7,
    castEvery: 12,
    castFirst: 6,
    castTime: 3,
    rippleDamage: 30,
  },
  /**
   * Epic bosses step 2 (Steve 11 Dec: "fight first boss, lose because she's way too difficult for your starter character",
   * then an upgrade, then "a re-match where its still hard but actually beatable"). Fight 1: the boss fight has no 1-hp
   * floor (the rooms keep it), and her health (`hp`, on top of bossHp) and every hit in her fight (`hit`) are raised.
   * Full-build playtest 13 Dec: the kid's fight 1 ran ~2 min (bots 109-129 s, 30-50 s of it after the Boil-over), so
   * fight 1 boils over at `boilAt` s (not boil.at), steps `boilStep` per BOIL.every and pulses every `pulseEvery` s:
   * lost inside the 60-90 s fight budget. The rematch keeps boil's numbers.
   * 14 Dec (Steve: replaying her after a sure loss felt bad): fight 1 is now meant to be won with Combustion, which lights
   * at half her health (`midFire`). hp 2.6 -> 1.5 and her Boil-over back to boil's numbers (80 s, step 0.5, pulse 2.5).
   * Probe (Emberwright, seeds 1-8): average bot 8/8 wins, median 80 s (73-92), lit ~57 s in; novice 6/8, 79 s (67-85).
   * Without the mid-fight Combustion the same numbers give novice 2/8 (84-92 s), so lighting it is the fight's turn.
   */
  lose: { hp: 1.5, hit: 1.5, boilAt: 80, boilStep: 0.5, pulseEvery: 2.5 },
  /**
   * The rematch (WorldOptions.rematch): straight in at the boss door with `levels` Sparks to pick (the door's level 4),
   * Combustion in hand (`upgrade`). Her health share `hp` and hits `hit`; each rematch after the first takes `retry` off
   * her health, down to `minHp` of it. 14 Dec: left at 1.6 (fight 1 is now 1.5 with Combustion only from half her health;
   * the rematch has it from the start). 1.3 was tried and made the rematch resume test diverge after the replay: that was
   * the test's bot (its plant timing lives outside the World), not the game; fixed 15 Dec (batch 3 step 1), and
   * tests/runlog-rematch.test.ts now replays the rematch tick for tick at 1.3 and 1.6, so hp is free to tune.
   * 24 Dec: 1.6 -> 1.5 with the Emberwright's shorter reach (EMBER_REACH); the bots win as often as before (seeds 1-128: 68 -> 64).
   */
  rematch: { levels: 3, hp: 1.5, hit: 1.5, retry: 0.1, minHp: 0.6 },
  /**
   * Her Boil-over in the opening (both fights): at `at` s into her fight every hit lands `step` harder each BOIL.every
   * s (from its second step, as in the remade fight), and the heat rolls through the whole room every `pulseEvery` s
   * (a red ring shown `pulseShow` s ahead, `pulseDamage` before the multipliers). It's what fight 1 is lost to: without
   * Combustion the starter can't bring her down before it, and the countdown on her plate shows it coming.
   */
  boil: { at: 80, step: 0.5, pulseEvery: 2.5, pulseShow: 1.2, pulseDamage: 14 },
  /**
   * Fight 1's turn (Steve 14 Dec: "when you get the boss to like 50% health, that's when you unlock combustion and you
   * don't necessarily lose 100% of the time"): at `at` of her health the upgrade below lights mid-fight (World.midFireAt),
   * ready to press, and the game freezes on its button once (client OpeningCoach hold 'fire'). A loss still goes to the
   * rematch at her door, Combustion in hand.
   */
  /**
   * `quiet` (batch 15 step 13a1): her lines wait this many s after it lights, so none of them takes the banner from
   * "Combustion is lit!" (a stage line due on the same tick replaced it once the rooms changed how runs reach her).
   * `heatTop`: the most Heat the hero holds as it lights, so an Overheat can't vent it before the press.
   */
  midFire: { at: 0.5, quiet: 3, heatTop: 90 },
  /** The one lit upgrade on the Forge after fight 1 (or after winning it anyway): this action-bar slot opens early. */
  upgrade: { slot: 2 },
  /** Her lines in the opening (opening.md), in place of the seed's pick from sim/content/kilnmother.ts. */
  says: {
    enter: "A thief from Wick. I thought you'd all gone cold.",
    stage2: 'Mind the pots. I fired every one of them.',
    sheFalls: 'Take it, then. I can always make more than you can carry.',
  } as Partial<Record<KilnSay, string>>,
};

/**
 * The opening's banner line for each room, in place of the fight's usual tip (opening.md coach lines). `_q` (the hero's first
 * button) is no longer named here since batch 16 step 5c; callers still pass it. `quench` is the interrupt or stun (action slot 4, the blue
 * button): Quench, Kick, Shield Toss, Hush or Clinker. F opens at character level 1 (SLOT_UNLOCK, #898); with `quench`
 * left out the caster's line teaches stepping out of the cast instead. `rematch`: the Forge upgrade's name in a rematch.
 * `ranged`: a hero that shoots only while standing (PLANT classes).
 * R3's red and R5's blue lines show at the moment they're needed (client/coach.ts), so their rooms open on an empty line.
 */
export function coachLine(encounter: EncounterId, quench?: string, _q = 'Flame Wave', rematch?: string, ranged = false): string | undefined {
  // Epic bosses step 2: the rematch's one line points at the Forge's new button.
  if (encounter === 'kilnMother' && rematch) return `${rematch} is lit. Tap it when she cracks.`;
  switch (encounter) {
    // Batch 16 step 5c (19 Dec panel: a new player stood still as told and the hounds took 120 -> 23; no line named
    // Roll before R3): the room's line names Roll before the first bite. Q is taught by the coach's cast line on its
    // own button (client/coach.ts castLine). Words open to Steve's veto.
    // Batch 16 step 5x (kid, survivors fan: this line and "Stand still to shoot" read as two rules): a ranged hero
    // (`ranged`, PLANT) shoots only while it stands, so its line says that first.
    // Batch 16 step 5zzv (kid, 5zzr panel: "Stand still" against "Roll away"): one order with its exception, in the
    // tip's own words.
    case 'pack': return ranged ? 'Stand still to shoot. If a hound gets close, Roll, then stand again.' : 'Your attack fires on its own. Hounds bite up close: Roll away.';
    case 'wardens': return '';
    case 'brute': return quench ? '' : 'The bar over the Brute is a cast. When it fills, the Brute pounds the ground: step out of the ring.';
    case 'kilnMother': return quench ? 'Roll out of the red. Quench her blue cast.' : 'Roll out of the red.';
    default: return undefined;
  }
}

const QUENCH_DOES = (name: string) => (name === 'Quench' ? 'to splash water and stop it' : 'to stop it');

/** The coach's lines at the moment they're needed (opening.md): the first slam, the first blue cast, the first draft. */
export const OPENING_LINES = {
  /** Batch 4 step 4 (14 Dec panel issue 5): the freeze also takes a push of the stick, so the line says so. */
  roll: 'Red on the floor is a hit coming. Tap Roll or flick the stick to get out.',
  rollKeys: 'Red on the floor is a hit coming. Press Space to roll out.',
  /** The Dodge setting on "Flick the stick" (no Roll button on a phone). */
  rollFlick: 'Red on the floor is a hit coming. Flick the stick fast to roll out.',
  /**
   * Batch 4 step 4 (kid panel 14 Dec: "Quench" was never explained): the line says what Quench is (water, world.md
   * "Quench"); another class's stop (Kick, Hush...) keeps the plain "to stop it".
   */
  quench: (name: string) => `A blue bar is a cast. Tap ${name}, the blue button, ${QUENCH_DOES(name)}.`,
  quenchKeys: (name: string, key: string) => `A blue bar is a cast. Press ${key} for ${name}, the blue button, ${QUENCH_DOES(name)}.`,
  /** The first Spark draft (batch 4 step 4): what a Spark is, in place of the level line. */
  draft: 'Sparks are power-ups for this delve. Pick one.',
  /** Batch 16 step 5zzzs: the same over a "Catch two Sparks" screen, which said "Pick one." under it. */
  draftTwo: 'Sparks are power-ups for this delve. Pick two.',
  /** Under it, lit, on the first draft only: the kid never held a card, so never read its details. */
  draftHold: 'Hold a card to read more about it.',
  draftHover: 'Point at a card to read more about it.',
  /**
   * The opening's first "cast" line, on the first button once the hero can pay for it (batch 4 step 4: "HEAT, 0 to 45
   * with no clear goal"). `res` is the class's resource (Heat for the Emberwright).
   */
  // Batch 16 step 5q (new player, kid: "is more Heat good or bad?"): the line says it is fuel.
  cast: (res: string) => `${res} is your skill fuel. It builds as you fight: tap to spend it.`,
  castKeys: (res: string, key: string) => `${res} is your skill fuel. It builds as you fight: press ${key} to spend it.`,
  /** Fight 1, at half her health (FIRST_DELVE.midFire): the Forge's upgrade lights, and the game freezes on its button. */
  fire: (name: string) => `${name} is lit! Tap it for a big hit.`,
  fireKeys: (name: string, key: string) => `${name} is lit! Press ${key} for a big hit.`,
  /** The Hearthkeeper, on the first Quench. */
  firstQuench: 'It fears water. Of course it does.',
};
