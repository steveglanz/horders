/**
 * Sim numbers the 3D view needs, copied rather than imported: importing them from sim/world.ts pulls ~14 kB
 * (~5 kB gzipped) of the sim into dist/hd2d.js (measured 23 Nov: 660.47 -> 674.23 kB). tests/hd2dconsts.test.ts
 * fails if any copy drifts from sim/world.ts, so a retune can't go out of sync unnoticed.
 */
export const SIM = {
  /** ROLL.time: seconds a dodge roll lasts (the 48 px heroes' roll frames). */
  rollTime: 0.3,
  /** SLAG_KIT.cannonRange: how far the Slagbinder's Cannon shot carries (its tracer's length). */
  cannonRange: 460,
  /** BALLAST.plantDelay: seconds in reach before the Ballast drops anchor. */
  ballastPlant: 0.8,
  /** LAMPEYE.full: the Lampeye's gaze at which it starts its Searing Look. */
  lampeyeFull: 6,
  /** DIMHORN.callAt: seconds in the dark before the Dimhorn sounds its Dark Call. */
  dimhornCall: 7,
  /** OVERFLOW.safeR: how far from Grandmother Slag the Overflow leaves dry floor. */
  overflowSafeR: 190,
  /** OVERFLOW.warn: seconds the Overflow warns before it rises. */
  overflowWarn: 2.5,
  /** HALLS.corridor (sim/halls.ts): corridor width on a Halls map. */
  hallsCorridor: 160,
  /** HALLS.reach: a sleeping pack wakes when a hero steps this close; its red ring's radius. */
  hallsReach: 200,
  /** HALLS.showRing: the ring shows only with a hero this close. */
  hallsShowRing: 400,
  /** DOOR_ROOM: the room index of the boss door's alcove. */
  hallsDoorRoom: 6,
  /** ONDRELV2.r: the radius of a burning slag patch. */
  ondrelSlagR: 80,
  /** ONDRELV2.burstR: a patch's burst radius in the last heat. */
  ondrelBurstR: 110,
  /** ONDRELV2.glow: seconds a patch glows before it bursts. */
  ondrelGlow: 2.5,
  /** OSKEL.rivetRadius: a Rivets ring's radius (how the 3D view knows a Rivets ring from other red circles). */
  oskelRivetR: 60,
  /** FOE_SWING.wind: seconds a foe winds up before its swing lands (the rear-back pose and the red arc). */
  swingWind: 0.3,
  /** FOE_SWING.reach: how far past its own radius and the hero's (12) a foe's swing reaches. */
  swingReach: 14,
  /** FOE_SWING.arc: the swing's wedge, in radians. */
  swingArc: 1.9,
  /** FOE_SWING.bossWind: a raid boss's swing wind-up. */
  swingBossWind: 0.8,
  /** ONDREL.gripReach: the Iron Uncle's Slag Grip wedge reaches this far past his edge (batch 15 step 9b), not swingReach. */
  gripReach: 30,
  /** PLANT.settle: seconds a ranged hero stands still before its basic attack is at full power (the planted glow). */
  plantSettle: 0.08,
  /** PLANT.classes: the heroes that plant to shoot. */
  plantClasses: ['emberwright', 'lumen', 'slagbinder'] as readonly string[],
} as const;

/** How far past its own radius and the hero's a foe's swing wedge reaches (World.runSwing, World.runOndrel's Slag Grip). */
export function swingReachFor(kind?: string): number {
  return kind === 'ondrel' ? SIM.gripReach : SIM.swingReach;
}
