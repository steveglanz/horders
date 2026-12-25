/**
 * Talent trees for every class (the file keeps its first class's name), plus
 * the Emberwright's action bar. Each class has three branches, drafted on
 * level-up during a run. Since 1.0 CP2 the draft offers only each class's 8 SPARKS (below); the
 * capstone and deep-card rules that follow describe the cards kept in code for Blueprints.
 * Taking CAPSTONE_RANKS ranks in one branch unlocks that branch's capstones,
 * which transform the class (the survivors "evolution" moment). A branch can
 * have two capstones: the draft offers both, and taking one closes the other.
 */
export type Branch =
  | 'wildfire' | 'kindling' | 'ashguard'
  | 'bloodletting' | 'tempo' | 'guard'
  | 'bastion' | 'retribution' | 'vanguard'
  | 'dawn' | 'grace' | 'choir'
  | 'forge' | 'clinker' | 'crust'
  | 'general';
export type ClassId = 'emberwright' | 'duskblade' | 'bulwark' | 'lumen' | 'slagbinder';

export type TalentId =
  // Top ten step 2 (11 Dec 2026): Fusions
  | 'brushFire' | 'pokerStep' | 'redSpill' | 'shearSpin'
  // Top ten step 3 (11 Dec 2026): Fusions for the other three classes
  | 'rimRush' | 'spikeBloom' | 'noonFlash' | 'lampWalk' | 'crackLine' | 'hotCoat'
  | 'kindledGround'
  | 'emberRain'
  | 'searingBurn'
  | 'conflagration'
  | 'cinderTide'
  | 'extraOrb'
  | 'quickcast'
  | 'searingFocus'
  | 'phoenixLance'
  | 'searingBloom'
  | 'cinderSkin'
  | 'mend'
  | 'magnetism'
  | 'flicker'
  | 'rollingInferno'
  | 'heatSink'
  | 'ringOfAsh'
  | 'ashenMantle'
  | 'stoke'
  | 'smallHeal'
  // Duskblade
  | 'serratedEdge'
  | 'hemorrhage'
  | 'deepCuts'
  | 'thirst'
  | 'crimsonTide'
  | 'openVeins'
  | 'quickBlades'
  | 'longReach'
  | 'precision'
  | 'momentumFlow'
  | 'bladeStorm'
  | 'killingRhythm'
  | 'thickHide'
  | 'secondWind'
  | 'nimble'
  | 'evasion'
  | 'riposte'
  | 'shadowSlip'
  // Emberwright ability talents
  | 'pyroclasm'
  | 'ignition'
  | 'blazingSpeed'
  // Duskblade ability talents
  | 'exsanguinate'
  | 'flurryStep'
  | 'counterstep'
  // Bulwark
  | 'holdTheLine'
  | 'ward'
  | 'lastStand'
  | 'unbreakable'
  | 'ironVigil'
  | 'spikedShield'
  | 'vengeance'
  | 'shieldEcho'
  | 'thornwall'
  | 'grudge'
  | 'wideSweep'
  | 'momentum'
  | 'batteringRam'
  | 'warpath'
  | 'shieldWake'
  // Lumen
  | 'kindledLight'
  | 'searingRadiance'
  | 'sunflare'
  | 'noon'
  | 'noonfire'
  | 'aegisOfLight'
  | 'renewal'
  | 'blessedGround'
  | 'martyrsHalo'
  | 'haven'
  | 'hastedHymn'
  | 'prism'
  | 'lingeringSanctuary'
  | 'choirOfDawn'
  | 'chorus'
  | 'thickPour' | 'searingShell' | 'quickset' | 'everMolten' | 'twinPour'
  | 'heavyLob' | 'shrapnel' | 'brittleMind' | 'shatterpoint' | 'cinderHail'
  | 'crustedHide' | 'hotBlood' | 'hardened' | 'clinkerHeart' | 'slagTide'
  // C5 round 2: two more cards per branch for the Bulwark, Lumen and Slagbinder
  | 'rivetedPlates' | 'slowPulse' | 'hardKnocks' | 'grimTally' | 'broadShoulders' | 'fullWeight'
  | 'daybreakPulse' | 'lanternHeart' | 'lampglowCare' | 'steadyHalo' | 'longNote' | 'hallowedEmbers'
  | 'deepCoat' | 'wideSpatter' | 'fastLadle' | 'denseGlob' | 'slagScales' | 'slowCool'
  | 'deepSmoulder' | 'emberCarpet' | 'brightWick' | 'fastFuse' | 'sootCloak' | 'bankedFire'
  | 'slowDrip' | 'hungrySteel' | 'lightGrip' | 'keenLunge' | 'lowStance' | 'quietMend'
  | 'leeSide' | 'broadBack' | 'frontMend' | 'wideDawn' | 'turnedBack' | 'sharedBreath' | 'longKindle' | 'closeWarmth' | 'longStand' | 'wideShell'
  | 'ventFed' | 'readTheLane' | 'backToStone' | 'reachingLight' | 'slagWade';

/** What a site card needs ahead in the run: a layout (vents, pillars, lava) or a foe (Spitters, or a lob or charge lane). */
export type Situation = 'vents' | 'pillars' | 'lava' | 'spitter' | 'lane';

export interface TalentDef {
  id: TalentId;
  name: string;
  branch: Branch;
  /** Which class drafts it; shared fallbacks have none. */
  cls?: ClassId;
  maxRank: number;
  capstone?: boolean;
  /** A deep card (C5 round 2): offered only once its branch's capstone is taken, so it never crowds out the picks that build toward it. */
  deep?: boolean;
  /** A party card (Season 2): offered only with 2 or more heroes, so solo drafts never see it. Party cards are deep cards too. */
  party?: boolean;
  /** Short line shown on the draft card; {r} is replaced with the next rank. */
  text: string;
  /** Long-press tooltip with the numbers, for cards whose text has none. Falls back to `text`. */
  tip?: string;
  /** The action-bar slot this talent improves. A hero who swapped that slot's ability (ALT_ABILITIES) never drafts it. */
  ability?: number;
  /** A site card (Phase 11 variety): offered only while its layout or foe is still ahead in this run's route. */
  where?: Situation;
  /** A Fusion (top ten step 2): offered once the hero holds both of these Sparks; taking it adds its own effect on top. */
  fusion?: [TalentId, TalentId];
}

/** Ranks in one branch that unlock its capstone. A run has about four drafts. */
export const CAPSTONE_RANKS = 3;

/**
 * 1.0 CP2 Sparks (docs/design/checkpoint-2-grey-box.md item 6; roadmap: "8 per class, 3 that change behaviour").
 * The level-up draft offers only these. Each class has 5 plain Sparks (numbers) and 3 that change how you play
 * (`change`). Every draft holds one of the three until you catch one; catching one closes the other two, so a delve
 * has one play style ("this run I'm an exploding-orb Emberwright"). The other TALENTS cards stay in code, unoffered:
 * they are the pool that Blueprints (Checkpoint 4) add back.
 */
/**
 * Maxed Sparks (design ruling 30 Nov, playtest cp4-cp6 "late drafts are rank-up filler"): a plain Spark that reaches
 * its last rank (maxRank 2-98, not a capstone) is Maxed: its card says so and it adds +5% damage on top of its own
 * effect, for the rest of the delve. Play-changers stay one per delve.
 */
export const MAXED_SPARK = { dmg: 0.05 };

/** Plain Sparks whose ranks add crit chance and nothing else (World.rollDraft skips them at 100% crit). */
export const CRIT_ONLY: TalentId[] = ['searingFocus', 'precision'];

/** Whether this card counts toward MAXED_SPARK when held at its last rank. */
export function canMax(def: TalentDef): boolean {
  return def.maxRank > 1 && def.maxRank < 99 && !def.capstone;
}

export const SPARKS: Record<ClassId, { plain: TalentId[]; change: TalentId[] }> = {
  emberwright: { plain: ['searingBurn', 'kindledGround', 'extraOrb', 'quickcast', 'mend'], change: ['conflagration', 'phoenixLance', 'ringOfAsh'] },
  duskblade: { plain: ['serratedEdge', 'thirst', 'quickBlades', 'longReach', 'thickHide'], change: ['crimsonTide', 'bladeStorm', 'killingRhythm'] },
  bulwark: { plain: ['holdTheLine', 'ward', 'spikedShield', 'wideSweep', 'momentum'], change: ['warpath', 'thornwall', 'shieldWake'] },
  lumen: { plain: ['searingRadiance', 'renewal', 'aegisOfLight', 'hastedHymn', 'prism'], change: ['noon', 'choirOfDawn', 'haven'] },
  slagbinder: { plain: ['thickPour', 'quickset', 'heavyLob', 'crustedHide', 'hotBlood'], change: ['twinPour', 'shatterpoint', 'slagTide'] },
};

/**
 * 1.0 CP4 Blueprints (docs/design/blueprints.md): plans stolen from bosses and named elites. Each one adds a Spark
 * to its class's draft pool for good, in this order (the first is a play-changer, so the first Blueprint feels big).
 * Cards marked here as `change` join the class's play-changing Sparks (one per delve); the rest join the plain ones.
 * They are cards the CP2 cut kept in code; no new card, name or number. Each one changes a bot run when held
 * (tools/bpdead.ts); cards that did nothing for today's kits (Slag Lob cards on the cannon gunner) were left out.
 */
export const BLUEPRINTS: Record<ClassId, { id: TalentId; change?: true }[]> = {
  emberwright: [{ id: 'cinderTide', change: true }, { id: 'emberRain' }, { id: 'searingFocus' }, { id: 'searingBloom', change: true }, { id: 'heatSink' }, { id: 'cinderSkin' }],
  duskblade: [{ id: 'riposte', change: true }, { id: 'hemorrhage' }, { id: 'precision' }, { id: 'openVeins', change: true }, { id: 'momentumFlow' }, { id: 'counterstep' }],
  bulwark: [{ id: 'grudge', change: true }, { id: 'shieldEcho' }, { id: 'rivetedPlates' }, { id: 'unbreakable', change: true }, { id: 'vengeance' }, { id: 'broadShoulders' }],
  lumen: [{ id: 'chorus', change: true }, { id: 'lampglowCare' }, { id: 'sunflare' }, { id: 'martyrsHalo', change: true }, { id: 'longNote' }, { id: 'steadyHalo' }],
  slagbinder: [{ id: 'cinderHail', change: true }, { id: 'searingShell' }, { id: 'slagScales' }, { id: 'clinkerHeart', change: true }, { id: 'deepCoat' }, { id: 'wideSpatter' }],
};

/**
 * Top ten step 2 (docs/design/fusions.md, 11 Dec 2026): Fusions. A Fusion shows in the draft once the hero holds both
 * of its parts (any rank), always as the first card, and only after the delve's play-changer is caught (every Fusion
 * has one as a part, so the play-changer's card slot is free by then). Taking it keeps both parts and adds the Fusion's
 * own effect, which always changes a pressed ability. Each part's card says what it fuses with. Both parts sit in one
 * branch, so the branch you build toward is the Fusion you reach. Two per class; Bulwark, Lumen, Slagbinder in step 3.
 */
export const FUSIONS: Record<ClassId, TalentId[]> = {
  emberwright: ['brushFire', 'pokerStep'],
  duskblade: ['redSpill', 'shearSpin'],
  bulwark: ['rimRush', 'spikeBloom'],
  lumen: ['noonFlash', 'lampWalk'],
  slagbinder: ['crackLine', 'hotCoat'],
};

/** Fusion tuning (docs/design/fusions.md). */
export const FUSION = {
  /** Brush Fire: Flame Wave sets foes burning at this dps per Searing Burn rank, for burnTime s; a foe already burning bursts for burstK of the wave's damage on foes within burstR. */
  brushDps: 30, burnTime: 3, burstK: 0.6, burstR: 100,
  /** Poker Step: Blink stabs every foe along its path for pathDmg, and the Long Poker fires at once from where you land. */
  pathDmg: 75,
  /** Red Spill: Execution bursts the target's bleed onto every foe within spillR, for spillTime s, at least spillDps per Serrated Edge rank. */
  spillR: 160, spillTime: 4, spillDps: 5,
  /** Rim Rush: Charge readies Rim Smash, and one within rushTime s hits rushMult as hard. */
  rushTime: 3, rushMult: 2,
  /** Spike Bloom: raising Anvil Skin hits every foe within bloomR for bloomDmg + bloomPerRank per Spiked Shield rank, bloomBig x on elites and bosses. */
  bloomR: 150, bloomDmg: 60, bloomPerRank: 30, bloomBig: 2,
  /** Crack Line: a charged shot charged at least crackCharge (0-1) leaves every foe it passed Brittle. */
  crackCharge: 0.5,
};

/** The Fusions that need this card as a part, as their other part's id (for the "Fuses with X" line on a draft card). */
export function fusesWith(id: TalentId): { fusion: TalentId; other: TalentId }[] {
  const out: { fusion: TalentId; other: TalentId }[] = [];
  const c = TALENTS[id]?.cls;
  if (!c) return out;
  for (const f of FUSIONS[c]) {
    const [a, b] = TALENTS[f].fusion!;
    if (a === id) out.push({ fusion: f, other: b });
    else if (b === id) out.push({ fusion: f, other: a });
  }
  return out;
}

/** A class's draft pool: its 8 Sparks plus the Blueprints given (others' and unknown ids are dropped). */
export function sparkPool(cls: ClassId, blueprints: readonly string[] = []): { plain: TalentId[]; change: TalentId[] } {
  const own = BLUEPRINTS[cls].filter((b) => blueprints.includes(b.id));
  return {
    plain: [...SPARKS[cls].plain, ...own.filter((b) => !b.change).map((b) => b.id)],
    change: [...SPARKS[cls].change, ...own.filter((b) => b.change).map((b) => b.id)],
  };
}

/** Whether a card is a play-changing Spark: one of its class's three, or a play-changing Blueprint. */
export function isChangeSpark(id: TalentId): boolean {
  const c = TALENTS[id]?.cls;
  return !!c && (SPARKS[c].change.includes(id) || BLUEPRINTS[c].some((b) => b.id === id && b.change));
}

export const TALENTS: Record<TalentId, TalentDef> = {
  // Wildfire: area damage
  kindledGround: { id: 'kindledGround', cls: 'emberwright', name: 'Kindled Ground', branch: 'wildfire', maxRank: 3, text: 'Your basic attack leaves burning ground.', tip: "Each orb hit leaves burning ground for 2s: 12 damage per second per rank, and the patch grows with each rank." },
  emberRain: { id: 'emberRain', cls: 'emberwright', name: 'Ember Rain', branch: 'wildfire', maxRank: 3, text: 'Every 4s, embers fall on nearby enemies.', tip: "Every 4s, 2 embers per rank fall on random foes within 380 px, 28 damage each." },
  searingBurn: { id: 'searingBurn', cls: 'emberwright', name: 'Searing Burn', branch: 'wildfire', maxRank: 3, text: 'Your basic attack sets enemies on fire.', tip: "Orb hits set the target burning for 3s: 10 damage per second per rank." },
  rollingInferno: { id: 'rollingInferno', ability: 0, cls: 'emberwright', name: 'Rolling Inferno', branch: 'wildfire', maxRank: 3, text: 'Flame Wave costs 6 less Heat and leaves fire behind.' },
  pyroclasm: { id: 'pyroclasm', ability: 2, cls: 'emberwright', name: 'Spreading Coals', branch: 'wildfire', maxRank: 2, text: 'Combustion leaves a fire pool, and burning foes spread their fire when they die.', tip: "Combustion leaves a fire pool for 4s, 14 damage per second per rank. A foe that dies burning passes its fire to foes within 80 px." },
  conflagration: { id: 'conflagration', cls: 'emberwright', name: 'Conflagration', branch: 'wildfire', maxRank: 1, capstone: true, text: 'Your basic attack explodes, burning everything near the target.', tip: "Every orb explodes on impact: foes beside the target take 60% of the orb's damage, and the target takes another one and a half times the orb's damage." },
  cinderTide: { id: 'cinderTide', ability: 0, cls: 'emberwright', name: 'Cinder Tide', branch: 'wildfire', maxRank: 1, capstone: true, text: 'Flame Wave bursts out all around you and leaves you standing in fire.', tip: "Flame Wave hits every foe within 230 px, in every direction, and leaves fire at your feet for 3s: 14 damage per second." },
  // Kindling: projectiles and single target
  extraOrb: { id: 'extraOrb', cls: 'emberwright', name: 'Twin Cinders', branch: 'kindling', maxRank: 3, text: 'Your basic attack fires one more shot.', tip: 'Cinder Volley is the orbs you fire on your own. Each rank adds one orb to it. Each extra orb hits for 65% of a full orb.' },
  quickcast: { id: 'quickcast', cls: 'emberwright', name: 'Quickcast', branch: 'kindling', maxRank: 3, text: 'Your basic attack fires 50% faster.' },
  searingFocus: { id: 'searingFocus', cls: 'emberwright', name: 'Searing Focus', branch: 'kindling', maxRank: 3, text: '+12% chance to crit for double damage.' },
  heatSink: { id: 'heatSink', cls: 'emberwright', name: 'Heat Sink', branch: 'kindling', maxRank: 3, text: 'Your basic attack builds 35% more Heat (skill fuel).', tip: 'Your basic attack builds 35% more Heat (skill fuel). Combustion also hits 20% harder and recharges 3s faster.' },
  ignition: { id: 'ignition', ability: 0, cls: 'emberwright', name: 'Ignition', branch: 'kindling', maxRank: 2, text: 'Flame Wave always crits. Rank 2: every crit cuts its cooldown by 0.3s.' },
  phoenixLance: { id: 'phoenixLance', cls: 'emberwright', name: 'Long Poker', branch: 'kindling', maxRank: 1, capstone: true, text: 'Every 2.5s, a white-hot poker stabs through a long line of foes. Line them up.', tip: "Every 2.5s, a poker hits everything in a 340 px line for 75 damage (five times that on elites and bosses)." },
  searingBloom: { id: 'searingBloom', cls: 'emberwright', name: 'Searing Bloom', branch: 'kindling', maxRank: 1, capstone: true, text: 'Your crits burst onto foes around the target and set the target burning.', tip: "Every crit splashes 60% of the hit onto foes within 90 px of the target, and burns the target for 30 damage per second for 3s." },
  // Ashguard: defense and utility
  cinderSkin: { id: 'cinderSkin', cls: 'emberwright', name: 'Cinder Skin', branch: 'ashguard', maxRank: 3, text: '+40 max health.' },
  mend: { id: 'mend', cls: 'emberwright', name: 'Mend in Embers', branch: 'ashguard', maxRank: 3, text: 'Heal 2 health every second.' },
  magnetism: { id: 'magnetism', cls: 'emberwright', name: 'Ember Pull', branch: 'ashguard', maxRank: 3, text: '+40% pickup range, +6% move speed.', tip: 'Loot bags on the floor fly to you from 40% farther, and you walk 6% faster.' },
  flicker: { id: 'flicker', ability: 1, cls: 'emberwright', name: 'Flicker', branch: 'ashguard', maxRank: 3, text: 'Blink recharges 1.5s faster and shields you briefly.' },
  blazingSpeed: { id: 'blazingSpeed', ability: 1, cls: 'emberwright', name: 'Hot Heels', branch: 'ashguard', maxRank: 2, text: 'Run 30% faster for 2s after Blink. Rank 2: Blink holds a second charge.' },
  // Top ten step 2: Fusions (FUSIONS above). Branch = their parts' branch.
  brushFire: { id: 'brushFire', cls: 'emberwright', name: 'Brush Fire', branch: 'wildfire', maxRank: 1, fusion: ['searingBurn', 'conflagration'], text: 'Flame Wave sets every foe it hits burning. Foes already burning burst.', tip: "Fusion of Searing Burn and Conflagration. Flame Wave sets each foe it hits burning for 3s (30 damage per second per Searing Burn rank). A foe that was already burning bursts: foes within 100 px take 60% of the wave's damage." },
  pokerStep: { id: 'pokerStep', ability: 1, cls: 'emberwright', name: 'Poker Step', branch: 'kindling', maxRank: 1, fusion: ['quickcast', 'phoenixLance'], text: 'Blink stabs every foe on your path, and the Long Poker fires as you land.', tip: "Fusion of Quickcast and Long Poker. Blink hits every foe along its path for 75 damage, and the Long Poker fires at once from where you land (its 2.5s timer starts again)." },
  ringOfAsh: { id: 'ringOfAsh', cls: 'emberwright', name: 'Ring of Ash', branch: 'ashguard', maxRank: 1, capstone: true, text: 'Three embers orbit and burn foes.', tip: "Three embers circle you 200 px out and burn each foe they touch for 45 damage, at most once every 0.4s per foe." },
  ashenMantle: { id: 'ashenMantle', ability: 1, cls: 'emberwright', name: 'Ashen Mantle', branch: 'ashguard', maxRank: 1, capstone: true, text: 'For 3s after Blink, you take 40% less damage.' },
  // Fallbacks once the tree runs dry
  stoke: { id: 'stoke', name: 'Stoke the Flame', branch: 'general', maxRank: 99, text: '+10% damage.' },
  smallHeal: { id: 'smallHeal', name: 'Warm Hearth', branch: 'general', maxRank: 99, text: 'Heal 40 health.' },

  // Duskblade. Bloodletting: bleeds and sustain
  serratedEdge: { id: 'serratedEdge', cls: 'duskblade', name: 'Serrated Edge', branch: 'bloodletting', maxRank: 3, text: 'Swings make enemies bleed.', tip: "Swings make foes bleed for 3s: 5 damage per second per rank." },
  hemorrhage: { id: 'hemorrhage', cls: 'duskblade', name: 'Hemorrhage', branch: 'bloodletting', maxRank: 3, text: 'Bleeding enemies take 10% more damage from you.' },
  deepCuts: { id: 'deepCuts', ability: 0, cls: 'duskblade', name: 'Long Gash', branch: 'bloodletting', maxRank: 3, text: 'Rending Dash bleeds harder and recharges 1s faster.', tip: "Rending Dash bleeds for 12 per second for 4s, +50% per rank, and recharges 1s faster per rank." },
  thirst: { id: 'thirst', cls: 'duskblade', name: 'Thirst', branch: 'bloodletting', maxRank: 3, text: 'Heal for 2% of the damage you deal.' },
  exsanguinate: { id: 'exsanguinate', ability: 2, cls: 'duskblade', name: 'Wring Out', branch: 'bloodletting', maxRank: 2, text: 'Execution also tears open the target\'s bleed, dealing 3s of it at once (6s at rank 2).' },
  crimsonTide: { id: 'crimsonTide', cls: 'duskblade', name: 'Crimson Tide', branch: 'bloodletting', maxRank: 1, capstone: true, text: 'Bleeding foes burst when they die, spreading the bleed.', tip: "A foe that dies bleeding bursts, and every foe within 120 px bleeds for 4s." },
  openVeins: { id: 'openVeins', cls: 'duskblade', name: 'Open Veins', branch: 'bloodletting', maxRank: 1, capstone: true, text: 'Your bleeds deal 60% more damage.' },
  // Tempo: speed and crits
  quickBlades: { id: 'quickBlades', cls: 'duskblade', name: 'Quick Blades', branch: 'tempo', maxRank: 3, text: 'Swing 12% faster.' },
  longReach: { id: 'longReach', cls: 'duskblade', name: 'Long Reach', branch: 'tempo', maxRank: 3, text: 'Swings reach 15% farther and wider.' },
  precision: { id: 'precision', cls: 'duskblade', name: 'Precision', branch: 'tempo', maxRank: 3, text: '+12% chance to crit for double damage.' },
  momentumFlow: { id: 'momentumFlow', cls: 'duskblade', name: 'Flow', branch: 'tempo', maxRank: 3, text: 'Hits build 30% more Momentum (skill fuel).', tip: 'Hits build 30% more Momentum (skill fuel). Execution also recharges 3s faster.' },
  flurryStep: { id: 'flurryStep', ability: 0, cls: 'duskblade', name: 'Flurry Step', branch: 'tempo', maxRank: 2, text: 'Rending Dash comes back at once if it kills. Rank 2: it costs 10 less Momentum (skill fuel).' },
  bladeStorm: { id: 'bladeStorm', cls: 'duskblade', name: 'Whirling Dusk', branch: 'tempo', maxRank: 1, capstone: true, text: 'Every fourth swing is a full spin for double damage.' },
  redSpill: { id: 'redSpill', ability: 2, cls: 'duskblade', name: 'Red Spill', branch: 'bloodletting', maxRank: 1, fusion: ['serratedEdge', 'crimsonTide'], text: "Execution spills the target's bleed onto every foe near it.", tip: "Fusion of Serrated Edge and Crimson Tide. Execution bursts its target's bleed onto every foe within 160 px, kill or not: they bleed for 4s, at least 5 damage per second per Serrated Edge rank." },
  shearSpin: { id: 'shearSpin', cls: 'duskblade', name: 'Shear Spin', branch: 'tempo', maxRank: 1, fusion: ['quickBlades', 'bladeStorm'], text: 'Rending Dash ends in a full spin that hits all around you for double damage.', tip: "Fusion of Quick Blades and Whirling Dusk. The swing you land with after Rending Dash is always a full spin for double damage. The every-fourth-swing count carries on from there." },
  killingRhythm: { id: 'killingRhythm', cls: 'duskblade', name: 'Killing Rhythm', branch: 'tempo', maxRank: 1, capstone: true, text: 'Each swing soon after the last is 4% faster, up to 10 times. A pause resets it.' },
  // Guard: survival
  thickHide: { id: 'thickHide', cls: 'duskblade', name: 'Thick Hide', branch: 'guard', maxRank: 3, text: '+30 max health.' },
  secondWind: { id: 'secondWind', cls: 'duskblade', name: 'Steady Breath', branch: 'guard', maxRank: 3, text: 'Heal 1 health every second.' },
  nimble: { id: 'nimble', cls: 'duskblade', name: 'Nimble', branch: 'guard', maxRank: 3, text: '+40% pickup range, +7% move speed.', tip: 'Loot bags on the floor fly to you from 40% farther, and you walk 7% faster.' },
  evasion: { id: 'evasion', ability: 1, cls: 'duskblade', name: 'Evasion', branch: 'guard', maxRank: 3, text: 'Sidestep recharges 1.5s faster; your next swing crits.' },
  counterstep: { id: 'counterstep', ability: 1, cls: 'duskblade', name: 'Counterstep', branch: 'guard', maxRank: 2, text: 'Sidestep cuts the nearest foe for 60 as you land.', tip: 'Sidestep cuts the nearest foe for 60 as you land. Rank 2: you dodge for twice as long.' },
  riposte: { id: 'riposte', cls: 'duskblade', name: 'Riposte', branch: 'guard', maxRank: 1, capstone: true, text: 'Every 6s, parry the next hit and strike back hard.', tip: "Parry the next hit of 5 or more: you take nothing and strike the nearest foe within 170 px for 140. Ready again 6s later." },
  shadowSlip: { id: 'shadowSlip', ability: 1, cls: 'duskblade', name: 'Shadow Slip', branch: 'guard', maxRank: 1, capstone: true, text: 'Sidestep holds a second charge.' },

  // Bulwark. Anvil Skin: soak and shields
  holdTheLine: { id: 'holdTheLine', cls: 'bulwark', name: 'Planted Heels', branch: 'bastion', maxRank: 3, text: 'Take 7% less damage.' },
  ward: { id: 'ward', cls: 'bulwark', name: 'Ward', branch: 'bastion', maxRank: 3, text: 'Every 8s, gain a shield worth 8% of your max health.' },
  lastStand: { id: 'lastStand', ability: 2, cls: 'bulwark', name: 'Mended Iron', branch: 'bastion', maxRank: 2, text: 'Anvil Skin also heals 12% of your max health.' },
  unbreakable: { id: 'unbreakable', ability: 2, cls: 'bulwark', name: 'Unbreakable', branch: 'bastion', maxRank: 1, capstone: true, text: 'When Anvil Skin ends, it bursts for the damage it stopped.', tip: "When Anvil Skin ends, it bursts for twice the damage it stopped (at least 60) on every foe within 170 px." },
  rivetedPlates: { id: 'rivetedPlates', cls: 'bulwark', name: 'Riveted Plates', branch: 'bastion', deep: true, maxRank: 3, text: 'Your armor stops 5% more of each hit.' },
  slowPulse: { id: 'slowPulse', cls: 'bulwark', name: 'Slow Pulse', branch: 'bastion', deep: true, maxRank: 2, text: 'Below half health, heal 4 health per second.' },
  ironVigil: { id: 'ironVigil', ability: 2, cls: 'bulwark', name: 'Iron Vigil', branch: 'bastion', maxRank: 1, capstone: true, text: 'Anvil Skin lasts 10s instead of 6.' },
  // Spite (id retribution): thorns and anger
  spikedShield: { id: 'spikedShield', cls: 'bulwark', name: 'Spiked Shield', branch: 'retribution', maxRank: 3, text: 'Enemies that hit you take 8 damage back.' },
  vengeance: { id: 'vengeance', cls: 'bulwark', name: 'Rancor', branch: 'retribution', maxRank: 3, text: '+4% damage for every 10% of health you are missing.' },
  shieldEcho: { id: 'shieldEcho', ability: 0, cls: 'bulwark', name: 'Shield Echo', branch: 'retribution', maxRank: 2, text: 'Rim Smash strikes again 0.4s later for half damage.', tip: 'Rim Smash strikes again 0.4s later for half damage. Rank 2: each slam also builds 10 Resolve (skill fuel).' },
  hardKnocks: { id: 'hardKnocks', ability: 0, cls: 'bulwark', name: 'Hard Knocks', branch: 'retribution', deep: true, maxRank: 3, text: 'Rim Smash deals 20% more damage.' },
  grimTally: { id: 'grimTally', cls: 'bulwark', name: 'Grim Tally', branch: 'retribution', deep: true, maxRank: 2, text: 'Hits you take build 25% more Resolve (skill fuel).' },
  thornwall: { id: 'thornwall', cls: 'bulwark', name: 'Thornwall', branch: 'retribution', maxRank: 1, capstone: true, text: 'When a foe hits you, you hit back every foe around you. Elites and bosses take far more, and a parry hits them too.', tip: 'Three quarters of each hit you take, before armour, hits back at the foe and at every foe within 120 px of you. Elites and bosses there also take 300 damage each time you are hit or parry, at most once a second. Anvil Skin adds its own quarter on top.' },
  spikeBloom: { id: 'spikeBloom', ability: 2, cls: 'bulwark', name: 'Spike Bloom', branch: 'retribution', maxRank: 1, fusion: ['spikedShield', 'thornwall'], text: 'Raising Anvil Skin throws out a ring of spikes.', tip: 'Fusion of Spiked Shield and Thornwall. When you raise Anvil Skin, every foe within 150 px takes 60 damage plus 30 per Spiked Shield rank, double on elites and bosses.' },
  grudge: { id: 'grudge', cls: 'bulwark', name: 'Grudge', branch: 'retribution', maxRank: 1, capstone: true, text: 'Every 4th hit you take, you lash out at everything around you with twice the damage those hits did.', tip: "Every 4th hit that lands on you, you strike every foe within 150 px for 30 plus twice the damage those 4 hits did to you, and stagger them for 0.5s." },
  // Vanguard: cleave and charge
  wideSweep: { id: 'wideSweep', cls: 'bulwark', name: 'Wide Sweep', branch: 'vanguard', maxRank: 2, text: 'Your basic attack swings wider and farther. Rank 2: a full circle.', tip: "Shield Sweep reaches 15 farther per rank. Its arc grows from 150 degrees to 250 at rank 1, then a full circle at rank 2." },
  momentum: { id: 'momentum', ability: 1, cls: 'bulwark', name: 'Momentum', branch: 'vanguard', maxRank: 3, text: 'Your Charge comes back 2s sooner.' },
  batteringRam: { id: 'batteringRam', ability: 1, cls: 'bulwark', name: 'Plough Through', branch: 'vanguard', maxRank: 2, text: 'Charge hits and stuns everything in its path.', tip: "Charge also hits everything in its path for 25 per rank and stuns them for 0.5s." },
  broadShoulders: { id: 'broadShoulders', cls: 'bulwark', name: 'Broad Shoulders', branch: 'vanguard', deep: true, maxRank: 3, text: 'Your basic attack swings 8% more often.' },
  fullWeight: { id: 'fullWeight', ability: 1, cls: 'bulwark', name: 'Full Weight', branch: 'vanguard', deep: true, maxRank: 2, text: 'Charge hits 50% harder.' },
  warpath: { id: 'warpath', cls: 'bulwark', name: 'Warpath', branch: 'vanguard', maxRank: 1, capstone: true, text: 'Every 4th basic attack also blasts every foe around you.', tip: 'Every 4th basic attack also sends out a 210 px shockwave that hits every foe around you for 60 damage (90 on elites and bosses).' },
  shieldWake: { id: 'shieldWake', ability: 1, cls: 'bulwark', name: 'Shield Wake', branch: 'vanguard', maxRank: 1, capstone: true, text: 'Charge lands with a shockwave that hits and stuns everything close.', tip: "Where Charge lands, a shockwave hits every foe within 120 px for 80 damage and stuns it for 1s. It works up close too: Charge the boss you are already on." },
  rimRush: { id: 'rimRush', ability: 1, cls: 'bulwark', name: 'Rim Rush', branch: 'vanguard', maxRank: 1, fusion: ['momentum', 'shieldWake'], text: 'Charge readies Rim Smash, and the next one hits twice as hard.', tip: 'Fusion of Momentum and Shield Wake. Charge brings Rim Smash back at once, and a Rim Smash within 3s of the Charge deals double damage.' },

  // Lumen. Dawn: healing turned into damage
  kindledLight: { id: 'kindledLight', cls: 'lumen', name: 'Kindled Light', branch: 'dawn', maxRank: 3, text: 'Healing past full health stores 30% more bonus damage for your basic attack.' },
  searingRadiance: { id: 'searingRadiance', cls: 'lumen', name: 'Searing Radiance', branch: 'dawn', maxRank: 3, text: 'Your basic attack deals 20% more damage.' },
  sunflare: { id: 'sunflare', ability: 0, cls: 'lumen', name: 'Wide Burst', branch: 'dawn', maxRank: 2, text: 'Radiant Burst reaches 40 farther.', tip: 'Radiant Burst reaches 40 farther and hits 50% harder.' },
  daybreakPulse: { id: 'daybreakPulse', ability: 0, cls: 'lumen', name: 'Daybreak Pulse', branch: 'dawn', deep: true, maxRank: 2, text: 'Radiant Burst recovers 0.5s sooner and heals 10% more.' },
  lanternHeart: { id: 'lanternHeart', cls: 'lumen', name: 'Lantern Heart', branch: 'dawn', deep: true, maxRank: 3, text: 'Healing past full health can store 30 more bonus damage, and your basic attack deals 10% more.' },
  noon: { id: 'noon', cls: 'lumen', name: 'High Noon', branch: 'dawn', maxRank: 1, capstone: true, text: 'Every 4s, a sunbeam hits every foe in a line.', tip: "Every 4s, a 340 px sunbeam pierces everything in line with your target: 40 damage plus 1.1 per point of stored damage (from healing past full), and it spends all of it." },
  noonFlash: { id: 'noonFlash', cls: 'lumen', name: 'Noon Flash', branch: 'dawn', maxRank: 1, fusion: ['searingRadiance', 'noon'], text: 'Radiant Burst also fires a piercing sunbeam at your target.', tip: 'Fusion of Searing Radiance and High Noon. Each Radiant Burst fires the High Noon sunbeam at your target as well (it spends your Brilliance, as ever). The beam\'s own 4s timer runs on.' },
  noonfire: { id: 'noonfire', cls: 'lumen', name: 'Noonfire', branch: 'dawn', maxRank: 1, capstone: true, text: 'Your basic attack deals 15% more to elites, rares and bosses.' },
  // Grace: shields and staying alive
  aegisOfLight: { id: 'aegisOfLight', ability: 0, cls: 'lumen', name: 'Gleam Guard', branch: 'grace', maxRank: 3, text: 'Radiant Burst also gives you a shield.', tip: 'Each Radiant Burst shields you for 12% of your max health per rank.' },
  renewal: { id: 'renewal', cls: 'lumen', name: 'Renewal', branch: 'grace', maxRank: 3, text: 'Heal 2.5 health every second.' },
  blessedGround: { id: 'blessedGround', ability: 1, cls: 'lumen', name: 'Blessed Ground', branch: 'grace', maxRank: 2, text: 'Glimmer Step leaves a pool that heals 5 per second per rank for 4s.', tip: "Glimmer Step leaves a pool for 4s that heals you and allies in it 5 per second per rank." },
  lampglowCare: { id: 'lampglowCare', cls: 'lumen', name: 'Lampglow Care', branch: 'grace', deep: true, maxRank: 3, text: 'All your healing is 10% stronger.' },
  steadyHalo: { id: 'steadyHalo', cls: 'lumen', name: 'Steady Halo', branch: 'grace', deep: true, maxRank: 2, text: 'You take 5% less damage.' },
  martyrsHalo: { id: 'martyrsHalo', cls: 'lumen', name: "Martyr's Halo", branch: 'grace', maxRank: 1, capstone: true, text: 'Once per fight, a killing blow leaves you at 1 health and untouchable for 2s.' },
  haven: { id: 'haven', ability: 2, cls: 'lumen', name: 'Haven', branch: 'grace', maxRank: 1, capstone: true, text: 'Sanctuary costs far less and lasts twice as long. Stand in the circle to hit harder and get hurt less.', tip: 'Sanctuary costs a third as much and lasts 6s longer. While you stand in it you deal 35% more damage and take 30% less.' },
  lampWalk: { id: 'lampWalk', ability: 2, cls: 'lumen', name: 'Lamp Walk', branch: 'grace', maxRank: 1, fusion: ['aegisOfLight', 'haven'], text: 'Radiant Burst calls your Sanctuary to where you stand.', tip: 'Fusion of Gleam Guard and Haven. While your Sanctuary is up, each Radiant Burst moves it under your feet, so Haven works on the move.' },
  // Choir: more light, faster
  hastedHymn: { id: 'hastedHymn', cls: 'lumen', name: 'Hasted Hymn', branch: 'choir', maxRank: 3, text: 'Your basic attack fires 12% more often.' },
  prism: { id: 'prism', cls: 'lumen', name: 'Prism', branch: 'choir', maxRank: 2, text: 'Your basic attack also hits one more enemy.' },
  lingeringSanctuary: { id: 'lingeringSanctuary', ability: 2, cls: 'lumen', name: 'Lingering Sanctuary', branch: 'choir', maxRank: 2, text: 'Sanctuary lasts 2s longer and moves with you.' },
  longNote: { id: 'longNote', cls: 'lumen', name: 'Long Note', branch: 'choir', deep: true, maxRank: 2, text: 'Your basic attack deals 15% more damage.', tip: 'Your basic attack deals 15% more damage, and your heals reach friends 40 farther.' },
  hallowedEmbers: { id: 'hallowedEmbers', ability: 2, cls: 'lumen', name: 'Hallowed Embers', branch: 'choir', deep: true, maxRank: 3, text: 'Sanctuary burns foes 50% harder.' },
  choirOfDawn: { id: 'choirOfDawn', cls: 'lumen', name: 'Choir of Dawn', branch: 'choir', maxRank: 1, capstone: true, text: 'Three lights spin around you and burn foes they touch.', tip: "Three lights circle you 170 px out and burn each foe they touch for 16, at most once every 0.4s per foe. Each hit heals you 1.5." },
  chorus: { id: 'chorus', cls: 'lumen', name: 'Chorus', branch: 'choir', maxRank: 1, capstone: true, text: 'Every 8th basic attack hits its target twice.' },

  // Slagbinder: Forge (plating), Clinker (damage and Brittle), Crust (self-tank).
  thickPour: { id: 'thickPour', cls: 'slagbinder', name: 'Thick Coat', branch: 'forge', maxRank: 3, text: 'Your Molten Plating shield soaks 20% more.', tip: 'Molten Plating holds 20% more per rank.' },
  searingShell: { id: 'searingShell', cls: 'slagbinder', name: 'Searing Shell', branch: 'forge', maxRank: 3, text: 'Your Molten Plating shield bursts 30% harder when it ends.', tip: 'When plating breaks or runs out, its burst deals 30% more per rank.' },
  quickset: { id: 'quickset', cls: 'slagbinder', name: 'Quickset', branch: 'forge', maxRank: 2, text: 'Molten Plating recharges 1s faster.' },
  deepCoat: { id: 'deepCoat', ability: 0, cls: 'slagbinder', name: 'Deep Coat', branch: 'forge', deep: true, maxRank: 2, text: 'Your Molten Plating shield lasts 1s longer and soaks 10% more.' },
  wideSpatter: { id: 'wideSpatter', ability: 0, cls: 'slagbinder', name: 'Wide Spatter', branch: 'forge', deep: true, maxRank: 3, text: 'Your Molten Plating shield bursts 15 px wider and 10% harder.' },
  everMolten: { id: 'everMolten', cls: 'slagbinder', name: 'Ever-Molten', branch: 'forge', maxRank: 1, capstone: true, text: 'If your Molten Plating shield runs out without breaking, get 15 Slag (skill fuel) back.' },
  hotCoat: { id: 'hotCoat', cls: 'slagbinder', name: 'Hot Coat', branch: 'forge', maxRank: 1, fusion: ['quickset', 'twinPour'], text: 'Molten Plating also fires your cannon, fully charged.', tip: 'Fusion of Quickset and Twin Coat. Each time you put on Molten Plating, the cannon fires a full charged shot at your target at once (it pierces everything in line and shatters Brittle foes). The cannon keeps its rhythm.' },
  twinPour: { id: 'twinPour', cls: 'slagbinder', name: 'Twin Coat', branch: 'forge', maxRank: 1, capstone: true, text: 'Molten Plating shields a second hero too.', tip: 'Molten Plating shields a second hero too. Alone, your shield is 50% thicker. You deal 40% more damage while shielded.' },
  heavyLob: { id: 'heavyLob', cls: 'slagbinder', name: 'Packed Shot', branch: 'clinker', maxRank: 3, text: 'Your cannon shots deal 30% more damage.' },
  shrapnel: { id: 'shrapnel', cls: 'slagbinder', name: 'Shrapnel', branch: 'clinker', maxRank: 2, text: 'Your basic attack splashes 15 px wider and 30% harder.' },
  brittleMind: { id: 'brittleMind', cls: 'slagbinder', name: 'Lasting Cracks', branch: 'clinker', maxRank: 2, text: 'Brittle (takes 15% more damage) lasts 2s longer.' },
  fastLadle: { id: 'fastLadle', cls: 'slagbinder', name: 'Fast Ladle', branch: 'clinker', deep: true, maxRank: 3, text: 'Your basic attack fires 10% more often.' },
  denseGlob: { id: 'denseGlob', cls: 'slagbinder', name: 'Dense Glob', branch: 'clinker', deep: true, maxRank: 2, text: 'Each basic attack gives 3 more Slag (skill fuel).' },
  shatterpoint: { id: 'shatterpoint', cls: 'slagbinder', name: 'Breakpoint', branch: 'clinker', maxRank: 1, capstone: true, text: 'Your basic attack hits Brittle foes 25% harder, and every 4th one makes its target Brittle (takes 15% more damage).' },
  crackLine: { id: 'crackLine', cls: 'slagbinder', name: 'Crack Line', branch: 'clinker', maxRank: 1, fusion: ['heavyLob', 'shatterpoint'], text: 'A charged shot makes every foe it passes Brittle (takes 15% more damage).', tip: 'Fusion of Packed Shot and Breakpoint. A charged shot held at least halfway leaves every foe it went through Brittle (after a full shot shatters them), so the next shot breaks them.' },
  cinderHail: { id: 'cinderHail', cls: 'slagbinder', name: 'Cinder Hail', branch: 'clinker', maxRank: 1, capstone: true, text: 'Every 4th basic attack throws three globs.' },
  crustedHide: { id: 'crustedHide', cls: 'slagbinder', name: 'Crusted Hide', branch: 'crust', maxRank: 3, text: '+15 max health.' },
  hotBlood: { id: 'hotBlood', cls: 'slagbinder', name: 'Hot Blood', branch: 'crust', maxRank: 2, text: 'Each hit you take gives 2 more Slag (skill fuel).' },
  hardened: { id: 'hardened', ability: 2, cls: 'slagbinder', name: 'Hardened', branch: 'crust', maxRank: 2, text: 'Cooling Shell lasts 1s longer.' },
  slagScales: { id: 'slagScales', cls: 'slagbinder', name: 'Slag Scales', branch: 'crust', deep: true, maxRank: 3, text: 'You take 4% less damage.' },
  slowCool: { id: 'slowCool', ability: 2, cls: 'slagbinder', name: 'Slow Cool', branch: 'crust', deep: true, maxRank: 2, text: 'Your Cooling Shell cuts 5% more of the damage you take.' },
  deepSmoulder: { id: 'deepSmoulder', cls: 'emberwright', name: 'Deep Smoulder', branch: 'wildfire', deep: true, maxRank: 3, text: 'Your basic attack\'s fires burn 15% harder.' },
  emberCarpet: { id: 'emberCarpet', ability: 0, cls: 'emberwright', name: 'Ember Carpet', branch: 'wildfire', deep: true, maxRank: 2, text: 'Flame Wave hits 20% harder.' },
  brightWick: { id: 'brightWick', cls: 'emberwright', name: 'Bright Wick', branch: 'kindling', deep: true, maxRank: 3, text: '+8% chance to crit, and crits deal 10% more.' },
  fastFuse: { id: 'fastFuse', ability: 2, cls: 'emberwright', name: 'Fast Fuse', branch: 'kindling', deep: true, maxRank: 2, text: 'Combustion recharges 3s faster and hits 20% harder.' },
  sootCloak: { id: 'sootCloak', cls: 'emberwright', name: 'Soot Cloak', branch: 'ashguard', deep: true, maxRank: 3, text: 'You take 4% less damage.' },
  bankedFire: { id: 'bankedFire', cls: 'emberwright', name: 'Banked Fire', branch: 'ashguard', deep: true, maxRank: 2, text: 'Below half health, heal 3 health per second.' },
  slowDrip: { id: 'slowDrip', cls: 'duskblade', name: 'Slow Drip', branch: 'bloodletting', deep: true, maxRank: 3, text: 'Your bleeds deal 10% more damage.' },
  hungrySteel: { id: 'hungrySteel', ability: 2, cls: 'duskblade', name: 'Hungry Steel', branch: 'bloodletting', deep: true, maxRank: 2, text: 'Execution hits 20% harder.' },
  lightGrip: { id: 'lightGrip', cls: 'duskblade', name: 'Light Grip', branch: 'tempo', deep: true, maxRank: 3, text: 'Swing 5% faster.' },
  keenLunge: { id: 'keenLunge', ability: 0, cls: 'duskblade', name: 'Keen Lunge', branch: 'tempo', deep: true, maxRank: 2, text: 'Rending Dash hits 25% harder.' },
  lowStance: { id: 'lowStance', cls: 'duskblade', name: 'Low Stance', branch: 'guard', deep: true, maxRank: 3, text: 'You take 4% less damage.' },
  quietMend: { id: 'quietMend', cls: 'duskblade', name: 'Quiet Mend', branch: 'guard', deep: true, maxRank: 2, text: 'Below half health, heal 3 health per second.' },
  // Party cards (Season 2, the Deep Bellows): deep cards offered only in a party of 2 or more.
  leeSide: { id: 'leeSide', cls: 'bulwark', name: 'Lee Side', branch: 'bastion', deep: true, party: true, maxRank: 2, text: 'Allies within 200 px of you take 4% less damage.' },
  broadBack: { id: 'broadBack', cls: 'bulwark', name: 'Broad Back', branch: 'vanguard', deep: true, party: true, maxRank: 1, text: 'Taking the boss off an ally heals that ally for 6% of its max health.' },
  frontMend: { id: 'frontMend', cls: 'lumen', name: 'Front Mend', branch: 'grace', deep: true, party: true, maxRank: 1, text: 'Your heals on the hero the boss is attacking are 4% stronger.' },
  wideDawn: { id: 'wideDawn', ability: 0, cls: 'lumen', name: 'Wide Dawn', branch: 'dawn', deep: true, party: true, maxRank: 2, text: 'Radiant Burst heals allies 20% more.' },
  turnedBack: { id: 'turnedBack', cls: 'duskblade', name: 'Turned Back', branch: 'bloodletting', deep: true, party: true, maxRank: 2, text: 'Deal 6% more damage to the boss while it attacks someone else.' },
  sharedBreath: { id: 'sharedBreath', ability: 1, cls: 'duskblade', name: 'Shared Breath', branch: 'guard', deep: true, party: true, maxRank: 1, text: 'Sidestep also heals the most hurt ally within 300 px for 4% of its max health.' },
  longKindle: { id: 'longKindle', cls: 'emberwright', name: 'Long Kindle', branch: 'kindling', deep: true, party: true, maxRank: 2, text: 'Kindling lasts 2s longer and reaches 60 px farther.' },
  closeWarmth: { id: 'closeWarmth', cls: 'emberwright', name: 'Close Warmth', branch: 'ashguard', deep: true, party: true, maxRank: 2, text: 'Allies within 260 px of you heal 0.2 health per second.' },
  longStand: { id: 'longStand', ability: 1, cls: 'slagbinder', name: 'Long Stand', branch: 'crust', deep: true, party: true, maxRank: 2, text: 'Interpose guards your ally 1s longer, in either stance.' },
  wideShell: { id: 'wideShell', ability: 2, cls: 'slagbinder', name: 'Wide Shell', branch: 'forge', deep: true, party: true, maxRank: 2, text: 'Cooling Shell covers allies 50 px farther away, in either stance.' },
  clinkerHeart: { id: 'clinkerHeart', cls: 'slagbinder', name: 'Clinker Heart', branch: 'crust', maxRank: 1, capstone: true, text: 'Below 30% health, you get a big shield (once every 30s).', tip: 'Falling below 30% health shields you for 25% of your max health, once every 30s. You deal 50% more damage while shielded.' },
  slagTide: { id: 'slagTide', ability: 1, cls: 'slagbinder', name: 'Slag Tide', branch: 'crust', maxRank: 1, capstone: true, text: 'Recoil leaves a wave behind that hits and stuns everything close.', tip: 'Where you leap from, a wave hits every foe within 120 px for 60 damage and stuns it for 1s. Let them come close, then leap away.' },
  // Site cards (Phase 11 variety): each pays off only in its situation, and is offered only while that situation is still ahead in the run.
  ventFed: { id: 'ventFed', cls: 'emberwright', name: 'Vent-Fed', branch: 'kindling', maxRank: 2, where: 'vents', text: 'A vent flaring near you gives Heat and doubles your next basic attack.', tip: 'When a vent flares within 260 px of you, and you are outside its circle, gain 25 Heat per rank, and your next basic attack (Cinder Volley) deals double damage.' },
  readTheLane: { id: 'readTheLane', ability: 1, cls: 'duskblade', name: 'Read the Lane', branch: 'guard', maxRank: 2, where: 'lane', text: "Sidestep out of a shooter's or charger's red lane: Sidestep comes back sooner, and your next 3 swings hit harder.", tip: 'Sidestep while standing in a Spout Lob circle or a Kettle charge lane that has not landed: Sidestep comes back 3s sooner per rank, and your next 3 swings deal 35% more per rank.' },
  backToStone: { id: 'backToStone', cls: 'bulwark', name: 'Back to Stone', branch: 'bastion', maxRank: 2, where: 'pillars', text: 'Beside a stone or pillar, take less damage and Rim Smash stuns longer.', tip: 'While within 50 px of a stone or pillar, take 7% less damage per rank (4% in the Glarewell), and Rim Smash stuns 0.3s longer per rank.' },
  reachingLight: { id: 'reachingLight', ability: 0, cls: 'lumen', name: 'Reaching Light', branch: 'grace', maxRank: 2, where: 'spitter', text: 'Radiant Burst also burns far-off shooting foes, and Hush on a shooter recharges faster.', tip: 'Radiant Burst also burns Spouts out to 280 px plus 30 per rank. Hushing a Spout gives 2.5s per rank of Hush back.' },
  slagWade: { id: 'slagWade', cls: 'slagbinder', name: 'Slag Wade', branch: 'forge', maxRank: 2, where: 'lava', text: 'Lava burns you less, and while you stand in it your hits are stronger and make foes Brittle (takes 15% more damage).', tip: 'Lava burns you 50% less per rank (not at all at rank 2). While you stand in it, your hits deal 10% more per rank and make the foe Brittle.' },
};

export const BRANCH_NAMES: Record<Branch, string> = {
  wildfire: 'Wildfire',
  kindling: 'Kindling',
  ashguard: 'Ashguard',
  bloodletting: 'Bloodletting',
  tempo: 'Tempo',
  guard: 'Guard',
  bastion: 'Anvil Skin',
  retribution: 'Spite',
  vanguard: 'Vanguard',
  dawn: 'Dawn',
  grace: 'Grace',
  choir: 'Choir',
  forge: 'Forge',
  clinker: 'Clinker',
  crust: 'Crust',
  general: 'General',
};

/**
 * Clear-phones pass 2 (12 Dec 2026, Steve's son's playtest: "Ashguard / Wildfire / Kindling" said nothing): what each
 * branch's cards do, in two or three plain words. Draft cards and the "Stronger cards unlocked" banner show this; the
 * Trade Hall tree shows the branch name with it. Keep it to one short line a 12-year-old reads at a glance.
 */
export const BRANCH_DOES: Record<Branch, string> = {
  wildfire: 'Burn groups',
  kindling: 'Hit harder, faster',
  ashguard: 'Stay alive',
  bloodletting: 'Make foes bleed',
  tempo: 'Swing faster',
  guard: 'Stay alive',
  bastion: 'Take less damage',
  retribution: 'Hit back',
  vanguard: 'Charge and sweep',
  dawn: 'Hit harder',
  grace: 'Stay alive',
  choir: 'Attack more',
  forge: 'Shield up',
  clinker: 'Cannon damage',
  crust: 'Stay alive',
  general: 'Any build',
};

/** The Emberwright action bar. Costs and cooldowns before talents. */
export interface AbilityDef {
  name: string;
  /** Keyboard key shown on the button. */
  key: string;
  cost: number;
  cooldown: number;
  /** Off the global cooldown (interrupts must always be usable). */
  offGcd?: boolean;
  text: string;
}

export const ABILITIES: AbilityDef[] = [
  { name: 'Flame Wave', key: 'Q', cost: 30, cooldown: 4, text: 'A cone of fire that knocks the horde back.' },
  { name: 'Blink', key: 'E', cost: 0, cooldown: 8, text: 'Teleport where you are moving, leaving fire behind.' },
  { name: 'Combustion', key: 'R', cost: 70, cooldown: 22, text: 'Detonate a big target and everything near it. In a party, nearby allies deal 10% more damage for 6s.' },
  { name: 'Quench', key: 'F', cost: 0, cooldown: 10, offGcd: true, text: 'Interrupt an enemy cast and stun it.' },
];

export const GCD = 0.4;
export const MAX_HEAT = 100;
