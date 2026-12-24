/**
 * Which picture stands for what: every Omen, Heat, class, set, Mythic, medal and talent branch names its hand-pixeled icon
 * (client/pixicons.ts) and its colour. The one-stroke line glyphs (glyph()) are left only on the action bar's ability, option
 * and Roll buttons, which roleicons.ts replaces.
 */
import type { OmenId } from '../sim/content/omens';
import type { HeatId } from '../sim/content/heat';
import type { Branch, ClassId } from '../sim/content/emberwright';
import type { SetId } from '../sim/content/sets';
import type { MythicId, WeaponFxId } from '../sim/content/items';
import { pix, pixFit, type PixId } from './pixicons';

export const OMEN_ICON: Record<OmenId, { color: string; px: PixId }> = {
  kindledDead: { color: '#ff8a3d', px: 'tombFlame' },
  sharedPain: { color: '#ff3b6b', px: 'sharedHearts' },
  quickened: { color: '#ffc861', px: 'chevrons' },
  warded: { color: '#8fd8ff', px: 'shieldRune' },
  volatileGround: { color: '#ff7a1f', px: 'eruption' },
  // CP5: a burst inside a ring (a circle that bursts twice).
  twiceFired: { color: '#ff6a3d', px: 'twiceFired' },
  // A tall shield with two small foes sheltering behind it.
  closeRanks: { color: '#8fd8ff', px: 'closeRanks' },
  // A chain snapped in two.
  offTheLeash: { color: '#ff3b6b', px: 'snappedChain' },
};

/** Each class's colour and a glyph for its card (from the design's ability set). */
export const CLASS_ICON: Record<ClassId, { color: string; px: PixId }> = {
  emberwright: { color: '#ff8a3d', px: 'flame' },
  duskblade: { color: '#ff4f7a', px: 'daggers' },
  bulwark: { color: '#d6dde4', px: 'shieldBoss' },
  lumen: { color: '#ffc861', px: 'halo' },
  // Slagbinder: a ladle pouring a drop.
  slagbinder: { color: '#ff9b4a', px: 'ladle' },
};

export function glyph(d: string, size = 24): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** A tinted tile holding an Omen glyph. */
export function omenTile(id: OmenId, size = 36): string {
  const o = OMEN_ICON[id];
  return `<span class="gtile" style="--gc:${o.color};width:${size}px;height:${size}px">${pix(o.px, pixFit(size))}</span>`;
}

/** Phase 14 X6: one glyph per Heat, for the hub's Heat chip (tinted like the Omen tiles). */
export const HEAT_ICON: Record<HeatId, { color: string; px: PixId }> = {
  // Stone Floor: a cut stone with a crack.
  stoneFloor: { color: '#c8b8a8', px: 'crackedStone' },
  // Vent Floor: a vent mouth with a plume.
  ventFloor: { color: '#ff8a3d', px: 'ventSteam' },
  // Quick Study: an open book.
  quickStudy: { color: '#8fd8ff', px: 'book' },
  // Rich Haul: a stack of coins.
  richHaul: { color: '#ffc861', px: 'coins' },
  // Thick Steam: three plumes.
  thickSteam: { color: '#d6dde4', px: 'steam' },
  // High Sun: a sun with rays.
  highSun: { color: '#ffe08a', px: 'sun' },
  // Bright Coal: a lump of coal under arcs of light.
  brightCoal: { color: '#ff6a1f', px: 'coal' },
  // Slack Water: still water, one slow wave.
  slackWater: { color: '#6fd0c8', px: 'stillWater' },
};

/** Phase 15 Y6: the named-foe traits, in the same colours and shapes as their badges over a marked foe (GameScene affixBadge). */
export const AFFIX_ICON: Record<string, { color: string; px: PixId }> = {
  Swift: { color: '#e8f4ff', px: 'chevrons' },
  Warded: { color: '#cfe6ff', px: 'shieldRune' },
  Vengeful: { color: '#ff3b6b', px: 'burst' },
  Brood: { color: '#d8c89a', px: 'eggs' },
  Smoldering: { color: '#ff6a1f', px: 'embers' },
};

/** Phase 15 Y6: the arena events, in their warning colours (GameScene arenaEventDraw). */
export const EVENT_ICON: Record<string, { color: string; px: PixId }> = {
  // Cave-in: a rock falling, with grit above it.
  caveIn: { color: '#c8bcb4', px: 'fallingRock' },
  // Vent Surge: a vent throwing up three jets.
  ventSurge: { color: '#ff8a3d', px: 'jets' },
  // Cold Snap: a snowflake.
  coldSnap: { color: '#bfe4ff', px: 'snowflake' },
  // High Water: three rising waves.
  highWater: { color: '#6fd0c8', px: 'waves' },
};

/** Phase 15 Y6: the wave shapes, in the amber of their floor marks (GameScene waveDraw). */
export const WAVE_ICON: Record<string, { color: string; px: PixId }> = {
  // Pincer: chevrons pressing in from both sides.
  pincer: { color: '#ffb35c', px: 'pincer' },
  // Surrounded: a dashed ring closing on a point.
  ring: { color: '#ffb35c', px: 'surround' },
  // More Coming: a gate in the wall with a chevron coming through.
  reinforce: { color: '#ffb35c', px: 'gate' },
};
/** Phase 15 Y10: the dungeon's reactions, in its deep amber (the stirred elite's rune ring). */
export const STIR_ICON: Record<string, { color: string; px: PixId }> = {
  // Another joins: a figure with a plus.
  elite: { color: '#ff8a3d', px: 'joiner' },
  // A named foe: the named-foe blue diamond.
  named: { color: '#5aa9ff', px: 'diamond' },
  // The ground answers: a cracked floor.
  event: { color: '#ff8a3d', px: 'crackedFloor' },
  // They close in: the pincer's chevrons.
  wave: { color: '#ff8a3d', px: 'pincer' },
};

/** Phase 15 Y6: a boss version (a crown). */
export const BOSS_VERSION_ICON: { color: string; px: PixId } = { color: '#ffc861', px: 'crown' };

/** Phase 15 Y6: a Seen log entry's glyph and colour by kind and id (null when it has none, so it shows no glyph). */
export function seenIcon(kind: string, id: string): { color: string; px: PixId } | null {
  if (kind === 'boss') return BOSS_VERSION_ICON;
  if (kind === 'mark') return AFFIX_ICON[id] ?? null;
  if (kind === 'event') return EVENT_ICON[id] ?? null;
  if (kind === 'wave') return WAVE_ICON[id] ?? null;
  if (kind === 'stir') return STIR_ICON[id] ?? null;
  if (kind === 'heat') return (HEAT_ICON as Record<string, { color: string; px: PixId }>)[id] ?? null;
  return null;
}

/** A tinted tile holding a Heat glyph. */
export function heatTile(id: HeatId, size = 36): string {
  const o = HEAT_ICON[id];
  return `<span class="gtile" style="--gc:${o.color};width:${size}px;height:${size}px">${pix(o.px, pixFit(size))}</span>`;
}

/** Slot 3 (F) is every class's interrupt. */
export const INTERRUPT_SLOT = 3;

/**
 * Season glows whose colours sit close to another glow's get a mark of their own, so they part by shape
 * as well as colour (colourblind players, and a near-white glow on a pale floor): 'double' adds an inner
 * ring, 'edge' a dark outline, 'facet' six crystal points on the ring, 'crack' a ring broken by dark seams.
 * The Deep Bellows' three warm glows: Bellows Orange plain, Kiln Red double, White Heat edged. The Cold Hearth's:
 * Rime Blue faceted (apart from the Hollow Tide's Tide Silver), Coal Glow cracked (apart from Bellows Orange) and
 * Frostbite edged (a near-white, like White Heat). The swatches in the hub carry the same marks.
 */
export const GLOW_MARK: Record<string, GlowMark> = { kilnRed: 'double', whiteHeat: 'edge', rimeBlue: 'facet', coalGlow: 'crack', frostbite: 'edge' };
export type GlowMark = 'double' | 'edge' | 'facet' | 'crack';
/** The swatch class for a glow's mark ('' for none). */
export const glowMarkClass = (id: string): string => (GLOW_MARK[id] ? ` m-${GLOW_MARK[id]}` : '');

/** Verb sets share one teal so a set piece reads at a glance; the glyph names the dungeon's verb. */
export const SET_COLOR = '#5fe0c8';
export const SET_ICON: Record<SetId, PixId> = {
  // Kilnstopper (interrupt): a kiln dome split by a crack.
  kilnbreaker: 'kilnCracked',
  // Tidewalker (keep moving): a boot stepping over a wave.
  tidewalker: 'bootWave',
  // Glarewarden (step out): a watching eye and a step to the side.
  glarewarden: 'eyeStep',
  // Hearthkeeper (keep the flame): a flame cupped in two hands.
  hearthkeeper: 'cuppedFlame',
  // Wrackrider (stand fast): a mooring bollard on the quay with a rope made fast, over a wave.
  // (An anchor would read better, but Anchored Dawn's talent already uses one.)
  wrackrider: 'bollard',
  // Deepguard (stay close): a shield inside a broken ring, the reach you have to stay within.
  // (Two shields side by side read as a pair of items, not as standing together.)
  deepguard: 'shieldReach',
  // Ventwalker (split up): one path forking to two vent circles, one hero to each.
  ventwalker: 'fork',
  // Kinbound (cover each other): two arrows turning round a heal, each hero covering the other in turn.
  // (Linked rings read as a chain or a link icon.)
  kinbound: 'turns',
  // Relayer (take turns): two press plates, one down on the floor and one raised with an arrow under it,
  // the next to come down. (Arrows chasing round a circle read as Kinbound or as a refresh button.)
  relay: 'twoPresses',
  // Crawsplitter (break them free): a hero's head bursting up out of the Craw, its shell split along a jagged rim.
  // (A whole figure standing in the shell read as an anchor, which Anchored Dawn's talent already uses.)
  crawsplitter: 'burstOut',
  // Platewalker (get behind him): a riveted plate, and a path curling round its edge to come in behind it.
  // (An arrow circling a round body read as a refresh button.)
  platewalker: 'aroundPlate',
  // Handover (pass it on): the Decree's eight-sided seal thrown in an arc from one open hand to the other.
  // (A seal sitting between two flat arms read as a person, or a map pin.)
  handover: 'passSeal',
};

/** Mythics share the Mythic rarity colour; the glyph names the effect (P4 Collection tiles). */
export const MYTHIC_ICON: Record<MythicId, PixId> = {
  // Phoenix Feather (rise again): a quill with its barbs.
  phoenixFeather: 'feather',
  // Giant's Bane (elites and bosses): crosshairs on a big target.
  giantsBane: 'crosshair',
  // Glutton's Gem (experience): a cut gem.
  gluttonsGem: 'gem',
  // Splitting Cinders (extra damage to a nearby foe): an ember cracking into two halves.
  splittingCinders: 'splitEmber',
  // Wanderer's Wake (Blink burns its path): a dashed trail ending in a flame.
  wanderersWake: 'trail',
  // Banked Heart (Combustion, Heat back): a heart holding a flame.
  bankedHeart: 'flameHeart',
  // Mirrorstep (an afterimage): a step to each side of a mirror line.
  mirrorstep: 'mirrorArrows',
  // Red Ledger (Execution): a ledger with a tally struck through.
  redLedger: 'ledger',
  // Tethered Shield (Shield Toss, Charge): a shield on a chain.
  tetheredShield: 'chainShield',
  // Ringwall Vow (guard every side): a ring of wall around a keep.
  ringwallVow: 'ringwall',
  // Anchored Dawn (Sanctuary stays put): an anchor.
  anchoredDawn: 'anchor',
  // Eclipse Glass (more burst, less heal): a sun with the shadow crossing it.
  eclipseGlass: 'eclipse',
  // Shared Melt (Slagbinder): a core with a fire burning inside.
  moltenCore: 'meltCore',
  // Clinker Crown (Slagbinder): a crown of clinker with a glowing stone.
  clinkerCrown: 'clinkerCrown',
  // Batch 7 step 1, the later places' Treasure rules. Vent-Keeper's Ring (a filled gold circle shields): a shield in a ring.
  ventWard: 'wardRing',
  // Pressman's Apron (your turn under the Downstroke heals): a press plate over a head.
  pressTurn: 'pressHead',
  // Ladle Rag (Ladle Burn burns less): a ladle and a cool drop.
  ladleCool: 'coolLadle',
  // Pourer's Visor (less damage in front of the Colossus): a visor with its slit.
  frontGuard: 'visor',
  // Sweep's Ring (passing a Decree heals): a writ handed on.
  decreeRelief: 'writ',
  // Anvil-Struck Helm (Anvilfall hits less): an anvil under a falling point.
  anvilBrace: 'anvilUnder',
  // Uncle Glut's Swallowed Ring (spat out heals): the gold ring coming out of the Craw.
  crawExit: 'wayOut',
};

/** Class weapon effects, coloured by their class (P4 Collection tiles). The two cast-hitters wear the interrupt cut. */
export const WEAPON_FX_ICON: Record<WeaponFxId, PixId> = {
  // Piercing Cinders: an orb with a shot through it.
  piercingCinders: 'pierce',
  // Banked Flame: small orbs, then a big one.
  bankedFlame: 'threeFlames',
  // Cast-Cutter: the interrupt cut.
  castCutter: 'castCutter',
  // Worrying Edge: cuts side by side, one more each time.
  worryingEdge: 'edges',
  // Rallying Sweep: a sweeping arc with Resolve rising.
  rallyingSweep: 'rally',
  // Warding Sweep: a sweeping arc over a shield.
  wardingSweep: 'wardArc',
  // Tender Light: a heart with a mending cross.
  tenderLight: 'mendHeart',
  // Rebuking Light: a sun inside the interrupt cut.
  rebukingLight: 'sunCut',
  // Clinging Slag (Slagbinder): a glob of slag dripping.
  clingingSlag: 'slagDrip',
  // Tempered Lob (Slagbinder): a glob lobbed on a high arc.
  temperedLob: 'lob',
};

/** The Collection book: an open book. */
export const BOOK_ICON: PixId = 'book';

/** P6: the Achievements button's crest, a medal on its ribbon. */
export const MEDAL_ICON: PixId = 'medal';

/**
 * P6: a medal glyph per achievement (ACHIEVEMENTS in sim/content/achievements.ts, by id), in its
 * dungeon's or deed's colour. A new achievement needs an entry here; unknown ids fall back to the medal.
 */
export const ACHIEVEMENT_ICON: Record<string, { color: string; px: PixId }> = {
  // Kiln-Opener: the kiln's dome with its fire.
  'boss:kiln': { color: '#ff8a3d', px: 'kiln' },
  // Floodwalker: rising above the flood.
  'boss:foundry': { color: '#5fc8e8', px: 'overFlood' },
  // Seldom Seen: the glare above, a ledge of shadow below.
  'boss:glarewell': { color: '#ffd76a', px: 'glareLedge' },
  // Still Warm: a snowflake.
  'boss:coldmarrow': { color: '#bfe4ff', px: 'snowflake' },
  // Slightly Dented: a cracked anvil.
  'boss:hammerdeep': { color: '#c9b8a6', px: 'anvilCracked' },
  // Twice-Burned: the twofold flame.
  'boss:ashvents': { color: '#ff7a8a', px: 'twinFlames' },
  // Slag-Skimmer: Grandmother Slag's crucible, still steaming.
  'boss:crucible': { color: '#ff9b4a', px: 'pot' },
  // Unstamped: Oskel's press plate broken in two, the halves tipping apart over the floor. Brass, the Pressworks' colour.
  // Spat Out: Old Vorhulm's Craw split down the middle, its embers spilling out of the gap. Deep ember red, apart from the Crucible's orange.
  'boss:hoard': { color: '#ff5a2a', px: 'splitShell' },
  // Raid 3, the Smeltery ("get behind him"): his riveted front plate, and an arrow going round it to his back.
  'boss:smeltery': { color: '#ffb35c', px: 'aroundPlate' },
  'boss:pressworks': { color: '#c8c27a', px: 'brokenPlate' },
  // The Wrackline (High and Dry): Hessa's drain, a whirlpool over a wave. Seafoam, so it stays clear of the Foundry's blue.
  'boss:wrackline': { color: '#6fe0b0', px: 'whirlpool' },
  // The Flue: the chimney itself, its fire lit (it had no medal of its own and fell back to the plain one).
  'boss:flue': { color: '#ff8a5c', px: 'chimney' },
  // Many Hands: five heroes joined in a ring.
  classes: { color: '#e8d9a8', px: 'fiveHeroes' },
  // Quencher: a drop, and the cast it cut.
  'interrupts:1': { color: '#8fd8ff', px: 'dropCut' },
  // Spellsnuffer: a rune ring split by a strike.
  'interrupts:2': { color: '#8fd8ff', px: 'runeSplit' },
  // Name-Taker: a named foe's crown, cracked.
  named: { color: '#d8a8ff', px: 'crownCracked' },
  // Board Regular (was Bountysworn): a sealed scroll off the Notice Board.
  bounties: { color: '#ffc861', px: 'scroll' },
  // Keybearer: a Delver's Key.
  'keys:1': { color: '#b48cff', px: 'key' },
  // Lock-Turner: the lock, sprung open.
  'keys:2': { color: '#b48cff', px: 'lockOpen' },
};

/** A medal tile for an achievement: lit when done, dim until then. */
export function medalTile(id: string, done: boolean, size = 34): string {
  const ic = ACHIEVEMENT_ICON[id] ?? { color: '#ffc861', px: MEDAL_ICON };
  return `<span class="medal${done ? ' won' : ''}" style="--gc:${ic.color};width:${size}px;height:${size}px">${pix(ic.px, pixFit(size * 0.9))}${done ? '<i class="tick" aria-hidden="true"></i>' : ''}</span>`;
}

/**
 * Talent cards: one glyph per talent branch (Branch in sim/content/emberwright.ts), drawn in the
 * branch colour on the draft card. A new talent picks up its branch's icon; a new branch needs
 * an entry here. Capstones show the same glyph inside a ring.
 */
export const BRANCH_ICON: Record<Branch, PixId> = {
  // Emberwright
  wildfire: 'flame',
  kindling: 'campfire',
  ashguard: 'shieldFlame',
  // Duskblade
  bloodletting: 'bloodBlade',
  tempo: 'stopwatch',
  guard: 'daggers',
  // Bulwark
  bastion: 'towerShield',
  retribution: 'shieldBolt',
  vanguard: 'charge',
  // Lumen
  dawn: 'sunrise',
  grace: 'mendHeart',
  choir: 'notes',
  // Slagbinder
  forge: 'anvil',
  clinker: 'clinkers',
  crust: 'crust',
  general: 'star',
};

/** Fill with bots (sim/content/botfill): a bot ally's mark, a little construct head, worn beside its name in the
 * party frames and over its head in a run, so a stand-in reads at a glance without a word after every name. */
export const BOT_ICON: PixId = 'bot';

/** The same mark for the 8 px corner badge on a class tile: no room for an ink line. */
export const BOT_BADGE: PixId = 'botBadge';

/** Whether hero `j` is a Fill with bots stand-in: bots join after everyone else (World's constructor). */
export function isBotAlly(w: { fillBots: number; heroes: readonly unknown[] }, j: number): boolean {
  return w.fillBots > 0 && j >= w.heroes.length - w.fillBots;
}

/** A bot's name as it is shown next to its mark (main.ts names it "Brenna (bot)"; the mark says the rest). */
export function botName(name: string): string {
  return name.replace(/ \(bot\)$/, '');
}

/** The glyph tile on a talent card; a capstone's sits inside a ring, a deep card's (C5) in a double frame, and a
 * party card (a deep card offered only in a party) adds a two-hero badge on its corner. */
export function talentTile(branch: Branch, color: string, capstone = false, size = 34, deep = false, party = false): string {
  return `<span class="gtile tglyph${capstone ? ' cap' : deep ? ' deep' : ''}" style="--gc:${color};width:${size}px;height:${size}px">${pix(BRANCH_ICON[branch], pixFit(size))}`
    + `${party ? `<span class="pbadge" aria-hidden="true">${pix('partyBadge', 14)}</span>` : ''}</span>`;
}
