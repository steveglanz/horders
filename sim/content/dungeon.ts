/**
 * Dungeons: a run is a short route of hand-built encounters ending in a boss.
 * Few enemies, each with mechanics worth learning. The Kiln Depths is the
 * first dungeon; the Drowned Foundry unlocks later and adds new verbs.
 */
import { EnemyKind } from './enemies';
import { SLAG_GUNNER } from './classes';

export type EncounterId =
  | 'pack' | 'wardens' | 'warpack' | 'brute' | 'ashmaw' | 'acolytes' | 'kilnMother' | 'shrine'
  | 'twins' | 'glass' | 'crawlers' | 'bellwarden' | 'tidepair' | 'maelra'
  | 'shades' | 'lensbearer' | 'brandkeeper' | 'lamps' | 'lensShades' | 'brandShades' | 'lensmother'
  | 'worldShadow' | 'anvilguard' | 'ondrel' | 'ysmeret'
  | 'rimepack' | 'snuffers' | 'frostwardens' | 'weaver' | 'weaverWardens' | 'nhevra'
  | 'grandmotherSlag'
  | 'lurkers' | 'haulers' | 'wardenShoal' | 'twoHaulers' | 'haulerWarden' | 'hessa'
  | 'oskel' | 'vorhulm' | 'colossus' | 'regent'
  | 'spitters' | 'riftfall' | 'ashbucks' | 'spitterBrute' | 'ashbuckWarden'
  | 'glassSpitters' | 'crawlerCharge'
  | 'shadeSpitters' | 'shadeCharge' | 'lensCharge'
  | 'snufferPack' | 'wardenPack' | 'weaverSnuffers' | 'twoWeavers'
  | 'quaySpitters' | 'quayCharge' | 'shoalRift' | 'haulerSpitters'
  | 'ashwall' | 'ballast' | 'lampeye' | 'dimhorn' | 'conch'
  | 'houndSpout' | 'urnHounds' | 'urnSpouts' | 'crackHounds' | 'crackUrn' | 'crockHounds'
  | 'twinsKettle' | 'glassKettle' | 'glassBallast' | 'platterKettles' | 'twinsGlass'
  | 'lampsInk' | 'lampeyeBrand' | 'jarSnuffers' | 'bollardPots'
  | 'jarAndirons' | 'jarsAndiron' | 'solderJars' | 'scrapBin' | 'binJar' | 'solderAndirons'
  | 'anvilGuards' | 'guardJar' | 'guardAndirons' | 'guardSolder'
  | 'screenClinkers' | 'smokerClinkers' | 'chimneyClinkers' | 'screenChimneys' | 'splitClinkers' | 'smokerChimneys'
  | 'twoSmokers' | 'twoFireboxes' | 'fireboxChimneys' | 'fireboxScreen' | 'splitScreen'
  | 'weightMallet' | 'twoWeights' | 'mouldMallet' | 'mouldWeight' | 'greaseWeight' | 'malletsGrease'
  | 'twoPresses' | 'pressAndWeight' | 'pressMallet' | 'pressGrease'
  | 'skimDross' | 'skimsDross' | 'spillDross' | 'spillSkim' | 'twoStirrers' | 'stirrerSkim' | 'stirrerDross' | 'scuttleTally' | 'scuttlesTally' | 'titheScuttle' | 'titheTally' | 'twoStrongJars' | 'strongTallies' | 'strongScuttle' | 'tapBillet' | 'billetsTap' | 'flywheelBillet' | 'flywheelTaps' | 'twoPlatehands' | 'platehandTaps' | 'platehandBillet' | 'crierBrushes' | 'brushesCrier' | 'dampersBrush' | 'dampersBrushes' | 'twoBeadles' | 'beadleCrier' | 'beadleBrushes';

export interface EncounterDef {
  id: EncounterId;
  name: string;
  /** One-line tip shown when the fight starts. */
  tip: string;
  spawns: { kind: EnemyKind; n: number }[];
}

export const ENCOUNTERS: Record<EncounterId, EncounterDef> = {
  pack: { id: 'pack', name: 'The Hound Pack', tip: 'Four hounds that hunt together. Step aside when they snap.', spawns: [{ kind: 'cinderhound', n: 4 }] },
  wardens: { id: 'wardens', name: 'Urn Wardens', tip: 'Two hulking guards. Get clear of their slams.', spawns: [{ kind: 'husk', n: 2 }] },
  warpack: { id: 'warpack', name: 'Warden and Hounds', tip: 'A warden with its hounds. Thin the hounds first.', spawns: [{ kind: 'husk', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  brute: { id: 'brute', name: 'The Crock', tip: 'A blue bar is a cast: Quench its Ground Pound.', spawns: [{ kind: 'cinderBrute', n: 1 }] },
  ashmaw: { id: 'ashmaw', name: 'The Taster', tip: 'Keep hitting it. Left alone for a moment, it Gorges and heals.', spawns: [{ kind: 'ashmaw', n: 1 }] },
  acolytes: { id: 'acolytes', name: 'The Crock and its Censers', tip: 'Two Censers mend the Crock. Break the Censers first.', spawns: [{ kind: 'cinderBrute', n: 1 }, { kind: 'acolyte', n: 2 }] },
  // V1 (variety): Kiln fights that move and hit differently: range, a swarm source, and a charge down a lane.
  spitters: { id: 'spitters', name: 'Spouts and Hounds', tip: 'They keep their distance and lob fire where you stand. Keep moving and run them down.', spawns: [{ kind: 'emberSpitter', n: 2 }, { kind: 'cinderhound', n: 2 }] },
  riftfall: { id: 'riftfall', name: 'The Wall Crack', tip: 'The Crack spills Sherds until it breaks. Break the Crack first.', spawns: [{ kind: 'rift', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  // Phase 16 U2: the shielder (the Kiln's until CP3, the Foundry's since). The answer is where you stand, not how fast you kill.
  ashwall: { id: 'ashwall', name: 'The Platter', tip: 'It shields the Crawler behind it, and its own front. Walk round it. The Crawler\'s blue ring heals foes inside: lead them out.', spawns: [{ kind: 'ashwall', n: 1 }, { kind: 'sluiceCrawler', n: 1 }] }, // the Foundry's shielder since CP3; CP5 (foundry-foes.md): its two Spouts became one of the Foundry's own Crawlers
  ashbucks: { id: 'ashbucks', name: 'The Kettles', tip: 'A Kettle shows its lane, then charges down it. Step to the side, not back.', spawns: [{ kind: 'ashbuck', n: 2 }, { kind: 'cinderhound', n: 1 }] },
  spitterBrute: { id: 'spitterBrute', name: 'The Crock and its Spouts', tip: 'Quench the Ground Pound, and keep moving through the lobs.', spawns: [{ kind: 'cinderBrute', n: 1 }, { kind: 'emberSpitter', n: 2 }] },
  // V8: the Drowned Foundry's new fights mix the Kiln's new foes with its own.
  glassSpitters: { id: 'glassSpitters', name: 'Warden and Spouts', tip: 'Quench Mirror Ward, or your own hits hurt you. Then run the Spouts down through their lobs.', spawns: [{ kind: 'glassWarden', n: 1 }, { kind: 'emberSpitter', n: 2 }] },
  crawlerCharge: { id: 'crawlerCharge', name: 'Crawler and Kettle', tip: 'The Crawler drops a blue ring where you stand that heals foes inside. Step away so they follow you out, and keep off the Kettle\'s lane.', spawns: [{ kind: 'sluiceCrawler', n: 1 }, { kind: 'ashbuck', n: 1 }] }, // CP5: its Hound left (a Kiln foe)
  // V8: the Glarewell's new fights.
  shadeSpitters: { id: 'shadeSpitters', name: 'Inkpots and Spouts', tip: 'Pull the Inkpots into the light, and keep moving through the lobs.', spawns: [{ kind: 'shade', n: 2 }, { kind: 'emberSpitter', n: 2 }] },
  shadeCharge: { id: 'shadeCharge', name: 'The Kettle in the Dark', tip: 'The Kettle charges out of the shadows. Step aside from its lane, then pull the Inkpots into the light.', spawns: [{ kind: 'ashbuck', n: 1 }, { kind: 'shade', n: 3 }] },
  lensCharge: { id: 'lensCharge', name: 'Lens and Kettles', tip: 'Hide from the Glare without stepping into a Kettle\'s lane.', spawns: [{ kind: 'lensbearer', n: 1 }, { kind: 'ashbuck', n: 2 }] },
  // V8: the Coldmarrow's new fights, from its own cold foes (the fire foes don't live down here).
  snufferPack: { id: 'snufferPack', name: 'The Snuffer and the Pack', tip: 'Kill the Snuffer before it reaches you, while the hounds feed your coal.', spawns: [{ kind: 'snuffer', n: 1 }, { kind: 'rimehound', n: 3 }] },
  wardenPack: { id: 'wardenPack', name: 'Jar and Rime Pack', tip: 'Kill the hounds to feed your coal, then crack the Jar inside its light.', spawns: [{ kind: 'frostWarden', n: 1 }, { kind: 'rimehound', n: 3 }] },
  weaverSnuffers: { id: 'weaverSnuffers', name: 'Weaver and Snuffers', tip: 'Step out of the Lace, but don\'t let the Snuffers touch you while you do.', spawns: [{ kind: 'hoarfrostWeaver', n: 1 }, { kind: 'snuffer', n: 2 }] },
  // CP5 (docs/design/coldmarrow-foes.md): brute + swarm.
  jarSnuffers: { id: 'jarSnuffers', name: 'The Jar and the Snuffers', tip: 'Bring the Frost Jar into your coal\'s light to crack it, and kill the Snuffers before they touch you.', spawns: [{ kind: 'frostWarden', n: 1 }, { kind: 'snuffer', n: 2 }] },
  twoWeavers: { id: 'twoWeavers', name: 'The Two Weavers', tip: 'Two Weavers take turns with Frost Lace. Save a Quench for each.', spawns: [{ kind: 'hoarfrostWeaver', n: 2 }, { kind: 'rimehound', n: 2 }] },
  // Phase 12 W1: the Wrackline's new fights mix the Kiln's new foes into the water.
  // CP5 (docs/design/wrackline-foes.md): the Bilge Pot (spitter) and the Bollard (brute) took the Kiln's Spout and Urn Warden's places.
  quaySpitters: { id: 'quaySpitters', name: 'Bilge Pots on the Quay', tip: 'They lob bilge onto the rafts. Run them down between pulls, and keep moving.', spawns: [{ kind: 'bilgePot', n: 2 }, { kind: 'shoalLurker', n: 2 }] },
  bollardPots: { id: 'bollardPots', name: 'The Bollard and the Bilge Pots', tip: 'Walk out of the Bollard\'s slam, then run the Pots down. When the water pulls it hurts you: get on a raft and let it take the Bollard.', spawns: [{ kind: 'bollard', n: 1 }, { kind: 'bilgePot', n: 2 }] },
  quayCharge: { id: 'quayCharge', name: 'Kettles on the Quay', tip: 'A Kettle charges down its lane: step aside, but not off your raft when the water pulls.', spawns: [{ kind: 'ashbuck', n: 2 }, { kind: 'shoalLurker', n: 1 }] },
  shoalRift: { id: 'shoalRift', name: 'The Crack in the Wrack', tip: 'Break the Crack first. The water drags its Sherds to the drain, so let the Ebb help.', spawns: [{ kind: 'rift', n: 1 }, { kind: 'shoalLurker', n: 2 }] },
  haulerSpitters: { id: 'haulerSpitters', name: 'Hauler and Bilge Pots', tip: 'Quench the Haul, or it yanks you off your raft into the lobs.', spawns: [{ kind: 'bargeHauler', n: 1 }, { kind: 'bilgePot', n: 2 }] },
  ashbuckWarden: { id: 'ashbuckWarden', name: 'Warden and Kettles', tip: 'Stay out of the Warden\'s slam without stepping into a lane.', spawns: [{ kind: 'husk', n: 1 }, { kind: 'ashbuck', n: 2 }] },
  // 1.0 CP3 (design, docs/design/kiln-foes.md): the Kiln's own packs, each two jobs (Hound charger, Spout spitter, Urn
  // Warden brute, Crock caster, Censer mender) or a job and the Kiln's twist, the Wall Crack. No other place uses them.
  houndSpout: { id: 'houndSpout', name: 'Hounds and a Spout', tip: 'A red line is a hound about to lunge: step to the side. Then run the Spout down.', spawns: [{ kind: 'cinderhound', n: 3 }, { kind: 'emberSpitter', n: 1 }] },
  urnHounds: { id: 'urnHounds', name: 'The Urn Warden and its Hounds', tip: 'Thin the hounds first, and walk out of the Warden\'s red slam.', spawns: [{ kind: 'husk', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  urnSpouts: { id: 'urnSpouts', name: 'Spouts behind the Urn', tip: 'The Spouts lob from the back while the Warden slams. Run the Spouts down, and keep out of the red.', spawns: [{ kind: 'husk', n: 1 }, { kind: 'emberSpitter', n: 2 }] },
  crackHounds: { id: 'crackHounds', name: 'The Wall Crack', tip: 'The Crack spills Sherds until it breaks. Break the Crack first.', spawns: [{ kind: 'rift', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  crackUrn: { id: 'crackUrn', name: 'The Crack and the Urn', tip: 'Break the Crack between the Warden\'s slams, then the Warden.', spawns: [{ kind: 'rift', n: 1 }, { kind: 'husk', n: 1 }] },
  crockHounds: { id: 'crockHounds', name: 'The Crock and its Hounds', tip: 'Quench the Crock\'s blue cast, and step aside from the hounds\' red lines.', spawns: [{ kind: 'cinderBrute', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  shrine: { id: 'shrine', name: "Delver's Rest", tip: 'A quiet stash. You heal fully and gain a level, but find no loot.', spawns: [] },
  // Phase 16 U2: the Foundry's new elite. Its answer is to keep it walking after you, the same kiting Maelra asks for.
  ballast: { id: 'ballast', name: 'The Ballast', tip: 'When you stand in its reach it drops anchor and barely feels hits. Step back so it has to walk after you, and step aside from the Kettle\'s lane.', spawns: [{ kind: 'ballast', n: 1 }, { kind: 'ashbuck', n: 1 }] }, // CP5: a Kettle, not the Kiln's Hounds
  twins: { id: 'twins', name: 'The Twin Jugs', tip: 'Kill them close together, or Quench the Rekindle.', spawns: [{ kind: 'emberTwin', n: 2 }] },
  glass: { id: 'glass', name: 'Glass Warden and Hounds', tip: 'Quench Mirror Ward, or your own hits hurt you.', spawns: [{ kind: 'glassWarden', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  crawlers: { id: 'crawlers', name: 'Sluice Crawler and Hounds', tip: 'The Crawler drops a blue ring where you stand that heals foes inside. Step away so they follow you out before it bursts.', spawns: [{ kind: 'sluiceCrawler', n: 1 }, { kind: 'cinderhound', n: 2 }] },
  bellwarden: { id: 'bellwarden', name: 'Warden of the Bell', tip: 'A Glass Warden guards a Crock. Choose which cast to Quench.', spawns: [{ kind: 'cinderBrute', n: 1 }, { kind: 'glassWarden', n: 1 }] },
  tidepair: { id: 'tidepair', name: 'The Tide Pair', tip: 'Two Sluice Crawlers. Keep their rings apart from them.', spawns: [{ kind: 'sluiceCrawler', n: 2 }] },
  // 1.0 CP5 (design, docs/design/foundry-foes.md): the Foundry's own packs, from its five jobs (Kettle charger, Platter
  // shielder, Glass Warden caster, Sluice Crawler bomber, Ballast brute) and its twist, the Twin Jugs. No Kiln foe in them.
  twinsKettle: { id: 'twinsKettle', name: 'The Twin Jugs and a Kettle', tip: 'Break the Twin Jugs close together, or Quench the Rekindle. A red line is the Kettle about to charge: step to the side.', spawns: [{ kind: 'emberTwin', n: 2 }, { kind: 'ashbuck', n: 1 }] },
  glassKettle: { id: 'glassKettle', name: 'Glass Warden and Kettle', tip: 'Quench Mirror Ward, or your own hits hurt you. Step aside from the Kettle\'s lane.', spawns: [{ kind: 'glassWarden', n: 1 }, { kind: 'ashbuck', n: 1 }] },
  glassBallast: { id: 'glassBallast', name: 'Warden and the Ballast', tip: 'Quench Mirror Ward, or your own hits hurt you. Step back so the Ballast has to walk after you.', spawns: [{ kind: 'glassWarden', n: 1 }, { kind: 'ballast', n: 1 }] },
  platterKettles: { id: 'platterKettles', name: 'The Platter and its Kettles', tip: 'The Platter shields the Kettles behind it. Walk round it, and step aside when a Kettle shows its lane.', spawns: [{ kind: 'ashwall', n: 1 }, { kind: 'ashbuck', n: 2 }] },
  twinsGlass: { id: 'twinsGlass', name: 'The Twin Jugs and the Warden', tip: 'Two casts to Quench: Mirror Ward (your own hits hurt you) and the Rekindle. Break the Twin Jugs close together so there is only one.', spawns: [{ kind: 'emberTwin', n: 2 }, { kind: 'glassWarden', n: 1 }] },
  maelra: { id: 'maelra', name: 'Dowager Bellows', tip: 'Her armor builds up and softens your hits. Lead her over the steam vents: steam boils it off and heals you.', spawns: [{ kind: 'maelra', n: 1 }] },
  // Phase 16 U2: the Glarewell's new elite. Its answer is to put a pillar between you and it, while its Inkpots want you in the light.
  conch: { id: 'conch', name: 'The Conchblower', tip: 'Each blast of its conch brings the next Ebb sooner. Quench the blast, and be near a raft when the water turns.', spawns: [{ kind: 'conchblower', n: 1 }, { kind: 'shoalLurker', n: 2 }] },
  dimhorn: { id: 'dimhorn', name: 'The Dimhorn', tip: 'Out in the dark it winds its horn and calls the pack. Keep it inside your coal\'s light, where it can\'t sound it.', spawns: [{ kind: 'dimhorn', n: 1 }, { kind: 'snuffer', n: 2 }] },
  lampeye: { id: 'lampeye', name: 'The Lampeye', tip: 'While it can see you its gaze builds, and when it is full it sears you. Put a pillar between you and it to let the gaze fade, but pull the Inkpots into the light.', spawns: [{ kind: 'lampeye', n: 1 }, { kind: 'shade', n: 3 }] },
  shades: { id: 'shades', name: 'Inkpots in the Dark', tip: 'Inkpots barely feel hits in shadow. Pull them into the light.', spawns: [{ kind: 'shade', n: 4 }] },
  lensbearer: { id: 'lensbearer', name: 'The Lensbearer', tip: 'When it raises the lens, hide behind a pillar, or Quench the Glare.', spawns: [{ kind: 'lensbearer', n: 1 }, { kind: 'shade', n: 2 }] },
  brandkeeper: { id: 'brandkeeper', name: 'The Brandkeeper', tip: 'A Brand on you bursts: get clear of pillars and enemies first.', spawns: [{ kind: 'brandkeeper', n: 1 }, { kind: 'shade', n: 2 }] },
  lamps: { id: 'lamps', name: 'The Twin Lamps', tip: 'Never stand in the light between the lamps. Kill one to break it.', spawns: [{ kind: 'twinLamp', n: 2 }] },
  lensShades: { id: 'lensShades', name: 'Lensbearer and the Dark', tip: 'Hide from the Glare, but the shadows are full of Inkpots.', spawns: [{ kind: 'lensbearer', n: 1 }, { kind: 'shade', n: 4 }] },
  brandShades: { id: 'brandShades', name: 'Brand and Lens', tip: 'Brands crack pillars. Burst them in the open so you keep your cover.', spawns: [{ kind: 'brandkeeper', n: 1 }, { kind: 'lensbearer', n: 1 }] },
  // 1.0 CP5 (design, docs/design/glarewell-foes.md): the Glarewell's own packs, from its four jobs (Inkpot swarm,
  // Lensbearer caster, Brandkeeper bomber, Lampeye spitter) and its twist, the Twin Lamps. No other place's foe in them.
  lampsInk: { id: 'lampsInk', name: 'Lamps and Inkpots', tip: 'Never stand in the beam between the lamps: break one to end it. Pull the Inkpots into the light.', spawns: [{ kind: 'twinLamp', n: 2 }, { kind: 'shade', n: 2 }] },
  lampeyeBrand: { id: 'lampeyeBrand', name: 'The Lampeye and the Brand', tip: 'Put a pillar between you and the Lampeye, but burst a Brand out in the open, away from your cover.', spawns: [{ kind: 'lampeye', n: 1 }, { kind: 'brandkeeper', n: 1 }] },
  lensmother: { id: 'lensmother', name: 'The Glass Heir', tip: 'Hide from her Glare, burst Brands in the open, and save your pillars.', spawns: [{ kind: 'lensmother', n: 1 }] },
  worldShadow: { id: 'worldShadow', name: 'Shadow of the World Boss', tip: 'Bonus fight: 60 seconds to hurt it. Every hit counts triple toward the world boss.', spawns: [{ kind: 'worldShadow', n: 1 }] },
  // CP5 (docs/design/hammerdeep-foes.md): the Hammerdeep's own packs, two jobs each, only its own foes. They take the
  // places of warpack, wardens, glass, riftfall and glassSpitters/spitters (openers), anvilguard, bellwarden and
  // spitterBrute (named) and acolytes (hard), which the Ashvents and the Pressworks keep until their own passes.
  jarAndirons: { id: 'jarAndirons', name: 'The Banded Jar', tip: 'A Banded Jar and its Andirons. The tank takes the Jar; thin the Andirons first.', spawns: [{ kind: 'bandedJar', n: 1 }, { kind: 'andiron', n: 2 }] },
  jarsAndiron: { id: 'jarsAndiron', name: 'Two Banded Jars', tip: 'Two Jars that slam the floor. The tank holds them; everyone else stays out of the rings.', spawns: [{ kind: 'bandedJar', n: 2 }, { kind: 'andiron', n: 1 }] },
  solderJars: { id: 'solderJars', name: 'The Solder Pot', tip: 'A Solder Pot mends the Banded Jar. Break the Pot first.', spawns: [{ kind: 'bandedJar', n: 1 }, { kind: 'solderPot', n: 1 }] },
  scrapBin: { id: 'scrapBin', name: 'The Scrap Bin', tip: 'The Bin spills Filings until it breaks. Break the Bin first.', spawns: [{ kind: 'scrapBin', n: 1 }, { kind: 'andiron', n: 2 }] },
  binJar: { id: 'binJar', name: 'The Bin and the Jar', tip: 'The tank holds the Jar while the rest break the Scrap Bin.', spawns: [{ kind: 'scrapBin', n: 1 }, { kind: 'bandedJar', n: 1 }] },
  solderAndirons: { id: 'solderAndirons', name: 'Andirons and a Solder Pot', tip: 'The Solder Pot mends the Andirons\' leader. Break the Pot, then the pack.', spawns: [{ kind: 'andiron', n: 3 }, { kind: 'solderPot', n: 1 }] },
  anvilGuards: { id: 'anvilGuards', name: 'The Anvil Guard', tip: 'Two Anvil Guards at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'anvilGuard', n: 2 }] },
  guardJar: { id: 'guardJar', name: 'Anvil Guard and Banded Jar', tip: 'Quench the Anvil Guard\'s Ground Pound, and stay out of the Jar\'s slam.', spawns: [{ kind: 'anvilGuard', n: 1 }, { kind: 'bandedJar', n: 1 }] },
  guardAndirons: { id: 'guardAndirons', name: 'Anvil Guard and Andirons', tip: 'Quench the Ground Pound, and step aside when the Andirons run at you.', spawns: [{ kind: 'anvilGuard', n: 1 }, { kind: 'andiron', n: 3 }] },
  guardSolder: { id: 'guardSolder', name: 'The Anvil Guard and its Solder Pots', tip: 'Two Solder Pots mend the Anvil Guard. Break the Pots first.', spawns: [{ kind: 'anvilGuard', n: 1 }, { kind: 'solderPot', n: 2 }] },
  // Batch 5 step 1 (docs/design/ashvents-foes.md): the Ashvents' own packs, two jobs each, only its own foes (Clinker
  // charger, Chimney Pot spitter, Fire Screen and Firebox casters, Smoker bomber, the Split Pots twist). Nothing else uses them.
  screenClinkers: { id: 'screenClinkers', name: 'Fire Screen and Clinkers', tip: 'Quench the Screen\'s Mirror Ward, or your own hits hurt you. Step aside when a Clinker lunges.', spawns: [{ kind: 'fireScreen', n: 1 }, { kind: 'clinker', n: 2 }] },
  smokerClinkers: { id: 'smokerClinkers', name: 'The Smoker', tip: 'The Smoker drops a blue ring where you stand that heals foes inside. Step away so they follow you out before it bursts.', spawns: [{ kind: 'smoker', n: 1 }, { kind: 'clinker', n: 2 }] },
  chimneyClinkers: { id: 'chimneyClinkers', name: 'Chimney Pots', tip: 'Chimney Pots keep their distance and lob fire where you stand. Keep moving and run them down.', spawns: [{ kind: 'chimneyPot', n: 2 }, { kind: 'clinker', n: 2 }] },
  screenChimneys: { id: 'screenChimneys', name: 'Screen and Chimney Pots', tip: 'Quench Mirror Ward, or your own hits hurt you. Then run the Chimney Pots down through their lobs.', spawns: [{ kind: 'fireScreen', n: 1 }, { kind: 'chimneyPot', n: 2 }] },
  splitClinkers: { id: 'splitClinkers', name: 'The Split Pots', tip: 'Two halves of one pot: break them close together, or Quench the Rekindle.', spawns: [{ kind: 'splitPot', n: 2 }, { kind: 'clinker', n: 1 }] },
  smokerChimneys: { id: 'smokerChimneys', name: 'Smoker and Chimney Pots', tip: 'The Smoker\'s blue ring heals foes inside: lead them out of it, and keep moving through the lobs.', spawns: [{ kind: 'smoker', n: 1 }, { kind: 'chimneyPot', n: 2 }] },
  twoSmokers: { id: 'twoSmokers', name: 'Two Smokers', tip: 'Two Smokers. Their blue rings heal foes inside: lead them out.', spawns: [{ kind: 'smoker', n: 2 }] },
  twoFireboxes: { id: 'twoFireboxes', name: 'Two Fireboxes', tip: 'Two Fireboxes at once: one hero holds both while the rest Quench their Ground Pound.', spawns: [{ kind: 'firebox', n: 2 }] },
  fireboxChimneys: { id: 'fireboxChimneys', name: 'The Firebox and its Chimney Pots', tip: 'Quench the Ground Pound, and keep moving through the lobs.', spawns: [{ kind: 'firebox', n: 1 }, { kind: 'chimneyPot', n: 2 }] },
  splitScreen: { id: 'splitScreen', name: 'Split Pots and the Screen', tip: 'Two casts to Quench: Mirror Ward (your own hits hurt you) and the Rekindle. Break the Split Pots close together so there is only one.', spawns: [{ kind: 'splitPot', n: 2 }, { kind: 'fireScreen', n: 1 }] },
  fireboxScreen: { id: 'fireboxScreen', name: 'Firebox and Fire Screen', tip: 'Two casts: the Firebox\'s Ground Pound and the Screen\'s Mirror Ward. Choose which to Quench.', spawns: [{ kind: 'firebox', n: 1 }, { kind: 'fireScreen', n: 1 }] },
  // Batch 5 step 1 (docs/design/pressworks-foes.md): the Pressworks' own packs, two jobs each, only its own foes (Mallet
  // charger, Hand Press caster, Grease Pot mender, Press Weight brute, the Mould and its Blanks twist). Nothing else uses them.
  weightMallet: { id: 'weightMallet', name: 'Press Weight and Mallet', tip: 'Walk out of the Weight\'s red slam. A red line is the Mallet about to charge: step to the side.', spawns: [{ kind: 'pressWeight', n: 1 }, { kind: 'mallet', n: 1 }] },
  twoWeights: { id: 'twoWeights', name: 'Two Press Weights', tip: 'Two Weights that slam the floor. The tank holds them; step aside from the Mallet\'s lane.', spawns: [{ kind: 'pressWeight', n: 2 }, { kind: 'mallet', n: 1 }] },
  mouldMallet: { id: 'mouldMallet', name: 'The Mould', tip: 'The Mould stamps out Blanks until it breaks. Break the Mould first.', spawns: [{ kind: 'mould', n: 1 }, { kind: 'mallet', n: 1 }] },
  mouldWeight: { id: 'mouldWeight', name: 'The Mould and the Weight', tip: 'The tank holds the Weight while the rest break the Mould.', spawns: [{ kind: 'mould', n: 1 }, { kind: 'pressWeight', n: 1 }] },
  greaseWeight: { id: 'greaseWeight', name: 'The Grease Pot', tip: 'A Grease Pot mends the Press Weight. Break the Pot first.', spawns: [{ kind: 'pressWeight', n: 1 }, { kind: 'greasePot', n: 1 }] },
  malletsGrease: { id: 'malletsGrease', name: 'Mallets and a Grease Pot', tip: 'The Grease Pot mends the lead Mallet. Break the Pot, and step aside from their lanes.', spawns: [{ kind: 'mallet', n: 2 }, { kind: 'greasePot', n: 1 }] },
  twoPresses: { id: 'twoPresses', name: 'Two Hand Presses', tip: 'Two Hand Presses at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'handPress', n: 2 }] },
  pressAndWeight: { id: 'pressAndWeight', name: 'Hand Press and Weight', tip: 'Quench the Hand Press\'s Ground Pound, and stay out of the Weight\'s slam.', spawns: [{ kind: 'handPress', n: 1 }, { kind: 'pressWeight', n: 1 }] },
  pressMallet: { id: 'pressMallet', name: 'Hand Press and Mallet', tip: 'Quench the Ground Pound, and step aside when the Mallet shows its lane.', spawns: [{ kind: 'handPress', n: 1 }, { kind: 'mallet', n: 1 }] },
  pressGrease: { id: 'pressGrease', name: 'The Hand Press and its Grease Pots', tip: 'Two Grease Pots mend the Hand Press. Break the Pots first.', spawns: [{ kind: 'handPress', n: 1 }, { kind: 'greasePot', n: 2 }] },
  // Batch 5 step 2 (docs/design/raid-foes.md): the Crucible's (Grandmother Slag's pot: Dross charger, Skim Pot bomber, Stirrer caster, the Spill Pan and its Drips twist) own packs. Nothing else uses them.
  skimDross: { id: 'skimDross', name: 'Skim Pot and Dross', tip: 'The Skim Pot drops a blue ring where you stand that heals foes inside. Step away so they follow you out before it bursts.', spawns: [{ kind: 'skimPot', n: 1 }, { kind: 'dross', n: 2 }] },
  skimsDross: { id: 'skimsDross', name: 'Two Skim Pots', tip: 'Two Skim Pots. Their blue rings heal foes inside: lead them out before each bursts.', spawns: [{ kind: 'skimPot', n: 2 }, { kind: 'dross', n: 1 }] },
  spillDross: { id: 'spillDross', name: 'The Spill Pan', tip: 'The Spill Pan spills Drips until it breaks. Break the Pan first.', spawns: [{ kind: 'spillPan', n: 1 }, { kind: 'dross', n: 2 }] },
  spillSkim: { id: 'spillSkim', name: 'Spill Pan and Skim Pot', tip: 'Break the Spill Pan first. The Skim Pot\'s blue ring heals foes inside: lead them out.', spawns: [{ kind: 'spillPan', n: 1 }, { kind: 'skimPot', n: 1 }] },
  twoStirrers: { id: 'twoStirrers', name: 'Two Stirrers', tip: 'Two Stirrers at once: one hero holds both while the rest Quench their Ground Pound.', spawns: [{ kind: 'stirrer', n: 2 }] },
  stirrerSkim: { id: 'stirrerSkim', name: 'Stirrer and Skim Pot', tip: 'Quench the Stirrer\'s Ground Pound. The Skim Pot\'s blue ring heals foes inside: lead them out.', spawns: [{ kind: 'stirrer', n: 1 }, { kind: 'skimPot', n: 1 }] },
  stirrerDross: { id: 'stirrerDross', name: 'The Stirrer and its Dross', tip: 'Quench the Ground Pound, and step aside when the Dross lunges.', spawns: [{ kind: 'stirrer', n: 1 }, { kind: 'dross', n: 2 }] },
  // Batch 5 step 2 (docs/design/raid-foes.md): the Strongroom's (Uncle Glut's vault: Coal Scuttle brute, Tally Jar mender, Strong Jar caster, the Tithe Pots twist) own packs. Nothing else uses them.
  scuttleTally: { id: 'scuttleTally', name: 'The Tally Jar', tip: 'A Tally Jar mends the Coal Scuttle. Break the Jar first, and stay out of the Scuttle\'s slam.', spawns: [{ kind: 'coalScuttle', n: 1 }, { kind: 'tallyJar', n: 1 }] },
  scuttlesTally: { id: 'scuttlesTally', name: 'Two Scuttles and a Tally Jar', tip: 'The Tally Jar mends the lead Scuttle. Break the Jar first, and stay out of the slams.', spawns: [{ kind: 'coalScuttle', n: 2 }, { kind: 'tallyJar', n: 1 }] },
  titheScuttle: { id: 'titheScuttle', name: 'Tithe Pots and a Scuttle', tip: 'Two halves of one pot: break the Tithe Pots close together, or Quench the Rekindle. Stay out of the Scuttle\'s slam.', spawns: [{ kind: 'tithePot', n: 2 }, { kind: 'coalScuttle', n: 1 }] },
  titheTally: { id: 'titheTally', name: 'Tithe Pots and a Tally Jar', tip: 'The Tally Jar mends a Tithe Pot. Break the Jar, then both Pots close together.', spawns: [{ kind: 'tithePot', n: 2 }, { kind: 'tallyJar', n: 1 }] },
  twoStrongJars: { id: 'twoStrongJars', name: 'Two Strong Jars', tip: 'Two Strong Jars at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'strongJar', n: 2 }] },
  strongTallies: { id: 'strongTallies', name: 'The Strong Jar and its Tallies', tip: 'Two Tally Jars mend the Strong Jar. Break the Tally Jars first.', spawns: [{ kind: 'strongJar', n: 1 }, { kind: 'tallyJar', n: 2 }] },
  strongScuttle: { id: 'strongScuttle', name: 'Strong Jar and Coal Scuttle', tip: 'Quench the Strong Jar\'s Ground Pound, and stay out of the Scuttle\'s slam.', spawns: [{ kind: 'strongJar', n: 1 }, { kind: 'coalScuttle', n: 1 }] },
  // Batch 5 step 2 (docs/design/raid-foes.md): the Smeltery's (where the Colossus was fired: Billet charger, Tap Pot spitter, Platehand caster, the Flywheel and its Swarf twist) own packs. Nothing else uses them.
  tapBillet: { id: 'tapBillet', name: 'Tap Pots and a Billet', tip: 'Tap Pots lob fire where you stand: run them down. A red line is the Billet about to charge: step to the side.', spawns: [{ kind: 'tapPot', n: 2 }, { kind: 'billet', n: 1 }] },
  billetsTap: { id: 'billetsTap', name: 'Two Billets', tip: 'Two Billets charge down red lanes: step to the side, then run the Tap Pot down.', spawns: [{ kind: 'billet', n: 2 }, { kind: 'tapPot', n: 1 }] },
  flywheelBillet: { id: 'flywheelBillet', name: 'The Flywheel', tip: 'The Flywheel throws off Swarf until it breaks. Break it first, and step out of the Billet\'s lane.', spawns: [{ kind: 'flywheel', n: 1 }, { kind: 'billet', n: 1 }] },
  flywheelTaps: { id: 'flywheelTaps', name: 'Flywheel and Tap Pots', tip: 'Break the Flywheel first, and keep moving through the Tap Pots\' lobs.', spawns: [{ kind: 'flywheel', n: 1 }, { kind: 'tapPot', n: 2 }] },
  twoPlatehands: { id: 'twoPlatehands', name: 'Two Platehands', tip: 'Two Platehands at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'platehand', n: 2 }] },
  platehandTaps: { id: 'platehandTaps', name: 'The Platehand and its Tap Pots', tip: 'Quench the Ground Pound, and keep moving through the lobs.', spawns: [{ kind: 'platehand', n: 1 }, { kind: 'tapPot', n: 2 }] },
  platehandBillet: { id: 'platehandBillet', name: 'Platehand and Billet', tip: 'Quench the Ground Pound, and step aside when the Billet shows its lane.', spawns: [{ kind: 'platehand', n: 1 }, { kind: 'billet', n: 1 }] },
  // Batch 5 step 2 (docs/design/raid-foes.md): the Flue's (the Furnace Regent's chimney: Soot Brush charger, Crier and Beadle casters, the Dampers twist) own packs. Nothing else uses them.
  crierBrushes: { id: 'crierBrushes', name: 'Crier and Soot Brushes', tip: 'Quench the Crier\'s Mirror Ward, or your own hits hurt you. Step aside when a Brush lunges.', spawns: [{ kind: 'crier', n: 1 }, { kind: 'sootBrush', n: 2 }] },
  brushesCrier: { id: 'brushesCrier', name: 'The Crier\'s Brushes', tip: 'Three Soot Brushes lunge down red lines while the Crier calls Mirror Ward. Step aside, then Quench the Ward.', spawns: [{ kind: 'crier', n: 1 }, { kind: 'sootBrush', n: 3 }] },
  dampersBrush: { id: 'dampersBrush', name: 'The Dampers', tip: 'Two halves of one damper: break them close together, or Quench the Rekindle. Step aside when the Brush lunges.', spawns: [{ kind: 'damper', n: 2 }, { kind: 'sootBrush', n: 1 }] },
  dampersBrushes: { id: 'dampersBrushes', name: 'Dampers and Brushes', tip: 'Thin the Brushes, then break both Dampers close together, or Quench the Rekindle.', spawns: [{ kind: 'damper', n: 2 }, { kind: 'sootBrush', n: 2 }] },
  twoBeadles: { id: 'twoBeadles', name: 'Two Beadles', tip: 'Two Beadles at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'beadle', n: 2 }] },
  beadleCrier: { id: 'beadleCrier', name: 'Beadle and Crier', tip: 'A Crier guards a Beadle. Choose which cast to Quench.', spawns: [{ kind: 'beadle', n: 1 }, { kind: 'crier', n: 1 }] },
  beadleBrushes: { id: 'beadleBrushes', name: 'The Beadle and its Brushes', tip: 'Quench the Ground Pound, and step aside when the Brushes lunge.', spawns: [{ kind: 'beadle', n: 1 }, { kind: 'sootBrush', n: 2 }] },
  anvilguard: { id: 'anvilguard', name: 'The Anvil Guard', tip: 'Two Crocks at once: one hero holds both while the rest Quench.', spawns: [{ kind: 'cinderBrute', n: 2 }] },
  ondrel: { id: 'ondrel', name: 'The Iron Uncle', tip: 'Tank holds Anvilfall, everyone else stays behind it, healer clears Slag Grip.', spawns: [{ kind: 'ondrel', n: 1 }] },
  ysmeret: { id: 'ysmeret', name: 'Cousin Fork', tip: 'Someone in each gold vent, spread out when Embers mark you, tank takes Bellow Slam.', spawns: [{ kind: 'ysmeret', n: 1 }] },
  rimepack: { id: 'rimepack', name: 'The Rime Pack', tip: 'Five hounds out of the dark. Every kill feeds your coal.', spawns: [{ kind: 'rimehound', n: 5 }] },
  snuffers: { id: 'snuffers', name: 'Snuffers in the Dark', tip: 'Snuffers drink your light. Kill them before they touch you.', spawns: [{ kind: 'snuffer', n: 2 }, { kind: 'rimehound', n: 2 }] },
  frostwardens: { id: 'frostwardens', name: 'The Frost Jars', tip: 'Cold clay shrugs off hits. Fight them inside your coal\'s light to crack them.', spawns: [{ kind: 'frostWarden', n: 2 }] },
  weaver: { id: 'weaver', name: 'The Hoarfrost Weaver', tip: 'Step out of Frost Lace, or Quench it, or the cold gets in.', spawns: [{ kind: 'hoarfrostWeaver', n: 1 }, { kind: 'rimehound', n: 3 }] },
  weaverWardens: { id: 'weaverWardens', name: 'Weaver and Jar', tip: 'Quench the Lace while you warm the Jar.', spawns: [{ kind: 'hoarfrostWeaver', n: 1 }, { kind: 'frostWarden', n: 1 }, { kind: 'snuffer', n: 1 }] },
  // The Wrackline: get on a raft before the Ebb, or it drags you to the drain.
  lurkers: { id: 'lurkers', name: 'Shoal Lurkers', tip: "When the water pulls it hurts you: get on a raft. Lurkers swim and can't climb on, so stand in its middle.", spawns: [{ kind: 'shoalLurker', n: 3 }, { kind: 'cinderhound', n: 2 }] },
  haulers: { id: 'haulers', name: 'The Barge Hauler', tip: 'Quench its Haul, or it yanks you off your raft.', spawns: [{ kind: 'bargeHauler', n: 1 }, { kind: 'shoalLurker', n: 2 }] },
  wardenShoal: { id: 'wardenShoal', name: 'Bollards in the Shoals', tip: 'Let the water take the Bollards: the drain wears them down while you wait on a raft.', spawns: [{ kind: 'bollard', n: 2 }, { kind: 'shoalLurker', n: 3 }] },
  twoHaulers: { id: 'twoHaulers', name: 'Two Haulers', tip: 'They take turns to Haul. Save a Quench for each.', spawns: [{ kind: 'bargeHauler', n: 2 }] },
  haulerWarden: { id: 'haulerWarden', name: 'Hauler and Bollard', tip: 'Quench the Haul, or it yanks you off your raft and into the Bollard\'s reach.', spawns: [{ kind: 'bargeHauler', n: 1 }, { kind: 'bollard', n: 1 }, { kind: 'shoalLurker', n: 2 }] },
  regent: { id: 'regent', name: 'The Furnace Regent', tip: 'Its Decree burns whoever holds it: walk it to an ally to pass it on before it bursts. You can\'t take it back for a while. It never lands on the tank, but the tank can take one.', spawns: [{ kind: 'regent', n: 1 }] },
  colossus: { id: 'colossus', name: 'The Colossus', tip: 'His front is plated: the tank holds it, everyone else hits his back. Step out of the Slag Sweep. When he Wheels, he turns on whoever hurt him most.', spawns: [{ kind: 'colossus', n: 1 }] },
  vorhulm: { id: 'vorhulm', name: 'Uncle Glut', tip: 'Interrupt his Gorge. When he swallows an ally, break the Craw at his side. In the end, grab the spilled embers before he does.', spawns: [{ kind: 'vorhulm', n: 1 }] },
  oskel: { id: 'oskel', name: 'Cousin Stamp', tip: 'Take turns under the Downstroke: a Pressed hero must stay out. Dodge the Rivets, tank takes the Stamp.', spawns: [{ kind: 'oskel', n: 1 }] },
  hessa: { id: 'hessa', name: 'Aunt Ebb', tip: 'She holds the drain, and the water hurts you when it pulls. Stand on a raft then, and hit her between pulls.', spawns: [{ kind: 'hessa', n: 1 }] },
  nhevra: { id: 'nhevra', name: 'The Banked Queen', tip: 'Quench her Snuff, kill the Snuffers, and keep your coal bright for the Long Night.', spawns: [{ kind: 'nhevra', n: 1 }] },
  grandmotherSlag: { id: 'grandmotherSlag', name: 'Grandmother Slag', tip: 'Heal the Ladle burn off the tank, dodge the molten lanes, then fill the vents and spread for the Cinder Marks.', spawns: [{ kind: 'grandmotherSlag', n: 1 }] },
  kilnMother: { id: 'kilnMother', name: 'The Kiln Mother', tip: 'Stand at her side, out of her Swipe, and stamp her eggs.', spawns: [{ kind: 'kilnMother', n: 1 }] },
};
/** V8: Nhevra's intro when this run's version brings the Emberdrift from phase 2. */
export const CREEPING_RIME_TIP = 'Quench her Snuff and kill the Snuffers. A patch of rime creeps after you and smothers your coal: keep moving and lead it away.';
export const EMBERDRIFT_TIP = 'Quench her Snuff and kill the Snuffers. The cold eats your coal fast, but embers fall: walk over them to keep your coal bright for the Long Night.';
/** V8: the Lensmother's intro when this run's version brings Glintfall from phase 2. */
export const CARRIED_LIGHT_TIP = 'She carries the light herself: when a Glare starts, put a pillar between you and her.';
export const GLINTFALL_TIP = 'Hide from her Glare behind a pillar. Her Glintfall drops light on every pillar: step off your cover until it lands.';
/** V8: Maelra's intro when this run's version brings the Sluicetide from phase 2. */
export const SLUICETIDE_TIP = 'Lead her over the steam vents: steam boils off her armor and heals you. The water runs across the room and pushes you: lean into it, and watch for it to turn.';
/** Phase 12 W2: Ysmeret's intro when this run's Twin Vents wander. */
/** Phase 15 Y3: Ysmeret's intro when this run's version rolls her vents round her one at a time. */
export const ROLLING_TIP = 'Her vents open one at a time, three in a row, each further round her than the last: spread round her so someone is always near the next. Never stand together when the Embers mark you.';
export const WANDER_TIP = 'Two of you stand in her vents, and they drift round her as they fuse: walk with them. Never stand together when the Embers mark you.';
/** Phase 12 W2: Oskel's intro when this run's version brings Die Cut instead of Rivets. */
/** Phase 15 Y3: Oskel's intro when this run's version runs Punch Lines out from him. */
export const PUNCH_TIP = 'Take turns under his Downstroke. His Punch Line runs three rows of punches out from his feet: step off the line, or cross it right behind a punch.';
export const DIECUT_TIP = 'Take turns under his Downstroke. His Die Cut stamps half the floor: get to the other side, toward the plate.';
/** Phase 12 W2: Ondrel's intro when this run's version brings Ironload instead of the Choir of Iron. */
export const IRONLOAD_TIP = 'The tank holds his Anvilfall. His Ironload marks one of you: everyone gather on them before it lands, and share the weight.';
/** Phase 15 Y3: Ondrel's intro when this run's version throws the Homeward Hammer instead of the Choir of Iron. */
export const HOMEWARD_TIP = 'The tank holds his Anvilfall. He throws his hammer at whoever stands farthest away: step out of where it lands, then off the straight line back to his hand.';
/** Phase 12 W1: Hessa's intro when this run's version turns the Ebb around (the Outsurge) from phase 2. */
export const WHIRL_TIP = 'She holds the drain. Hit her between pulls, and keep a raft afloat. The water swirls round the drain and carries you with it: it turns the other way each time, so watch which way and wade across it to a raft.';
export const OUTSURGE_TIP = 'She holds the drain. Hit her between pulls, and keep a raft afloat. The water runs the wrong way and throws you out to the rim: the rim burns, so stay on a raft.';
/** Phase 12 W3: Grandmother Slag's intro when this run's version brings the Brimming (cooling islands) instead of the Pour's lanes. */
/** Phase 15 Y3: Grandmother Slag's intro when this run's version floods the pit in from the rim (the Overflow). */
export const OVERFLOW_TIP = 'Heal the Ladle burn off the tank. Later the pit overflows from the rim: when it rises, gather in close to her until it ebbs. Then fill the vents and spread for the Cinder Marks.';
export const BRIMMING_TIP = 'Heal the Ladle burn off the tank. Later the pit fills: stand on the cooling islands and move before they sink. Then fill the vents and spread for the Cinder Marks.';
/** Phase 12 W3: Old Vorhulm's intro when this run's version lays Banked Coals instead of spilling embers. */
/** Phase 15 Y3: Old Vorhulm's intro when this run's version breathes the raid in (Inhale) in place of Ember Feast. */
export const INHALE_TIP = 'Interrupt his Gorge. When he swallows an ally, break the Craw at his side. In the end he breathes you in: when he Inhales, walk away from his mouth until he stops.';
export const BANKED_TIP = 'Interrupt his Gorge. When he swallows an ally, break the Craw at his side. In the end, stand on each hot coal as it lands, or he eats it.';
/** Phase 12 W3: the Cinder Colossus's intro when this run's version shifts his plate instead of Wheeling. */
/** Phase 15 Y3: the Cinder Colossus's intro when this run's version grinds round (Millstone). */
export const MILLSTONE_TIP = 'His front is plated: the tank holds it, everyone else hits his back. Step out of the Slag Sweep. When he grinds round, slag pours off him everywhere but his open back: walk round the way he turns to stay behind him, or step well clear.';
export const PLATE_SHIFT_TIP = 'His front is plated: the tank holds it, everyone else hits his back. Step out of the Slag Sweep. When his plate shifts, it moves to whoever hurt him most: find his open back again.';
/** Phase 12 W3: the Furnace Regent's intro when this run's version calls a Summons with the Ash Fall. */
/** Phase 15 Y3: the Furnace Regent's intro when this run's version demands a Tithe. */
export const TITHE_TIP = 'Its Decree burns whoever holds it: walk it to an ally to pass it on before it bursts. Later, when he demands a Tithe, at least two of you stand in the gold circle to share it, or everyone pays.';
export const COURT_TIP = 'Its Decree burns whoever holds it: walk it to an ally to pass it on before it bursts. Later, when he calls a Summons, step out of the ash and come close to him before it lands.';
/** V3: the Kiln Mother's intro when this run's version breathes in (Kiln Draw) from phase 2. */
export const KILN_DRAW_TIP = 'Stand at her side. When she breathes in, get behind her: the fire comes out her front.';
/** Phase 15 Y3: the Kiln Mother's intro when this run's version pours Turning Fire from phase 2. */
export const SEALED_VENTS_TIP = 'Only one vent steams: lead her over it to boil off her armor, and watch for the steam to move.';
export const TURNING_FIRE_TIP = 'Stand at her side. She pours fire round herself, cone after cone: follow it round.';
/**
 * V3 (variety, 12 Dec 2026): the remade Kiln Mother's version, named on her boss frame and her entry banner. The first
 * word is her version, the rest says what to do (plain words, a kid reads one line).
 */
export const KILN_VERSION: Record<string, { name: string; does: string }> = {
  cataclysm: { name: 'Brooding', does: 'stamp her eggs' },
  draw: { name: 'Breathing', does: 'get behind her' },
  turning: { name: 'Turning', does: 'follow the fire round' },
};
/**
 * Batch 3 step 4 (variety, 14 Dec 2026): every version-rolling boss of the first three places, named on the boss frame
 * and the entry banner the same way. The Dowager Bellows' and the Glass Heir's versions show from phase 1
 * (STAGE1_VERSIONS in sim/world.ts). `base` is the version whose tip is the boss's own tip.
 */
export const BOSS_VERSION: Record<string, { base: string; v: Record<string, { name: string; does: string }> }> = {
  kilnMother: { base: 'cataclysm', v: KILN_VERSION },
  maelra: {
    base: 'water',
    v: {
      water: { name: 'Rising', does: 'lead her over the vents' },
      tide: { name: 'Flowing', does: 'lean into the tide' },
      seal: { name: 'Sealed', does: 'lead her to the steam' },
    },
  },
  lensmother: {
    base: 'brand',
    v: {
      brand: { name: 'Branding', does: 'burst in the open' },
      glint: { name: 'Glinting', does: 'step off your pillar' },
      walk: { name: 'Carrying', does: 'hide from her light' },
    },
  },
  // Batch 4 step 3 (design, 15 Dec 2026): the last three places' bosses, named the same way (names for Steve's veto).
  // The Banked Queen's and Aunt Ebb's versions show from phase 1 (STAGE1_VERSIONS); the Iron Uncle's is his first Choir.
  nhevra: {
    base: 'ice',
    v: {
      ice: { name: 'Cracking', does: 'keep off the open water' },
      drift: { name: 'Drifting', does: 'grab the falling embers' },
      rime: { name: 'Creeping', does: 'keep ahead of the frost' },
    },
  },
  hessa: {
    base: 'riptide',
    v: {
      riptide: { name: 'Racing', does: 'keep up with the rafts' },
      outsurge: { name: 'Surging', does: 'stay off the edge' },
      whirl: { name: 'Whirling', does: 'walk out of the swirl' },
    },
  },
  ondrel: {
    base: 'choir',
    v: {
      choir: { name: 'Ringing', does: 'heal through the ring' },
      load: { name: 'Heavy', does: 'stand with the marked one' },
      home: { name: 'Homeward', does: 'step off its way back' },
    },
  },
};
/**
 * Batch 4 step 3: the entry banner says "version" outright ("Dowager Bellows · Rising version"), because the 14 Dec
 * casual tester didn't read the bare word as one.
 */
export const versionTitle = (bossName: string, ver: { name: string }): string => `${bossName} · ${ver.name} version`;
/**
 * Batch 16 step 5q (small phone, 20 Dec: "Cracking version" was a name she couldn't place; the short banner drops the
 * boss's name): the short title reads like the Omens' "Foe trick: Warded" beside it, "Trick: Cracking" (no longer than "Cracking version", so it fits at 320).
 */
export const bossTrickTitle = (ver: { name: string }): string => `Trick: ${ver.name}`;
/** This boss's named version, or undefined (the Kiln Mother's only in her remade fight, `kmStage` > 0). */
export const bossVersion = (kind: string, variant: string, kmStage: number): { name: string; does: string } | undefined =>
  kind === 'kilnMother' && !kmStage ? undefined : BOSS_VERSION[kind]?.v[variant];


export type DungeonId = 'kiln' | 'foundry' | 'glarewell' | 'hammerdeep' | 'ashvents' | 'coldmarrow' | 'crucible' | 'wrackline' | 'pressworks' | 'hoard' | 'smeltery' | 'flue';

export interface DungeonDef {
  id: DungeonId;
  name: string;
  boss: EncounterId;
  openers: EncounterId[];
  named: EncounterId[];
  hard: EncounterId[];
  /** Highest tier unlocked (hero.maxTier) needed to enter. */
  unlockTier: number;
  /**
   * The tier this place was tuned to open at, when it now opens sooner (variety step 1, 12 Dec 2026: the Foundry opens
   * at tier 2 but its foes were tuned for tier 4). Tier growth goes full up to here and half above (sim/content/tiergrowth.ts),
   * so moving the door doesn't soften its later tiers. Absent: the unlock tier.
   */
  tunedTier?: number;
  /**
   * Not drawn on the Delve sheet until the hero's top tier reaches this (docs/design/unlock-curve.md: "The Hammerdeep,
   * shown from tier 7"). First hour (batch 3 step 8, 14 Dec 2026): since the Coldmarrow moved to tier 4 (#1186), tier 4
   * showed the Coldmarrow, the Hammerdeep and Dares at once. Absent: shown from the start (locked or open).
   */
  showTier?: number;
  /**
   * Batch 4 fix step 6c (15 Dec 2026): the hero level this place also needs, on top of its unlock tier. Tiers run out
   * at about hour 3 (tier 15 is the top), so the later group places open by level, about one every 30 minutes through
   * hours 2-5 (the whole table: docs/design/roadmap.md, batch 4 step 6c). The unlock tier still sets its tuning. Absent: no level.
   */
  openLevel?: number;
  /** Shown in the hub. */
  blurb: string;
  /**
   * 'solo': any party, 1 to 4 heroes, any classes. 'group': a party of at least
   * `minParty`, built around a tank and a healer (recommended, not enforced).
   */
  style: 'solo' | 'group';
  minParty: number;
  /** C3: a raid. Its route is two openers and a named fight, then the boss, with no hard fight and no shadow fight after. */
  raid?: boolean;
  /**
   * W3: a raid's world boss, by its name on the server's rotation. Hits on the raid boss count
   * triple toward the world boss only while this boss is the live one (raidCountsTriple).
   */
  worldBoss?: string;
}

export const DUNGEONS: Record<DungeonId, DungeonDef> = {
  kiln: {
    id: 'kiln', name: 'The Kiln Depths', boss: 'kilnMother', unlockTier: 1,
    // 1.0 CP3 (docs/design/kiln-foes.md): five jobs and one twist, in packs no other place uses. The Ashbuck (a second
    // charger) and the Ashwall (the shielder, now the Foundry's) left the Kiln.
    openers: ['houndSpout', 'urnHounds', 'urnSpouts', 'crackHounds', 'crackUrn'], named: ['brute', 'ashmaw', 'spitterBrute', 'crockHounds'], hard: ['acolytes', 'ashmaw'],
    blurb: 'Dodge, interrupt and soak your way to the Kiln Mother.', style: 'solo', minParty: 1,
  },
  foundry: {
    id: 'foundry', name: 'The Drowned Foundry', boss: 'maelra', unlockTier: 2, tunedTier: 4,
    // Variety step 1 (12 Dec 2026, Steve's playtest: "unlock different levels sooner than tier 4"): open after the first
    // Kiln win, so a second place, boss and foe family come in the first hour. FOUNDRY_BOSS_HP covers tiers 2-3.
    // 1.0 CP5 (docs/design/foundry-foes.md): five jobs and one twist, in packs of two jobs no other place uses. The Kiln's
    // Hounds, Spouts, Crock and Censer left the Foundry.
    openers: ['twinsKettle', 'glassKettle', 'crawlerCharge', 'ashwall', 'ballast'], named: ['glassBallast', 'tidepair', 'platterKettles'], hard: ['twinsGlass', 'tidepair'],
    blurb: 'Mirrors, twins and rising water. Lead Dowager Bellows through the steam.', style: 'solo', minParty: 1,
  },
  glarewell: {
    id: 'glarewell', name: 'The Glarewell', boss: 'lensmother', unlockTier: 3, tunedTier: 7,
    // Variety step 2 (12 Dec 2026, Steve's playtest): the next places open sooner too, Glarewell 7 -> 4, Coldmarrow
    // 10 -> 6, Wrackline 13 -> 9. tunedTier keeps their numbers at the old door and above; *_EARLY_HP covers the new low tiers.
    // Unlock sooner (14 Dec 2026, Steve: "Levels should unlock faster"): one new place per tier won, Glarewell 3,
    // Coldmarrow 4, Wrackline 5, so all five solo places are open after five wins. EARLY_BOSS_HP covers the new tiers.
    // 1.0 CP5 (docs/design/glarewell-foes.md): four jobs and one twist, in packs of two jobs no other place uses. The
    // Kiln's Spouts and Wall Crack and the Foundry's Kettle left the Glarewell; it keeps no charger (its Inkpots lunge).
    openers: ['lensbearer', 'brandkeeper', 'lampeye', 'lampsInk', 'lampeyeBrand'], named: ['lampeyeBrand', 'lamps', 'brandShades'], hard: ['lensShades', 'lamps'],
    blurb: 'A sunken observatory. Hide behind pillars from the Glare; burst Brands in the open.', style: 'solo', minParty: 1,
  },
  coldmarrow: {
    id: 'coldmarrow', name: 'The Coldmarrow', boss: 'nhevra', unlockTier: 4, tunedTier: 10,
    // 1.0 CP5 (docs/design/coldmarrow-foes.md): four jobs and one twist (the Dimhorn), in packs of two jobs no other place
    // uses. The one-job packs (rimepack, frostwardens) left its lists; snuffers is a hard fight only.
    openers: ['snufferPack', 'wardenPack', 'weaverSnuffers', 'dimhorn', 'jarSnuffers'], named: ['weaver', 'wardenPack', 'twoWeavers'], hard: ['weaverWardens', 'snuffers'],
    blurb: 'The deep under the Kiln, where the fires went out. Keep your Hearthcoal alive: it is the only warmth down here.', style: 'solo', minParty: 1,
  },
  wrackline: {
    id: 'wrackline', name: 'The Wrackline', boss: 'hessa', unlockTier: 5, tunedTier: 13,
    // 1.0 CP5 (docs/design/wrackline-foes.md): four jobs and one twist (the Conchblower), in packs of two jobs no other
    // place uses. lurkers (Hounds), quayCharge (Kettles) and shoalRift (Wall Crack) left its lists.
    openers: ['haulers', 'wardenShoal', 'quaySpitters', 'conch', 'bollardPots'], named: ['twoHaulers', 'wardenShoal', 'haulerSpitters'], hard: ['haulerWarden', 'twoHaulers'],
    blurb: 'A wrecked quay where the Ebb drags everything to the drain. Ride the rafts when the water pulls.', style: 'solo', minParty: 1,
  },
  hammerdeep: {
    id: 'hammerdeep', name: 'The Hammerdeep', boss: 'ondrel', unlockTier: 4, showTier: 7,
    openers: ['jarAndirons', 'jarsAndiron', 'solderJars', 'scrapBin', 'binJar', 'solderAndirons'], named: ['anvilGuards', 'guardJar', 'guardAndirons'], hard: ['guardSolder', 'anvilGuards'],
    blurb: 'A group dungeon. A tank holds the Iron Uncle\'s Anvilfall, a healer keeps the party standing.', style: 'group', minParty: 2,
  },
  ashvents: {
    id: 'ashvents', name: 'The Ashvents', boss: 'ysmeret', unlockTier: 7, openLevel: 9,
    // Batch 5 step 1 (docs/design/ashvents-foes.md): its own foes, in packs of two jobs no other place uses (was the old
    // shared glass/crawlers/warpack/riftfall/glassSpitters/spitters lists).
    openers: ['screenClinkers', 'smokerClinkers', 'chimneyClinkers', 'screenChimneys', 'splitClinkers', 'smokerChimneys'], named: ['twoFireboxes', 'twoSmokers', 'fireboxChimneys'], hard: ['fireboxScreen', 'splitScreen'],
    blurb: 'A group dungeon. Split up to cover both of Cousin Fork\'s vents, and never stand together when the Embers mark you.', style: 'group', minParty: 2,
  },
  pressworks: {
    id: 'pressworks', name: 'The Pressworks', boss: 'oskel', unlockTier: 10, openLevel: 12,
    // Batch 5 step 1 (docs/design/pressworks-foes.md): its own foes, in packs of two jobs no other place uses.
    openers: ['weightMallet', 'twoWeights', 'mouldMallet', 'mouldWeight', 'greaseWeight', 'malletsGrease'], named: ['twoPresses', 'pressAndWeight', 'pressMallet'], hard: ['pressGrease', 'twoPresses'],
    blurb: 'A group dungeon. Cousin Stamp\'s Downstroke needs a hero under it every time, and nobody can take two in a row: take turns.', style: 'group', minParty: 2,
  },
  crucible: {
    id: 'crucible', name: 'The Crucible', boss: 'grandmotherSlag', unlockTier: 8, openLevel: 15,
    // Batch 5 step 2 (docs/design/raid-foes.md): its own foes, three jobs and a twist, in packs no other place uses.
    openers: ['skimDross', 'skimsDross', 'spillDross', 'spillSkim'], named: ['twoStirrers', 'stirrerSkim', 'stirrerDross'], hard: [],
    blurb: 'The raid. Four heroes face Grandmother Slag herself, and while she is the live world boss, every hit on her counts triple toward it.', style: 'group', minParty: 4, raid: true,
    worldBoss: 'Grandmother Slag',
  },
  hoard: {
    id: 'hoard', name: 'The Strongroom', boss: 'vorhulm', unlockTier: 9, openLevel: 16,
    // Batch 5 step 2 (docs/design/raid-foes.md): its own foes, three jobs and a twist, in packs no other place uses.
    openers: ['scuttleTally', 'scuttlesTally', 'titheScuttle', 'titheTally'], named: ['twoStrongJars', 'strongTallies', 'strongScuttle'], hard: [],
    blurb: 'The second raid. Four heroes face Uncle Glut in his Strongroom. When he swallows one of you, the rest break the Craw to get them out. While he is the live world boss, every hit on him counts triple toward it.', style: 'group', minParty: 4, raid: true,
    worldBoss: 'Old Vorhulm',
  },
  smeltery: {
    id: 'smeltery', name: 'The Smeltery', boss: 'colossus', unlockTier: 10, openLevel: 17,
    // Batch 5 step 2 (docs/design/raid-foes.md): its own foes, three jobs and a twist, in packs no other place uses.
    openers: ['tapBillet', 'billetsTap', 'flywheelBillet', 'flywheelTaps'], named: ['twoPlatehands', 'platehandTaps', 'platehandBillet'], hard: [],
    blurb: 'The third raid. Four heroes face the Colossus. His front is plated, so the tank holds it and the rest work his back. While he is the live world boss, every hit on him counts triple toward it.', style: 'group', minParty: 4, raid: true,
    worldBoss: 'The Cinder Colossus',
  },
  flue: {
    id: 'flue', name: 'The Flue', boss: 'regent', unlockTier: 11, openLevel: 18,
    // Batch 5 step 2 (docs/design/raid-foes.md): its own foes, three jobs and a twist, in packs no other place uses.
    openers: ['crierBrushes', 'brushesCrier', 'dampersBrush', 'dampersBrushes'], named: ['twoBeadles', 'beadleCrier', 'beadleBrushes'], hard: [],
    blurb: 'The fourth raid. Four heroes face the Furnace Regent. Its Decree burns whoever holds it, so pass it on before it bursts. While it is the live world boss, every hit on it counts triple toward it.', style: 'group', minParty: 4, raid: true,
    worldBoss: 'The Furnace Regent',
  },
};

/** Solo-friendly dungeons, in the order the daily bounty draws from (unchanged by group dungeons). */
export const SOLO_DUNGEON_IDS = (Object.keys(DUNGEONS) as DungeonId[]).filter((id) => DUNGEONS[id].style === 'solo');
/**
 * The dungeons the daily bounty draws from, in its fixed order. Kept explicit so a
 * new dungeon doesn't reshuffle every past and future day's bounty.
 */
export const BOUNTY_DUNGEON_IDS: DungeonId[] = ['kiln', 'foundry', 'glarewell'];
/**
 * The dungeons weekly quests draw from, in their fixed order. Kept explicit for the
 * same reason: the Wrackline (added mid-week) must not reshuffle this week's quests.
 */
export const WEEKLY_DUNGEON_IDS: DungeonId[] = ['kiln', 'foundry', 'glarewell', 'coldmarrow'];

/** Party roles, from the classes' roles. A Slagbinder's comes from its stance: Anvil tanks, Bellows deals damage. */
export type PartyRole = 'tank' | 'healer' | 'damage';
export function roleOf(cls: string, stance?: string): PartyRole {
  // The gunner (SLAG_GUNNER) has no Anvil stance: a saved 'anvil' no longer makes it a tank.
  if (cls === 'slagbinder') return stance === 'anvil' && !SLAG_GUNNER ? 'tank' : 'damage';
  return cls === 'bulwark' ? 'tank' : cls === 'lumen' ? 'healer' : 'damage';
}

/** Why a party can't enter this dungeon, or '' if it can. */
export function partyBlocker(d: DungeonId, partySize: number): string {
  const def = DUNGEONS[d];
  return partySize < def.minParty ? `Needs a party of ${def.minParty} or more` : '';
}

/** The delve-setup label: who the dungeon is built for, and what this party lacks. */
export function partyLabel(d: DungeonId, party: (string | { cls: string; stance?: string })[]): { label: string; missing: PartyRole[] } {
  if (DUNGEONS[d].style === 'solo') return { label: 'Solo friendly · any party', missing: [] };
  // A Slagbinder's role comes from its stance, so an Anvil Slagbinder fills the tank slot.
  const roles = party.map((m) => (typeof m === 'string' ? roleOf(m) : roleOf(m.cls, m.stance)));
  const missing = (['tank', 'healer'] as PartyRole[]).filter((r) => !roles.includes(r));
  // Raids always take four heroes (botfill.ts); a tank and healer are still advice, not a lock.
  return { label: DUNGEONS[d].raid ? 'Raid · 4 heroes · bring a tank + healer' : 'Group · tank + healer recommended', missing };
}

export const DUNGEON_IDS = Object.keys(DUNGEONS) as DungeonId[];

/** A fork between fights: walk into one of two gates. */
export type GateKind = 'steady' | 'named' | 'shrine';

export interface GateOffer {
  kind: GateKind;
  encounter: EncounterId;
}

/**
 * The fork offered before fight `index` (1 to 3): the planned fight, or a
 * harder named fight with better loot, or sometimes a shrine. Returns null
 * where there's no fork (the first fight and the boss).
 */
export function rollFork(
  route: EncounterId[], index: number, pick: (n: number) => number, chance: (p: number) => boolean, dungeon: DungeonId = 'kiln',
): [GateOffer, GateOffer] | null {
  const { named: NAMED, hard: HARD } = DUNGEONS[dungeon];
  if (index < 1 || index > 3 || index >= route.length - 1) return null;
  const steady: GateOffer = { kind: 'steady', encounter: route[index] };
  const used = new Set(route);
  const harder: EncounterId[] = (index === 1 ? NAMED : [...HARD, ...NAMED]).filter((e) => !used.has(e));
  if (!harder.length || chance(0.3)) return [steady, { kind: 'shrine', encounter: 'shrine' }];
  return [steady, { kind: 'named', encounter: harder[pick(harder.length)] }];
}

/**
 * Variety step V5, "Visitors" (12 Dec 2026, Steve's son's playtest: "same enemies every time"): each delve one pair of
 * foes from a neighbouring place walks into one of the run's trash rooms (A or B), so the foes change from run to run
 * even in a place whose own packs you know. Picked from the map seed (not the run's rng, so every other roll stays the
 * same). The room's banner names them (visitorLine: "Visitors from the Drowned Foundry: 2 Kettles."). Only foes whose move works in any room visit: no
 * Inkpots (they need the Glarewell's shadow) and no Coldmarrow or Wrackline foes (they lean on its coal and water).
 */
export type VisitorId = 'kettles' | 'twinJugs' | 'andirons' | 'spouts' | 'hounds';
/** `knows`: foe kinds whose fight tip already teaches this visitor's move. A room with one of them skips the visitor's tip (it said the same). */
/** `short`: the tip in a few words for a short phone's one-line banner (13 Dec). */
export interface VisitorDef { id: VisitorId; from: DungeonId; kind: EnemyKind; n: number; name: string; tip: string; short: string; knows: EnemyKind[] }
export const VISITORS: Record<VisitorId, VisitorDef> = {
  kettles: { id: 'kettles', from: 'foundry', kind: 'ashbuck', n: 2, name: 'Kettles', tip: 'A Kettle shows its lane, then charges: step to the side.', short: 'step out of their lanes.', knows: ['ashbuck'] },
  twinJugs: { id: 'twinJugs', from: 'foundry', kind: 'emberTwin', n: 2, name: 'Twin Jugs', tip: 'Break both close together, or Quench the Rekindle.', short: 'kill both close together.', knows: ['emberTwin'] },
  andirons: { id: 'andirons', from: 'hammerdeep', kind: 'andiron', n: 2, name: 'Andirons', tip: 'Iron hounds: a red line is a lunge, step to the side.', short: 'step aside on a red line.', knows: ['cinderhound', 'andiron'] },
  spouts: { id: 'spouts', from: 'kiln', kind: 'emberSpitter', n: 2, name: 'Spouts', tip: 'They lob fire from the back: run them down.', short: 'run them down.', knows: ['emberSpitter'] },
  hounds: { id: 'hounds', from: 'kiln', kind: 'cinderhound', n: 2, name: 'Hounds', tip: 'A red line is a hound about to lunge: step to the side.', short: 'step aside on a red line.', knows: ['cinderhound', 'andiron'] },
};
/** The banner line for visitor `id`: where they come from and how many. */
export function visitorLine(id: VisitorId): string {
  const v = VISITORS[id];
  return `Visitors from ${DUNGEONS[v.from].name.replace(/^The /, 'the ')}: ${v.n} ${v.name}.`;
}
/**
 * The visitors' own short banner (V5 follow-up, 12 Dec: the visitor line sat at the end of a 4-line fight banner and
 * repeated the hound tip). Title "Visitors", sub where from and how many, plus the tip only when `tip` is true and the
 * room's own fight (`encounter`) has no foe whose tip already teaches the same move.
 */
export function visitorBanner(id: VisitorId, encounter: EncounterId, tip: boolean): { title: string; sub: string; short: string; tipShown: boolean } {
  const v = VISITORS[id];
  const taught = ENCOUNTERS[encounter]?.spawns.some((s) => v.knows.includes(s.kind)) ?? false;
  const tipShown = tip && !taught;
  const from = `${v.n} ${v.name} from ${DUNGEONS[v.from].name.replace(/^The /, 'the ')}.`;
  // A short phone's one-line banner: the tip in a few words when it shows, else where they come from (13 Dec).
  return { title: 'Visitors', sub: `${from}${tipShown ? ` ${v.tip}` : ''}`, short: tipShown ? `${v.n} ${v.name}: ${v.short}` : from, tipShown };
}
/** Which visitors each solo place can get. A place not listed gets none (group dungeons, raids). */
export const PLACE_VISITORS: Partial<Record<DungeonId, VisitorId[]>> = {
  kiln: ['kettles', 'twinJugs', 'andirons'],
  foundry: ['spouts', 'hounds', 'andirons'],
  glarewell: ['kettles', 'spouts'],
  coldmarrow: ['hounds', 'spouts'],
  wrackline: ['kettles', 'spouts'],
};

/**
 * Rolls a 5-fight route: two openers, a named foe, a hard fight, the boss. No fight comes twice: some fights are in
 * more than one list (the Coldmarrow's Jar and Rime Pack is an opener and a named fight), so each pick leaves out the
 * fights already rolled. It still takes one pick per slot, so a route that had no repeat rolls the same as before.
 */
export function rollRoute(pick: (n: number) => number, dungeon: DungeonId = 'kiln'): EncounterId[] {
  const { openers: OPENERS, named: NAMED, hard: HARD, boss } = DUNGEONS[dungeon];
  const open = [...OPENERS];
  const a = open.splice(pick(open.length), 1)[0];
  const b = open.splice(pick(open.length), 1)[0];
  const namedFrom = NAMED.filter((n) => n !== a && n !== b);
  const named = namedFrom[pick(namedFrom.length)];
  if (DUNGEONS[dungeon].raid) return [a, b, named, boss];
  const hard = HARD.filter((h) => h !== named && h !== a && h !== b);
  return [a, b, named, hard[pick(hard.length)], boss];
}

/**
 * W3: whether a run's boss hits (shadowDamage) count triple toward the live world boss. Any other
 * place's boss always does (design, 30 Nov: this replaced the shadow fight after a won run). A raid does only when its own boss is the live
 * one; in another week its hits still count, once, as ordinary delve damage (finishRun in main.ts).
 */
export function raidCountsTriple(dungeon: DungeonId | undefined, liveBoss: string | undefined, bots = 0): boolean {
  const d = dungeon ? DUNGEONS[dungeon] : undefined;
  // Top ten step 12: a raid filled with bots counts once; the triple credit is for real-hero raids only.
  if (d?.raid && bots > 0) return false;
  return !d?.raid || (!!d.worldBoss && d.worldBoss === liveBoss);
}

/**
 * The player-facing name of a world boss. The server's boss name (supabase world_bosses.name, and each raid's
 * `worldBoss`) is a key like an id and never changes; only what players read does (rename map, 27 Nov 2026).
 * 'Old Ashmaw' is the name before migration 0007.
 */
export const WORLD_BOSS_LABEL: Record<string, string> = {
  'Old Vorhulm': 'Uncle Glut',
  'Old Ashmaw': 'Uncle Glut',
  'The Cinder Colossus': 'The Colossus',
};

export function worldBossLabel(name: string): string {
  return WORLD_BOSS_LABEL[name] ?? name;
}
