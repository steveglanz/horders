/** Gear: slots, rarity tiers, stats and mythic effects. All data. */
import { dpow } from '../dmath';
import type { ClassId } from './emberwright';
import { SET_SLOTS, type SetId } from './sets';
import type { DungeonId } from './dungeon';

export type Slot = 'weapon' | 'head' | 'chest' | 'hands' | 'ring' | 'trinket';
export const SLOTS: Slot[] = ['weapon', 'head', 'chest', 'hands', 'ring', 'trinket'];
/** Batch L step L3: the slots an Epic-or-better foe, boss or chest piece can land in (an Epic+ ring is only a chest's own ring). */
export const DROP_SLOTS: Slot[] = SLOTS.filter((s) => s !== 'ring');

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export interface RarityDef {
  id: Rarity;
  name: string;
  bonusStats: number;
  color: string;
  /** Embers returned when salvaged. */
  salvage: number;
}

/**
 * Rarity ladder (Steve, 26 Nov): Common, Uncommon, Rare, Epic, Legendary, Mythic. Each step adds a bonus stat;
 * Epic and up give a class weapon effect on weapons, and a Mythic adds a Mythic effect. Drop odds are in LOOT.
 */
export const RARITY: Record<Rarity, RarityDef> = {
  common: { id: 'common', name: 'Common', bonusStats: 0, color: '#c9bfb5', salvage: 1 },
  uncommon: { id: 'uncommon', name: 'Uncommon', bonusStats: 1, color: '#7fd67a', salvage: 3 },
  rare: { id: 'rare', name: 'Rare', bonusStats: 2, color: '#5aa9ff', salvage: 8 },
  epic: { id: 'epic', name: 'Epic', bonusStats: 3, color: '#c77dff', salvage: 20 },
  legendary: { id: 'legendary', name: 'Legendary', bonusStats: 4, color: '#ffd84a', salvage: 35 },
  mythic: { id: 'mythic', name: 'Mythic', bonusStats: 4, color: '#ff9a3d', salvage: 50 },
};

/** Saves from before 26 Nov call Uncommon "fine". */
export function fixRarity(r: string): Rarity {
  return r === 'fine' ? 'uncommon' : (r as Rarity);
}

/**
 * What dropped an item (Steve, 26 Nov: a loot table per kind of foe). `trash` is a pack's clear bag and
 * stray trash drops; `elite` an elite (Cinder Brute, Ashmaw), a quest and a won run's end chest; `rare` a
 * named elite (a rare spawn); `boss` a dungeon or raid boss.
 */
export type LootSource = 'trash' | 'elite' | 'rare' | 'boss';

/**
 * Loot tables (Steve, 26 Nov). `table` is each source's tier 1 odds in percent, in RARITIES order: every step is
 * about five to ten times rarer than the one below it. Each tier above 1 multiplies a rarity's weight by
 * (1 + tierStep) for every step it sits above Common, up to `tierCap`, so higher tiers lean slowly towards better
 * gear. Omen luck multiplies every weight above Common. Legendary and Mythic can't drop below their tier.
 */
export const LOOT = {
  table: {
    trash: [80, 16, 3.5, 0.45, 0.05, 0.005],
    elite: [62, 28, 8, 1.7, 0.25, 0.03],
    rare: [45, 36, 15, 3.5, 0.5, 0.06],
    boss: [30, 45, 20, 4.5, 0.6, 0.08],
  } as Record<LootSource, number[]>,
  tierStep: 0.08,
  tierCap: 15,
  legendaryFromTier: 2,
  mythicFromTier: 3,
};

/** The chance of each rarity (RARITIES order, summing to 1) for one drop from `source` at `tier` with `luck`. */
export function rarityOdds(source: LootSource, tier: number, luck = 1): number[] {
  const grow = dpow(1 + LOOT.tierStep, Math.max(0, Math.min(tier, LOOT.tierCap) - 1));
  const w = LOOT.table[source].map((base, r) => {
    if (RARITIES[r] === 'legendary' && tier < LOOT.legendaryFromTier) return 0;
    if (RARITIES[r] === 'mythic' && tier < LOOT.mythicFromTier) return 0;
    return r === 0 ? base : base * dpow(grow, r) * luck;
  });
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / total);
}

export type Stat = 'power' | 'vitality' | 'haste' | 'crit' | 'swiftness' | 'reach';

export interface StatDef {
  id: Stat;
  name: string;
  /** Value per item level for a bonus roll. */
  perLevel: number;
  format: (v: number) => string;
}

const pct = (v: number) => `+${v.toFixed(1)}%`;

export const STATS: Record<Stat, StatDef> = {
  power: { id: 'power', name: 'Power', perLevel: 0.6, format: (v) => `${pct(v)} damage` },
  vitality: { id: 'vitality', name: 'Vitality', perLevel: 2, format: (v) => `+${Math.round(v)} health` },
  haste: { id: 'haste', name: 'Haste', perLevel: 0.35, format: (v) => `${pct(v)} attack speed` },
  crit: { id: 'crit', name: 'Precision', perLevel: 0.3, format: (v) => `${pct(v)} crit chance` },
  swiftness: { id: 'swiftness', name: 'Swiftness', perLevel: 0.25, format: (v) => `${pct(v)} move speed` },
  reach: { id: 'reach', name: 'Reach', perLevel: 0.8, format: (v) => `${pct(v)} pickup range` },
};

/** Each slot's guaranteed main stat. */
export const SLOT_MAIN: Record<Slot, Stat> = {
  weapon: 'power',
  head: 'vitality',
  chest: 'vitality',
  hands: 'haste',
  ring: 'crit',
  trinket: 'power',
};

export const SLOT_NAMES: Record<Slot, string[]> = {
  weapon: ['Focus', 'Rod', 'Brand', 'Scepter'],
  head: ['Hood', 'Circlet', 'Cowl', 'Helm'],
  chest: ['Robe', 'Vestments', 'Hauberk', 'Mantle'],
  hands: ['Gloves', 'Wraps', 'Gauntlets', 'Grips'],
  ring: ['Band', 'Loop', 'Signet', 'Coil'],
  trinket: ['Charm', 'Idol', 'Talisman', 'Ember'],
};

/** Weapon names by the class that found them (four each, so a roll picks the same index for every class). */
export const WEAPON_NAMES: Record<ClassId, string[]> = {
  emberwright: ['Focus', 'Rod', 'Brand', 'Scepter'],
  duskblade: ['Fangs', 'Twinblades', 'Edges', 'Kris'],
  bulwark: ['Aegis', 'Greatshield', 'Mace', 'Warhammer'],
  lumen: ['Lantern', 'Censer', 'Sunstaff', 'Beacon'],
  slagbinder: ['Slagmaul', 'Clinkerhammer', 'Mould', 'Tongs'],
};

export const RARITY_PREFIX: Record<Rarity, string[]> = {
  common: ['Worn', 'Sooty', 'Plain', 'Cracked'],
  uncommon: ['Ashwoven', 'Tempered', 'Warded', 'Banked'],
  rare: ['Cinderbaked', 'Kilnfired', 'Emberbound', 'Smoldering'],
  epic: ['Crackleglazed', 'Rimeburnt', 'Furnace-Kept', 'Tidewashed'],
  legendary: ['Ashcrowned', 'Starkiln', 'Hoardgilt', 'Sunbanked'],
  mythic: ['Heartfire', 'Everburning', 'Kaldera', 'Firstflame'],
};

/**
 * Item names written for one place (vision v2 CP3, docs/design/kiln-items.md). Replaces RARITY_PREFIX + SLOT_NAMES
 * for drops from that place. Common to Rare are plain gear (four per slot, four weapons per class); Epic and up are
 * one named piece per slot (and per class for weapons), each with a line (ITEM_LINES), until Treasures (CP6).
 * Every name was searched on warcraft.wiki.gg and wowpedia (no match). Steve may veto any of them.
 */
export interface PlaceNames {
  plain: Record<Exclude<Slot, 'weapon'>, string[]>;
  weapon: Record<ClassId, string[]>;
  /**
   * Epic-and-up stand-ins (the Kiln's, from before CP6). A place written after Treasures has none: every Epic-or-better
   * drop there is one of its Treasures (TREASURES), which carries its own name.
   */
  court?: Record<Exclude<Slot, 'weapon'>, string>;
  courtWeapon?: Record<ClassId, string>;
}

export const PLACE_ITEMS: Partial<Record<DungeonId, PlaceNames>> = {
  kiln: {
    plain: {
      head: ["Stoker's Hood", 'Pot Helm', 'Glazed Half-Mask', 'Wet-Clay Cap'],
      chest: ["Potter's Apron", 'Slip-Stained Smock', 'Sherd Mail', "Patched Delver's Coat"],
      hands: ['Kiln Mitts', 'Wheel-Worn Gloves', 'Clay-Caked Wraps', 'Singed Gauntlets'],
      ring: ['Cutting-Wire Loop', 'Glaze-Bead Ring', 'Clay Signet', 'Brass Thimble'],
      trinket: ['Warm Sherd', 'Pocket Coal', "Potter's Stamp", 'Clay Whistle'],
    },
    weapon: {
      emberwright: ['Brass Tongs', 'Coal Pan', 'Kiln Rake', 'Fire Shovel'],
      duskblade: ['Wick Shears', 'Trimming Knife', 'Clay Knife', 'Glaze Scraper'],
      bulwark: ['Kiln-Door Shield', 'Damper Plate', 'Kiln Shelf', 'Wedging Mallet'],
      lumen: ['Clay Oil Lamp', 'Glazed Lantern', 'Brass Hand Lamp', 'Pot Lamp'],
      slagbinder: ['Patched Hand Cannon', 'Stovepipe Cannon', 'Short Bore', 'Bellmouth Gun'],
    },
    court: {
      head: "The Urn Warden's Lid",
      chest: "The Kiln Mother's Apron",
      hands: "The Kiln Mother's Mitts",
      ring: "The Taster's Ring",
      trinket: 'The First Witness Cone',
    },
    courtWeapon: {
      emberwright: "The Stoker's Last Tongs",
      duskblade: 'The Wheel Knife',
      bulwark: "The Kiln's Spare Door",
      lumen: 'The Peephole Lamp',
      slagbinder: 'The Bellows Nozzle',
    },
  },
  // The Drowned Foundry (CP6 item-name pass, docs/design/foundry-glarewell-items.md): the Dowager's flooded
  // bellows-works. Wick things a delver left behind (iron, brass, oilskin) and the works' own pipes and valves.
  foundry: {
    plain: {
      head: ["Sou'wester", 'Brass-Rimmed Cap', 'Steam Goggles', 'Dented Tin Helm'],
      chest: ['Oilskin Coat', 'Riveted Vest', 'Sodden Jerkin', 'Waxed Canvas Tunic'],
      hands: ['Wet Leather Gloves', "Pipe-Fitter's Gloves", 'Gasket Wraps', 'Pump-Hand Gauntlets'],
      ring: ['Brass Washer', 'Iron Nut', 'Hose Clamp', 'Valve Ring'],
      trinket: ['Pressure Gauge', 'Brass Float', 'Drowned Cog', 'Grease Tin'],
    },
    weapon: {
      emberwright: ['Stoking Iron', 'Firebox Shovel', 'Coal Scuttle', 'Grate Hook'],
      duskblade: ['Rope Knife', 'Pipe Cutter', 'Rust Shears', 'Gutting Hook'],
      bulwark: ['Hatch Cover', 'Valve Wheel', 'Rivet Hammer', 'Brass Spanner'],
      lumen: ['Storm Lantern', "Miner's Lamp", 'Signal Lamp', 'Tin Lantern'],
      slagbinder: ['Boiler-Pipe Cannon', 'Steam Gun', 'Flanged Bore', 'Drainpipe Gun'],
    },
  },
  // The Glarewell (same pass): the Glass Heir's lens-tower. Glass, lenses, lamps and black cloth against the Glare.
  glarewell: {
    plain: {
      head: ['Dark Spectacles', 'Wide-Brim Hat', 'Peaked Hood', 'Black Felt Cap'],
      chest: ['Black Wool Cloak', 'Grey Linen Robe', 'Glass-Scale Vest', "Lamplighter's Tunic"],
      hands: ['Soot-Black Gloves', "Glazier's Gloves", 'Polishing Wraps', 'Ink-Stained Mitts'],
      ring: ['Lens Ring', 'Mirror-Chip Ring', 'Jet Signet', 'Pewter Band'],
      trinket: ['Shaving Mirror', 'Reading Glass', 'Spent Taper', 'Lens Cap'],
    },
    weapon: {
      emberwright: ['Hand Brazier', 'Charcoal Tongs', 'Coal Bucket', 'Footwarmer'],
      duskblade: ['Wick Trimmer', 'Glass Cutter', 'Penknife', 'Bevel Knife'],
      bulwark: ['Lens Shield', 'Pillar Slab', 'Bell Hammer', 'Lamppost Maul'],
      lumen: ['Bullseye Lantern', 'Hooded Lamp', 'Chimney Lamp', 'Beacon Glass'],
      slagbinder: ['Lens-Sight Cannon', 'Long Brass Bore', 'Tripod Gun', 'Lookout Gun'],
    },
  },
  // The Coldmarrow (CP6 item-name pass, docs/design/coldmarrow-wrackline-items.md): the bottom, where even the Court's
  // fire died. Frost on clay; fur, wool and the little things a delver brings to keep a coal alight.
  coldmarrow: {
    plain: {
      head: ['Fur-Lined Hood', 'Ear-Flap Cap', 'Rime-Crusted Helm', 'Thick Wool Cowl'],
      chest: ['Sheepskin Coat', 'Quilted Jacket', 'Padded Greatcoat', 'Frost-Stiff Smock'],
      hands: ['Fur Mittens', 'Wool Mittens', 'Chilblain Wraps', 'Rimed Gauntlets'],
      ring: ['Tin Ring', 'Cracked Ice Band', 'Rime Band', 'Antler Ring'],
      trinket: ['Hand Warmer', 'Tinder Pouch', 'Frozen Locket', 'Frozen Pocket Watch'],
    },
    weapon: {
      emberwright: ['Bed Warmer', 'Stove Poker', 'Kindling Axe', 'Coal Hod'],
      duskblade: ['Ice Awl', 'Pelt Knife', 'Rime Scraper', 'Frost Chisel'],
      bulwark: ['Snow Shovel', 'Ice Mallet', 'Rimed Buckler', 'Coal-Bin Lid'],
      lumen: ['Frosted Lantern', 'Rushlight', 'Carriage Lamp', 'Candle Lantern'],
      slagbinder: ['Stove Gun', 'Cold-Bore Cannon', 'Sledge Cannon', 'Iron-Banded Bore'],
    },
  },
  // The Wrackline (same pass): Aunt Ebb's underground quay. Rope, tar, canvas and the dock's own gear on black water.
  wrackline: {
    plain: {
      head: ['Tarred Cap', "Bargeman's Hat", 'Watch Cap', "Dockhand's Hood"],
      chest: ["Docker's Coat", 'Tarpaulin Coat', 'Net Vest', 'Canvas Smock'],
      hands: ['Rope-Burned Gloves', 'Tarred Wraps', "Net-Mender's Gloves", 'Hook Gauntlets'],
      ring: ['Rope Ring', 'Brass Grommet', 'Bent Nail Ring', 'Shell Ring'],
      trinket: ["Bosun's Whistle", 'Tide Table', 'Lead Plumb', 'Toll Token'],
    },
    weapon: {
      emberwright: ['Galley Tongs', 'Tar Ladle', 'Fire Bucket', 'Barge Brazier'],
      duskblade: ['Net Knife', 'Gaff Hook', 'Rigging Knife', 'Oyster Knife'],
      bulwark: ['Hatch Board', 'Barrel Lid', 'Mooring Mallet', 'Capstan Bar'],
      lumen: ['Dock Lantern', 'Masthead Lamp', 'Bow Lamp', 'Harbour Lamp'],
      slagbinder: ['Swivel Gun', 'Quay Cannon', 'Whaling Gun', 'Barge Cannon'],
    },
  },
  // The Hammerdeep (CP6 item-name pass, docs/design/group-items.md): the Iron Uncle's armoury of stolen Wick iron. Smithy
  // tools, hoops and rivets, and Wick armour he took and wears a size too big.
  hammerdeep: {
    plain: {
      head: ['Hand-Me-Down Helm', 'Bucket Helm', "Farrier's Cap", 'Spark-Burned Cap'],
      chest: ['Hoop-Iron Vest', 'Chain-Mended Shirt', 'Too-Big Hauberk', 'Wick Militia Coat'],
      hands: ['Tong-Scarred Gloves', "Farrier's Gauntlets", 'Anvil-Black Mitts', 'Hammer-Hand Wraps'],
      ring: ['Chain Link Ring', 'Rivet Ring', 'Hoop-Iron Band', 'Horseshoe-Nail Ring'],
      trinket: ['Bent Horseshoe', 'Spare Hinge', "Smith's Chalk", 'Iron Door Knob'],
    },
    weapon: {
      emberwright: ['Smithy Tongs', 'Forge Poker', 'Clinker Bar', 'Hearth Shovel'],
      duskblade: ["Farrier's Knife", 'Hoof Rasp', 'Cold Chisel', 'Bench Knife'],
      bulwark: ['Anvil Slab', 'Swage Block', 'Cross-Peen Hammer', 'Smithy Shutter'],
      lumen: ['Forge Lantern', 'Smithy Lamp', "Watchman's Lantern", 'Spark Lamp'],
      slagbinder: ['Rivet Gun', 'Horseshoe Gun', 'Hoop-Iron Bore', 'Anvil-Bore Cannon'],
    },
  },
  // The Strongroom (the Hoard raid, same pass): Uncle Glut's vault, where he keeps the Court's embers and eats them.
  // Counting-house things: locks, seals, tallies and strongboxes, most of them bitten.
  hoard: {
    plain: {
      head: ['Counting-House Cap', "Lockkeeper's Hood", 'Crumb-Dusted Cap', 'Strongbox Helm'],
      chest: ["Bursar's Coat", 'Strongbox Plate', 'Counting-House Waistcoat', 'Gnawed Coat'],
      hands: ["Teller's Mitts", 'Bitten Gauntlets', 'Vault-Door Gauntlets', 'Counting Gloves'],
      ring: ['Wax-Seal Ring', 'Keyhole Ring', 'Coin Ring', 'Tally Ring'],
      trinket: ['Bitten Coin', 'Tally Stick', 'Lead Seal', 'Combination Dial'],
    },
    weapon: {
      emberwright: ['Coin Scoop', 'Vault Brazier', 'Pay-Chest Shovel', 'Counting Rake'],
      duskblade: ['Quill Knife', 'Seal Knife', 'Keyhole Saw', 'Ledger Knife'],
      bulwark: ['Bank Shutter', 'Strongbox Lid', 'Cash-Box Lid', 'Safe Door'],
      lumen: ['Counting-House Lamp', 'Vault Lantern', "Clerk's Lamp", 'Night-Teller Lamp'],
      slagbinder: ['Coin Cannon', 'Strongbox Gun', 'Coffer Gun', 'Vault Bore'],
    },
  },
  // The Ashvents (batch 7 step 1, docs/design/later-places-items.md): Cousin Fork's twin vents. Sulphur, smoke, clinker
  // and grates, and things that come in twos.
  ashvents: {
    plain: {
      head: ['Smoke Hood', 'Vent Cap', 'Sulphur Mask', 'Twin-Peak Cap'],
      chest: ['Draught Coat', "Vent-Keeper's Smock", 'Sulphur-Stained Vest', 'Smoke-Cured Jerkin'],
      hands: ['Grate Gloves', 'Sulphur Mitts', "Clinker-Picker's Gloves", 'Smoke-Black Wraps'],
      ring: ['Forked Ring', 'Twin Band', 'Sulphur Ring', 'Grate Ring'],
      trinket: ['Sulphur Match', 'Fork Token', 'Smoke Pipe', 'Two-Headed Coin'],
    },
    weapon: {
      emberwright: ['Vent Rake', 'Clinker Hook', 'Firebox Poker', 'Twin Tongs'],
      duskblade: ['Forked Knife', 'Clinker Pick', 'Grate Knife', 'Twin Skewers'],
      bulwark: ['Vent Cover', 'Grate Shield', 'Hearth Fender', 'Stoking Maul'],
      lumen: ['Sulphur Lamp', 'Vent Lantern', 'Forked Candle', 'Fume Lamp'],
      slagbinder: ['Vent Gun', 'Twin-Barrel Gun', 'Sulphur Cannon', 'Clinker Gun'],
    },
  },
  // The Pressworks (same pass): Cousin Stamp's presses, where the Court's mark is struck. Ink, grease, dies and blanks.
  pressworks: {
    plain: {
      head: ["Pressman's Cap", 'Ink-Stained Cap', 'Grease-Slick Helm', 'Stamped Visor'],
      chest: ['Press Apron', 'Grease Smock', 'Ink-Spattered Coat', 'Stamped Tabard'],
      hands: ['Press-Hand Gloves', 'Grease Gloves', 'Inky Mitts', 'Pinched Gauntlets'],
      ring: ['Die Ring', 'Stamped Ring', 'Blank Band', 'Press-Bolt Ring'],
      trinket: ['Struck Blank', 'Spare Die', 'Grease Horn', 'Inked Stamp'],
    },
    weapon: {
      emberwright: ['Press Tongs', 'Oil Ladle', 'Heating Iron', 'Grease Brazier'],
      duskblade: ['Paper Knife', 'Die Punch', 'Burr Knife', 'Edge Trimmer'],
      bulwark: ['Press Plate', 'Platen Shield', 'Die Block', 'Flat Mallet'],
      lumen: ['Press-Room Lamp', 'Inkwell Lamp', 'Oil-Can Lamp', 'Night-Shift Lantern'],
      slagbinder: ['Stamp Gun', 'Punch Gun', 'Die-Bore Cannon', 'Press Cannon'],
    },
  },
  // The Crucible (same pass): Grandmother Slag's own pot. Ladles, lids, skimmers and dross, all old and all kept.
  crucible: {
    plain: {
      head: ['Pot-Rim Helm', 'Dross-Crusted Cap', "Skimmer's Hood", 'Tin Bonnet'],
      chest: ["Pot-Stirrer's Smock", 'Spill-Scarred Apron', 'Dross Mail', 'Pot-Holder Coat'],
      hands: ['Pot-Holder Mitts', 'Ladle Gloves', 'Spill Gloves', 'Stirring Gauntlets'],
      ring: ['Pot-Handle Ring', 'Dross Ring', 'Old Copper Ring', 'Spoon Ring'],
      trinket: ['Cooled Drip', 'Pot Scraping', 'Dented Dipper', 'Cooled Spatter'],
    },
    weapon: {
      emberwright: ['Long Ladle', 'Pot Hook', 'Dross Rake', 'Stirring Paddle'],
      duskblade: ['Skimming Knife', 'Pot Scraper', 'Dross Pick', 'Spoon Knife'],
      bulwark: ['Great Pot Lid', 'Stirring Oar', 'Dross Mallet', 'Pan Shield'],
      lumen: ['Drip Lamp', 'Stirring Lamp', 'Copper Lamp', 'Ladle Lamp'],
      slagbinder: ['Pour Gun', 'Ladle Cannon', 'Dross Bore', 'Pot-Belly Gun'],
    },
  },
  // The Smeltery (same pass): where the Colossus was fired. Billets, tap holes, flywheels, swarf and spare plates.
  smeltery: {
    plain: {
      head: ['Riveted Clay Helm', "Tapper's Hood", 'Swarf-Cut Cap', 'Rivet-Crowned Helm'],
      chest: ['Plate-Front Vest', 'Billet-Burned Coat', "Smelter's Apron", 'Swarf-Torn Smock'],
      hands: ['Tapping Gloves', 'Billet Mitts', 'Swarf Gloves', 'Front-Plate Gauntlets'],
      ring: ['Billet Ring', 'Tap-Hole Ring', 'Flywheel Ring', 'Slag-Plug Ring'],
      trinket: ['Swarf Curl', 'Cooled Billet', 'Tap Plug', 'Clay Fingernail'],
    },
    weapon: {
      emberwright: ['Tapping Bar', 'Billet Tongs', "Smelter's Rake", 'Tap-Hole Poker'],
      duskblade: ['Swarf Knife', 'Plate Chisel', 'Tap Spike', 'Seam Knife'],
      bulwark: ['Spare Plate', 'Flywheel Shield', 'Billet Hammer', 'Tapping Sledge'],
      lumen: ["Smelter's Lamp", 'Tap Light', 'Furnace-Eye Lamp', 'Billet Lantern'],
      slagbinder: ['Billet Gun', 'Swarf Cannon', 'Flywheel Gun', 'Tap-Hole Bore'],
    },
  },
  // The Flue (same pass): the great chimney the Regent rules from. Sweeps' soot and brushes, criers' and beadles' office.
  flue: {
    plain: {
      head: ["Sweep's Cap", "Beadle's Hat", 'Sooty Topper', 'Chimney Cowl'],
      chest: ["Sweep's Coat", "Beadle's Coat", 'Soot-Black Waistcoat', "Crier's Tabard"],
      hands: ["Sweep's Gloves", 'Soot Mitts', 'Brush-Hand Gloves', "Crier's Gloves"],
      ring: ['Writ Ring', 'Office Ring', 'Chimney-Pot Ring', 'Soot Ring'],
      trinket: ["Crier's Bell", 'Folded Writ', 'Soot Bag', 'Brass Badge'],
    },
    weapon: {
      emberwright: ['Flue Rake', 'Soot Shovel', 'Chimney Poker', "Sweep's Scraper"],
      duskblade: ["Sweep's Knife", 'Seal Cutter', 'Writ Knife', 'Brush Knife'],
      bulwark: ['Flue Door', 'Chimney Plate', "Beadle's Mace", 'Office Shutter'],
      lumen: ["Sweep's Lamp", 'Chimney Lantern', 'Office Lamp', "Crier's Lantern"],
      slagbinder: ['Chimney Gun', 'Flue Cannon', 'Soot Gun', 'Stack Bore'],
    },
  },
};

/** One line under a named piece's name in its tooltip (world.md: a maker and one line). Keyed by item name. */
export const ITEM_LINES: Record<string, string> = {
  "The Urn Warden's Lid": 'It guarded one door for a hundred years.',
  "The Kiln Mother's Apron": 'She never once wiped her hands.',
  "The Kiln Mother's Mitts": 'Still warm after four hundred years of firings.',
  "The Taster's Ring": 'He bit it to test it, like everything else.',
  'The First Witness Cone': "It slumped at the Kiln's first firing and never stood again.",
  "The Stoker's Last Tongs": 'Left here by a delver who never carried them home.',
  'The Wheel Knife': 'The Kiln Mother cut every pot free with it.',
  "The Kiln's Spare Door": "She had a spare made, so she won't miss this one.",
  'The Peephole Lamp': 'She hung it by the spyhole to watch her pots fire.',
  'The Bellows Nozzle': 'Made to blow air into her kiln, not slag at her pots.',
  // The Drowned Foundry's Treasures (CP6).
  'The Cork Ring': 'Push it under as often as you like; it comes back up.',
  'The Floodgate Key': 'It opened the sluice the night the river came in.',
  "The Dowager's Shawl": 'She wore it into the flood, and it has steamed ever since.',
  "The Diver's Helm": 'Built for one diver, and shared by two on the way up.',
  'The Drain Hook': 'It worries at a blockage until something gives.',
  'The Boiler Door': 'It held the steam in; now it holds the crowd off.',
  // The Glarewell's Treasures (CP6).
  "The Heir's Prism": 'It splits every beam in two and keeps both halves.',
  "The Lens-Grinder's Coat": 'Its maker knew where every beam would land.',
  'The Mirror Gloves': 'Whatever they do, a second pair does a moment later.',
  'The Smoked-Glass Visor': 'The Heir watched the cold sun through it and grew colder.',
  'The Burning Glass': 'It gathers light to a point that goes straight through.',
  'The Spyglass Gun': 'A spyglass bored out to fire, and it still finds the cracks.',
  // The Coldmarrow's Treasures (CP6).
  'The Ice-Saw Mitts': 'Made for sawing ice; a big foe is only a bigger block.',
  "The Hearthkeeper's Tinderbox": 'She lent it to you, so bring it back warm.',
  "The Banked Queen's Quilt": 'The Queen slept under it, and it kept every scrap of warmth.',
  'The Lamp-Hook Ring': 'Hang your light on it, and the dark has to wait.',
  'The Sled Board': 'Hit something big with it, and frost packs onto its face.',
  'The Pitch Gun': 'Hot pitch sticks where frost slides off.',
  // The Wrackline's Treasures (CP6).
  "The Bargee's Gloves": 'A bargee stands still and lets the water do the work.',
  "The Tallyman's Cap": 'He called in every debt the moment it ran low.',
  'The Fender Coat': 'Hung with fenders, so nothing ever hits it square.',
  'The Rusted Shackle': 'Salt made it brittle, and it passes that on.',
  'The Ferry Lamp': 'It was lit for the ones who fell in.',
  // The group places' Treasures (CP6, group-items.md).
  "The Iron Uncle's Mail": 'He wears it a size too big, so it covers two.',
  "Uncle Glut's Toothpick": 'He picks his teeth with it. It knows the way out.',
  // The later places' Treasures (batch 7 step 1, later-places-items.md).
  "Cousin Fork's Hood": "Two hoods in one, for a flame that's in two places.",
  "The Vent-Keeper's Ring": 'She kept both vents full, and neither ever burned her.',
  "Cousin Stamp's Gloves": "He shakes every hand, then says 'Next.'",
  "The Pressman's Apron": 'Stand your turn under the press; the apron takes the rest.',
  "Grandmother Slag's Wedding Ring": 'She never let go of anything, least of all family.',
  'The Ladle Rag': 'Wrapped round her ladle longer than Wick has stood.',
  'The Spare Back Plate': 'Its back was never plated. This is what they left off.',
  "The Pourer's Visor": 'Made to look a furnace in the face.',
  "The Regent's Seal": 'By order of the Regent: pass it on.',
  "The Sweep's Ring": 'A sweep never keeps the soot, and neither should you.',
  'The Anvil-Struck Helm': 'It took his Anvilfall once and kept the dent as a lesson.',
  "Uncle Glut's Swallowed Ring": 'It came back out. So will you.',
};

/**
 * An item's name. `a` and `b` are two rolls (0-3) made for every item, so a place's names never shift the run's
 * other rolls. A place with written names uses them (b picks the plain name); elsewhere, prefix + slot as before.
 */
export function itemName(slot: Slot, rarity: Rarity, a: number, b: number, cls?: ClassId, place?: DungeonId): string {
  const p = place ? PLACE_ITEMS[place] : undefined;
  if (p) {
    const c = cls ?? 'emberwright';
    // Epic and up: the Kiln's stand-in. A place without stand-ins makes every such drop a Treasure, so this is a fallback.
    if (RARITIES.indexOf(rarity) >= RARITIES.indexOf('epic') && p.court && p.courtWeapon) return slot === 'weapon' ? p.courtWeapon[c] : p.court[slot];
    return slot === 'weapon' ? p.weapon[c][b] : p.plain[slot][b];
  }
  const nouns = slot === 'weapon' && cls ? WEAPON_NAMES[cls] : SLOT_NAMES[slot];
  return `${RARITY_PREFIX[rarity][a]} ${nouns[b]}`;
}

export type MythicId =
  | 'phoenixFeather' | 'giantsBane' | 'gluttonsGem' | 'splittingCinders'
  | 'wanderersWake' | 'bankedHeart' | 'mirrorstep' | 'redLedger'
  | 'tetheredShield' | 'ringwallVow' | 'anchoredDawn' | 'eclipseGlass'
  | 'moltenCore' | 'clinkerCrown'
  // Batch 7 step 1: the later places' own rules, carried only by their Treasures (court: true).
  | 'ventWard' | 'pressTurn' | 'ladleCool' | 'frontGuard' | 'decreeRelief' | 'anvilBrace' | 'crawExit';

/**
 * Mythic effects. The first four suit any class. The rest are class Mythics
 * (roadmap R4): each one bends its class's kit into a different way to play, and
 * only drops for that class.
 */
export const MYTHICS: Record<MythicId, { name: string; text: string; cls?: ClassId; court?: true }> = {
  phoenixFeather: { name: 'Phoenix Feather', text: 'Once per run, rise again with half health.' },
  giantsBane: { name: "Giant's Bane", text: '+30% damage to elites and bosses.' },
  gluttonsGem: { name: "Glutton's Gem", text: '+25% experience in runs.' },
  splittingCinders: { name: 'Splitting Cinders', text: 'Your attacks deal 15% extra damage to a nearby foe.' },
  wanderersWake: { cls: 'emberwright', name: "Wanderer's Wake", text: 'Blink recovers 50% sooner and burns its whole path, but Flame Wave no longer knocks back.' },
  bankedHeart: { cls: 'emberwright', name: 'Banked Heart', text: 'Combustion bursts around you, wider (except on a healer), and each kill gives back 15 Heat.' },
  mirrorstep: { cls: 'duskblade', name: 'Mirrorstep', text: 'Sidestep recovers 2s sooner and leaves an afterimage for 2s that strikes with your swings at half damage.' },
  redLedger: { cls: 'duskblade', name: 'Red Ledger', text: 'Execution doubles below 50% health instead of 35%, and an Execution kill brings Rending Dash back.' },
  tetheredShield: { cls: 'bulwark', name: 'Tethered Shield', text: 'Shield Toss interrupts up to 3 casters, and for 4s Charge rushes the first one, from further away.' },
  ringwallVow: { cls: 'bulwark', name: 'Ringwall Vow', text: 'Shield Block guards every side for 20%, and Rim Smash pulls the horde in instead of shoving it.' },
  anchoredDawn: { cls: 'lumen', name: 'Anchored Dawn', text: 'Sanctuary lasts 50% longer but stays put, and Radiant Burst recovers 50% faster while you stand in it.' },
  eclipseGlass: { cls: 'lumen', name: 'Eclipse Glass', text: 'Radiant Burst reaches 10% further and deals 40% more damage, but heals half as much.' },
  moltenCore: { cls: 'slagbinder', name: 'Shared Melt', text: 'When Molten Plating coats an ally, you get half of it too, and plating bursts reach 50% further.' },
  clinkerCrown: { cls: 'slagbinder', name: 'Clinker Crown', text: 'Clinker strikes a second foe, and Brittle lasts twice as long, but Cooling Shell recovers 4s slower.' },
  // Batch 7 step 1 (docs/design/later-places-items.md): one rule per later place's must-do, found only as that place's
  // Treasure (court: true keeps them out of the Mythic roll and the old Mythic book). `name` is the Treasure's, so no
  // extra name ships; the tooltip shows only the text.
  ventWard: { court: true, name: "Vent-Keeper's Ring", text: 'Filling a gold circle when it lands shields you for 8% of your health.' },
  pressTurn: { court: true, name: "Pressman's Apron", text: 'Taking a Downstroke heals you 6% of your health.' },
  ladleCool: { court: true, name: 'Ladle Rag', text: 'Ladle Burn burns you 30% less.' },
  frontGuard: { court: true, name: "Pourer's Visor", text: 'Anywhere but behind the Colossus, you take 6% less damage.' },
  decreeRelief: { court: true, name: "Sweep's Ring", text: 'Passing a Decree on heals you 8% of your health.' },
  anvilBrace: { court: true, name: 'Anvil-Struck Helm', text: 'An Anvilfall on you hits 15% less.' },
  crawExit: { court: true, name: "Uncle Glut's Swallowed Ring", text: 'Spat out of the Craw, you heal 20% of your health.' },
};

/** The Mythic effects a `cls` hero can roll: the shared four plus their own class's. */
export function mythicPool(cls?: ClassId): MythicId[] {
  return (Object.keys(MYTHICS) as MythicId[]).filter((m) => !MYTHICS[m].court && (!MYTHICS[m].cls || MYTHICS[m].cls === cls));
}

// ------------------------------------------------------------------ Treasures (CP6, docs/design/treasures.md)

export type TreasureId =
  | 'tastersRing' | 'kilnMothersMitts' | 'urnWardensLid' | 'stokersLastTongs' | 'wheelKnife' | 'peepholeLamp'
  | 'corkRing' | 'floodgateKey' | 'dowagersShawl' | 'diversHelm' | 'drainHook' | 'boilerDoor'
  | 'heirsPrism' | 'lensGrindersCoat' | 'mirrorGloves' | 'smokedGlassVisor' | 'burningGlass' | 'spyglassGun'
  | 'iceSawMitts' | 'tinderbox' | 'queensQuilt' | 'lampHookRing' | 'sledBoard' | 'pitchGun'
  | 'bargeesGloves' | 'tallymansCap' | 'fenderCoat' | 'rustedShackle' | 'ferryLamp'
  | 'ironUnclesMail' | 'glutsToothpick'
  | 'forksHood' | 'ventKeepersRing' | 'stampsGloves' | 'pressmansApron' | 'slagsWeddingRing' | 'ladleRag'
  | 'spareBackPlate' | 'pourersVisor' | 'regentsSeal' | 'sweepsRing' | 'anvilStruckHelm' | 'glutsSwallowedRing';

/** The one rule a Treasure carries: one of today's Mythic effects, class weapon effects or verb sets. */
export type TreasureRule = { mythic: MythicId } | { weaponFx: WeaponFxId } | { set: SetId };

export interface TreasureDef {
  id: TreasureId;
  place: DungeonId;
  slot: Slot;
  /** Drops only for this class (like a class Mythic); none means every class. */
  cls?: ClassId;
  rule: TreasureRule;
  name: string;
  /**
   * The rule's main number at rank 1, 2 and 3 (treasures.md rule 4). Rank 1 is today's literal exactly. A set's
   * number is a multiplier on both bonuses (1, 1, 1.25); its rank picks which bonuses are on (1: 2-piece, 2+: both).
   */
  ranks: [number, number, number];
  /** The main number in words, per rank, for the tooltip. */
  rankText: [string, string, string];
}

/** The highest rank; a copy of a rank-3 Treasure breaks down for its rarity's salvage embers. */
export const TREASURE_MAX_RANK = 3;

/**
 * Batch L step L2b (loot-chase.md section 9): a copy whose stats, set to the held one's item level, beat the held one's by
 * at least this share (item score of the stats alone) gives it that better roll. Below it the copy ranks up or breaks
 * down as before, so a roll a hair better never reads as an upgrade.
 */
export const TREASURE_ROLL = { min: 0.02 };

/**
 * The 43 Treasures (treasures.md table): every solo place's (the Wrackline has 5, the rest 6), the Hammerdeep's and the
 * Strongroom's two each, and two for each later place (batch 7 step 1). The Kiln's reuse its stand-ins (kiln-items.md);
 * the others were written and searched in their pass (foundry-glarewell-items.md, coldmarrow-wrackline-items.md,
 * group-items.md, 29 Nov; later-places-items.md, 15 Dec).
 */
export const TREASURES: Record<TreasureId, TreasureDef> = {
  tastersRing: {
    id: 'tastersRing', place: 'kiln', slot: 'ring', rule: { mythic: 'gluttonsGem' }, name: "The Taster's Ring",
    ranks: [0.25, 0.31, 0.38], rankText: ['+25% experience', '+31% experience', '+38% experience'],
  },
  kilnMothersMitts: {
    id: 'kilnMothersMitts', place: 'kiln', slot: 'hands', rule: { set: 'kilnbreaker' }, name: "The Kiln Mother's Mitts",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  urnWardensLid: {
    id: 'urnWardensLid', place: 'kiln', slot: 'head', cls: 'bulwark', rule: { mythic: 'tetheredShield' }, name: "The Urn Warden's Lid",
    ranks: [4, 5, 6], rankText: ['Charge window 4s', 'Charge window 5s', 'Charge window 6s'],
  },
  stokersLastTongs: {
    id: 'stokersLastTongs', place: 'kiln', slot: 'weapon', cls: 'emberwright', rule: { weaponFx: 'bankedFlame' }, name: "The Stoker's Last Tongs",
    ranks: [2.5, 3.1, 3.75], rankText: ['5th orb x2.5', '5th orb x3.1', '5th orb x3.75'],
  },
  wheelKnife: {
    id: 'wheelKnife', place: 'kiln', slot: 'weapon', cls: 'duskblade', rule: { weaponFx: 'castCutter' }, name: 'The Wheel Knife',
    ranks: [1.35, 1.44, 1.53], rankText: ['+35% to a casting foe', '+44% to a casting foe', '+53% to a casting foe'],
  },
  peepholeLamp: {
    id: 'peepholeLamp', place: 'kiln', slot: 'weapon', cls: 'lumen', rule: { weaponFx: 'rebukingLight' }, name: 'The Peephole Lamp',
    ranks: [1.25, 1.31, 1.38], rankText: ['+25% to a casting foe', '+31% to a casting foe', '+38% to a casting foe'],
  },
  // The Drowned Foundry.
  corkRing: {
    id: 'corkRing', place: 'foundry', slot: 'ring', rule: { mythic: 'phoenixFeather' }, name: 'The Cork Ring',
    ranks: [0.5, 0.62, 0.75], rankText: ['Rise with 50% health', 'Rise with 62% health', 'Rise with 75% health'],
  },
  floodgateKey: {
    id: 'floodgateKey', place: 'foundry', slot: 'trinket', rule: { set: 'tidewalker' }, name: 'The Floodgate Key',
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  dowagersShawl: {
    id: 'dowagersShawl', place: 'foundry', slot: 'chest', cls: 'emberwright', rule: { mythic: 'wanderersWake' }, name: "The Dowager's Shawl",
    ranks: [0.5, 0.45, 0.4], rankText: ['Blink recovers 50% sooner', 'Blink recovers 55% sooner', 'Blink recovers 60% sooner'],
  },
  diversHelm: {
    id: 'diversHelm', place: 'foundry', slot: 'head', cls: 'slagbinder', rule: { mythic: 'moltenCore' }, name: "The Diver's Helm",
    ranks: [0.5, 0.62, 0.75], rankText: ['You get 50% of the plating', 'You get 62% of the plating', 'You get 75% of the plating'],
  },
  drainHook: {
    id: 'drainHook', place: 'foundry', slot: 'weapon', cls: 'duskblade', rule: { weaponFx: 'worryingEdge' }, name: 'The Drain Hook',
    ranks: [0.025, 0.031, 0.0375], rankText: ['+2.5% a stack', '+3.1% a stack', '+3.75% a stack'],
  },
  boilerDoor: {
    id: 'boilerDoor', place: 'foundry', slot: 'weapon', cls: 'bulwark', rule: { weaponFx: 'rallyingSweep' }, name: 'The Boiler Door',
    ranks: [2, 2.5, 3], rankText: ['+2 Resolve a foe', '+2.5 Resolve a foe', '+3 Resolve a foe'],
  },
  // The Glarewell.
  heirsPrism: {
    id: 'heirsPrism', place: 'glarewell', slot: 'trinket', rule: { mythic: 'splittingCinders' }, name: "The Heir's Prism",
    ranks: [0.15, 0.19, 0.22], rankText: ['15% to a nearby foe', '19% to a nearby foe', '22% to a nearby foe'],
  },
  lensGrindersCoat: {
    id: 'lensGrindersCoat', place: 'glarewell', slot: 'chest', rule: { set: 'glarewarden' }, name: "The Lens-Grinder's Coat",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  mirrorGloves: {
    id: 'mirrorGloves', place: 'glarewell', slot: 'hands', cls: 'duskblade', rule: { mythic: 'mirrorstep' }, name: 'The Mirror Gloves',
    ranks: [0.5, 0.62, 0.75], rankText: ['Afterimage hits for 50%', 'Afterimage hits for 62%', 'Afterimage hits for 75%'],
  },
  smokedGlassVisor: {
    id: 'smokedGlassVisor', place: 'glarewell', slot: 'head', cls: 'lumen', rule: { mythic: 'eclipseGlass' }, name: 'The Smoked-Glass Visor',
    ranks: [1.4, 1.5, 1.6], rankText: ['+40% Radiant Burst damage', '+50% Radiant Burst damage', '+60% Radiant Burst damage'],
  },
  burningGlass: {
    id: 'burningGlass', place: 'glarewell', slot: 'weapon', cls: 'emberwright', rule: { weaponFx: 'piercingCinders' }, name: 'The Burning Glass',
    ranks: [1, 2, 3], rankText: ['Passes 1 small foe', 'Passes 2 small foes', 'Passes 3 small foes'],
  },
  spyglassGun: {
    id: 'spyglassGun', place: 'glarewell', slot: 'weapon', cls: 'slagbinder', rule: { weaponFx: 'temperedLob' }, name: 'The Spyglass Gun',
    ranks: [3, 4, 5], rankText: ['+3 Slag on a Brittle foe', '+4 Slag on a Brittle foe', '+5 Slag on a Brittle foe'],
  },
  // The Coldmarrow.
  iceSawMitts: {
    id: 'iceSawMitts', place: 'coldmarrow', slot: 'hands', rule: { mythic: 'giantsBane' }, name: 'The Ice-Saw Mitts',
    ranks: [1.3, 1.37, 1.45], rankText: ['+30% to elites and bosses', '+37% to elites and bosses', '+45% to elites and bosses'],
  },
  tinderbox: {
    id: 'tinderbox', place: 'coldmarrow', slot: 'trinket', rule: { set: 'hearthkeeper' }, name: "The Hearthkeeper's Tinderbox",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  queensQuilt: {
    id: 'queensQuilt', place: 'coldmarrow', slot: 'chest', cls: 'emberwright', rule: { mythic: 'bankedHeart' }, name: "The Banked Queen's Quilt",
    ranks: [15, 19, 22], rankText: ['15 Heat a kill', '19 Heat a kill', '22 Heat a kill'],
  },
  lampHookRing: {
    id: 'lampHookRing', place: 'coldmarrow', slot: 'ring', cls: 'lumen', rule: { mythic: 'anchoredDawn' }, name: 'The Lamp-Hook Ring',
    ranks: [1.5, 1.62, 1.75], rankText: ['Sanctuary +50% longer', 'Sanctuary +62% longer', 'Sanctuary +75% longer'],
  },
  sledBoard: {
    id: 'sledBoard', place: 'coldmarrow', slot: 'weapon', cls: 'bulwark', rule: { weaponFx: 'wardingSweep' }, name: 'The Sled Board',
    ranks: [0.015, 0.019, 0.0225], rankText: ['Shield 1.5% of max health', 'Shield 1.9% of max health', 'Shield 2.25% of max health'],
  },
  pitchGun: {
    id: 'pitchGun', place: 'coldmarrow', slot: 'weapon', cls: 'slagbinder', rule: { weaponFx: 'clingingSlag' }, name: 'The Pitch Gun',
    ranks: [6, 7.5, 9], rankText: ['Burn 6 a second', 'Burn 7.5 a second', 'Burn 9 a second'],
  },
  // The Wrackline (no shared Mythic: the four went to the other solo places, treasures.md).
  bargeesGloves: {
    id: 'bargeesGloves', place: 'wrackline', slot: 'hands', rule: { set: 'wrackrider' }, name: "The Bargee's Gloves",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  tallymansCap: {
    id: 'tallymansCap', place: 'wrackline', slot: 'head', cls: 'duskblade', rule: { mythic: 'redLedger' }, name: "The Tallyman's Cap",
    ranks: [0.5, 0.55, 0.6], rankText: ['Execution doubles below 50%', 'Execution doubles below 55%', 'Execution doubles below 60%'],
  },
  fenderCoat: {
    id: 'fenderCoat', place: 'wrackline', slot: 'chest', cls: 'bulwark', rule: { mythic: 'ringwallVow' }, name: 'The Fender Coat',
    ranks: [0.2, 0.25, 0.3], rankText: ['Guards every side for 20%', 'Guards every side for 25%', 'Guards every side for 30%'],
  },
  rustedShackle: {
    id: 'rustedShackle', place: 'wrackline', slot: 'ring', cls: 'slagbinder', rule: { mythic: 'clinkerCrown' }, name: 'The Rusted Shackle',
    ranks: [2, 2.5, 3], rankText: ['Brittle lasts x2', 'Brittle lasts x2.5', 'Brittle lasts x3'],
  },
  ferryLamp: {
    id: 'ferryLamp', place: 'wrackline', slot: 'weapon', cls: 'lumen', rule: { weaponFx: 'tenderLight' }, name: 'The Ferry Lamp',
    ranks: [2, 2.5, 3], rankText: ['Sunmote heal x2 below half', 'Sunmote heal x2.5 below half', 'Sunmote heal x3 below half'],
  },
  // The group places: each has its set Treasure, and half their Epic-or-better drops come from the whole Hoard
  // (GROUP_HOARD below, group-items.md).
  ironUnclesMail: {
    id: 'ironUnclesMail', place: 'hammerdeep', slot: 'chest', rule: { set: 'deepguard' }, name: "The Iron Uncle's Mail",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  glutsToothpick: {
    id: 'glutsToothpick', place: 'hoard', slot: 'trinket', rule: { set: 'crawsplitter' }, name: "Uncle Glut's Toothpick",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  // The later places (batch 7 step 1, docs/design/later-places-items.md): each has its set Treasure and one more whose
  // rule (a court Mythic, MYTHICS) answers its must-do; the Hammerdeep and the Strongroom get one more each.
  forksHood: {
    id: 'forksHood', place: 'ashvents', slot: 'head', rule: { set: 'ventwalker' }, name: "Cousin Fork's Hood",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  ventKeepersRing: {
    id: 'ventKeepersRing', place: 'ashvents', slot: 'ring', rule: { mythic: 'ventWard' }, name: "The Vent-Keeper's Ring",
    ranks: [0.08, 0.1, 0.12], rankText: ['Shield 8% of your health', 'Shield 10% of your health', 'Shield 12% of your health'],
  },
  stampsGloves: {
    id: 'stampsGloves', place: 'pressworks', slot: 'hands', rule: { set: 'relay' }, name: "Cousin Stamp's Gloves",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  pressmansApron: {
    id: 'pressmansApron', place: 'pressworks', slot: 'chest', rule: { mythic: 'pressTurn' }, name: "The Pressman's Apron",
    ranks: [0.06, 0.075, 0.09], rankText: ['Heal 6% of your health', 'Heal 7.5% of your health', 'Heal 9% of your health'],
  },
  slagsWeddingRing: {
    id: 'slagsWeddingRing', place: 'crucible', slot: 'ring', rule: { set: 'kinbound' }, name: "Grandmother Slag's Wedding Ring",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  ladleRag: {
    id: 'ladleRag', place: 'crucible', slot: 'hands', rule: { mythic: 'ladleCool' }, name: 'The Ladle Rag',
    ranks: [0.3, 0.37, 0.45], rankText: ['Ladle Burn 30% less', 'Ladle Burn 37% less', 'Ladle Burn 45% less'],
  },
  spareBackPlate: {
    id: 'spareBackPlate', place: 'smeltery', slot: 'chest', rule: { set: 'platewalker' }, name: 'The Spare Back Plate',
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  pourersVisor: {
    id: 'pourersVisor', place: 'smeltery', slot: 'head', rule: { mythic: 'frontGuard' }, name: "The Pourer's Visor",
    ranks: [0.06, 0.075, 0.09], rankText: ['6% less damage', '7.5% less damage', '9% less damage'],
  },
  regentsSeal: {
    id: 'regentsSeal', place: 'flue', slot: 'trinket', rule: { set: 'handover' }, name: "The Regent's Seal",
    ranks: [1, 1, 1.25], rankText: ['the 2-piece bonus', 'both bonuses', 'both bonuses, 25% stronger'],
  },
  sweepsRing: {
    id: 'sweepsRing', place: 'flue', slot: 'ring', rule: { mythic: 'decreeRelief' }, name: "The Sweep's Ring",
    ranks: [0.08, 0.1, 0.12], rankText: ['Heal 8% of your health', 'Heal 10% of your health', 'Heal 12% of your health'],
  },
  anvilStruckHelm: {
    id: 'anvilStruckHelm', place: 'hammerdeep', slot: 'head', rule: { mythic: 'anvilBrace' }, name: 'The Anvil-Struck Helm',
    ranks: [0.15, 0.19, 0.22], rankText: ['Anvilfall 15% less', 'Anvilfall 19% less', 'Anvilfall 22% less'],
  },
  glutsSwallowedRing: {
    id: 'glutsSwallowedRing', place: 'hoard', slot: 'ring', rule: { mythic: 'crawExit' }, name: "Uncle Glut's Swallowed Ring",
    ranks: [0.2, 0.25, 0.3], rankText: ['Heal 20% of your health', 'Heal 25% of your health', 'Heal 30% of your health'],
  },
};

/**
 * The group places (group-items.md, 29 Nov): the Iron Uncle collects and Uncle Glut keeps the Court's things, so half of
 * an Epic-or-better drop there (by the item's id, no random call) is the place's own Treasure and half is any launch solo
 * place's Treasure the class can find. One set Treasure alone would reach rank 3 within a few clears (treasures.md).
 * Batch 7 step 1: every group place and raid works the same way (each holds two Treasures of its own).
 */
export const GROUP_HOARD: DungeonId[] = ['hammerdeep', 'ashvents', 'crucible', 'pressworks', 'hoard', 'smeltery', 'flue'];

export const TREASURE_IDS = Object.keys(TREASURES) as TreasureId[];

/** A rule's id (a Mythic, weapon effect or set id; the three id sets never share a name). */
export function ruleId(rule: TreasureRule): string {
  return 'mythic' in rule ? rule.mythic : 'weaponFx' in rule ? rule.weaponFx : rule.set;
}

/** The Treasure that carries a rule, if that rule's place has Treasures yet. */
export function treasureOfRule(id: string): TreasureDef | undefined {
  return TREASURE_IDS.map((t) => TREASURES[t]).find((t) => ruleId(t.rule) === id);
}

/** Whether drops from `place` are Treasures at Epic and up (rule 1). */
export function hasTreasures(place?: DungeonId): boolean {
  return !!place && TREASURE_IDS.some((t) => TREASURES[t].place === place);
}

/** The Treasures a `cls` hero can find in `place`, in table order (with no class, only the shared ones). */
export function treasurePool(place: DungeonId, cls?: ClassId): TreasureDef[] {
  return TREASURE_IDS.map((t) => TREASURES[t]).filter((t) => t.place === place && (!t.cls || t.cls === cls));
}

/** The solo places' Treasures a `cls` hero can also find in a group place (GROUP_HOARD), in table order. */
export function hoardPool(cls?: ClassId): TreasureDef[] {
  return TREASURE_IDS.map((t) => TREASURES[t]).filter((t) => !GROUP_HOARD.includes(t.place) && (!t.cls || t.cls === cls));
}

/** The Collection keys that mark a Treasure found (a set Treasure needs all its pieces). */
export function treasureFoundKeys(t: TreasureDef): string[] {
  const id = ruleId(t.rule);
  return 'mythic' in t.rule ? [`mythic:${id}`] : 'weaponFx' in t.rule ? [`fx:${id}`] : SET_SLOTS.map((s) => `set:${id}:${s}`);
}

/**
 * Batch 7 fix step 5c: `place`'s own Treasures a `cls` hero can find there that the account has not found yet (not in
 * any bag, not all of its Collection keys in `have`), in table order. A group place's share of the solo places'
 * Treasures (GROUP_HOARD) is not counted.
 */
export function treasuresMissing(bags: readonly Item[], have: ReadonlySet<string>, place: DungeonId, cls?: ClassId): TreasureDef[] {
  const inBags = new Set(bags.map((it) => it.treasure).filter(Boolean));
  return treasurePool(place, cls).filter((t) => !inBags.has(t.id) && !treasureFoundKeys(t).every((k) => have.has(k)));
}

/** A rule's main number at `rank` (clamped to 1-3). Rank 1 is today's literal. */
export function treasureValue(id: string, rank = 1): number {
  const t = treasureOfRule(id);
  if (!t) throw new Error(`no Treasure carries ${id}`);
  return t.ranks[Math.max(1, Math.min(TREASURE_MAX_RANK, Math.floor(rank))) - 1];
}

export interface Item {
  id: string;
  slot: Slot;
  rarity: Rarity;
  ilvl: number;
  name: string;
  stats: { stat: Stat; value: number }[];
  mythic?: MythicId;
  /** A verb set piece (R4), dropped by that set's dungeon boss. */
  set?: SetId;
  /** Class weapon effect: Epic and Mythic weapons of a class change its basic attack. */
  weaponFx?: WeaponFxId;
  /** CP6: a named Treasure (treasures.md). It also carries its rule in `mythic`, `weaponFx` or `set`. */
  treasure?: TreasureId;
  /** A Treasure's rank, 1 to 3 (missing means 1). A second copy raises it at the end of the run. */
  rank?: number;
  /**
   * Batch L step L2: the Forge levels this slot has paid for, carried with the piece: each Upgrade or Refire adds one,
   * and a piece put on takes the higher of its own and the replaced piece's (forgeCarry in sim/forge.ts; the item-level
   * rise itself stops at the old piece's level or the Forge cap). Missing means 0, as on every piece raised before L2.
   */
  forged?: number;
  /** Batch 19 step 6: made by a chest to match a worn piece (sim/rival.ts): close to it in strength, it reads as a trade, not a poor one. */
  rival?: true;
  /** Batch L step L3: a named ring effect (RING_FX), on every Epic-or-better ring that is not a Treasure. */
  ringFx?: RingFxId;
  /** Batch 16 step 5zzp: an effect a won Key put on this piece (sim/keyfx.ts); it moves with the slot. */
  keyFx?: KeyFx;
  /** Batch L step L3: rolled with RING.stats times the stats (an Epic+ ring, from a chest); the Forge keeps the share. */
  strong?: true;
  /**
   * Batch L step L4: a Rare-or-better amulet's skill buff, set when it drops (from its id, amuletFrom) and by a Temper
   * reroll. Amulets found before L4 have none until a Temper rolls one (so saved heroes and the gate's heroes fight as
   * before).
   */
  amulet?: AmuletBuff;
}

/**
 * Batch L step L3 (docs/design/loot-chase.md 2e and section 10; roadmap row L3): rings are very rare and very strong. An
 * Epic-or-better ring no longer drops as a foe, boss or chest piece (noBigRing in sim/hero.ts); a Gilded chest holds one
 * RING.gilded of the time and a Hoard chest always does (CHESTS[...].ring). It rolls RING.stats times the stats of
 * another piece of its level, and one that is not a Treasure carries one RING_FX effect. Common to Rare rings still
 * drop as before (design call, open to Steve's veto: without them the bot wore no ring for 40 delves and lost more).
 * Effect names searched on warcraft.wiki.gg and wowpedia, exact phrase (0 hits each).
 */
export const RING = {
  stats: 1.6,
  /** A Gilded chest's chance to hold a ring (a Hoard always holds one). */
  gilded: 0.2,
  /** Below this share of health Thick Glaze guards. */
  lowAt: 0.35,
  /** At or above this share of its health a foe is "fresh" for First Score. */
  freshAt: 0.8,
  /**
   * Batch 16 step 5zzy, for scoring only (sim/hero.ts effectScore), measured with tools/ringfx.ts on the hour-15 save:
   * the share of all damage that lands on foes above freshAt (0.24-0.28 over five places), and how many kills' worth of
   * Second Firing really mends in one fight (the rest lands on a full hero).
   */
  freshShare: 0.25,
  mendKills: 5,
};

export type RingFxId = 'secondFiring' | 'thickGlaze' | 'firstScore' | 'hotRim';
export const RING_FX_IDS: RingFxId[] = ['secondFiring', 'thickGlaze', 'firstScore', 'hotRim'];

/**
 * Each effect's number by rarity (Epic, Legendary, Mythic: higher rarity rolls the higher end). `text` puts the number
 * in words. secondFiring: share of max health healed per kill; thickGlaze: damage taken cut below RING.lowAt health;
 * firstScore: damage added on a foe at or above RING.freshAt health; hotRim: added to the crit multiplier (2 = +100%).
 */
export const RING_FX: Record<RingFxId, { name: string; by: [number, number, number]; text: (v: number) => string; short: string }> = {
  secondFiring: { name: 'Second Firing', by: [0.01, 0.015, 0.02], text: (v) => `Each kill heals you ${pc(v)} of your health.`, short: 'Heal on each kill' },
  thickGlaze: { name: 'Thick Glaze', by: [0.1, 0.13, 0.16], text: (v) => `Below ${pc(RING.lowAt)} health you take ${pc(v)} less damage.`, short: 'Take less when low' },
  firstScore: { name: 'First Score', by: [0.1, 0.13, 0.16], text: (v) => `You hit foes above ${pc(RING.freshAt)} health ${pc(v)} harder.`, short: 'Hit fresh foes harder' },
  hotRim: { name: 'Hot Rim', by: [0.3, 0.4, 0.5], text: (v) => `Your crits hit ${pc(v / 2)} harder.`, short: 'Crits hit harder' },
};

function pc(v: number): string {
  return `${Math.round(v * 1000) / 10}%`;
}

/** A ring effect's number on an item of `rarity` (Epic and up; lower rarities never carry one). */
export function ringFxValue(id: RingFxId, rarity: Rarity): number {
  const k = Math.max(0, RARITIES.indexOf(rarity) - RARITIES.indexOf('epic'));
  return RING_FX[id].by[Math.min(2, k)];
}

/** Batch 16 step 5zzp: an effect a won Key put on a worn piece, and its rank (sim/keyfx.ts). */
export interface KeyFx { id: RingFxId; rank: number }
export const KEY_FX_RANKS = 3;

/** Its number: a ring's Epic, Legendary and Mythic one for rank 1, 2 and 3. */
export function keyFxValue(fx: KeyFx): number {
  return RING_FX[fx.id].by[Math.max(1, Math.min(KEY_FX_RANKS, Math.floor(fx.rank))) - 1];
}

/** "First Score, rank 1 of 3: You hit foes above 80% health 10% harder." */
export function keyFxLine(fx: KeyFx): string {
  return `${RING_FX[fx.id].name}, rank ${fx.rank} of ${KEY_FX_RANKS}: ${RING_FX[fx.id].text(keyFxValue(fx))}`;
}

/** Batch 16 step 5zzzzl: what a rank changes, in short: "Heal on each kill" and "1% to 1.5%" (`from` 0 = "1%"). */
export function fxShort(id: RingFxId, from: number, to: number): { what: string; num: string } {
  const n = (v: number) => pc(id === 'hotRim' ? v / 2 : v);
  return { what: RING_FX[id].short, num: from > 0 ? `${n(from)} to ${n(to)}` : n(to) };
}

/** The tooltip line of a ring's effect: "Second Firing: Each kill heals you 1.5% of your health." */
export function ringFxLine(it: Pick<Item, 'ringFx' | 'rarity'>): string {
  return it.ringFx ? `${RING_FX[it.ringFx].name}: ${RING_FX[it.ringFx].text(ringFxValue(it.ringFx, it.rarity))}` : '';
}

/**
 * Batch L step L4 (docs/design/loot-chase.md 2f and section 11; roadmap row L4): the trinket slot is the amulet, and
 * every Rare-or-better amulet carries one small buff to one of your skills: an action-bar slot's cooldown is shorter,
 * or (Q and R, the slots that cost) it costs less. The buff names the slot, not the ability, so it works for whichever
 * ability or option sits there, for every class. Higher rarity rolls the higher band (AMULET.pct). The buff comes from
 * the item's id when it drops (no random call, so loot streams stay the same); a Temper rerolls it (Item.amulet).
 */
export type AmuletKind = 'cd' | 'cost';
export interface AmuletBuff {
  /** Action-bar slot: 0 Q, 1 E, 2 R, 3 F. */
  slot: number;
  kind: AmuletKind;
  /** Percent off the cooldown or the cost (whole number). */
  pct: number;
}
export const AMULET = {
  /** Percent band by rarity, [low, high]. */
  pct: { rare: [6, 8], epic: [8, 10], legendary: [10, 12], mythic: [12, 15] } as Partial<Record<Rarity, [number, number]>>,
  /** The buffs an amulet can roll: every slot's cooldown, and the cost of Q and R (E and F cost nothing). */
  buffs: [
    { slot: 0, kind: 'cd' }, { slot: 0, kind: 'cost' }, { slot: 1, kind: 'cd' },
    { slot: 2, kind: 'cd' }, { slot: 2, kind: 'cost' }, { slot: 3, kind: 'cd' },
  ] as { slot: number; kind: AmuletKind }[],
  /** Item score per percent of buff (itemScore), so a better buff reads as an upgrade. */
  scorePerPct: 1,
};
export const AMULET_KEYS = ['Q', 'E', 'R', 'F'];

/** A buff picked from a number: which buff, then its percent inside the rarity's band. */
export function amuletFrom(n: number, rarity: Rarity): AmuletBuff | undefined {
  const band = AMULET.pct[rarity];
  if (!band) return undefined;
  const x = Math.imul(n >>> 0, 0x9e3779b1) >>> 0;
  const b = AMULET.buffs[x % AMULET.buffs.length];
  return { slot: b.slot, kind: b.kind, pct: band[0] + ((x >>> 8) % (band[1] - band[0] + 1)) };
}

/** An item's amulet buff (none off the amulet slot or below Rare). */
export function amuletBuff(it: Pick<Item, 'slot' | 'rarity' | 'amulet'>): AmuletBuff | undefined {
  return it.slot === 'trinket' && AMULET.pct[it.rarity] ? it.amulet : undefined;
}

/** Whether a Temper on this item rolls an amulet buff: a Rare-or-better amulet, with a buff or (found before L4) not. */
export function amuletTemper(it: Pick<Item, 'slot' | 'rarity'>): boolean {
  return it.slot === 'trinket' && !!AMULET.pct[it.rarity];
}

/**
 * The buff in words: "Rim Smash (Q) is ready 8% sooner." `skill` is the hero's ability in that slot, if known. `touch`: a
 * phone has no keys, so the letter goes (batch 16 step 5zzzzs, 5zzzzm panel: "Charge (E)" on a phone).
 */
export function amuletLine(b: AmuletBuff, skill?: string, touch = false): string {
  const who = skill ? (touch ? skill : `${skill} (${AMULET_KEYS[b.slot]})`) : `Your ${touch ? ['first', 'second', 'third', 'fourth'][b.slot] : AMULET_KEYS[b.slot]} skill`;
  return b.kind === 'cd' ? `${who} is ready ${b.pct}% sooner.` : `${who} costs ${b.pct}% less.`;
}

export type WeaponFxId =
  | 'piercingCinders' | 'bankedFlame' | 'castCutter' | 'worryingEdge'
  | 'rallyingSweep' | 'wardingSweep' | 'tenderLight' | 'rebukingLight'
  | 'clingingSlag' | 'temperedLob';

/**
 * Class weapon effects (roadmap R4). Each class has two, and each one changes its basic
 * attack, so they don't overlap talents (abilities and stats) or Mythics (abilities).
 */
export const WEAPON_FX: Record<WeaponFxId, { cls: ClassId; name: string; text: string }> = {
  piercingCinders: { cls: 'emberwright', name: 'Piercing Cinders', text: 'Your basic attack\'s orbs (Cinder Volley) pass through the first small foe they hit.' },
  bankedFlame: { cls: 'emberwright', name: 'Banked Flame', text: 'Every 5th orb is a big one that hits for 2.5 times the damage.' },
  castCutter: { cls: 'duskblade', name: 'Cast-Cutter', text: 'Swings hit a foe that is casting 35% harder.' },
  worryingEdge: { cls: 'duskblade', name: 'Worrying Edge', text: 'Each swing at the same target hits 2.5% harder, up to 5 times.' },
  rallyingSweep: { cls: 'bulwark', name: 'Rallying Sweep', text: 'Shield Sweep builds 2 more Resolve for each foe past the first.' },
  wardingSweep: { cls: 'bulwark', name: 'Warding Sweep', text: 'A Shield Sweep that hits a big foe shields you for 1.5% of your max health.' },
  tenderLight: { cls: 'lumen', name: 'Tender Light', text: "A Sunmote's heal is doubled on a hero below half health." },
  rebukingLight: { cls: 'lumen', name: 'Rebuking Light', text: 'Sunmotes hit a foe that is casting 25% harder.' },
  clingingSlag: { cls: 'slagbinder', name: 'Clinging Slag', text: 'Slag Lob leaves its target burning for 6 a second for 2s.' },
  temperedLob: { cls: 'slagbinder', name: 'Tempered Lob', text: 'A Slag Lob that hits a Brittle foe builds 3 more Slag.' },
};

/** The weapon effect an Epic or Mythic weapon with this id rolls for `cls`. Taken from the id, so no roll changes. */
export function weaponFxFor(cls: ClassId, id: string): WeaponFxId {
  const own = (Object.keys(WEAPON_FX) as WeaponFxId[]).filter((f) => WEAPON_FX[f].cls === cls);
  const n = Number(id.replace(/\D/g, '')) || 0;
  return own[n % own.length];
}
