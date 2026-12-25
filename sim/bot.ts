/**
 * A simple autopilot used by tests and balancing scripts: kites away from the
 * horde, steps out of boss telegraphs, and drafts talents by a fixed priority.
 */
import { datan2, dcos, dhypot, dsin, sq } from './dmath';
import { TOGETHER, YSMERETV2, OSKELV2, ARENA, ASHWALL, BALLAST, DIMHORN, LAMPEYE, RAID_ECHO, SUMMONS, PARRY, SLAG_KIT, BRIM, OVERFLOW, INHALE, MILL, COLD, Enemy, Input, IRONLOAD, ONDRELV2, Telegraph, KILN_TURN, CREEPING_RIME, REVIVE_RADIUS, WRACK, World, ALT_KIT, versionLive, QUEEN_FURY, FILL_BOT_AIM, FILL_LEASH, EMBER_REACH, LUMEN_REACH } from './world';
import { ClassId, SPARKS, TALENTS, TalentId, isChangeSpark, fusesWith } from './content/emberwright';
import { ALT_BY_ID, AltId } from './content/classes';
import { SET_TUNING } from './content/sets';
import type { RelicId } from './content/relics';
import { BOT_WALK_STEP, HALLS, HallsPack, PackRole, WAY_NONE, WayMemo, clearWalk, grateCut, hallsWay, inside, roomGap, roomInward, wallPush } from './halls';
import { like } from './content/enemies';

export const BOT_PRIORITY: TalentId[] = [
  'brushFire', 'pokerStep', 'redSpill', 'shearSpin', 'rimRush', 'spikeBloom', 'noonFlash', 'lampWalk', 'crackLine', 'hotCoat',
  'conflagration', 'phoenixLance', 'ringOfAsh', 'cinderTide', 'searingBloom', 'ashenMantle', 'extraOrb', 'quickcast', 'ignition', 'searingBurn', 'heatSink',
  'pyroclasm', 'kindledGround', 'emberRain', 'cinderSkin', 'blazingSpeed', 'rollingInferno', 'searingFocus', 'mend',
  'flicker', 'magnetism', 'ventFed',
  'brightWick', 'deepSmoulder', 'emberCarpet', 'fastFuse', 'sootCloak', 'bankedFire', 'longKindle', 'closeWarmth',
  // Duskblade
  'crimsonTide', 'bladeStorm', 'riposte', 'openVeins', 'killingRhythm', 'shadowSlip', 'exsanguinate', 'flurryStep', 'serratedEdge', 'quickBlades', 'thirst', 'hemorrhage', 'longReach', 'thickHide',
  'momentumFlow', 'precision', 'deepCuts', 'counterstep', 'secondWind', 'evasion', 'nimble', 'readTheLane',
  'slowDrip', 'lightGrip', 'keenLunge', 'hungrySteel', 'lowStance', 'quietMend', 'turnedBack', 'sharedBreath',
  // Bulwark
  'warpath', 'thornwall', 'unbreakable', 'shieldWake', 'grudge', 'ironVigil', 'wideSweep', 'spikedShield', 'shieldEcho', 'ward', 'vengeance', 'holdTheLine',
  'batteringRam', 'lastStand', 'momentum', 'backToStone',
  'hardKnocks', 'grimTally', 'rivetedPlates', 'broadShoulders', 'fullWeight', 'slowPulse', 'leeSide', 'broadBack',
  // Lumen
  'noon', 'choirOfDawn', 'martyrsHalo', 'noonfire', 'chorus', 'haven', 'searingRadiance', 'hastedHymn', 'prism', 'kindledLight', 'sunflare', 'aegisOfLight',
  'renewal', 'lingeringSanctuary', 'blessedGround', 'reachingLight',
  'lampglowCare', 'daybreakPulse', 'steadyHalo', 'longNote', 'lanternHeart', 'hallowedEmbers', 'frontMend', 'wideDawn',
  // Slagbinder
  'twinPour', 'shatterpoint', 'clinkerHeart', 'cinderHail', 'everMolten', 'slagTide', 'heavyLob', 'thickPour', 'searingShell', 'shrapnel',
  'crustedHide', 'quickset', 'hotBlood', 'brittleMind', 'hardened', 'slagWade',
  'fastLadle', 'slagScales', 'denseGlob', 'deepCoat', 'wideSpatter', 'slowCool', 'longStand', 'wideShell',
  'smallHeal', 'stoke',
];

/** The Emberwright bot spends Heat from here, before Overheat's scorch at full Heat. */
export const OVERHEAT_SPEND = 92;

/** Duskblade action choices: kick casts, execute big foes, dash in, sidestep danger. */
function bladeCast(w: World, skill: number): number | undefined {
  const p = w.player;
  const attentive = (w.tick % 20) / 20 < skill;
  if (attentive && can(w, 3) && w.interruptTarget() >= 0) return 3;
  // Co-op: pulled the boss off a living Bulwark, so Sidestep to dump threat back to it.
  if (can(w, 1) && w.bossTarget === w.acting && w.heroes.some((h, k) => k !== w.acting && (h.cls === 'bulwark' || h.player.stance === 'anvil') && h.player.hp > 0)) return 1;
  // Read the Lane: step out of a lob or a charge lane (cones too) while it can still pay.
  if (attentive && can(w, 1) && w.rank('readTheLane') > 0 && w.inLaneTelegraph()) return 1;
  // Step out of a telegraph we are standing in.
  if (attentive && can(w, 1)) {
    for (const t of w.telegraphs) {
      if (!t.alive || t.kind === 'soak' || t.t > t.dur - 0.5) continue;
      if (sq(t.x - p.x) + sq(t.y - p.y) < sq(t.r + 10) && t.shape === 'circle') return 1;
    }
  }
  const t = w.bladeTarget(w.swingReach + 60);
  if (t >= 0 && can(w, 2)) {
    const e = w.enemies[t];
    if (e.def.rank !== 'normal' || e.hp < e.maxHp * 0.35) return 2;
  }
  const far = w.bladeTarget(340);
  if (far >= 0 && can(w, 0)) {
    const e = w.enemies[far];
    const d = dhypot(e.x - p.x, e.y - p.y) - e.def.radius;
    if (d > 110 || (e.def.rank === 'normal' && d < 60)) return 0;
  }
  if (can(w, 1) && p.hp < p.maxHp * 0.35) return 1;
  return undefined;
}

/** Bulwark action choices: toss at casts, Anvil Skin when it hurts, slam crowds, charge big foes. */
const WAKE_STOMP = typeof process === 'undefined' || process.env?.NOSTOMP !== '1';

function shieldCast(w: World, skill: number): number | undefined {
  const p = w.player;
  const attentive = (w.tick % 20) / 20 < skill;
  if (attentive && can(w, 3) && w.interruptTarget() >= 0) return 3;
  let near = 0;
  let bigClose = false;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d2 = sq(e.x - p.x) + sq(e.y - p.y);
    if (d2 < 160 * 160) {
      if (e.def.rank === 'normal') near++;
      else bigClose = true;
    }
  }
  let underTelegraph = false;
  for (const t of w.telegraphs) {
    if (!t.alive || t.kind === 'soak') continue;
    if (sq(t.x - p.x) + sq(t.y - p.y) < sq(t.r + 10)) underTelegraph = true;
  }
  // Ondrel: Anvil Skin is for Anvilfall. Raise it on the wind-up when the hit is coming
  // to this hero, and don't spend it on anything else in that fight.
  // Tank-busters (Anvilfall, Bellow Slam, Ladle Pour): Anvil Skin is for them. Raise it on the
  // wind-up when the hit is coming to this hero, and don't spend it on anything else in that fight.
  const ondrel = w.busterFight;
  if (ondrel && can(w, 2) && w.busterTarget === w.acting) return 2;
  // Co-op taunt cue: the boss is on someone else, so take it back.
  if (w.tauntCue) {
    const b = w.enemies[w.bossIndex];
    const d = dhypot(b.x - p.x, b.y - p.y) - b.def.radius;
    if (can(w, 3) && d < 420) return 3;
    if (can(w, 1) && w.chargeTarget() === w.bossIndex) return 1;
  }
  if (!ondrel && can(w, 2) && (p.hp < p.maxHp * 0.55 || (attentive && underTelegraph && p.hp < p.maxHp * 0.85))) return 2;
  if (can(w, 0) && (near >= 3 || bigClose)) return 0;
  const c = w.chargeTarget();
  // Shield Wake: Charge is also a stomp, so use it up close on a big foe or a crowd.
  if (WAKE_STOMP && c >= 0 && can(w, 1) && w.rank('shieldWake') > 0 && (bigClose || near >= 2)) return 1;
  if (c >= 0 && can(w, 1)) {
    const e = w.enemies[c];
    const d = dhypot(e.x - p.x, e.y - p.y) - e.def.radius;
    // Don't Charge into red marks: Charge stops at the target's edge, which is where a boss drops them on you.
    const len = dhypot(e.x - p.x, e.y - p.y) || 1;
    const lx = p.x + ((e.x - p.x) / len) * d, ly = p.y + ((e.y - p.y) / len) * d;
    const marked = w.telegraphs.some((t) => t.alive && t.kind === 'hit' && t.shape === 'circle' && sq(t.x - lx) + sq(t.y - ly) < sq(t.r + 14));
    if (d > 140 && (e.def.rank !== 'normal' || near === 0) && !marked) return 1;
  }
  return undefined;
}

/** How far to the side of its ward a co-op Lumen stands: inside Radiant Burst, outside a frontal cone. */
const LUMEN_STANDOFF = 110;
/** The Smeltery's Meltdown: below this share of health, the tank comes first for the Lumen. */
export const MELT_TANK_FIRST = 0.6;

/**
 * Co-op: the ally a Lumen should stay beside: the one with the lowest share of health,
 * when someone is below 85% (Slag Grip stacks count as missing health). -1 solo or when all are well.
 */
export function lumenWard(w: World): number {
  if (w.cls !== 'lumen' || w.heroes.length < 2) return -1;
  let best = -1;
  let bestShare = 0.85;
  // The Smeltery's Meltdown: the pulses hit everyone, and a Lumen chasing the lowest hero to the
  // back ring leaves the tank unhealed. Once the tank is under `MELT_TANK_FIRST`, go to the tank.
  if (w.dungeonId === 'smeltery' && w.bossPhase >= 3) {
    for (let k = 0; k < w.heroes.length; k++) {
      if (k === w.acting || !w.isTank(k)) continue;
      const a = w.hero(k).player;
      if (a.hp > 0 && a.hp / a.maxHp < MELT_TANK_FIRST) return k;
    }
  }
  for (let k = 0; k < w.heroes.length; k++) {
    if (k === w.acting) continue;
    const a = w.hero(k).player;
    if (a.hp <= 0) continue;
    const share = a.hp / a.maxHp - 0.05 * (a.slag ?? 0);
    if (share < bestShare) {
      bestShare = share;
      best = k;
    }
  }
  return best;
}

/** Lumen action choices: hush casts, Sanctuary for big fights, Radiant Burst to heal and clear space. */
function lightCast(w: World, skill: number): number | undefined {
  const p = w.player;
  const attentive = (w.tick % 20) / 20 < skill;
  if (attentive && can(w, 3) && w.interruptTarget() >= 0) return 3;
  let near = 0;
  let touching = 0;
  let bigNear = false;
  let bossIn = false;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d2 = sq(e.x - p.x) + sq(e.y - p.y);
    if (e.def.rank !== 'normal' && d2 < 300 * 300) bigNear = true;
    if (e.def.rank === 'boss' && d2 < sq(w.burstRadius + e.def.radius)) bossIn = true;
    if (d2 < w.burstRadius * w.burstRadius) near++;
    if (d2 < 60 * 60) touching++;
  }
  const hurt = 1 - p.hp / p.maxHp;
  // Co-op Purify: Hush clears an ally's Slag Grip when nothing needs silencing.
  if (can(w, 3) && w.interruptTarget() < 0 && w.purifyTarget() >= 0) return 3;
  // Co-op: Radiant Burst and Sanctuary reach the ward when it's close enough.
  const ward = lumenWard(w);
  if (ward >= 0) {
    const a = w.hero(ward).player;
    const d = dhypot(a.x - p.x, a.y - p.y);
    if (d < w.burstRadius && can(w, 0)) return 0;
    if (d < w.burstRadius && a.hp < a.maxHp * 0.5 && can(w, 2)) return 2;
  }
  if (can(w, 2) && (bigNear || hurt > 0.4)) return 2;
  // ABILITY_IMPACT: Radiant Burst hits a boss hard, so it goes off whenever the boss is inside it.
  if (can(w, 0) && (near >= 4 || hurt > 0.25 || (bigNear && near >= 1) || bossIn)) return 0;
  if (can(w, 1) && hurt > 0.5 && touching >= 2) return 1;
  return undefined;
}

/**
 * The raid: an Anvil Slagbinder's Clinker taunts, so it waits while the boss is on another
 * fresh tank. The swap cue says when to take it.
 */
/** Seconds before the Regent's Summons is due that a bot starts walking in to the throne. */
export const BOT_SUMMONS_LEAD = 2;

function anvilWaits(w: World): boolean {
  if (!w.dungeonDef.raid || w.player.stance !== 'anvil') return false;
  if (w.swapCue) return false;
  const k = w.bossTarget;
  return k >= 0 && k !== w.acting && w.isTank(k);
}

/** Slagbinder action choices: Clinker casts (then the boss), plate on cooldown, shell when it hurts, cover a hurt ally. */
function slagCast(w: World, skill: number): number | undefined {
  const p = w.player;
  const attentive = (w.tick % 20) / 20 < skill;
  if (attentive && can(w, 3) && w.interruptTarget() >= 0) return 3;
  let touching = 0;
  let bigNear = false;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d2 = sq(e.x - p.x) + sq(e.y - p.y);
    if (d2 < 90 * 90) touching++;
    if (e.def.rank !== 'normal' && d2 < 320 * 320) bigNear = true;
  }
  const hurt = 1 - p.hp / p.maxHp;
  // Co-op: Clinker the boss for Brittle (an Anvil also takes it back) when nothing needs interrupting.
  // In the raid an Anvil holds it while the other tank is fresh, and Clinkers to swap once Ladle Pour Seared it.
  if (w.heroes.length > 1 && can(w, 3) && w.interruptTarget() < 0 && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && !anvilWaits(w)) return 3;
  // Co-op: an ally below half health with the boss or a telegraph on them gets covered.
  if (w.heroes.length > 1 && can(w, 1)) {
    for (let k = 0; k < w.heroes.length; k++) {
      if (k === w.acting) continue;
      const a = w.hero(k).player;
      if (a.hp > 0 && a.hp < a.maxHp * 0.5 && (w.bossTarget === k || w.telegraphs.some((t) => t.alive && sq(t.x - a.x) + sq(t.y - a.y) < sq(t.r + 20)))) return 1;
    }
  }
  // A big boss blow winding up on me (Anvilfall, Ladle Pour): harden first.
  const boss = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : null;
  const bigOnMe = w.anvilOnMe || (!!boss && boss.alive && boss.castId === 'ladlePour' && w.ladlePourTarget === w.acting);
  if (can(w, 2) && (bigOnMe || hurt > 0.45 || touching >= 3 || (bigNear && hurt > 0.25))) return 2;
  if (can(w, 0) && (p.plateUntil ?? -1) <= w.time && (hurt > 0.1 || bigNear || touching >= 1 || w.heroes.length > 1)) return 0;
  if (can(w, 1) && hurt > 0.5 && touching >= 2) return 1;
  // Slag Tide: Recoil is also a hit on whatever is close, so leap off a big foe or a crowd (never in the middle of a charge).
  if (can(w, 1) && w.rank('slagTide') > 0 && w.chargeLevel < 0 && w.phase === 'fight') {
    let close = 0;
    for (const e of w.enemies) if (e.alive && dhypot(e.x - p.x, e.y - p.y) < SLAG_KIT.tideRadius + e.def.radius) close += e.def.rank === 'normal' ? 1 : 3;
    if (close >= 3) return 1;
  }
  return undefined;
}

/** Picks an action-bar slot to press this tick, the way a decent player would. */
export function botCast(w: World, skill = 1): number | undefined {
  if (!w.player.alts) return classCast(w, skill);
  // An ability option: interrupts first, then the option, then the class's other choices.
  const c = classCast(w, skill);
  if (c === 3) return c;
  return altCast(w) ?? c;
}

/** Whether the bot may press `slot` as the class's own ability (not swapped for an option). */
function can(w: World, slot: number): boolean {
  return w.canCast(slot) && !w.isAlt(slot);
}

/** When to press one of the hero's ability options (ALT_OPTIONS), or undefined. */
function altCast(w: World): number | undefined {
  for (const id of w.player.alts ?? []) {
    const s = altPress(w, id);
    if (s !== undefined) return s;
  }
  return undefined;
}

/** When to press the option `id`, or undefined. */
function altPress(w: World, id: AltId): number | undefined {
  const a = ALT_BY_ID[id];
  if (!w.canCast(a.slot)) return undefined;
  const p = w.player;
  const hurt = 1 - p.hp / p.maxHp;
  let touching = 0;
  let near = 0;
  let bigNear = false;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d2 = sq(e.x - p.x) + sq(e.y - p.y);
    if (d2 < 90 * 90) touching++;
    if (d2 < 200 * 200 && e.def.rank === 'normal') near++;
    if (e.def.rank !== 'normal' && d2 < 260 * 260) bigNear = true;
  }
  const party = w.heroes.length > 1;
  const allyLow = (r: number, share: number) =>
    w.heroes.some((_, k) => {
      if (k === w.acting) return false;
      const q = w.hero(k).player;
      return q.hp > 0 && q.hp < q.maxHp * share && sq(q.x - p.x) + sq(q.y - p.y) < r * r;
    });
  if (id === 'wideCut') {
    // Wide Cut: on a pack around you; Execution's job (one big foe) is gone, so also on a big foe in reach.
    let around = 0;
    for (const e of w.enemies) if (e.alive && sq(e.x - p.x) + sq(e.y - p.y) < 160 * 160) around++;
    return around >= 3 || (bigNear && around >= 1) ? a.slot : undefined;
  }
  if (id === 'quicken') {
    // Quicken: whenever something is in reach and it isn't already running.
    if ((p.quickUntil ?? -1) > w.time) return undefined;
    return w.bladeTarget(w.swingReach + 30) >= 0 ? a.slot : undefined;
  }
  if (id === 'clout') {
    // Clout: on a big foe in reach, or a lone foe when hurt; Rim Smash's pack stun is gone, so also on any foe touching.
    const t = w.bladeTarget(w.sweepReach + 40);
    if (t < 0) return undefined;
    return w.enemies[t].def.rank !== 'normal' || touching >= 1 || hurt > 0.2 ? a.slot : undefined;
  }
  if (id === 'gather') {
    // Gather: take the boss back on the taunt cue, pull a loose pack in, or brace when a big foe is on you.
    if (w.tauntCue) {
      const b = w.enemies[w.bossIndex];
      if (b?.alive && dhypot(b.x - p.x, b.y - p.y) - b.def.radius < 260) return a.slot;
    }
    let inReach = 0;
    for (const e of w.enemies) if (e.alive && e.def.rank === 'normal' && sq(e.x - p.x) + sq(e.y - p.y) < 260 * 260) inReach++;
    return inReach >= 3 || (bigNear && hurt > 0.2) ? a.slot : undefined;
  }
  if (id === 'sunlance') {
    // Sunlance: on cooldown at anything in range (it is the Lumen's Q damage now), sooner when hurt for its heal.
    return w.bladeTarget(LUMEN_REACH.reach) >= 0 ? a.slot : undefined;
  }
  if (id === 'canopy') {
    // Canopy: like Sanctuary, when a big foe is close or someone is hurt; the dome is for taking hits.
    return bigNear || hurt > 0.3 || (party && allyLow(150, 0.6)) ? a.slot : undefined;
  }
  if (id === 'emberDart') {
    // Ember Dart: on cooldown at anything in reach (it is the Emberwright's Q damage now).
    return w.enemies.some((e) => e.alive && sq(e.x - p.x) + sq(e.y - p.y) < sq(ALT_KIT.emberDartRange - 20)) ? a.slot : undefined;
  }
  if (id === 'whiteHeat') {
    // White Heat: when a pack is in the burst, or a big foe is in the leap's reach.
    let inBurst = 0;
    let bigInReach = false;
    for (const e of w.enemies) {
      if (!e.alive) continue;
      const d2 = sq(e.x - p.x) + sq(e.y - p.y);
      if (d2 < 190 * 190) inBurst++;
      if (e.def.rank !== 'normal' && d2 < sq(ALT_KIT.whiteHeatLeap - 10)) bigInReach = true;
    }
    return inBurst >= 3 || bigInReach ? a.slot : undefined;
  }
  if (id === 'slagSpray') {
    // Slag Spray: at anything in the cone's reach (it is the gunner's Q damage and its only plating now).
    return w.bladeTarget(ALT_KIT.sprayReach + 40) >= 0 ? a.slot : undefined;
  }
  if (id === 'slagMortar') {
    // Slag Mortar: on a big foe in reach, or a pack of 3 or more around the nearest foe.
    let target = -1;
    let best = sq(ALT_KIT.mortarRange - 10);
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      if (!e.alive) continue;
      const d2 = sq(e.x - p.x) + sq(e.y - p.y);
      if (e.def.rank !== 'normal' && d2 < sq(ALT_KIT.mortarRange - 10)) return a.slot;
      if (d2 < best) { best = d2; target = i; }
    }
    if (target < 0) return undefined;
    const t = w.enemies[target];
    let pack = 0;
    for (const e of w.enemies) if (e.alive && sq(e.x - t.x) + sq(e.y - t.y) < 110 * 110) pack++;
    return pack >= 3 ? a.slot : undefined;
  }
  if (w.cls === 'emberwright') {
    // Ember Mantle: before the press reaches you, or when a big foe is close.
    if ((p.plateUntil ?? -1) > w.time) return undefined;
    return touching >= 2 || bigNear || hurt > 0.3 ? a.slot : undefined;
  }
  if (w.cls === 'duskblade') {
    // Hamstring: open on whatever is in reach; it's cheap and keeps foes off you.
    const t = w.bladeTarget(w.swingReach + 40);
    return t >= 0 && (w.enemies[t].def.rank !== 'normal' || near >= 3 || touching >= 1) ? a.slot : undefined;
  }
  if (w.cls === 'bulwark') {
    // Muster: in a party, for a boss blow on the tank or a hurt ally nearby; solo, as a mend.
    if (party) return w.anvilOnMe || allyLow(200, 0.6) || (bigNear && hurt > 0.3) ? a.slot : undefined;
    return hurt > 0.4 ? a.slot : undefined;
  }
  if (w.cls === 'lumen') {
    // Glow Pool: drop it where you stand when you or an ally beside you is hurt.
    return hurt > 0.2 || (party && allyLow(90, 0.8)) ? a.slot : undefined;
  }
  if (w.cls === 'slagbinder') {
    // Cinder Sump: on a big foe or a crowd in range.
    const t = w.bladeTarget(ALT_KIT.pitRange);
    return t >= 0 && (w.enemies[t].def.rank !== 'normal' || near >= 4) ? a.slot : undefined;
  }
  return undefined;
}

/** The class's own action choices. */
function classCast(w: World, skill: number): number | undefined {
  if (w.cls === 'slagbinder') return slagCast(w, skill);
  if (w.cls === 'duskblade') return bladeCast(w, skill);
  if (w.cls === 'bulwark') return shieldCast(w, skill);
  if (w.cls === 'lumen') return lightCast(w, skill);
  const p = w.player;
  // A lower-skill bot misses some interrupts.
  const attentive = (w.tick % 20) / 20 < skill;
  if (attentive && can(w, 3) && w.interruptTarget() >= 0) return 3;
  let near = 0;
  let touching = 0;
  let bigNear = false;
  let bigInReach = false;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d2 = sq(e.x - p.x) + sq(e.y - p.y);
    if (e.def.rank !== 'normal' || e.def.stationary) {
      if (d2 < 230 * 230) bigNear = true;
      if (d2 < sq(EMBER_REACH.reach)) bigInReach = true;
    } else {
      if (d2 < 200 * 200) near++;
      if (d2 < 60 * 60) touching++;
    }
  }
  // Overheat: never run into full Heat (it scorches); spend before it, on whatever is in reach.
  if (p.heat >= OVERHEAT_SPEND && w.phase === 'fight') {
    if (can(w, 2) && (bigInReach || near >= 1)) return 2;
    if (can(w, 0) && (near >= 1 || bigNear)) return 0;
  }
  if (can(w, 2) && (bigInReach || near >= 14)) return 2;
  if (can(w, 0) && (near >= 5 || bigNear)) return 0;
  if (can(w, 1) && p.hp < p.maxHp * 0.4 && touching >= 3) return 1;
  return undefined;
}

/**
 * Which gate the bot takes at a fork: the named path when healthy, a shrine
 * when hurt, otherwise the steady fight. BOT_PATH=steady|named forces a choice
 * for balance comparisons.
 */
export function botGate(w: World): number {
  const force = typeof process !== 'undefined' ? process.env?.BOT_PATH : undefined;
  const idx = (k: string) => w.gates.findIndex((g) => g.kind === k);
  if (force === 'steady') return Math.max(0, idx('steady'));
  if (force === 'named' && idx('named') >= 0) return idx('named');
  const hpPct = w.player.hp / w.player.maxHp;
  if (idx('shrine') >= 0 && hpPct < 0.6) return idx('shrine');
  if (idx('named') >= 0 && hpPct >= 0.6) return idx('named');
  return Math.max(0, idx('steady'));
}

/**
 * Party bot switches. `revive`: bots pick up downed allies, under the G6 boss rules in
 * REVIVE_RULES (one pick-up per boss fight, 9 s while the boss is up). REVIVE=0 in tools/group.ts turns it off.
 * `huddle` (off): ranged bots keep within Deepguard reach of an ally with no set worn. A worn Ventwalker
 * still wins. HUDDLE=1 in tools/group.ts turns it on. Off until game design retunes Hammerdeep for it.
 */
export const BOT_PARTY = { revive: true, huddle: false };

/** Batch 16 step 5zzzx, rescuers: a mark on the body counts once it lands within `lead` s. */
const BOT_RESCUE = { lead: 0.8 };
/** Each class's own buttons that move the hero (ability options aside): a rescuer doesn't press them. */
const RESCUE_DASH: Partial<Record<ClassId, number[]>> = { duskblade: [0, 1], bulwark: [1], emberwright: [1], lumen: [1] };

/**
 * Who picks up whom right now: for each hero the downed ally they should go to, or -1.
 * - A hero already standing on a downed ally finishes that pick-up first (leaving starts it over from nothing), even if
 *   the boss turns to them or somebody else falls.
 * - Then, first downed first, the nearest free living hero goes. The one the boss is on is left out (unless nobody else
 *   is up), and with Fill with bots a bot goes, never waiting on the real hero(es) to walk over.
 */
function rescuers(w: World): number[] {
  const n = w.heroes.length;
  const goes = w.heroes.map(() => -1);
  const at = w.heroes.map((_, k) => w.hero(k).player);
  const up: number[] = [];
  for (let j = 0; j < n; j++) if (at[j].hp > 0) up.push(j);
  const pool0 = up.length > 1 ? up.filter((j) => j !== w.bossTarget) : up;
  const isBot = (j: number) => j >= n - w.fillBots;
  const bots = w.fillBots ? pool0.filter(isBot) : [];
  const pool = bots.length ? bots : pool0;
  const far = (j: number, k: number) => dhypot(at[j].x - at[k].x, at[j].y - at[k].y);
  const nearest = (from: number[], k: number) => {
    let best = -1, bestD = Infinity;
    for (const j of from) if (goes[j] < 0 && far(j, k) < bestD) { bestD = far(j, k); best = j; }
    return { best, d: bestD };
  };
  const held = new Set<number>();
  for (let k = 0; k < n; k++) {
    if (at[k].hp > 0 || (at[k].reviveT ?? 0) <= 0) continue;
    const { best, d } = nearest(w.fillBots ? up.filter(isBot) : up, k);
    if (best >= 0 && d <= REVIVE_RADIUS) { goes[best] = k; held.add(k); }
  }
  for (let k = 0; k < n; k++) {
    if (at[k].hp > 0 || held.has(k)) continue;
    const { best } = nearest(pool, k);
    if (best >= 0) goes[best] = k;
  }
  return goes;
}

/**
 * Co-op: the downed ally this hero should go and pick up (see rescuers), and where to stand for it, or null.
 * With a mark about to land on the body, the rescuer keeps the pick-up going from the edge of the circle if any of it is
 * clear; if the mark covers it all, nobody goes until it has landed.
 */
function rescue(w: World): { dx: number; dy: number; d: number; down: number } | null {
  if (!BOT_PARTY.revive || w.heroes.length < 2 || w.revivesLeft <= 0) return null;
  const k = rescuers(w)[w.acting];
  if (k < 0) return null;
  const body = w.hero(k).player;
  const p = w.player;
  let x = body.x, y = body.y;
  if (w.landingAt(x, y, BOT_RESCUE.lead)) {
    let bd = Infinity;
    for (let a = 0; a < 12; a++) {
      const ex = body.x + dcos((a * Math.PI) / 6) * REVIVE_RADIUS * 0.85, ey = body.y + dsin((a * Math.PI) / 6) * REVIVE_RADIUS * 0.85;
      if (w.landingAt(ex, ey, BOT_RESCUE.lead)) continue;
      const d = dhypot(ex - p.x, ey - p.y);
      if (d < bd) { bd = d; x = ex; y = ey; }
    }
    if (bd === Infinity) return null;
    return { dx: x - p.x, dy: y - p.y, d: bd || 1, down: k };
  }
  // On the body: anywhere inside half the circle will do.
  const dx = x - p.x, dy = y - p.y, d = dhypot(dx, dy) || 1;
  return d > REVIVE_RADIUS * 0.5 ? { dx, dy, d, down: k } : { dx: 0, dy: 0, d: 0, down: k };
}

/**
 * Batch 6 step 5, for the downed hero's screen: which ally is coming to pick hero `down` up, and about how many seconds
 * until they are up (walk at the rescuer's pace, then the pick-up time left). Null if nobody will come (no pick-ups left,
 * nobody up, or a mark about to land on the body).
 */
export function rescuerOf(w: World, down: number): { by: number; secs: number } | null {
  if (w.heroes.length < 2 || w.revivesLeft <= 0) return null;
  const at = w.acting;
  const d0 = w.hero(down).player;
  if (d0.hp > 0) return null;
  for (let j = 0; j < w.heroes.length; j++) {
    if (j === down || w.hero(j).player.hp <= 0) continue;
    w.use(j);
    if (rescue(w)?.down === down) {
      const q = w.player;
      const walk = Math.max(0, dhypot(q.x - d0.x, q.y - d0.y) - REVIVE_RADIUS * 0.5) / Math.max(1, w.moveSpeed);
      const secs = walk + Math.max(0, w.reviveSeconds - (d0.reviveT ?? 0));
      w.use(at);
      return { by: j, secs };
    }
  }
  w.use(at);
  return null;
}

/**
 * Batch 16 step 5zzzx: why nobody is on their way to downed hero `down` (rescuerOf is null) though pick-ups are left:
 * 'mark' = a red mark is about to land on them, 'busy' = the free allies are picking somebody else up first.
 */
export function noRescueWhy(w: World, down: number): 'mark' | 'busy' {
  const q = w.hero(down).player;
  return w.landingAt(q.x, q.y, BOT_RESCUE.lead) ? 'mark' : 'busy';
}

/** The nearest point the hero could stand in a standing pillar's shade, or null when every pillar is down. */
function nearestShade(w: World): { x: number; y: number } | null {
  const p = w.player;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (const c of w.pillars) {
    if (c.cracked) continue;
    const d = dhypot(c.x, c.y) || 1;
    const ux = c.x / d;
    const uy = c.y / d;
    for (const along of [c.r + 24, 70, 110, 160, 220]) {
      for (const k of [0, -0.6, 0.6]) {
        const across = k * (c.r + along * 0.12);
        const x = c.x + ux * along - uy * across;
        const y = c.y + uy * along + ux * across;
        if (dhypot(x, y) > (w.arenaR ?? ARENA) - 20 || !w.shadowed(x, y)) continue;
        const dd = dhypot(x - p.x, y - p.y);
        if (dd < bd) { bd = dd; best = { x, y }; }
      }
    }
  }
  return best;
}

/** How far past a bloom's edge a hero walks while a foe it would feed follows them out: its size and reach. */
const BLOOM_DRAG = 110;
/**
 * The foe a bloom would feed (an elite, not a named one, as world.ts heals) that is nearest the hero within 400, and
 * whether it is already inside the ring.
 */
function bloomFeeder(w: World, t: { x: number; y: number; r: number }, p: { x: number; y: number }): { e: Enemy; inside: boolean } | null {
  let best: Enemy | null = null, bd = 400;
  for (const e of w.enemies) {
    if (!e.alive || e.def.rank === 'normal' || e.named >= 0) continue;
    const d = dhypot(e.x - p.x, e.y - p.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best ? { e: best, inside: dhypot(best.x - t.x, best.y - t.y) < t.r + best.def.radius + 10 } : null;
}
/** Scatter Embers: how far apart two bots try to stand (twice the burst, plus a margin). */
const SCATTER_GAP = 2 * 80 + 20;

/** The nearest living ally of the acting hero, or null. */
/**
 * The direction to a living ally whose coal is clearly brighter than ours, while the Long Night
 * winds up (null if none, or already in its light). NOSHELTER=1 turns it off, to measure what it's worth.
 */
function longNightShelter(w: World): { dx: number; dy: number } | null {
  if (w.heroes.length < 2 || w.bossIndex < 0 || process.env.NOSHELTER === '1') return null;
  const b = w.enemies[w.bossIndex];
  if (!b.alive || b.castId !== 'longNight') return null;
  const p = w.player;
  const left = b.castDur - b.castT;
  let best: { dx: number; dy: number; coal: number } | null = null;
  for (let k = 0; k < w.heroes.length; k++) {
    if (k === w.acting) continue;
    const q = w.heroData(k).player;
    if (q.hp <= 0 || (q.coal ?? 0) < (p.coal ?? 0) + 0.15) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = dhypot(dx, dy);
    const r = (q.coalR ?? w.coalMaxR) - 25;
    // Already inside its light, or too far to get there before the cast lands.
    if (d <= r || d - r > w.moveSpeed * left) continue;
    if (!best || (q.coal ?? 0) > best.coal) best = { dx: dx / (d || 1), dy: dy / (d || 1), coal: q.coal ?? 0 };
  }
  if (best) return best;
  // No brighter light to reach: huddle with the nearest ally instead (the Long Night hits a huddle softer).
  const near = nearestAlly(w);
  if (near && near.d > COLD.huddleR * 0.7 && near.d - COLD.huddleR * 0.7 <= w.moveSpeed * left) return { dx: near.dx / (near.d || 1), dy: near.dy / (near.d || 1) };
  return null;
}

function nearestAlly(w: World): { dx: number; dy: number; d: number } | null {
  const p = w.player;
  let best: { dx: number; dy: number; d: number } | null = null;
  for (let k = 0; k < w.heroes.length; k++) {
    if (k === w.acting) continue;
    const q = w.heroData(k).player;
    if (q.hp <= 0) continue;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const d = dhypot(dx, dy);
    if (!best || d < best.d) best = { dx, dy, d };
  }
  return best;
}

/**
 * Co-op soaks: which gold circle the acting hero should stand in. Each circle in
 * turn gets the nearest living hero not yet given one; anyone left goes to their
 * nearest. Solo (or NOSPLIT=1, to measure what splitting is worth): null, the old rule.
 * Batch 17 step 3: a person who tanks is left out while enough Fill bots stand to take every circle. They hold the boss,
 * so they are often the nearest, and a circle left to a tank who didn't go blasted the whole party.
 */
export function soakFor(w: World): World['telegraphs'][number] | null {
  if (w.heroes.length < 2 || process.env.NOSPLIT === '1') return null;
  const soaks = w.telegraphs.filter((t) => t.alive && t.kind === 'soak');
  if (soaks.length < 2) return null;
  const pos = w.heroes.map((_, k) => w.heroData(k).player);
  const given = new Map<number, number>();
  const people = w.heroes.length - w.fillBots; // Fill bots sit after the real heroes
  const botsUp = pos.filter((q, k) => k >= people && q.hp > 0).length;
  const spare = (k: number) => k < people && botsUp >= soaks.length && w.isTank(k);
  for (let s = 0; s < soaks.length; s++) {
    let bk = -1;
    let bd = Infinity;
    for (let k = 0; k < pos.length; k++) {
      if (pos[k].hp <= 0 || given.has(k) || spare(k)) continue;
      const d = dhypot(pos[k].x - soaks[s].x, pos[k].y - soaks[s].y);
      if (d < bd) { bd = d; bk = k; }
    }
    if (bk >= 0) given.set(bk, s);
  }
  const mine = given.get(w.acting);
  if (mine !== undefined) return soaks[mine];
  let best = soaks[0];
  let bd = Infinity;
  for (const t of soaks) {
    const d = dhypot(w.player.x - t.x, w.player.y - t.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/**
 * The Pressworks: which hero takes this Downstroke. The nearest living hero who isn't
 * Pressed, leaving the tank on Oskel unless nobody else can go. -1 if nobody can.
 */
export function downstrokeTaker(w: World, t: World['telegraphs'][number]): number {
  // DOWN_TURNS: the plate names whose turn it is; nobody else goes, even if that hero is down or ignores it.
  if ((t.turn ?? -1) >= 0) return t.turn!;
  let best = -1;
  let bd = Infinity;
  for (let pass = 0; pass < 2 && best < 0; pass++) {
    for (let k = 0; k < w.heroes.length; k++) {
      const q = w.heroData(k).player;
      if (q.hp <= 0 || (q.pressedT ?? 0) > 0) continue;
      if (pass === 0 && w.heroes.length > 1 && w.isTank(k)) continue;
      const d = dhypot(q.x - t.x, q.y - t.y);
      if (d < bd) { bd = d; best = k; }
    }
  }
  return best;
}

/**
 * The Brimming: the way onto the nearest cooling island with more than BRIM.warn s left, or toward its middle
 * when near its edge. Null when well on a safe island, or when there are no islands.
 */
export function islandStep(w: World): { dx: number; dy: number } | null {
  if (!w.islands.length || process.env.NOISLAND === '1') return null;
  const p = w.player;
  // Melee heroes weigh how close the island is to her too, so they can still reach her from it.
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  const boss = w.bossIndex >= 0 && w.enemies[w.bossIndex].alive ? w.enemies[w.bossIndex] : null;
  let ward = w.cls === 'lumen' ? lumenWard(w) : -1;
  if (w.cls === 'lumen' && ward < 0) for (let k = 0; k < w.heroes.length; k++) if (k !== w.acting && w.isTank(k) && w.heroData(k).player.hp > 0) { ward = k; break; }
  let best: { x: number; y: number } | null = null;
  let bs = Infinity;
  for (const s of w.islands) {
    if (s.t <= BRIM.warn) continue;
    const d = dhypot(s.x - p.x, s.y - p.y);
    // A Lumen picks the island nearest the hero it keeps alive, so its heals still reach.
    const wd = ward >= 0 ? w.heroData(ward).player : null;
    const score = d + (melee && boss ? dhypot(s.x - boss.x, s.y - boss.y) : wd ? dhypot(s.x - wd.x, s.y - wd.y) : 0);
    if (score < bs) { bs = score; best = s; }
  }
  if (!best) return null;
  const bd = dhypot(best.x - p.x, best.y - p.y) || 1;
  if (bd < BRIM.radius * 0.6) return null;
  return { dx: (best.x - p.x) / bd, dy: (best.y - p.y) / bd };
}

/** The Wrackline: while the Ebb warns or pulls, the way to the nearest afloat raft (null when already well on one, or no Ebb). */
function ebbRaft(w: World): { dx: number; dy: number; d?: number } | null {
  if (!w.rafts.length || (w.ebbWarnT <= 0 && w.ebbT <= 0)) return null;
  const p = w.player;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (const r of w.rafts) {
    if (r.sunkT > 0) continue;
    const d = dhypot(r.x - p.x, r.y - p.y);
    if (d < bd) { bd = d; best = r; }
  }
  if (!best) return null;
  // Still warning and the raft is close enough to make in time: fight on for now.
  if (w.ebbT <= 0 && bd / w.moveSpeed + 1.2 < w.ebbWarnT) return null;
  // A circle about to land on us comes first: step out of it, then make for the raft.
  for (const t of w.telegraphs) {
    if (!t.alive || t.kind !== 'hit' || t.shape !== 'circle' || t.dmg <= 0 || t.dur - t.t > 0.9) continue;
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    const dd = dhypot(dx, dy) || 1;
    if (dd < t.r + 12) return { dx: dx / dd, dy: dy / dd };
  }
  const d = bd || 1;
  // On the raft: drift with it, easing toward its middle (a short vector walks slowly).
  const k = bd < WRACK.raftR * 0.45 ? Math.min(1, bd / (WRACK.raftR * 0.45)) * 0.35 : 1;
  return { dx: ((best.x - p.x) / d) * k, dy: ((best.y - p.y) / d) * k, d: bd };
}

/**
 * How far each class's movement ability (slot 1) carries it. The Bulwark has none: it anchors with Anvil Skin instead.
 * The Slagbinder keeps Interpose for its own uses: hopping to rafts with it cost 3.7 wins of 30 against Hessa.
 */
const HOP: Partial<Record<string, number>> = { emberwright: 170, lumen: 160, duskblade: 130 };

/**
 * The Wrackline: making for a raft in the Ebb, use the class's movement ability when the raft is
 * far enough that the hop helps, or (Bulwark) raise Anvil Skin once the pull starts, so it can't drag.
 */
function raftHop(w: World, d: number | undefined): number | undefined {
  if (d === undefined || w.onRaft(w.player.x, w.player.y)) return undefined;
  if (w.cls === 'bulwark') return w.ebbT > 0 && d > WRACK.raftR && can(w, 2) ? 2 : undefined;
  const hop = HOP[w.cls];
  if (!hop) return undefined;
  return d > hop * 0.6 && can(w, 1) ? 1 : undefined;
}

/** V8 Emberdrift: the way to the nearest fallen ember when this hero's coal is below `low` (a skilled bot tops up sooner), or null. */
export function driftGrab(w: World, skill: number): { dx: number; dy: number } | null {
  const p = w.player;
  if (!w.driftEmbers.length || p.coal === undefined || p.coal > 0.3 + 0.3 * skill) return null;
  let best: { dx: number; dy: number } | null = null;
  let bestD = Infinity;
  for (const m of w.driftEmbers) {
    const d = dhypot(m.x - p.x, m.y - p.y);
    if (d < bestD) { bestD = d; best = { dx: (m.x - p.x) / (d || 1), dy: (m.y - p.y) / (d || 1) }; }
  }
  return best;
}

/** QUEEN_FURY Snuffed Out: the way into the nearest gold ring of light, or a stop once in its middle (a less skilled bot sets off later), or null. */
export function queenRing(w: World, skill: number): { dx: number; dy: number } | null {
  const p = w.player;
  let best: { dx: number; dy: number } | null = null;
  let bestD = Infinity;
  for (const t of w.telegraphs) {
    if (!t.alive || t.kind !== 'soak' || t.owner !== QUEEN_FURY.ringOwner || t.t < t.dur * (1 - skill) * 0.5) continue;
    const d = dhypot(t.x - p.x, t.y - p.y);
    if (d >= bestD) continue;
    bestD = d;
    // In its middle: hold still until it lands.
    best = d < t.r * 0.5 ? { dx: 0, dy: 0 } : { dx: (t.x - p.x) / (d || 1), dy: (t.y - p.y) / (d || 1) };
  }
  return best;
}

/**
 * The ember this hero should run for, or null: the nearest one no living ally is closer to,
 * within a reach that grows with skill. Tanks stay on the boss.
 */
function emberGrab(w: World, skill: number): { dx: number; dy: number } | null {
  if (!w.coalEmbers.length || w.isTank(w.acting)) return null;
  const p = w.player;
  const reach = 160 + 240 * skill;
  let best: { dx: number; dy: number } | null = null;
  let bestD = reach;
  for (const m of w.coalEmbers) {
    const d = dhypot(m.x - p.x, m.y - p.y);
    if (d >= bestD) continue;
    let mine = true;
    for (let k = 0; k < w.heroes.length && mine; k++) {
      if (k === w.acting || w.isTank(k)) continue;
      const q = w.heroes[k].player;
      if (q.hp > 0 && dhypot(m.x - q.x, m.y - q.y) < d) mine = false;
    }
    if (mine) { bestD = d; best = { dx: (m.x - p.x) / (d || 1), dy: (m.y - p.y) / (d || 1) }; }
  }
  return best;
}

/**
 * Carry the ember (EMBER_JOB), or null with no job on: a carrier walks to the brazier; anyone else walks to the nearest
 * ember nobody holds (in a party, one no other free ally is nearer to), but only once at most BOT_EMBER.fightN of the room's
 * foes stand within BOT_EMBER.fightR (else it fights as usual). The way goes round walls and stones as in a fight.
 */
export const BOT_EMBER = { fightR: 320, fightN: 1 };
export function emberStep(w: World): { dx: number; dy: number } | null {
  const job = w.emberJob;
  if (!job || w.player.hp <= 0) return null;
  const p = w.player;
  let goal: { x: number; y: number } | null = null;
  if (w.carrying(w.acting)) goal = { x: job.bx, y: job.by };
  else {
    // Empty-handed with foes close, fight them first (a carrier can't auto-attack): go for an ember in a lull.
    let close = 0;
    for (const e of w.enemies) if (e.alive && e.pack === job.pack && sq(e.x - p.x) + sq(e.y - p.y) < sq(BOT_EMBER.fightR)) close++;
    if (close > BOT_EMBER.fightN) return null;
    let bd = Infinity;
    for (const m of job.embers) {
      if (m.set || m.carrier >= 0) continue;
      const d = dhypot(m.x - p.x, m.y - p.y);
      let mine = true;
      for (let k = 0; k < w.heroes.length && mine; k++) {
        if (k === w.acting || w.carrying(k)) continue;
        const q = w.heroes[k].player;
        if (q.hp > 0 && dhypot(m.x - q.x, m.y - q.y) < d) mine = false;
      }
      if (mine && d < bd) { bd = d; goal = m; }
    }
  }
  if (!goal) return null;
  const wp = w.halls ? hallsWay(w.halls, p.x, p.y, goal.x, goal.y, BOT_WALK_STEP, true, botWay(w)) : goal;
  const dx = wp.x - p.x, dy = wp.y - p.y, d = dhypot(dx, dy) || 1;
  const s = w.hallsOn ? hallsSteer(w, dx / d, dy / d) : { x: dx / d, y: dy / d };
  return { dx: s.x, dy: s.y };
}

/**
 * Hold the hearth (HEARTH_JOB), or null with no job on: walk back to the brazier when more than BOT_HEARTH.guard from it
 * with at most one foe close (else fight as usual), and always when a Douser stands at the bowl and the bot is past
 * BOT_HEARTH.home. Standing by the bowl relights it, and the bot's autos meet the Dousers there.
 */
export const BOT_HEARTH = { guard: 150, home: 80, closeR: 170 };
export function hearthStep(w: World): { dx: number; dy: number } | null {
  const job = w.hearthJob;
  if (!job || w.player.hp <= 0) return null;
  const p = w.player;
  const d = dhypot(job.bx - p.x, job.by - p.y);
  let close = 0;
  for (const e of w.enemies) if (e.alive && sq(e.x - p.x) + sq(e.y - p.y) < sq(BOT_HEARTH.closeR)) close++;
  const go = (job.atBowl > 0 && d > BOT_HEARTH.home) || job.heat <= 0 ? d > BOT_HEARTH.home * 0.6 : d > BOT_HEARTH.guard && close <= 1;
  if (!go) return null;
  const wp = w.halls ? hallsWay(w.halls, p.x, p.y, job.bx, job.by, BOT_WALK_STEP, true, botWay(w)) : { x: job.bx, y: job.by };
  const dx = wp.x - p.x, dy = wp.y - p.y, dd = dhypot(dx, dy) || 1;
  const s = w.hallsOn ? hallsSteer(w, dx / dd, dy / dd) : { x: dx / dd, y: dy / dd };
  return { dx: s.x, dy: s.y };
}

/**
 * Break the seals (SEAL_JOB), or null with no job on: walk into reach of the seal whose Ward is furthest along (melee to
 * its side, ranged to BOT_SEAL.ranged) while at most BOT_SEAL.crowd foes are close, and always once a Ward is past
 * BOT_SEAL.late of its cast. In reach the hero's hits go to the seal by themselves (bladeTarget counts it as closer).
 */
export const BOT_SEAL = { ranged: 190, crowd: 2, closeR: 150, late: 0.55 };
export function sealStep(w: World): { dx: number; dy: number } | null {
  const job = w.sealJob;
  if (!job || job.left <= 0 || w.player.hp <= 0) return null;
  const p = w.player;
  let s: World['enemies'][number] | null = null;
  for (const i of job.seals) {
    const e = w.enemies[i];
    if (!e.alive) continue;
    const pick = !s || e.castT / (e.castDur || 1) > s.castT / (s.castDur || 1) + 0.05 || (Math.abs(e.castT - s.castT) < 0.05 * e.castDur && sq(e.x - p.x) + sq(e.y - p.y) < sq(s.x - p.x) + sq(s.y - p.y));
    if (pick) s = e;
  }
  if (!s) return null;
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  const reach = s.def.radius + (melee ? w.swingReach * 0.6 : BOT_SEAL.ranged);
  const d = dhypot(s.x - p.x, s.y - p.y);
  if (d <= reach) return null;
  let close = 0;
  for (const e of w.enemies) if (e.alive && e.kind !== 'courtSeal' && sq(e.x - p.x) + sq(e.y - p.y) < sq(BOT_SEAL.closeR)) close++;
  if (close > BOT_SEAL.crowd && s.castT / (s.castDur || 1) < BOT_SEAL.late) return null;
  // Fewer, bigger fights (21 Dec 2026): a Wall Crack in the room keeps spilling Ashlings, so close it first unless a Ward
  // is late (running seal to seal past it, a fresh level-1 Emberwright died in 4 of 6 seal rooms with a crack).
  if (s.castT / (s.castDur || 1) < BOT_SEAL.late && w.enemies.some((e) => e.alive && like(e.kind) === 'rift' && e.pack === job.pack)) return null;
  const wp = w.halls ? hallsWay(w.halls, p.x, p.y, s.x, s.y, BOT_WALK_STEP, true, botWay(w)) : { x: s.x, y: s.y };
  const dx = wp.x - p.x, dy = wp.y - p.y, dd = dhypot(dx, dy) || 1;
  const st = w.hallsOn ? hallsSteer(w, dx / dd, dy / dd) : { x: dx / dd, y: dy / dd };
  return { dx: st.x, dy: st.y };
}

/**
 * The Flue (raid 4): where to step for a Decree, or null. A holder walks to the nearest ally who
 * can take it; the nearest such ally walks to meet it. NOPASS=1 turns this off for measuring.
 */
export function decreePass(w: World): { dx: number; dy: number } | null {
  // NOPASS=1 (measuring only): nobody passes a Decree, as if the party ignored it.
  if (process.env.NOPASS === '1') return null;
  if (w.dungeonId !== 'flue' || w.regentDecree.length === 0) return null;
  const me = w.acting;
  const p = w.player;
  const mine = w.regentDecree.find((d) => d.hero === me);
  // The holder walks to the nearest ally who can take it (a tank can take one by hand).
  if (mine) {
    let best = -1;
    let bd = Infinity;
    for (let k = 0; k < w.heroes.length; k++) {
      if (k === me || !w.canHoldDecree(k, true)) continue;
      const q = w.hero(k).player;
      const d = dhypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = k; }
    }
    if (best < 0) return null;
    const q = w.hero(best).player;
    return bd > 20 ? { dx: (q.x - p.x) / bd, dy: (q.y - p.y) / bd } : { dx: 0, dy: 0 };
  }
  // A non-tank who can take one meets the nearest holder halfway (a tank holds the boss and waits).
  if (w.canHoldDecree(me)) {
    let bd = Infinity;
    let hx = 0;
    let hy = 0;
    for (const d of w.regentDecree) {
      const h = w.hero(d.hero).player;
      const dd = dhypot(h.x - p.x, h.y - p.y);
      if (dd < bd) { bd = dd; hx = h.x; hy = h.y; }
    }
    // Only the nearest able ally to that holder goes.
    for (let k = 0; k < w.heroes.length; k++) {
      if (k === me || !w.canHoldDecree(k)) continue;
      const q = w.hero(k).player;
      if (dhypot(hx - q.x, hy - q.y) < bd) return null;
    }
    if (bd > 20 && bd < 600) return { dx: (hx - p.x) / bd, dy: (hy - p.y) / bd };
  }
  return null;
}

/** How close an Anvil tank holds the Cinder Colossus in his Plate Shift version, px from his middle. */
export const ANVIL_SHIFT_HOLD = 200;

/**
 * The Smeltery's Plate Shift: an Anvil tank (a ranged Slagbinder) fights from about 340 px, and in
 * this version that cost the Anvil party half its wins (forced version, seeds 1-160 at t10: 59/160
 * against 119 in the Wheel version). Held at `ANVIL_SHIFT_HOLD` it wins 117/160. The same hold in
 * the Wheel version cost 11 of 80, so it applies to Plate Shift only. Not while one of his
 * telegraphs is out, so the usual step-out still clears a Slag Sweep. NOANVILHOLD=1 turns it off.
 */
export function anvilHold(w: World): { dx: number; dy: number } | null {
  if (w.dungeonId !== 'smeltery' || w.player.stance !== 'anvil' || !w.isTank(w.acting)) return null;
  if (w.bossIndex < 0 || process.env.NOANVILHOLD === '1') return null;
  const e = w.enemies[w.bossIndex];
  // Phase 16 U1 (QA on #599): a Plate Shift echo needs the hold too, once his echo turns have begun.
  const shiftEcho = w.bossEcho === 'shift' && !!e && e.hp <= e.maxHp * RAID_ECHO.colossus && process.env.NOSHIFTECHOHOLD !== '1';
  if (w.bossVariant !== 'shift' && !shiftEcho) return null;
  if (!e?.alive || w.telegraphs.some((t) => t.alive && t.owner === w.bossIndex)) return null;
  const p = w.player;
  const d = dhypot(e.x - p.x, e.y - p.y) || 1;
  return d > ANVIL_SHIFT_HOLD ? { dx: (e.x - p.x) / d, dy: (e.y - p.y) / d } : null;
}

/**
 * Where a non-tank should step to stand behind the Cinder Colossus (raid 3), or null when it
 * is already there or is the tank. Stays out of his front cone on the way round by circling at
 * a safe radius. Once Meltdown cracks his plate the blades and the Lumen fight as usual, but a
 * ranged damage hero keeps its ring: left alone it drifts out of reach and loses about a
 * quarter of its damage just when the race against the pulses is on.
 */
export function colossusFlank(w: World): { dx: number; dy: number } | null {
  // NOFLANK=1 (measuring only): nobody goes round, as if the party ignored the plate.
  if (process.env.NOFLANK === '1') return null;
  if (w.dungeonId !== 'smeltery' || w.bossIndex < 0 || w.isTank(w.acting)) return null;
  if (w.bossPhase >= 3 && (w.cls === 'duskblade' || w.cls === 'bulwark' || w.cls === 'lumen')) return null;
  const e = w.enemies[w.bossIndex];
  if (!e?.alive || e.kind !== 'colossus') return null;
  const p = w.player;
  // Y3 Millstone: in (or just ahead of) his grinding front, get clear of it (NOMILL=1 turns this off).
  if (w.millT > 0 && process.env.NOMILL !== '1') {
    const at0 = datan2(p.y - e.y, p.x - e.x);
    const d0 = dhypot(p.x - e.x, p.y - e.y) || 1;
    const lead = ((at0 - w.colFacing) * w.millDir + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    if (d0 < e.def.radius + MILL.range + 40 && lead > -MILL.arc - 0.2 && lead < MILL.arc + 0.6) {
      const tx = -dsin(at0) * w.millDir, ty = dcos(at0) * w.millDir;
      const ox = (p.x - e.x) / d0, oy = (p.y - e.y) / d0;
      // Close in, his front turns slower than a hero walks: keep ahead of it. Further out it turns faster: step out of its reach.
      const far = d0 > e.def.radius + MILL.range * 0.5;
      const dx = far ? ox : tx + ox * 0.35, dy = far ? oy : ty + oy * 0.35, n = dhypot(dx, dy) || 1;
      return { dx: dx / n, dy: dy / n };
    }
  }
  // In a Slag Sweep: let the usual step-out handle it.
  for (const t of w.telegraphs) {
    if (!t.alive || t.shape !== 'cone' || t.owner !== w.bossIndex) continue;
    const d0 = dhypot(p.x - t.x, p.y - t.y);
    const off0 = Math.abs(((datan2(p.y - t.y, p.x - t.x) - t.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d0 < t.r + 30 && off0 < t.arc / 2 + 0.3) return null;
  }
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  const r = e.def.radius + (melee ? w.swingReach * 0.6 : 170);
  const back = w.colFacing + w.colPlate + Math.PI;
  const at = datan2(p.y - e.y, p.x - e.x);
  const off = Math.abs(((at - back + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const d = dhypot(p.x - e.x, p.y - e.y);
  if (off < Math.PI / 4 && Math.abs(d - r) < 60) return null;
  // Circle round: aim a quarter turn closer to his back each step, at a radius clear of the sweep.
  const ring = Math.max(r, d < r ? r : Math.min(d, r + 120));
  const sgn = ((at - back + Math.PI * 3) % (Math.PI * 2)) - Math.PI > 0 ? -1 : 1;
  const next = off < Math.PI / 4 ? back : at + sgn * Math.min(off, Math.PI / 4);
  const tx = e.x + dcos(next) * ring;
  const ty = e.y + dsin(next) * ring;
  const dd = dhypot(tx - p.x, ty - p.y) || 1;
  return { dx: (tx - p.x) / dd, dy: (ty - p.y) / dd };
}

/** BOSSV2: the point of the safe quarter (centred on angle mid) a hero stands on to break bellows e. */
function kmStand(e: { x: number; y: number }, mid: number, melee: boolean): { x: number; y: number } {
  const r = dhypot(e.x, e.y), ba = datan2(e.y, e.x);
  const off = datan2(dsin(ba - mid), dcos(ba - mid));
  const a = mid + Math.max(-0.7, Math.min(0.7, off));
  const rr = Math.max(60, r * dcos(ba - a) - (melee ? 30 : 0));
  return { x: dcos(a) * rr, y: dsin(a) * rr };
}

/** BOSSV2 Kiln Mother: where to walk (stage 1 eggs, stage 2 the safe quarter and its bellows), or null. */
/** How hard an Emberwright bot pulls in to Flame Wave a boss when the wave is ready (ABILITY_IMPACT). */
export const BOT_WAVE_PULL = 0.2;

function kmStep(w: World): { dx: number; dy: number } | null {
  if (!w.kmStage || process.env.NOKMV2 === '1') return null;
  const p = w.player;
  const to = (x: number, y: number, stop = 6) => { const dx = x - p.x, dy = y - p.y, d = dhypot(dx, dy); return d < stop ? { dx: 0, dy: 0 } : { dx: dx / d, dy: dy / d }; };
  if (w.kmStage === 1) {
    let best: { x: number; y: number } | null = null, bd = Infinity;
    for (const g of w.kmEggs) {
      if (!g.alive || g.dur - g.t > 4) continue;
      const d = dhypot(g.x - p.x, g.y - p.y);
      if (d < bd) { bd = d; best = g; }
    }
    return best ? to(best.x, best.y, 0) : null;
  }
  if (!w.kmInKiln) return null;
  const safe = w.kmHeat.safe, mid = (safe * Math.PI) / 2;
  const inSafe = w.kmQuarter(p.x, p.y) === safe && dhypot(p.x, p.y) > 40;
  // Design (25 Nov): never step onto burning ground for a bellows. A melee hero takes only a bellows standing in the
  // safe quarter; a ranged one shoots any bellows in reach from the point of the safe quarter nearest it (inside its
  // edge by 0.08 rad).
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  const reach = plantReach(w) - 10;
  const clock = w.kmStepIn;
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (const e of w.enemies) {
    if (!e.alive || e.kind !== 'kilnBellows') continue;
    const q = w.kmQuarter(e.x, e.y);
    if (melee && q !== safe) continue;
    const st = kmStand(e, mid, melee);
    // Only if it can still get over the leading line before the next step's warning runs out (design, 25 Nov).
    const lineOff = Math.max(0, mid + Math.PI / 4 - datan2(st.y, st.x) - 2 * Math.PI * Math.round((mid + Math.PI / 4 - datan2(st.y, st.x)) / (2 * Math.PI)));
    const cross = dhypot(st.x, st.y) * dsin(Math.min(Math.PI / 2, lineOff));
    if (cross / w.moveSpeed > clock.next + clock.warn * 0.7) continue;
    const far = dhypot(e.x - st.x, e.y - st.y);
    if (!melee && far > reach) continue;
    const d = dhypot(st.x - p.x, st.y - p.y) + far;
    if (d < bd) { bd = d; best = e; }
  }
  if (best) { const st = kmStand(best, mid, melee); return to(st.x, st.y); }
  // Nothing to break from here: wait near the middle at the safe quarter's leading edge (the side the safe quarter
  // steps to next), so a step means a few paces across the line, not a walk round the floor (design, 25 Nov: a
  // Bulwark at 128/s took 3 ticks a step walking from one quarter's middle to the next at radius 260).
  void inSafe;
  const lead = mid + Math.PI / 4 - 0.15;
  return to(dcos(lead) * KM_WAIT_R, dsin(lead) * KM_WAIT_R);
}

/** BOSSV2: how far from the middle a bot waits in the kiln stage. */
const KM_WAIT_R = 110;

/**
 * 1.0 CP2 "roll on red": with a red mark about to land on it and the roll ready, the bot rolls, the way it was already
 * stepping (else straight out from the mark's middle). Only while attentive, like its kicks, so a lower skill misses
 * some. NOROLL=1 turns it off for measuring.
 */
export const BOT_ROLL = { lead: 0.2 };
const NOROLL = typeof process !== 'undefined' && process.env?.NOROLL === '1';

/**
 * 1.0 CP2 signature verbs for bots. Parry: a Bulwark raises its shield (holds E) when a red mark it stands in lands
 * within `parryLead` s. Charged shot: a gunner charges (holds Q) at a big foe while nothing red is on it and it is above
 * `chargeHp` health, and lets go at full charge. Light motes: a hurt hero (not the tank) walks to a mote within
 * `moteReach` while under `moteHp` health. NOVERBS=1 turns all three off for measuring.
 */
export const BOT_VERBS = { parryLead: 0.2, chargeHp: 0.5, moteHp: 0.5, moteReach: 200, havenPull: 0.15 };
const NOVERBS = typeof process !== 'undefined' && process.env?.NOVERBS === '1';

function botVerbs(w: World, inp: Input, skill: number): Input {
  const p = w.player;
  if (NOVERBS || p.hp <= 0 || w.phase !== 'fight') return inp;
  const attentive = (w.tick % 20) / 20 < skill;
  const slot = w.holdVerbSlot;
  if (slot === 1 && w.cls === 'bulwark') {
    // Keep the shield up through the window once raised for a mark; raise it for one about to land.
    const raised = w.shieldRaised && (p.holdT ?? 0) < PARRY.window && w.tellLanding(PARRY.window);
    if (raised || (attentive && w.tellLanding(BOT_VERBS.parryLead))) return { ...inp, hold: 1 };
    return inp;
  }
  if (slot === 0 && w.cls === 'slagbinder') {
    const c = w.chargeLevel;
    const safe = p.hp > p.maxHp * BOT_VERBS.chargeHp && !w.markedAt(p.x, p.y);
    if (c >= 0) return c < 1 && safe ? { ...inp, hold: 0, cast: inp.cast === 0 ? undefined : inp.cast } : inp;
    if (attentive && safe) {
      const t = w.bladeTarget(SLAG_KIT.cannonRange);
      if (t >= 0 && w.enemies[t].def.rank !== 'normal') return { ...inp, hold: 0, cast: inp.cast === 0 ? undefined : inp.cast };
    }
    return inp;
  }
  // Light motes: walk over one when hurt, if it is close and not inside a red mark. Never off a downed ally: the pick-up
  // starts over each time (batch 16 step 5zzzx: a hurt rescuer went back and forth between a mote and the body).
  if (!rescue(w) && w.cls !== 'bulwark' && p.hp < p.maxHp * BOT_VERBS.moteHp && w.lightMotes.length && attentive) {
    let best = BOT_VERBS.moteReach * BOT_VERBS.moteReach, bx = 0, by = 0, found = false;
    for (const m of w.lightMotes) {
      const d2 = sq(m.x - p.x) + sq(m.y - p.y);
      if (d2 < best && !w.markedAt(m.x, m.y)) { best = d2; bx = m.x; by = m.y; found = true; }
    }
    if (found && !w.markedAt(p.x, p.y)) {
      const d = Math.max(1, Math.sqrt(best));
      return { ...inp, x: (bx - p.x) / d, y: (by - p.y) / d };
    }
  }
  return inp;
}

export function botInput(w: World, skill = 1): Input {
  // FILL_BOT_AIM (batch 16 step 5b): outside a boss fight a Fill bot misses a share of the foes' marks, as a player does.
  if (FILL_BOT_AIM.forget > 0 && w.fillBotInRoom()) return perceiveLate(w, 0, FILL_BOT_AIM.forget, w.seed, () => botInputSeen(w, skill));
  return botInputSeen(w, skill);
}

function botInputSeen(w: World, skill: number): Input {
  const inp = botVerbs(w, botMove(w, skill), skill);
  if (inp.hold === 1) return inp; // a raised shield takes the mark instead of a roll
  if (NOROLL || !w.rollReady || w.player.hp <= 0 || (w.tick % 20) / 20 >= skill) return inp;
  const t = w.redLanding(BOT_ROLL.lead);
  if (!t) return inp;
  const p = w.player;
  if (dhypot(inp.x, inp.y) > 0.01) return { ...inp, roll: true };
  const dx = p.x - t.x, dy = p.y - t.y, d = dhypot(dx, dy);
  // Standing on a cone's tip or a circle's exact middle: roll the way the hero faces.
  return d > 1 ? { ...inp, x: dx / d, y: dy / d, roll: true } : { ...inp, x: dcos(p.facing), y: dsin(p.facing), roll: true };
}

function botMove(w: World, skill = 1): Input {
  const p = w.player;
  if (w.phase === 'choose' && w.gates.length) {
    const g = w.gates[botGate(w)];
    return { x: g.x - p.x, y: g.y - p.y };
  }
  // Halls: walk the map between fights, but a telegraph a dead pack left behind still lands, so step out of it first
  // (the arena's intro does the same through the usual dodge below).
  if (w.hallsOn && w.phase !== 'fight' && !w.telegraphs.some((t) => t.alive && t.kind !== 'soak' && sq(t.x - p.x) + sq(t.y - p.y) < sq(t.r + 40))) return hallsWalk(w);
  // Carry the ember (EMBER_JOB): carry an ember to the brazier, else go for the nearest loose one; the rolls on red still
  // come from botInput.
  const job = emberStep(w) ?? hearthStep(w) ?? sealStep(w);
  if (job) return { x: job.dx, y: job.dy, cast: botCast(w, skill) };
  // Glarewell: a Glare beats everything else. Get into a pillar's shade and hold still there.
  if (w.pillars.length) {
    let left = Infinity;
    for (const e of w.enemies) if (e.alive && e.castId === 'glare') left = Math.min(left, e.castDur - e.castT);
    if (left < Infinity) {
      const cast = botCast(w, skill);
      if (w.shadowed(p.x, p.y)) return { x: 0, y: 0, cast };
      const s = nearestShade(w);
      if (s) {
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const d = dhypot(dx, dy) || 1;
        // Too far to walk there in time: use the class's step (Blink, Glimmer Step, Sidestep) toward it.
        const late = d > w.moveSpeed * left * 0.9 && d > 120;
        const step = late && cast !== 3 && w.cls !== 'bulwark' && w.canCast(1) && !w.isAlt(1) ? 1 : cast;
        return { x: dx / d, y: dy / d, cast: step };
      }
    }
  }
  // The Wrackline: when the Ebb warns or pulls, get onto the nearest raft that's afloat and stay near its middle.
  const raft = ebbRaft(w);
  if (raft) return { x: raft.dx, y: raft.dy, cast: raftHop(w, raft.d) ?? botCast(w, skill) };
  // ONDRELV2: burning slag, so step out of it, away from its middle (the tank drags him off it this way).
  const boss = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
  for (const a of w.slagPatches) {
    if (a.glow !== 0) continue;
    const dx = p.x - a.x, dy = p.y - a.y, d = dhypot(dx, dy) || 1;
    if (d > ONDRELV2.r + 16) continue;
    // A fresh patch lands right under him (d is ~0, so "away from its middle" is no direction): walk away from the boss, or
    // straight on if he's not on him.
    let ux = dx / d, uy = dy / d;
    if (d < 6) {
      const bx = boss?.alive ? p.x - boss.x : dcos(p.facing), by = boss?.alive ? p.y - boss.y : dsin(p.facing);
      const bl = dhypot(bx, by) || 1;
      ux = bx / bl; uy = by / bl;
    }
    const s = w.hallsOn ? hallsSteer(w, ux, uy) : { x: ux, y: uy };
    return { x: s.x, y: s.y, cast: botCast(w, skill) };
  }
  // The Flue's Summons: get before the throne (inside SUMMONS.radius) before it lands (NOCOURT=1 turns this off for measuring).
  // Step out of a circle first (the Ash Fall falls with the call), then come in.
  const inCircle = w.telegraphs.some((t) => t.alive && t.kind !== 'soak' && t.shape === 'circle' && sq(t.x - p.x) + sq(t.y - p.y) < sq(t.r + 12));
  if (w.summonsT > 0 && !inCircle && w.bossIndex >= 0 && process.env.NOCOURT !== '1') {
    const b = w.enemies[w.bossIndex];
    const d = dhypot(b.x - p.x, b.y - p.y) || 1;
    if (d > SUMMONS.radius * 0.75) return { x: (b.x - p.x) / d, y: (b.y - p.y) / d, cast: botCast(w, skill) };
  }
  // The call comes with every Ash Fall, so walk in to the throne before it is due: a ranged hero
  // 300 px out loses 1.5 s of its 2.5 s warning to its own Ash circle and can't reach him in time.
  // Measured on the court seeds of 1-160 at Flue t11: Anvil tank 21/76 -> 47/76, two Emberwrights 31/74 -> 59/74.
  if (!inCircle && w.summonsDue() < BOT_SUMMONS_LEAD && process.env.NOCOURT !== '1') {
    const b = w.enemies[w.bossIndex];
    const d = dhypot(b.x - p.x, b.y - p.y) || 1;
    if (d > SUMMONS.radius * 0.9) return { x: (b.x - p.x) / d, y: (b.y - p.y) / d, cast: botCast(w, skill) };
  }
  // The Smeltery's Plate Shift: an Anvil tank holds the Colossus close (see anvilHold).
  const hold = anvilHold(w);
  if (hold) return { x: hold.dx, y: hold.dy, cast: botCast(w, skill) };
  // The Crucible's Brimming: stand on a cooling island that isn't about to sink (NOISLAND=1 turns this off for measuring).
  const isle = islandStep(w);
  if (isle) return { x: isle.dx, y: isle.dy, cast: botCast(w, skill) };
  // Y3 Inhale: while Vorhulm warns or breathes in, keep back from his mouth and walk out against the pull (NOINHALE=1 turns this off).
  if (w.inhaleStage > 0 && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && process.env.NOINHALE !== '1') {
    const b = w.enemies[w.bossIndex];
    const dx = p.x - b.x, dy = p.y - b.y, d = dhypot(dx, dy) || 1;
    if (d < b.def.radius + INHALE.bite + 90) return { x: (dx / d) * skill, y: (dy / d) * skill, cast: botCast(w, skill) };
  }
  // Y3 the Overflow: when the pit floods in from the rim, get in close to her (NOFLOW=1 turns this off for measuring).
  if (w.flowStage > 0 && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && process.env.NOFLOW !== '1') {
    const b = w.enemies[w.bossIndex];
    const dx = b.x - p.x, dy = b.y - p.y, d = dhypot(dx, dy) || 1;
    if (d > OVERFLOW.safeR - 45) return { x: (dx / d) * skill, y: (dy / d) * skill, cast: botCast(w, skill) };
  }
  // Coldmarrow co-op: under the Long Night, a hero with a dim coal runs into a brighter ally's light.
  const glow = longNightShelter(w);
  if (glow) return { x: glow.dx, y: glow.dy, cast: botCast(w, skill) };
  // DOWN_TURNS (batch 6 step 5): this hero's Downstroke turn comes first. Walk straight under the plate and hold still.
  const plate = w.telegraphs.find((t) => t.alive && t.kind === 'soak' && t.owner === -3 && t.turn === w.acting);
  if (plate && !((p.pressedT ?? 0) > 0) && process.env.NOTURNS !== '1') {
    const dx = plate.x - p.x, dy = plate.y - p.y, d = dhypot(dx, dy) || 1;
    const cast = botCast(w, skill);
    return d > plate.r * 0.5 ? { x: (dx / d) * skill, y: (dy / d) * skill, cast } : { x: 0, y: 0, cast };
  }
  // Co-op: pick a downed ally back up (one rescuer per downed hero, not the one the boss is on).
  const save = rescue(w);
  if (save) {
    // A dash would carry them off the body, and a pick-up left early starts over.
    let cast = botCast(w, skill);
    if (cast !== undefined && !w.isAlt(cast) && RESCUE_DASH[w.cls]?.includes(cast)) cast = undefined;
    return save.d > 3 ? { x: save.dx / save.d, y: save.dy / save.d, cast } : { x: 0, y: 0, cast };
  }
  // V8 Emberdrift: a hero whose coal is running low walks to the nearest fallen ember.
  const drift = driftGrab(w, skill);
  if (drift) return { x: drift.dx, y: drift.dy, cast: botCast(w, skill) };
  // QUEEN_FURY Snuffed Out: her lights are out, so walk into the gold ring of light (it lights the coal again).
  const ring = queenRing(w, skill);
  if (ring) return { x: ring.dx, y: ring.dy, cast: botCast(w, skill) };
  // The Hoard: in Ember Feast a non-tank grabs the nearest spilled ember before Old Vorhulm eats it.
  const ember = emberGrab(w, skill);
  if (ember) return { x: ember.dx, y: ember.dy, cast: botCast(w, skill) };
  // The Flue: pass a Decree on (the holder walks to an ally who can take it; that ally meets it).
  const decree = decreePass(w);
  if (decree) return { x: decree.dx, y: decree.dy, cast: botCast(w, skill) };
  // The Smeltery: a non-tank works the Colossus's open back while his plate holds.
  const flank = colossusFlank(w);
  if (flank) return { x: flank.dx, y: flank.dy, cast: botCast(w, skill) };
  // The Hoard: while an ally is swallowed, a hero out of reach of the Craw closes on it (the boss follows its tank there).
  if (w.craw >= 0 && !((p.swallowT ?? 0) > 0)) {
    const c = w.enemies[w.craw];
    const d = dhypot(c.x - p.x, c.y - p.y) || 1;
    if (d > 280) return { x: (c.x - p.x) / d, y: (c.y - p.y) / d, cast: botCast(w, skill) };
  }
  // BOSSV2 Kiln Mother: stamp an egg that's close to hatching; in the kiln, keep to the safe quarter and break the
  // bellows from it (design's kiln-mother-v2.md, "Bots"; NOKMV2=1 turns this off for measuring).
  const km = kmStep(w);
  if (km) return { x: km.dx, y: km.dy, cast: botCast(w, skill) };
  let fx = 0;
  let fy = 0;
  // PLANT: the Emberwright's walk in for Flame Wave, which doesn't stop it planting.
  let waveX = 0, waveY = 0;
  const melee = w.cls === 'duskblade' || w.cls === 'bulwark';
  const reach = w.cls === 'bulwark' ? w.sweepReach : w.swingReach;
  if (melee) {
    // Close in on the target and stay in blade reach.
    const t = w.bladeTarget(900);
    if (t >= 0) {
      const e = w.enemies[t];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = dhypot(dx, dy) || 1;
      const want = e.def.radius + reach * 0.6;
      if (d > want) {
        fx += (dx / d) * 0.05;
        fy += (dy / d) * 0.05;
      } else if (d < e.def.radius + 24) {
        // Too close: big foes hurt on contact, so step back to the edge of reach.
        fx -= (dx / d) * 0.05 * skill;
        fy -= (dy / d) * 0.05 * skill;
      } else if (w.cls === 'duskblade' && e.def.rank !== 'normal' && d < e.def.radius + reach * 0.45) {
        // The Duskblade has no armor: it fights big foes from the tip of its blades.
        fx -= (dx / d) * 0.1 * skill;
        fy -= (dy / d) * 0.1 * skill;
      }
    }
  }
  // ABILITY_IMPACT: Flame Wave hits a boss hard, so with it ready an Emberwright steps in to it (unless a red mark is
  // about to land); it comes back out to orb range on its own once the wave is spent.
  if (w.cls === 'emberwright' && !w.isAlt(0) && w.canCast(0) && w.bossIndex >= 0 && !w.redLanding(0.8)) {
    const b = w.enemies[w.bossIndex];
    const dx = b.x - p.x, dy = b.y - p.y, d = dhypot(dx, dy) || 1;
    if (b.alive && b.def.rank === 'boss' && d < 520 && d > 200) {
      waveX = (dx / d) * BOT_WAVE_PULL * skill;
      waveY = (dy / d) * BOT_WAVE_PULL * skill;
      fx += waveX;
      fy += waveY;
    }
  }
  // Phase 16 U2: an Ashwall that faces this hero shelters its foes and its own front, so a melee hero walks round
  // it (the shield turns slower than a hero circles close in). NOASHWALL=1 turns this off for measuring.
  // Ranged heroes don't: at Kiln t8, seeds 1-160, circling took the Emberwright from 93 to 76 wins (and it
  // shortened its Ashwall fight from 120 to 81 s). Melee circling cuts the fight by a quarter, wins within 5.
  if (melee && process.env.NOASHWALL !== '1') {
    for (const e of w.enemies) {
      if (!e.alive || e.kind !== 'ashwall') continue;
      const at = datan2(p.y - e.y, p.x - e.x);
      const off = angleOff(at, e.aux);
      const d = dhypot(p.x - e.x, p.y - e.y) || 1;
      if (Math.abs(off) >= ASHWALL.frontArc || d > 420) continue;
      // Keep going round the way we are already off its front.
      const sgn = off >= 0 ? 1 : -1;
      fx += -dsin(at) * sgn * 0.12 * skill;
      fy += dcos(at) * sgn * 0.12 * skill;
      break;
    }
  }
  // Phase 16 U2: a planted Ballast barely feels hits and slams round itself, so step out of its reach and let it
  // walk after you (NOBALLAST=1 turns this off for measuring). A melee hero comes back in once it walks.
  if (process.env.NOBALLAST !== '1') {
    for (const e of w.enemies) {
      if (!e.alive || e.kind !== 'ballast' || e.aux < BALLAST.plantDelay) continue;
      const dx = p.x - e.x, dy = p.y - e.y, d = dhypot(dx, dy) || 1;
      if (d > BALLAST.reach + e.def.radius + 30) continue;
      fx += (dx / d) * 0.2 * skill;
      fy += (dy / d) * 0.2 * skill;
      break;
    }
  }
  // Phase 16 U2: once a Lampeye's gaze is half full and it can still see you, put the nearest pillar between you and
  // it (NOLAMPEYE=1 turns this off for measuring). Its gaze fades there and the hero steps back out once it has.
  // Ranged heroes only: a melee hero does better to stay on the eye and finish it (skills' U4: the Duskblade won 89
  // of 160 hiding against 127 for the Shades control, and the Bulwark 118 against 145, which not hiding restores).
  if (process.env.NOLAMPEYE !== '1' && !melee && w.pillars.length) {
    for (const e of w.enemies) {
      if (!e.alive || e.kind !== 'lampeye' || e.aux < LAMPEYE.full * 0.5 || !w.lampeyeSees(e, p.x, p.y)) continue;
      let best: { x: number; y: number; r: number } | null = null, bd = Infinity;
      for (const c of w.pillars) {
        if (c.cracked) continue;
        const dd = dhypot(c.x - p.x, c.y - p.y);
        if (dd < bd) { bd = dd; best = c; }
      }
      if (!best) break;
      const ux = best.x - e.x, uy = best.y - e.y, ul = dhypot(ux, uy) || 1;
      const hx = best.x + (ux / ul) * (best.r + 25) - p.x, hy = best.y + (uy / ul) * (best.r + 25) - p.y;
      const hl = dhypot(hx, hy) || 1;
      fx += (hx / hl) * 0.25 * skill;
      fy += (hy / hl) * 0.25 * skill;
      break;
    }
  }
  // Phase 16 U2: a Dimhorn out in the dark winds up its Dark Call, so once it is well on its way bring your coal's
  // light over it (NODIMHORN=1 turns this off for measuring).
  if (process.env.NODIMHORN !== '1' && p.coal !== undefined) {
    for (const e of w.enemies) {
      if (!e.alive || e.kind !== 'dimhorn' || (e.aux < DIMHORN.callAt * 0.4 && e.castId !== 'darkCall')) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = dhypot(dx, dy) || 1;
      if (d < (p.coalR ?? COLD.maxR) * 0.6) break;
      // A ranged hero doesn't walk through a pack after it (15 Dec): it backs off inside the light, so the chase never
      // ends, the hero never stands to shoot, and the hounds bit it down (Emberwright Coldmarrow t4, 3 of 32 runs).
      if (!melee && w.enemies.some((f) => f.alive && f !== e && dhypot(f.x - p.x, f.y - p.y) - f.def.radius < BOT_PLANT.dimhornPack)) break;
      fx += (dx / d) * 0.3 * skill;
      fy += (dy / d) * 0.3 * skill;
      break;
    }
  }
  // V1: a Hollow Rift keeps spitting Ashlings, so every hero works its way to it (the tip: break the Rift first).
  // Melee heroes already reach it through bladeTarget; a ranged hero closes to orb range of it.
  if (!melee) {
    for (const e of w.enemies) {
      if (!e.alive || like(e.kind) !== 'rift' || w.stress) continue;
      const d = dhypot(e.x - p.x, e.y - p.y) || 1;
      if (d > 170) { fx += ((e.x - p.x) / d) * 0.12 * skill; fy += ((e.y - p.y) / d) * 0.12 * skill; }
      break;
    }
  }
  // Backing off foes (kiteX/Y) is footwork, not a mechanic: plantHere doesn't count it as a pull outside a boss fight.
  let kiteX = 0, kiteY = 0;
  for (const e of w.enemies) {
    if (!e.alive || melee) continue;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 260 * 260) continue;
    // Stay in orb range of bosses: only back off when they get close.
    if (e.def.rank !== 'normal' && d2 > 200 * 200) continue;
    const wgt = (e.def.rank === 'normal' ? 1 : 6) / Math.max(d2, 100);
    kiteX += dx * wgt;
    kiteY += dy * wgt;
  }
  fx += kiteX;
  fy += kiteY;
  // V2: stay out of a lava channel; cross it straight across, never along it.
  for (const c of w.lava) {
    const ux = c.x2 - c.x1;
    const uy = c.y2 - c.y1;
    const L2 = ux * ux + uy * uy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - c.x1) * ux + (p.y - c.y1) * uy) / L2));
    const ox = p.x - (c.x1 + ux * t);
    const oy = p.y - (c.y1 + uy * t);
    const d = dhypot(ox, oy) || 1;
    if (d >= c.w / 2 + 30) continue;
    // The rest of the bot's pull, across the channel (negative: toward it). A hero pressed
    // hard against the near bank crosses (a quick burn) rather than standing pinned there.
    const across = (fx * ox + fy * oy) / d;
    const pressed = across < -0.25 * dhypot(fx, fy) && dhypot(fx, fy) > 0.02;
    const side = pressed ? -1 : 1;
    fx += (ox / d) * 0.3 * side;
    fy += (oy / d) * 0.3 * side;
  }
  // Halls H2b: while a room is sealing, stay well inside it (walking out before the grates drop leashes the pack).
  if (w.hallsOn) {
    for (const rm of w.halls!.rooms) {
      if (rm.lock === undefined || rm.lock < 0 || rm.lock >= HALLS.lockDelay) continue;
      const g = roomGap(rm, p.x, p.y);
      if (g < -HALLS.corridor || g > 90) continue;
      const n = roomInward(rm, p.x, p.y);
      fx += n.x * 2 * Math.max(0.5, dhypot(fx, fy));
      fy += n.y * 2 * Math.max(0.5, dhypot(fx, fy));
    }
  }
  // Halls, HALLS_RINGS=1 (measuring only, off by default): in a fight, keep clear of other sleeping packs, as of lava (a
  // player sees a ring from 400 away). It halves double pulls (Kiln t2 Emberwright average bot, seeds 1-300: 130 -> 67
  // runs with one) but doesn't add wins (79 -> 71 of 300, noise), so it stays a switch until design rules on it.
  if (w.hallsOn && process.env.HALLS_RINGS === '1') {
    for (const pk of w.halls!.packs) {
      if (pk.state !== 'asleep') continue;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = dhypot(dx, dy) || 1;
      const edge = HALLS.ringKeep;
      if (d >= edge) continue;
      // A wall it slides along: drop the part of its move toward the pack, then push out, growing to full 120 inside.
      const ux = dx / d, uy = dy / d;
      const inward = -(fx * ux + fy * uy);
      if (inward > 0) { fx += ux * inward; fy += uy * inward; }
      const k = Math.min(1, (edge - d) / 120) * Math.max(0.3, dhypot(fx, fy));
      fx += ux * k;
      fy += uy * k;
    }
  }
  // Site cards have no movement rules: pulling a Bulwark to a stone (Back to Stone) cost 23 of 80
  // Coldmarrow runs that took it, and a Slagbinder staying in lava (Slag Wade) 10 of 45 Kiln runs.
  // The Coldmarrow: a ranged hero brings a Frost Warden inside its coal's light to crack it.
  if (!melee && p.coalR !== undefined) {
    let wi = -1;
    let wd = Infinity;
    for (let k = 0; k < w.enemies.length; k++) {
      const e = w.enemies[k];
      if (!e.alive || e.kind !== 'frostWarden') continue;
      const d = dhypot(e.x - p.x, e.y - p.y);
      if (d < wd) { wd = d; wi = k; }
    }
    if (wi >= 0 && wd < 450) {
      const e = w.enemies[wi];
      const want = Math.max(e.def.radius + 45, p.coalR + e.def.radius - 25);
      const k = wd > want ? 0.12 : wd < e.def.radius + 40 ? -0.12 : 0;
      fx += ((e.x - p.x) / (wd || 1)) * k * skill;
      fy += ((e.y - p.y) / (wd || 1)) * k * skill;
      kiteX += ((e.x - p.x) / (wd || 1)) * k * skill;
      kiteY += ((e.y - p.y) / (wd || 1)) * k * skill;
    }
  }
  // Co-op Lumen: keep the hero who most needs healing inside Radiant Burst and Sanctuary
  // reach, standing off to the side of the boss's line so its cones miss.
  const ward = lumenWard(w);
  if (ward >= 0) {
    const a = w.hero(ward).player;
    let ox = 0;
    let oy = 0;
    if (w.bossIndex >= 0 && w.enemies[w.bossIndex].alive) {
      const b = w.enemies[w.bossIndex];
      const bd = dhypot(a.x - b.x, a.y - b.y) || 1;
      const side = Math.sign((p.x - a.x) * -(a.y - b.y) + (p.y - a.y) * (a.x - b.x)) || 1;
      ox = (-(a.y - b.y) / bd) * side * LUMEN_STANDOFF;
      oy = ((a.x - b.x) / bd) * side * LUMEN_STANDOFF;
    }
    const dx = a.x + ox - p.x;
    const dy = a.y + oy - p.y;
    const d = dhypot(dx, dy) || 1;
    if (d > 30) {
      fx += (dx / d) * 0.08 * skill;
      fy += (dy / d) * 0.08 * skill;
    }
  }
  // FILL_LEASH (batch 16 step 5zb): in a room fight a Fill bot keeps within reach of the player (the co-op duo's healer
  // found them 500-1,000 units off, out of heal reach and off screen): past `fight` units, a pull back that grows to
  // `pull` over `ramp` more.
  const leash = FILL_LEASH.fight > 0 && w.phase === 'fight' ? w.fillLeashTo() : null;
  if (leash && leash.d > FILL_LEASH.fight) {
    const k = FILL_LEASH.pull * Math.min(1, (leash.d - FILL_LEASH.fight) / FILL_LEASH.ramp) * skill;
    fx += (leash.dx / leash.d) * k;
    fy += (leash.dy / leash.d) * k;
  }
  // 1.0 CP2 Spark Haven: a Lumen who caught it steps back into its Sanctuary while the ground lasts and a big foe is near
  // (a gentle pull, BOT_VERBS.havenPull, on top of the rest of the steering).
  if (w.cls === 'lumen' && w.rank('haven') > 0 && p.sanctT > 0.5 && w.enemies.some((e) => e.alive && e.def.rank !== 'normal' && sq(e.x - p.x) + sq(e.y - p.y) < sq(500))) {
    const dx = p.sanctX - p.x, dy = p.sanctY - p.y, d = dhypot(dx, dy) || 1;
    if (d > w.sanctuaryRadius * 0.7) { fx += (dx / d) * BOT_VERBS.havenPull * skill; fy += (dy / d) * BOT_VERBS.havenPull * skill; }
  }
  // The Ashvents (G3): spread out while Scatter Embers is winding up.
  // YSMERETV2 stage 2: either flame's Scatter counts.
  let beltX = 0, beltY = 0;
  const scatter = w.heroes.length > 1 && process.env.NOSPREAD !== '1' && w.bossIndex >= 0
    && (w.ysStage === 2 ? w.enemies.some((e) => e.alive && e.kind === 'ysmeret' && e.castId === 'scatter')
      : w.enemies[w.bossIndex].alive && w.enemies[w.bossIndex].castId === 'scatter');
  // YSMERETV2 stage 2 (design's bot rule): the tank holds the flame with more health, everyone else burns the one with
  // less first, then the other. Walking up to it is how a bot picks it (auto-attacks hit the nearest foe).
  const flame = w.ysStage === 2 ? focusFlame(w) : null;
  if (flame) {
    const dx = flame.x - p.x, dy = flame.y - p.y;
    const d = dhypot(dx, dy) || 1;
    // Melee closes in; a ranged hero holds inside the flare range (YSMERETV2.flareR), and hurries if it has drifted out.
    const want = melee ? flame.def.radius + 30 : YSMERETV2.flareR * 0.7;
    const k = d > YSMERETV2.flareR - 10 ? 0.5 : 0.12;
    if (d > want) { fx += (dx / d) * k * skill; fy += (dy / d) * k * skill; }
  }
  // OSKELV2 stage 2-3 (design's bot rule): walk against the press bed, and keep at least OSKEL_CRUSH_GAP off the crush
  // line (the downstream rim). A Downstroke taker already walks to its plate, which rides the belt. The walk against it
  // is a velocity, added after the steering is normalised (as a force it walked bots across the floor at full pace).
  if (w.osStage >= 2 && process.env.NOBELT !== '1') {
    const cx = dcos(w.osDir), cy = dsin(w.osDir);
    const v = (w.osStage === 3 ? OSKELV2.belt3 : OSKELV2.belt) / Math.max(1, w.moveSpeed);
    beltX = -cx * v * skill; beltY = -cy * v * skill;
    const d = dhypot(p.x, p.y) || 1;
    let off = datan2(p.y, p.x) - w.osDir;
    off = datan2(dsin(off), dcos(off));
    if (Math.abs(off) <= OSKELV2.arc / 2 + 0.3 && d > w.arenaR - OSKELV2.depth - OSKEL_CRUSH_GAP) {
      fx += (-p.x / d - cx) * 0.6 * skill; fy += (-p.y / d - cy) * 0.6 * skill;
    }
  }
  if (scatter) {
    const near = nearestAlly(w);
    if (near && near.d < SCATTER_GAP) {
      fx += (-near.dx / (near.d || 1)) * 0.7 * skill;
      fy += (-near.dy / (near.d || 1)) * 0.7 * skill;
    }
  }
  // Phase 12 W2, Ondrel's Ironload: everyone gathers on the marked hero, who walks to the others.
  if (w.loadHero >= 0 && w.heroes.length > 1 && process.env.NOSTACK !== '1') {
    const m = w.heroData(w.loadHero).player;
    if (w.loadHero !== w.acting) {
      const dx = m.x - p.x, dy = m.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > IRONLOAD.radius * 0.5) { fx += (dx / d) * 0.7 * skill; fy += (dy / d) * 0.7 * skill; }
    } else {
      let cx = 0, cy = 0, n = 0;
      for (let k = 0; k < w.heroes.length; k++) {
        const q = w.heroData(k).player;
        if (k === w.acting || q.hp <= 0) continue;
        cx += q.x; cy += q.y; n++;
      }
      if (n) {
        const dx = cx / n - p.x, dy = cy / n - p.y;
        const d = dhypot(dx, dy) || 1;
        if (d > 40) { fx += (dx / d) * 0.4 * skill; fy += (dy / d) * 0.4 * skill; }
      }
    }
  }
  // Verb sets in a party: a ranged hero plays its set's verb. Deepguard: stay within reach of an ally.
  // Ventwalker: keep clear of every ally (the Lumen keeps its healing post instead). Melee stay on the target.
  if (!melee && w.heroes.length > 1 && !scatter) {
    const near = nearestAlly(w);
    if (near && near.d > 0) {
      const r = SET_TUNING.dgRange;
      let k = 0;
      const vent = w.setCount('ventwalker') >= 2 && w.cls !== 'lumen';
      if ((w.setCount('deepguard') >= 2 || (BOT_PARTY.huddle && !vent)) && near.d > r * 0.75) k = 0.15;
      else if (vent && near.d < r * 1.2) k = -0.15;
      fx += (near.dx / near.d) * k * skill;
      fy += (near.dy / near.d) * k * skill;
    }
  }
  // Coldmarrow Thin Ice: keep off cracks (warned or open). Step out toward Nhevra's side if she's
  // up (she holds still in her strip while the river is cracked), else the near side.
  const nhevra = w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && w.enemies[w.bossIndex].kind === 'nhevra' ? w.enemies[w.bossIndex] : null;
  for (const c of w.cracks) {
    if (!c.alive) continue;
    const nx = -dsin(c.angle);
    const ny = dcos(c.angle);
    const side = (p.x - c.x) * nx + (p.y - c.y) * ny;
    if (Math.abs(side) < COLD.crackHalfW + 40) {
      const bossSide = nhevra ? (nhevra.x - c.x) * nx + (nhevra.y - c.y) * ny : 0;
      // Only cross toward her while the crack is still a warning; once it's open water, take the near side.
      const sg = nhevra && c.t < COLD.crackWarn ? Math.sign(bossSide) || 1 : Math.sign(side) || 1;
      fx += nx * sg * 0.8 * skill;
      fy += ny * sg * 0.8 * skill;
    }
  }
  const vent = soakFor(w);
  let soaking = false;
  // Outside the boss's TOGETHER ring: walk to it, never stop to plant on the way (14 Dec: a solo Slagbinder planted
  // through the steady pull toward the Glass Heir's Lens Focus ring and took the miss).
  let toRing = false;
  // A Bulwark with Resolve to spare stands in blooms and smothers them.
  const smother = w.cls === 'bulwark' && p.heat >= 10;
  for (const t of w.telegraphs) {
    if (!t.alive) continue;
    if (smother && t.kind === 'bloom') continue;
    // NOTURNS=1 (measuring only): every hero runs under every Downstroke, as if nobody took turns.
    if (t.kind === 'soak' && t.owner === -3 && process.env.NOTURNS !== '1' && downstrokeTaker(w, t) !== w.acting) {
      // The Pressworks: a Downstroke that isn't this hero's turn is a hazard, so step out of it.
      const dx = p.x - t.x;
      const dy = p.y - t.y;
      const d = dhypot(dx, dy) || 1;
      if (d < t.r + 30) { fx += (dx / d) * 0.6 * skill; fy += (dy / d) * 0.6 * skill; }
      continue;
    }
    // NOTITHE=1 (measuring only): nobody answers the Regent's Tithe.
    if (t.kind === 'soak' && t.owner === -5 && process.env.NOTITHE === '1') continue;
    if (t.kind === 'soak') {
      // Co-op: only go to the circle this hero was given (so a pair of vents is split).
      if (vent && t !== vent) continue;
      // Run into the gold circle and hold still in it.
      const dx = t.x - p.x;
      const dy = t.y - p.y;
      const d = dhypot(dx, dy) || 1;
      // TOGETHER's ring (the boss's together move) pulls harder: missing it costs every hero TOGETHER.stack.miss.
      const pull = t.owner === TOGETHER.ringOwner ? 1 : 0.6;
      if (d > t.r * 0.5) {
        if (t.owner === TOGETHER.ringOwner) toRing = true;
        fx += (dx / d) * pull * skill;
        fy += (dy / d) * pull * skill;
      } else soaking = true;
      continue;
    }
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    const d = dhypot(dx, dy) || 1;
    // A Sluice Crawler's bloom feeds a foe caught in it when it bursts (NODRAG=1 turns this off for measuring).
    // In a party only, and never the Bulwark (it holds the foes, and Smothers when it can): alone, leading a Crawler
    // out cost more than the heal (Foundry t6 arena: Emberwright full 89 -> 44 of 120; leading only one already inside,
    // Lumen avg 42 -> 28), so a solo hero steps out as from any ring.
    const feed = t.kind === 'bloom' && w.heroes.length > 1 && w.cls !== 'bulwark' && process.env.NODRAG !== '1' ? bloomFeeder(w, t, p) : null;
    // A ranged hero doesn't walk on to lead one already in it: that left a gearless Lumen alone with the hounds of the
    // Ashvents' Crawler opener (the H4b door test, 9 -> 7 of 16 seeds); a melee hero, whom it follows in contact, does.
    if (feed && (melee || !feed.inside) && d < t.r + (feed.inside ? BLOOM_DRAG : 40)) {
      // One already in it follows you: walk on until it trails out too. One outside walks after you: leave on its
      // side, so its way to you never crosses the ring.
      const fx0 = feed.inside ? dx / d : (feed.e.x - t.x) / (dhypot(feed.e.x - t.x, feed.e.y - t.y) || 1);
      const fy0 = feed.inside ? dy / d : (feed.e.y - t.y) / (dhypot(feed.e.x - t.x, feed.e.y - t.y) || 1);
      fx += fx0 * 0.6 * skill;
      fy += fy0 * 0.6 * skill;
      continue;
    }
    if (d < t.r + 30) {
      const k = melee ? 0.6 : 0.2;
      if (t.shape === 'cone' && t.arc >= Math.PI * 0.9) {
        // Only from inside it (or right on its edge): outside, stay put.
        if ((dx * dcos(t.angle) + dy * dsin(t.angle)) / d < -0.1) continue;
        // A half-floor cut (Die Cut): walk straight back across its edge, everyone at full pace.
        fx -= dcos(t.angle) * 0.8 * skill;
        fy -= dsin(t.angle) * 0.8 * skill;
      } else if (t.shape === 'cone' && t.r === KILN_TURN.reach && t.owner !== -3) {
        // Phase 15 Y3 Turning Fire: only the cone the hero is in matters, and the way out is back against the turn.
        const off = datan2(dsin(datan2(dy, dx) - t.angle), dcos(datan2(dy, dx) - t.angle));
        if (Math.abs(off) > t.arc / 2 + 0.1) continue;
        const a = datan2(dy, dx) - w.turnDir * (Math.PI / 2);
        fx += dcos(a) * 0.8 * skill;
        fy += dsin(a) * 0.8 * skill;
      } else if (t.shape === 'cone') {
        // A long cone can't be outrun: step sideways out of it instead. Once a hero has seen a cone (reactBot models
        // noticing it late), it steps out as hard as a skilled one: scaling the step by skill too left a skill-0.5
        // Emberwright barely moving, and the Kiln Mother's aimed cone was most of its novice t3 losses (skills,
        // 23 Nov). At skill 1 nothing changes.
        const side = Math.sign(dsin(datan2(dy, dx) - t.angle)) || 1;
        fx += -dsin(t.angle) * side * k;
        fy += dcos(t.angle) * side * k;
      } else {
        let ux = dx / d;
        let uy = dy / d;
        // A ring dropped at your feet: don't run out of it straight into a big foe.
        if (melee && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive) {
          const b = w.enemies[w.bossIndex];
          const bx = b.x - p.x;
          const by = b.y - p.y;
          const bd = dhypot(bx, by) || 1;
          if (bd < 220 && (ux * bx + uy * by) / bd > -0.3) {
            // Go out the side away from the boss instead.
            const side = Math.sign(ux * -by + uy * bx) || 1;
            ux = (-by / bd) * side - (bx / bd) * 0.5;
            uy = (bx / bd) * side - (by / bd) * 0.5;
            const ul = dhypot(ux, uy) || 1;
            ux /= ul;
            uy /= ul;
          }
        }
        fx += ux * k * skill;
        fy += uy * k * skill;
      }
    }
  }
  // Collect nearby XP when it is reasonably safe.
  let best = Infinity;
  let gx = 0;
  let gy = 0;
  for (const g of w.gems) {
    if (!g.alive || g.pulled) continue;
    const d2 = sq(g.x - p.x) + sq(g.y - p.y);
    if (d2 < best) { best = d2; gx = g.x - p.x; gy = g.y - p.y; }
  }
  if (best < 300 * 300) {
    const d = Math.sqrt(best) || 1;
    fx += (gx / d) * 0.012;
    fy += (gy / d) * 0.012;
  }
  // Stay within interrupt range of the boss.
  if (w.bossIndex >= 0) {
    const b = w.enemies[w.bossIndex];
    if (b.alive && b.def.rank === 'boss') {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const d = dhypot(dx, dy) || 1;
      if (d > (melee ? 160 : 340)) {
        fx += (dx / d) * 0.03 * skill;
        fy += (dy / d) * 0.03 * skill;
      }
    }
  }
  // Maelra: once her Temper builds, lead her across a steam vent by standing
  // on the far side of it so her path crosses the steam.
  if (process.env.NOVENT !== '1' && w.vents.length && w.temper >= 2 && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive) {
    const b = w.enemies[w.bossIndex];
    let best = w.vents[0];
    let bd = Infinity;
    for (const v of w.vents) {
      const d = dhypot(v.x - b.x, v.y - b.y) + dhypot(v.x - p.x, v.y - p.y);
      if (d < bd) { bd = d; best = v; }
    }
    // Y3 Sealed Vents: only the open vent works.
    if (w.openVent >= 0 && versionLive(w, 'seal') && w.vents[w.openVent]) best = w.vents[w.openVent];
    const vx = best.x - b.x;
    const vy = best.y - b.y;
    const vd = dhypot(vx, vy) || 1;
    const tx = best.x + (vx / vd) * (best.r + 50) - p.x;
    const ty = best.y + (vy / vd) * (best.r + 50) - p.y;
    const td = dhypot(tx, ty) || 1;
    fx += (tx / td) * 0.06 * skill;
    fy += (ty / td) * 0.06 * skill;
  }
  // Y3 Creeping Rime: keep out of the frost as it creeps after you.
  if (w.rimeOn) {
    const dx = p.x - w.rimeX, dy = p.y - w.rimeY, d = dhypot(dx, dy) || 1;
    const reach = CREEPING_RIME.r + 70;
    if (d < reach) { fx += (dx / d) * 0.6 * skill * (1 - d / reach + 0.3); fy += (dy / d) * 0.6 * skill * (1 - d / reach + 0.3); }
    // Held off her body, it slides round her: a hero close in steps on round her, away from it (RIMEROUND=0 to measure without).
    const nh = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
    if (nh?.alive && d < reach && process.env.RIMEROUND !== '0') {
      const bx = p.x - nh.x, by = p.y - nh.y, bd = dhypot(bx, by) || 1;
      if (bd < nh.def.radius + 120) {
        const side = Math.sign(bx * (w.rimeY - nh.y) - by * (w.rimeX - nh.x)) || 1;
        const k = Number(process.env.RIMEROUND ?? 0.5) * skill;
        fx += (by / bd) * side * k;
        fy += (-bx / bd) * side * k;
      }
    }
  }
  // Glarewell: hide from a Glare, burst a Brand in the open, stay out of the lamps' beam.
  if (w.pillars.length) {
    const glaring = w.enemies.some((e) => e.alive && e.castId === 'glare');
    if (glaring && !w.shadowed(p.x, p.y)) {
      let bx = 0;
      let by = 0;
      let bd = Infinity;
      for (const c of w.pillars) {
        if (c.cracked) continue;
        // The shade spot lies past the pillar, away from the light (the centre, or the Lensmother's Carried Light).
        const cx = c.x - w.lightX, cy = c.y - w.lightY;
        const d = dhypot(cx, cy) || 1;
        const sx = w.lightX + (cx / d) * (d + c.r + 45);
        const sy = w.lightY + (cy / d) * (d + c.r + 45);
        const dd = dhypot(sx - p.x, sy - p.y);
        if (dd < bd) { bd = dd; bx = sx; by = sy; }
      }
      if (bd < Infinity) {
        const td = bd || 1;
        fx += ((bx - p.x) / td) * 0.9 * skill;
        fy += ((by - p.y) / td) * 0.9 * skill;
      }
    }
    if (w.markT > 0) {
      const k = (w.markT < 1.6 ? 0.5 : 0.2) * skill;
      const away = (x: number, y: number, r: number) => {
        const dx = p.x - x;
        const dy = p.y - y;
        const d = dhypot(dx, dy) || 1;
        if (d < r) { fx += (dx / d) * k * (1 - d / r); fy += (dy / d) * k * (1 - d / r); }
      };
      for (const c of w.pillars) if (!c.cracked) away(c.x, c.y, 110 + c.r + 50);
      for (const e of w.enemies) if (e.alive) away(e.x, e.y, 110 + e.def.radius + 40);
    }
    const lb = w.lampBeam;
    if (lb) {
      const vx = lb.x2 - lb.x1;
      const vy = lb.y2 - lb.y1;
      const len2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - lb.x1) * vx + (p.y - lb.y1) * vy) / len2));
      const dx = p.x - (lb.x1 + vx * t);
      const dy = p.y - (lb.y1 + vy * t);
      const d = dhypot(dx, dy) || 1;
      if (d < 90) { fx += (dx / d) * 0.4 * skill; fy += (dy / d) * 0.4 * skill; }
    }
  }
  if (w.tgMarkT > 0) {
    // TOGETHER spread: a mark round every hero bursts. Step clear of the other heroes and of the boss's adds (the burst
    // feeds them); the boss herself it doesn't touch.
    const k = (w.tgMarkT < 1.6 ? 0.6 : 0.25) * skill;
    const R = TOGETHER.spread.r;
    const away = (x: number, y: number, r: number) => {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = dhypot(dx, dy) || 1;
      if (d < r) { fx += (dx / d) * k * (1 - d / r); fy += (dy / d) * k * (1 - d / r); }
    };
    for (let h = 0; h < w.heroes.length; h++) {
      if (h === w.acting) continue;
      const q = w.heroData(h).player;
      if (q.hp > 0) away(q.x, q.y, R * 2 + 30);
    }
    for (const e of w.enemies) if (e.alive && e.def.rank !== 'boss') away(e.x, e.y, R + e.def.radius + 30);
    // Alone the mark is planted where you stood (step 5za): step off it.
    // You start on its middle, so with no way out yet, go sideways from the boss (or right if none).
    if (w.tgPlanted) {
      let dx = p.x - w.tgSpotX, dy = p.y - w.tgSpotY;
      const d = dhypot(dx, dy);
      if (d < R + 40) {
        if (d < 4) {
          const b = w.bossIndex >= 0 ? w.enemies[w.bossIndex] : undefined;
          dx = b ? -(b.y - p.y) : 1;
          dy = b ? b.x - p.x : 0;
        }
        const n = dhypot(dx, dy) || 1;
        fx += (dx / n) * skill * 2;
        fy += (dy / n) * skill * 2;
      }
    }
  }
  // Don't get pinned against the arena wall (on a Halls map: the nearest room or corridor wall).
  const fromCenter = dhypot(p.x, p.y);
  const edge = w.arenaR ?? ARENA;
  if (w.hallsOn) {
    const wp = wallPush(w.halls!, p.x, p.y, 140);
    fx += wp.x * wp.k * 0.04;
    fy += wp.y * wp.k * 0.04;
  } else if (!w.stress && fromCenter > edge - 140) {
    const k = ((fromCenter - (edge - 140)) / 140) * 0.04;
    fx -= (p.x / fromCenter) * k;
    fy -= (p.y / fromCenter) * k;
  }
  // Close in when every foe is out of comfortable range.
  let nd = Infinity;
  let nx = 0;
  let ny = 0;
  let near: Enemy | null = null;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d = dhypot(e.x - p.x, e.y - p.y);
    if (d < nd) { nd = d; nx = e.x - p.x; ny = e.y - p.y; near = e; }
  }
  // Every foe is behind a sealed room's island or grates, where its orbs stop: walk round to the nearest.
  if (near && w.hallsOn && !melee && !w.enemies.some((e) => e.alive && shotClear(w, e))) {
    const wp = hallsWay(w.halls!, p.x, p.y, near.x, near.y, BOT_WALK_STEP, true, botWay(w));
    const wl = dhypot(wp.x - p.x, wp.y - p.y) || 1;
    fx += ((wp.x - p.x) / wl) * 0.03;
    fy += ((wp.y - p.y) / wl) * 0.03;
  }
  // Ranged attacks stop at the screen's edge (plantReach): between that and 380 a bot would circle, out of reach, without a shot.
  if (nd > (melee ? 380 : plantReach(w) - BOT_PLANT.reach) && nd < Infinity) {
    fx += (nx / nd) * 0.01;
    fy += (ny / nd) * 0.01;
  }
  // Objectives: loot on the ground, ember veins and rifts, when it is calm enough.
  const threat = dhypot(fx, fy);
  let onVein = false;
  let ox = 0;
  let oy = 0;
  let od = Infinity;
  const consider = (x: number, y: number, max: number) => {
    const d = dhypot(x - p.x, y - p.y);
    if (d < max && d < od) { od = d; ox = x - p.x; oy = y - p.y; }
  };
  for (const d of w.drops) if (d.alive) consider(d.x, d.y, 520);
  for (const v of w.veins) {
    if (!v.alive) continue;
    if (dhypot(v.x - p.x, v.y - p.y) < 30) onVein = true;
    consider(v.x, v.y, 480);
  }
  for (const e of w.enemies) if (e.alive && like(e.kind) === 'rift') consider(e.x, e.y, 520);
  if (od < Infinity && !onVein) {
    const k = threat < 0.01 ? 0.03 : 0.015;
    fx += (ox / (od || 1)) * k;
    fy += (oy / (od || 1)) * k;
  }
  const cast = botCast(w, skill);
  if ((soaking || onVein) && threat < 0.012) return { x: beltX, y: beltY, cast };
  // PLANT (13 Dec): a ranged hero's basic attack is at full power only while it stands still, so it plants to shoot
  // whenever nothing pulls it (no mark, no mechanic) and no foe is close, and walks off (kites) when one is.
  if (!melee && !toRing && plantHere(w, fx - waveX, fy - waveY, kiteX, kiteY)) return { x: beltX, y: beltY, cast };

  // Drift in a slow circle so the bot doesn't pin itself in one spot.
  const a = w.time * 0.15;
  fx += dcos(a) * 0.002;
  fy += dsin(a) * 0.002;
  const len = dhypot(fx, fy) || 1;
  if (w.hallsOn) { const s = hallsSteer(w, fx / len, fy / len); return { x: s.x, y: s.y, cast }; }
  if (beltX || beltY) {
    // Full pace where the steering points, less the belt's carry; capped at full pace.
    const ox = fx / len + beltX, oy = fy / len + beltY, ol = Math.max(1, dhypot(ox, oy));
    return { x: ox / ol, y: oy / ol, cast };
  }
  return { x: fx / len, y: fy / len, cast };
}

/**
 * PLANT bots (13 Dec 2026): when a ranged bot stands still to shoot.
 * - `pull`: steering stronger than this is a mechanic or a mark to walk out of (kiting off foes is 1/d, ~0.01; marks,
 *   pillars, lava and the rest are 0.1 and up), so the bot keeps walking.
 * - `close`/`closeBig`: a trash foe (or an elite or boss) whose edge is nearer than this makes it walk off; once walking,
 *   it plants again only when the nearest is past `clear` (`clearBig`), so it kites in steps: walk off, plant, shoot.
 * - `reach`: only plants with a foe inside its basic attack's reach (less this margin), else it walks in.
 * - `hold`: a fresh plant stays `hold` s (long enough to loose a shot) unless a foe is within `hard`.
 * - `kite`: walking off that can't open a gap in `kite` s turns and shoots anyway (Hounds run nearly as fast as a hero).
 * - `hardRoom` (15 Dec): `hard` outside a boss fight at the Coldmarrow. Rimehounds sit inside 15 px of a hero, so at `hard` it never turned
 *   and never shot; at 0 it plants unless one overlaps it. With the footwork and Dimhorn rules: Emberwright Coldmarrow
 *   t4+t6, seeds 1-64, room deaths 16 -> 5 of 128.
 * - `dimhornPack`: a ranged hero doesn't chase a Dimhorn into its light while another foe is this near (edge to centre).
 * Tuned on Kiln t1-3 average bots: with the rule off this bot wins as the old one did (Emberwright 4/4 t1, seeds 1-4).
 */
export const BOT_PLANT = { pull: 0.1, pullBoss: 0.6, close: 40, closeBig: 40, clear: 80, clearBig: 90, reach: 20, hold: 1, hard: 15, hardRoom: 0, kite: 0.6, dimhornPack: 120 };
/** Per world, per hero: when it planted (plantAt, -1 while it walks) and when it began walking off (kiteAt, -1 while planted). */
const planting = new WeakMap<World, { plantAt: number; kiteAt: number }[]>();

/**
 * Forgets the bot's plant timing and heading for this World (`planting`, `ways` and `sides` live outside it). A resumed run replays only the logged
 * thumb, so the World matches tick for tick but a bot steering it starts with no plant held: tests that play a bot on
 * from both the live and the replayed World call this on both first (tests/runlog.test.ts, batch 3 step 1). A real
 * player's thumb has no such memory, and ally bots rebuild theirs while the replay asks them again.
 */
export function forgetPlant(w: World): void {
  planting.delete(w);
  ways.delete(w);
  sides.delete(w);
}

/** Per world, per hero: where the bot was last heading round the walls (hallsWay's memo). */
const ways = new WeakMap<World, WayMemo[]>();
function botWay(w: World): WayMemo {
  let all = ways.get(w);
  if (!all) { all = []; ways.set(w, all); }
  return (all[w.acting] ??= { to: WAY_NONE });
}

/**
 * Whether the hero's basic attack gets to foe `e`. An Emberwright's orbs stop at a sealed room's grates and islands
 * (World.updateOrbs); every other attack lands from where the hero stands. 23 Dec 2026: planted across a ring room's
 * island from its last two foes, the bot shot the island for 230-290 s.
 */
function shotClear(w: World, e: Enemy): boolean {
  if (w.cls !== 'emberwright' || !w.hallsOn) return true;
  const p = w.player, n = Math.ceil(dhypot(e.x - p.x, e.y - p.y) / BOT_WALK_STEP);
  for (let k = 0; k < n; k++) {
    if (grateCut(w.halls!, p.x + ((e.x - p.x) * k) / n, p.y + ((e.y - p.y) * k) / n, p.x + ((e.x - p.x) * (k + 1)) / n, p.y + ((e.y - p.y) * (k + 1)) / n)) return false;
  }
  return true;
}

function plantReach(w: World): number {
  if (w.cls === 'lumen') return LUMEN_REACH.reach;
  if (w.cls === 'slagbinder') return w.gunner ? SLAG_KIT.cannonRange : SLAG_KIT.lobRange;
  // The Emberwright's orbs reach EMBER_REACH (on screen, 20 Dec 2026): planting further off is standing still for nothing.
  if (w.cls === 'emberwright') return EMBER_REACH.reach;
  return 480;
}

function plantHere(w: World, fx: number, fy: number, kx = 0, ky = 0): boolean {
  const p = w.player;
  let all = planting.get(w);
  if (!all) { all = []; planting.set(w, all); }
  const st = (all[w.acting] ??= { plantAt: -1, kiteAt: -1 });
  // Strict PLANT (14 Dec): a solo ranged hero facing a boss has to plant through her steady pull, or it never shoots.
  // Solo only: in a party the same pull carries the group mechanics (rings, flames, a wounded ally to reach).
  const boss = w.heroes.length === 1 && w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && w.enemies[w.bossIndex].def.rank === 'boss';
  // Outside a boss fight, backing off foes (and keeping a Frost Warden at the light's edge) is footwork, not a pull: with
  // Rimehounds on it that alone passed `pull`, so the bot never stood to shoot and was bitten down (15 Dec, Coldmarrow).
  // Coldmarrow only: elsewhere the same rule made the Lumen's Foundry t4 boss slower (63 -> 85 s median, seeds 1-20) with
  // nothing in the boss fight itself changed, so it stays where the packs are made of lungers held at the light's edge.
  const bossUp = w.bossIndex >= 0 && w.enemies[w.bossIndex].alive && w.enemies[w.bossIndex].def.rank === 'boss';
  const footwork = !bossUp && w.dungeonId === 'coldmarrow';
  if (footwork) { fx -= kx; fy -= ky; }
  if (BOT_PLANT.pull < 0 || dhypot(fx, fy) > (boss ? BOT_PLANT.pullBoss : BOT_PLANT.pull) || (p.rollT ?? 0) > 0) { st.plantAt = -1; st.kiteAt = -1; return false; }
  const planted = st.plantAt >= 0;
  // A fresh plant holds `hold` s (long enough to loose a shot) unless a foe is right on it. Walking off that can't open a
  // gap in `kite` s (Hounds run nearly as fast as a hero) turns and shoots anyway.
  const holding = planted && w.time - st.plantAt < BOT_PLANT.hold;
  const turn = !planted && st.kiteAt >= 0 && w.time - st.kiteAt >= BOT_PLANT.kite;
  let gap = Infinity, inReach = false;
  const reach = plantReach(w) - BOT_PLANT.reach;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d = dhypot(e.x - p.x, e.y - p.y) - e.def.radius;
    if (d < reach && !inReach) inReach = shotClear(w, e);
    const big = e.def.rank !== 'normal';
    const line = holding || turn ? (footwork ? BOT_PLANT.hardRoom : BOT_PLANT.hard) : planted ? (big ? BOT_PLANT.closeBig : BOT_PLANT.close) : (big ? BOT_PLANT.clearBig : BOT_PLANT.clear);
    gap = Math.min(gap, d - line);
  }
  const ok = inReach && gap >= 0;
  if (ok) { if (!planted) st.plantAt = w.time; st.kiteAt = -1; }
  else { st.plantAt = -1; if (st.kiteAt < 0 && inReach) st.kiteAt = w.time; }
  return ok;
}

/**
 * YSMERETV2 stage 2 (design's bot rule): the tank on the flame it held in stage 1 (the most threat), the healer on the
 * other, and any other heroes split evenly, so neither flame is ever left alone long enough to flare.
 */
/** OSKELV2: how far bots keep off the crush line (design's bot rule). */
const OSKEL_CRUSH_GAP = 80;

function focusFlame(w: World): Enemy | null {
  const f0 = w.ysF0 >= 0 && w.enemies[w.ysF0].alive ? w.enemies[w.ysF0] : null;
  const f1 = w.ysF1 >= 0 && w.enemies[w.ysF1].alive ? w.enemies[w.ysF1] : null;
  if (!f0 || !f1) return f0 ?? f1;
  if (w.isTank(w.acting)) return f0;
  if (w.cls === 'lumen') return f1;
  // The others alternate, the first one with the tank.
  let n = 0;
  for (let k = 0; k < w.acting; k++) if (!w.isTank(k) && w.heroes[k].cls !== 'lumen') n++;
  return n % 2 === 0 ? f0 : f1;
}

/**
 * H2c: in a fight on a Halls map, a move that runs into a wall slides along it, and in a corner it breaks out the way
 * that leads least toward the nearest foe (a Hall's or a Cross's corner otherwise pins a kiting bot: seed 8, a
 * Slagbinder held in a Hall's corner by two husks). The arena's round wall never needed it.
 */
function hallsSteer(w: World, fx: number, fy: number): { x: number; y: number } {
  const m = w.halls!, p = w.player, r = 18;
  // Inside a sealed room (or one sealing), its grates are walls too.
  const sealed = m.rooms.find((rm) => rm.lock !== undefined && rm.lock >= 0 && roomGap(rm, p.x, p.y) >= 0);
  const at = (x: number, y: number) => (sealed ? roomGap(sealed, x, y) >= r : inside(m, x, y, r));
  let nx = 0, ny = 0, nd = Infinity, nr = 0;
  for (const e of w.enemies) {
    if (!e.alive) continue;
    const d = dhypot(e.x - p.x, e.y - p.y);
    if (d < nd) { nd = d; nr = e.def.radius; nx = (e.x - p.x) / (d || 1); ny = (e.y - p.y) / (d || 1); }
  }
  // A move toward a foe near its wall only looks as far as that foe: a Dimhorn hugging a wall out in the dark (seed 10)
  // otherwise held a melee hero off at the probe's length until its Dark Call landed.
  const reach = (dx: number, dy: number) => (nd < 140 && dx * nx + dy * ny > 0.7 ? Math.max(10, nd - nr - r) : 120);
  const ok = (dx: number, dy: number) => { const L = reach(dx, dy); return at(p.x + dx * Math.min(60, L), p.y + dy * Math.min(60, L)) && at(p.x + dx * L, p.y + dy * L); };
  if (ok(fx, fy)) return { x: fx, y: fy };
  let bx = fx, by = fy, best = -Infinity;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 2 * Math.PI, dx = dcos(a), dy = dsin(a);
    if (!ok(dx, dy)) continue;
    const score = dx * fx + dy * fy - (nd < 300 ? 0.6 * Math.max(0, dx * nx + dy * ny) : 0);
    if (score > best) { best = score; bx = dx; by = dy; }
  }
  return { x: bx, y: by };
}

const NEW_CAPS: TalentId[] = [
  'cinderTide', 'searingBloom', 'ashenMantle', 'openVeins', 'killingRhythm', 'shadowSlip',
  'ironVigil', 'grudge', 'shieldWake', 'noonfire', 'haven', 'chorus',
];
const MEASURE_NEW = typeof process !== 'undefined' && !!process.env.NEW_CAPS;
/** BOT_BRANCH=bastion,grace (balance tools only): the bot drafts these branches first until their capstone, to measure branches it rarely commits to. */
const FORCE_BRANCH = typeof process !== 'undefined' ? (process.env.BOT_BRANCH ?? '').split(',').filter(Boolean) : [];
/** BOT_CAP=haven (balance tools only): the bot takes these capstones over their twin, to measure the one it would skip. */
const FORCE_CAP = typeof process !== 'undefined' ? (process.env.BOT_CAP ?? '').split(',').filter(Boolean) : [];
/** BOT_SITE=1 (balance tools only): the bot takes a site card whenever one is offered, unless a capstone is. */
const FORCE_SITE = typeof process !== 'undefined' && process.env.BOT_SITE === '1';
/** BOT_RELIC=fireBrick (balance tools only): the bot takes this Relic whenever it's offered. */
const FORCE_RELIC = (typeof process !== 'undefined' ? process.env.BOT_RELIC : undefined) as RelicId | undefined;
/**
 * The bot's Relic order (design, 27 Nov: the plainest first; Fire Brick late, as a bot that kites seldom stands still).
 * CP4 (29 Nov, 12 Relics): ranked by how much each shortens a bot's boss fight, the longest fight it has. Measured on
 * Wrackline t13 Bulwark, seeds 1-20, each Relic forced (boss median): Loose Lid 63 s, Wet Clay 73, Spare Wick / Kiln
 * Wash / Wet Rag 78, Warming Pan / Sand Glass / Slip Glaze / Fire Brick / Deep Pocket 79, Crackle Jar 82, Thin Wall 88
 * (a bot doesn't plan to stay under half health). Deep Pocket leaves the fight alone, so it sits with the neutral ones.
 */
const BOT_RELICS: RelicId[] = ['looseLid', 'wetClay', 'spareWick', 'kilnWash', 'wetRag', 'warmingPan', 'sandGlass', 'slipGlaze', 'fireBrick', 'deepPocket', 'crackleJar', 'thinWall'];

/**
 * 1.0 CP2: the play-changing Sparks per class, in the order the bot would wait for them (only used while
 * BOT_CHANGE_WAIT > 0). CP4 (27 Nov, "no Spark in more than 40% of winning builds"): with each changer the only one
 * offered, they win alike at average skill (40 seeds, Kiln 1/4, Foundry 4/7, Glarewell 7/10, no changer more than 4
 * wins behind another), so the bot no longer waits for one: with a wait of 2 every winning bot build held this list's
 * first changer (100%), which also gave fill bots one play style per class.
 */
export const BOT_CHANGE: Record<ClassId, TalentId[]> = {
  emberwright: ['conflagration', 'phoenixLance', 'ringOfAsh'],
  duskblade: ['killingRhythm', 'bladeStorm', 'crimsonTide'],
  bulwark: ['warpath', 'shieldWake', 'thornwall'],
  lumen: ['noon', 'choirOfDawn', 'haven'],
  slagbinder: ['twinPour', 'shatterpoint', 'slagTide'],
};
/** Picks a bot passes on a play-changing Spark that isn't its best (the draft shows the next one each time). 0: the bot
 * takes the first changer it is shown, and the draft's seed-set wheel spreads the three about evenly over runs. */
export const BOT_CHANGE_WAIT = 0;

/** Whether the bot passes on this play-changing Spark for now: a better one is still to come and it can wait. */
function waitForChange(w: World, id: TalentId): boolean {
  if (!isChangeSpark(id)) return false;
  const picks = Object.values(w.talents).reduce((a, r) => a + (r ?? 0), 0);
  if (picks >= BOT_CHANGE_WAIT) return false;
  const best = BOT_CHANGE[w.cls].find((c) => SPARKS[w.cls].change.includes(c) && w.canDraft(c));
  return best !== undefined && best !== id;
}

/** Takes a capstone (a play-changing Spark) when offered, otherwise commits to the branch it has the most ranks in. */
export function botChoose(w: World): number {
  // 1.0 CP2 Relic cards: BOT_RELIC=<id> (balance tools) takes that one when offered, else the bot keeps to BOT_RELICS' order.
  if (w.choices[0]?.relic) {
    const rank = (id: RelicId | undefined) => (id === FORCE_RELIC ? -1 : BOT_RELICS.indexOf(id!));
    let k = 0;
    w.choices.forEach((c, i) => { if (rank(c.relic) < rank(w.choices[k].relic)) k = i; });
    return k;
  }
  let best = 0;
  let bestScore = Infinity;
  w.choices.forEach((c, i) => {
    const def = TALENTS[c.id];
    const committed = def.branch === 'general' ? 0 : w.branchRanks(def.branch);
    // Forced only until the branch's capstone is in; after that the bot drafts as usual.
    const forced = FORCE_BRANCH.includes(def.branch) && !(Object.keys(TALENTS) as TalentId[]).some((id) => TALENTS[id].branch === def.branch && TALENTS[id].capstone && w.rank(id) > 0) ? 2000 : 0;
    // A Fusion (top ten step 2) is always taken when shown, and a card that completes one (its card says "Fuses with
    // X" and X is held) comes next, as a player reading the card would.
    const completes = !def.fusion && fusesWith(c.id).some((f) => w.rank(f.other) > 0 && !w.rank(f.fusion));
    const s = (def.capstone ? (waitForChange(w, c.id) ? 1000 : -1000) : 0) - (def.fusion ? 2000 : 0) - (completes ? 1500 : 0) - (MEASURE_NEW && NEW_CAPS.includes(c.id) ? 500 : 0) - committed * 100 - forced - (FORCE_CAP.includes(c.id) ? 3000 : 0) - (FORCE_SITE && def.where ? 900 : 0) + BOT_PRIORITY.indexOf(c.id);
    if (s < bestScore) {
      bestScore = s;
      best = i;
    }
  });
  return best;
}

/** Plays a whole run headlessly. */
export function runBot(seed: number, skill = 1, maxSeconds = 700): World {
  const w = new World({ seed });
  while (w.state !== 'ended' && w.time < maxSeconds) {
    if (w.state === 'draft') w.choose(botChoose(w));
    else w.step(botInput(w, skill));
  }
  return w;
}

/**
 * A slower player for balance checks: acts on what the full bot decided
 * `lagTicks` ticks ago, and with `skill` < 1 also misses some interrupts.
 *
 * Outdated as a player model: replaying a stale move makes a melee hero overshoot its
 * spot by its target (about 25 px at 5 ticks) and rock into contact, which badly
 * overstates melee and group difficulty (Pressworks t10: 7/40 with 0.15 s against
 * 30/40 at full skill). Use reactBot for reaction time; this stays for old numbers.
 */
export function laggedBot(lagTicks: number, skill = 1): (w: World) => Input {
  const queue: Input[] = [];
  return (w: World) => {
    queue.push(botInput(w, skill));
    const out = queue.length > lagTicks ? queue.shift()! : { x: 0, y: 0 };
    return out;
  };
}

/**
 * A player with a reaction time, for playtest and balance sims: it notices things `reactS`
 * seconds late but steers from where its hero is now (a person sees a new danger late, yet
 * never walks on from where they stood 150 ms ago). For `reactS` after it appears, the bot
 * doesn't see:
 * - a telegraph (red marks and gold soak circles),
 * - an enemy's cast (so interrupts and dodges of cast hits come late),
 * - a newly spawned enemy.
 * `skill` < 1 also misses some interrupts, as in botInput. Not covered: cues that are not
 * telegraphs, casts or foes (arena vents' glow, a boss picking a target), which it sees at once.
 *
 * With no `mistakes` it is a best case: it notices late but then plays perfectly. `mistakes` (BotMistakes) adds
 * what real players also do: now and then never noticing a mechanic, and steps that are a little off.
 */
export function reactBot(reactS: number, skill = 1, mistakes: BotMistakes = {}): (w: World) => Input {
  const forget = mistakes.forget ?? 0;
  const stepErr = mistakes.stepErr ?? 0;
  const salt = mistakes.salt ?? 0;
  return (w: World) => {
    const inp = reactS > 0 || forget > 0 ? perceiveLate(w, reactS, forget, salt, () => botInput(w, skill)) : botInput(w, skill);
    if (!stepErr || (!inp.x && !inp.y)) return inp;
    // A misjudged step: the move is off by up to stepErr radians, the same error held for STEP_WINDOW s, so the hero
    // drifts the wrong way for a moment and corrects (unlike a delayed input, it never replays an old move).
    const a = stepErr * (2 * hash01(salt, w.acting, Math.floor(w.time / STEP_WINDOW), 7) - 1);
    const c = dcos(a), sn = dsin(a);
    return { ...inp, x: inp.x * c - inp.y * sn, y: inp.x * sn + inp.y * c };
  };
}

/**
 * Execution mistakes for reactBot (all default 0, which is #639's mistake-free bot):
 * - `forget`: the chance that a hero never notices a given telegraph or enemy cast at all (it stands in it, or lets
 *   the cast finish). Rolled once per telegraph or cast and per hero, so a party doesn't all miss the same one.
 * - `stepErr`: the most a step can be off, in radians, held for STEP_WINDOW s at a time.
 * - `salt`: varies which telegraphs are forgotten and which steps go wrong, without touching the run's own rng.
 */
export interface BotMistakes {
  forget?: number;
  stepErr?: number;
  salt?: number;
}

/** How long one misjudged step lasts (s). */
export const STEP_WINDOW = 0.4;

/** A hash of four integers to [0, 1): the bot's own dice, so its mistakes never draw on the world's rng. */
function hash01(a: number, b: number, c: number, d: number): number {
  let h = 2166136261 ^ (a | 0);
  for (const v of [b, c, d]) {
    h = Math.imul(h ^ (v | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Runs `decide` with what appeared in the last `reactS` seconds hidden from it, and with what this hero `forget`s
 * hidden for good, then puts it all back. A telegraph is known by its pool slot and the tick it appeared; a cast by
 * its caster and the tick it began.
 */
function perceiveLate<T>(w: World, reactS: number, forget: number, salt: number, decide: () => T): T {
  const tele: Telegraph[] = [];
  const foes: Enemy[] = [];
  const casts: [Enemy, string][] = [];
  const tick = (age: number) => Math.round((w.time - age) * 30);
  const forgot = (kind: number, slot: number, born: number) => forget > 0 && hash01(salt * 131 + kind, w.acting, slot, born) < forget;
  w.telegraphs.forEach((t, i) => {
    if (t.alive && (t.t < reactS || forgot(1, i, tick(t.t)))) { t.alive = false; tele.push(t); }
  });
  w.enemies.forEach((e, i) => {
    if (!e.alive) return;
    if (w.time - e.spawnedAt < reactS) { e.alive = false; foes.push(e); }
    else if (e.castId && (e.castT < reactS || forgot(2, i, tick(e.castT)))) { casts.push([e, e.castId]); e.castId = ''; }
  });
  try {
    return decide();
  } finally {
    for (const t of tele) t.alive = true;
    for (const e of foes) e.alive = true;
    for (const [e, id] of casts) e.castId = id;
  }
}

/** a - b, wrapped to -PI..PI. */
function angleOff(a: number, b: number): number {
  return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

// ---------------------------------------------------------------- Phase 18 Halls H1

/**
 * The order bots clear a Halls map in: the main path (A, B, C, then the door guard E), skipping the side rooms.
 * HALLS_SIDE=1 also clears R2 (S) and R4 (D) on the way; HALLS_SKIP=1 walks round C, the named fight, when it can.
 */
export function hallsOrder(side = hallsEnv('HALLS_SIDE'), skip = hallsEnv('HALLS_SKIP')): PackRole[] {
  const order: PackRole[] = side ? ['A', 'S', 'B', 'C', 'D', 'E'] : ['A', 'B', 'C', 'E'];
  return skip ? order.filter((r) => r !== 'C') : order;
}

function hallsEnv(name: string): boolean {
  return typeof process !== 'undefined' && process.env?.[name] === '1';
}

/** The pack the party is heading for (the first in hallsOrder not yet cleared), or null once only the door is left. */
export function hallsTarget(w: World): HallsPack | null {
  const m = w.halls;
  if (!m) return null;
  // 1.0 CP2, the Kiln run's fork: the bot takes one door, HALLS_FORK=hard|easy, or else the hard door on odd seeds.
  const fork = hallsForkEnv() ?? (w.seed & 1 ? 'hard' : 'easy');
  const order = m.packs.some((q) => q.fork) ? ['A', 'B', fork === 'hard' ? 'C' : 'F', fork === 'hard' ? 'F' : 'C', 'E'] as PackRole[] : hallsOrder();
  for (const role of order) {
    const pk = m.packs.find((q) => q.role === role);
    if (pk && pk.state !== 'cleared') return pk;
  }
  return null;
}

function hallsForkEnv(): 'hard' | 'easy' | undefined {
  const v = typeof process !== 'undefined' ? process.env?.HALLS_FORK : undefined;
  return v === 'hard' || v === 'easy' ? v : undefined;
}

/** How long a bot keeps to the side it began to pass a stone or pillar on, before it tries the other. */
const SIDE_HOLD = 3;
/** Per world, per hero: the stone or pillar the bot is walking round, the side (1 right, -1 left) and until when. */
const sides = new WeakMap<World, { x: number; y: number; side: number; until: number }[]>();

/**
 * The side the bot passes stone `c` on: the one it began with, for SIDE_HOLD s, then the other. 23 Dec 2026: picked
 * fresh each tick, the side flipped for good with a bag just behind a pillar beside a ring room's island (Glarewell t15,
 * seed 373 of a 20-hour run: 14.8 hours on the spot; no fight on, so STALL never came).
 */
function keptSide(w: World, c: { x: number; y: number }, fresh: number): number {
  let all = sides.get(w);
  if (!all) { all = []; sides.set(w, all); }
  const was = all[w.acting];
  if (was && was.x === c.x && was.y === c.y) {
    if (w.time < was.until) return was.side;
    if (w.time < was.until + SIDE_HOLD) fresh = -was.side;
  }
  all[w.acting] = { x: c.x, y: c.y, side: fresh, until: w.time + SIDE_HOLD };
  return fresh;
}

/** A walk step (fx, fy), turned to pass the standing stones and pillars ahead. (gx, gy) is the way to the goal, `wp` the next way point. */
function roundStones(w: World, fx: number, fy: number, gx: number, gy: number, wp: { x: number; y: number }): { x: number; y: number } {
  const m = w.halls!, p = w.player;
  // QA, 25 Nov: a standing pillar (the Glarewell's stay up in a cleared room) dead ahead is walked round, not pressed
  // into: the push out of a pillar is straight back along the walk, so heading at its middle the hero never got past.
  // M5 QA, 27 Nov: standing stones block the same way (Coldmarrow t1 seed 2 and t4 seed 1 stood on one forever).
  for (const c of [...w.pillars.filter((q) => !q.cracked), ...w.stones]) {
    const dx = c.x - p.x, dy = c.y - p.y;
    const ahead = dx * fx + dy * fy;
    if (ahead <= 0 || ahead > c.r + 120) continue;
    const across = fx * dy - fy * dx;
    const clear = c.r + 30;
    if (Math.abs(across) >= clear) continue;
    // The pillar is on the left of the walk (across > 0): step right, and the other way round. The side is picked
    // against the line to the goal, not to the waypoint: next to a stone the waypoint can flip between two nav points
    // each step, and picking against it flipped the side too, so the hero shook on the spot (CP5 Coldmarrow, t10 seed 1).
    const k = 1.2 * (1 - Math.abs(across) / clear) + 0.4;
    const side = gx * dy - gy * dx;
    let sx = side > 0 ? fy : -fy, sy = side > 0 ? -fx : fx;
    let turn = side > 0 ? 1 : -1;
    // Step to the side that has floor past the obstacle: a stone near a wall or an inner corner leaves one side shut,
    // and stepping that way pinned the hero in the corner.
    const past = c.r + 40;
    // Top ten step 11 part 4: and the side the walk goes on from. Coldmarrow t10 seed 13 stood ~1400 s between a stone
    // and a cross room's corner hole: the line to the Sealed Jar grazed the hole, so the step went the hole's way, the
    // line shut, the way flipped back to the room's middle, and so on. A side whose point can't walk straight on to the
    // waypoint loses to one that can.
    const open = (k: number) => {
      const x = c.x + k * sx * past, y = c.y + k * sy * past;
      return inside(m, x, y, 16) && clearWalk(m, x, y, wp.x, wp.y, 0, BOT_WALK_STEP);
    };
    if (!inside(m, c.x + sx * past, c.y + sy * past, 16) && inside(m, c.x - sx * past, c.y - sy * past, 16)) turn = -turn;
    else if (!open(1) && open(-1)) turn = -turn;
    turn = keptSide(w, c, turn);
    sx = turn * fy; sy = -turn * fx;
    fx += sx * k;
    fy += sy * k;
  }
  return { x: fx, y: fy };
}

/**
 * Between fights on a Halls map: pick up a bag in reach, else walk the corridors to the next pack on the route
 * (stepping in wakes it, and the usual fight logic takes over), and with every pack on it cleared, to the boss door.
 * Keeps clear of the rings of sleeping packs it isn't after. Every hero in a party heads for the same pack.
 */
function hallsWalk(w: World): Input {
  const m = w.halls!;
  const p = w.player;
  // FILL_LEASH (batch 16 step 5zb): a Fill bot doesn't walk on ahead of the player and wake the next room alone. Past
  // `walk` units it waits; past `walk` x `back` it walks back to the player along the corridors.
  const leash = FILL_LEASH.walk > 0 ? w.fillLeashTo() : null;
  if (leash && leash.d > FILL_LEASH.walk) {
    if (leash.d <= FILL_LEASH.walk * FILL_LEASH.back) return { x: 0, y: 0 };
    const wp = hallsWay(m, p.x, p.y, p.x + leash.dx, p.y + leash.dy, BOT_WALK_STEP, true, botWay(w));
    const dx = wp.x - p.x, dy = wp.y - p.y, l = dhypot(dx, dy) || 1;
    const s = roundStones(w, dx / l, dy / l, leash.dx / leash.d, leash.dy / leash.d, wp), sl = dhypot(s.x, s.y) || 1;
    return { x: s.x / sl, y: s.y / sl };
  }
  let bag: { x: number; y: number } | null = null, bd = Infinity;
  for (const d of w.drops) {
    if (!d.alive) continue;
    const dd = dhypot(d.x - p.x, d.y - p.y);
    if (dd < 520 && dd < bd && clearWalk(m, p.x, p.y, d.x, d.y)) { bd = dd; bag = d; }
  }
  const target = hallsTarget(w);
  // Top ten step 5: a bot always breaks the Sealed Jar (stands on its middle) before it walks on to the boss door.
  const jar = w.jar?.state === 'sealed' ? w.jar : null;
  const goal = bag ?? jar ?? (target ? { x: target.x, y: target.y } : m.door);
  const wp = hallsWay(m, p.x, p.y, goal.x, goal.y, BOT_WALK_STEP, true, botWay(w));
  let fx = wp.x - p.x, fy = wp.y - p.y;
  const fl = dhypot(fx, fy) || 1;
  fx /= fl; fy /= fl;
  const gl = dhypot(goal.x - p.x, goal.y - p.y) || 1;
  const gx = (goal.x - p.x) / gl, gy = (goal.y - p.y) / gl;
  // Give other sleeping packs' rings a wide berth (the push grows inside the last 80 units outside the ring).
  for (const pk of m.packs) {
    if (pk.state !== 'asleep' || pk === target) continue;
    const dx = p.x - pk.x, dy = p.y - pk.y, d = dhypot(dx, dy) || 1;
    const edge = HALLS.reach + 80;
    if (d < edge) { const k = 1.5 * (1 - (d - HALLS.reach) / 80); fx += (dx / d) * Math.max(0, k); fy += (dy / d) * Math.max(0, k); }
  }
  ({ x: fx, y: fy } = roundStones(w, fx, fy, gx, gy, wp));
  const wall = wallPush(m, p.x, p.y, 40);
  fx += wall.x * wall.k * 0.5;
  fy += wall.y * wall.k * 0.5;
  const len = dhypot(fx, fy) || 1;
  return { x: fx / len, y: fy / len };
}
