/**
 * Phase 14 X4 (docs/design/roadmap.md, "This run's shape"): what this run rolled, for the run
 * summary (host and guests). It only reads the World (no rng, no state changes), so it is safe
 * to call at any time on the host or a guest.
 *
 * Batch 17 step 11d: floors, the tough foe, hazards and wave shapes are read from what the run MET (World.floorsMet,
 * namedMet, arenaEventsMet, wavesMet), never from the route's rolls (layoutAt, namedPlan, arenaEventAt, waveShapeAt):
 * a Halls map plays its own packs, so those rolls named dangers that never happened.
 */
import { ENCOUNTERS, type EncounterId } from './content/dungeon';
import { ENEMIES } from './content/enemies';
import { HEATS, type HeatId } from './content/heat';
import { AFFIXES, AFFIX_TIP } from './content/named';
import { RELICS } from './content/relics';
import { OMENS } from './content/omens';
import { dareLootLine } from './content/dares';
import { ARENA_EVENT_INFO, ARENA_EVENT_ORDER, NEW_FOES, NEW_FOE_BIT, STIR_BIT, STIR_IDS, STIR_INFO, WAVE_SHAPE_INFO, floorsIn, wavesIn, type ArenaEventId, type LayoutId, type WaveShape, type World } from './world';

export type ShapeKind = 'route' | 'door' | 'relic' | 'floor' | 'mark' | 'event' | 'wave' | 'stir' | 'foe' | 'boss' | 'echo' | 'heat' | 'dare';
export interface ShapeChip {
  kind: ShapeKind;
  /** Short chip text, such as "Floors: 2 stone, 1 vent". */
  label: string;
  /** The longer hold-tip text. */
  tip: string;
}

/** Each boss version's name, as its phase banner shows it (client/GameScene.ts). */
export const BOSS_VERSION_NAME: Record<string, string> = {
  cataclysm: 'Fire Rings', draw: 'Kiln Draw', turning: 'Turning Fire',
  water: 'Rising Water', tide: 'Sluicetide', seal: 'Sealed Vents',
  brand: 'Twin Brand', glint: 'Glintfall', walk: 'Carried Light',
  ice: 'Thin Ice', drift: 'Emberdrift', rime: 'Creeping Rime',
  riptide: 'Riptide', outsurge: 'The Outsurge', whirl: 'The Whirl',
  choir: 'Choir of Iron', load: 'Ironload', home: 'Homeward Hammer',
  still: 'Twin Vents', wander: 'Wandering Vents', roll: 'Rolling Vents',
  rivets: 'Rivets', cut: 'Die Cut', punch: 'Punch Line',
  pour: 'The Pour', brim: 'The Brimming', flow: 'The Overflow',
  spill: 'Ember Feast', bank: 'Banked Coals', inhale: 'Inhale',
  wheel: 'Wheel', shift: 'Plate Shift', mill: 'Millstone',
  ash: 'Ash Fall', court: 'Summons', tithe: 'Tithe',
};

/** Each floor's short chip word ("Floors: 2 stone, 1 vent" stays one line on a phone) and its tip line. */
const FLOOR_NAME: Record<Exclude<LayoutId, 'open'>, [string, string]> = {
  pillars: ['stone', 'Stones that block movement and shots'],
  channel: ['lava', 'A lava channel across the floor'],
  vents: ['vent', 'Vents that flare in turn'],
};

/** Clarity pass 4: what each named-foe trait does, short enough for a chip ("Tough foe: Warded, shields itself"). */
export const AFFIX_SHORT: Record<keyof typeof AFFIX_TIP, string> = {
  Swift: 'runs fast', Warded: 'shields itself', Vengeful: 'blows up when it dies', Brood: 'splits into a pack', Smoldering: 'leaves fire',
};

/** Clarity pass 4: "Packs: More Coming" read as jargon; the chip says how the foes came. */
const WAVE_PLAIN: Record<Exclude<WaveShape, 'arc'>, string> = {
  pincer: 'from both sides', ring: 'from all sides', reinforce: 'in a second wave',
};

export const EVENT_NAME: Record<ArenaEventId, string> = {
  caveIn: 'Cave-in', ventSurge: 'Vent surge', coldSnap: 'Cold snap', highWater: 'High water',
};


/** Step 5zx: a Halls run's fights by name, as World.fightTally counts them (main-path packs, the boss, a Deeper fight). */
function hallsFights(w: World): EncounterId[] {
  const order = ['A', 'S', 'B', 'C', 'F', 'D', 'E'];
  const main = w.halls!.packs.filter((p) => p.main).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  const fork = main.find((p) => p.fork && !p.skipped);
  const ids = main.filter((p) => !p.fork || p === fork).map((p) => p.enc);
  ids.push(w.dungeonDef.boss);
  if (w.deeper) ids.push(w.route[w.route.length - 1]);
  return ids;
}

export function runShape(w: World): ShapeChip[] {
  const out: ShapeChip[] = [];
  // The world boss's shadow is a bonus fight after the delve, not part of its route.
  const fights = w.route.map((id, k) => ({ id, k })).filter((f) => f.id !== 'worldShadow');
  const name = (id: EncounterId) => ENCOUNTERS[id]?.name.split(',')[0] ?? id;

  // Batch 16 step 5zx (5zv panel: "Rooms: 5" on a two-fight map whose goal line said "2 rooms to the boss"): a Halls
  // map's rooms are its main-path packs in path order (the fork door taken, or the first while neither is), then the boss.
  const rooms = w.halls ? hallsFights(w) : fights.map((f) => f.id);
  if (rooms.length) {
    // Step 4 of the 11 Dec batch (plain words): "Route" read as jargon to a new player; a delve is rooms.
    out.push({ kind: 'route', label: `Rooms: ${rooms.length}`, tip: `Your rooms this delve: ${rooms.map(name).join(' › ')}` });
  }

  // 1.0 CP2, the Kiln run (panel 27 Nov): the fork door taken and the Relic picked, so the run's two choices leave a trace.
  const door = w.halls?.packs.find((p) => p.fork && !p.skipped && p.state !== 'asleep');
  if (door) {
    out.push(door.fork === 'hard'
      // Clarity pass 4 (kid + casual panel, 12 Dec): "Took: the easy door" didn't say what the door gave.
      ? { kind: 'door', label: 'Hard door: extra rare loot', tip: `You took the hard door: ${name(door.enc)}, for an extra roll of rare loot` }
      : { kind: 'door', label: 'Easy door: +1 card pick', tip: 'You took the easy door: lighter foes, for an extra Spark' });
  }
  const relic = w.player.relic ? RELICS[w.player.relic] : undefined;
  // Clarity pass 4: "Carried: Loose Lid" said nothing; the chip runs full width with what the power did.
  if (relic) out.push({ kind: 'relic', label: `Your power: ${relic.name}. ${relic.text}`, tip: `The Relic you carried this delve. ${relic.text}` });
  // Top ten step 13: the Omens the player dared, and what they paid.
  if (w.dares?.length) {
    out.push({ kind: 'dare', label: `Dares: ${w.dares.length} (${dareLootLine(w.dares.length)})`, tip: `You dared ${w.dares.map((o) => OMENS[o].name).join(', ')}, for ${dareLootLine(w.dares.length)}` });
  }

  /** The fight in a map's room (`floorsMet`), else at a route slot. */
  const fightIn = (at: number) => {
    const here = w.halls?.packs.filter((p) => p.room === at && !p.skipped && p.state !== 'asleep');
    const id = here ? (here.find((p) => p.main) ?? here[0])?.enc : w.route[at];
    return id ? `${name(id)}: ` : '';
  };
  const floors = floorsIn(w.floorsMet);
  if (floors.length) {
    const kinds = [...new Set(floors.map((f) => f.id))];
    out.push({
      kind: 'floor',
      label: `Floors: ${kinds.map((l) => `${floors.filter((f) => f.id === l).length} ${FLOOR_NAME[l][0]}`).join(', ')}`,
      tip: floors.map((f) => `${fightIn(f.at)}${FLOOR_NAME[f.id][1].toLowerCase()}`).join('. '),
    });
  }

  const affix = AFFIXES[w.namedMet];
  if (affix) {
    // The plan's slot is where it spawned (a stir moves it there); on a map that is the main-path pack of that slot.
    const slot = w.namedPlan()?.at ?? -1;
    const at = w.halls ? w.halls.packs.find((p) => p.main && p.slot === slot && !p.skipped)?.enc : w.route[slot];
    out.push({ kind: 'mark', label: `Tough foe: ${affix}, ${AFFIX_SHORT[affix]}`, tip: `${at ? `${name(at)}: ` : ''}${AFFIX_TIP[affix]}` });
  }

  const evs = ARENA_EVENT_ORDER.filter((_, k) => w.arenaEventsMet & (1 << k));
  if (evs.length) out.push({ kind: 'event', label: `Hazards: ${evs.map((e) => EVENT_NAME[e]).join(', ')}`, tip: evs.map((e) => ARENA_EVENT_INFO[e].tip).join(' ') });

  // Phase 15 Y1: wave shapes other than the usual arc.
  const waves = wavesIn(w.wavesMet);
  if (waves.length) out.push({ kind: 'wave', label: `Foes came: ${waves.map((v) => WAVE_PLAIN[v]).join(', ')}`, tip: waves.map((v) => WAVE_SHAPE_INFO[v].tip).join(' ') });

  // Phase 15 Y10: how the dungeon stirred this run, after clean fights (decided as the run goes, so it reads what happened).
  const stirred = STIR_IDS.filter((v) => w.stirsMet & STIR_BIT[v]);
  if (stirred.length) {
    out.push({ kind: 'stir', label: `Extra challenge: ${stirred.map((v) => STIR_INFO[v].name).join(', ')}`, tip: `You fought clean, so the place pushed back. ${stirred.map((v) => STIR_INFO[v].tip).join(' ')}` });
  }

  // Phase 16 U3: the new foes (U2) this run met.
  const foes = NEW_FOES.filter((k) => w.foesMet & (NEW_FOE_BIT[k] ?? 0));
  if (foes.length) {
    out.push({ kind: 'foe', label: `New foe: ${foes.map((k) => ENEMIES[k].name).join(', ')}`, tip: foes.map((k) => `${ENEMIES[k].name}: ${ENEMIES[k].title ?? ''}`).join(' ') });
  }

  // The boss's version is rolled when it appears, so a run that never reached it shows none.
  if (w.bossVariant) {
    const v = BOSS_VERSION_NAME[w.bossVariant] ?? w.bossVariant;
    out.push({ kind: 'boss', label: `Boss move: ${v}`, tip: `${name(w.dungeonDef.boss)} used ${v} this run` });
  }
  // Phase 16 U3: the echo shows once it has gone off, so a run that ended before her last phase shows none.
  if (w.echoMet && w.bossEcho) {
    const e = BOSS_VERSION_NAME[w.bossEcho] ?? w.bossEcho;
    out.push({ kind: 'echo', label: `Late boss move: ${e}`, tip: `${name(w.dungeonDef.boss)} brought back an earlier move late in the fight: ${e}` });
  }

  if (w.heat) {
    const h = HEATS[w.heat as HeatId];
    if (h) out.push({ kind: 'heat', label: `This delve: ${h.name}`, tip: h.text });
  }
  return out;
}
