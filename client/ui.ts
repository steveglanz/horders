/** HTML overlay: HUD, talent drafts, banners, menus and the touch joystick. */
import { guardLine } from '../sim/halls';
import { coachLine, FIRST_DELVE, OPENING_LINES } from '../sim/content/firstdelve';
import { like, type EnemyKind } from '../sim/content/enemies';
import { RELICS } from '../sim/content/relics';
import { HEAT_FLOOR_NOTE } from './heatlook';
import { noRescueWhy, rescuerOf } from '../sim/bot';
import { downstrokeLine, downTitle, heroDown, lossFight, lossTitle, NO_RESCUE, phaseTitle } from './downline';
import { newcomer, teaching } from './mystery';
import { World, BOSS_PHASES, DEEPER, BRIM, ROLL, ROLL_SLOT, SUMMONS, PLANT, OVERHEAT, EMBER_JOB } from '../sim/world';
import { runShape, type ShapeKind } from '../sim/runshape';
import { HEATS, type HeatId } from '../sim/content/heat';
import { AFFIX_TIP, AFFIXES } from '../sim/content/named';
import { BRANCH_DOES, Branch, ClassId, MAX_HEAT, TALENTS, TalentId, isChangeSpark, fusesWith } from '../sim/content/emberwright';
import { ALT_BY_ID, CLASSES, SLOT_UNLOCK, slotOpen } from '../sim/content/classes';
import { ENCOUNTERS, bossVersion, worldBossLabel } from '../sim/content/dungeon';
import { keyPar } from '../sim/content/keys';
import { pieceKey } from './weaponpix';
import { brokeWords, chestPick, hideWinFlow, ICONS as PIECES, IPAL } from './winflow';
import { hideLossFlow, showEndCard, showLossFlow, type LossArt } from './lossflow';
import { deeperView, homeView, openingView, rushView } from './endcards';
import { ITEM_LINES, Item, MYTHICS, WEAPON_FX, RARITY, ringFxLine, keyFxLine, STATS, TREASURES, TREASURE_MAX_RANK, amuletBuff, amuletLine } from '../sim/content/items';
import { BLUEPRINT_WORD, SAME_AGAIN, endNote, KILN_LOCK_LINE, treasureRankHow } from '../sim/content/words5e';
import { trickName, trickText, type TrickId } from '../sim/content/tricks';
import { RUN_LEVEL_RESET } from '../sim/content/words5n';
import { CHIP_TIPS, REVIVE_TIP, goalTip, setChipTip, soakTip } from '../sim/content/chiptips';
import { soakName } from '../sim/content/soaks';
import { SETS, SET_TUNING } from '../sim/content/sets';
import { castJob, castLine, quenchReady } from './abnote';
import { JAR_BANNER } from '../sim/content/sealedjar';
import { effectText, setBonusText, setShare } from '../sim/content/ruletext';
import { BOT_BADGE, botName, BRANCH_ICON, CLASS_ICON, isBotAlly, medalTile, talentTile, INTERRUPT_SLOT, SET_COLOR, SET_ICON, HEAT_ICON, heatTile, OMEN_ICON, omenTile } from './icons';
import { gridSvg, pix } from './pixicons';
import { relicPix } from './relicpix';
import { ABILITY_ROLE, ALT_LIST_PIX, ALT_ROLE, LIST_PIX, ROLE_WORD, ROLL_ROLE, roleIcon } from './roleicons';
import { OMENS, OmenId } from '../sim/content/omens';
import { hideTip, hideTipFor, setTip, setTipLife, toggleTip } from './tips';
import { hasHealer, myGuard, myRole, quenchedWord } from './herowords';
import { inside, insideChip, SWALLOW_BANNER } from './inside';
import { BANNER_WAIT, DING_READ, DING_WAIT, speaker, type Voice, emberLine, hearthLine } from './onemsg';
import { display } from './settings';
import { audio } from './audio';
import { roleOf } from './net/lobby';
import { Coach, WORD_LINES, type CoachHold } from './coach';
import { openInspect, type InspectHero, type InspectSpark } from './inspect';
import { furyPlan } from './furybar';
import { asShown } from './cbwords';
import { FIRST_SIGHT, HELP, jobLine, quenchTag } from '../sim/content/help';
import { DeeperResult, HeroProfile, RunRewards, altsOn, bestKey, deeperStake, blueprintLine, blueprintShort, copyWords, equip, equipPreview, equippedItems, gearDelta, gearScore, gearText, betterGear, higherButWeaker, statUpgrades, tradesFor, wearVerdict, wearWords, heroMaxLevel, heroXpToNext, setPieces, treasureLines, gritFor, rarityWords, rollWords } from '../sim/hero';
import { GRIT } from '../sim/content/scaling';
import { hurtRecap } from '../sim/hurtrecap';
import { clock, felledWhat, mastery } from '../sim/mastery';
import { END_BRIEF_LINES, END_BRIEF_TALL, SEAL_END_LINE, endBrief, fightSoon, fightWord, homeSkills, newSkillLine, sealEndButton, shareLine, shareSentence, keyParLine, lootFoldLine, lootVerdict, type EndBriefInput } from './endbrief';
import { gearIfEquipped, keyChase, keyChaseLine, steerLine, pastCapsLine } from '../sim/progressline';
import { cardDone, steered, type KeyFxSteer } from '../sim/keyfx';
import { asWorn, pastCaps } from '../sim/forge';
import { RUSH_RUN, type RushDone, type RushRewards } from '../sim/content/bossrush';
import { journalOpen } from '../sim/journal';
import { cacheLine } from '../sim/content/cache';
import { bonusSlots, HOME_LINES, isHome, isOpeningLoss, LOSS_LINES } from './opening';

/** X6: the run-shape chips' accents: the stone of the floors, the named Rare blue, the ember of an event, the boss's gold. */
/** The Journal has been opened in this browser (the same key as hub.ts JOURNAL_READ_KEY). */
function journalRead(): boolean {
  try { return localStorage.getItem('horders.ui.journal') === '1'; } catch { return false; }
}
const SHAPE_COLOR: Record<ShapeKind, string> = { route: '#b9a596', door: '#ffc861', relic: '#5fe0c8', floor: '#c8b8a8', mark: '#5aa9ff', event: '#ff8a3d', wave: '#e06a5a', stir: '#c98bff', foe: '#ff6b8a', boss: '#ffc861', echo: '#ffe29a', heat: '#ff8a3d', dare: '#ff5a4a' };

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** L2: per-frame HUD writes skip unchanged values, since even a same-value write invalidates layout. */
const setText = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };
const setHtml = (el: HTMLElement, s: string) => { if (el.innerHTML !== s) el.innerHTML = s; };

/** Every branch needs a colour (draft card border and title, end-screen chips): typed so a new branch can't be missed. */
export const BRANCH_COLOR: Record<Branch, string> = {
  wildfire: '#ff7a2f',
  kindling: '#ffc861',
  ashguard: '#9db7d8',
  general: '#c9b8a8',
  bloodletting: '#e0465a',
  tempo: '#b58cff',
  guard: '#8fc7a8',
  // Bulwark
  bastion: '#a9bccf',
  retribution: '#e8a33c',
  vanguard: '#e0735a',
  // Lumen
  dawn: '#ffd98a',
  grace: '#7fe0c4',
  choir: '#c7a6ff',
  // Slagbinder
  forge: '#ff9b4a',
  clinker: '#c98f6a',
  crust: '#8a8f99',
};

export interface RunHandlers {
  onPick: (i: number) => void;
  onPause: () => void;
  onStick: (x: number, y: number) => void;
  onCast: (slot: number) => void;
  /** 1.0 CP2 hold verbs: an ability button went down / came up (the scene decides tap or hold). */
  onPress?: (slot: number) => void;
  onRelease?: (slot: number) => void;
  /** Batch 16 step 5zs part 2: the healer tapped an ally's party row (hero index). */
  onAim?: (hero: number) => void;
}

/** How many pieces of each verb set a hero wears. */
export function setsWorn(h: HeroProfile): Partial<Record<string, number>> {
  const n: Partial<Record<string, number>> = {};
  for (const it of equippedItems(h)) if (it.set) n[it.set] = (n[it.set] ?? 0) + setPieces(it);
  return n;
}

/**
 * Batch L step L4: the shown hero's ability in each action-bar slot (its options counted), so an amulet's buff line
 * names the skill ("Rim Smash (Q) is ready 8% sooner"). Set wherever a hero's items are shown (hub render, end screens).
 */
let amuletSkills: string[] | undefined;
/** No keyboard to name keys of. */
const touchScreen = () => matchMedia('(pointer: coarse)').matches;
export function setAmuletSkills(h: HeroProfile): void {
  const cls = h.cls ?? 'emberwright';
  const alts = altsOn(cls, h).map((id) => ALT_BY_ID[id]);
  amuletSkills = CLASSES[cls].abilities.map((d, k) => alts.find((a) => a.slot === k)?.def.name ?? d.name);
}

/** Item cards say Amulet for the trinket slot (Batch L step L4). */
const SLOT_WORD: Partial<Record<Item['slot'], string>> = { trinket: 'Amulet' };

/** A loot row's picture: the piece that rises out of the win screen's chest, on a plate of its rarity (batch 18 step 5). */
const lootPic = (it: Item): string => `<span class="it-pic" aria-hidden="true">${gridSvg(PIECES[pieceKey(it.slot, it.name)], 32, IPAL, false)}</span>`;

/** `worn`: the hero's set piece counts, so the card can light the bonuses already active. */
export function itemHtml(it: Item, extra = '', worn?: Partial<Record<string, number>>, onYou = it.ilvl): string {
  const c = RARITY[it.rarity].color;
  // Each stat in its own span so the Forge can light the one it changed.
  const stats = it.stats.map((s) => `<span class="sv">${STATS[s.stat].format(s.value)}</span>`).join('<span class="sep"> · </span>');
  // A later place's rule (court: true) is named by its Treasure, so only its text shows.
  // Batch 16 step 5zzzn: every effect line says its number at this Treasure's rank (sim/content/ruletext.ts).
  const rank = it.treasure ? Math.max(1, Math.min(TREASURE_MAX_RANK, it.rank ?? 1)) : 1;
  const myth = it.mythic ? `<div class="st" style="color:${c}">${MYTHICS[it.mythic].court ? '' : `${MYTHICS[it.mythic].name}: `}${effectText(it.mythic, rank)}</div>` : '';
  const fx = it.weaponFx ? `<div class="st" style="color:${c}">${WEAPON_FX[it.weaponFx].name}: ${effectText(it.weaponFx, rank)}</div>` : '';
  // Batch L step L3: a ring's named effect, with its number for the ring's rarity.
  const ringFx = it.ringFx ? `<div class="st" style="color:${c}">${ringFxLine(it)}</div>` : '';
  // Batch 16 step 5zzp: an effect a won Key put on the piece.
  const keyFx = it.keyFx ? `<div class="st key-fx"><b>${keyFxLine(it.keyFx).replace(': ', ':</b> ')}</div>` : '';
  // Batch L step L4: an amulet's skill buff.
  const ab = amuletBuff(it);
  const amulet = ab ? `<div class="st amulet" style="color:${c}">${amuletLine(ab, amuletSkills?.[ab.slot], touchScreen())}</div>` : '';
  const set = it.set ? SETS[it.set] : undefined;
  // A set Treasure (CP6) lights its bonuses by rank, worn or not: rank 1 the 2-piece, rank 2 and up both.
  const have = set && it.treasure ? Math.max(setPieces(it), worn?.[set.id] ?? 0) : set && worn ? worn[set.id] ?? 0 : 0;
  const setHtml = set
    ? `<div class="st set setb" style="--gc:${SET_COLOR}"><div class="sh"><span class="gtile">${pix(SET_ICON[set.id], 16)}</span><b>${set.name} set</b><span class="verb">${set.verb}</span>${worn && !it.treasure ? `<span class="pips" title="${have} of 3 worn">${[0, 1, 2].map((k) => `<i${k < have ? ' class="on"' : ''}></i>`).join('')}</span>` : ''}</div>`
      // Batch 16 step 5zzzzf (veteran: one piece worn and the set's tip came, "a bug"): a Treasure is more than one piece.
      + (it.treasure ? `<div class="st tr-how">This Treasure alone counts as ${setPieces(it)} pieces</div>` : '')
      + set.bonus.map((_, k) => `<div class="sb${(worn || it.treasure) && have >= k + 2 ? ' on' : ''}"><em>${k + 2}</em>${setBonusText(set.id, k as 0 | 1, rank)}</div>`).join('')
      + '</div>'
    : '';
  const slot = SLOT_WORD[it.slot] ?? it.slot[0].toUpperCase() + it.slot.slice(1);
  // Batch 17 step 11p (Smeltery tester: "the same iLvl 33" on the chest card, iLvl 32 in the list under it): `onYou` is the
  // level it goes on at, with the slot's Forge levels carried over (asWorn), the level the chest card names.
  const up = onYou > it.ilvl;
  const flavour = ITEM_LINES[it.name] ? `<div class="st"><i>${ITEM_LINES[it.name]}</i></div>` : '';
  // CP6 (treasures.md build step 1): "Treasure · rank 1 of 3", and what this rank does to the rule's main number.
  const t = it.treasure ? TREASURES[it.treasure] : undefined;
  // Batch 16 step 5e (min-maxer, 19 Dec: "Treasure · rank 3 of 3" unexplained): how a rank grows, said under it.
  const tre = t ? `<div class="st" style="color:${c}"><b>Treasure · rank ${rank} of ${TREASURE_MAX_RANK}</b> · ${t.rankText[rank - 1]}</div>`
    + `<div class="st tr-how">${treasureRankHow(rank)}</div>` : '';
  // Batch 16 step 5zzzzzf (5zzzzze panel, all six: the gear card and the end details are "a wall of lines"): the card is its
  // name, level, numbers and effect. What a Treasure or a set is waits behind the line that names it; a tip, which can't
  // be tapped, shows that line alone.
  // Batch 16 step 5zzzzzt (veteran: "the fork and spool icons"): the set's name wears the mark its tile carries.
  const kind = [t ? `Treasure, rank ${rank} of ${TREASURE_MAX_RANK}` : '', set ? `<span class="kset"><span class="kmark" style="color:${SET_COLOR}" aria-hidden="true">${pix(SET_ICON[set.id], 16)}</span>${set.name} set</span>${worn && !it.treasure ? `, ${have} of 3 worn` : ''}` : ''].filter(Boolean).join(' · ');
  const more = kind ? `<details class="it-more"><summary><span>${kind}</span><i class="chev" aria-hidden="true"></i></summary>${flavour}${tre}${setHtml}</details>` : flavour;
  return `<div class="info" style="--rc:${c}"><span class="nm">${it.name}</span>${extra}<div class="st">${slot} · <span class="il">iLvl ${it.ilvl}${up ? ` (${onYou} on you)` : ''}</span> · <span class="rn">${RARITY[it.rarity].name}</span></div><div class="st stats">${stats}</div>${fx}${ringFx}${keyFx}${amulet}${myth}${more}</div>`;
}

/** Boil-over's countdown on the boss plate (1.0 CP2: no hidden timer): its last BOIL_SHOW s, in place of the phase line. */
const BOIL_SHOW = 30;
/** Batch 16 step 5r: an ally row turns "low" under `on` of their max health and clears over `off` (no flicker at the line). */
export const ALLY_LOW = { on: 0.35, off: 0.45 };
/** Step 5zzzzq (FILL_LEAD): what a bot party says about following you. Words open to Steve's veto. */
export const LEAD_WORDS = {
  mark: 'Rallied!',
  first: { title: 'Your party rallies', sub: 'You did your job: they hit harder for 5 s' },
  waits: { title: 'Your party holds back', sub: 'Move or use a skill to lead them' },
};
/**
 * Batch 16 step 5zs part 2: words for the healer's party-row tap (HEAL_AIM in sim/world.ts). `mark` is the aimed row's
 * tag, `on`/`off` the line a tap shows, `hint` the one-time banner the first time a friend's row says "Heal!". Words open
 * to Steve's veto.
 */
export const AIM_WORDS = {
  mark: 'Aimed',
  on: (ability: string, name: string) => `Next ${ability} heals ${name}`,
  off: 'Heal aim off',
  far: 'Too far',
  full: 'Full health',
  hint: (name: string) => ({ title: `Tap ${name}'s row`, sub: 'Your next heal flies to them' }),
};
/** Batch 16 step 5zzk: the room a cast bar takes in the phone foe frame (#tCast: 18 px and its 5 px margin). */
const CAST_BAR_ROOM = 23;
/** Batch 16 step 5zzzy: how far (px) the foe frame may step down for a tall banner; one that needs more stands below it. How long a big word shows (ms, #ding's animation). */
const HEAD_DOWN = 40;
const DING_LIFE = 1400;
function bossClock(w: World, e: { kind: EnemyKind; spawnedAt: number }, phase: string): string {
  const after = w.boilAfter(e.kind);
  if (after === undefined) return phase;
  const left = Math.ceil(e.spawnedAt + after - w.time);
  // Full-build playtest 13 Dec: a kid read "Boils over in 27 s" as "she will explode"; the plate says what happens.
  return left > 0 && left <= BOIL_SHOW ? `Hits harder in ${left} s` : phase;
}

/**
 * Full-build playtest 13 Dec: nothing taught the Boil-over clock. When a boss's countdown first shows, one banner says
 * it's a deadline: beat the boss before it, or it hits harder. The words for that banner (BOIL_SHOW s before it).
 */
export function boilWarning(kind: EnemyKind): BannerNext {
  const her = kind === 'kilnMother' || kind === 'maelra' || kind === 'lensmother' || kind === 'nhevra' || kind === 'hessa';
  return { title: `Beat ${her ? 'her' : 'it'} in ${BOIL_SHOW} s`, sub: `Then ${her ? 'she' : 'it'} boils over and hits much harder.` };
}

/** Boil-over's state on the boss plate once it began: how many steps harder (one more every BOIL.every s). */
export function boilState(steps: number): string {
  return steps > 1 ? `Hits harder ×${steps}` : 'Hits harder';
}

/**
 * The opening's two answer tiles (Rolled N, Quenched N) for its Home and lost cards. Kid playtest 13 Dec: a "0" tile read
 * as "you did it wrong", so a tile shows only once its count is above 0 (no tiles, no row).
 */
/** A boss's health left, in whole percent, never 0 while it stands. */
const bossLeft = (e: { hp: number; maxHp: number }): number => Math.max(1, Math.round((100 * Math.max(0, e.hp)) / e.maxHp));

/** Whose picture an end screen wants: what felled you, the boss on its feet, the boss broken, or your hero alone. */
export type EndArt = 'felled' | 'boss' | 'broken' | 'alone';

function answerTiles(w: World): string[] {
  const tiles: string[] = [];
  const rolls = w.player.rolls ?? 0;
  const stops = w.player.interrupts ?? 0;
  if (rolls > 0) tiles.push(`<span>Dodge rolls <b>${rolls}</b></span>`);
  if (stops > 0 && slotOpen(3, w.player.unlockLevel)) tiles.push(`<span>Blue casts stopped <b>${stops}</b></span>`);
  return tiles;
}

const RANK_COLOR: Record<string, string> = { boss: '#ff3b6b', rare: '#9fd0ff', elite: '#ffc861', normal: '#c77dff' };

function fmt(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A won Quick Delve's end line: "Quick Delve time 3:40", and how it stands against your best earlier today. */
export function quickTimeLine(t: number, bestBefore?: number): string {
  if (bestBefore === undefined) return `Quick Delve time ${fmt(t)}`;
  if (t < bestBefore) return `Quick Delve time ${fmt(t)}, a new best today (was ${fmt(bestBefore)})`;
  return `Quick Delve time ${fmt(t)} (best today ${fmt(bestBefore)})`;
}

/** A banner to show after the current one times out; it can carry one of its own (a fight, then its wave, then a named foe). */
/**
 * `short`/`shortTitle`: a few plain words for a short phone's one-line banner (the full text goes to the pause menu's
 * "Recent messages", unless `unlisted`: the pause menu's Omens box has it already (Omens, the delve's twist), or it is
 * only flavour (the Kiln Mother's taunts)).
 */
/** `oneLine`: one line on every phone, not only a short one (batch 6 step 3: a boss's arrival brief). */
/** `taunt`: a boss's line (Hud.taunt); while it waits its turn, a banner that comes first doesn't wipe it. */
/** `stack` (batch 16 step 5zb): on a portrait phone the title always goes over the sub, whatever their length (the down banner). */
export type BannerShort = { short?: string; shortTitle?: string; unlisted?: boolean; oneLine?: boolean; stack?: boolean; taunt?: boolean };
export type BannerNext = { title: string; sub: string; next?: BannerNext } & BannerShort;

/** Banner text into the pause menu's HTML. */
/** The More screen's line on the effect a won Key went to: how far it is, and what it does (now, or once it's there). */
function steerNote(st: KeyFxSteer, on?: string): string {
  const c = steered(st);
  // Step 5zzzzzk: one trick is worn at a time, so a second one learned says the first is still on.
  const swap = 'trick' in c && cardDone(c) && on && on !== c.id ? ` You still wear ${trickName(on as TrickId)}: swap on the Hero tab.` : '';
  if ('trick' in c) return `<b>${steerLine(st)}</b> · ${cardDone(c) ? '' : 'Then: '}${trickText(c.id)}${swap}`;
  return `<b>${steerLine(st)}</b> · ${cardDone(c) ? '' : 'Then: '}${keyFxLine(c).replace(/^[^:]*: /, '')}`;
}

/** Batch 20 step 2: the same screen's line on the trick a chest taught. */
function trickNote(id: TrickId, hero: HeroProfile): string {
  const cls = hero.cls ?? 'emberwright', on = hero.tricks?.on;
  const now = on === id ? ' You use it now.' : on ? ` You still use ${trickName(on)}: swap on the Hero tab.` : '';
  return `<b>New skill trick: ${trickName(id)}</b> · ${trickText(id, cls, altsOn(cls, hero))}${now}`;
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
}

/** Batch 16 step 5l: a HUD chip's one-line tap tip, as an attribute (sim/content/chiptips.ts). */
function tipAttr(t: string): string {
  return t ? ` data-tip="${esc(t)}"` : '';
}

/**
 * Batch 16 step 5zzs (5zzr small phone: stood by Rimehounds for 20 s with an ember in hand, dealing nothing, and never
 * knew why): one chip takes the other chips' place. Step 5zzzi: for the whole job, with the count (onemsg.ts emberLine).
 */
function emberChip(e: EmberState, how: boolean): string {
  return `<span class="buff ember"${tipAttr(CHIP_TIPS.ember)}>${emberLine(e.left, e.holding, e.up, how, e.taking)}</span>`;
}
/** Carry the ember as the HUD tells it: embers still out, whether you hold one or stand on one to take it, and the room's foes standing. */
interface EmberState { left: number; holding: boolean; up: number; taking: boolean }

/** Gives a HUD word its tap line, or takes it away ('') and closes it if it was up. */
function tipWord(el: HTMLElement, tip: string): void {
  if ((el.getAttribute('data-tip') ?? '') === tip) return;
  if (tip) el.setAttribute('data-tip', tip);
  else { el.removeAttribute('data-tip'); hideTipFor(el); }
}

/** The first sentence of a banner line ("Vents flare in turn. The rings..." -> "Vents flare in turn."). */
function firstSentence(s: string): string {
  const m = /^.*?[.!?](?=\s|$)/.exec(s.trim());
  return m ? m[0] : s.trim();
}

/**
 * The flick roll (Dodge setting "Flick the stick"): the stick goes from under `from` of its reach to the edge within `ms`.
 * While the opening is frozen on its roll, a push past `held` of the reach is enough, at any speed (any Dodge setting).
 */
const FLICK = { from: 0.35, ms: 110, held: 0.6 };

/** The resource bar's small words (batch 15 step 13e; was "fuels skills"). */
export const HEAT_BAR_LINE = 'skills spend it';
/** Batch 16 step 5zk: an 8-letter resource word (Momentum) leaves no room on a phone for HEAT_BAR_LINE: "skill fuel", as
 *  the Spark cards call it. Step 5zzt (casual, 5zzr panel): nor does a 7-letter one (Resolve) once its number reads 100. */
export const HEAT_BAR_SHORT = 'skill fuel';
/** The resource bar's small words for a class whose resource is called `resource`. */
export const heatBarLine = (resource: string): string => (resource.length > 6 ? HEAT_BAR_SHORT : HEAT_BAR_LINE);
/**
 * Batch 16 step 5zzza (5zzw small phone: "Needs 30 Heat" doesn't say what builds Heat; the coach's line on it waits for
 * the fight to end): for this long (game s) after such a tap the bar's small words say it. Every class's basic attack
 * feeds its bar (World.addHeat). Words open to Steve's veto.
 */
export const HEAT_BAR_HOW = 'hits build it';
/** Batch 16 step 5zzzi: the same with an ember in hand, when there are no hits to build it (small phone: "hits build it" with the attack off). */
export const HEAT_BAR_HELD = 'hands full';
const HEAT_HOW_TIME = 2.5;
/** A shielded foe's state word in its frame: the opening says what to do about it, any later fight only that it is so. */
export const WARD_WORD = { teach: 'Break its shield', fact: 'Warded' };
/** Batch 17 step 11e: Mirror Ward is up (was "Mirrored"; a new player lost 69 health to their own hits and never knew). Open to Steve's veto. */
export const MIRROR_WORD = 'Returns your hits';

export class Hud {
  private handlers?: RunHandlers;
  private lastTick = 0;
  private draftShownFor = -1;
  /**
   * Batch 16 step 5g (19 Dec panel, survivors fan + co-op duo): two level-ups at once open two drafts back to back on
   * the same screen, and a tap meant for the first landed on the second unseen. The run of drafts at one run level:
   * its size, and the Spark the last card taken was, so the next draft says "Pick 2 of 2" and what was just taken.
   */
  /** Batch 16 step 5zzzk: the cards of the deal on screen; the ones no longer offered were taken from it and stay up, spent. */
  private dealt: { id: string; card: HTMLElement; taken?: boolean }[] = [];
  private draftRun: { level: number; of: number; took: string; left: number } | null = null;
  private bannerTimer = 0;
  private tickedAt = 0;
  /** Short portrait phones: when the banner on screen drops its sub line and keeps just its title (0: never). */
  private bannerBriefAt = 0;
  private bannerNext: BannerNext | undefined;
  /** The banner on screen, with its full sub (a short phone shows a shorter one). */
  private bannerCur: BannerNext | undefined;
  /** Short phones: banners shown shortened this delve, full text, newest last; the pause menu lists them. */
  private bannerLog: { title: string; sub: string }[] = [];
  private bannerNextAt = 0;
  showPerf = false;
  /** Saves the hero after the end screen's "Equip upgrade" changed what it wears (set by main.ts). */
  onGearChange?: () => void;
  /** Halls: whether this hero has been shown encounter `id`'s fight tip before, and marking it shown (main.ts, the hero save). */
  tipSeen?: (id: string) => boolean;
  markTip?: (id: string) => void;

  constructor() {
    // While the Spark cards are up, banners and toasts wait (index.html, runhand.css). A class, not body:has(#draft...):
    // that made every change on the page a check of the whole page's styles (batch 19 step 1a, cold start).
    const draft = $('draft');
    new MutationObserver(() => document.body.classList.toggle('draft-up', !draft.hidden)).observe(draft, { attributes: true, attributeFilter: ['hidden'] });
    $('pauseBtn').addEventListener('click', () => this.handlers?.onPause());
    $('resumeBtn').addEventListener('click', () => this.handlers?.onPause());
    this.setupStick();
    $('draftTitle').setAttribute('data-tip', HELP.runTalents);
    $('level').setAttribute('data-tip', HELP.runLevel);
    // Batch 15 step 13b: a tap shows what the badge is (two panel testers tapped it and nothing happened); 6 s, like an Omen chip.
    // Batch 16 step 5zt: the 6 s is tips.ts's own (HUD_TIP_MS), so a long press that opened it closes too.
    $('level').addEventListener('click', () => toggleTip($('level')));
    // Every other HUD chip and word with a tip answers a tap by tips.ts's own rule (batch 16 step 5zzzzzt; 5l had a listener
    // on three of the boxes). What each says: sim/content/chiptips.ts; index.html lets the touch through to each.
    // The BLUEPRINT (or New) tag on a draft card says what it is on a hold (tips.ts, like the card itself) or a mouse
    // hover. Batch 16 step 5zk (veteran, 5zf panel: 4 of 4 taps on the Blueprint card "Cinder Skin" did nothing): since
    // 5l a tap on the tag only toggled its tip, and on a phone the tag sits mid-card, where a thumb lands. A tap on the
    // tag now picks the card like a tap anywhere else on it.
  }

  private barFor: string | null = null;

  private fitCanvas?: CanvasRenderingContext2D | null;

  /** 12 Dec: phone tiles size their names from the tile (index.html), but one long word ("Combustion") must never be
   *  cut to "Combusti…": shrink that one name until its longest word fits, never under 9 px. Runs on build and resize. */
  fitAbNames(): void {
    if (!this.fitCanvas) {
      this.fitCanvas = document.createElement('canvas').getContext('2d');
      addEventListener('resize', () => this.fitAbNames());
      document.fonts?.ready.then(() => this.fitAbNames());
    }
    const g = this.fitCanvas;
    if (!g) return;
    for (const n of document.querySelectorAll<HTMLElement>('#abilities .ab:not(.roll) .n')) {
      n.style.fontSize = '';
      if (!n.offsetParent) continue;
      const cs = getComputedStyle(n);
      const room = n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
      let px = parseFloat(cs.fontSize);
      const ls = parseFloat(cs.letterSpacing) || 0;
      const widest = (size: number) => {
        g.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
        return Math.max(...(n.textContent ?? '').split(/\s+/).map((w) => g.measureText(w).width + ls * w.length));
      };
      if (room <= 0 || widest(px) <= room) continue;
      while (px > 9 && widest(px) > room) px -= 0.5;
      n.style.fontSize = `${px}px`;
    }
  }

  /** Builds the action bar for the class being played. */
  private buildBar(cls: ClassId, w: World): void {
    const alt = (w.player.alts ?? []).join(',');
    const locks = [0, 1, 2, 3].map((i) => (w.unlocked(i) ? 1 : 0)).join('');
    // Each skill as this hero has it now: a Spark can change what it costs and how long it lasts (Haven), so both are in the key.
    const abilities = w.abilities.map((a, i) => ({ ...a, cost: w.abilityCost(i), text: w.abilityText(i) }));
    const key = `${cls}${alt}${locks}${this.fresh ? 'n' : ''}${abilities.map((a) => `|${a.cost}${a.text}`).join('')}`;
    if (this.barFor === key) return;
    this.barFor = key;
    const bar = $('abilities');
    bar.innerHTML = '';
    this.abButtons = [];
    // The ability option (ALT_ABILITIES) replaces one slot: w.abilities already holds it.
    const def = { ...CLASSES[cls], abilities };
    // Steve's playtest (20 Dec): one picture per KIND of move (sword attack, shield defend, ...), not one per ability.
    const roles = ABILITY_ROLE[cls].map((r, i) => { const o = w.altAt(i); return o ? ALT_ROLE[o.id] : r; });
    bar.style.setProperty('--ac', CLASS_ICON[cls].color);
    def.abilities.forEach((a, i) => {
      const b = document.createElement('button');
      // 1.0 CP2: F reads as what it is. An interrupt (ClassDef.kick) wears the Interrupt signal and a "Kick" tag; the
      // Lumen's and Slagbinder's F is a stun: brass, a "Stun" tag, and its title says a boss in a party shrugs it off.
      const stun = i === INTERRUPT_SLOT && !def.kick;
      b.className = i === INTERRUPT_SLOT ? (stun ? 'ab stun' : 'ab kick') : 'ab';
      b.setAttribute('aria-label', `${a.name} (${a.key})`);
      b.dataset.tipTouch = 'off';
      b.title = `${a.name} (${a.key}) · ${ROLE_WORD[roles[i]]}${i === INTERRUPT_SLOT ? (stun ? ' · Stun' : ' · Interrupt') : ''}${a.cost ? ` · ${a.cost} ${def.resource}` : ''}: ${a.text}${i === w.holdVerbSlot && def.verb ? ` Hold ${a.key}: ${def.verb.name}.` : ''}`;
      if (i === w.holdVerbSlot) b.classList.add('holdable');
      // Plain words (12 Dec): "Kick" meant nothing to a new player. Batch 16 step 5q (co-op duo, kid: "Stuns", "Quench" and
      // "Interrupted!" were three words for one thing): the room banners' verb is Quench, so every F button wears it; the
      // Emberwright's button is already named Quench, so its tag says what that does.
      const fTag = i === INTERRUPT_SLOT && this.fresh ? `<span class="ftag">${quenchTag(a.name)}</span>` : '';
      // Batch 16 step 5e (new player, 19 Dec: "New skill: Blink, I never found where it went"): a skill the end screen
      // named as new wears a lit "New" tag on its button until its first press (hero.tipsSeen abNew/abSeen keys).
      const fresh = i !== INTERRUPT_SLOT && w.unlocked(i) && !!this.tipSeen?.(`abNew:${cls}:${i}`) && !this.tipSeen(`abSeen:${cls}:${i}`);
      b.innerHTML = `${roleIcon(roles[i], 30)}<span class="k">${a.key}</span>${fTag}${fresh ? '<span class="newtag">New</span>' : ''}<span class="n">${a.name}</span><span class="cd"></span>`;
      if (fresh) b.dataset.new = '1';
      b.addEventListener('pointerdown', (e) => {
        if (b.dataset.new) { delete b.dataset.new; b.querySelector('.newtag')?.remove(); this.markTip?.(`abSeen:${cls}:${i}`); }
        e.preventDefault();
        e.stopPropagation();
        // Keep the finger's up on this button even if it slides off, so a held Parry or charge always ends.
        try { b.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
        if (this.handlers?.onPress) this.handlers.onPress(i);
        else this.handlers?.onCast(i);
      });
      const up = (e: PointerEvent) => {
        e.preventDefault();
        this.handlers?.onRelease?.(i);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      // SLOT_UNLOCK: a slot this character hasn't unlocked stays off the bar (keeps slot indexes).
      b.hidden = !w.unlocked(i);
      bar.appendChild(b);
      this.abButtons.push(b);
    });
    // 1.0 CP2: the dodge roll every class has, after the four ability buttons (Space or Shift on a keyboard). With the
    // Dodge setting on "Flick the stick" the button goes and a fast flick rolls instead (see the stick below).
    const rb = document.createElement('button');
    rb.className = 'ab roll';
    rb.setAttribute('aria-label', 'Roll (Space)');
    rb.dataset.tipTouch = 'off';
    rb.title = `Roll (Space): tumble out of the way. Nothing that strikes can touch you for a moment. ${ROLL.cd}s to recharge.`;
    rb.innerHTML = `${roleIcon(ROLL_ROLE, 26)}<span class="k">␣</span><span class="n">Roll</span><span class="cd"></span>`;
    rb.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.handlers?.onCast(ROLL_SLOT);
    });
    rb.hidden = matchMedia('(pointer: coarse)').matches && display.dodge === 'flick';
    bar.appendChild(rb);
    this.rollButton = rb;
    this.fitAbNames();
    // The pause menu lists the same abilities, where a hold can explain them without casting.
    const pabs = $('pauseAbilities');
    pabs.style.setProperty('--ac', CLASS_ICON[cls].color);
    const next = [0, 1, 2, 3].filter((i) => !w.unlocked(i)).sort((x, y) => SLOT_UNLOCK[x] - SLOT_UNLOCK[y])[0] ?? -1;
    const touch = matchMedia('(pointer: coarse)').matches;
    // Clarity pass 4 (kid + casual panel, 12 Dec): on a phone the pause help named keyboard keys ("Blink (E)"), hid what
    // each ability does behind a hold, and the class verb ran four lines. Touch gets one row per ability with its first
    // sentence, no keys, and the verb's short phone line.
    pabs.classList.toggle('rows', touch);
    const firstLine = (t: string) => t.split(/(?<=\.)\s/)[0];
    const holdName = def.abilities[w.holdVerbSlot >= 0 ? w.holdVerbSlot : cls === 'bulwark' ? 1 : 0].name;
    const verbText = def.verb ? (touch && def.verb.touch ? def.verb.touch.replace('{hold}', `Hold ${holdName}`) : def.verb.text) : '';
    const listPic = (i: number): string => { const o = w.altAt(i), own = o ? ALT_LIST_PIX[o.id] : LIST_PIX[cls]?.[i]; return own ? pix(own, 32) : roleIcon(roles[i], 24); };
    pabs.innerHTML = def.abilities.map((a, i) => `<div class="pab" role="button" tabindex="0"${w.unlocked(i) ? '' : ' hidden'}>${listPic(i)}${touch ? `<span class="pt"><b>${a.name}</b><small>${firstLine(a.text)}</small></span>` : `<b>${a.name}</b>`}</div>`).join('')
      + (next >= 0 ? `<div class="pabs-hint" style="grid-column:1/-1">${def.abilities[next].name}${touch ? '' : ` (${def.abilities[next].key})`} unlocks at character level ${SLOT_UNLOCK[next]}.</div>` : '')
      + (def.verb && this.fresh ? `<div class="pabs-hint" style="grid-column:1/-1"><b>${def.verb.name}</b>: ${verbText}</div>` : '')
      + (!this.fresh ? '' : `<div class="pabs-hint" style="grid-column:1/-1"><b>Roll</b> (${touch ? (display.dodge === 'flick' ? 'flick the stick' : 'the Roll button') : 'Space'}): nothing that strikes can touch you for a moment.</div>`)
      + (touch || !this.fresh ? '' : '<div class="pabs-hint" style="grid-column:1/-1">Hover an ability for what it does.</div>');
    pabs.querySelectorAll('.pab').forEach((el, i) => {
      const a = def.abilities[i];
      setTip(el, () => `<b>${a.name}</b><br>${a.text}<br><span class="tip-m">${[a.cost ? `${a.cost} ${def.resource}` : 'Free', `${a.cooldown}s cooldown`, i === INTERRUPT_SLOT ? 'Quench: stops casts' : ''].filter(Boolean).join(' · ')}</span>`);
      // A tap shows the whole card too, not only a long press (batch 15 step 4: the tap-every-button pass found the
      // pause menu's ability cards did nothing on a tap).
      el.addEventListener('click', () => toggleTip(el));
    });
  }

  private abButtons: HTMLButtonElement[] = [];
  private rollButton: HTMLButtonElement | null = null;
  private coach = new Coach();
  /** The opening's freeze (coach.ts OpeningCoach.hold): 'roll' or 'quench' while the game waits for that press. */
  get coachHold(): CoachHold | null { return this.coach.hold; }
  coachRelease(): void { this.coach.release(); }
  /** Batch 16 step 5zp: a skill tap short of the resource (the coach says what fills it, once). */
  resourceDenied(w: World): void {
    this.heatHowAt = w.time;
    this.coach.resourceDenied(w);
  }
  /** When (game time) a skill last lacked the resource (HEAT_BAR_HOW). */
  private heatHowAt = -99;
  coachOwes(h: CoachHold): boolean { return this.coach.owes(h); }
  /** Delves the hero being played has done (main.ts): past a few there are no beginner tips (coach.ts PAST_RUNS). */
  heroRuns?: () => number;
  /** The run on screen is the opening: the only one that says what to do (client/mystery.ts). */
  private get teach(): boolean { return teaching(this.world); }
  /** This hero is still in their first few delves, so lines that explain the game itself show. */
  get fresh(): boolean { return newcomer(this.heroRuns?.() ?? 0); }
  /** True the first time this hero meets `id`, and never again (the hero save). */
  firstTime(id: string): boolean {
    if (this.tipSeen?.(id)) return false;
    this.markTip?.(id);
    return true;
  }
  /** This hero has met this run's boss in this version before, so her frame may name it (GameScene, as the fight starts). */
  versionMet = false;
  /** This room's job is this hero's first of its kind, so its chip says how it is done (GameScene). */
  jobHow = false;

  /** The run on screen, for oneMessage() between ticks. */
  private world: World | undefined;
  private wasFight = false;
  /** The boss-order chip this tick ('' for none), and the other chips. */
  private orderHtml = '';
  private chipsHtml = '';
  /** Batch 16 steps 5zzs and 5zzzi: Carry the ember is running, so its line stands in the chips' place. */
  private ember: EmberState | null = null;
  /** Batch 16 step 5zzx: Hold the hearth is running, so its clock stands in the chips' place. */
  private hearth: World['hearthJob'] = null;
  /** How long the banner on screen has waited behind something more pressing, ms. */
  private hushedMs = 0;
  /** What is speaking now (tools/onemsg5zzj.cjs). */
  speaking: Voice | undefined;

  /**
   * Batch 16 step 5zzj: in a fight only the most pressing message shows (client/onemsg.ts). Called every tick and as a
   * banner or pop comes up. Out of a fight only a banner behind a big mid-screen order is held back.
   */
  private oneMessage(): void {
    const w = this.world;
    if (!w) return;
    const fight = w.state === 'running' && w.phase === 'fight' && !w.stress;
    const ban = $('banner'), pop = document.getElementById('ipop');
    const banUp = ban.classList.contains('show');
    const popUp = !!pop && !pop.hidden, order = popUp && pop.className !== '' && !pop.classList.contains('cheer');
    const cv = this.coach.voice;
    // Batch 17 step 11l: inside Uncle Glut you can only wait, so nothing else gives an order (the chip once the banner has gone).
    const held = fight && inside(w);
    const say: Voice | undefined = held ? (banUp && this.bannerCur?.title === SWALLOW_BANNER.inside.title ? 'warn' : 'order') : fight ? speaker({ hold: cv === 'hold', pop: order, warn: banUp && this.lastWarn, urgent: cv === 'urgent', order: !!this.orderHtml || !!this.ember?.holding || (!!this.hearth && this.hearth.heat <= 0), banner: banUp && !this.lastWarn, coach: cv === 'coach' }) : undefined;
    this.speaking = say;
    // Batch 16 step 5zzt (small phone, 5zzr panel: "Two doors: pick one" printed over "Took Conflagration"): between
    // fights too, a banner waits for a big mid-screen order. One that is already fading goes at once.
    ban.classList.toggle('hush', order || (fight && banUp && say !== 'warn' && say !== 'banner'));
    // "Quenched!" is a cheer, not an order: it shows with the others, but as the one word.
    if (popUp && !order) pop.classList.toggle('bare', !!say);
    this.coach.mute(fight && !!cv && cv !== say);
    const mine = !fight || say === 'order';
    // The hearth's clock is no message while the fire burns (as an order it would hush the room's own banner); only the
    // fire going out is.
    const h = this.hearth;
    // Batch 16 step 5zzzy (small phone, 5zzzt panel: at 320 Large the Banked Queen stood behind her own frame): an order
    // about to land speaks alone over the foe frame, which draws in to the health bar (sayHead). The chips come back after.
    this.headOrder = say === 'order' && !!this.orderHtml && !this.ember && !h && !!this.headSlot();
    if (this.headOrder) { this.drawBuffs(this.orderHtml); return; }
    this.drawBuffs((mine ? this.orderHtml : '') + (this.ember ? emberChip(this.ember, this.jobHow && (mine || !say) && !this.orderHtml)
      : h ? `<span class="buff hearth${h.heat > 0 ? '' : ' out'}"${tipAttr(CHIP_TIPS.hearth)}>${hearthLine(h, this.jobHow && mine && !this.orderHtml)}</span>` : this.chipsHtml));
  }

  /** A boss's taunt: flavour, so it never wipes a live warning or a banner still waiting its turn; it comes right after (if nothing else is queued). Her newest line wins. */
  taunt(title: string, sub: string, brief: BannerShort): void {
    const cl = $('banner').classList;
    if (cl.contains('show') && (this.lastWarn || cl.contains('hush'))) {
      if (!this.bannerNext || this.bannerNext.taunt) this.bannerNext = { title, sub, ...brief, taunt: true };
      return;
    }
    if (this.bannerNext?.taunt) this.bannerNext = undefined;
    this.banner(title, sub, false, undefined, { ...brief, taunt: true });
  }

  /**
   * Batch 16 step 5zzz: "The Banked Queen grows restless", for the 1.5 s before her move lands ('' as it lands). The
   * least pressing line there is: it shows only when nothing else speaks and never waits, as it would be stale.
   */
  restless(line: string): void {
    const up = $('banner').classList.contains('show');
    if (!line) { if (up && this.restlessUp && this.bannerCur?.title === this.restlessUp) this.bannerTimer = 1; this.restlessUp = ''; return; }
    const pop = document.getElementById('ipop');
    if (up || this.bannerNext || (pop && !pop.hidden) || (this.speaking && this.speaking !== 'coach')) return;
    this.restlessUp = line;
    this.banner(line, '', false, undefined, { unlisted: true });
  }
  private restlessUp = '';
  private hpHtml = '';
  /** The run level the HUD badge shows (batch 14 step 4b), so its text and label change only on a level-up. */
  private runLevel = -1;
  /** The badge's XP fill in whole percents (batch 16 step 5a), so its style is set only when it moves. */
  private badgeFill = -1;
  private wasDown = false;
  private wasNoRevive = false;

  /**
   * The pause menu names this delve's Omens and Today's Heat; hold or hover one for what it does.
   * Phones only name the Heat in the first fight's banner, so its line lives here too.
   */
  private showOmens(w: World): void {
    const box = $('pauseOmens');
    const ids = (w.omens ?? []) as OmenId[];
    const heat = w.heat ? HEATS[w.heat] : undefined;
    this.showOmenChips(ids, heat);
    box.hidden = !ids.length && !heat;
    if (box.hidden) { box.innerHTML = ''; return; }
    const head = ids.length ? `${ids.length === 1 ? 'Omen' : 'Omens'}${heat ? " and this delve's twist" : ' this delve'}` : "This delve's twist";
    box.innerHTML = `<div class="po-h">${head}</div>`
      + ids.map((id) => `<div class="po" data-omen="${id}">${omenTile(id, 28)}<span><b>${OMENS[id].name}</b><i>${OMENS[id].text}</i></span></div>`).join('')
      + (heat ? `<div class="po" data-heat>${heatTile(heat.id, 28)}<span><b>${heat.name}</b><i>${heat.text}${HEAT_FLOOR_NOTE[heat.id] ? ` ${HEAT_FLOOR_NOTE[heat.id]}` : ''}</i></span></div>` : '');
    box.querySelectorAll<HTMLElement>('[data-omen]').forEach((el) => {
      const o = OMENS[el.dataset.omen as OmenId];
      setTip(el, () => `<b>${o.name}</b><br>${o.text}`);
    });
    const hEl = box.querySelector<HTMLElement>('[data-heat]');
    if (hEl && heat) setTip(hEl, () => `<b>This delve: ${heat.name}</b><br>${heat.text}`);
  }

  /**
   * In play: the delve's Omens (and the Court's Mood, today's Heat) as glyphs next to the buff chips, so they stay on
   * screen the whole run (30 Nov playtest: they were only on the hub and end chips). Batch 15 step 3 (polish.md S2):
   * the glyphs sit in ONE chip, a single 44 px wide tap target; one chip per Omen was 28x44 and a Key run's many
   * Omens filled the row at 320. A tap lists every Omen with its one line; the next tap anywhere, or a few seconds, hides it.
   * A mouse gets it on hover too.
   */
  private showOmenChips(ids: OmenId[], heat?: (typeof HEATS)[keyof typeof HEATS]): void {
    const chips = $('omenChips');
    this.hasOmens = ids.length > 0 || !!heat;
    chips.hidden = !this.hasOmens;
    if (chips.hidden) { chips.innerHTML = ''; this.stackDirty = true; return; }
    const names = ids.map((id) => OMENS[id].name);
    const label = [names.length ? `${names.length === 1 ? 'Omen' : 'Omens'}: ${names.join(', ')}` : '', heat ? `This delve: ${heat.name}` : '']
      .filter(Boolean).join('. ');
    // Batch 16 step 5e (4 of 8 testers, 19 Dec: "the small icons under my health bar" unread until a banner named them):
    // the chip says its word, "Omens" (or "Twist" when it holds only the
    // delve's twist, the Court's Mood: three 5zze testers read "Mood" as nothing), before its glyphs.
    chips.innerHTML = `<button type="button" class="omen-all" aria-label="${label}"><b class="omen-word" aria-hidden="true">${ids.length ? 'Omens' : 'Twist'}</b>`
      + ids.map((id) => `<span data-omen="${id}" style="--gc:${OMEN_ICON[id].color}">${pix(OMEN_ICON[id].px, 16)}</span>`).join('')
      + (heat ? `<span data-heat style="--gc:${HEAT_ICON[heat.id].color}">${pix(HEAT_ICON[heat.id].px, 16)}</span>` : '')
      + '</button>';
    const btn = chips.querySelector<HTMLButtonElement>('button')!;
    // Batch 19 step 4 (a Key's four to eight Omens were a wall of rules): a few words each, as on the Omens sheet. The whole
    // rules are in the pause menu.
    setTip(btn, () => ids.map((id) => `<b>${OMENS[id].name}</b><br>${OMENS[id].short}`)
      .concat(heat ? [`<b>This delve: ${heat.name}</b><br>${heat.short}`] : []).join('<br>'));
    // A longer list stays up longer: 4 s for one line, +2 s for each more, at most 12 s.
    const ms = Math.min(12000, 4000 + 2000 * (ids.length + (heat ? 1 : 0) - 1));
    setTipLife(btn, ms);
    btn.addEventListener('click', () => toggleTip(btn));
    this.stackDirty = true;
  }

  private hasOmens = false;
  /**
   * Batch 16 step 5zzo (three 5zzl testers would take the Omens row off a fight; Steve, 22 Dec 2026: "keep the ui tight"):
   * the chip shows between fights only. The pause menu lists the Omens at any time.
   */
  private tickOmens(fight: boolean): void {
    const chips = $('omenChips'), hide = !this.hasOmens || fight;
    if (chips.hidden === hide) return;
    chips.hidden = hide;
    const btn = chips.querySelector<HTMLElement>('button');
    if (hide && btn) hideTipFor(btn);
    this.stackDirty = true;
  }

  /** Briefly pulses an action button when it fires. */
  flashAbility(slot: number): void {
    const b = this.abButtons[slot];
    if (!b) return;
    b.classList.remove('flash');
    void b.offsetWidth;
    b.classList.add('flash');
  }

  /**
   * Batch 16 step 5x: a press that can't fire floats a short word over its button ("Ready in 3 s", "Needs 80 Heat",
   * "No cast to stop") and gives it a small shake, 1.4 s. A new note on the same button replaces the old one.
   */
  abNote(slot: number, text: string): void {
    const b = this.abButtons[slot];
    if (!b || !text) return;
    // Fixed on the page, not inside the tile: the tile clips its rounded cooldown sweep (overflow hidden).
    document.querySelector(`.abnote[data-slot="${slot}"]`)?.remove();
    // Batch 16 step 5zzz ("No cast to stop" printed across the button's own "Stops cast" tag): the note takes the tag's place.
    const tag = b.querySelector<HTMLElement>('.ftag');
    if (tag) tag.style.visibility = 'hidden';
    const n = document.createElement('span');
    n.className = 'abnote';
    n.dataset.slot = String(slot);
    n.setAttribute('role', 'status');
    n.textContent = text;
    document.body.appendChild(n);
    const r = b.getBoundingClientRect();
    const wd = n.offsetWidth;
    n.style.left = `${Math.round(Math.max(4, Math.min(innerWidth - wd - 4, r.left + r.width / 2 - wd / 2)))}px`;
    // On the tile's own top half: above it the note covered the next tile's name (320 px, 2x2 bar), and on the middle it
    // hid this tile's own name ("Ready in 3 s" over Flame Wave, 5zv small phone; batch 16 step 5zz). The name sits low.
    n.style.top = `${Math.round(r.top + (tag ? 2 : Math.max(2, Math.min(r.height * 0.18, r.height / 2 - n.offsetHeight))))}px`;
    b.classList.remove('denied');
    void b.offsetWidth;
    b.classList.add('denied');
    setTimeout(() => {
      // (A newer note on this button still holds the tag's place.)
      if (tag && n.isConnected) tag.style.visibility = '';
      n.remove(); b.classList.remove('denied');
    }, 1400);
  }

  bindRun(h: RunHandlers): void {
    this.handlers = h;
  }

  showRun(w: World): void {
    this.world = w;
    $('title').hidden = true;
    $('end').hidden = true;
    $('pause').hidden = true;
    $('draft').hidden = true;
    $('hud').hidden = false;
    $('actionbar').hidden = false;
    $('target').hidden = true;
    $('toasts').innerHTML = '';
    // The last run's banner ("Smolderhusk falls" lasts 3.2 s, the end screen comes 1.7 s after) must not carry into this one.
    this.clearBanner();
    // Batch 16 step 5n (kid, 20 Dec panel: "Cleared!" at 0:00 in delve 2's first room): the last run's ding kept its
    // .show class while the HUD was hidden, and a CSS animation starts over when its element is shown again.
    $('ding').classList.remove('show');
    this.dingLog = [];
    this.dingHeld = [];
    this.bannerLog = [];
    $('perf').hidden = !this.showPerf;
    this.buildBar(w.cls, w);
    this.showOmens(w);
    this.buildParty(w);
    $('heat').dataset.cls = w.cls;
    // Batch 16 step 5x (casual: "Resolve, skills spend it" still unread; new player: "is more Heat good?" until 80): the
    // bar answers a tap with the coach's own line (fuel, more is better, and the Emberwright's x2 from 80), and the
    // Emberwright's bar wears a notch where Overheat starts.
    setTip($('heat'), () => esc(WORD_LINES.heat(w)));
    $('heatMark').hidden = w.cls !== 'emberwright';
    $('heatMark').style.left = `${(100 * OVERHEAT.from) / MAX_HEAT}%`;
    this.draftShownFor = -1;
    this.draftRun = null;
    this.dealt = [];
    this.questKey = '';
    this.tick(w, { avg: 0, p95ms: 0 }, true);
  }

  tick(w: World, fps: { avg: number; p95ms: number }, force = false): void {
    const now = performance.now();
    if (!force && now - this.lastTick < 100) return;
    this.lastTick = now;
    if (this.popUntil >= 0 && w.time >= this.popUntil) this.hidePop();
    const p = w.player;
    $('hpFill').style.width = `${(100 * Math.max(0, p.hp)) / p.maxHp}%`;
    // G6: downed in a party, the health text says how to get back up and how far along it is.
    const rev = p.hp <= 0 && w.heroes.length > 1 ? Math.min(1, (p.reviveT ?? 0) / w.reviveSeconds) : -1;
    // G6 boss rule: once the party has used its pick-ups for this boss, nobody can revive you.
    const noRevive = rev >= 0 && w.revivesLeft <= 0;
    // Numbers only, so innerHTML is safe; the max sits in its own span so a narrow phone can drop it.
    // Batch 6 step 5: a bot on its way says who it is and about when you're up ("Cutwick: 4 s"). Names are class names.
    const coming = rev >= 0 && !noRevive ? rescuerOf(w, w.acting) : null;
    // Batch 16 step 5zb (5z panel, co-op duo: a bare "54%" / "Cutwick: 5 s" on the bar while down, no word): the words
    // "Reviving" and "Down" stay on every phone; at 340 px and under the rescuer's name drops ("Down · 5 s").
    const comingLine = coming && isBotAlly(w, coming.by) ? `<span class="hpwho">${esc(botName(w.heroes[coming.by].name))} in </span>${Math.max(1, Math.ceil(coming.secs))} s` : '';
    // Batch 16 step 5zzzx: nobody on the way in a bot party says why, not just "Down".
    const why = rev === 0 && !noRevive && !coming && w.fillBots > 0 ? NO_RESCUE[noRescueWhy(w, w.acting)] : undefined;
    const hpHtml = rev < 0 ? `<span>${Math.min(Math.round(p.maxHp), Math.ceil(Math.max(0, p.hp)))}<span class="hpmax"> / ${Math.round(p.maxHp)}</span></span>` : rev > 0 ? `<span>Reviving ${Math.round(rev * 100)}%</span>` : noRevive ? '<span>Down<span class="hplong"> · no revives left this boss</span></span>' : comingLine ? `<span>Down · ${comingLine}</span>` : why ? `<span>Down · ${why.text}<span class="hpwho">${why.more}</span></span>` : '<span>Down<span class="hplong"> · an ally can revive you</span></span>';
    // Phones show just "Down" / "45%" in the bar, so the how-to goes in a banner the moment you fall.
    const down = rev >= 0;
    // Phones hide the long health text, so the banner says it, and says it again if the party
    // spends its last boss pick-up while you're already down ("Stay put" would be stale).
    // Batch 16 step 5c (19 Dec panel: the casual went down twice without knowing which attack): the banner's title names
    // the blow the moment you fall ("Felled by Ground Pound (Morrowfang)", sim/mastery.ts blowLine); "You're down" when
    // nothing was recorded.
    // Batch 16 step 5zb (5z panel, co-op duo, cd-022-down2.png): the title and "Stay put: ..." ran side by side and into
    // each other, so the down banner always stacks, title over sentence (BannerShort.stack).
    if (this.compact && down && (!this.wasDown || (noRevive && !this.wasNoRevive))) this.banner(downTitle(p), noRevive ? 'No revives left this boss: cheer them on' : coming && comingLine ? `${this.fresh ? 'Stay put: ' : ''}${botName(w.heroes[coming.by].name)} is on the way` : this.fresh ? 'Stay put: an ally standing on you revives you' : '', false, undefined, { stack: true });
    this.wasDown = down;
    this.wasNoRevive = noRevive;
    if (hpHtml !== this.hpHtml) { this.hpHtml = hpHtml; $('hpText').innerHTML = hpHtml; }
    this.tickParty(w);
    this.fadeParty(w);
    const xpPct = (100 * p.xp) / p.xpToNext;
    $('xpFill').style.width = `${xpPct}%`;
    // Batch 16 step 5a: the badge fills from the bottom with the same XP the top rail shows, so it reads as a level
    // you are filling now (survivors-style), not a floor. Whole percents only, so the style changes a few times a level.
    const xpFillPct = Math.max(0, Math.min(100, Math.floor(xpPct)));
    if (xpFillPct !== this.badgeFill) { this.badgeFill = xpFillPct; $('level').style.setProperty('--fill', `${xpFillPct}%`); }
    // Batch 14 step 4b: the badge is the delve's own level (it starts at 1 each delve and earns Sparks), not the hero's
    // Lv on the hub. "Run" over it read as a run counter (fix 7b, 4 of 8 testers); "Lv" then meant two things (polish.md
    // W3), so batch 15 step 5 put a Spark mark over the number and kept "Lv" for the hero's alone; the 19 Dec panel still
    // read that as the hero's level (6 of 6), so step 13b put the word "Delve" over it; the 19 Dec batch 16 panel read
    // "DELVE n" as the floor (7 of 8: "dungeon level" is depth in most dungeon games). Batch 16 step 5a: "Run Lv" (the
    // word pair "Run level" here, on the draft header and on the end screen), and the badge fills with XP.
    if (this.runLevel !== p.level) {
      this.runLevel = p.level;
      $('levelN').textContent = String(p.level);
      $('level').setAttribute('aria-label', `Run level ${p.level}`);
    }
    // Batch 12 fix 9c (17 Dec panel): a Key run says which Key it is beside the clock, from its first frame (the
    // veteran's "Delve again" started +12 and nothing in the run said so). On the clock's line, not the goal line below
    // it: that one is the widest and a longer one squeezed the health bar at 320 px.
    $('timer').textContent = w.keyLevel > 0 && !w.stress ? `Key +${w.keyLevel} · ${fmt(w.time)}` : fmt(w.time);
    $('kills').textContent = String(w.kills);
    // Halls (keep it simple, Steve 25 Nov): a delve counts fights, not kills. Batch 18 step 5 ("keep the ui tight"): the
    // boss arena drops "· N slain" too; only the stress test counts.
    $('killsBit').hidden = !w.stress;
    tipWord($('timer'), w.keyLevel > 0 && !w.stress ? CHIP_TIPS.key(w.keyLevel, clock(keyPar(w.dungeonId))) : '');
    // Past a hero's first delves the level and the Omens chip show without their word (a tap still says it).
    $('hud').classList.toggle('past', !this.fresh);
    $('killsLabel').textContent = w.stress ? 'kills' : 'slain';
    let next = '';
    if (w.stress) next = 'Stress test';
    // Boss Rush: a leg's map route said "Fight 5 of 5" (boss-rush.md open item); the Rush counts bosses.
    else if (w.rush) next = `Boss ${w.rush.leg + 1} of ${w.rush.of}`;
    else if (w.hallsOn && w.phase !== 'fight') {
      // Phase 18 Halls H1: between fights on the map, the goal (the door guard is the one pack that can't be skipped).
      next = guardLine(w.halls!);
    } else if (w.hallsOn) next = ''; // In a fight the target frame says it all; the room's grates say why you can't leave.
    else if (w.phase === 'choose') next = `Choose a path · ${Math.ceil(w.phaseT)}`;
    // Step 5zx: count the fights the map holds (fightTally), not the route's slots (a two-fight map said "Fight 5 of 5").
    else if (w.phase === 'intro') next = fightSoon(w.fightNow(), w.fightTally().of, w.phaseT);
    else if (w.inShadow) next = `World boss shadow: ${Math.ceil(w.shadowLeft)}s left`;
    else if (this.bossFell) next = ''; // Batch 16 step 5zzzzv: "Finish the boss!" stayed up over her last words.
    else if (w.boilSteps > 0) next = 'Finish the boss!';
    // Batch 18 step 5: with the boss's own name and bar up, "Boss fight" says nothing.
    else if (w.bossIndex < 0 || $('target').hidden) next = fightWord(w.fightNow(), w.fightTally().of);
    setText($('next'), next);
    // Batch 16 step 5l (5 testers did not know "Door guard"): the goal line answers a tap with what it means.
    const goal = w.hallsOn && w.phase !== 'fight' && !w.stress && !w.rush ? goalTip(next) : '';
    tipWord($('next'), goal);

    // Heat and action bar. A slot that opens mid-run (the opening's Combustion at half her health, FIRST_DELVE.midFire)
    // rebuilds the bar; buildBar does nothing while the class, options and open slots are unchanged.
    this.buildBar(w.cls, w);
    $('heatFill').style.width = `${(100 * p.heat) / MAX_HEAT}%`;
    // Overheat (Emberwright): the bar runs white-hot while the fire does double damage.
    $('heat').classList.toggle('over', w.overheated);
    // Clarity pass (12 Dec, kid playtest): the bar says what it is for, not just its name. Overheat says what it gives.
    // Batch 15 step 13e (5 of 6 testers still asked what Heat and its number were): "skills spend it" says the number is
    // what a skill costs from, and Overheat names what doubles (WORD_LINES.heat: "From 80, your fire hits twice as hard").
    const how = w.time >= this.heatHowAt && w.time - this.heatHowAt < HEAT_HOW_TIME;
    const barWord = how ? (this.ember?.holding ? HEAT_BAR_HELD : HEAT_BAR_HOW) : w.overheated ? 'fire hits ×2!' : this.fresh ? heatBarLine(w.classDef.resource) : '';
    setHtml($('heatText'), `<span>${w.classDef.resource}${barWord ? `<i>${barWord}</i>` : ''}</span><b>${Math.floor(p.heat)}</b>`);
    // Batch 17 step 11l: inside Uncle Glut no button works, so none looks ready.
    const shut = inside(w);
    const kick = !shut && w.interruptTarget() >= 0;
    for (const b of [...this.abButtons, ...(this.rollButton ? [this.rollButton] : [])]) b.classList.toggle('shut', shut);
    this.abButtons.forEach((b, i) => {
      // A stored Blink charge (Hot Heels) makes the button ready while the cooldown runs.
      const cd = i === 1 && p.blinkCharges > 0 ? 0 : p.cds[i];
      const total = w.abilityCooldown(i);
      const gcd = !w.abilities[i].offGcd && p.gcd > 0 ? p.gcd / 0.4 : 0;
      const frac = cd > 0 ? cd / total : gcd;
      const cdEl = b.querySelector('.cd') as HTMLElement;
      cdEl.style.setProperty('--p', String(Math.min(1, frac)));
      setText(cdEl, cd > 0.05 ? (cd >= 1 ? String(Math.ceil(cd)) : cd.toFixed(1)) : '');
      // Batch 14 fix 7g: while the count shows it takes the icon's place, off the name (5e did this for Roll only).
      b.classList.toggle('cooling', cd > 0.05);
      b.classList.toggle('nores', p.heat < w.abilityCost(i));
      b.classList.toggle('hot', i === 3 && kick && cd <= 0);
    });
    if (this.rollButton) {
      const rc = Math.max(p.rollCd ?? 0, p.rollT ?? 0);
      const cdEl = this.rollButton.querySelector('.cd') as HTMLElement;
      cdEl.style.setProperty('--p', String(Math.min(1, rc / ROLL.cd)));
      setText(cdEl, rc > 0.05 ? rc.toFixed(1) : '');
      this.rollButton.classList.toggle('cooling', rc > 0.05);
      this.rollButton.hidden = matchMedia('(pointer: coarse)').matches && display.dodge === 'flick';
    }
    this.world = w;
    // Batch 16 step 5zzj (small phone, sp-011: the Run level tip it had opened sat over the foe's banner): a chip's tip
    // closes as a fight starts.
    const fight = w.state === 'running' && w.phase === 'fight';
    // The door choice ("Two doors: pick one") goes too: the door is picked, and it hid the room's own banner.
    if (fight && !this.wasFight) { hideTip(); if (document.getElementById('ipop')?.classList.contains('gold')) this.hidePop(); }
    this.wasFight = fight;
    this.tickOmens(fight);
    this.coach.runs = this.heroRuns?.() ?? 0;
    this.coach.busy = this.speaking !== undefined && this.speaking !== 'coach';
    this.coach.barAsks = this.barAsksQuench(w);
    this.coach.jarSaid = this.jarSaid;
    if (!$('pause').hidden || !$('draft').hidden) this.coach.hide();
    else this.coach.tick(w, this.abButtons, this.rollButton);

    this.updateTarget(w);
    this.updateQuests(w);
    this.updateBuffs(w);
    this.inFight = w.phase === 'fight';
    this.oneMessage();
    this.stackTop();
    this.placeBanner();
    this.tickDing();
    this.sayHead();
    this.placePop();

    if (this.showPerf) {
      $('perf').textContent = `${fps.avg.toFixed(0)} fps · p95 ${fps.p95ms.toFixed(1)} ms · ${w.aliveEnemies} enemies`;
    }
    // A banner waiting behind something more pressing keeps its time (a warning doesn't: it would be stale).
    if ($('banner').classList.contains('hush') && !this.lastWarn && this.bannerTimer) {
      const dt = now - this.tickedAt;
      // (A paused game doesn't tick: that gap moves its time on too, but isn't waiting.)
      if (this.speaking !== 'hold') this.hushedMs += Math.min(500, dt);
      if (this.hushedMs > BANNER_WAIT) this.bannerTimer = now - 1;
      else { this.bannerTimer += dt; if (this.bannerBriefAt) this.bannerBriefAt += dt; }
    }
    this.tickedAt = now;
    if (this.bannerBriefAt && now > this.bannerBriefAt) {
      this.bannerBriefAt = 0;
      $('banner').classList.add('brief');
      this.bannerTop = '';
      this.placeBanner();
    }
    if (this.bannerTimer && this.castOver()) this.bannerTimer = now - 1;
    if (this.bannerTimer && now > this.bannerTimer) {
      $('banner').classList.remove('show');
      this.bannerTimer = 0;
      this.bannerBriefAt = 0;
      // Let the old banner fade out before the follow-up comes in.
      if (this.bannerNext) this.bannerNextAt = now + 450;
    }
    if (this.bannerNextAt && now > this.bannerNextAt && this.bannerNext) {
      const next = this.bannerNext;
      this.bannerNextAt = 0;
      this.bannerNext = undefined;
      this.banner(next.title, next.sub, false, next.next, next);
    }
  }

  private narrow = matchMedia('(max-width: 560px)');
  private phone = matchMedia('(max-width: 560px), (max-height: 520px)');
  /** Phone-sized screen: shorter banners, icon-only HUD. */
  get compact(): boolean { return this.phone.matches; }
  /** A short portrait phone (320x568, 375x667): little room between the top HUD and the action bar. */
  private shortPhone(): boolean { return this.narrow.matches && window.innerHeight <= 700 && window.innerHeight > window.innerWidth; }
  private stacked = '';
  /**
   * L2: stackTop reads layout (getBoundingClientRect, offsetHeight), which forced a
   * full reflow on every HUD tick, 10 times a second (about 3% of the main thread at
   * 4x CPU throttle). Now it only measures after something it depends on changed size:
   * the top row (its height places #buffs), the buffs, target, route and party frames
   * (hiding one resizes it to 0), the window, or the narrow breakpoint.
   */
  private stackDirty = true;
  /** Batch 16 step 5zzk: whether a fight is on (stackTop keeps the party rows still through it), and their lowest top in it. */
  private inFight = false;
  private partyLow = 0;
  private stackWatch?: ResizeObserver;
  private watchStack(): void {
    if (this.stackWatch || typeof ResizeObserver === 'undefined') return;
    const dirty = () => { this.stackDirty = true; };
    // Restack right away: the observer runs after layout and before paint, so the reads are
    // cheap and the frames never overlap for a frame (waiting for the next tick lagged 100 ms).
    this.stackWatch = new ResizeObserver(() => { dirty(); this.stackTop(); this.sayHead(); });
    const fx = $('fxRow');
    for (const el of [fx.previousElementSibling, fx, $('target'), $('quests'), $('party')]) if (el) this.stackWatch.observe(el);
    addEventListener('resize', dirty);
    this.narrow.addEventListener('change', dirty);
  }

  /**
   * Phones: the target frame spans the screen, so it used to sit on top of the
   * buff chips (Kiln Brand's "stand in the gold circle!", Ward, Anvil Skin) and the
   * route line. Stack them instead: buffs, the target frame, the route, then party frames.
   */
  private stackTop(): void {
    this.watchStack();
    if (this.stackWatch && !this.stackDirty) return;
    this.stackDirty = false;
    const target = $('target');
    const quests = $('quests');
    const party = $('party');
    let key = '';
    let tTop = 0;
    let qTop = 0;
    if (this.narrow.matches) {
      tTop = Math.round($('fxRow').getBoundingClientRect().bottom + 6) + this.headDown;
      qTop = Math.max(118, target.hidden ? tTop : Math.round(tTop + target.offsetHeight + 6));
      key = `${tTop}:${qTop}:${quests.offsetHeight}:${target.hidden}:${party.hidden}:${this.inFight}`;
    }
    if (key === this.stacked) return;
    this.stacked = key;
    target.style.top = key ? `${tTop}px` : '';
    quests.style.top = key ? `${qTop}px` : '';
    // Co-op party frames go under the route line.
    const above = quests.offsetHeight ? quests : target.hidden ? $('fxRow') : target;
    // Batch 16 step 5zzk (5zze co-op duo: a cast bar pushed the rows down 23 px as a tap came in, and the heal was aimed
    // at the wrong friend): under a foe frame the rows leave room for its cast bar whether it shows or not, and in one
    // fight they only ever move down.
    const cast = target.hidden || !$('tCast').hidden ? 0 : CAST_BAR_ROOM;
    let pTop = Math.max(150, Math.round(above.getBoundingClientRect().bottom + 6 + cast));
    if (!this.inFight) this.partyLow = 0;
    else if (key) pTop = this.partyLow = Math.max(this.partyLow, pTop);
    party.style.top = key ? `${pTop}px` : '';
  }

  private bannerTop = '';

  /**
   * Phones: the banner sits at a fixed top, so a boss frame that grows a phase line and a cast
   * bar (landscape), or a target frame pushed down by two rows of buff chips (portrait), ran
   * under the banner. Push the banner below the frame and the chips while it shows.
   * Vision v2 (CP2): every other banner is one line just above the action bar (UI.banner 'line'), so it never covers
   * the fight; landscape phones, whose action bar fills the right side, keep it under the top row like a warning.
   */
  private placeBanner(): void {
    this.putBanner();
    this.sayHead();
  }

  private putBanner(): void {
    const b = $('banner');
    if (!b.classList.contains('show')) return; // keep its place while it fades out
    if (this.placeHead(b)) return;
    const target = $('target');
    let top = '', bottom = '', left = '';
    const landscape = !this.narrow.matches;
    const warn = b.classList.contains('warn');
    const line = b.classList.contains('line');
    const bar = $('actionbar');
    const barTop = bar.hidden ? 0 : bar.getBoundingClientRect().top;
    // Batch 16 step 5zzt (casual, 5zzr panel: a boss's warning covered the top half of "RESOLVE"): with party frames up,
    // a portrait phone's warning stands on the action bar's real top edge, resource words and all.
    // A line goes above the bar only while that keeps it clear of your hero, who stands about mid-screen: a short phone
    // (320x568) has its bar's top near the middle, so there the line goes under the top row instead.
    if (warn && !landscape && !$('party').hidden && barTop > 0) {
      bottom = `${Math.round(window.innerHeight - barTop + 6)}px`;
      top = 'auto';
    } else if (line && !(this.compact && landscape) && barTop - 8 - b.offsetHeight > window.innerHeight * 0.5 + 45) {
      bottom = `${Math.max(8, Math.round(window.innerHeight - barTop + 8))}px`;
      top = 'auto';
    } else if (this.compact && (landscape || $('party').hidden || line)) {
      // The stylesheet's own top: 68 px in landscape (HUD row + 60), max(21%, 164 px) in portrait.
      // Only ever push it lower: below the target frame and the buff chips (Planted, Warmth, Ward...).
      // A warning or a line (one slim line, design 25 Nov) sits right under the top row instead of in the upper band.
      const slim = warn || line;
      const base = slim ? Math.round($('pauseBtn').getBoundingClientRect().bottom + 6) : landscape ? 68 : Math.max(0.21 * window.innerHeight, 164);
      const buffs = $('buffs');
      const below = Math.round(Math.max(
        target.hidden ? 0 : target.getBoundingClientRect().bottom + 8,
        buffs.childElementCount || !$('omenChips').hidden ? $('fxRow').getBoundingClientRect().bottom + 6 : 0,
      ));
      if (below > base || slim) { top = `${Math.max(below, base)}px`; bottom = 'auto'; }
      // Batch 15 step 13f (co-op duo, 19 Dec): in a party on a short portrait phone the line went up under the target
      // frame, right over the party frames down the left. It keeps that height and starts right of the frames instead.
      const party = $('party');
      if (line && !landscape && !party.hidden && top !== '') {
        const pr = party.getBoundingClientRect();
        const y = parseFloat(top);
        if (pr.height && pr.bottom > y && pr.top < y + b.offsetHeight + 40) left = `${Math.round(pr.right + 6)}px`;
      }
    }
    const key = `${top}|${bottom}|${left}`;
    if (key === this.bannerTop) return;
    this.bannerTop = key;
    b.style.top = top;
    b.style.bottom = bottom;
    b.style.left = left;
    b.style.right = left ? '8px' : '';
    // Batch 17 step 11b (Hammerdeep tester, 320 wide in a party: "The Solder Pot  Br" ran off the screen): beside the
    // party frames the banner has only the room right of them, and its words are fitted again for that room, also when
    // the foe frame comes or goes while it is up.
    b.classList.toggle('beside', !!left);
    b.style.maxWidth = left ? `${window.innerWidth - parseFloat(left) - 8}px` : '';
    if (left !== this.fittedLeft && !this.fitting && !b.classList.contains('brief')) this.fitBanner();
    this.placeDing();
  }

  /**
   * Batch 16 step 5zzzp: the space the top HUD already takes in a fight on a portrait phone, from the chip row down to the
   * foe frame's health bar (`soft`: the chips and the foe's name; `row`: the name's row alone, the least a box there may be
   * so the frame's own top stays behind it). Undefined when there is no fight, or no foe frame and
   * `bare` isn't set.
   */
  private headSlot(bare = false): { top: number; left: number; width: number; soft: number; row: number } | undefined {
    if (!this.narrow.matches || window.innerWidth > window.innerHeight || this.world?.phase !== 'fight') return undefined;
    const target = $('target'), top = Math.round($('pauseBtn').getBoundingClientRect().bottom + 4);
    if (target.hidden) return bare ? { top, left: 8, width: window.innerWidth - 16, soft: 30, row: 30 } : undefined;
    const q = target.getBoundingClientRect(), hp = $('tFill').parentElement!.getBoundingClientRect();
    return { top, left: q.left, width: q.width, soft: Math.floor(hp.top - 1 - top) - this.headDown, row: Math.ceil(hp.top - q.top) };
  }

  /** How far (px) the foe frame steps down for what speaks over it (sayHead); below 0 it is drawn up. */
  private headDown = 0;
  /** How far (px) the frame is drawn up now: the camera keeps to where it hangs at rest, so a call doesn't move the view. */
  get headLift(): number { return Math.max(0, -this.headDown); }
  /** Something speaks from the top HUD now: a banner, a big word or an order. */
  get topSpeaks(): boolean { return this.headOrder || $('target').classList.contains('said') || ($('banner').classList.contains('show') && !$('banner').classList.contains('hush')); }
  /** An order chip speaks over the foe frame (oneMessage): it takes the room of the foe's name. */
  private headOrder = false;

  /**
   * Batch 16 step 5zzzy (casual and small phone, 5zzzt panel: banners over Cousin Fork's name and at times her health bar):
   * while a banner, a big word or an order speaks from the top HUD, the foe's name moves onto its health bar, and a frame
   * the words would reach into steps down, so whose bar it is and how full it is always stay in sight.
   * Batch 16 step 5zzzzh (both small phones, 5zzzzg panel: a one-line call in a box nearly 90 px tall): the box is as tall as
   * its words. The chips behind it wait, and the frame is drawn up to it, so a short call shows more of the fight, not less.
   */
  private sayHead(): void {
    const box = $('target'), b = $('banner'), d = $('ding');
    const banner = b.classList.contains('show') && !b.classList.contains('hush') && b.classList.contains('head');
    const ding = d.classList.contains('show') && d.classList.contains('head') && performance.now() - this.dingAt < DING_LIFE;
    // Measuring the slot lays the page out there and then, so not on the many ticks when nothing speaks (batch 19 step 1a).
    const slot = banner || ding || this.headOrder ? this.headSlot() : undefined;
    let down = 0, said = false;
    if (slot) {
      const el = banner ? b : ding ? d : undefined;
      said = !!el || this.headOrder;
      if (el === d) d.style.minHeight = `${slot.row}px`;
      if (el) down = el.offsetHeight - slot.soft;
    }
    box.classList.toggle('said', said);
    // Step 5zzzzzk (small phone: a job's chip read through "Ember set"): a big word with no foe frame under it stands on the
    // chips just the same, so they wait for it too.
    const bare = !slot && ding;
    $('fxRow').classList.toggle('wait', bare || (said && !this.headOrder));
    box.classList.toggle('order', this.headOrder);
    box.classList.toggle('slim', this.headOrder || down > 0 || (said && !$('tCast').hidden));
    if (down === this.headDown) return;
    this.headDown = down;
    this.stackDirty = true;
    this.stackTop();
  }

  /**
   * Batch 16 step 5zzzp (small phone, 5zzzm panel: "The Long Night!" covered the boss and the hero): while a foe's frame is
   * up, a banner speaks from the frame's own place, over the chips and the foe's name, never over the fight below it. The frame
   * steps down up to HEAD_DOWN for it (sayHead). False when it doesn't fit there (the first delve's long coach lines), and it takes its old place.
   */
  private placeHead(b: HTMLElement): boolean {
    const slot = this.headSlot(), was = b.classList.contains('head');
    if (slot) {
      b.classList.add('head');
      b.classList.remove('beside');
      const key = `head|${slot.top}|${slot.left}|${slot.width}|${slot.row}`;
      if (key !== this.bannerTop) {
        this.bannerTop = key;
        Object.assign(b.style, { top: `${slot.top}px`, bottom: 'auto', left: `${slot.left}px`, right: 'auto', width: `${slot.width}px`, maxWidth: 'none', minHeight: `${slot.row}px` });
        if (this.fittedLeft !== b.style.left && !this.fitting && !b.classList.contains('brief')) this.fitBanner();
      }
      if (b.offsetHeight <= slot.soft + HEAD_DOWN) { this.placeDing(); return true; }
    }
    if (was || slot) {
      b.classList.remove('head');
      b.style.width = b.style.minHeight = '';
      this.bannerTop = '';
    }
    return false;
  }

  /** The left edge (beside the party frames, '' for the whole width) the banner's words were last fitted for. */
  private fittedLeft = '';
  private fitting = false;

  /** Fits the banner's words to the room it has, and again if its new height moves it beside the party frames or away. */
  private fitBanner(): { one: boolean; full: boolean } {
    const b = $('banner');
    this.fitting = true;
    let fit = { one: false, full: false };
    for (let i = 0; i < 2; i++) {
      this.fittedLeft = b.style.left;
      fit = this.fitWords();
      this.bannerTop = '';
      this.placeBanner();
      if (b.style.left === this.fittedLeft) break;
    }
    this.fitting = false;
    return fit;
  }

  /** The foe the target frame shows (enemy index, -1 for none): on phones its name isn't repeated over its head. */
  targetShown = -1;

  /**
   * Batch 16 step 5zzzza (small phone, 5zzzt panel: "a health bar still read 63% under her words" after the Banked Queen
   * fell): the run's boss has fallen (GameScene.bossDeath), so the frame doesn't pass to a helper she left behind.
   */
  bossFell = false;

  private targetIndex(w: World): number {
    if (this.bossFell) return -1;
    if (w.bossIndex >= 0) {
      const b = w.enemies[w.bossIndex];
      if (b.alive && b.def.rank === 'boss') return w.bossIndex;
    }
    const p = w.player;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      if (!e.alive || (e.def.rank === 'normal' && !e.def.stationary)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > 700) continue;
      const score = d - (e.castId && w.canStop(e) ? 1000 : 0) - (e.def.rank === 'rare' ? 200 : 0);
      if (score < bestScore) { bestScore = score; best = i; }
    }
    return best;
  }

  /**
   * Batch 16 step 5zzzp (three of three testers didn't know what "Shared Pain +15%" over a foe meant): when a death heals
   * the foe in the frame, the frame says so beside the bar that jumped. 
   * Batch 16 step 5zzzzk (three testers saw a foe heal and not why; four of six call the Omen icons pictures with no words): the Omen
   * is named as it acts.
   */
  foeHealed(w: World, i: number, share: number): void {
    this.healedFoe = i;
    this.healedUntil = w.time + 2;
    this.healedWord = `${OMENS.sharedPain.name}: healed ${Math.max(1, Math.round(share * 100))}%`;
  }
  private healedFoe = -1;
  private healedUntil = -1;
  private healedWord = '';

  private updateTarget(w: World): void {
    const i = this.targetIndex(w);
    this.targetShown = i;
    const box = $('target');
    if (i < 0) {
      box.hidden = true;
      $('hud').classList.remove('vsboss', 'tgt');
      return;
    }
    const e = w.enemies[i];
    box.hidden = false;
    // Phones hide the route line while a target frame shows: the frame and "Fight 3 of 5" already say where you are.
    $('hud').classList.toggle('vsboss', e.def.rank === 'boss');
    $('hud').classList.add('tgt');
    box.style.setProperty('--tcolor', RANK_COLOR[e.def.rank]);
    const shadow = e.kind === 'worldShadow';
    const name = shadow && w.worldBoss ? `Shadow of ${worldBossLabel(w.worldBoss)}` : e.named >= 0 ? w.namedName(i) : e.def.name;
    $('tName').textContent = name;
    $('tPct').dataset.who = name; // shown while something speaks over the name (sayHead)
    // V3 (variety, 12 Dec): the remade Kiln Mother's frame names her version and what to do ("Breathing · get behind her").
    // Batch 3 step 4: the Dowager Bellows and the Glass Heir name theirs too ("Flowing · lean into the tide").
    const kmVer = bossVersion(e.kind, w.bossVariant, w.kmStage);
    // Batch 16 step 5zzzzp (both veterans, 5zzzzm panel: "Get behind her", "Break the gold-marked bellows" and "Stand in the
    // green!" at once): in the kiln she has no breath to get behind, so her version's order waits until she is out.
    const inKiln = e.kind === 'kilnMother' && w.kmStage === 2;
    // Step 5zzza: a Warded one with its shield up is "Named", and the state word (WARD_WORD) speaks of the shield.
    $('tTitle').textContent = e.named >= 0 ? (e.ward > 0 && AFFIXES[e.affix] === 'Warded' ? 'Named' : `Named · ${AFFIXES[e.affix]}`) : inKiln ? '' : kmVer ? (this.versionMet ? kmVer.name : '') 
      // Batch 15 step 13e: a job word ("CHARGER") says what the foe does and the answer instead (JOB_LINE).
      // One order at a time (step 5zzza): with its shield up the state word is the order, unless it is casting.
      : this.teach && !(e.ward > 0 && !e.castId) && e.def.title ? castJob(w, e) ?? jobLine(e.def.title)! : (e.def.stationary ? 'Objective' : '');
    // Panel 12 Dec: in stage 2 the Kiln Mother sits in the kiln and can't be hurt; three testers read her bar stuck at
    // 60% as "my hits do nothing". The frame says where she is and what to do instead.
    // (Step 5zzzzp: that is one line, #tNext below.)
    const wardWord = this.teach ? WARD_WORD.teach : WARD_WORD.fact;
    const extra = e.kind === 'maelra' && w.temper > 0 ? `Armor ×${w.temper}` : like(e.kind) === 'glassWarden' && e.aux2 > 0 ? MIRROR_WORD : e.ward > 0 ? wardWord : '';
    const phases = w.kmOpen && e.kind === 'kilnMother' ? 2 : BOSS_PHASES[e.kind] ?? 3; // the opening's short Kiln Mother has 2
    // YSMERETV2 stage 2: two flames, one bar (they share their health), and the frame says so.
    // Full-build playtest 13 Dec: the first second the Boil-over countdown shows, one banner says it's a deadline.
    if (this.teach && e.def.rank === 'boss' && w.boilSteps === 0 && this.boilWarned !== e.spawnedAt && bossClock(w, e, '') !== '') {
      this.boilWarned = e.spawnedAt;
      const b = boilWarning(e.kind);
      this.banner(b.title, b.sub);
    }
    // Panel 16 Dec (batch 8 step 5, kid words): the frame carried "Phase 1 of 2", "Next at 80%: Hounds" and the Boil-over
    // clock at once. It says one thing at a time: the clock (or Boil-over itself) first, then the next Fury step, and the
    // phase line only when neither shows. Live states (Warded, Stunned, In the kiln) still join whichever line shows.
    const plan = shadow ? null : furyPlan(w, e);
    const clock = e.def.rank === 'boss' && (w.boilSteps > 0 || bossClock(w, e, '') !== '');
    const showNext = this.teach && !!plan?.next && !clock;
    // Batch 18 step 5: past the first delves her bar's notches say where the next step is.
    const phaseLine = showNext || phases <= 1 || (plan && !this.fresh) ? '' : `Phase ${w.bossPhase} of ${phases}`;
    const state = e.kind === 'ysmeret' && w.ysStage === 2 && !w.boilSteps ? 'Two flames · one health' : e.def.rank === 'boss' ? (w.boilSteps > 0 ? boilState(w.boilSteps) : bossClock(w, e, phaseLine))  : e.stunT > 0 ? 'Stunned' : '';
    const healed = i === this.healedFoe && w.time < this.healedUntil ? this.healedWord : '';
    // Join with a dot ("Stunned · Break its shield", "Phase 2 of 3 · Armor ×3").
    $('tPhase').textContent = healed ? healed : state && extra ? `${state} · ${extra}` : state + extra;
    // Batch 16 step 5l: the frame's live state word answers a tap (Break its shield, Returns your hits, Armor).
    // Batch 16 step 5zzzzzt: so does every other word on the frame, and the notches on a boss's bar.
    const extraTip = !extra ? '' : extra === wardWord ? CHIP_TIPS.warded : extra === MIRROR_WORD ? CHIP_TIPS.mirrored : CHIP_TIPS.armor;
    const stateTip = !state ? '' : e.kind === 'ysmeret' && w.ysStage === 2 && !w.boilSteps ? CHIP_TIPS.flames
      : e.def.rank !== 'boss' ? CHIP_TIPS.stunned : clock ? CHIP_TIPS.boil : CHIP_TIPS.phase;
    tipWord($('tPhase'), healed ? `Omen: ${OMENS.sharedPain.name}. ${OMENS.sharedPain.text}` : [stateTip, extraTip].filter(Boolean).join(' '));
    const title = $('tTitle').textContent, affix = AFFIXES[e.affix];
    tipWord($('tTitle'), !title ? '' : e.named >= 0 ? CHIP_TIPS.trait(affix, AFFIX_TIP[affix])
      : kmVer && title === kmVer.name ? CHIP_TIPS.version(title) : title === 'Objective' ? CHIP_TIPS.objective : '');
    tipWord($('tNext'), showNext ? CHIP_TIPS.notches : '');
    tipWord($('tBar'), plan?.notches.length ? CHIP_TIPS.notches : '');
    if (shadow) {
      // The shadow can't die: its bar is the clock, and the number is damage dealt.
      $('tFill').style.width = `${(100 * w.shadowLeft) / 60}%`;
      $('tPct').textContent = `${Math.ceil(w.shadowLeft)}s · ${Math.round(w.shadowDamage).toLocaleString()} dmg`;
    } else {
      const pct = w.bossShare(e);
      $('tFill').style.width = `${100 * pct}%`;
      $('tPct').textContent = `${Math.ceil(pct * 100)}%`;
    }
    // Panel 12 Dec (follow-up 1b): notches where her next Crack and Fury steps land, and the next one's name.
    const notchKey = plan ? plan.notches.join(',') : '';
    const notches = $('tNotches');
    if (notches.dataset.key !== notchKey) {
      notches.dataset.key = notchKey;
      notches.innerHTML = plan ? plan.notches.map((f, k) => `<i${k === 0 ? ' class="next"' : ''} style="left:${(100 * f).toFixed(1)}%"></i>`).join('') : '';
    }
    const next = $('tNext');
    // Batch 16 step 5zz part 2 (5zv panel, min-maxer at Kiln t15: her bar sat at 60% for 19 s and "No effect" read as small
    // print, so she looked like she was tanking it): in the kiln her bar greys over and this line, in the frame's own
    // bigger gold, says she can't be hurt there and nothing more. It takes the "Next at" line's place (no Fury step lands in the kiln).
    $('target').classList.toggle('kilnLock', inKiln);
    next.hidden = !showNext && !inKiln;
    if (inKiln || (showNext && plan?.next)) {
      const html = inKiln ? KILN_LOCK_LINE : `Next at ${Math.round(plan!.next!.at * 100)}%: <b>${plan!.next!.name}</b>`;
      if (next.innerHTML !== html) next.innerHTML = html;
    }
    // QA 11 Dec (phone): a Warded boss sat at 49% for 12 s with only "Warded" in small text. Show the shield on the bar,
    // after her health (or over its end when it would run past full), so you can see it go down as you hit it.
    const ward = $('tWard');
    const share = shadow || e.ward <= 0 ? 0 : Math.min(1, w.bossShare(e, e.hp + e.ward) - w.bossShare(e));
    ward.hidden = share <= 0.002;
    if (!ward.hidden) {
      const hp = w.bossShare(e);
      ward.style.left = `${100 * Math.min(hp, 1 - share)}%`;
      ward.style.width = `${100 * share}%`;
    }
    const cast = $('tCast');
    if (e.castId) {
      cast.hidden = false;
      const stop = w.canStop(e) && !inside(w);
      cast.classList.toggle('kick', stop);
      $('tCastFill').style.width = `${(100 * e.castT) / e.castDur}%`;
      const touch = matchMedia('(pointer: coarse)').matches;
      $('tCastName').textContent = stop && this.teach ? castLine(w, e.castName, touch) : e.castName;
    } else cast.hidden = true;
  }

  private questKey = '';

  /** The dungeon route, like an MMO dungeon's boss list. */
  private updateQuests(w: World): void {
    const key = `${w.encounter}:${w.phase}${w.victory ? ':won' : ''}${w.halls ? `:${w.halls.done}:${w.halls.packs.map((p) => p.state[1]).join('')}` : ''}`;
    if (key === this.questKey) return;
    this.questKey = key;
    if (w.stress) { $('quests').innerHTML = ''; return; }
    if (w.hallsOn) {
      // Phase 18 Halls H1: the map's packs in path order (a side room only once you've met it), then the boss.
      const order = ['A', 'S', 'B', 'C', 'F', 'D', 'E'];
      // Steve, 23 Dec: it listed every pack, its answer and the boss from the first step. Now only what you have met.
      const packs = w.halls!.packs.filter((p) => !p.skipped && p.state !== 'asleep').sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
      const door = (p: (typeof packs)[number]) => (p.guard ? ' (door guard)' : '');
      const row = (name: string, done: boolean, now: boolean) => `<div class="q${done ? ' done' : ''}${now ? ' now' : ''}"><div class="qn">${name}</div></div>`;
      $('quests').innerHTML = `<h3>${w.dungeonDef.name}</h3>`
        + packs.map((p) => row(ENCOUNTERS[p.enc].name + door(p), p.state === 'cleared', p.state === 'awake')).join('')
        + (this.tipSeen?.(w.dungeonDef.boss) ? row(ENCOUNTERS[w.dungeonDef.boss].name, false, false) : '');
      return;
    }
    $('quests').innerHTML = `<h3>${w.dungeonDef.name}</h3>` + w.route.map((id, i) => {
      if (!this.teach && i > w.encounter) return '';
      const def = ENCOUNTERS[id];
      // Batch 17 step 11f: a fallen boss is no fight still to win (her name tag stood over her last words).
      const done = i < w.encounter || w.victory;
      const now = i === w.encounter && !w.victory;
      // L1: the first delve's coach line replaces the fight's tip here too.
      const tip = this.teach ? coachLine(id, w.unlocked(3) ? w.abilities[3].name : undefined, w.abilities[0]?.name, w.rematch ? w.abilities[FIRST_DELVE.upgrade.slot]?.name : undefined, PLANT.classes.includes(w.cls)) ?? def.tip : '';
      return `<div class="q${done ? ' done' : ''}${now ? ' now' : ''}"><div class="qn">${def.name}</div>${now && tip ? `<div class="qp">${tip}</div>` : ''}</div>`;
    }).join('');
  }

  private updateBuffs(w: World): void {
    const p = w.player;
    const out: string[] = [];
    // Batch 16 step 5zzj (casual, cas-027: "Vents open" and "Split Flame" at once): one boss order at a time, the lowest
    // rank first. Where to be right now, then what is on you, then the gold circles (the floor marks those as well).
    const orders: { rank: number; html: string }[] = [];
    const order = (rank: number, html: string) => { orders.push({ rank, html }); };
    // Gold soak circles: the Kiln Mother's Brand, or a group boss's vents (owner -2), which need one hero in each.
    const soak = w.telegraphs.find((t) => t.alive && t.kind === 'soak');
    // The Pressworks' Downstroke (owner -3) wants one hero who isn't Pressed under the plate; a Pressed hero stays out.
    const press = soak?.owner === -3 ? downstrokeLine(w, soak.turn ?? -1) : '';
    // The Hoard: a swallowed hero can't act; everyone else has to break the Craw in time.
    const gulp = w.dungeonId === 'hoard' ? w.heroes.findIndex((h) => (h.player.swallowT ?? 0) > 0) : -1;
    if (gulp >= 0) {
      const left = Math.ceil(w.heroes[gulp].player.swallowT ?? 0);
      order(2, `<span class="buff debuff"${tipAttr(CHIP_TIPS.swallowed)}>${w.heroes[gulp].player === p ? insideChip(left) : `${w.heroes[gulp].name} swallowed ${left}s`}</span>`);
    }
    // The Flue (raid 4): your Decree's clock, and how to pass it; once passed, how long you're Spent. Allies' seals
    // show on their party frames.
    if (w.dungeonId === 'flue') {
      const mine = w.regentDecree.find((d) => d.hero === w.acting);
      if (mine) order(3, `<span class="buff debuff"${tipAttr(CHIP_TIPS.decree)}>Decree ${Math.ceil(mine.t)}s</span>`);
      else if ((p.spentT ?? 0) > 0) out.push(`<span class="buff"${tipAttr(CHIP_TIPS.spent)}>Spent ${Math.ceil(p.spentT ?? 0)}s: you can't take a Decree</span>`);
    }
    // Steve, 23 Dec: the chip names the thing and counts it down; what to do about it is yours to find.
    if (soak) {
      const left = Math.max(0, Math.ceil(soak.dur - soak.t));
      order(5, `<span class="buff debuff"${tipAttr(press && (p.pressedT ?? 0) > 0 ? CHIP_TIPS.pressed : soakTip(soak.owner))}>${press || `${soakName(soak.owner, soak.cause)} ${left}s`}</span>`);
    }
    // TOGETHER spread: every hero carries a mark that bursts on whoever is near (and feeds the boss's adds).
    if (w.tgMarkT > 0) order(4, `<span class="buff debuff"${tipAttr(CHIP_TIPS.spread)}>${w.tgName} ${Math.ceil(w.tgMarkT)}s</span>`);
    // Batch 16 step 5l (20 Dec panel, 5 testers): every chip carries a one-line tip (data-tip, sim/content/chiptips.ts);
    // a tap on #buffs shows it (UI constructor), a hold or hover too.
    const abText = (name: string) => w.abilities.find((a) => a.name === name)?.text ?? w.classDef.abilities.find((a) => a.name === name)?.text ?? '';
    if (p.shieldT > 0) out.push(`<span class="buff" style="--bc:#8fd8ff"${tipAttr(CHIP_TIPS.shielded)}>Shielded</span>`);
    if (p.hasteT > 0) out.push(`<span class="buff" style="--bc:#ffb04a"${tipAttr(CHIP_TIPS.hotHeels)}>Hot Heels</span>`);
    if (p.bastionT > 0) out.push(`<span class="buff" style="--bc:#ffd27a"${tipAttr(`Anvil Skin: ${abText('Anvil Skin')}`)}>Anvil Skin</span>`);
    if (p.sanctT > 0) out.push(p.canopy ? `<span class="buff" style="--bc:#a8d0ff"${tipAttr(`Canopy: ${w.abilityText(2)}`)}>Canopy</span>` : `<span class="buff" style="--bc:#ffd27a"${tipAttr(`Sanctuary: ${w.abilityText(2)}`)}>Sanctuary</span>`);
    if (p.brilliance >= 1) out.push(`<span class="buff" style="--bc:#fff2b0"${tipAttr(CHIP_TIPS.stored + (w.rank('noon') > 0 ? CHIP_TIPS.storedNoon : ''))}>Stored dmg +${Math.floor(p.brilliance)}</span>`);
    if (p.ward > 0.5) out.push(`<span class="buff" style="--bc:#dfe7f2"${tipAttr(CHIP_TIPS.ward(Math.ceil(p.ward)))}>Ward ${Math.ceil(p.ward)}</span>`);
    if (this.fresh && !inside(w) && w.unlocked(2) && p.heat >= w.abilityCost(2) && p.cds[2] <= 0) out.push(`<span class="buff" style="--bc:#ff8a3d"${tipAttr(CHIP_TIPS.ready(w.abilities[2].name, w.classDef.resource))}>${w.abilities[2].name} ready</span>`);
    // The Pressworks: Pressed means stay out of the next Downstroke.
    if ((p.pressedT ?? 0) > 0 && !press) out.push(`<span class="buff" style="--bc:#ff6a5a"${tipAttr(CHIP_TIPS.pressed)}>Pressed ${Math.ceil(p.pressedT ?? 0)}s</span>`);
    // Mythic and Treasure powers stand all run. Batch 16 step 5l: they come before the timed set chips, so on a narrow
    // phone a set proc folds into "+N" instead of pushing the gear chip out (the veteran saw "Banked Heart" turn into
    // "Planted" mid-fight: the Mythic had folded and the proc took its place).
    // Past the first few delves they aren't listed: they never change in a run, and the Bags name them.
    if (this.fresh) for (const m of w.loadout.mythics) {
      if (m === 'phoenixFeather' && w.revived) continue;
      // The later places' rules only act at one boss's move: no standing buff chip.
      if (MYTHICS[m].court) continue;
      out.push(`<span class="buff" style="--bc:#ff9a3d"${tipAttr(CHIP_TIPS.gear(MYTHICS[m].name, effectText(m, w.loadout.ranks?.[m])))}>${MYTHICS[m].name}</span>`);
    }
    // Verb sets: show the timed bonuses while they run.
    const setChip = (text: string, set: Parameters<typeof setChipTip>[0], piece: 0 | 1, both = false) => `<span class="buff" style="--bc:${SET_COLOR}"${tipAttr(setChipTip(set, piece, both, w.loadout.ranks?.[set]))}>${text}</span>`;
    // The share this hero's hits get, at the rank of the set's Treasure they wear.
    const share = (set: Parameters<typeof setShare>[0], base: number) => setShare(set, base, w.loadout.ranks?.[set]);
    if ((p.kbT ?? 0) > 0) out.push(setChip(`Kilnstopper ${share('kilnbreaker', SET_TUNING.kbDamage)}`, 'kilnbreaker', 0));
    if (p.surge) out.push(setChip('Tidewalker surge', 'tidewalker', 1));
    if ((p.gwT ?? 0) > 0) out.push(setChip(`Glarewarden ${share('glarewarden', SET_TUNING.gwDamage)}`, 'glarewarden', 1));
    if ((p.coverT ?? 0) > 0) out.push(setChip('Covered', 'kinbound', 0));
    if ((p.bondT ?? 0) > 0) out.push(setChip(`Kinbound ${share('kinbound', SET_TUNING.knBond)}`, 'kinbound', 1));
    if ((p.relayT ?? 0) > 0) out.push(setChip(`Relayer ${share('relay', SET_TUNING.rlDamage)}`, 'relay', 0));
    if ((p.freedT ?? 0) > 0) out.push(setChip(`Crawsplitter ${share('crawsplitter', SET_TUNING.csFreed)}`, 'crawsplitter', 1));
    // The Furnace Regent's Summons (court version): 2.5 s to get inside his gold ring, or take the hit.
    if (w.summonsT > 0 && w.bossIndex >= 0 && p.hp > 0) {
      const e = w.enemies[w.bossIndex];
      const inside = (e.x - p.x) ** 2 + (e.y - p.y) ** 2 <= SUMMONS.radius ** 2;
      if (inside) out.unshift(`<span class="buff"${tipAttr(CHIP_TIPS.summons)}>Summons: inside the ring</span>`);
      else order(0, `<span class="buff debuff"${tipAttr(CHIP_TIPS.summons)}>Summons ${Math.ceil(w.summonsT)}s</span>`);
    }
    // The Brimming (Grandmother Slag's phase 2): are you safe on an island, and for how long, or burning in the pit?
    if (w.islands.some((s) => s.t > 0) && p.hp > 0) {
      const d2 = (s: { x: number; y: number }) => (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
      const on = w.onIsland(p.x, p.y) ? w.islands.filter((s) => s.t > 0).sort((a, b) => d2(a) - d2(b))[0] : undefined;
      if (on && on.t > BRIM.warn) out.unshift(`<span class="buff"${tipAttr(CHIP_TIPS.islands)}>Island sinks in ${Math.ceil(on.t)}s</span>`);
      else order(1, on ? `<span class="buff debuff"${tipAttr(CHIP_TIPS.islands)}>Island sinks in ${Math.ceil(on.t)}s</span>`
        : `<span class="buff debuff"${tipAttr(CHIP_TIPS.islands)}>The pit burns</span>`);
    }
    if ((p.spentT ?? 0) > 0 && w.setCount('handover') >= 3) out.push(setChip(`Handover ${share('handover', SET_TUNING.hoDamage)}`, 'handover', 1));
    if (p.planted && w.setCount('wrackrider') >= 2) out.push(setChip('Planted', 'wrackrider', 0, w.setCount('wrackrider') >= 3));
    // Hearthkeeper: Warmth as five embers; at full Warmth with 3 pieces the chip glows (the 8% cut is on).
    if (w.setCount('hearthkeeper') >= 2) {
      const n = p.warmth ?? 0;
      const cut = n >= SET_TUNING.hkMax && w.setCount('hearthkeeper') >= 3;
      const embers = Array.from({ length: SET_TUNING.hkMax }, (_, k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('');
      out.push(`<span class="buff warmth${n > 0 ? ' lit' : ''}${cut ? ' full' : ''}" style="--bc:#ffab52" data-tip="Warmth ${n} of ${SET_TUNING.hkMax}: +${Math.round(n * SET_TUNING.hkDamage * 100)}% damage${cut ? `, ${Math.round(SET_TUNING.hkCut * 100)}% less damage taken` : ''}">${pix(SET_ICON.hearthkeeper, 16)}Warmth<span class="em">${embers}</span>${cut ? `<b>-${Math.round(SET_TUNING.hkCut * 100)}%</b>` : ''}</span>`);
    }
    // Down, there is nothing to dodge: the down banner says who is coming.
    // Nor once the boss has fallen (batch 17 step 11f: "stand in the gold circle!" stayed up over her last words).
    this.orderHtml = p.hp > 0 && !w.victory ? orders.sort((a, b) => a.rank - b.rank)[0]?.html ?? '' : '';
    const job = p.hp > 0 ? w.emberJob : null;
    this.ember = job && { left: job.embers.filter((e) => !e.set).length, holding: w.carrying(w.acting), up: w.enemies.filter((e) => e.alive && e.pack === job.pack).length, taking: job.embers.some((e) => !!e.t && Math.hypot(e.x - p.x, e.y - p.y) <= EMBER_JOB.holdR) };
    this.hearth = p.hp > 0 ? w.hearthJob : null;
    // Batch 16 step 5zzq (5zzl survivors fan: down, "the screen just said Reviving 53%"): once the down banner has gone
    // (or a warning holds it back), one chip says what felled you until you are up. It takes the other chips' place:
    // nothing they say matters while you are down.
    const ban = $('banner').classList;
    const said = ban.contains('show') && !ban.contains('hush') && this.bannerCur?.title === downTitle(p);
    this.chipsHtml = p.hp > 0 || w.heroes.length < 2 ? out.join('') : !said && p.lastHurtBy ? `<span class="buff felled"${tipAttr(felledWhat(p.lastHurtBy))}>${esc(downTitle(p))}</span>` : '';
  }

  private drawBuffs(html: string): void {
    // The Map button or the Omen chip coming or going changes the row's room, so the chips are laid out again.
    const map = document.getElementById('hallsMapBtn');
    const mapUp = this.narrow.matches && !!map && !map.hidden;
    const key = `${mapUp ? map!.textContent : ''}|${$('omenChips').hidden ? '' : 'o'}|${html}`;
    if (key !== this.buffsHtml) {
      this.buffsHtml = key;
      $('buffs').innerHTML = html;
      this.wholeChips(mapUp);
      this.fitBuffs();
      // Batch 17 step 11p: the "+1 more" the fold adds is a chip too: whole, or left off.
      if (mapUp) this.cutChips().forEach((c) => c.remove());
    }
  }

  private buffsHtml = '';

  /**
   * Batch 16 step 5zzq: beside the Map button (between fights) a chip shows its words whole or not at all. A chip still
   * too wide on two lines first gets the Omen chip's word's room, then is left off until the button goes.
   */
  private wholeChips(mapUp: boolean): void {
    const row = $('fxRow');
    row.classList.remove('tight');
    if (!mapUp) return;
    if (!this.cutChips().length) return;
    row.classList.add('tight');
    this.cutChips().forEach((c) => c.remove());
  }

  /**
   * The chips whose words run past them. The words' own box, not scrollWidth: that counts a chip's tap area (::before,
   * 2 px past its sides) as cut words, so every chip was left off between fights. Beside the Map button index.html turns
   * the "..." off: with it on, this box ends at the dots, and "Wa... 55" measured as whole (batch 17 step 11p).
   */
  private cutChips(): HTMLElement[] {
    const words = document.createRange();
    return ([...$('buffs').children] as HTMLElement[]).filter((c) => {
      words.selectNodeContents(c);
      // Inside its border, where the browser clips with the dots off (with them on it cut at the padding: batch 16 step 5zzzl, "Phoe... Feather").
      const cs = getComputedStyle(c), z = c.offsetWidth ? c.getBoundingClientRect().width / c.offsetWidth : 1;
      return words.getBoundingClientRect().right > c.getBoundingClientRect().right - parseFloat(cs.borderRightWidth) * z + 0.5;
    });
  }

  /**
   * Narrow phones: keep the buff chips to one row. A second row (Shielded, Ward, a set's proc,
   * a Mythic...) pushed the target frame and party frames down into the banner and the action
   * bar. The chips that don't fit fold into a "+N" chip; hold it to list them.
   */
  private fitBuffs(): void {
    if (!this.narrow.matches) return;
    const box = $('buffs');
    const kids = [...box.children] as HTMLElement[];
    if (kids.length < 2) return;
    const row = kids[0].offsetTop;
    // Batch 16 step 5l (tap check, 430x932 Kiln): the Halls Map button sits at the right end of the chip row, over the
    // last chip ("+7" took no tap). Chips that would run under it fold too.
    const map = document.getElementById('hallsMapBtn');
    const mr = map && !map.hidden && map.getClientRects().length ? map.getBoundingClientRect() : null;
    const br = box.getBoundingClientRect();
    const limit = mr && mr.top < br.top + kids[0].offsetHeight && mr.bottom > br.top ? mr.left - 6 : Infinity;
    const past = (el: HTMLElement) => el.offsetTop > row + 2 || el.getBoundingClientRect().right > limit;
    if (!past(kids[kids.length - 1])) return;
    const more = document.createElement('span');
    more.className = 'buff more';
    const folded: string[] = [];
    box.appendChild(more);
    // Fold from the end (set procs come last; then Mythics and Treasures; the soak warning comes first).
    const tips: string[] = [];
    for (let i = kids.length - 1; i > 0 && (past(more) || past(kids[i])); i--) {
      folded.unshift(kids[i].textContent ?? '');
      tips.unshift(kids[i].getAttribute('data-tip') || (kids[i].textContent ?? ''));
      kids[i].remove();
      // Batch 16 step 5x (min-maxer, veteran: "+1" beside Banked Heart read as Banked Heart's own count): "+N more".
      more.textContent = `+${folded.length} more`;
    }
    more.setAttribute('aria-label', folded.join(', '));
    // Batch 16 step 5l (veteran, 3 of 3: the "+N" chip did nothing on a tap): it lists each folded chip's line.
    setTip(more, () => `<b>${CHIP_TIPS.more}</b>${tips.map((t) => `<br>${esc(t)}`).join('')}`);
  }

  /** Loot toast: what dropped and whether it was worn right away (never at a cost in health or damage, World.pickUp). */
  toast(it: Item, equipped: boolean, delta: number): void {
    const el = document.createElement('div');
    el.className = 'toast' + (equipped ? ' up' : '');
    el.style.setProperty('--rc', RARITY[it.rarity].color);
    // Phones show the short form on one line (".ts"); the rarity is in the colour.
    el.innerHTML = `${lootPic(it)}<b>${it.name}</b> <span class="sub tr">${RARITY[it.rarity].name}</span>`
      + `<div class="sub tl">${equipped ? `Equipped, upgrade +${delta}` : 'Sent to your bags'}</div>`
      + `<span class="sub ts">${equipped ? `\u25B2 +${delta}` : 'to bags'}</span>`;
    const box = $('toasts');
    box.prepend(el);
    // Batch 16 step 5zzzzv (320 px, Large text: "The Hearthkeepe"): a word wider than its box takes the picture's room too.
    const nm = el.querySelector('b')!;
    if (nm.scrollWidth > nm.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1) el.classList.add('wide');
    while (box.children.length > 4) box.lastChild!.remove();
    // Batch 17 step 7: it is hidden while a Spark pick is up (index.html), so that time doesn't count: a drop that came
    // with the pick was gone before anyone could read it.
    let left = 4500;
    const step = (): void => {
      if ($('draft').hidden) left -= 500;
      if (left > 0) setTimeout(step, 500); else el.remove();
    };
    setTimeout(step, 500);
  }

  /** Batch 16 step 5zs part 2: the line a party-row tap shows (hero `k`, or -1 for the aim taken off). */
  aimNote(w: World, k: number): void {
    if (k < 0) return this.ding(AIM_WORDS.off);
    const name = isBotAlly(w, k) ? botName(w.heroes[k].name) : w.heroes[k].name;
    this.ding(AIM_WORDS.on(w.abilities[0].name, name));
  }

  /** Batch 16 step 5zzk: the aimed heal went off without healing the friend: their row says why, where a heal's "+84" floats. The row stays aimed. */
  aimMiss(k: number, full: boolean): void {
    const r = this.partyRows.find((x) => x.hero === k);
    if (!r) return;
    r.heal.textContent = full ? AIM_WORDS.full : AIM_WORDS.far;
    r.el.classList.remove('healed', 'missed');
    void r.el.offsetWidth;
    r.el.classList.add('missed');
  }

  /**
   * A big word ("Cleared!"). Batch 16 step 5zzzp (small phone: "Tinderback falls!" and "Ember set · 2 left" printed over a
   * hit's name on the hero): in a fight on a portrait phone it speaks from the top HUD too (headSlot), and waits its turn
   * behind a banner or an order there, up to DING_WAIT.
   */
  ding(text: string): void {
    const at = performance.now();
    this.dingLog = [...this.dingLog.filter((d) => at - d.at < DING_READ && d.text !== text), { text, at }];
    this.dingNext = undefined;
    if (this.headSlot(true) && this.headBusy()) { this.dingNext = { text, until: performance.now() + DING_WAIT }; return; }
    this.dingAt = performance.now();
    const d = $('ding');
    d.textContent = text;
    d.classList.remove('show');
    void d.offsetWidth;
    d.classList.add('show');
    this.placeDing();
    this.sayHead();
  }

  /**
   * Batch 17 step 11p (Smeltery tester, 320 wide: "Echo: Plate Shift" printed across the party's names): where the word
   * would run over the party frames on a portrait phone, it stands right of them instead, smaller and on two lines.
   */
  private placeDing(): void {
    const d = $('ding');
    d.classList.remove('beside');
    const slot = this.headSlot(true);
    d.classList.toggle('head', !!slot);
    d.style.left = d.style.width = d.style.minHeight = '';
    if (slot) {
      Object.assign(d.style, { visibility: '', top: `${slot.top}px`, left: `${slot.left}px`, width: `${slot.width}px`, minHeight: `${slot.row}px` });
      return;
    }
    this.dingTop();
    const party = $('party');
    if (!this.narrow.matches || party.hidden) return;
    const pr = party.getBoundingClientRect();
    // Offsets, not the drawn box: the word is scaled while it pops in.
    d.style.right = 'auto';
    const wide = d.offsetWidth;
    d.style.right = '';
    if (!pr.height || (window.innerWidth - wide) / 2 >= pr.right || d.offsetTop >= pr.bottom || d.offsetTop + d.offsetHeight <= pr.top) return;
    d.classList.add('beside');
    d.style.left = `${Math.round(pr.right + 6)}px`;
    this.dingTop(pr.top);
  }

  /** The word waiting its turn in the top HUD, and when the one on screen came up. */
  private dingNext?: { text: string; until: number };
  /** The words of the last few moments, and those the Spark cards covered: they are said once the cards are gone (step 5zzzzs). */
  private dingLog: { text: string; at: number }[] = [];
  private dingHeld: string[] = [];
  private dingAt = -Infinity;

  /** Something more pressing than a big word speaks: a banner, a warning or an order. */
  private headBusy(): boolean {
    return $('banner').classList.contains('show') || (!!this.speaking && this.speaking !== 'coach');
  }

  /** Every tick: the waiting word comes up when it is free to, and one a banner cuts off in its first moment waits again. */
  private tickDing(): void {
    const d = $('ding'), now = performance.now();
    if (!$('draft').hidden) {
      // Batch 16 step 5zzzzs (casual, 5zzzzm panel: a chest's Spark "came with no card"; its "Chest: ..." line ran out under
      // the next cards): what was said as the cards came up waits for them to go.
      this.dingHeld.push(...this.dingLog.filter((q) => now - q.at < DING_READ).map((q) => q.text));
      this.dingLog = [];
      if (this.dingHeld.length) d.classList.remove('show');
      return;
    }
    if (this.dingHeld.length && this.world?.state === 'ended') this.dingHeld = [];
    // (Not over a mid-screen order such as "Two doors: pick one".)
    if (this.dingHeld.length && !this.dingNext && now - this.dingAt > DING_LIFE && document.getElementById('ipop')?.hidden !== false) {
      // Batch 16 step 5zzzzzp ("Chest: Ward, rank 2" came up after rank 3 was taken on those cards): the rank is old by now.
      const text = this.dingHeld.shift()!.replace(/^(Chest: .+), rank \d+$/, '$1');
      this.ding(text);
      this.dingLog = [];
      return;
    }
    // Nothing waits and nothing speaks (most ticks): don't measure the slot, it lays the page out (batch 19 step 1a).
    if (!this.dingNext && !this.headBusy()) return;
    if (!this.headSlot(true)) { this.dingNext = undefined; return; }
    if (this.headBusy()) {
      if (now - this.dingAt < DING_READ && d.classList.contains('show') && $('banner').classList.contains('show')) this.dingNext ??= { text: d.textContent ?? '', until: now + DING_WAIT };
      if ($('banner').classList.contains('show')) d.classList.remove('show');
    } else if (this.dingNext) {
      const { text, until } = this.dingNext;
      this.dingNext = undefined;
      if (now < until) this.ding(text);
    }
  }

  /** The word's height on the screen: keeps "Cleared!" clear of the encounter banner when both show at once. `beside`: the top of the party frames it stands beside. */
  private dingTop(beside?: number): void {
    const d = $('ding');
    const b = $('banner');
    d.style.visibility = '';
    d.classList.toggle('under', b.classList.contains('show'));
    if (!b.classList.contains('show')) { d.style.top = beside === undefined ? '' : `${Math.round(beside)}px`; return; }
    const br = b.getBoundingClientRect();
    let top = br.bottom + (beside === undefined ? 16 : 6);
    // Phones: the banner can sit just above the action bar (portrait with party frames, or a 4-line banner
    // in landscape), and "Cleared!" below it landed on the Heat bar and ability buttons. Tuck it into the
    // gap if there is one, otherwise put it above the banner. With no room either side the banner already
    // says the next fight is on, so the ding sits this one out rather than covering the HUD.
    const bar = $('actionbar');
    if (!bar.hidden) {
      const maxTop = bar.getBoundingClientRect().top - 8 - d.offsetHeight;
      if (top > maxTop) {
        if (maxTop >= br.bottom + 2) top = maxTop;
        else {
          top = br.top - 8 - d.offsetHeight;
          const above = ['target', 'party', 'pauseBtn'].map((id) => $(id)).filter((e) => !e.hidden && e.getClientRects().length > 0)
            .reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
          if (top < above + 4) d.style.visibility = 'hidden';
        }
      }
    }
    d.style.top = `${Math.round(top)}px`;
  }

  /** 1.0 CP4 step 2: the mark on a draft card that is a held Blueprint not yet picked ('' for none; main.ts sets it). */
  bpMark: (id: string) => string = () => '';

  showDraft(w: World): void {
    // Re-render only when a new set of choices appears.
    const key = w.player.level * 100 + w.player.pendingLevels + (w.choices.length ? 0 : 50) + (w.choices[0]?.relic ? 25 : 0);
    if (!$('draft').hidden && this.draftShownFor === key) return;
    this.draftShownFor = key;
    const cards = $('cards');
    // Batch 16 step 5zzzk: the second Spark of a deal comes from the cards on screen, so they all keep their places. The one
    // taken says so; with a rank left it can be taken again.
    const took = w.player.dealTook;
    // A Spark that completed a Fusion became it on the spot (World.leftOfDeal): the Fusion stands in that card's place.
    const made = took ? w.choices.find((c) => !c.relic && TALENTS[c.id].fusion?.includes(took)) : undefined;
    const same = !!took && w.choices.length > 0 && this.dealt.some((d) => d.id === took) && w.choices.every((c) => c === made || this.dealt.some((d) => d.id === c.id));
    const shownAt = performance.now();
    const spent = same ? this.dealt : [];
    // Step 5zzzr: a deal can give three, so every card taken from it so far says so, not only the last one.
    if (same) {
      const d = this.dealt.find((x) => x.id === took)!;
      if (made) d.id = made.id;
      else d.taken = true;
    }
    const had = (id: string) => same && !!this.dealt.find((d) => d.id === id)?.taken;
    if (!same) this.dealt = [];
    cards.innerHTML = '';
    const touch = matchMedia('(pointer: coarse)').matches;
    // Past the first few delves a stop shows its cards and nothing on how to pick one (client/mystery.ts).
    $('draftHint').textContent = !this.fresh ? '' : touch ? 'Tap a card to pick it. Hold it for details.' : 'Tap a card, or press 1, 2 or 3';
    $('draftHint').classList.remove('lit');
    if (!w.choices.length) {
      // Co-op: you've picked; the run resumes when the rest of the party has.
      cards.innerHTML = '<div class="muted" style="padding:24px;text-align:center">Waiting for the rest of your party to catch their Sparks.</div>';
      $('draftLevel').textContent = 'Level up';
      $('draftTitle').textContent = 'Waiting for your party';
      $('draftHint').textContent = '';
      $('draft').hidden = false;
      return;
    }
    if (w.choices[0].relic) {
      // 1.0 CP2: after the door guard, pick 1 of 2 Relics. Grey box: plain cards in the Spark draft's frame.
      w.choices.forEach((c, i) => {
        const def = RELICS[c.relic!];
        const btn = document.createElement('button');
        btn.className = 'card relic';
        // CP4 step 4: a Relic Blueprint carries the same mark as a Blueprint Spark until it has been picked once.
        const mark = this.bpMark(c.relic!);
        // Top ten step 5: the Sealed Jar's swap deals the Relic held first; picking it keeps it.
        const kept = !!w.player.relicSwap && c.relic === w.player.relic;
        btn.innerHTML = `<div class="key">${i + 1}</div><span class="gtile tglyph">${relicPix(def.id)}</span><div class="branch"><span class="bn">${kept ? 'Keep your Relic' : 'Lasts this delve'}</span></div><div class="name">${def.name}${mark ? `<span class="bpm"${tipAttr(mark === 'Blueprint' ? BLUEPRINT_WORD : CHIP_TIPS.newCard)}>${mark}</span>` : ''}</div><div class="text">${def.text}</div>`;
        btn.addEventListener('click', () => this.handlers?.onPick(i));
        setTip(btn, () => `<b>${def.name}</b><br>${def.text}<br><span class="tip-m">Yours for the rest of this delve.${mark ? ' Unlocked by a Blueprint you found.' : ''}</span>`);
        cards.appendChild(btn);
      });
      this.blueprintWord(w.choices.map((c) => c.relic!));
      $('draftLevel').textContent = w.player.relicSwap ? 'The Sealed Jar breaks' : 'The door guard falls';
      $('draftTitle').textContent = w.player.relicSwap && w.player.relic ? 'Keep or swap your Relic' : 'Pick a power for this delve';
      $('draft').hidden = false;
      return;
    }
    w.choices.forEach((c, i) => {
      const def = TALENTS[c.id as TalentId];
      const color = BRANCH_COLOR[def.branch];
      const btn = document.createElement('button');
      // 1.0 CP2: one card in each draft changes how you play (SPARKS change) until you catch one of the three.
      const change = isChangeSpark(c.id as TalentId);
      // Top ten step 2: a Fusion card looks like a play-changer and says what it fused; a part card says what it fuses with.
      const fused = def.fusion;
      // Design 11 Dec (playtest): the first delve's cards don't hint at Fusions. It named a card the new player had
      // never seen, on top of a draft already full of new words. The hint starts with delve 2.
      const fuses = fused || w.firstDelve ? [] : fusesWith(c.id as TalentId).filter((f) => !w.rank(f.fusion));
      // 13 Dec clarity pass 7 (kid playtest): "Fuses with X" on every part card was a line he skipped. The card line now
      // shows only when it matters this pick: you already hold the other half, so taking this card brings a stronger
      // card. A part whose other half you don't hold says "Fuses with X" in its hold tip only.
      const ready = fuses.filter((f) => w.rank(f.other) > 0);
      const fuseLine = fused ? `Joins ${TALENTS[fused[0]].name} + ${TALENTS[fused[1]].name}` : ready.length ? `With your ${ready.map((f) => TALENTS[f.other].name).join(' or ')}: brings a stronger card` : '';
      const fuseTip = fuses.length && !ready.length ? `Fuses with ${fuses.map((f) => TALENTS[f.other].name).join(' or ')}: hold both and a stronger card comes.` : '';
      btn.className = 'card' + (change || fused ? ' capstone' : '');
      const mark = this.bpMark(c.id);
      btn.style.setProperty('--branch', color);
      // Batch 16 step 5e (kid, 19 Dec: "Rank 1 of 3" unread): a first rank says it can be taken again.
      const rank = had(c.id) ? `Taken · again for ${def.maxRank < 99 ? `rank ${c.nextRank}` : 'more'}` : def.maxRank < 99 && def.maxRank > 1 ? `Rank ${c.nextRank} of ${def.maxRank}${c.nextRank === 1 ? (this.fresh ? ' · take again for more' : '') : !/Rank \d/.test(def.text) ? ' · adds more' : ''}` : '';
      btn.innerHTML = `<div class="key">${i + 1}</div>${talentTile(def.branch, color, change, 60, false, false)}<div class="branch"><span class="bn">${BRANCH_DOES[def.branch]}</span>${change ? '<span class="cap">Changes play</span>' : fused ? '<span class="cap">Fusion</span>' : ''}</div><div class="name">${def.name}${mark ? `<span class="bpm"${tipAttr(mark === 'Blueprint' ? BLUEPRINT_WORD : CHIP_TIPS.newCard)}>${mark}</span>` : ''}</div><div class="text">${def.text}</div>${fuseLine ? `<div class="fuse">${fuseLine}</div>` : ''}<div class="meta"><div class="rank">${rank}</div></div>`;
      if (had(c.id)) btn.classList.add('taken');
      // A double tap on a card takes it once: the same card listens again after a moment.
      btn.addEventListener('click', () => { if (same && c.id === took && performance.now() - shownAt < 400) return; if (this.draftRun) this.draftRun.took = def.name; this.handlers?.onPick(i); });
      const tip = (def as { tip?: string }).tip ?? def.text;
      const why = change ? 'Changes how you play. You catch one of these per delve: taking it closes the other two.' : fused ? 'A Fusion: you hold both its Sparks, and they keep working.' : fuseLine || fuseTip;
      const found = mark ? 'Unlocked by a Blueprint you found.' : '';
      if (!same) this.dealt.push({ id: c.id, card: btn });
      else if (c === made) { this.dealt.find((d) => d.id === c.id)!.card = btn; btn.classList.add('made'); }
      setTip(btn, () => `<b>${def.name}</b>${rank ? ` · ${rank}` : ''}<br>${tip}${why ? `<br><span class="tip-m">${why}</span>` : ''}${found ? `<br><span class="tip-m">${found}</span>` : ''}<br><span class="tip-m">${HELP.bothKinds}</span>`);
      cards.appendChild(btn);
    });
    spent.forEach((d, i) => {
      if (w.choices.some((c) => c.id === d.id)) return;
      const gone = d.card.cloneNode(true) as HTMLButtonElement;
      gone.disabled = true;
      gone.classList.add('taken', 'gone');
      gone.querySelector('.key')?.remove();
      gone.querySelector('.fuse')?.remove();
      gone.querySelector('.rank')!.textContent = 'Taken';
      cards.insertBefore(gone, cards.children[i] ?? null);
    });
    // The opening (opening.md, first level-up): the draft says what a Spark is, in place of the level line.
    // 12 Dec playtest: "last pick" read as the delve's last pick when another level brings another; say nothing at one.
    const firstPick = w.firstDelve && w.player.level <= 2;
    const sparkLine = (w.player.dealTakes ?? 1) > 1 ? OPENING_LINES.draftTwo : OPENING_LINES.draft;
    // Batch 14 fix 7b: "Delve level N" ties the HUD's level badge to this delve; the first such draft a hero sees also says
    // it starts over, so a climbing badge isn't read as runs or as the hero's own level.
    // Batch 16 step 5a: "Run level N", the HUD badge's word pair, and the first level-up a hero sees says what a level
    // brings once ("Run level 2: a Spark"), in the opening above its Spark line too. A new seen-key ('runLevel', was
    // 'delveLevel'), so a hero who met the old words meets these once.
    // Batch 16 step 5g: a run of drafts at one level counts "Pick 1 of 2", "Pick 2 of 2" (was "2 picks", then nothing),
    // and the second names the Spark just taken; its cards slide in fresh, so a new draft doesn't read as the same one.
    const pending = w.player.pendingLevels;
    const run = this.draftRun;
    const more = !!run && run.level === w.player.level && pending >= 1 && pending < run.left;
    if (!more) this.draftRun = pending > 1 ? { level: w.player.level, of: pending, took: '', left: pending } : null;
    // The Sealed Jar's Spark comes at the same level as the last pair: a run that showed its last pick is over.
    if (this.draftRun) this.draftRun.left = pending;
    const of = this.draftRun?.of ?? 1;
    // Step 5zx (5zv panel, casual: "PICK 1 OF 2" over three cards read as a card count): it counts Sparks, so it says so.
    const pickWord = of > 1 ? ` · Spark ${of - pending + 1} of ${of}` : '';
    cards.classList.remove('again');
    if (more && !same) { void cards.offsetWidth; cards.classList.add('again'); }
    cards.classList.toggle('same', same);
    // The once-only "Run level N: a Spark" line waits for a single pick (a run of picks counts them instead).
    const resetLine = this.fresh && !firstPick && of === 1 && this.tipSeen && this.markTip && !this.tipSeen('runLevel');
    if (resetLine) this.markTip!('runLevel');
    $('draftLevel').textContent = firstPick || resetLine ? `Run level ${w.player.level}: a Spark`
      : `Run level ${w.player.level}${pickWord}`;
    if (more && !same && run!.took && !firstPick && !resetLine) {
      $('draftLevel').insertAdjacentHTML('beforeend', `<br>Took ${run!.took}. ${pending > 1 ? `${pending} more Sparks.` : 'One more Spark.'}`);
    }
    // Their own lines: at 320 px "· back to 1 next delve" wrapped one word onto a second line.
    // Batch 16 step 5zk (new player, 5zf panel: "RUN LEVEL 2: A SPARK SPARKS ARE POWER-UPS..." read as one run-on line,
    // nmp-009-draft1.png): the opening's line is plain words under the caps, like the reset note.
    if (firstPick) $('draftLevel').insertAdjacentHTML('beforeend', `<br><span class="eb-note">${sparkLine}</span>`);
    // Batch 16 step 5n (new player, 20 Dec panel): "Back to level 1 next delve" read as odd at that moment; say whose
    // level starts over.
    // Batch 16 step 5r (small phone panel, 5o, 320 Large text: "three lines of small green caps" over the title): the
    // note is plain words under the caps, one line.
    if (resetLine) $('draftLevel').insertAdjacentHTML('beforeend', `<br><span class="eb-note">${RUN_LEVEL_RESET}</span>`);
    // Batch 16 step 5zzd (5zza panel, new player: Blink came at level 2, and delve 2 opened on a Spark draft before the
    // bar's "New" tag was read): the first draft after a new skill says what it is, once (seen-key abTold).
    const told = this.newSkillNote(w);
    if (told) $('draftLevel').insertAdjacentHTML('beforeend', `<br><span class="eb-note">${esc(told)}</span>`);
    // Batch 4 step 4 (kid panel 14 Dec: never held a card, so never read one): the first draft says it, lit.
    if (firstPick) {
      $('draftHint').textContent = touch ? OPENING_LINES.draftHold : OPENING_LINES.draftHover;
      $('draftHint').classList.add('lit');
    } else if (this.fresh && this.tipSeen && this.markTip && !this.tipSeen('sparkWord')) {
      // Batch 14 fix 7f (18 Dec panel: "Spark" with no line): a hero whose first draft isn't the opening's (a save from
      // before it, a skipped opening) gets the opening's line once, lit, where the hold hint goes.
      $('draftHint').textContent = `${sparkLine} ${touch ? OPENING_LINES.draftHold : OPENING_LINES.draftHover}`;
      $('draftHint').classList.add('lit');
    }
    if (this.tipSeen && this.markTip && !this.tipSeen('sparkWord')) this.markTip('sparkWord');
    else this.blueprintWord(w.choices.map((c) => c.id));
    const takes = w.player.dealTakes ?? 1;
    // Batch 16 step 5zzzzs (casual, 5zzzzm panel: "Catch three Sparks" with three cards, "no choice"): a card with ranks left
    // can be taken again (World.leftOfDeal), which nothing said before the first tap.
    if (this.fresh && !same && !firstPick && takes > 1 && takes >= w.choices.length && w.choices.some((c) => !c.relic && TALENTS[c.id].maxRank > c.nextRank)) {
      $('draftHint').textContent = SAME_AGAIN;
      $('draftHint').classList.add('lit');
    }
    // Batch 16 step 5zzzzzp (casual: "Catch three Sparks" over three cards is no choice; veteran: the second screen looked
    // like the first): with as many picks as cards the title says what the choice is, and the next title comes in lit.
    const spread = !same && !firstPick && takes > 1 && takes >= w.choices.length && w.choices.some((c) => !c.relic && TALENTS[c.id].maxRank > c.nextRank);
    $('draftTitle').classList.remove('next');
    if (same) { void $('draftTitle').offsetWidth; $('draftTitle').classList.add('next'); }
    $('draftTitle').textContent = spread ? `${takes > 2 ? 'All three' : 'Both'}, or one twice` : same ? (takes > 1 ? 'Now two more' : 'Now one more') : takes > 2 ? 'Catch three Sparks' : takes > 1 ? 'Catch two Sparks' : 'Catch a Spark';
    // Top ten step 14: a Boss Rush door says which boss is next.
    if (w.rush) $('draftLevel').textContent = `Boss Rush · boss ${w.rush.leg + 1} of ${w.rush.of}${w.player.pendingLevels > 1 ? ` · ${w.player.pendingLevels} picks` : ' · last pick'}`;
    $('draft').hidden = false;
  }

  /**
   * Batch 16 step 5zzd: "New skill on your bar: Blink. <its first sentence>" for the first new skill (end screen named it,
   * not pressed yet) this draft hasn't told; marks it told. '' when there is none.
   */
  private newSkillNote(w: World): string {
    if (!this.tipSeen || !this.markTip) return '';
    const cls = w.cls;
    for (let i = 0; i < w.abilities.length; i++) {
      if (i === INTERRUPT_SLOT || !w.unlocked(i)) continue;
      if (!this.tipSeen(`abNew:${cls}:${i}`) || this.tipSeen(`abSeen:${cls}:${i}`) || this.tipSeen(`abTold:${cls}:${i}`)) continue;
      this.markTip(`abTold:${cls}:${i}`);
      const a = w.abilities[i];
      return newSkillLine(a.name, this.fresh ? a.text : '');
    }
    return '';
  }

  /** Batch 16 step 5e: the skills an end screen just named as new wear a "New" tag on the next run's bar (buildBar). */
  private markNewSkills(cls: ClassId, slots: number[]): void {
    for (const i of slots) if (i !== INTERRUPT_SLOT) this.markTip?.(`abNew:${cls}:${i}`);
  }

  /**
   * Batch 16 step 5e (veteran, min-maxer, 19 Dec: the BLUEPRINT tag on a Spark card was never explained, and neither held
   * the card for its tip): the first draft that shows a Blueprint mark says what it is once, lit, in the hold-hint line.
   */
  private blueprintWord(ids: string[]): void {
    if (!this.fresh || !this.tipSeen || !this.markTip || this.tipSeen('bpWord')) return;
    const mark = ids.map((id) => this.bpMark(id)).find((m) => m === 'Blueprint');
    if (!mark) return;
    this.markTip('bpWord');
    $('draftHint').textContent = BLUEPRINT_WORD;
    $('draftHint').classList.add('lit');
  }

  hideDraft(): void {
    if ($('draft').hidden) return;
    $('draft').hidden = true;
    this.draftShownFor = -1;
  }

  setPaused(p: boolean, w?: World): void {
    if (p && w) this.showRunPicks(w);
    if (p) this.showBannerLog();
    // Panel 12 Dec (bug hunter): quitting in the Deeper Door's room cost its stake with no word. Its room is a fall if
    // you leave, so the button says so.
    if (p && w) $('quitBtn').textContent = w.deeper === 1 && w.state !== 'ended' ? 'Quit run (counts as a fall)' : 'Quit run';
    $('pause').hidden = !p;
  }

  /** Short phones (13 Dec): the banners this delve showed shortened, in full, newest first. */
  private showBannerLog(): void {
    const box = $('pauseLog');
    box.hidden = !this.bannerLog.length;
    box.innerHTML = box.hidden ? '' : '<div class="po-h">Recent messages</div>'
      + this.bannerLog.slice().reverse().map((l) => `<div class="po"><span><b>${esc(l.title)}</b><i>${esc(l.sub)}</i></span></div>`).join('');
  }

  /** CP2 Kiln panel (27 Nov): the pause menu names this delve's Relic and the Sparks caught so far. */
  private showRunPicks(w: World): void {
    const box = $('pauseRun');
    const relic = w.player.relic ? RELICS[w.player.relic] : undefined;
    const ids = (Object.keys(w.talents) as TalentId[]).filter((id) => (w.talents[id] ?? 0) > 0 && TALENTS[id]);
    box.hidden = !relic && !ids.length;
    if (box.hidden) { box.innerHTML = ''; return; }
    const spark = (id: TalentId) => {
      const def = TALENTS[id];
      const n = w.talents[id] ?? 0;
      return `<span class="ps" style="--gc:${BRANCH_COLOR[def.branch]}">${pix(BRANCH_ICON[def.branch], 24)}<b>${def.name}</b>${def.maxRank > 1 && n > 1 ? ` <em>${def.maxRank >= 99 ? 'x' : ''}${n}</em>` : ''}</span>`;
    };
    box.innerHTML = (relic ? `<div class="po-h">Relic</div><div class="po">${relicPix(relic.id, 32)}<span><b>${relic.name}</b><i>${relic.text}</i></span></div>` : '')
      + (ids.length ? `<div class="po-h">Sparks this delve</div><div class="ps-list">${ids.map(spark).join(' ')}</div>` : '');
  }

  /** The rest of the current banner chain (what shows after this banner), if any. */
  pendingBanner(): BannerNext | undefined {
    return this.bannerNext;
  }

  /** `full` is for lines the player must read whole (the first delve's coach): phones show every line, held a bit longer. */
  /**
   * A warning banner (a cast, a wave or an arena event that is about to land). Design's rule (25 Nov): on phones a
   * warning must never cover the fight while it runs, so it is one slim line just under the top HUD (title and sub
   * side by side, the sub shrunk to fit) instead of the two-line card. Other screens get the usual banner.
   */
  // Batch 16 step 5zzzzf (5zzzzb small phone: "Quench it" stayed up after the Snuff had ended, and Quench answered "No cast
  // to stop"): `cast` is the cast the line asks you to stop; the line goes the moment that cast does (castOver).
  // Steve, 23 Dec 2026: `sub` is a fact about the move (who it is on) or, in the opening, what to do. A move the foe
  // frame's cast bar already names, with nothing to add, needs no warning of its own.
  warn(title: string, sub = '', next?: BannerNext, cast?: { index: number; id: string }): void {
    if (heroDown(this.world)) return; // no orders to a downed hero (batch 16 step 5zzzx)
    if (!sub && this.onCastBar(title)) return;
    this.warnNext = this.compact;
    // Batch 16 step 5zzzzzb (5zzzzy panel, both casuals: "On you" alone over the boss's bar, "On me what?"): only the
    // opening's lines, whole sentences, may leave the name to the cast bar.
    this.warnSaid = this.compact && !!sub && this.teach && this.onCastBar(title);
    this.warnFrom = true;
    this.banner(title, sub, false, next);
    this.bannerCast = cast;
  }

  /** The foe's cast the banner on screen asks you to stop, if it does. */
  private bannerCast: { index: number; id: string } | undefined;
  /** That cast is over (stopped, landed or its caster fell), so there is nothing left to stop. */
  private castOver(): boolean {
    const c = this.bannerCast, e = c && this.world?.enemies[c.index];
    return !!c && !(e?.alive && e.castId === c.id);
  }

  /**
   * A warning that shows now and puts the banner it cuts off back up right after it, if that one isn't a warning and
   * `keep` takes its title. The opening's Fire Rings reminder comes every cast: it used to wipe "The Kiln Mother boils
   * over" (or one of her lines) when the two landed within a second of each other, so the player never read it.
   * (Not a timed call like "Cracked! Hit her now": 3 s later it would be wrong.)
   */
  warnFirst(title: string, sub: string, keep: (title: string) => boolean, cast?: { index: number; id: string }): void {
    const b = $('banner');
    const shown = b.classList.contains('show') && !b.classList.contains('warn') && !this.lastWarn && keep($('bannerTitle').textContent ?? '');
    const cur: BannerNext | undefined = shown ? { ...(this.bannerCur ?? { title: $('bannerTitle').textContent ?? '', sub: $('bannerSub').textContent ?? '' }), next: this.bannerNext } : this.bannerNext;
    this.warn(title, sub, cur && cur.title !== title ? cur : undefined, cast);
  }

  /** Batch 16 step 5zzzzp: the frame's cast bar says "tap Quench!" (updateTarget), so the coach needn't say it over your hero. */
  private barAsksQuench(w: World): boolean {
    const i = this.targetIndex(w), e = i >= 0 ? w.enemies[i] : undefined;
    return this.teach && !!e?.castId && w.canStop(e) && !inside(w) && quenchReady(w);
  }

  /** Batch 16 step 5zzzzp: the Sealed Jar's own banner is up (it names the jar and says how to break it). */
  get jarSaid(): boolean { return $('banner').classList.contains('show') && this.bannerCur?.title === JAR_BANNER; }

  /**
   * Batch 16 step 5zzo (casual, 5zzl panel, would take off "the mid-screen banner that repeats the top warning"): true
   * while the target frame's cast bar already names this attack, so a phone's warning with nothing to add stays away.
   */
  onCastBar(title: string): boolean {
    const w = this.world, i = w ? this.targetIndex(w) : -1;
    const e = i >= 0 ? w!.enemies[i] : undefined;
    return !!e?.castId && e.castName === title.replace(/!$/, '');
  }

  private warnNext = false;
  private warnSaid = false;
  /** The banner on screen came from warn() (on a big screen a warning has no .warn class to tell it by). */
  private lastWarn = false;
  private warnFrom = false;

  /** When the Quench pop goes away, in game seconds (w.time), or -1 while none shows. */
  private popUntil = -1;

  /**
   * The payoff for stopping a cast (CP3 panel, 27 Nov: two testers Quenched and saw nothing they read as "interrupted";
   * the floating text over the foe is small and gone in a second). A big "Interrupted!" mid-screen with what was
   * stopped, held 1.4 s of game time so it lasts as long as the moment does (and a paused game keeps it up).
   */
  interruptPop(w: World, castName: string, by: number, staggered: boolean): void {
    // Batch 17 step 11n (Strongroom tester: "Quenched!" over their own "No cast to stop"): a friend's names them.
    // In the big word, as that is all that shows beside a banner (oneMessage).
    const what = castName ? `${castName} stopped` : 'Cast stopped';
    // Batch 16 step 5q: the pop says the banners' verb ("Quench its Ground Pound" -> "Quenched!"), not a third word.
    this.midPop(w, quenchedWord(w, by), staggered ? `${what}. Staggered: double damage` : what, 1.4, '');
  }

  /** A big mid-screen line with a small sub line under it, held `secs` of game time. `tone` '' is the interrupt blue, 'gold' the gold of a choice. */
  midPop(w: World, title: string, sub: string, secs: number, tone: '' | 'gold'): void {
    let el = document.getElementById('ipop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ipop';
      el.setAttribute('role', 'status');
      el.innerHTML = '<b></b><span></span>';
      document.body.appendChild(el);
    }
    el.className = tone || 'cheer';
    el.querySelector('span')!.textContent = sub;
    // Restart the pop-in animation when a second pop lands while the first still shows.
    const b = el.querySelector('b')!;
    b.textContent = title;
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
    el.hidden = false;
    this.popUntil = w.time + secs;
    this.oneMessage();
    this.placePop();
  }

  /** Where the mid-screen pop's words are (page px), while one shows: GameScene keeps hit names and call-outs off them. */
  popBox: { left: number; top: number; right: number; bottom: number } | undefined;

  /**
   * The pop stands at a third of the screen, clear of other words (batch 16 step 5zzt; small phone, 5zzr panel: "You rise
   * again!" over the foe's bar): under the foe frame, under a banner that still speaks, and clear of the party frames.
   * Read every tick while it shows, as a foe frame or cast bar can open under it. A phone on its side has no room to move it.
   */
  private placePop(): void {
    const el = document.getElementById('ipop');
    if (!el || el.hidden) { this.popBox = undefined; return; }
    const portrait = innerHeight > innerWidth || !this.compact;
    const [b, span] = [el.children[0] as HTMLElement, el.children[1] as HTMLElement];
    const seen = (id: string): DOMRect | undefined => { const q = $(id); const r = q.hidden ? undefined : q.getBoundingClientRect(); return r && r.height > 0 ? r : undefined; };
    let left = '';
    let top = Math.round(innerHeight * 0.34);
    const read = (): { left: number; top: number; right: number; bottom: number } => {
      // Laid-out sizes: the pop-in animation scales the words, which a bounding box would count.
      const x0 = left ? parseFloat(left) : 0, mid = (x0 + (left ? innerWidth - 8 : innerWidth)) / 2;
      const half = Math.max(b.offsetWidth, el.classList.contains('bare') ? 0 : span.offsetWidth) / 2;
      return { left: mid - half, right: mid + half, top, bottom: top + el.offsetHeight };
    };
    const hits = (r: DOMRect | undefined): r is DOMRect => { const p = read(); return !!r && p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top; };
    const place = (beside: boolean): void => {
      el.classList.toggle('beside', beside);
      el.style.left = left;
      el.style.right = left ? '8px' : '';
    };
    place(false);
    // Batch 16 step 5zzk (heroedge5zzf at 320x568: "Two doors" sat right over the hero): on a short portrait phone a
    // gold pop goes up under the chip row, clear of the hero at mid-screen.
    if (el.classList.contains('gold') && this.shortPhone()) top = Math.round($('fxRow').getBoundingClientRect().bottom + 8);
    const party = seen('party'), ban = $('banner');
    if (portrait) {
      for (const q of [seen('target'), seen('quests')]) if (hits(q)) top = Math.round(q.bottom + 8);
      if (party && hits(party)) {
        // A short phone has no room under the frames (your hero stands there): beside them, in smaller words.
        if (this.shortPhone()) { left = `${Math.round(party.right + 6)}px`; place(true); } else top = Math.round(party.bottom + 8);
      }
    }
    if (ban.classList.contains('show') && !ban.classList.contains('hush') && hits(ban.getBoundingClientRect())) top = Math.round(ban.getBoundingClientRect().bottom + 6);
    el.style.top = `${top}px`;
    this.popBox = read();
  }

  private hidePop(): void {
    const el = document.getElementById('ipop');
    if (el) el.hidden = true;
    this.popUntil = -1;
    this.popBox = undefined;
  }

  /** The boss (by its spawn time) whose Boil-over countdown banner has shown (boilWarning). */
  private boilWarned = -1;

  banner(title: string, sub: string, full = false, next?: BannerNext, brief: BannerShort = {}): void {
    const { short, shortTitle, unlisted, oneLine, stack, taunt } = brief;
    if (phaseTitle(title) && heroDown(this.world)) sub = '';
    const mustRead = full;
    this.bannerMustRead = full;
    const warn = this.warnNext;
    this.lastWarn = this.warnFrom;
    this.bannerCast = undefined;
    $('banner').classList.toggle('said', this.warnSaid);
    this.warnNext = false;
    this.warnSaid = false;
    this.warnFrom = false;
    // Vision v2 (CP2): every banner that isn't a phone warning is one line above the action bar (placeBanner), so the
    // intro and fight banners no longer sit over the fight. Title and sub side by side, the sub shrunk to fit.
    const line = !warn;
    const b = $('banner');
    $('bannerTitle').textContent = title;
    const subEl = $('bannerSub');
    subEl.textContent = sub;
    subEl.style.fontSize = '';
    this.bannerCur = { title, sub, short, shortTitle, unlisted, oneLine, stack, taunt };
    b.classList.add('show');
    b.classList.toggle('warn', warn);
    b.classList.toggle('line', line);
    // The last banner's wrapping goes first: its height would decide where this one is placed.
    b.classList.remove('full', 'brief', 'warn2', 'line2', 'stack');
    // Placed now, not on the next tick, so it doesn't flash at the stylesheet's spot first.
    this.fitting = true;
    this.bannerTop = '';
    this.placeBanner();
    const { one, full: long } = this.fitBanner();
    // A follow-up shows once this banner times out, unless another banner takes its place first (a boss's waiting
    // line stays queued: "Combustion is lit!" right after a Fire Rings warning used to lose her "Mind the pots.").
    this.bannerNext = next ?? (this.bannerNext?.taunt ? this.bannerNext : undefined);
    this.bannerNextAt = 0;
    this.bannerTimer = performance.now() + (long ? 5000 : one ? 3000 : 3200);
    // Full-build panel 13 Dec (320x568): the target frame and a 2-4 line banner stacked about 150 px over the fight and
    // hid the hero. On a short portrait phone a banner keeps its sub for 2 s (2.5 s when it wraps), then shrinks to its
    // title, a slim line. Lines the player must read whole (the first delve's coach) and warnings (already one line) stay.
    // (Since 13 Dec a short phone's banner is already one line, so only a warning-free non-line banner still shrinks.)
    this.bannerBriefAt = this.shortPhone() && !one && !mustRead && !warn && sub ? performance.now() + (long ? 2500 : 2000) : 0;
    this.placeDing();
    this.tickDing();
    this.hushedMs = 0;
    this.oneMessage();
  }

  /** Lines the player must read whole (the first delve's coach) are never cut to a few words. */
  private bannerMustRead = false;

  /** The words of the banner on screen, as one line or wrapped, in the width it has now. */
  private fitWords(): { one: boolean; full: boolean } {
    const { unlisted, oneLine, stack } = this.bannerCur!;
    const title = asShown(this.bannerCur!.title), sub = asShown(this.bannerCur!.sub);
    const short = this.bannerCur!.short && asShown(this.bannerCur!.short), shortTitle = this.bannerCur!.shortTitle && asShown(this.bannerCur!.shortTitle);
    const mustRead = this.bannerMustRead;
    const b = $('banner');
    const warn = b.classList.contains('warn');
    const line = !warn;
    let full = mustRead;
    const titleEl = $('bannerTitle');
    const subEl = $('bannerSub');
    titleEl.textContent = title;
    subEl.textContent = sub;
    subEl.style.fontSize = '';
    // One line: shrink the sub until it fits (down to 10 px). A sub that still doesn't fit (a 320 px phone and a long
    // line, like the Long Night's) wraps to a second line rather than losing its end to an ellipsis.
    const two = warn ? 'warn2' : 'line2';
    b.classList.remove('warn2', 'line2', 'stack');
    let px = parseFloat(getComputedStyle(subEl).fontSize) || 12;
    // Measured to the fraction of a pixel: scrollWidth rounds, and a sub 0.4 px too wide lost its end to the ellipsis
    // ("then her Fury: Fu..." on a 430 px phone, QA 11 Dec).
    const over = (): boolean => { const r = document.createRange(); r.selectNodeContents(subEl); return r.getBoundingClientRect().width > subEl.getBoundingClientRect().width + 0.01; };
    // Small-phone recheck 13 Dec (320x568): a fight's start chains up to four banners (room, Omens, the delve's twist,
    // visitors), and a 2-4 line one sat on the hero. On a short portrait phone every banner but the first delve's coach
    // lines is ONE line: the title and a few plain words (the caller's `short`, else the sub, else its first sentence,
    // else its first words). What got cut is listed in the pause menu (showBannerLog), unless the caller says the pause
    // menu has it already or it's flavour (`unlisted`: Omens, the twist, the Kiln Mother's taunts).
    const one = line && !mustRead && (this.shortPhone() || (!!oneLine && this.compact)) && !!sub;
    if (one) {
      const fits = (s: string): boolean => {
        subEl.textContent = s;
        subEl.style.fontSize = '';
        px = parseFloat(getComputedStyle(subEl).fontSize) || 12;
        while (px > 10 && over()) { px -= 0.5; subEl.style.fontSize = `${px}px`; }
        return !over();
      };
      if (shortTitle && this.shortPhone()) $('bannerTitle').textContent = shortTitle;
      let shown = [short, short && firstSentence(short), sub, firstSentence(sub)].find((s): s is string => !!s && fits(s));
      // Batch 15 step 13f (small phone panel, 19 Dec, 320x568 in 2D: "The Coldmarrow  A room wakes when…" lost its
      // end, while the 3D warning line wrapped and read whole). Nothing fits one line: the shortest whole line (`short`,
      // else the sub's first sentence) wraps to two lines instead of losing its end to "…".
      // Batch 16 step 5zzj: a taller phone's fight banner is one line too; its shorter name makes the room.
      if (shown === undefined && shortTitle && !this.shortPhone()) {
        $('bannerTitle').textContent = shortTitle;
        shown = [short, short && firstSentence(short), sub, firstSentence(sub)].find((s): s is string => !!s && fits(s));
      }
      if (shown === undefined) {
        shown = short ? firstSentence(short) : firstSentence(sub);
        subEl.textContent = shown;
        subEl.style.fontSize = '';
        b.classList.add(two);
      }
      // `unlisted`: Omens and the twist (the pause menu's Omens box has them) and her taunts (flavour) aren't listed.
      if ((shown ?? '') !== sub && !(unlisted && short && shown === short)) {
        this.bannerLog = this.bannerLog.filter((l) => l.title !== title).concat({ title, sub }).slice(-6);
      }
    } else {
      while (px > 10 && over()) { px -= 0.5; subEl.style.fontSize = `${px}px`; }
    }
    if (!one && over()) { subEl.style.fontSize = ''; b.classList.add(two); full = true; }
    // Playtest 11 Dec (phone): two lines beside the title still cut a long sub ("Named: Grist,..."). Then the title
    // goes above and the sub takes the banner's whole width, up to four lines.
    // Batch 16 step 5m (small phone panel, 320x568 with Large text): a warning too ("Thin Ice!  The river cracks. Stay off
    // open water. She's stuck and takes..." lost its end, 2 of 2 boss warnings).
    // Batch 16 step 5r (small phone panel, 5o, 320x568 Large text): a title beside a sub that wrapped read as two broken
    // pieces ("Foe trick: Warded | Save a big hit for the shield."). On a portrait phone a wrapped sub always goes under.
    const portrait = this.narrow.matches && window.innerHeight > window.innerWidth;
    if (stack && portrait && line && sub && !b.classList.contains(two)) { subEl.style.fontSize = ''; b.classList.add(two); }
    if (b.classList.contains(two) && (portrait || subEl.scrollHeight > subEl.clientHeight + 1)) {
      b.classList.add('stack');
      // Batch 16 step 5zzt: in a party on a short phone a third line reached up into the party frames; smaller words
      // keep it to two where they can.
      if (warn && this.shortPhone() && !$('party').hidden) {
        const lines = (): number => Math.round(subEl.offsetHeight / (parseFloat(getComputedStyle(subEl).fontSize) * 1.25));
        for (px = parseFloat(getComputedStyle(subEl).fontSize) || 11; px > 10 && lines() > 1;) { px -= 0.5; subEl.style.fontSize = `${px}px`; }
        if (lines() > 1) subEl.style.fontSize = '';
      }
    }
    // A name wider than the room beside the party frames ("Platehand and Pots") wraps, with its words under it.
    if (b.classList.contains('beside') && !b.classList.contains('stack')) {
      const room = b.getBoundingClientRect().right - (parseFloat(getComputedStyle(b).paddingRight) || 0);
      if (Math.max(titleEl.getBoundingClientRect().right, sub ? subEl.getBoundingClientRect().right : 0) > room + 0.5) b.classList.add(two, 'stack');
    }
    return { one, full };
  }

  /**
   * Shows this banner now and the one already on screen (with its own follow-ups) right after it: a job room's goal
   * goes up before the pack banner that woke on the same tick.
   */
  bannerFirst(title: string, sub: string, brief: BannerShort = {}): void {
    const b = $('banner');
    const shown = b.classList.contains('show') && !b.classList.contains('warn');
    const cur: BannerNext | undefined = shown ? { ...(this.bannerCur ?? { title: $('bannerTitle').textContent ?? '', sub: $('bannerSub').textContent ?? '' }), next: this.bannerNext } : this.bannerNext;
    this.banner(title, sub, false, cur && cur.title !== title ? cur : undefined, brief);
  }

  /** Co-op party frames: one row per ally, with class glyph, name and health. */
  private partyRows: { hero: number; el: HTMLElement; fill: HTMLElement; tag: HTMLElement; mark: HTMLElement; markText: string; down: boolean; reviving: boolean; hp: number; heal: HTMLElement; low?: boolean }[] = [];

  private buildParty(w: World): void {
    const box = $('party');
    this.partyRows = [];
    this.leadSeen = '';
    this.waitSaid = -1;
    const rows: string[] = [];
    // Batch 16 step 5zs part 2: the Lumen's rows take a tap (aim her next heal at that friend).
    const aims = w.heroes[w.acting].cls === 'lumen' && w.heroes.length > 1;
    for (let j = 0; j < w.heroes.length; j++) {
      if (j === w.acting) continue;
      const h = w.heroes[j];
      const ic = CLASS_ICON[h.cls];
      // G4: tanks and healers get a role chip (an Anvil Slagbinder tanks); damage needs no label.
      const role = roleOf(CLASSES[h.cls].role, w.heroData(j).player.stance);
      const chip = role === 'dps' ? '' : `<em class="pfr ${role}">${role === 'tank' ? 'Tank' : 'Healer'}</em>`;
      // Fill with bots: a bot's class tile wears the bot mark on its corner instead of "(bot)" after the name,
      // so the name and role chip keep the row's room on a phone.
      const bot = isBotAlly(w, j) ? `<span class="pfbot" title="Bot" aria-label="Bot">${pix(BOT_BADGE, 8)}</span>` : '';
      rows.push(`<div class="pf${bot ? ' bot' : ''}${aims ? ' tap' : ''}" data-h="${j}" style="--gc:${ic.color}"><span class="gtile">${pix(ic.px, 16)}${bot}</span><div class="pfb"><div class="pfn"><b></b>${chip}<em class="pfd"></em><i>Down</i></div><div class="pfbar"><div></div></div></div><em class="pfh" aria-hidden="true"></em></div>`);
    }
    // G6: in a boss fight the party shares one pick-up; this chip shows whether it's still there.
    if (rows.length) rows.push('<div class="pfrev" hidden><span class="rvg">+</span><span class="rvt"></span></div>');
    box.innerHTML = rows.join('');
    this.revChip = box.querySelector<HTMLElement>('.pfrev');
    this.revState = '';
    box.hidden = rows.length === 0;
    box.querySelectorAll<HTMLElement>('.pf').forEach((el) => {
      const hero = Number(el.dataset.h);
      el.querySelector('b')!.textContent = isBotAlly(w, hero) ? botName(w.heroes[hero].name) : w.heroes[hero].name;
      const q = w.heroData(hero).player;
      if (aims) {
        el.title = 'Tap: your next heal flies to them';
        el.dataset.tipTouch = 'off';
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.handlers?.onAim?.(hero);
        });
      } else {
        // Batch 16 step 5zzzzzt: the row's class picture, bot mark and tags say who this is and what the tag means. Only they
        // take the touch (index.html), so a thumb on the rest of the row still steers.
        const cls = CLASSES[w.heroes[hero].cls], name = el.querySelector('b')!.textContent!;
        setTip(el, () => {
          const r = this.partyRows.find((x) => x.hero === hero), q = w.heroData(hero).player;
          const tag = r?.el.classList.contains('decree') ? CHIP_TIPS.decree : (q.spentT ?? 0) > 0 ? CHIP_TIPS.friendSpent : (q.pressedT ?? 0) > 0 ? CHIP_TIPS.friendPressed : r?.low ? CHIP_TIPS.friendLow : '';
          return `${esc(CHIP_TIPS.friend(name, cls.name, roleOf(cls.role, q.stance), isBotAlly(w, hero)))}${tag ? `<br>${tag}` : ''}`;
        });
      }
      this.partyRows.push({ hero, el, fill: el.querySelector('.pfbar div') as HTMLElement, tag: el.querySelector('.pfn i') as HTMLElement, mark: el.querySelector('.pfd') as HTMLElement, markText: '', down: false, reviving: false, hp: q.hp, heal: el.querySelector('.pfh') as HTMLElement });
    });
  }

  /** Set by GameScene: the camera's world view (live) and the canvas, to place enemies on the screen. */
  view?: { rect: { x: number; y: number; width: number; height: number }; canvas: HTMLCanvasElement; project?: (x: number, y: number) => { x: number; y: number } | null };
  /** The party frames' and canvas's boxes (CSS px), re-read at most once a second so the HUD doesn't force a reflow every tick. */
  private partyBox?: { party: DOMRect; canvas: DOMRect; at: number };
  private partyUnder = false;

  /** Portrait phones: fade the party frames while a boss, elite or the Craw (anything with a name plate) is under them,
   * so the frames never hide what you have to hit. */
  private fadeParty(w: World): void {
    const box = $('party');
    const now = performance.now();
    let under = false;
    if (this.view && !box.hidden && this.narrow.matches && innerHeight > innerWidth) {
      if (!this.partyBox || now - this.partyBox.at > 1000) this.partyBox = { party: box.getBoundingClientRect(), canvas: this.view.canvas.getBoundingClientRect(), at: now };
      const { party: pr, canvas: c } = this.partyBox;
      const v = this.view.rect;
      if (pr.width > 0 && c.width > 0 && v.width > 0) {
        const k = c.width / v.width;
        under = w.enemies.some((e) => {
          if (!e.alive || (e.def.rank === 'normal' && !e.def.stationary)) return false;
          // The 3D view, when it is up, says where the foe is drawn (CSS px over the game canvas); else the 2D camera.
          const q = this.view!.project?.(e.x, e.y), q2 = q && this.view!.project!(e.x + e.def.radius, e.y);
          const x = q ? c.left + q.x : c.left + (e.x - v.x) * k, y = q ? c.top + q.y : c.top + (e.y - v.y) * k;
          const r = q && q2 ? Math.hypot(q2.x - q.x, q2.y - q.y) : e.def.radius * k;
          return x + r > pr.left && x - r < pr.right && y + r > pr.top && y - r < pr.bottom;
        });
      }
    }
    if (under !== this.partyUnder) { this.partyUnder = under; box.classList.toggle('under', under); }
  }

  private revChip: HTMLElement | null = null;
  private revState = '';

  /** FILL_LEAD as the frames last showed it, and whether this fight has said that the bots hold back. */
  private leadSeen = '';
  private waitSaid = -1;

  /**
   * Batch 16 step 5zzzzq (5zzzzm panel, both casuals: "the party fights without you"): the bots' rows glow gold while a job
   * you did rallies them, and go dull while they hold back because you do nothing, which a line says once a fight.
   */
  private tickLead(w: World): void {
    const st = w.rallied ? 'rally' : w.botsWait ? 'waits' : '';
    if (st !== this.leadSeen) {
      this.leadSeen = st;
      for (const r of this.partyRows) if (isBotAlly(w, r.hero)) for (const c of ['rally', 'waits']) r.el.classList.toggle(c, c === st);
    }
    if (st === 'waits' && this.waitSaid !== w.encounter && !$('banner').classList.contains('show')) {
      this.waitSaid = w.encounter;
      this.warn(LEAD_WORDS.waits.title, this.fresh ? LEAD_WORDS.waits.sub : '');
    }
  }

  /** A job you did rallied the bots: "Rallied!" floats on the first standing bot's row, and the first time ever a line says why. */
  rallied(w: World): void {
    const r = this.partyRows.find((q) => isBotAlly(w, q.hero) && !q.down);
    if (!r) return;
    r.heal.textContent = LEAD_WORDS.mark;
    r.el.classList.remove('healed', 'missed');
    void r.el.offsetWidth;
    r.el.classList.add('missed');
    if (this.tipSeen && !this.tipSeen('rally') && !heroDown(w) && !$('banner').classList.contains('show')) {
      this.markTip?.('rally');
      this.warn(LEAD_WORDS.first.title, LEAD_WORDS.first.sub);
    }
  }

  private tickParty(w: World): void {
    this.tickLead(w);
    if (this.revChip) {
      const left = w.revivesLeft;
      const st = !w.bossUp ? '' : left > 0 ? `${left}` : 'used';
      if (st !== this.revState) {
        const was = this.revState;
        this.revState = st;
        this.revChip.hidden = st === '';
        this.revChip.classList.toggle('used', st === 'used');
        // Batch 16 step 5ze (5z panel, casual: "Boss: 3 revive" was unclear): the count reads as what is left, and a tap
        // says what a revive is. Words open to Steve's veto.
        this.revChip.querySelector('.rvt')!.textContent = st === 'used' ? 'Boss revive used' : `${left} boss ${left === 1 ? 'revive' : 'revives'} left`;
        const chip = this.revChip;
        setTip(chip, () => (chip.classList.contains('used') ? REVIVE_TIP.used : REVIVE_TIP.left));
        // The moment the pick-up is spent, the chip flashes once.
        if (st === 'used' && was !== '') { this.revChip.classList.remove('spent'); void this.revChip.offsetWidth; this.revChip.classList.add('spent'); }
      }
    }
    for (const r of this.partyRows) {
      const q = w.heroData(r.hero).player;
      const down = q.hp <= 0;
      // G6: while a hero is down, their bar shows the revive filling instead of health.
      const rev = down ? Math.min(1, (q.reviveT ?? 0) / w.reviveSeconds) : 0;
      r.fill.style.width = `${down ? 100 * rev : (100 * Math.max(0, q.hp)) / q.maxHp}%`;
      // Batch 15 step 13f (co-op duo, 19 Dec: "I could not tell from the frames whether my Radiant Burst healed anyone").
      // A heal that lands on an ally (3% of their health or more since the last tick, so no trickle) flashes their row
      // green and floats the amount over it.
      const gain = q.hp - r.hp;
      r.hp = q.hp;
      if (!down && !r.down && gain >= Math.max(1, q.maxHp * 0.03)) {
        r.heal.textContent = `+${Math.round(gain).toLocaleString()}`;
        r.el.classList.remove('healed', 'missed');
        void r.el.offsetWidth;
        r.el.classList.add('healed');
      }
      if (down !== r.down) {
        r.down = down;
        r.el.classList.toggle('down', down);
        if (down) { r.el.classList.remove('fell'); void r.el.offsetWidth; r.el.classList.add('fell'); }
      }
      // The Flue: an ally's Decree counts down on their row; Spent allies can't take one (their gear tile dims).
      const dec = w.dungeonId === 'flue' && !down ? w.regentDecree.find((d) => d.hero === r.hero) : undefined;
      const spent = w.dungeonId === 'flue' && !down && !dec && (q.spentT ?? 0) > 0;
      // The Pressworks: a Pressed ally (took the last Downstroke) can't take the next one; their row says so, in red
      // (no seconds: the name keeps its room, and the mark by the hero runs down the time).
      const pressed = w.dungeonId === 'pressworks' && !down && (q.pressedT ?? 0) > 0;
      // Batch 16 step 5r (co-op duo, 5o panel: as the Lumen, "Cutwick down, noticed after"): an ally under
      // ALLY_LOW.on of their health has a red, pulsing row, marked "Heal!" when you're the party's healer ("Low"
      // otherwise); it clears over ALLY_LOW.off. Going down flashes the row once (the allyDown/roleDown sound plays too).
      const low = !down && q.hp < q.maxHp * (r.low ? ALLY_LOW.off : ALLY_LOW.on);
      r.low = low;
      const healer = roleOf(CLASSES[w.heroes[w.acting].cls].role, w.player.stance) === 'healer';
      // Step 5zp (5zl panel, second panel the word failed: the co-op duo read "Passed" as down, and the tag cut the names
      // to "Cut…"): a Spent ally's row carries no word, only its dimmed gear tile; the name keeps its room.
      // Batch 16 step 5zs part 2: the friend the healer aimed at says so until the aimed heal lands.
      const aimed = !down && w.player.healAim === r.hero;
      const mt = dec ? `${Math.ceil(dec.t)}s` : pressed ? 'Pressed' : aimed ? AIM_WORDS.mark : low && !spent ? (healer ? 'Heal!' : 'Low') : '';
      // The first time a friend's row says "Heal!" to a Lumen, a slim line says the row takes a tap (once a hero).
      if (low && !spent && !aimed && healer && w.heroes[w.acting].cls === 'lumen' && this.tipSeen && !this.tipSeen('aimRow')) {
        this.markTip?.('aimRow');
        const h = AIM_WORDS.hint(isBotAlly(w, r.hero) ? botName(w.heroes[r.hero].name) : w.heroes[r.hero].name);
        this.warn(h.title, h.sub);
      }
      if (`${mt}|${spent}|${aimed}` !== r.markText) {
        r.markText = `${mt}|${spent}|${aimed}`;
        r.el.classList.toggle('aimed', aimed);
        r.mark.textContent = mt;
        r.el.classList.toggle('decree', !!dec);
        r.el.classList.toggle('spent', spent);
        r.el.classList.toggle('pressed', pressed);
        r.el.classList.toggle('low', low && !dec && !spent && !pressed);
      }
      const reviving = rev > 0;
      if (reviving !== r.reviving) {
        r.reviving = reviving;
        r.el.classList.toggle('reviving', reviving);
        r.tag.textContent = reviving ? 'Reviving' : 'Down';
      }
    }
  }

  hideRun(): void {
    this.hidePop();
    // Quitting from the pause menu during a talent draft (Esc, or the app going
    // to the background) used to leave the draft over the hub and block every tap.
    this.hideDraft();
    $('hud').hidden = true;
    $('actionbar').hidden = true;
    $('target').hidden = true;
    this.world = undefined;
    $('banner').classList.remove('hush');
    // Playtest 11 Dec: the last fight's banner stayed up behind the hub after Quit run or Main menu.
    $('banner').classList.remove('show');
    this.bannerNext = undefined;
  }

  /**
   * Design (23 Nov): a run's loot that beats what you wear gets one small "Equip upgrade" button under the loot, so a
   * player who never opens Bags still wears the chest's upgrade. One tap equips the best new piece for each slot it
   * improves, then the button is gone. Nothing shows when no piece is an upgrade. Batch 14 fix 7a: pieces come from
   * betterGear, so neither the gear change nor any number it prints is negative (trades and lower-level pieces stay in Bags).
   */
  private upgradeButton(rewards: RunRewards, hero: HeroProfile): void {
    // Batch 16 step 5zzzzzs: with nothing better, the trade the chest shows gets the button instead, plain and named one.
    const better = betterGear(hero, rewards.items).map((u) => u.item);
    const led = better.length ? undefined : chestPick(rewards, hero), swapId = led?.swapId;
    const pieces = swapId ? rewards.items.filter((i) => i.id === swapId) : better;
    if (!pieces.length) return;
    // Batch 14 fix 5d: the button counts in gear score, the same number as the end line "Equip: gear A to B" above
    // it (it said "+107", the summed item scores, so one upgrade showed two numbers).
    const before = gearScore(hero), after = swapId ? gearScore(equipPreview(hero, pieces[0]).hero) : gearIfEquipped(hero, rewards.items);
    const delta = gearDelta(before, after);
    // Batch 16 step 5zzzzzm: the button says what it does to you, as the chest does; only pieces that take nothing are upgrades.
    const does = wearWords(hero, pieces);
    const what = swapId && led?.trade ? 'the trade' : pieces.length === 1 ? 'upgrade' : `${pieces.length} upgrades`;
    const b = document.createElement('button');
    b.className = swapId ? 'eqUp swap' : 'eqUp';
    b.type = 'button';
    // The same sound as equipping from Bags (client/audio/ui.ts).
    b.dataset.sfx = 'equip';
    b.textContent = `${swapId && led?.trade ? 'Make' : 'Equip'} ${what}: ${does}`;
    b.setAttribute('aria-label', `Equip ${pieces.map((i) => i.name).join(' and ')}, ${does}${delta ? `: gear score ${gearText(before)} to ${gearText(after)}` : ''}`);
    b.addEventListener('click', () => {
      for (const i of pieces) equip(hero, i.id);
      this.onGearChange?.();
      // Retag the loot cards and the header count in place (a fresh render would replay the deal-in).
      const on = new Set(Object.values(hero.equipped));
      const worn = setsWorn(hero);
      $('rewards').querySelectorAll<HTMLElement>('.item').forEach((el) => {
        const it = rewards.items[Number(el.dataset.i)];
        if (it) el.innerHTML = lootPic(it) + itemHtml(it, on.has(it.id) ? '<span class="tagE">Equipped</span>' : '', worn);
      });
      const n = rewards.items.length;
      const wornN = rewards.items.filter((it) => on.has(it.id)).length;
      const head = $('rewards').querySelector('.top span');
      if (head) head.textContent = `${n} ${n === 1 ? 'item' : 'items'}${wornN ? ` · ${wornN} equipped` : ''}`;
      // Batch 12 step 6: the folded loot line past the caps says what is worn now, not "better than yours".
      const fold = $('rewards').querySelector('.lootFold');
      if (fold) fold.innerHTML = `Loot: ${lootFoldLine(n, 0, wornN)} <span aria-hidden="true">›</span>`;
      const done = document.createElement('div');
      done.className = 'eqDone';
      done.textContent = delta ? `Equipped · gear score ${gearText(after)}` : 'Equipped';
      b.replaceWith(done);
    }, { once: true });
    $('rewards').appendChild(b);
  }

  /**
   * Batch 16 step 5d (19 Dec panel: "The Urn Warden" read as still up after its fight): a fight's own banner, and what
   * is queued behind it (its Omens, twist, named foe), goes when that fight is won. Another banner on screen stays.
   */
  endFightBanner(titles: string[]): void {
    const cur = this.bannerCur;
    if (!cur || !$('banner').classList.contains('show') || !titles.includes(cur.title)) return;
    this.clearBanner();
  }

  /** Batch 17 step 11f: a warning still up when the last fight on is won goes with it. So does what waits behind it: the won fight's own lines. */
  endWarning(): void {
    if (!this.lastWarn || !$('banner').classList.contains('show')) return;
    this.clearBanner();
  }

  /** Batch 17 step 11l: the swallowed hero is out (or digested), so "Wait" and "Break the Craw" go at once. */
  endSwallow(): void {
    const t = this.bannerCur?.title;
    if (t === SWALLOW_BANNER.inside.title || t === SWALLOW_BANNER.outside.title) this.clearBanner();
  }

  /** Takes the banner (and any follow-up queued behind it) off the screen now. */
  clearBanner(): void {
    $('banner').classList.remove('show');
    $('bannerTitle').textContent = '';
    $('bannerSub').textContent = '';
    this.bannerTimer = 0;
    this.bannerBriefAt = 0;
    this.bannerNext = undefined;
    this.bannerNextAt = 0;
    this.bannerCur = undefined;
    this.bannerCast = undefined;
  }

  showEnd(w: World, rewards?: RunRewards, hero?: HeroProfile): void {
    // A fresh end screen belongs to a fresh result: the win screen of the last one (main.ts runEnded) comes off it.
    hideWinFlow();
    hideLossFlow();
    if (hero) setAmuletSkills(hero);
    // Batch 15 step 13f (small phone panel, 19 Dec): a loss's last banner ("Phoenix Feather  You rise from the ashes")
    // stayed up under the end screen, and on the hub after it, since the HUD stops ticking when the run ends.
    this.clearBanner();
    const s = w.summary();
    this.coach.hide();
    $('end').classList.remove('rush', 'deeper');
    $('endMastery').hidden = false;
    // Kid playtest 13 Dec: phones open on the short screen each time; #endMore shows the rest (index.html #endMore).
    $('end').classList.remove('more');
    $('endMore').setAttribute('aria-expanded', 'false');
    $('endMore').textContent = 'More about this delve';
    $('endMore').dataset.short = 'More';
    $('endMore').setAttribute('aria-label', 'More about this delve');
    // The Deeper Door's card shows only when main.ts asks for it (deeperCard), after this.
    $('endDeeper').hidden = true;
    $('draft').hidden = true;
    $('actionbar').hidden = true;
    $('target').hidden = true;
    let xp = '';
    let loot = '';
    let cleared = '';
    let alsoHtml = '';
    $('end').classList.toggle('past', !this.fresh);
    // Batch 6 step 3: what the short phone screen says under its headline (endbrief.ts picks the top two).
    const bi: EndBriefInput = { victory: s.victory };
    if (rewards && hero) {
      const atCap = hero.level >= heroMaxLevel();
      const need = heroXpToNext(hero.level);
      const pct = atCap ? 100 : (100 * hero.xp) / need;
      // The run ends on the boss's killing blow, before the clear is counted; the
      // world boss's shadow fight is a bonus, not one of the delve's fights.
      // Step 5zx: the fights the map holds (fightTally), as the goal line counted them.
      const tally = w.fightTally();
      // Batch 18 step 13: the headline says how far it got, so the count waits with the run's shape (endShape).
      cleared = `${s.victory ? tally.of : tally.cleared} of ${tally.of}`;
      // Batch 16 step 5zzzzzf (5zzzzze panel: "More about this delve" ranked worst of every screen): `notes` is what changed on
      // your hero and stands on the page; `also` (each source of embers, sets, Deeds, titles) waits under Also earned.
      const notes: string[] = [];
      const also: string[] = [];
      if (rewards.levelsGained) {
        // SLOT_UNLOCK: name any ability this level-up unlocked.
        // The opening's Forge upgrade (hero.openingFire) was lit before its level, so it isn't new then.
        const early = hero.openingFire ? FIRST_DELVE.upgrade.slot : -1;
        const freshAt = [0, 1, 2, 3].filter((i) => i !== early && slotOpen(i, hero.level) && !slotOpen(i, hero.level - rewards.levelsGained));
        const fresh = freshAt.map((i) => w.classDef.abilities[i]).map((a) => (touchScreen() ? a.name : `${a.name} (${a.key})`));
        this.markNewSkills(w.cls, freshAt);
        // (The XP bar's own name says the level.)
        if (fresh.length) notes.unshift(`<b>New ability: ${fresh.join(', ')}</b>`);
        // Batch 15 step 13c: every skill this level opened is named on the short screen, not only a lone one.
        bi.level = { level: hero.level, skills: fresh.map((f) => f.replace(/ \(.*\)$/, '')) };
      }
      // 1.0 CP3 (vision.md, "What a loss pays"): every fight cleared sends embers home, and a loss keeps them all.
      // Batch 19 step 4 (a loss said "Kept 12 embers" and its Embers tile +16): what the foes' bags paid was carried too.
      const carried = (rewards.carriedEmbers ?? 0) + (rewards.bagEmbers ?? 0);
      bi.carried = carried;
      if (carried) also.push(s.victory ? `<b>Carried home +${carried} embers</b>` : `<b>You fell, but kept the ${carried} ${carried === 1 ? 'ember' : 'embers'} you carried</b>`);
      // Batch 4 step 6b: a loss on the tier ladder builds Grit for the next try here (hub.ts gritLine says it on the Delve
      // sheet too); the loss screen says what it bought, so a loss at the wall shows more than embers.
      // Batch 6 fix step 6b: a party run (bots or friends) builds Grit too (applyRun), so its loss says so as well.
      const ladder = !!bestKey(s) || (s.realHeroes !== undefined && !s.keyLevel && s.bounty === undefined);
      const grit = !s.victory && ladder ? gritFor(hero, s.dungeon ?? 'kiln', s.tier ?? 1) : 0;
      // Batch 16 step 5zzzzf (veteran: Deep Pocket's "none" beside "The Key paid +76 embers"): it says which pay it took.
      if (!s.victory && s.relic === 'deepPocket') also.push('Deep Pocket: your fights paid no embers');
      bi.grit = grit;
      if (grit) notes.push(`<b>Grit ×${grit}: +${Math.round(grit * GRIT.perStack * 100)}% damage and health on your next try here</b>`);
      // 1.0 CP4 Blueprints (docs/design/blueprints.md): the word itself arrives with the second one (unlock-curve.md).
      const bp = blueprintLine(rewards, hero);
      if (bp) notes.push(`<b>${bp}</b>`);
      const bpId = rewards.blueprint;
      const bpRelic = !!bpId && bpId in RELICS;
      const bpName = !bp || !bpId ? undefined : bpRelic ? RELICS[bpId as keyof typeof RELICS].name : TALENTS[bpId as TalentId]?.name;
      if (bpName) bi.blueprint = { name: bpName, relic: bpRelic };
      // Batch 7 fix 9b: rank-ups and maxed copies go to the short screen apart, so endbrief.ts can merge the maxed ones.
      const tName = (n: { treasure: keyof typeof TREASURES }) => (TREASURES[n.treasure]?.name ?? '').replace(/^The /, '');
      // Batch 16 step 5zk (min-maxer, 5zf panel: "Your Kiln Mother's Mitts: iLvl 27 to 33" while the Bags showed gloves at
      // 47): the Mitts sat in the bag and the hero wore other gloves (The Bargee's Gloves, iLvl 47). A Treasure not worn
      // says where it is.
      const wornT = (n: { treasure: keyof typeof TREASURES }) => Object.values(hero?.equipped ?? {}).some((id) => hero?.inventory.find((it) => it.id === id)?.treasure === n.treasure);
      // Batch 14 fix 7c: a copy that raised the held one's item level says so first (the drop that beat worn gear).
      // Batch L step L2b: a copy that gave the held one a better roll says so (it pays no embers when the Treasure is maxed).
      const where = (n: { treasure: keyof typeof TREASURES }) => wornT(n) ? `Your ${tName(n)}` : `${tName(n)} (Bags)`;
      bi.treasures = (rewards.treasures ?? []).filter((n) => n.ilvl || n.rarity || n.roll || n.embers === undefined)
        .map((n) => n.ilvl ? `${where(n)}: iLvl ${n.ilvl[0]} to ${n.ilvl[1]}${copyWords(n)}` : n.rarity ? `${where(n)}: ${rarityWords(n.rarity)}` : n.roll ? `${where(n)}: better roll, ${rollWords(n)}` : `Your ${tName(n)} is now rank ${n.rank}`);
      bi.maxed = (rewards.treasures ?? []).filter((n) => n.embers !== undefined && !n.ilvl && !n.rarity && !n.roll).map((n) => ({ name: tName(n), embers: n.embers! }));
      // CP6 Treasures (treasures.md rule 3): one line per copy found; batch 10 fix 9e merges maxed copies of one Treasure.
      for (const l of treasureLines(rewards.treasures ?? [], hero)) (/embers instead\.$/.test(l) ? also : notes).push(`<b>${l}</b>`);
      if (!rewards.items.length && !bp && !rewards.treasures?.length && !rewards.broke) notes.push('No loot this time');
      bi.noLoot = !rewards.items.length && !bp && !rewards.treasures?.length && !rewards.broke;
      if (rewards.broke) also.push(`<b>${brokeWords(rewards.broke)}</b>`);
      if (rewards.bountyTime !== undefined) bi.quickTime = fmt(rewards.bountyTime);
      bi.cache = !!rewards.cacheOpened;
      // Batch 10 step 3: the win that reached the Court's First Seal (main.ts finishRun sets it once).
      bi.seal = !!rewards.sealReached;
      // Batch 10 fix 9a: a button to the Seal's sheet (main.ts), not a line that only says "in Wick".
      if (rewards.sealReached) notes.push(sealEndButton());
      bi.finds = (rewards.collectionRewards ?? []).map((r) => ({ name: r.name, embers: r.embers }));
      bi.deeds = (rewards.achievements ?? []).map((a) => a.name);
      // Playtest fix (29 Nov panel): a won Quick Delve says your time and today's best, not only its pay. The board's
      // rank for the day fills #qdRank once the time is posted (main.ts submitBounty).
      if (rewards.bountyTime !== undefined) notes.push(`<b>${quickTimeLine(rewards.bountyTime, rewards.bountyBestBefore)}</b><span id="qdRank"></span>`);
      if (rewards.bountyEmbers) also.push(`<b>Quick Delve paid: +${rewards.bountyEmbers} embers</b>`);
      // 1.0 CP6 (docs/design/weekly-cache.md): a win that opened a Cache pick says so; the pick waits in Wick.
      if (rewards.cacheOpened) also.push(`<b>${cacheLine(rewards.cacheWins ?? 0)}</b>`);
      // CP6 (docs/design/journal.md): the Collection and Achievements live in the Journal now; the word shows once it is lit.
      // First hour (batch 3 step 8, 14 Dec): only once the Journal has been opened. The run that lights it already gets a
      // "New" Journal in Wick, and its end screen held the first Treasure, a Deed and more (tools/firsthour.cjs).
      const journal = !!hero && journalOpen(hero) && journalRead();
      if (rewards.collectionNew?.length && journal) also.push(`<span class="booknote"><span aria-hidden="true">❖</span> ${rewards.collectionNew.length} new in your Journal</span>`);
      for (const r of rewards.collectionRewards ?? []) also.push(`<b>${r.name} found +${r.embers} embers${r.title ? `, title ${r.title}` : ''}</b>`);
      for (const a of rewards.achievements ?? []) also.push(`<span class="deednote">${medalTile(a.id, true, 26)}<span><b>Deed done: ${a.name}</b> +${a.embers} embers, title <i>${a.title}</i></span></span>`);
      // Batch 6 fix step 6c: a win that took a place's built-up fire (grownPlace) says what it paid.
      if (rewards.fireEmbers) also.push(`<b>You took the built-up fire: +${rewards.fireEmbers} embers</b>`);
      bi.fire = rewards.fireEmbers;
      // Batch 9 fix 2b: past the caps a plain win pays toward the Forge; say what it paid.
      if (rewards.forgeEmbers) also.push(`<b>Toward the Forge: +${rewards.forgeEmbers} embers</b>`);
      bi.forge = rewards.forgeEmbers;
      if (rewards.trick) notes.push(`<span class="trick-note">${trickNote(rewards.trick, hero)}</span>`);
      if (rewards.keyFrom !== undefined && rewards.keyTo !== undefined) {
        // Batch 16 step 5zzd: the Key the next delve here is played at (the floor can hold a lost Key up).
        const keyTo = rewards.keyNext ?? rewards.keyTo;
        const d = keyTo - rewards.keyFrom;
        // A key pill that reads up, flat or down at a glance. Batch 6 step 3: in words ("Delver's Key kept at +1"), not
        // "+1 → +1", which the 15 Dec casual couldn't parse after a loss. Batch 12 step 6: with the time against par.
        notes.push(`<span class="keynote ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${pix('key', 16)} ${keyParLine(s.time, rewards.keyFrom, keyTo, s.victory, keyPar(s.dungeon), rewards.keyFloorBest, rewards.keyOwn).full}${rewards.keyOwn && rewards.keyOwn > keyTo ? ` · your own Key here stays +${rewards.keyOwn}` : ''}</span>`);
        // Batch 16 step 5zzv (min-maxer, 5zzr panel: "+136 embers" alone under "kept the 20 embers you carried").
        if (rewards.keyEmbers) also.push(`<b>The Key paid +${rewards.keyEmbers} embers</b>`);
        // Batch 6 fix step 6a: a new best Key raises the Forge cap; say so once, where the Key is.
        // Batch 16 step 5zzzzzd (veteran: +19 "new best" after "Your best Key (+22)"): it is this place's best, so it says "here".
        // Batch 16 step 5zzzzl: the effect this win went to, in full.
        if (rewards.keySteer) notes.push(`<span class="steer-note">${steerNote(rewards.keySteer, hero?.tricks?.on)}</span>`);
        if (rewards.keyCapUp) also.push(`<b>New best Key here: the Forge can now raise items ${rewards.keyCapUp === 1 ? 'one more level' : `${rewards.keyCapUp} more levels`}</b>`);
        bi.key = { from: rewards.keyFrom, to: keyTo, time: s.time, par: keyPar(s.dungeon), own: rewards.keyOwn };
      }
      // Batch 12 step 6 (batch 10 panel issue 7): at the level cap the XP bar only ever read "Max level", so it goes and
      // the notes stay (#endXp.capped hides the empty box on the short phone screen, where the notes wait behind More).
      // Batch 18 step 13: a note with more to say keeps its name on the page and the rest behind a tap.
      const noteRow = (t: string) => {
        const [name, more] = endNote(t).split('<span class="nd">');
        return more === undefined ? `<span class="n">${name}</span>` : `<details class="n fold"><summary>${name}<i class="chev" aria-hidden="true"></i></summary><span class="nd">${more}</details>`;
      };
      const noteHtml = notes.length ? `<div class="note">${notes.map(noteRow).join('<span class="sep"> · </span>')}</div>` : '';
      xp = atCap ? noteHtml
        // Batch 15 step 13c: "Hero level", so the level reached reads on the short screen beside the run's own Spark badge.
        : `<div class="top"><b>Hero level ${hero.level}</b><span>+${rewards.heroXp.toLocaleString()} XP</span></div>`
        // The bar fills from where this run started (from empty after a level up).
        + `<div class="meter"><div style="width:${pct}%;--from:${rewards.levelsGained ? 0 : Math.max(0, (100 * (hero.xp - rewards.heroXp)) / need)}%"></div></div>`
        + noteHtml;
      if (!atCap) also.unshift(`${hero.xp.toLocaleString()} of ${need.toLocaleString()} XP to level ${hero.level + 1}`);
      alsoHtml = also.map(noteRow).join('');
      $('endXp').classList.toggle('capped', atCap);
      const equipped = new Set(Object.values(hero.equipped));
      const n = rewards.items.length;
      const worn = rewards.items.filter((it) => equipped.has(it.id)).length;
      // Batch 16 step 5zzv (casual, 5zzr panel: a lost delve's list doesn't say if a piece beats yours): the better pieces
      // carry a tag and the head counts them, in the one gear verdict (gearUpgrades, statUpgrades).
      // Batch 16 step 5zzzzzm: one that takes health, damage or an effect for what it gives is a trade, not better.
      const better = new Set(betterGear(hero, rewards.items).map((u) => u.item.id));
      const trades = new Set(tradesFor(hero, rewards.items).map((it) => it.id));
      const strongerIds = new Set(statUpgrades(hero, rewards.items).map((u) => u.item.id).filter((id) => !better.has(id) && !trades.has(id)));
      const stronger = strongerIds.size;
      // Batch 16 step 5zzzs: a higher item level that still isn't better says why, as Bags would show it raising gear score.
      const lowTag = (it: Item) => { const n = higherButWeaker(hero, it); return n ? `<span class="tagE tagLow">${n}</span>` : ''; };
      const tagOf = (it: Item) => equipped.has(it.id) ? '<span class="tagE">Equipped</span>' : better.has(it.id) ? '<span class="tagE tagB">Better</span>' : trades.has(it.id) ? '<span class="tagE">Trade</span>' : lowTag(it);
      // Only the pieces worth wearing name the level they'd have on you, as the chest card does (client/winflow.ts fromItem).
      const onYou = (it: Item) => better.has(it.id) || trades.has(it.id) || strongerIds.has(it.id) ? asWorn(hero, it).ilvl : it.ilvl;
      const row = (it: Item, k: number) => `<div class="item r-${it.rarity}" data-i="${k}" style="--rc:${RARITY[it.rarity].color};--k:${k}">${lootPic(it)}${itemHtml(it, tagOf(it), setsWorn(hero), onYou(it))}</div>`;
      const all = rewards.items.map((it, k) => ({ it, html: row(it, k) }));
      const rows = all.map((r) => r.html).join('');
      // Batch 18 step 13: only the pieces that matter stand on the page (worn, better, or a Treasure); two or more others
      // wait behind one line.
      const matters = (it: Item) => equipped.has(it.id) || better.has(it.id) || trades.has(it.id) || strongerIds.has(it.id) || !!it.treasure;
      const rest = all.filter((r) => !matters(r.it));
      // Batch 16 step 5zzzzzf: nothing here to wear is one line, the list's own name.
      const lootSay = `${n} ${n === 1 ? 'item' : 'items'}`;
      const shortRows = rest.length === n ? `<details class="fold lootRest"><summary class="top"><b>Loot</b><span>${lootSay}${lootVerdict(n, better.size, worn, stronger, trades.size)}</span><i class="chev" aria-hidden="true"></i></summary>${rows}</details>`
        : `<div class="top"><b>Loot</b><span>${lootSay}${lootVerdict(n, better.size, worn, stronger, trades.size)}</span></div>` + (rest.length < 2 ? rows : all.filter((r) => matters(r.it)).map((r) => r.html).join('')
        + `<details class="fold lootRest"><summary><span>${rest.length} more, none better</span><i class="chev" aria-hidden="true"></i></summary>${rest.map((r) => r.html).join('')}</details>`);
      // Batch 12 step 6: past the caps (pastCaps: level 20 and every tier beaten) the loot is iLvl 38-40 pieces that
      // mostly change nothing, and their rows filled the end screen. They fold to one line ("3 pieces, none better"),
      // the rows a tap away; the Equip upgrade button stays under it when a piece is better.
      const fold = n > 0 && pastCaps(hero);
      // Batch L step L7b: worn Treasures a copy raised this run (their copies are not in rewards.items).
      const raisedWorn = (rewards.treasures ?? []).filter((t) => t.ilvl && equippedItems(hero).some((i) => i.treasure === t.treasure)).length;
      // Batch 14 fix 7f (18 Dec panel: "iLvl" and "Gear score" with no line): the first loot rows a hero sees say what
      // the number on them is, once (tipsSeen ilvl).
      const ilvlLine = this.fresh && n > 0 && !fold && this.tipSeen && this.markTip && !this.tipSeen('ilvl');
      if (ilvlLine) this.markTip!('ilvl');
      loot = !n ? ''
        : fold ? `<button type="button" class="lootFold" aria-expanded="false" data-sfx="open">Loot: ${lootFoldLine(n, better.size, 0, raisedWorn, stronger, trades.size)} <span aria-hidden="true">›</span></button><div class="lootRows" hidden>${rows}</div>`
        : shortRows + (ilvlLine ? `<div class="firstSight">${FIRST_SIGHT.ilvl}</div>` : '');
    }
    if (!(rewards && hero)) $('endXp').classList.remove('capped');
    $('endXp').innerHTML = xp;
    $('rewards').innerHTML = loot;
    $('endNotes').innerHTML = alsoHtml;
    // (The world boss's card joins it once the strike is back: main.ts strikeBoss.)
    $('endBoss').innerHTML = '';
    $('endAlso').hidden = !alsoHtml;
    ($('endAll') as HTMLDetailsElement).open = false;
    $('endAll').hidden = false;
    $('endAllName').textContent = 'Every number';
    const lootFold = $('rewards').querySelector<HTMLButtonElement>('.lootFold');
    // Batch 14 fix 7c: when the fold says none better, it names the chase: the next Key here and what a win at it
    // brings (batch 16 step 5zzh: "Win at Key +46 here: better gear"). Read from the fold's own words, so it follows whatever counts it.
    const chase = lootFold && hero && /(none|not) better/.test(lootFold.textContent ?? '') ? keyChase(hero, s.dungeon) : undefined;
    if (lootFold && chase) lootFold.insertAdjacentHTML('beforeend', `<small class="lootChase">${keyChaseLine(chase)}</small>`);
    lootFold?.addEventListener('click', () => {
      const rows = $('rewards').querySelector<HTMLElement>('.lootRows');
      if (rows) rows.hidden = !rows.hidden;
      lootFold.setAttribute('aria-expanded', String(!!rows && !rows.hidden));
    });
    // Phones show one line per item; the full card (stats, set bonuses) is a hold away.
    if (rewards && hero) {
      const worn = setsWorn(hero);
      $('rewards').querySelectorAll<HTMLElement>('.item').forEach((el) => {
        const it = rewards.items[Number(el.dataset.i)];
        // Once it is on, the piece itself has the level (equip raises it), so the tip works it out as it opens.
        if (it) setTip(el, () => itemHtml(it, new Set(Object.values(hero.equipped)).has(it.id) ? '<span class="tagE">Equipped</span>' : '', worn, ['better', 'trade'].includes(wearVerdict(hero, it).kind) ? asWorn(hero, it).ilvl : undefined));
      });
      this.upgradeButton(rewards, hero);
    }
    $('end').classList.toggle('win', s.victory);
    $('end').classList.toggle('loss', !s.victory);
    // The Tide is the Foundry's rising water; anywhere else a loss is plainly a fall (QA playtest, 23 Nov).
    $('endTitle').textContent = s.victory ? 'Victory' : lossTitle(w.heroes.length, w.dungeonId === 'foundry');
    $('endSub').textContent = s.victory
      ? `${ENCOUNTERS[w.dungeonDef.boss].name.split(',')[0]} falls.`
      : w.bossSpawned
        ? `So close. ${ENCOUNTERS[w.dungeonDef.boss].name.split(',')[0]} still stands.`
        // CP2 Kiln panel (27 Nov): naming the fight here ("Hollow Wardens bested you") clashed with the line below, which
        // names who did the damage ("Hurt most by Ashbuck"). The headline says where; the line below says who.
        // Batch 6 fix step 6b: one line on a 320 px phone (the second sentence made a first-fight loss 4 lines; the Grit
        // line below says what the loss kept).
        : lossFight(w.heroes.length, w.fightNow(), w.fightTally().of);
    // What took this hero's health in the fight they fell in, so a loss says what to watch for next time.
    // 1.0 CP2 mastery card. applyRun has already stored a new best, so the old one comes from the rewards.
    const bk = hero ? bestKey(s) : '';
    const card = mastery({
      victory: s.victory, player: w.player, kick: w.classDef.kick && slotOpen(3, w.player.unlockLevel), fName: w.classDef.abilities[3].name,
      guard: myGuard(w), healer: hasHealer(w),
      soaks: w.soaks, soaksMade: w.soaksMade, time: s.time, place: w.dungeonDef.name.replace(/^The /, ''), tier: s.tier ?? 1,
      dares: w.dares.length,
      timed: !!bk, bestBefore: rewards?.newBest ? rewards.bestBefore : bk ? hero?.bestClear?.[bk] : undefined, newBest: rewards?.newBest,
      tryNow: rewards?.tryNow, tryBefore: rewards?.tryBefore, newTry: rewards?.newTry, boss: ENCOUNTERS[w.dungeonDef.boss].name,
      key: s.keyLevel || undefined, past: !this.fresh,
    });
    // "Felled by Cousin Fork" says nothing new under "So close. Cousin Fork still stands.", so it gives way then.
    bi.blow = card.blow && !$('endSub').textContent?.includes(card.blow.replace(/^Felled by (the )?/, '')) ? card.blow : undefined;
    // Batch 8 fix 9b: main.ts sets rewards.progress (noteProgress remembers it); a caller that didn't gets the pure line.
    if (rewards?.keySteer) bi.effect = this.steerWas = steerLine(rewards.keySteer);
    bi.progress = rewards && 'progress' in rewards ? rewards.progress : rewards && hero ? pastCapsLine(hero, s.victory, rewards) : undefined;
    if (rewards?.newBest && s.victory) bi.best = `New best time: ${clock(s.time)}`;
    // Batch 16 step 5zzd (5zza panel: "Your closest try here yet" on a 0:09 loss in room 1 with no damage dealt): only a
    // try that got somewhere (cleared a fight or hurt the boss) is news.
    else if (!s.victory && rewards?.newTry && (rewards.tryNow?.p ?? 0) > 0) bi.best = 'Your closest try here yet';
    // Batch 15 step 13c: a tall phone shows END_BRIEF_TALL lines; the ones past END_BRIEF_LINES carry .tall, and
    // index.html shows them only from 700 px high, so a 320x568 screen stays at two.
    // Batch 16 step 5zy (Steve's pick, 22 Dec 2026): a party run says your share of its damage and healing.
    bi.share = shareLine(w.partyShare(), w.acting, myRole(w) === 'tank') || undefined;
    const lines = endBrief(bi, END_BRIEF_TALL);
    $('endBrief').innerHTML = lines.map((l, k) => {
      const tall = k >= END_BRIEF_LINES ? ' class="tall"' : '';
      return l === SEAL_END_LINE ? `<div class="seal-end-row${tall ? ' tall' : ''}">${sealEndButton()}</div>` : `<div${tall}>${esc(l)}</div>`;
    }).join('');
    // The card names the blow that felled you, so the line above keeps only who hurt you most.
    const cause = s.victory ? '' : card.blow ? hurtRecap(w.player).replace(/ Last blow: .*$/, '') : hurtRecap(w.player);
    $('endCause').textContent = cause;
    $('endCause').hidden = !cause;
    // Batch 16 step 5zzzzzf: a loss keeps what felled you on the page, and a new best is news; the counts wait in How you fought.
    const bestNew = !!rewards?.newBest || (!s.victory && !!rewards?.newTry);
    const bestHtml = card.best ? `<div class="m-best${bestNew ? ' new' : ''}">${card.best}</div>` : '';
    const lessonHtml = card.lesson ? `<div class="m-lesson">${card.lesson}</div>` : '';
    $('endMastery').innerHTML = (card.blow ? `<div class="m-blow">${card.blow}</div>` : '') + (s.victory ? '' : lessonHtml) + (bestNew ? bestHtml : '');
    $('endTiles').innerHTML = (card.tiles.length ? `<div class="m-tiles">${card.tiles.map((t) => `<span${t.clean ? ' class="clean"' : ''}>${t.label} <b>${t.value}</b></span>`).join('')}</div>` : '')
      + (s.victory ? lessonHtml : cause ? `<div class="m-lesson">${esc(cause)}</div>` : '') + (bestNew ? '' : bestHtml);
    const mine = shareSentence(w.partyShare(), w.acting, myRole(w) === 'tank');
    $('stats').innerHTML = [
      ['Time', fmt(s.time)],
      // What you carry home, every source in one sum (each is named under Every number, with the foes slain).
      rewards?.embersGained ? ['Embers', `+${rewards.embersGained.toLocaleString()}`] : ['Slain', String(s.kills)],
      // Six figures and up run past the box on a 320px phone, so those go compact (the hold tip has the full number).
      // Batch 16 step 5zzzzzf (casual: "35,324 damage", nothing says whose): it is yours alone, and says so.
      ['Your damage', s.damageDealt >= 100_000 ? s.damageDealt.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : s.damageDealt.toLocaleString(), s.damageDealt >= 100_000 ? `${s.damageDealt.toLocaleString()} damage` : ''],
    ].map(([k, v, tip]) => `<div data-stat="${k.toLowerCase().replace('your ', '')}"${tip ? ` title="${tip}"` : ''}><b>${v}</b><span>${k}</span></div>`).join('')
      + (mine ? `<p class="st-share">${mine}</p>` : '');
    const shape = runShape(w);
    // X6: each kind of chip has its own accent (the Heat's from its glyph), as a border and key colour only, so no chip
    // gets wider than X9 sized it for 320 px.
    const heatCol = w.heat && w.heat in HEAT_ICON ? HEAT_ICON[w.heat as HeatId].color : SHAPE_COLOR.heat;
    // Phase 15 Y4: a chip whose boss version, named-foe trait, event or Heat this hero met for the first time gets a star.
    const fresh = new Set((rewards?.seenNew ?? []).map((key) => key.split(':')[1]));
    const isNew = (c: (typeof shape)[number]) => fresh.has(c.kind);
    // Batch 18 step 13: what the run was, behind its name; its name says when something in it was new to this hero.
    const shapeRows = shape.map((c) => {
      const [k, ...v] = c.label.split(': ');
      return `<span class="shape${isNew(c) ? ' new' : ''}" data-shape="${c.kind}" style="--sc:${c.kind === 'heat' ? heatCol : SHAPE_COLOR[c.kind]}"><i>${isNew(c) ? '<s aria-label="New">★</s>' : ''}${k}:</i> <b>${v.join(': ')}</b></span>`;
    }).join('') + (cleared ? `<span class="shape-n"><i>Fights cleared:</i> <b>${cleared}</b></span>` : '') + `<span class="shape-n"><i>Slain:</i> <b>${s.kills}</b></span><span class="shape-n"><i>Run level:</i> <b>${s.level}</b></span>`;
    $('endShape').innerHTML = shapeRows;
    $('endRunSay').innerHTML = shape.some(isNew) ? '<s aria-hidden="true">★</s> New' : '';
    $('endShape').querySelectorAll<HTMLElement>('.shape').forEach((el, k) => setTip(el, () => shape[k].tip + (isNew(shape[k]) ? (hero && journalOpen(hero) ? ' (new in your Journal)' : ' (new)') : '')));
    // Clarity pass 4 (kid + casual panel, 12 Dec): the row of card names had no label, so it read as more run tags.
    const picked = Object.keys(s.talents) as TalentId[];
    $('endTalents').innerHTML = !picked.length ? '' : '<div class="chips">' + picked
      .map((id) => {
        const def = TALENTS[id];
        return `<span class="chip" style="--branch:${BRANCH_COLOR[def.branch]}" title="${(def as { tip?: string }).tip ?? def.text}">${pix(BRANCH_ICON[def.branch], 24)}${def.name}${def.maxRank > 1 && def.maxRank < 99 ? ' ' + s.talents[id] : def.maxRank >= 99 ? ' x' + s.talents[id] : ''}</span>`;
      })
      .join('') + '</div>';
    this.endParty(w);
    $('endFight').hidden = !$('endTiles').innerHTML && !$('endParty').innerHTML;
    const home = this.homeCard(w, rewards, hero);
    $('end').hidden = false;
    // Batch 17 step 4: a lost delve opens on the hand-made loss screen over this one (client/lossflow.ts), with the lines
    // chosen above. The opening's lost fight, a Boss Rush and the Deeper Door have their own words for it (step 6c,
    // client/endcards.ts; the last two pass no rewards and show theirs once their screen is written).
    if ($('end').classList.contains('openloss')) this.openingLossFlow(w);
    if (home) this.homeFlow(w, home, rewards, hero);
    if (!s.victory && rewards && hero && !$('end').classList.contains('home')) {
      const better = betterGear(hero, rewards.items), trades = tradesFor(hero, rewards.items);
      // The numbers are the better pieces', which the Wear button puts on; a lone trade says its own.
      const named = better.length ? better.map((u) => u.item) : trades.length === 1 ? trades : [];
      const does = named.length ? `: ${wearWords(hero, named)}` : '';
      const worn = rewards.items.filter((it) => Object.values(hero.equipped).includes(it.id)).length;
      const raised = (rewards.treasures ?? []).filter((t) => t.ilvl && equippedItems(hero).some((i) => i.treasure === t.treasure)).length;
      const n = rewards.items.length;
      showLossFlow({
        title: $('endTitle').textContent ?? '', sub: $('endSub').textContent ?? '', blow: bi.blow, lines, 
        blowTip: bi.blow ? felledWhat(w.player.lastHurtBy) : '',
        embers: bi.carried ?? 0, better: better.length,
        pieces: n ? lootFoldLine(n, better.length, worn, raised, statUpgrades(hero, rewards.items).length, better.length ? 0 : trades.length) + does : '',
        xp: hero.level >= heroMaxLevel() || !rewards.heroXp ? undefined : { level: hero.level, gained: rewards.heroXp, share: hero.xp / heroXpToNext(hero.level) },
        cause: w.player.lastHurtBy, ...(this.lossArt?.() ?? {}),
      });
    }
  }

  /** The loss screen's figures and stillness, set by main.ts (the HUD doesn't know the scene or the 3D look). */
  lossArt?: (who?: EndArt) => LossArt;

  /** The opening's lost fight in the loss screen's hand, over openingLossCard. */
  private openingLossFlow(w: World): void {
    const up = w.classDef.abilities[FIRST_DELVE.upgrade.slot];
    const boss = w.enemies.find((e) => e.def.rank === 'boss');
    const stands = !!boss && boss.hp > 0;
    showEndCard({
      title: $('endTitle').textContent ?? '', more: false, back: false, cause: w.player.lastHurtBy,
      view: openingView({
        boiled: w.boilStart >= 0, first: w.rematch === 0, kept: w.midFireAt >= 0, skill: up.name, key: matchMedia('(pointer: coarse)').matches ? '' : up.key,
        boss: stands ? boss.def.name : undefined, left: stands ? bossLeft(boss) : 0,
        rolls: w.player.rolls ?? 0, stops: slotOpen(3, w.player.unlockLevel) ? w.player.interrupts ?? 0 : 0,
      }),
      ...(this.lossArt?.('boss') ?? {}),
    });
  }

  /** The opening's won card in the same hand, over homeCard (batch 17 step 6d). */
  private homeFlow(w: World, said: { level: string; skills: string; spark?: string }, rewards?: RunRewards, hero?: HeroProfile): void {
    const pick = rewards?.items.length ? chestPick(rewards, hero) : undefined;
    const worn = !!pick && !!hero && equippedItems(hero).some((i) => i.name === pick.name);
    showEndCard({
      title: $('endTitle').textContent ?? '', won: true, more: false, back: false,
      view: homeView({
        ...said, embers: rewards?.embersGained ?? 0,
        // Her first piece goes on by itself, which a new player should know; its colour says how rare it is.
        item: pick && { name: pick.name, kind: worn ? 'Equipped' : pick.kind, color: pick.rarity ? RARITY[pick.rarity].color : '' },
        rolls: w.player.rolls ?? 0, stops: slotOpen(3, w.player.unlockLevel) ? w.player.interrupts ?? 0 : 0,
      }),
      ...(this.lossArt?.('broken') ?? {}),
    });
  }

  /**
   * Top ten step 16, "Look at your party": with company (co-op or bots) the end screen lists the other heroes; a tap
   * opens a view-only sheet with their class, gear score, worn gear (Treasures marked) and this delve's Sparks.
   */
  private endParty(w: World): void {
    const box = $('endParty');
    box.innerHTML = '';
    if (w.heroes.length < 2) return;
    const others = w.heroes.map((_, j) => j).filter((j) => j !== w.acting);
    const look = (j: number): InspectHero => {
      const slot = w.heroes[j];
      const d = w.heroData(j);
      const bot = isBotAlly(w, j);
      const sparks: InspectSpark[] = (Object.keys(d.talents) as TalentId[])
        .filter((id) => (d.talents[id] ?? 0) > 0 && TALENTS[id])
        .map((id) => ({ name: TALENTS[id].name, n: d.talents[id] ?? 0, maxRank: TALENTS[id].maxRank, color: BRANCH_COLOR[TALENTS[id].branch] }));
      return { name: bot ? botName(slot.name) : slot.name, cls: slot.cls, level: d.player.level, gear: slot.gear, stance: d.player.stance, bot, sparks };
    };
    // Batch 16 step 5zy (Steve's pick, 22 Dec 2026): a bar of the party's damage, a part per hero in its class colour, yours
    // first and outlined, and each hero's share on its button.
    const sh = w.partyShare();
    const tot = sh.dmg.reduce((a, x) => a + x, 0);
    const pc = (j: number) => (tot > 0 ? Math.round((sh.dmg[j] / tot) * 100) : 0);
    const order = [w.acting, ...others];
    const said = shareLine(sh, w.acting, myRole(w) === 'tank');
    const bar = tot > 0 ? `<div class="ep-bar" role="img" aria-label="${esc(said)}">${order.map((j) =>
      `<i${j === w.acting ? ' class="me"' : ''} style="--gc:${CLASS_ICON[w.heroes[j].cls].color};flex-grow:${Math.max(0.001, sh.dmg[j] / tot)}"></i>`).join('')}</div>` : '';
    box.innerHTML = bar + `<span class="ep-h">${tot > 0 ? `The party's damage: you ${pc(w.acting)}%` : 'Party'}</span>` + others.map((j) => {
      const ic = CLASS_ICON[w.heroes[j].cls];
      const bot = isBotAlly(w, j) ? `<span class="pfbot" aria-label="Bot">${pix(BOT_BADGE, 8)}</span>` : '';
      return `<button class="ep" data-h="${j}" style="--gc:${ic.color}" title="Look at this hero" data-sfx="click"><span class="gtile">${pix(ic.px, 16)}${bot}</span><b></b>${tot > 0 ? `<s>${pc(j)}%</s>` : ''}</button>`;
    }).join('');
    box.querySelectorAll<HTMLButtonElement>('.ep').forEach((b) => {
      const j = Number(b.dataset.h);
      b.querySelector('b')!.textContent = isBotAlly(w, j) ? botName(w.heroes[j].name) : w.heroes[j].name;
      b.addEventListener('click', () => openInspect(look(j)));
    });
  }

  /** Batch 16 step 5zzzzl: the player sent the won Key to another effect: the end screen's two lines about it follow. */
  steered(st: KeyFxSteer, on?: string): void {
    for (const d of $('endBrief').children) if (d.textContent === this.steerWas) d.textContent = steerLine(st);
    this.steerWas = steerLine(st);
    const n = document.querySelector('#end .steer-note');
    if (n) n.innerHTML = steerNote(st, on);
  }
  private steerWas = '';

  /** Batch 20 step 2: the chest's new trick was put on from the chest: the end screen's line follows. */
  trickOn(id: TrickId | undefined, hero: HeroProfile): void {
    const n = document.querySelector('#end .trick-note');
    if (n && id) n.innerHTML = trickNote(id, hero);
  }

  /**
   * Top ten step 6, the Deeper Door (docs/design/top-ten.md idea 7): on a won run's end screen, with its loot in view,
   * one hard room at the next tier. Its two buttons are #deeperGo (main.ts goDeeper) and #deeperLeave; hidden for any
   * run the door isn't open to (World.deeperOpen). `pastSeal`: the door's tier is behind the Court's First Seal.
   */
  deeperCard(w: World, rewards?: RunRewards, pastSeal = false): void {
    const box = $('endDeeper');
    // Batch 16 step 5m (small phone panel, 320x568: the end screen's first view showed the door card and one loot line,
    // the rest under the sticky buttons). Design call (Steve may veto): on a short portrait phone the loot comes first and
    // the door's card right under it; elsewhere the card stays above, loot beside it.
    const grid = document.querySelector('#end .end-grid');
    if (grid) {
      const after = this.shortPhone();
      if (after && grid.nextElementSibling !== box) grid.after(box);
      else if (!after && box.nextElementSibling !== $('stats')) $('stats').before(box);
    }
    box.hidden = !w.deeperOpen || !rewards;
    if (box.hidden) { box.innerHTML = ''; return; }
    const carried = rewards!.carriedEmbers ?? 0;
    const stake = deeperStake(carried);
    // Batch 10 fix 9b (17 Dec panel): at the Seal the door's tier is a sealed one, and a bare "Tier 7" sat right under
    // "Tier 7 is sealed." Design call (Steve may veto): the one room stays as a taste, and says what it is.
    box.innerHTML = `<div class="dd-top"><b>The Deeper Door</b><span>${pastSeal ? 'One room past the Seal' : `Tier ${w.tier + DEEPER.tiers}`}</span></div>`
      + `<div>${pastSeal ? 'A peek behind the Seal: one hard room' : 'One more hard room'} past the boss. Its heat rises after ${DEEPER.heat.at} s.</div>`
      + '<ul>'
      + `<li class="dd-win">Win: a Rare or better item${carried ? `, and ${carried} more embers` : ''}</li>`
      + `<li class="dd-lose">Fall: keep the boss's loot${stake ? `, lose ${stake} ${stake === 1 ? 'ember' : 'embers'}` : ''}</li>`
      + '<li>Leave: keep everything</li>'
      + '</ul>'
      + '<div class="dd-btns"><button class="ghost" id="deeperLeave">Leave</button><button class="primary" id="deeperGo">Go deeper</button></div>';
  }

  /** The Deeper Door's room is over: the end screen again, with what the room paid or cost. */
  /**
   * Top ten step 14, Boss Rush (docs/design/boss-rush.md): the Rush's end screen, after its last boss or the boss that
   * felled you. The last fight's mastery tiles stay; the title, line, per-boss times, best time and embers are the Rush's.
   * `names`: the Rush's bosses in order.
   */
  showRushEnd(w: World, r: RushDone, res: RushRewards, names: string[], hero: HeroProfile): void {
    this.showEnd(w, undefined, hero);
    $('end').classList.add('rush');
    const done = r.felled === r.of;
    $('end').classList.toggle('win', done);
    $('end').classList.toggle('loss', !done);
    $('endTitle').textContent = done ? 'Boss Rush done' : 'The Rush ends';
    $('endSub').textContent = done ? `${r.of} bosses in ${clock(r.time)}.` : `${names[r.felled] ?? 'A boss'} stopped you at boss ${r.felled + 1} of ${r.of}.`;
    const best = done
      ? res.newBest ? `New best for ${r.of} bosses: <b>${clock(r.time)}</b>` : res.best !== undefined ? `Your best for ${r.of} bosses: <b>${clock(res.best)}</b>` : ''
      : res.best !== undefined ? `Your best for ${r.of} bosses: <b>${clock(res.best)}</b>` : 'Finish all of them for a best time.';
    // Playtest 11 Dec (phone): the Rush end was a run-on line of times and one ember line over a blank screen. Now one
    // row per boss (felled, the one that stopped you, not reached), the embers as the card's big number, and the
    // screen's few cards sit in the middle (index.html #end.rush).
    const rows = names.slice(0, r.of).map((n, k) => {
      const st = k < r.felled ? 'felled' : k === r.felled ? 'stopped' : 'unseen';
      const t = st === 'felled' ? clock(r.legs[k] ?? 0) : st === 'stopped' ? 'Fell here' : 'Not reached';
      return `<li class="rr-${st}"><span class="rr-k">${k + 1}</span><span class="rr-n">${n}</span><b>${t}</b></li>`;
    }).join('');
    // The last fight's lesson and run stats are about one leg (and its tier ladder), not the Rush.
    $('endMastery').querySelector('.m-lesson')?.remove();
    $('endMastery').querySelector('.m-best')?.remove();
    $('endFight').hidden = true;
    $('stats').innerHTML = '';
    $('endShape').innerHTML = '';
    // Its button says "See your Sparks", so they stand open.
    $('endAllName').textContent = 'Your Sparks';
    $('endRunSay').textContent = '';
    ($('endAll') as HTMLDetailsElement).open = true;
    $('endAll').hidden = !$('endTalents').childElementCount;
    $('endMastery').insertAdjacentHTML('beforeend', `${rows ? `<ol class="rush-rows">${rows}</ol>` : ''}${best ? `<div class="m-best${res.newBest ? ' new' : ''}">${best}</div>` : ''}`);
    $('endXp').innerHTML = res.embers
      ? `<div class="rush-pay"><b>+${res.embers}</b><span>embers, ${RUSH_RUN.embersPerBoss} for each boss felled<br>You have ${hero.embers} embers for the Forge</span></div>`
      : '<div class="rush-pay none"><span>No boss felled, no embers. Each boss you fell pays ' + RUSH_RUN.embersPerBoss + '.</span></div>';
    $('rewards').innerHTML = '';
    $('againBtn').textContent = 'Rush again';
    // Its embers and a new best time get their chimes after the last leg's sting (client/audio/rewards.ts rushCues).
    audio.rushRewards(res);
    showEndCard({
      title: $('endTitle').textContent ?? '', view: rushView(r, res, names, hero.embers), won: done, more: $('endTalents').childElementCount ? 'See your Sparks' : false,
      ...(this.lossArt?.(done ? 'broken' : 'boss') ?? {}),
    });
  }

  showDeeperEnd(w: World, res: DeeperResult, hero: HeroProfile): void {
    setAmuletSkills(hero);
    this.showEnd(w, undefined, hero);
    $('endDeeper').hidden = true;
    $('endTitle').textContent = res.won ? 'Deeper, and back' : 'The deep took you';
    $('endSub').textContent = res.won ? 'The room past the boss is yours.' : "The boss's loot is still yours.";
    $('endCause').hidden = res.won || !$('endCause').textContent;
    // Batch 14 fix 7g (panel: "one item and a huge blank space, no XP or embers line"): the room's own card, on the Boss
    // Rush layout (index.html #end.deeper): the embers as the big number with the purse under it, any Treasure lines,
    // then the room's finds, all in the middle of the screen. The run's stats and the short-screen lines are the boss
    // fight's, already seen, so they stay off this screen.
    $('end').classList.add('deeper');
    const tl = res.won ? treasureLines(res.treasures ?? []) : [];
    $('endMastery').innerHTML = tl.length ? `<div class="m-lesson">${tl.map((l) => `<b>${l}</b>`).join(' · ')}</div>` : '';
    $('endMastery').hidden = !tl.length;
    $('endXp').innerHTML = res.won
      ? `<div class="rush-pay"><b>+${res.embers}</b><span>embers from the Deeper Door: your stake back, and the run's embers again<br>You have ${hero.embers} embers for the Forge</span></div>`
      : `<div class="rush-pay none"><span>${res.lost ? `You lost the ${res.lost} ${res.lost === 1 ? 'ember' : 'embers'} you staked at the door.` : 'Nothing lost at the door.'}<br>You have ${hero.embers} embers for the Forge</span></div>`;
    const equipped = new Set(Object.values(hero.equipped));
    $('rewards').innerHTML = !res.items.length
      ? (res.won ? '<div class="top"><b>From the deep</b><span>No item this time</span></div>' : '')
      : `<div class="top"><b>From the deep</b><span>${res.items.length} ${res.items.length === 1 ? 'item' : 'items'}</span></div>`
      + res.items.map((it, k) => `<div class="item r-${it.rarity}" style="--rc:${RARITY[it.rarity].color};--k:${k}">${itemHtml(it, equipped.has(it.id) ? '<span class="tagE">Equipped</span>' : '', setsWorn(hero))}</div>`).join('');
    const pick = res.won && (res.items.length || res.treasures?.length) ? chestPick({ items: res.items, treasures: res.treasures } as RunRewards, hero) : undefined;
    const n = res.items.length;
    showEndCard({
      title: $('endTitle').textContent ?? '', view: deeperView(res, hero.embers, pick, tl), won: res.won, cause: w.player.lastHurtBy,
      tip: pick?.up, tipHead: pick?.kind, prize: pick && { icon: pick.icon, color: pick.rarity ? RARITY[pick.rarity].color : '#ddb255' },
      more: n ? (n === 1 ? 'See its stats' : 'See their stats') : false,
      ...(this.lossArt?.(res.won ? 'alone' : 'felled') ?? {}),
    });
  }

  /**
   * CP3 opening, PR 4 (docs/design/opening.md beat 3:50, "Home"): a won opening ends on its own card, standing on the
   * end screen until the Wick diorama lands. It shows the embers carried home, her one item, the two answers learned
   * (Rolled N, Quenched N), the Hearthkeeper's "Bring more." and one button, Back to Wick (main.ts:
   * it opens the class pick, then the Delve-and-Forge hub, homeHub). Everything else on the end
   * screen (XP, stats, run chips, Sparks, the world boss, Main menu) is hidden by #end.home (rule 4, rule 5).
   */
  private homeCard(w: World, rewards?: RunRewards, hero?: HeroProfile): { level: string; skills: string; spark?: string } | undefined {
    const loss = isOpeningLoss(w);
    const home = isHome(w) || loss;
    $('end').classList.toggle('home', home);
    $('end').classList.toggle('openloss', loss);
    if (loss) { this.openingLossCard(w); return undefined; }
    if (!home) return undefined;
    // The Forge card may have set the button before the rematch (main.ts coopButton leaves it alone only on that card).
    $('againBtn').textContent = 'Back to Wick';
    const n = rewards?.embersGained ?? 0;
    // The blue button's name for this class (Quench for the Emberwright, the only class in the opening).
    const tiles = answerTiles(w);
    // Batch 15 step 13c (19 Dec panel: "no Victory", "feels flat" after the boss): a won boss fight says so first, and
    // her fall is the line under it; Back in Wick and the Forge lighting stay in that line (HOME_LINES.sub).
    $('endTitle').textContent = HOME_LINES.title;
    $('endSub').textContent = HOME_LINES.sub;
    $('endCause').hidden = true;
    // Batch 8 step 5 (kid words): one line, and what it does behind More (it ran to 4 lines on a phone).
    const bp = rewards ? blueprintShort(rewards) : null;
    // Batch 15 step 13c: the hero level the opening reached, and the skills delve 2's bar gains (the opening hides W and
    // E, rule 2; Combustion is new here unless it lit in her fight or a rematch). Each named, so none arrives unannounced.
    const lvl = rewards?.levelsGained && hero ? HOME_LINES.level(hero.level) : '';
    const gainsAt = hero ? [0, 1, 2, 3].filter((i) => !w.unlocked(i) && (slotOpen(i, hero.level) || !!bonusSlots(hero)?.includes(i))) : [];
    const gains = gainsAt.map((i) => w.classDef.abilities[i].name);
    this.markNewSkills(w.cls, gainsAt);
    const skills = homeSkills(gains);
    $('endMastery').innerHTML = (lvl || skills ? `<div class="m-level">${lvl ? `<b>${lvl}</b>` : ''}${skills ? `<span>${skills}</span>` : ''}</div>` : '')
      + `<div class="m-home">${HOME_LINES.embers(n)}</div>`
      + (bp ? `<details class="m-home m-bp"><summary>${bp.head} <span class="m-more">More</span></summary><div>${bp.more}</div></details>` : '')
      + (tiles.length ? `<div class="m-tiles">${tiles.join('')}</div>` : '')
      + `<div class="m-keeper">${HOME_LINES.keeper}</div>`;
    $('rewards').querySelector('.eqUp')?.remove();
    return { level: lvl, skills, spark: bp?.head };
  }

  /**
   * Epic bosses step 2 (docs/design/opening.md, "Lose, get stronger, rematch"): a lost opening's card, on the Home card's
   * layout. Her line, one Hearthkeeper line and the Forge's one lit upgrade (Combustion, FIRST_DELVE.upgrade), then one
   * button back to her door (main.ts againBtn starts the rematch). After a lost rematch: her line and "Back to her door".
   */
  private openingLossCard(w: World): void {
    const up = w.classDef.abilities[FIRST_DELVE.upgrade.slot];
    const first = w.rematch === 0;
    $('endTitle').textContent = w.boilStart >= 0 ? LOSS_LINES.title : LOSS_LINES.titleEarly;
    $('endSub').textContent = `"${LOSS_LINES.her}"`;
    $('endCause').hidden = true;
    // Playtest 11 Dec (phone): this card was two lines over ~700 px of black. It now says how close the fight was
    // (her health left, your rolls and Quenches), and the cards sit in the middle (#end.home).
    const boss = w.enemies.find((e) => e.def.rank === 'boss');
    const left = boss ? bossLeft(boss) : 0;
    const tiles = answerTiles(w);
    const close = boss && boss.hp > 0 ? `<div class="ol-left"><div class="top"><b>${boss.def.name}</b><span>${left}% left</span></div>`
      + `<div class="meter danger"><div style="width:${left}%"></div></div></div>` : '';
    $('endMastery').innerHTML = close
      + (tiles.length ? `<div class="m-tiles">${tiles.join('')}</div>` : '')
      + (first ? `<div class="m-home ol-forge">${(w.midFireAt >= 0 ? LOSS_LINES.kept : LOSS_LINES.forge)(up.name, matchMedia('(pointer: coarse)').matches ? '' : up.key)}</div>` : `<div class="m-home">${LOSS_LINES.again}</div>`)
      + `<div class="m-keeper">${first ? LOSS_LINES.keeper : LOSS_LINES.keeperAgain}</div>`;
    $('rewards').querySelector('.eqUp')?.remove();
    $('againBtn').textContent = first ? LOSS_LINES.take(up.name) : LOSS_LINES.retry;
  }

  private setupStick(): void {
    const zone = $('touch');
    const base = $('stickBase');
    const knob = $('stickKnob');
    let id: number | null = null;
    /** When the stick was last near its middle (ms), for the flick roll. */
    let flickAt = 0;
    /** The roll freeze: the stick has been near its middle (or freshly touched) since, so a push now is a roll. */
    let holdArmed = false;
    let ox = 0;
    let oy = 0;
    const R = 56;
    // QA, 25 Nov (Steve on a phone: the stick got stuck moving one way and he had to quit). A finger-up can be lost (an
    // app switch, a notification pulled down, a system gesture), and then the stick kept its last direction and ignored
    // every new touch, since it still thought the first finger was down. Now the stick lets go whenever the page loses
    // the finger or the focus, and a new touch always takes over from a stale one.
    const release = () => {
      if (id === null) return;
      try {
        if (zone.hasPointerCapture(id)) zone.releasePointerCapture(id);
      } catch {
        // The pointer is already gone.
      }
      id = null;
      base.hidden = true;
      this.handlers?.onStick(0, 0);
    };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null && id !== e.pointerId) release();
      if (id !== null) return;
      id = e.pointerId;
      flickAt = performance.now();
      holdArmed = this.coach.hold === 'roll';
      ox = e.clientX;
      oy = e.clientY;
      base.style.left = `${ox}px`;
      base.style.top = `${oy}px`;
      knob.style.transform = 'translate(-50%, -50%)';
      base.hidden = false;
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx = (dx / d) * R;
        dy = (dy / d) * R;
      }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      // Past 30% deflection the hero runs at full speed; below it, walks.
      const mag = Math.min(1, d / R);
      // 1.0 CP2 Dodge "Flick the stick": from near the middle to the edge within FLICK.ms rolls that way.
      const now = performance.now();
      // Batch 4 step 4 (14 Dec panel issue 5: a kid kept moving the stick and the roll freeze looked stuck): while the
      // opening is frozen on the roll, a push of the stick from near its middle (or a new touch) rolls that way, at any
      // speed. A finger already held at the edge when the freeze came has to come back first, so the line gets read.
      const frozen = this.coach.hold === 'roll';
      if (!frozen) holdArmed = false;
      if (mag < FLICK.from) { flickAt = now; if (frozen) holdArmed = true; }
      else if (frozen && holdArmed && mag >= FLICK.held) {
        holdArmed = false;
        this.handlers?.onStick(dx / R / mag, dy / R / mag);
        this.handlers?.onCast(ROLL_SLOT);
      } else if (display.dodge === 'flick' && mag >= 1 && flickAt > 0 && now - flickAt <= FLICK.ms) {
        flickAt = 0;
        this.handlers?.onStick(dx / R, dy / R);
        this.handlers?.onCast(ROLL_SLOT);
      }
      if (d < 4) this.handlers?.onStick(0, 0);
      else {
        const k = mag > 0.3 ? 1 / R / mag : 1 / R;
        this.handlers?.onStick(dx * k, dy * k);
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      base.hidden = true;
      this.handlers?.onStick(0, 0);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  }
}


