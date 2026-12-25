/** Title-screen hero hub: level, gear, passive points, tier select and bags. */
import { RELICS, RelicId, isRelicBlueprint } from '../sim/content/relics';
import { firstClearRarity } from '../sim/world';
import {
  achievementView, collectionOf, keyLevelOf, keyPlayed, keysOpen, pickKey, topKeyWon, wearCosmetic,
  ALL_DAMAGE, ALL_DAMAGE_TIP, LOSES, HeroProfile, characterOf, switchClass, lootUpgrades, betterGear, freeUpgrades, tradesFor, higherButWeaker, equipBest, equip, equipPreview, wearVerdict, wearWords, equippedItems, gearScore, gearText, gearDelta, heroMaxLevel, heroXpToNext, heroScore, itemScore,
  grantBossReward, BOSS_SHARE, bossRewards, bossShare, BLUEPRINT_VIEW_AT, blueprintBook, relicBook, charactersMade, resetCharacter, pointsAvailable, salvage, salvageAll, salvageAllPlan, spendPoint, gritFor, resetTree, altsOn, altsPicked, cacheChoices, pickCache, treasureLine, savedRuns, type CacheReward,
  firstWinPlaces, grownEmbers, grownPlace, placeOpen,
} from '../sim/hero';
import { TREE_KEYSTONE_POINTS, TREE_NODES, TreeNodeId, branchPoints, canTakeNode, treeOf } from '../sim/content/trees';
import { BRANCH_DOES, BRANCH_NAMES, TALENTS } from '../sim/content/emberwright';
import { BossStatus, BountyBoard, KeyBoard, cloud } from './cloud';
import { ALT_OPTIONS, AltId, CLASSES, CLASS_IDS, SLAG_GUNNER, SLOT_UNLOCK, slotOpen } from '../sim/content/classes';
import { ITEM_LINES, Item, RARITY, SLOTS, Slot, GROUP_HOARD, TREASURE_MAX_RANK, TreasureDef, STATS, AMULET, amuletBuff, amuletTemper } from '../sim/content/items';
import { ACHIEVEMENTS } from '../sim/content/achievements';
import { COLLECTION_REWARDS, rewardProgress } from '../sim/content/collections';
import { SETS } from '../sim/content/sets';
import { ruleText } from '../sim/content/ruletext';
import { GLOWS } from '../sim/content/season';
import { itemHtml, setAmuletSkills, setsWorn } from './ui';
import { GRIT, MAX_TIER, placeFloorTier, playTop, startTier } from '../sim/content/scaling';
import { atSeal, sealStands, sealed } from '../sim/content/freepart';
import { SEAL_NAME, SEAL_NO_STORE, SEAL_TIER, sealBrokenView, sealButtonFor, sealSettingsHtml, sealSheetHtml, type SealShopView } from './sealsheet';
import { SEAL_WORDS } from './seal';
import { DUNGEONS, DUNGEON_IDS, DungeonId, partyBlocker, partyLabel, worldBossLabel } from '../sim/content/dungeon';
import { BOT_FILL, botFillBlocker, coopBotLine, fillClasses } from '../sim/content/botfill';
import type { ClassId } from '../sim/content/emberwright';
import { trickMissing, trickName, trickShort, trickText, type TrickId } from '../sim/content/tricks';
import { DARE_TUNING, dareLootLine, daresFor, daresOpen } from '../sim/content/dares';
import { OMENS, OMEN_FROM_TIER, OMEN_IDS, OMEN_TIERS, OMEN_TUNING, OmenId, bossOmenAt, keyOmenWords, omenMakeup, omensFor, tierOmenWords, weekOf } from '../sim/content/omens';
import { TIER_RULES, tierRuleAt } from '../sim/content/tierrules';
import { HEATS, heatApplies, heatForRun } from '../sim/content/heat';
import { SEEN_KIND_NAME, SEEN_KIND_NOTE, seenIn, type SeenKind } from '../sim/seen';
import { NOTICE_BOARD_FIRST_LINE, boardOpen } from '../sim/noticeboard';
import { JOURNAL_FIRST_LINE, JOURNAL_PAGES, JOURNAL_PAGE_NAME, journalOpen, journalPlaces, journalTreasures, placeLock, placeLockWhy, placesToTell, treasuresLeft, type JournalPage, type JournalTreasure } from '../sim/journal';
import { keeperBackfill, keeperLine } from '../sim/keeper';
import { bountyEmbers, bountyFor, dayOf } from '../sim/content/bounty';
import { clock } from '../sim/mastery';
import { RUSH_RUN, rushKey, rushOpen, rushPlaces, rushTier } from '../sim/content/bossrush';
import { CACHE, CACHE_FIRST_LINE, cacheNextAt, cacheState, type CacheRewardKind } from '../sim/content/cache';
import { KEYS, keyEmbers, keyOmens, keyPar, keyScale, keyTier } from '../sim/content/keys';
import { CRAFT_RANKS, buyCraft, craftRank, nextCraft } from '../sim/content/craft';
import { asWorn, canTemper, canUpgrade, temperAmulet, temperItem, temperTarget, upgradeGain, upgradeItem } from '../sim/forge';
import { effectsLost } from '../sim/content/words5n';
import { critFull, heroSheet, SHEET_FOOT } from '../sim/statsheet';
import { bestInSlot, bisGaps, bisLevelTold, bisLine, type BestInSlot } from '../sim/bis';
import { bonusSlots, HOME_HUB_LINES, homeForgeBuy, homeHub } from './opening';
import { forgeReady, keyFxSheetLine, keyLootLine, keyLossHeld } from '../sim/progressline';
import { telemetry } from './telemetry';
import { BackNav, EDGE_PX, isEdgeSwipe, needsOwnSwipe } from './backnav';
import { relicPix } from './relicpix';
import { placePix, townPix } from './townicons';
import { SCENE_FPS, TownPainter } from './townscene';
import { BUILDING_DOES, BUILDING_NAME, BUILDINGS, Building, HEARTH_AT, HEARTH_PLATE, hearthTop, KEEPER_AT, plateTop, TIGHT, TOWN_H, TOWN_SPOTS, TOWN_W, darkLine, HOME_TAP_LINES, litKey, SKY_CROP, SIDE_CROP, townScale, townState, type TownState } from './town';
import { hideTip, setTip, toggleTip } from './tips';
import { drawWorldBossPortrait } from './textures';
import { hd2dWanted, whenHd2dModule } from './hd2d/api';
import { newcomer } from './mystery';
import { FIRST_SIGHT, HELP } from '../sim/content/help';
import { BOOK_ICON, BOT_ICON, CLASS_ICON, medalTile, MYTHIC_ICON, SET_COLOR, SET_ICON, WEAPON_FX_ICON, heatTile, omenTile, seenIcon } from './icons';
import { gridSvg, pix, PIX, type PixId } from './pixicons';
import { pieceKey } from './weaponpix';
import { ICONS as PIECES, IPAL } from './winflow';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** CP6: set once the Journal has been opened (its "New" mark and the Hearthkeeper's first line go away). */
const JOURNAL_READ_KEY = 'horders.ui.journal';
/** CP6: set once the Weekly Cache sheet has been opened (the Hearthkeeper's first line goes away). */
const CACHE_READ_KEY = 'horders.ui.cache';
/** CP6: set once the Notice Board has been opened (its "New" mark and the Hearthkeeper's first line go away). */
const BOARD_READ_KEY = 'horders.ui.board';
/** CP6: the Hearthkeeper's lines already said in this browser (sim/keeper.ts), as a JSON list of ids. */
const KEEPER_KEY = 'horders.ui.keeper';
/** Batch 16 step 5zzd: why a place shows no Key chip (the dim "No Key here" chip's sheet). */
export const NO_KEY_HERE = (party: boolean): string => party
  ? "Delver's Keys are played alone. Leave the party, then pick a solo place to use your Key."
  : `Delver's Keys open only in the solo places (${DUNGEON_IDS.filter((d) => DUNGEONS[d].style === 'solo').map((d) => DUNGEONS[d].name).join(', ')}), not in group places or raids. Pick one of those to use your Key.`;

type PrepKind = 'heat' | 'omens' | 'board' | 'key' | 'dares' | 'nokey';
function readFlag(key: string): boolean {
  try { return localStorage.getItem(key) === '1'; } catch { return false; }
}
function writeFlag(key: string): void {
  try { localStorage.setItem(key, '1'); } catch { /* private mode: it shows again next visit */ }
}
/** Batch 6 step 2: the places the town has already announced as new (once per browser, like the buildings' first light). */
const PLACES_TOLD_KEY = 'horders.placesTold';
function readTold(): DungeonId[] {
  try { const v = JSON.parse(localStorage.getItem(PLACES_TOLD_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function writeTold(ids: DungeonId[]): void {
  try { localStorage.setItem(PLACES_TOLD_KEY, JSON.stringify([...new Set(ids)])); } catch { /* private mode: told again next visit */ }
}
/** A place tile's short name where the full one doesn't fit a 320 px phone's tile (the line under the rows names it in full). */
const TILE_NAME: Partial<Record<DungeonId, string>> = { foundry: 'Foundry' };
/** The picker's three rows (batch 6 step 2): every open place at once, no sideways row. */
const PICKER_ROWS: { name: string; has: (d: DungeonId) => boolean }[] = [
  { name: 'Solo', has: (d) => DUNGEONS[d].style === 'solo' },
  { name: 'Group', has: (d) => DUNGEONS[d].style === 'group' && !DUNGEONS[d].raid },
  { name: 'Raid', has: (d) => !!DUNGEONS[d].raid },
];
const KIT_KEY = 'horders.ui.kit';
function readKitOpen(): boolean {
  try {
    const v = localStorage.getItem(KIT_KEY);
    if (v === '1' || v === '0') return v === '1';
  } catch { /* storage blocked */ }
  return typeof matchMedia === 'function' && matchMedia('(min-width: 900px) and (min-height: 600px)').matches;
}
/** Phones and small tablets get the tabbed hub (docs/design/mobile-ux.md §3.1); wide screens keep two columns. */
const TABS_MQ = '(max-width: 899px), (max-height: 599px)';
/** 'town' is the town of Wick (phones); the others are what its buildings open. */
export type HubTab = 'town' | 'delve' | 'hero' | 'bags' | 'group';
/** The Hearthkeeper's first line for the Long Hall (docs/design/town.md "New names and lines"; Steve may veto). */
export const LONG_HALL_LINE = 'Folk meet in the Long Hall before they go down together.';
const LONG_SAID_KEY = 'wick.said.long';
/**
 * The Hearthkeeper's welcome for a save that played before the town existed (its first town visit): the old tab bar is
 * gone, so she says the buildings are the menus. Steve may veto the wording.
 */
export const TOWN_TOUR_LINE = 'Wick lit up while you were below. Tap a name to go in. The bar below picks where you delve.';
const TOWN_TOUR_KEY = 'wick.said.tour';
/** The same line as HTML: screens under 700 px tall keep her bubble to one line, so they show only the middle. */
const TOWN_TOUR_HTML = '<span class="tt-x">Wick lit up while you were below. </span>Tap a name to go in.<span class="tt-x"> The bar below picks where you delve.</span>';
const SEEN_KEY = 'horders.ui.seen';
/** Item ids each class has already seen in its bags, for the Bags badge. */
function readSeen(): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}
const SLOT_LABEL: Record<Slot, string> = { weapon: 'Weapon', head: 'Head', chest: 'Chest', hands: 'Hands', ring: 'Ring', trinket: 'Amulet' };

/**
 * Batch L step L5: the best-in-slot block of a Hero tab slot's tip. Batch 16 step 5zzzzzf: worn, it is one line; else which
 * piece, where it drops and what yours still lacks.
 */
function bisTipHtml(b: BestInSlot, slotWord: string): string {
  const say = b.met ? `<div class="st bis-ok">${townPix('tick')} Best in slot</div>`
    : `<div class="st"><b>${bisLine(b, slotWord)}</b></div><div class="st">From ${b.where}.</div>${b.worn ? `<div class="st bis-gap">Yours still needs: ${bisGaps(b).join(', ')}.</div>` : ''}`;
  return `<div class="info bis-tip" style="--rc:${RARITY[b.rarity].color}">${say}</div>`;
}

/** A role's class glyph in a small tinted tile (the Bulwark is the tank, the Lumen the healer). */
function roleTile(cls: 'bulwark' | 'lumen', size: number): string {
  const ic = CLASS_ICON[cls];
  return `<span class="gtile" style="--gc:${ic.color}">${pix(ic.px, size)}</span>`;
}

/** A gear slot's picture in the bags: the same piece that rises out of the win screen's chest. */
function pieceIcon(slot: Slot, size: number, name?: string): string {
  return gridSvg(PIECES[pieceKey(slot, name)], size, IPAL, false);
}

/** Batch 17 step 6b: an item card's picture, on a plate of its rarity's colour. */
const piecePic = (it: Item): string => `<span class="it-pic" aria-hidden="true">${pieceIcon(it.slot, 48, it.name)}</span>`;

/** The shared bottom sheet (docs/design/mobile-ux.md §3.6). Content is game data only. */
export function openSheet(title: string, html: string, hand?: 'item' | 'salvage' | 'journal' | 'reset' | 'board' | 'omens' | 'key' | 'seal'): void {
  $('sheetTitle').textContent = title;
  $('sheetBody').innerHTML = html;
  const sheet = $('sheet');
  delete sheet.dataset.prep;
  delete sheet.dataset.leave;
  delete sheet.dataset.seal;
  // Batch 17 steps 6b, 6e: a hand puts a sheet in the win screen's look (bagshand.css, hallshand.css, prephand.css, sealhand.css); the rest keep theirs.
  if (hand) sheet.dataset.hand = hand; else delete sheet.dataset.hand;
  sheet.hidden = false;
}

/** The world boss's rule, on its card and in its tip. */
const BOSS_RULE = `Every delve you finish strikes it with the damage you dealt, and your hits on the boss count triple. Deal ${BOSS_SHARE.toLocaleString()} for an Epic reward, one a boss.`;

/** Batch 16 step 5zzzzzo: how many spare pieces the phone Bags show before "Show N more" (every new one shows). Open to Steve's veto. */
const BAG_ROWS = 5;
/** Batch 20 step 2: skill tricks shown at once on the Hero tab; past this the ones not worn wait behind a tap. */
const TRICKS_SHOWN = 4;

/** A part of the phone Bags behind one line: its name, and what it holds. */
const bagFold = (id: string, name: string, says: string, body: string): string =>
  `<details class="sfold bfold" data-f="${id}"><summary><span>${name}</span><span class="bf-n">${says}</span><i class="chev" aria-hidden="true"></i></summary>${body}</details>`;

export class Hub {
  tier = 1;
  dungeon: DungeonId = 'kiln';
  /**
   * Batch 6 step 2 ("new places one tap from town"): a place that opened since the town last looked is picked for the
   * next delve, once. `newPick` is that place; `ownPick` is the player's own pick, which comes back once the new place
   * has been entered (it shows in the Journal's places). Tapping any place in the picker makes that the player's pick.
   */
  newPick: DungeonId | null = null;
  private ownPick: DungeonId | null = null;
  /**
   * Batch 16 step 5g (19 Dec panel, small phone Q4): a delve started in the town's new pick makes it the player's own
   * pick, so the hub keeps it after the run (Main menu) as "Delve again" does (main.ts againPlace). Before, the hub
   * handed the Delve button back to the old pick (the Kiln) once the run's Seen log showed the new place.
   */
  played(d: DungeonId): void {
    if (this.newPick === d) this.ownPick = d;
  }
  /** Batch 14 fix 7g: the locked door just tapped; the line under the place rows says what opens it. */
  private lockTap: DungeonId | null = null;
  boss: BossStatus | null = null;
  bossNote = '';
  private claiming = false;
  /** Set by main: starts a Boss Rush (top ten step 14, sim/content/bossrush.ts). */
  onRush: () => void = () => {};
  /** Set by main: starts today's Quick Delve (the daily bounty run in the sim). */
  onBounty: () => void = () => {};
  /** A world boss reward was claimed (an Epic): main.ts plays its chime. */
  onClaimed: () => void = () => {};
  /** Settings > Start over > Reset all progress, after its confirm (main.ts swaps in the new hero). */
  onResetAll: () => void = () => {};
  /** Set by main: starts a Delver's Key run in the picked dungeon. */
  onKey: () => void = () => {};
  /**
   * Batch 16 step 5zzzzzu (veteran, 5zzzzzq panel: back from a won Key, the big button started a plain tier 15): the place of
   * the Key just played. While it is the picked place the Delve button starts its next Key, as "Key again" on the end screen
   * does; picking a place, a tier, a Dare or another class, or playing a plain delve, puts the plain delve back.
   */
  keyNext: DungeonId | null = null;
  /** The Delve button starts a Key now. */
  keyOffered(): boolean { return this.keyNext === this.dungeon && this.keyOpen(); }
  /** Set by main: the classes in your party (empty when you play alone). */
  partyClasses: string[] = [];
  /** The online party's Slagbinder stances, in partyClasses order (undefined for other classes). */
  partyStances: (string | undefined)[] = [];
  /**
   * Fill with bots: a solo hero takes bot allies into a group dungeon (sim/content/botfill). On by default (top ten
   * step 12, "your party is always there"): a party place starts with its bot party in one tap; the chip turns it off.
   */
  fillBots = true;
  /** The host of an online party fills with bots only when asked (real guests would lose drops to bots). */
  hostFill = false;
  /** Set by main: this player hosts an online party of 2 or more (V7: the host may fill with bots). */
  hosting = false;
  /** Gear and talents fold into one summary row on phones; open by default on wide screens. */
  private kitOpen = readKitOpen();
  /** CP6: the Journal's open page and place, kept while the hub lives. */
  private journalPage: JournalPage = 'places';
  private journalPlace: DungeonId = 'kiln';
  /** The open hub tab in tab mode (the Bags tab is the bag overlay). */
  tab: HubTab = 'town';
  private tabs = typeof matchMedia === 'function' ? matchMedia(TABS_MQ) : null;
  private seen = readSeen();

  constructor(private hero: () => HeroProfile, private save: () => void) {
    const closeBag = () => {
      $('bag').hidden = true;
      this.bagsHint = false;
      this.render();
    };
    $('bagClose').addEventListener('click', closeBag);
    $('bagBack').addEventListener('click', closeBag);
    $('bagBtn').addEventListener('click', () => this.openBag());

    // Tabs: the bar shows while the hub or the bags are on screen, in tab mode only.
    const apply = () => {
      document.body.classList.toggle('tabs', !!this.tabs?.matches);
      this.render();
    };
    this.tabs?.addEventListener('change', apply);
    document.body.classList.toggle('tabs', !!this.tabs?.matches);
    document.querySelectorAll<HTMLElement>('.pic[data-pix]').forEach((el) => {
      const id = el.dataset.pix!;
      el.innerHTML = id in PIX ? pix(id as PixId, 24) : pieceIcon(id as Slot, 24);
    });
    $('tabbar').querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => this.go(b.dataset.tab as HubTab)));
    const follow = () => { $('tabbar').hidden = $('title').hidden && $('bag').hidden; this.syncTabbar(); };
    const mo = new MutationObserver(follow);
    mo.observe($('title'), { attributes: true, attributeFilter: ['hidden'] });
    mo.observe($('bag'), { attributes: true, attributeFilter: ['hidden'] });
    follow();
    $('heroStrip').addEventListener('click', () => this.go('hero'));
    this.bindTown();
    this.bindBack();
    // Batch 7 fix step 9a: the Delve sheet ends where the sticky Delve button starts (clay.css --foot-h), so no chip
    // can sit under the button. The foot's height follows the button (its text can wrap on small phones).
    const foot = document.querySelector<HTMLElement>('#title .hub-foot');
    const hub = foot?.closest<HTMLElement>('.hub');
    if (foot && hub && typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => { if (foot.offsetHeight) hub.style.setProperty('--foot-h', `${foot.offsetHeight}px`); }).observe(foot);
    }

    // Settings sheet: display options, how to play, reset.
    const sheet = $('settings');
    const snd = $('bagBtn').parentElement;
    if (snd && snd !== $('title').querySelector('.hub-top')) snd.append($('setBtn'));
    $('setBtn').addEventListener('click', () => { this.renderStartOver(); this.renderSealBox(); sheet.hidden = false; });
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
    sheet.querySelector('.sheet-x')!.addEventListener('click', () => { sheet.hidden = true; });
    const gen = $('sheet');
    gen.addEventListener('click', (e) => { if (e.target === gen) gen.hidden = true; });
    gen.querySelector('.sheet-x')!.addEventListener('click', () => { gen.hidden = true; });
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!gen.hidden) gen.hidden = true;
      else if (!sheet.hidden) sheet.hidden = true;
      else if (this.tab !== this.homeTab() && $('bag').hidden) this.go('town');
    });
  }

  /** Opens a hub tab. Bags is the bag overlay; the others are panes of the hub. */
  go(tab: HubTab): void {
    // Wide screens show the town beside the panes, so "back to the town" is back to the Delve pane (town.md).
    if (tab === 'town' && this.wide()) tab = 'delve';
    if (tab === 'bags') {
      this.openBag();
      return;
    }
    const changed = tab !== this.tab || !$('bag').hidden;
    this.tab = tab;
    if (!$('bag').hidden) { $('bag').hidden = true; this.bagsHint = false; }
    $('title').scrollTop = 0;
    this.render();
    // The new pane eases in instead of popping (phones only; see .tabswap in index.html).
    if (changed) { const t = $('title'); t.classList.remove('tabswap'); void t.offsetWidth; t.classList.add('tabswap'); }
    this.backNav?.sync();
  }

  private syncTabbar(): void {
    const on: HubTab = !$('bag').hidden ? 'bags' : this.tab;
    $('tabbar').querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      const yes = b.dataset.tab === on;
      b.classList.toggle('on', yes);
      if (yes) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  /** Items in this hero's bags that the player hasn't opened the bags to see yet. */
  private newItems(): number {
    const h = this.hero();
    const key = h.cls ?? 'emberwright';
    const seen = this.seen[key];
    if (!seen) {
      // First visit with this build: everything already held counts as seen.
      this.markSeen();
      return 0;
    }
    const set = new Set(seen);
    return h.inventory.filter((i) => !set.has(i.id)).length;
  }

  /**
   * The item-score gain of the unseen items that beat what you wear (0 when none does). Batch 16 step 5zz part 2: "beat"
   * is the one gear verdict (betterGear: stronger, nothing taken AND a higher gear score), so the Forge's "Better gear to wear" never
   * lights for a piece the chest called "stronger stats, but lower iLvl" (it said "Better gear" beside the chest's
   * "The ring you wear is better").
   */
  private newUpgradeGain(): number {
    const h = this.hero();
    const set = new Set(this.seen[h.cls ?? 'emberwright'] ?? h.inventory.map((i) => i.id));
    return Math.round(betterGear(h, h.inventory.filter((i) => !set.has(i.id))).reduce((a, u) => a + u.gain, 0));
  }

  private markSeen(): void {
    const h = this.hero();
    this.seen[h.cls ?? 'emberwright'] = h.inventory.map((i) => i.id);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen)); } catch { /* private mode */ }
  }

  /**
   * The hub after the opening (homeHub) was only Delve and a Forge tab (panel 29 Nov). Design ruling 30 Nov: one
   * next-goal line under Delve, and a pointer to a first Forge buy the opening's embers cover (Upgrade on a worn item).
   */
  private renderHomeNext(h: HeroProfile): void {
    const box = $('homeNext');
    if (!homeHub(h)) { box.hidden = true; box.innerHTML = ''; return; }
    const buy = homeForgeBuy(h);
    box.hidden = false;
    box.innerHTML = `<p class="hn-goal">${HOME_HUB_LINES.next}</p>`
      + (buy
        ? `<p class="hn-forge">${HOME_HUB_LINES.forge(buy.item.name, buy.cost)}</p><button class="sbtn hn-btn" data-hnup="${buy.item.id}" data-sfx="open">${HOME_HUB_LINES.forgeBtn}</button>`
        : `<p class="hn-forge">${HOME_HUB_LINES.spent}</p>`);
    box.querySelector<HTMLButtonElement>('[data-hnup]')?.addEventListener('click', (e) => {
      const id = (e.currentTarget as HTMLElement).dataset.hnup!;
      this.openBag();
      // Phones: the Forge is icon tiles, so open the item's card with its Upgrade button. Wider screens list it inline.
      if (this.tabs?.matches) this.openItem(id);
      else $('bagList').querySelector<HTMLElement>(`[data-it="${id}"]`)?.scrollIntoView({ block: 'center' });
    });
  }

  /** The Hearthkeeper's line for this hub visit, and the delve count it was picked at (a new delve starts a new visit). */
  private keeper: { at: number; text?: string } | null = null;

  /**
   * CP6 the Hearthkeeper's lines (docs/design/keeper-lines.md): after a delve, one line she hasn't said yet whose moment
   * has come (sim/keeper.ts). It is marked said when picked and stays for the rest of the visit. Not on the home hub,
   * which has its own next-goal line.
   */
  private renderKeeper(h: HeroProfile): void {
    const el = $('keeperLine');
    const say = $('townSay');
    if (homeHub(h)) {
      el.hidden = true;
      say.hidden = false;
      say.innerHTML = `<span class="kp-who">Hearthkeeper</span>${HOME_HUB_LINES.town}`;
      return;
    }
    const at = savedRuns(h);
    say.classList.toggle('tour', this.townTour === at);
    if (this.townTour === at) {
      el.hidden = true;
      say.hidden = false;
      say.classList.remove('fade');
      say.innerHTML = `<span class="kp-who">Hearthkeeper</span>${TOWN_TOUR_HTML}`;
      return;
    }
    if (this.keeper?.at !== at) {
      let said: string[] | null = null;
      try { const raw = localStorage.getItem(KEEPER_KEY); said = raw ? JSON.parse(raw) : null; } catch { said = null; }
      if (!Array.isArray(said)) said = keeperBackfill(h);
      const line = keeperLine(h, new Set(said));
      if (line) said.push(line.id);
      try { localStorage.setItem(KEEPER_KEY, JSON.stringify(said)); } catch { /* private mode: lines can come again */ }
      let text = line?.text;
      // The town: the Long Hall's first line waits for a visit when she has nothing else to say (one line a visit).
      if (!text && townState(h).lit.long && !readFlag(LONG_SAID_KEY)) { text = LONG_HALL_LINE; writeFlag(LONG_SAID_KEY); }
      this.keeper = { at, text };
    }
    el.hidden = !this.keeper.text;
    el.innerHTML = this.keeper.text ? `<span class="kp-who">Hearthkeeper</span>${this.keeper.text}` : '';
    say.hidden = el.hidden;
    say.innerHTML = el.innerHTML;
    // Below 700 px tall the bubble is one line and fades after 6 s (town.md), so it never covers the Hoard's mouth long.
    say.classList.remove('fade'); void say.offsetWidth; say.classList.add('fade');
  }

  // ---- The town of Wick (roadmap "Next batch" step 7, docs/design/town.md) ----

  /**
   * Wide screens (not tab mode, docs/design/town.md "Wide screens"): the scene sits in the left column at a larger
   * whole-number scale and the open building's pane fills the right column, the Delve pane by default.
   */
  private wide(): boolean { return !this.tabs?.matches; }
  /** The tab the hub rests on: the town on phones, the Delve pane beside the town on wide screens. */
  private homeTab(): HubTab { return this.wide() ? 'delve' : 'town'; }
  /** The scene's static layer, redrawn when the lit set or the Hearth's size changes. */
  private townPainter: TownPainter | null = null;
  private townImage: ImageData | null = null;
  private townSt: TownState | null = null;
  /** Starts a little way in, so the first look has the fire up and people on their way. */
  private townFrame = 30;
  private townScaleNow = 0;
  /** Buildings lit for the first time on this visit: their plates carry "New" until tapped. */
  private townNew = new Set<Building>();
  /** A first light running now: the building stays dark until this time, then its windows come on. */
  private townDarkUntil: Partial<Record<Building, number>> = {};
  /** Set to the delve count on an old save's first town visit: the Hearthkeeper's welcome shows for that visit. */
  private townTour: number | null = null;

  private bindTown(): void {
    // Batch 17 step 6: the top bar's pictures are drawn by hand, as the win screen's are (client/townicons.ts).
    const top = $('title').querySelector<HTMLElement>('.hub-top')!;
    top.querySelector('.coin')!.innerHTML = townPix('flame');
    $('setBtn').innerHTML = townPix('gear');
    $('townBack').firstElementChild!.innerHTML = townPix('back');
    // Batch 17 step 6b: the Bags' top bar and every sheet's close button, drawn.
    $('bagBack').innerHTML = townPix('back');
    $('bag').querySelector('.coin')!.innerHTML = townPix('flame');
    document.querySelectorAll('.sheet-x').forEach((b) => { b.innerHTML = townPix('close'); });
    // The plates are measured (nudgePlates), so measure them again once their font is in.
    document.fonts?.addEventListener?.('loadingdone', () => { this.layoutTown(); this.coverCut(); });
    $('townBack').addEventListener('click', () => this.go('town'));
    // Batch 15 step 13d: on the home hub the pill did nothing (new player, kid). The Hearthkeeper says when it opens.
    $('placePill').addEventListener('click', () => {
      if (homeHub(this.hero())) { this.keeperSays(HOME_TAP_LINES.pill); return; }
      this.go(this.tab === 'delve' ? 'town' : 'delve');
    });
    $('heroChip').addEventListener('click', () => {
      // Batch 15 step 4: on the hero page itself the chip did nothing; like the place pill it goes back to Wick there.
      if (townState(this.hero()).lit.trade) { this.go(this.tab === 'hero' ? 'town' : 'hero'); return; }
      // Batch 14 fix 7g: on the home hub the chip did nothing (new player, 2 taps of 2). The Hearthkeeper says when it opens.
      this.keeperSays(HOME_HUB_LINES.heroChip);
      // Batch 16 step 5zz (new player, kid, 5zv panel: "I tapped it to see my new skill and got nothing"): the shut chip
      // also lists the hero's skills (heroSkillsTip) under it, so the tap shows something of the hero.
      toggleTip($('heroChip'));
    });
    $('townCanvas').addEventListener('click', (e) => {
      const s = this.townScaleNow;
      if (!s) return;
      // Phones: with the Delve sheet up the town is dimmed behind it, so a tap on it closes the sheet (batch 6 step 2).
      if (!this.wide() && this.tab !== 'town') { this.go('town'); return; }
      const x = (e as MouseEvent).offsetX / s, y = (e as MouseEvent).offsetY / s;
      const st = townState(this.hero());
      const hit = BUILDINGS.find((b) => { const r = TOWN_SPOTS[b]; return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; });
      // Batch 15 step 13d: a dark building looks like a house you can tap (the kid tapped the board and the houses):
      // the Hearthkeeper says when it opens.
      if (hit) { if (st.lit[hit]) this.openBuilding(hit); else this.keeperSays(darkLine(hit, this.hero())); return; }
      if (Math.abs(x - HEARTH_AT.x) < 18 && y > HEARTH_AT.y - 28 && y < HEARTH_AT.y + 10) {
        if (homeHub(this.hero())) this.keeperSays(HOME_TAP_LINES.hearth); else this.go('delve');
      }
    });
    $('town').addEventListener('click', (e) => { if (e.target === $('town') && this.tab === 'delve') this.go('town'); });
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => this.layoutTown()).observe($('town'));
    // The town lives at SCENE_FPS while it is on screen. Reduced motion holds one frame.
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      window.setInterval(() => {
        if ($('title').hidden || this.covered() || (!this.wide() && this.tab !== 'town' && this.tab !== 'delve') || document.hidden) return;
        this.townFrame++;
        this.paintTown();
      }, 1000 / SCENE_FPS);
    }
  }

  /** The Hearthkeeper answers a tap in her bubble by the Hearth, with a small nudge so a second tap still shows. */
  private keeperSays(text: string): void {
    const say = $('townSay');
    say.hidden = false;
    say.classList.remove('fade');
    say.innerHTML = `<span class="kp-who">Hearthkeeper</span>${text}`;
    say.classList.remove('nudge'); void say.offsetWidth; say.classList.add('nudge');
  }

  /** The phone back gesture (client/backnav.ts): one history entry while something is open over the town. */
  private backNav: BackNav | null = null;

  /** Something is open over the town and its back entry is on (Android's back closes it first, client/appback.ts). */
  backOpen(): boolean { return this.backNav?.open ?? false; }

  /** Close the top layer over the town, as the browser back does. False if nothing is open. */
  backLayer(): boolean { return this.backNav?.back() ?? false; }

  private bindBack(): void {
    if (typeof history === 'undefined' || typeof history.pushState !== 'function') return;
    const open = (id: string) => !$(id).hidden;
    const nav = new BackNav({
      away: () => (!$('title').hidden || open('bag'))
        && (open('settings') || open('sheet') || open('bag') || (!$('title').hidden && this.tab !== (this.tabs?.matches ? 'town' : 'delve'))),
      // The top layer first: a sheet (it opens over Settings too, e.g. Reset), then Settings, then the bags, then a
      // building's pane. Each closes the way its own close button does.
      closeTop: () => {
        if (open('sheet')) $('sheet').querySelector<HTMLButtonElement>('.sheet-x')!.click();
        else if (open('settings')) $('settings').querySelector<HTMLButtonElement>('.sheet-x')!.click();
        else if (open('bag')) $('bagBack').click();
        else this.go('town');
      },
    }, history);
    this.backNav = nav;
    window.addEventListener('popstate', () => nav.pop());
    const mo = new MutationObserver(() => nav.sync());
    for (const id of ['title', 'bag', 'sheet', 'settings']) mo.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
    // No browser back gesture in a home-screen app or the iOS store app: a swipe in from the left edge does it.
    if (needsOwnSwipe()) {
      let x0 = -1, y0 = 0;
      document.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        x0 = e.touches.length === 1 && t.clientX <= EDGE_PX ? t.clientX : -1; y0 = t.clientY;
      }, { passive: true });
      document.addEventListener('touchend', (e) => {
        const t = e.changedTouches[0];
        if (x0 >= 0 && t && isEdgeSwipe(x0, y0, t.clientX, t.clientY)) nav.back();
        x0 = -1;
      }, { passive: true });
    }
  }

  /** What the Forge plate's badge says now ("Upgrade" opens the item it points at). */
  private forgeBadge = '';

  /** Opens what a building stands for: the same doors the old tabs and chips were. */
  private openBuilding(b: Building): void {
    const h = this.hero();
    this.townNew.delete(b);
    if (b === 'forge') {
      // The plate's Upgrade pointer (home hub, design ruling 30 Nov; in Wick too since batch 4 step 6a): open that item's
      // card with its Upgrade button. A "+N" (better gear to wear) opens the bags on Equip best instead.
      // Batch 16 step 5zzzzs (5zzzzm panel, three of six: Forge opened "straight onto one piece's sheet, not the bag"): only
      // the first buy, on the home hub, goes to the card. After it a phone's Forge opens on the bags, whose own gold
      // button (forgeHere) names the same piece.
      const buy = (homeHub(h) || !this.tabs?.matches) && (this.forgeBadge === 'Upgrade' || this.forgeBadge === 'Refire') ? homeForgeBuy(h) : undefined;
      this.openBag();
      if (buy) this.openItem(buy.item.id);
    } else if (b === 'trade') this.go('hero');
    else if (b === 'long') this.go('group');
    else if (b === 'board') { this.go('town'); this.openPrep('board', omensFor(this.tier, weekOf(Date.now()))); }
    else this.openJournal();
  }

  /** Plates, badges, the place pill, the hero chip and the back arrow; then the scene. */
  private renderTown(h: HeroProfile, n: { fresh: number; pts: number }): void {
    const hub = $('title').querySelector<HTMLElement>('.hub')!;
    hub.classList.add('townmode');
    document.body.classList.add('town-hub');
    hub.classList.toggle('townwide', this.wide());
    $('townBack').hidden = this.tab === this.homeTab();
    $('townBack').lastElementChild!.textContent = this.wide() ? 'Back to delves' : 'Back to town';
    $('townBack').setAttribute('aria-label', this.wide() ? 'Back to the Delve pane' : 'Back to Wick');
    $('heroChip').hidden = false;
    const home = homeHub(h);
    const st = townState(h);
    // First light: a building lit since the last visit lights its windows and gets a "New" plate, once per browser.
    // Old saves (no town key yet, past the home hub) meet the town for the first time: every lit building lights up with a
    // "New" plate (the loop below). Once per browser, any save past the home hub also gets the Hearthkeeper's welcome
    // (TOWN_TOUR_LINE) for this visit, including saves that met the town on 12 Dec before the welcome existed.
    if (!home && savedRuns(h) > 0 && !readFlag(TOWN_TOUR_KEY)) { this.townTour = savedRuns(h); writeFlag(TOWN_TOUR_KEY); }
    let k = 0;
    for (const b of BUILDINGS) {
      if (!st.lit[b] || readFlag(litKey(b))) continue;
      writeFlag(litKey(b));
      this.townNew.add(b);
      this.townDarkUntil[b] = performance.now() + 250 + 350 * k++;
    }
    if (k) for (let i = 0; i < k; i++) setTimeout(() => this.paintTown(), 260 + 350 * i);
    // Hero chip: class glyph, class name (dropped below 360 px by CSS), level.
    const cls = h.cls ?? 'emberwright';
    const ci = CLASS_ICON[cls];
    $('heroChip').innerHTML = `<span class="gtile" style="--gc:${ci.color}">${pix(ci.px, 16)}</span><span class="th-name">${CLASSES[cls].name}</span><span class="lv">Lv ${h.level}</span>`;
    // Batch 16 step 5zp (5zl panel, new player: "the chip looks tappable and gives no tap feedback"): until the hero page
    // opens the chip is drawn shut (dimmed, dashed edge); a tap still has the Hearthkeeper say when it opens.
    $('heroChip').classList.toggle('shut', !st.lit.trade);
    if (st.lit.trade) $('heroChip').removeAttribute('data-tip');
    else setTip($('heroChip'), () => heroSkillsTip(this.hero()));
    $('heroChip').setAttribute('aria-label', `${CLASSES[cls].name}, level ${h.level}${st.lit.trade ? (this.tab === 'hero' ? '. Back to Wick' : '. Open the Trade Hall') : '. Your hero page opens after your next delve'}`);
    // The place pill: where and how hard, and the Omens the delve carries. The home hub names the Kiln, nothing to pick.
    const omens = this.carriedOmens(omensFor(this.tier, weekOf(Date.now()))).length;
    const d = DUNGEONS[home ? 'kiln' : this.dungeon];
    const freshPlace = !home && this.newPick === this.dungeon, keyed = !home && this.keyOffered();
    // Lines that explain the town itself go after a hero's first few delves (client/mystery.ts).
    const fresh = newcomer(h.runs ?? 0);
    $('placePill').innerHTML = `${freshPlace ? '<b class="tp-new">New</b>' : ''}<b class="tp-name">${d.name}</b><span class="tp-tier">· ${keyed ? `Key +${keyPlayed(h, this.dungeon)}` : `Tier ${home ? 1 : this.tier}`}</span>`
      + (omens && !home && !keyed ? `<span class="tp-omens">${omens} ${omens === 1 ? 'Omen' : 'Omens'}</span>` : '') + (home ? '' : `<i class="tp-arrow" aria-hidden="true">${townPix('down')}</i>`)
      // Clear-phones pass 2 (12 Dec, Steve's son's playtest): what a tier and an Omen are, on the pill, without a tap.
      + (home || !fresh ? '' : `<small class="tp-does"><span>Higher tier: tougher foes, more loot</span>${omens ? ' <span>· Omens: foe tricks</span>' : ''}</small>`);
    $('placePill').classList.toggle('still', home);
    $('placePill').setAttribute('aria-label', home ? `${d.name}, tier 1. More places open after your next delve` : `${freshPlace ? 'New: ' : ''}${d.name}, ${keyed ? `Key +${keyPlayed(h, this.dungeon)}` : `tier ${this.tier}`}. Choose a delve`);
    // Badges: the old tab bar's and chips' rules, on the plates.
    const badge: Partial<Record<Building, string>> = {};
    // Batch 4 step 6a (hours 1-5 run, 15 Dec: embers piled up 740 -> 2848 because only the home hub pointed at the Forge):
    // the Forge says "Upgrade" whenever embers can raise a worn piece. Better gear to wear ("+N") comes first in Wick.
    const buy = homeForgeBuy(h);
    // Batch 16 step 5y (5t panel, casual: "Equip upgrade ... vanished when I went to Main menu"): the "+N" was the
    // itemScore gain (+46 beside the end screen's "gear +0.5"), and a fresh browser's "New" outranked it, so the Forge
    // said "New". Now a plain "Equip", which outranks "New" like Upgrade/Refire, and opens the bags as before.
    // Batch 16 step 5zzzzk (casual: opened the Forge, put nothing on, and the plate went back to "Upgrade gear"): it stays while
    // a better piece is unworn, opened or not. "Upgrade" there would spend embers on the piece about to be replaced.
    const wear = betterGear(h, h.inventory).length ? 'Equip' : '';
    // Batch 8 step 4: past the caps the raise the embers pay for is a Refire; the plate's tag says so until
    // the embers no longer cover one (forgeReady, the same check as the win screen's progress line).
    const refire = !!buy && !!forgeReady(h)?.refire;
    const raise = refire ? 'Refire' : 'Upgrade';
    badge.forge = home && buy ? raise : wear || (buy ? raise : n.fresh ? String(n.fresh > 9 ? '9+' : n.fresh) : '');
    this.forgeBadge = badge.forge;
    badge.trade = n.pts ? `${n.pts} ${n.pts === 1 ? 'pt' : 'pts'}` : '';
    badge.long = this.partyClasses.length > 1 ? `Party ${this.partyClasses.length}` : this.bossReady() ? '•' : '';
    let boardRest = '';
    if (st.lit.board) {
      const day = dayOf(Date.now());
      const cst = h.cache ? cacheState(h.cache, weekOf(Date.now())) : undefined;
      boardRest = cst?.pending ? `pick ${cst.pending}` : h.bountyDay === day ? '' : `+${bountyEmbers(bountyFor(day, h.maxTier).tier)}`;
      badge.board = !readFlag(BOARD_READ_KEY) ? 'New' : boardRest;
    }
    if (st.lit.journal && !readFlag(JOURNAL_READ_KEY)) badge.journal = 'New';
    const s = this.townScaleNow || 1;
    // The home hub's Upgrade pointer outranks the Forge's first-light "New".
    const tagOf = (b: Building): string => badge[b] === 'Upgrade' || badge[b] === 'Refire' || badge[b] === 'Equip' ? badge[b]! : this.townNew.has(b) ? 'New' : badge[b] ?? '';
    // Batch 16 step 5g (19 Dec panel, casual: "New" on all five buildings, so nothing stood out): one "New" tag at a
    // time, on the first new building in the order they open; the next shows once that one is visited. The others still
    // light up (fresh), and keep any other badge they have (the board's "+N" embers).
    const firstNew = BUILDINGS.find((b) => st.lit[b] && tagOf(b) === 'New');
    $('townPlates').innerHTML = BUILDINGS.filter((b) => st.lit[b]).map((b) => {
      const sp = TOWN_SPOTS[b];
      const tag = tagOf(b);
      const bd = tag !== 'New' || b === firstNew ? tag : b === 'board' ? boardRest : '';
      const does = b === 'forge' && badge.forge === 'Equip' ? 'Better gear to wear' : BUILDING_DOES[b];
      return `<button class="town-plate${this.townNew.has(b) ? ' fresh' : ''}" data-b="${b}" data-sfx="open" style="left:${sp.px * s}px;top:${plateTop(b, s)}px">`
        + `<span class="tn">${BUILDING_NAME[b]}${does !== BUILDING_DOES[b] ? `<small class="ready">${does}</small>` : fresh ? `<small>${does}</small>` : ''}</span>${bd ? `<b class="tb${bd === 'New' ? ' new' : bd === '•' ? ' dot' : ''}">${bd === '•' ? '' : bd}</b>` : ''}</button>`;
    }).join('') + (home ? '' : BUILDINGS.filter((b) => !st.lit[b]).map((b) => {
      // Batch 16 step 5zzzza (casual, 5zzzt panel: the shut Journal is "a dark, unlabeled building"): past the home hub a
      // building still shut wears its name on a grey sign. A tap says when it opens, as a tap on the house does.
      const sp = TOWN_SPOTS[b];
      return `<button class="town-plate shut" data-dark="${b}" style="left:${sp.px * s}px;top:${plateTop(b, s)}px"><span class="tn">${BUILDING_NAME[b]}<small>Not open yet</small></span></button>`;
    }).join('') + `<button class="town-plate hearth" data-spot="hearth" data-sfx="open" style="left:${HEARTH_PLATE.px * s}px;top:${hearthTop(s)}px">`
      + `<span class="tn">${HEARTH_PLATE.name}${fresh ? `<small>${HEARTH_PLATE.does}</small>` : ''}</span></button>`);
    $('townPlates').classList.toggle('tight', s < TIGHT);
    // Batch 6 step 2 (15 Dec panel, casual B2): with the Delve sheet up on a phone the plates sit dimmed behind it, and a
    // "Forge" tap landed on the sheet's Omens chip. The plates are inert until the town is back.
    $('townPlates').inert = !this.wide() && this.tab !== 'town';
    $('townPlates').querySelectorAll<HTMLButtonElement>('[data-b]').forEach((el) =>
      el.addEventListener('click', () => this.openBuilding(el.dataset.b as Building)));
    $('townPlates').querySelectorAll<HTMLButtonElement>('[data-dark]').forEach((el) =>
      el.addEventListener('click', () => this.keeperSays(darkLine(el.dataset.dark as Building, this.hero()))));
    $('townPlates').querySelector<HTMLButtonElement>('[data-spot="hearth"]')?.addEventListener('click', () => this.go('delve'));
    // The bubble points at the Hearthkeeper by the Hearth.
    $('townSay').style.setProperty('--kx', `${KEEPER_AT.x / TOWN_W * 100}%`);
    this.townSt = st;
    this.layoutTown();
  }

  /** Whole-number scale for the box the scene has (390x844: x3, 320x568: x2), then paint. */
  private layoutTown(): void {
    if (!this.townSt) return;
    const box = $('town');
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return;
    // Batch 16 step 5zd: an upright phone (the scene pinned to the foot) may lose some sky to keep its scale.
    // So may a phone on its side, whose scene also stands on the bottom of its full-height box.
    const upright = !this.wide() && !matchMedia('(orientation: landscape) and (max-height: 520px)').matches;
    const s = townScale(w, hh, this.wide() ? 0 : SKY_CROP, upright ? SIDE_CROP : 0, window.devicePixelRatio);
    const scene = $('townScene');
    scene.style.width = `${TOWN_W * s}px`;
    scene.style.height = `${TOWN_H * s}px`;
    if (s !== this.townScaleNow) {
      this.townScaleNow = s;
      $('townPlates').classList.toggle('tight', s < TIGHT); // 320-360 px wide: no room for the plates' second line
      $('townPlates').querySelectorAll<HTMLElement>('[data-b], [data-dark]').forEach((el) => {
        const b = (el.dataset.b ?? el.dataset.dark) as Building, sp = TOWN_SPOTS[b];
        el.style.left = `${sp.px * s}px`; el.style.top = `${plateTop(b, s)}px`;
      });
      const hp = $('townPlates').querySelector<HTMLElement>('[data-spot="hearth"]');
      if (hp) { hp.style.left = `${HEARTH_PLATE.px * s}px`; hp.style.top = `${hearthTop(s)}px`; }
    }
    this.layoutWings(s, upright);
    this.nudgePlates();
    this.paintTown();
  }

  private wingsKey = '';
  /**
   * The canvas the town is painted on: the scene and the night and ground past its edges. On a phone held upright it runs
   * to the screen's sides and top, behind the top bar; elsewhere to the edges of the scene's own box. The scene's own
   * canvas (#townCanvas) stays clear and takes the taps.
   */
  private layoutWings(s: number, upright: boolean): void {
    const cv = $('townWings') as HTMLCanvasElement;
    const sc = $('townScene').getBoundingClientRect(), box = $('town').getBoundingClientRect();
    const left = upright ? sc.left : sc.left - box.left;
    const padX = Math.max(0, Math.ceil(left / s)), padTop = Math.max(0, Math.ceil((upright ? sc.top + window.scrollY : sc.top - box.top) / s));
    const key = `${s},${padX},${padTop}`;
    if (key === this.wingsKey) return;
    this.wingsKey = key;
    cv.width = TOWN_W + 2 * padX; cv.height = TOWN_H + padTop;
    cv.style.cssText = `left:${-padX * s}px;top:${-padTop * s}px;width:${cv.width * s}px;height:${cv.height * s}px`;
    this.townPainter = new TownPainter(padX, padTop);
    this.townImage = new ImageData(this.townPainter.rgba, cv.width, cv.height);
  }

  /**
   * Batch 16 step 5zd (320 px with Large text): "Notice Board" with its "pick 3" tag ran past the screen's right edge.
   * A plate that would leave the screen slides in by what it runs over (--nudge, clay.css .town-plate).
   */
  private nudgePlates(): void {
    const edge = 4, vw = document.documentElement.clientWidth;
    $('townPlates').querySelectorAll<HTMLElement>('.town-plate').forEach((el) => {
      el.style.removeProperty('--nudge');
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const d = r.right > vw - edge ? vw - edge - r.right : r.left < edge ? edge - r.left : 0;
      if (d) el.style.setProperty('--nudge', `${Math.round(d)}px`);
    });
    // Batch 16 step 5zzzzv (both small phones, 5zzzzt panel, 320 px with Large text: "Forge Ne" under the Notice Board): two
    // signs in one row stand apart. The left one slides to the edge first; with no room left its tag stands on top of it.
    for (const [a, b] of [['forge', 'board'], ['trade', 'journal']] as const) {
      const at = (k: Building) => $('townPlates').querySelector<HTMLElement>(`.town-plate:is([data-b="${k}"], [data-dark="${k}"])`);
      const l = at(a), r = at(b);
      if (!l || !r) continue;
      l.classList.remove('tagup');
      const over = () => Math.ceil(l.getBoundingClientRect().right + 3 - r.getBoundingClientRect().left);
      const slide = () => {
        const d = Math.min(over(), Math.floor(l.getBoundingClientRect().left - edge));
        if (d > 0) l.style.setProperty('--nudge', `${(parseFloat(l.style.getPropertyValue('--nudge')) || 0) - d}px`);
      };
      if (over() <= 0) continue;
      slide();
      if (over() <= 0 || !l.querySelector('.tb')) continue;
      l.style.removeProperty('--nudge');
      l.classList.add('tagup');
      slide();
    }
  }

  /**
   * Batch 16 step 5zzzzzd: on a phone the tier row stands over the places' list (index.html .tierbar) and cut a row in two
   * at 320 with Large text. Until the list is scrolled, the bar covers up to the last whole row.
   */
  private coverCut(): void {
    const bar = $('tiers').querySelector<HTMLElement>('.tierbar'), cut = bar?.querySelector<HTMLElement>('.tiercut');
    if (!bar || !cut) return;
    const top = bar.getBoundingClientRect().top, list = bar.closest<HTMLElement>('.hub-grid');
    const rows = [...$('tiers').querySelectorAll('.dungeons.rows .dg')].map((e) => e.getBoundingClientRect()).filter((r) => r.height);
    const whole = Math.max(...rows.filter((r) => r.bottom <= top).map((r) => r.bottom));
    cut.hidden = !Number.isFinite(whole) || !rows.some((r) => r.bottom > top + 1);
    if (cut.hidden || !list) return;
    // (3 px: the last row's own drawn edge.)
    cut.style.setProperty('--cut', `${Math.max(0, Math.round(top - whole - 3))}px`);
    const moved = (): void => { cut.classList.toggle('off', list.scrollTop > 2); };
    moved();
    list.onscroll = moved;
  }

  /** Paints the town's current frame on the canvas that fills the screen behind the plates (client/townscene.ts). */
  private paintTown(): void {
    const st0 = this.townSt, painter = this.townPainter;
    if (!st0 || !painter || !this.townImage) return;
    const now = performance.now();
    const st: TownState = { ...st0, lit: { ...st0.lit } };
    for (const b of BUILDINGS) if ((this.townDarkUntil[b] ?? 0) > now) st.lit[b] = false;
    painter.frame(st, this.townFrame);
    ($('townWings') as HTMLCanvasElement).getContext('2d')?.putImageData(this.townImage, 0, 0);
  }

  /**
   * Batch 6 step 2 (15 Dec 2026, roadmap "Every door found"): the batch 5 phone panel never found the Ashvents without
   * help. A place that opened since the town last looked is picked for the next delve, once, and the Delve button and
   * place pill say "New". Every place told at once is marked told; the newest is the one picked. Once the player has been
   * in it, the Delve button goes back to the player's own pick. Not on the home hub or in an online party.
   */
  private tellNewPlace(h: HeroProfile, home: boolean): void {
    if (home || this.partyClasses.length > 1) return;
    if (this.newPick && journalPlaces(h).includes(this.newPick)) {
      if (this.dungeon === this.newPick && this.ownPick && placeOpen(h, this.ownPick)) this.dungeon = this.ownPick;
      this.newPick = this.ownPick = null;
    }
    const told = readTold();
    const fresh = placesToTell(h, told);
    if (!fresh.length) return;
    writeTold([...told, ...fresh]);
    // Batch 20 step 3 (veteran: Delve opened on a raid): several doors at once in a browser that never told of one is an old
    // hero on a new phone. None of them just opened, so the button stays where it is.
    if (!told.length && fresh.length > 1) return;
    if (!this.newPick) this.ownPick = this.dungeon;
    this.newPick = fresh[fresh.length - 1];
    this.dungeon = this.newPick;
  }

  private renderTabs(): void {
    const h = this.hero();
    // CP3 opening, PR 4: after the opening, until the second delve, the hub is Delve and the Forge only (homeHub).
    const home = homeHub(h);
    if (home && (this.tab === 'hero' || this.tab === 'group')) this.tab = 'town';
    if (this.tab === 'town' && this.wide()) this.tab = 'delve';
    const hubEl = $('title').querySelector<HTMLElement>('.hub')!;
    hubEl.classList.toggle('home1', home);
    $('tabbar').classList.toggle('home1', home);
    // The Forge (Upgrade and Temper) lives in the bags, so that's the door it opens by.
    const bagWord = $('bagBtn').firstChild;
    if (bagWord?.nodeType === Node.TEXT_NODE) bagWord.textContent = home ? 'Forge ' : 'Bags ';
    const tabWord = $('tabbar').querySelector('[data-tab="bags"] span');
    if (tabWord) tabWord.textContent = home ? 'Forge' : 'Bags';
    hubEl.dataset.tab = this.tab;
    document.body.classList.toggle('town-full', this.tab === 'town' || this.tab === 'delve');
    const pts = pointsAvailable(h);
    $('heroBadge').hidden = pts === 0;
    $('heroBadge').title = pts ? `${pts} talent ${pts === 1 ? 'point' : 'points'} to spend` : '';
    const fresh = $('bag').hidden ? this.newItems() : 0;
    // Design (23 Nov): an unseen item that beats what you wear (the end screen's "Equip upgrade", betterGear, the one gear verdict) marks
    // the tab with its gear score gain instead of a plain count, until it is worn or the bags are opened.
    const up = fresh ? this.newUpgradeGain() : 0;
    $('bagBadge').hidden = fresh === 0;
    $('bagBadge').classList.toggle('up', up > 0);
    $('bagBadge').textContent = up > 0 ? `+${up > 99 ? '99' : up}` : fresh > 9 ? '9+' : String(fresh);
    $('bagBadge').title = up > 0 ? `An upgrade to wear: gear score +${up}` : fresh ? `${fresh} new in your bags` : '';
    $('groupBadge').hidden = !this.bossReady();
    this.syncTabbar();
    this.renderTown(h, { fresh, pts });
  }

  /**
   * Cold start fix 3d (docs/design/roadmap.md): whether something covers the whole hub (a fresh save's wake screen,
   * client/opening.ts). Set by main.ts. While it does, render() and the fire's frames wait (the town's painting, the
   * Hearthkeeper's line and the hub's layout cost ~0.4 s at 4x CPU before the title shows, for a screen nobody sees);
   * uncover() draws it once it shows.
   */
  covered: () => boolean = () => false;
  private stale = false;

  /** Draws the hub if a render() waited while it was covered (cold start fix 3d). */
  uncover(): void {
    if (this.stale && !this.covered()) this.render();
  }

  render(): void {
    if (this.covered()) { this.stale = true; return; }
    this.stale = false;
    const h = this.hero();
    setAmuletSkills(h);
    // Batch 10 step 2: a class behind the First Seal goes back to the roster (nothing in it is lost) and the free
    // Emberwright comes out. Only a save from before the Seal stood can hold one; the launch wipe clears those anyway.
    if (sealed(h, { cls: h.cls ?? 'emberwright' })) { switchClass(h, 'emberwright'); this.tier = startTier(h); this.save(); }
    this.tier = Math.min(Math.max(1, this.tier), playTop(h));
    // The place first (the town's pill and the Delve button both name it): a closed one falls back to the Kiln, and a place
    // opened since the town last looked is picked once (batch 6 step 2).
    if (!placeOpen(h, this.dungeon)) this.dungeon = 'kiln';
    this.tellNewPlace(h, homeHub(h));
    // Batch 16 step 5s (20 Dec 2026): a place's tiers start at its door. Below it a place has none of its door sizing
    // (EARLY_BOSS_HP, ENTRY_BOSS, SOLO_TIER_SHARE start there), so Coldmarrow t3 on a tier-4 hero ran 10 s rooms and an
    // 8-12 s Banked Queen that never hurt (5o small phone tester, tools/roomfeel.ts MODE=solo). Every hero who can enter a
    // place can play its door tier, so nothing is lost; the tier stays where it is when the player goes back to an older place.
    this.tier = Math.max(this.tier, placeFloorTier(h, DUNGEONS[this.dungeon].unlockTier));
    const pts = pointsAvailable(h);
    const atCap = h.level >= heroMaxLevel();
    const need = heroXpToNext(h.level);
    const xpPct = atCap ? 100 : (100 * h.xp) / need;
    const cls = h.cls ?? 'emberwright';
    $('emberCount').textContent = h.embers.toLocaleString();
    $('bagCount').textContent = String(h.inventory.length);

    // Hero card: level and XP, the six gear slots, and talent points.
    const items = equippedItems(h);
    // Batch L step L5 (loot-chase.md 2c): under each slot, the best piece this hero can get there (sim/bis.ts), or a mark
    // when the worn piece already is it. A tap or hold on the slot says which piece, where it drops and what is missing.
    const bis = Object.fromEntries(SLOTS.map((slot) => [slot, bestInSlot(h, slot, this.dungeon)])) as Record<Slot, BestInSlot>;
    const bisRow = (b: BestInSlot) => b.met
      ? `<span class="bis met">${townPix('tick')}Best in slot</span>`
      : `<span class="bis">Best: <b style="color:${RARITY[b.rarity].color}">${RARITY[b.rarity].name}</b>${bisLevelTold(b) ? ` ${b.ilvl}` : ''}</span>`;
    const gear = SLOTS.map((slot) => {
      const it = items.find((i) => i.slot === slot);
      return it
        ? `<button type="button" class="slot" data-slot="${slot}" data-sfx="click" style="--rc:${RARITY[it.rarity].color}"><span class="it-pic" aria-hidden="true">${pieceIcon(slot, 32, it.name)}</span><span class="sl"><span>${SLOT_LABEL[slot]}</span><span>${it.set ? `<span class="setmark" style="color:${SET_COLOR}">${pix(SET_ICON[it.set], 16)}</span>` : ''}${it.ilvl}</span></span><span class="nm">${it.name}</span>${bisRow(bis[slot])}</button>`
        : `<button type="button" class="slot empty" data-slot="${slot}" data-sfx="click"><span class="it-pic" aria-hidden="true">${pieceIcon(slot, 32)}</span><span class="sl"><span>${SLOT_LABEL[slot]}</span></span><span class="nm">Empty</span>${bisRow(bis[slot])}</button>`;
    }).join('');
    // The character's tree (sim/content/trees.ts): its three branches, 3 nodes and a keystone each.
    const nodes = treeOf(cls);
    const branches = [...new Set(nodes.map((n) => n.branch))];
    const spentTree = nodes.reduce((a, n) => a + (h.passives[n.id] ?? 0), 0);
    const passives = branches.map((b) => {
      const inB = branchPoints(h.passives, cls, b);
      return `<div class="tree-b"><span>${BRANCH_NAMES[b]} · ${BRANCH_DOES[b]}</span><em>${inB} ${inB === 1 ? 'point' : 'points'}</em></div>` + nodes.filter((n) => n.branch === b).map((def) => {
        const r = h.passives[def.id] ?? 0;
        const can = pts > 0 && canTakeNode(h.passives, cls, def.id);
        const locked = !!def.keystone && inB < TREE_KEYSTONE_POINTS;
        const line = locked ? `Opens at ${TREE_KEYSTONE_POINTS} in ${BRANCH_NAMES[b]}` : def.text;
        return `<button data-p="${def.id}" data-sfx="${can ? 'passive' : 'click'}" class="tal ${can ? 'can' : ''} ${r ? 'has' : ''} ${def.keystone ? 'key' : ''} ${locked ? 'locked' : ''}" aria-disabled="${!can}">`
          + `<span class="tn"><b>${def.name}</b><em>${r}/${def.maxRank}</em></span><span class="te">${line}</span>${can ? '<i aria-hidden="true">+</i>' : ''}</button>`;
      }).join('');
    }).join('') + (spentTree ? '<button class="tree-reset" data-treereset data-sfx="click">Reset tree (free)</button>' : '');
    const ci = CLASS_ICON[cls];
    const glow = h.wear?.glow ? GLOWS[h.wear.glow] : undefined;
    const worn = items.length;
    const sheet = heroSheet(h);
    $('heroCard').innerHTML = `
      <div class="who" style="--gc:${ci.color}"><span class="gtile${glow ? ' glowing' : ''}" style="--gc:${ci.color}${glow ? `;--glow:${glow.color}` : ''}"${glow ? ` title="Wearing ${glow.name}"` : ''}>${pix(ci.px, 32)}</span>
        <div><b>${CLASSES[cls].name}</b>${h.wear?.title ? `<div class="worn-title">${h.wear.title}</div>` : ''}<div class="sub"><span class="lv">Lv ${h.level}</span><span>${CLASSES[cls].role}</span></div></div></div>
      <div class="meter" title="Hero experience"><div style="width:${xpPct}%"></div></div>
      <div class="kv"><span>${atCap ? 'Max level' : `${h.xp.toLocaleString()} / ${need.toLocaleString()} XP`}</span><span class="xp">${atCap ? '' : `${(need - h.xp).toLocaleString()} to Lv ${h.level + 1}`}</span></div>
      ${journalOpen(h) ? this.journalButton() : ''}
      <details class="kit" ${this.kitOpen || this.tabs?.matches ? 'open' : ''}>
        <summary><span class="ks">Gear <b data-gs>${gearText(gearScore(h))}</b></span><span class="ks">${worn}/${SLOTS.length} worn</span>`
          + `<span class="ks ${pts ? 'pts' : ''}">${pts ? `${pts} talent ${pts === 1 ? 'point' : 'points'}` : 'Talents'}</span><i class="chev" aria-hidden="true"></i></summary>
        <div class="kit-cols"><div>
        <div class="sec-h"><span>Gear</span><span class="gold" data-gs title="${FIRST_SIGHT.bags}">Gear score ${gearText(gearScore(h))}</span></div>
        <div class="gear">${gear}</div>
        <div class="sec-h"><span>Stats</span><span class="muted">As you start a delve</span></div>
        <div class="hstats">${sheet.map((r) => `<button class="hstat" data-st="${r.id}" data-sfx="click"><span class="sn">${r.name}</span><b>${r.total}</b>`
          + `<span class="sp">${r.parts.length ? r.parts.map((p) => `${p.from} ${p.text}`).join(' · ') + (r.id === 'crit' && r.value >= 100 ? '. Past 100% adds nothing' : '') : 'Gear and talents add to it'}</span></button>`).join('')}</div>
        <div class="tal-help stats-foot">${SHEET_FOOT}</div>
        </div><div>
        <div class="sec-h"><span>Talents</span><span class="${pts ? 'gold' : 'muted'}">${pts ? `${pts} unspent` : `${h.wins} wins / ${h.runs} delves`}</span></div>
        ${newcomer(h.runs ?? 0) ? `<div class="tal-help">${HELP.heroTalents} Hold a talent for details.</div>` : ''}
        <div class="passives">${passives}</div>
        </div></div>
      </details>`;
    const worn2 = setsWorn(h);
    $('heroCard').querySelector<HTMLButtonElement>('[data-journal]')?.addEventListener('click', () => this.openJournal());
    // Batch 16 step 5h: each stat says what it does on a hold, and on a tap (it has nothing else to do).
    $('heroCard').querySelectorAll<HTMLButtonElement>('.hstat[data-st]').forEach((b) => {
      const r = sheet.find((x) => x.id === b.dataset.st);
      if (!r) return;
      setTip(b, () => `<b>${r.name}</b> · ${r.total}<br>${r.does}`);
      b.addEventListener('click', () => toggleTip(b));
    });
    $('heroCard').querySelectorAll<HTMLElement>('.slot[data-slot]').forEach((el) => {
      const slot = el.dataset.slot as Slot;
      const it = items.find((i) => i.slot === slot);
      setTip(el, () => (it ? itemHtml(it, '', worn2) : '') + bisTipHtml(bis[slot], SLOT_LABEL[slot]));
      // Batch 16 step 5zzv (min-maxer, 5zzr panel: "tapping a gear tile showed nothing"): a tap shows its card, as the
      // stats and talents beside it do. Batch L step L5: and under it the slot's best in slot, an empty slot too.
      el.addEventListener('click', () => toggleTip(el));
    });
    // Delve tab's hero strip: class, level and XP in one row; tap for the Hero tab.
    $('heroStrip').innerHTML = `<span class="gtile" style="--gc:${ci.color}">${pix(ci.px, 24)}</span>`
      + `<span class="hs-main"><span class="hs-name"><b>${CLASSES[cls].name}</b><span class="lv">Lv ${h.level}</span></span>`
      + `<span class="meter" style="display:block"><span style="display:block;width:${xpPct}%"></span></span></span>`
      + (pts ? `<span class="hs-pts" title="${pts} talent ${pts === 1 ? 'point' : 'points'} to spend">${pts}<span class="hs-pw"> ${pts === 1 ? 'point' : 'points'}</span></span>` : '') + '<i class="chev" aria-hidden="true"></i>';
    $('heroStrip').setAttribute('aria-label', `${CLASSES[cls].name}, level ${h.level}. Open hero`);
    const kit = $('heroCard').querySelector<HTMLDetailsElement>('details.kit')!;
    kit.addEventListener('toggle', () => {
      if (this.tabs?.matches) return;
      this.kitOpen = kit.open;
      try { localStorage.setItem(KIT_KEY, kit.open ? '1' : '0'); } catch { /* private mode: keep it for this visit */ }
    });
    $('heroCard').querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) => {
      const id = b.dataset.p as TreeNodeId;
      const def = TREE_NODES[id];
      const r = h.passives[id] ?? 0;
      const can = pts > 0 && canTakeNode(h.passives, cls, id);
      const locked = !!def.keystone && branchPoints(h.passives, cls, def.branch) < TREE_KEYSTONE_POINTS;
      setTip(b, () => `<b>${def.name}</b> · ${r}/${def.maxRank}<br>${def.tip}`
        + (can ? '<br><span class="tip-g">Tap to spend a point.</span>'
          : r >= def.maxRank ? '<br><span class="tip-m">Maxed.</span>'
          : locked ? `<br><span class="tip-m">Opens at ${TREE_KEYSTONE_POINTS} points in ${BRANCH_NAMES[def.branch]}.</span>`
          : pts ? '' : '<br><span class="tip-m">Earn points by levelling this hero.</span>'));
      // Batch 15 step 4: a tap on a talent you can't take did nothing; it shows its card and why (Maxed, opens at N).
      if (!can) b.addEventListener('click', () => toggleTip(b));
    });
    $('heroCard').querySelector<HTMLButtonElement>('[data-treereset]')?.addEventListener('click', () => {
      resetTree(h);
      this.save();
      this.render();
    });
    $('heroCard').querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.p as TreeNodeId;
        if (spendPoint(h, id)) {
          this.save();
          this.render();
          // The talent you raised flares, and its rank number ticks up.
          const t = $('heroCard').querySelector<HTMLElement>(`[data-p="${id}"]`);
          if (t) {
            t.classList.add('ranked');
            t.querySelector('em')?.classList.add('tick');
            setTimeout(() => { t.classList.remove('ranked'); t.querySelector('em')?.classList.remove('tick'); }, 900);
          }
        }
      }));

    $('classes').innerHTML = CLASS_IDS.map((id) => {
      const c = CLASSES[id];
      const ch = characterOf(h, id);
      const ic = CLASS_ICON[id];
      // Batch 10 step 2: a class behind the First Seal can't be picked (its screens, unlit in the Trade Hall, are step 3).
      const shut = sealed(h, { cls: id });
      return `<button class="cls ${id === cls ? 'active' : ''}" style="--gc:${ic.color}" aria-pressed="${id === cls}" data-cls="${id}"${shut ? ' disabled data-sealed' : ''} title="${c.role}. ${c.blurb}">`
        + `<span class="gtile" style="width:40px;height:40px">${pix(ic.px, 24)}</span><b>${c.name}</b><span class="cl">${shut ? 'Sealed' : ch ? `Lv ${ch.level}` : c.role}</span></button>`;
    }).join('')
      // Batch 10 step 3: the classes behind the First Seal stay unlit, and one line says where they went.
      + (CLASS_IDS.some((id) => sealed(h, { cls: id }))
        ? `<button class="seal-line" data-seal-open data-sfx="open">${CLASS_IDS.filter((id) => sealed(h, { cls: id })).map((id) => CLASSES[id].name).join(', ').replace(/, ([^,]*)$/, ' and $1')} wait behind ${SEAL_NAME.replace(/^The/, 'the')}<i class="step-arrow" aria-hidden="true"></i></button>`
        : '')
      // The Slagbinder picks a stance before the run: Anvil tanks, Bellows fills a damage slot.
      // The gunner (SLAG_GUNNER) has no stances: the Bulwark is the only tank.
      + (cls === 'slagbinder' && !SLAG_GUNNER
        ? `<div class="stance" role="group" aria-label="Stance">${(['anvil', 'bellows'] as const).map((st) => {
          const on = (h.stance ?? 'bellows') === st;
          const tip = st === 'anvil' ? 'Anvil: you tank. Bosses stay on you, hits land 35% lighter (20% in a party), and Cooling Shell lasts longer. An off-tank: steady in the Hammerdeep, not yet a raid main tank.' : 'Bellows: you fill a damage slot. Plating is thicker and Interpose lasts longer. Alone, you deal 20% more damage; in a party, 30% less (15% less in the Flue).';
          return `<button data-stance="${st}" data-sfx="${st}Pick" class="${on ? 'on' : ''}" aria-pressed="${on}" title="${tip}">${st === 'anvil' ? 'Anvil · Tank' : 'Bellows · Damage'}</button>`;
        }).join('')}</div>`
        : '')
      // Ability options: at levels 8, 12 and 16 a slot gets a second ability to pick (kept per character, locked for the run).
      // One two-button row per unlocked option, then one note for the next option still locked.
      + (() => {
        // SLOT_UNLOCK: until the bar is full, the next unlock is the one note shown (phones have little room).
        // The opening's Forge upgrade (bonusSlots) is already open.
        const early = bonusSlots(h) ?? [];
        const locked = [0, 1, 2, 3].filter((i) => !slotOpen(i, h.level) && !early.includes(i)).sort((a, b) => SLOT_UNLOCK[a] - SLOT_UNLOCK[b]);
        if (locked.length) {
          const nx = CLASSES[cls].abilities[locked[0]];
          return `<p class="altlock" title="${nx.name}: ${nx.text}"><b>Level ${SLOT_UNLOCK[locked[0]]}:</b> unlock ${nx.name}${matchMedia('(pointer: coarse)').matches ? '' : ` (${nx.key})`}</p>`; // no keyboard keys on a phone (clarity pass 4)
        }
        const picked = altsPicked(cls, h);
        const open = ALT_OPTIONS[cls].filter((o) => h.level >= o.level).sort((a, b) => a.slot - b.slot);
        const next = ALT_OPTIONS[cls].find((o) => h.level < o.level);
        const rows = open.map((opt) => {
          const own = CLASSES[cls].abilities[opt.slot];
          const on = picked.includes(opt.id);
          return `<div class="stance" role="group" aria-label="${own.key} ability">${[false, true].map((alt) => {
            const d = alt ? opt.def : own;
            const sel = on === alt;
            // Recommended: the option beat its default in the bot measure (AltOption.recommended).
            const rec = alt && opt.recommended;
            return `<button data-alt="${opt.id}" data-on="${alt ? 1 : 0}" class="${sel ? 'on' : ''}${rec ? ' rec' : ''}" aria-pressed="${sel}" title="${d.name}${rec ? ' (recommended)' : ''}: ${d.text}">${d.name}${rec ? '<span class="rectag">Recommended</span>' : ''}</button>`;
          }).join('')}</div>`;
        }).join('');
        // Before its level a plain note, not a button: "Muster · Lv 8" on a disabled button read as a mystery label (Steve, 25 Nov).
        // Batch 16 step 5zzzzx: the skill tricks won Keys taught, once there is one; the pressed one is worn.
        const alts = altsOn(cls, h);
        const trickBtn = (id: TrickId) => {
          const off = trickMissing(cls, id, alts), on = h.tricks!.on === id;
          return `<button data-trick="${id}" class="${on ? 'on' : ''}" aria-pressed="${on}" title="${trickName(id)}: ${trickText(id, cls, alts)}">${trickName(id)}<span class="trk">${off ? `Needs ${off}` : trickShort(id, cls, alts)}</span></button>`;
        };
        // Batch 20 step 2: chests teach many, so past a handful only the worn one shows and the rest wait behind a tap, newest first.
        const known = h.tricks?.known ?? [], fold = known.length > TRICKS_SHOWN;
        const row = (ids: readonly TrickId[]) => `<div class="stance" role="group" aria-label="Skill trick">${ids.map(trickBtn).join('')}</div>`;
        const tricks = !h.tricks ? '' : `<p class="altlock">Skill trick</p>${row(fold ? [h.tricks.on] : known)}`
          + (fold ? `<details class="trickfold"><summary>Your other tricks: ${known.length - 1}<i class="chev" aria-hidden="true"></i></summary>${row(known.filter((id) => id !== h.tricks!.on).reverse())}</details>` : '');
        const note = next ? `<p class="altlock" title="${next.def.name}: ${next.def.text}"><b>Level ${next.level}:</b> swap ${CLASSES[cls].abilities[next.slot].name} for ${next.def.name}</p>` : '';
        return rows + tricks + note;
      })();
    $('classes').querySelectorAll<HTMLButtonElement>('[data-alt]').forEach((b) =>
      b.addEventListener('click', () => {
        // Batch 16 step 5zzzzzt: a tap on the pick already made says what it is (it did nothing you could see).
        if (b.classList.contains('on')) { toggleTip(b); return; }
        const id = b.dataset.alt as AltId;
        const rest = altsPicked(cls, h).filter((x) => x !== id);
        h.alts = b.dataset.on === '1' ? [...rest, id] : rest;
        delete h.alt;
        // Play event log: which ability options people use ('base' is the class's own ability).
        telemetry.track('ability_option', { cls, slot: ALT_OPTIONS[cls].find((o) => o.id === id)?.slot ?? -1, option: b.dataset.on === '1' ? id : 'base' });
        this.save();
        this.render();
      }));
    $('classes').querySelectorAll<HTMLButtonElement>('[data-trick]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.trick as TrickId;
        if (!h.tricks) return;
        if (h.tricks.on === id) { toggleTip(b); return; }
        h.tricks.on = id;
        this.save();
        this.render();
      }));
    $('classes').querySelector<HTMLButtonElement>('[data-seal-open]')?.addEventListener('click', () => this.openSeal());
    $('classes').querySelectorAll<HTMLButtonElement>('[data-stance]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.classList.contains('on')) { toggleTip(b); return; }
        h.stance = b.dataset.stance as 'anvil' | 'bellows';
        this.save();
        this.render();
      }));
    $('classes').querySelectorAll<HTMLButtonElement>('[data-cls]').forEach((b) =>
      b.addEventListener('click', () => {
        // Each class is its own hero, with its own level, talents, gear and bags.
        if (sealed(h, { cls: b.dataset.cls as typeof cls })) return;
        if (b.dataset.cls === cls) { toggleTip(b); return; }
        switchClass(h, b.dataset.cls as typeof cls);
        this.keyNext = null;
        this.tier = startTier(h);
        this.save();
        this.render();
      }));

    this.renderHomeNext(h);
    this.renderKeeper(h);

    // Delve setup. The Foundry unlocks once tier 2 is unlocked (variety step 1, 12 Dec 2026; was tier 4).
    const home = homeHub(h);
    // Batch 4 fix step 6c: older solo places still pay a first win at the best beaten tier (firstClearHere).
    const firstWin = firstWinPlaces(h);
    const firstWinRarity = RARITY[firstClearRarity(firstWin.tier)].name;
    // Batch 6 fix step 6c: the one solo place whose fire has built up (grownPlace), named on its door at the best tier.
    const grown = grownPlace(h);
    const fireNow = !!grown && this.tier >= keyTier(h.maxTier);
    // A place with a showTier (none now) isn't drawn before it, unless it is the picked one (a party chose it).
    // Batch 10 step 3: a place behind the First Seal isn't drawn (the Seal row under the places stands for them all).
    const shown = DUNGEON_IDS.filter((id) => id === this.dungeon || (h.maxTier >= (DUNGEONS[id].showTier ?? 0) && !sealed(h, { place: id })));
    const been = journalPlaces(h);
    const have = collectionOf(h);
    // Batch 6 step 2 (15 Dec 2026 panel: the Ashvents was card 7 of 12 in a sideways row, a half-visible card did nothing
    // when tapped, nothing said "new"): every place at once in three short rows, Solo, Group and Raid. A locked door
    // says what opens it ("Level 15"); a door never entered says "New"; the picked place's line sits under the rows.
    const cell = (id: DungeonId): string => {
      const d = DUNGEONS[id];
      const lock = placeLock(h, id);
      const fw = !lock && this.tier === firstWin.tier && firstWin.places.includes(id);
      // Batch 6 fix step 6c: the one solo place whose fire has built up says so on its door.
      const fire = !lock && !fw && fireNow && id === grown;
      const fresh = !lock && !fw && !fire && id !== 'kiln' && !been.includes(id);
      // Batch 7 fix step 5c: a place entered before that still holds Treasures this hero can find says how many.
      const left = !lock && !fw && !fire && !fresh ? treasuresLeft(h, have, id, h.cls) : 0;
      const tag = lock ? `<span class="lock">${lock}</span>` : fw ? '<span class="lock firstwin">First win</span>' : fire ? '<span class="lock firstwin">Fire built up</span>' : fresh ? '<span class="lock firstwin new">New</span>' : left ? `<span class="lock left">${left} to find</span>` : '';
      // Batch 14 fix 7g: a locked door is aria-disabled, not disabled, so a tap can say what opens it (the line under the rows).
      return `<button data-d="${id}" class="dg ${id === this.dungeon ? 'on' : ''}${lock ? ' locked' : ''}" ${lock ? `aria-disabled="true" data-lock="${lock}"` : ''}${fw ? ' data-firstwin="1"' : ''}${fire ? ' data-grown="1"' : ''}${fresh ? ' data-new="1"' : ''}${left ? ` data-left="${left}"` : ''} aria-pressed="${id === this.dungeon}" title="${d.name}: ${d.blurb}${lock ? ` Opens at ${lock.toLowerCase()}.` : ''}${fw ? ` First win here at tier ${this.tier}: a sure ${firstWinRarity}.` : ''}${fire ? ` Fire has built up here: a win pays +${grownEmbers(h)} embers.` : ''}${left ? ` ${left} of its Treasures you haven't found yet.${GROUP_HOARD.includes(id) ? ' A win here brings one (one an hour or so).' : ''}` : ''}">`
        + `${placePix(id)}<b>${TILE_NAME[id] ?? d.name.replace(/^The /, '')}</b>${tag}</button>`;
    };
    const picked = DUNGEONS[this.dungeon];
    const why = this.lockTap ? placeLockWhy(h, this.lockTap) : '';
    const { label } = partyLabel(this.dungeon, this.members());
    const dungeons = home
      // The home hub (one way down, the Kiln) keeps its one big card.
      ? `<button data-d="kiln" class="dg on" aria-pressed="true">${placePix('kiln', 4)}<b>${DUNGEONS.kiln.name}</b><span>${DUNGEONS.kiln.blurb}</span></button>`
      : PICKER_ROWS.map((r) => {
        const ids = shown.filter(r.has);
        return ids.length ? `<div class="dg-row" role="group" aria-label="${r.name} places"><span class="dg-rowh">${r.name}</span><div class="dg-cells">${ids.map(cell).join('')}</div></div>` : '';
      }).join('')
        + (why && this.lockTap
          ? `<div class="dg-info lockwhy" data-d="${this.lockTap}" role="status">${placePix(this.lockTap)}<b>${DUNGEONS[this.lockTap].name}</b><span>${why}</span></div>`
          : `<div class="dg-info" data-d="${this.dungeon}">${placePix(this.dungeon)}<b>${picked.name}</b><span>${picked.blurb}</span>`
          + `<span class="style ${picked.style}">${picked.style === 'group' ? `<span class="roles">${roleTile('bulwark', 16)}${roleTile('lumen', 16)}</span>` : ''}<span class="slbl">${label}</span></span></div>`)
        // Batch 10 step 3 (free-part.md 1): at the Seal, one row under the places opens what's behind it.
        + (atSeal(h) ? `<button class="seal-row-btn" data-seal-open data-sfx="open"><b>${SEAL_NAME}</b><span>See what's behind<i class="step-arrow" aria-hidden="true"></i></span></button>` : '');
    const tiers: string[] = [];
    for (let t = placeFloorTier(h, DUNGEONS[this.dungeon].unlockTier); t <= playTop(h); t++) tiers.push(`<button data-t="${t}" class="${t === this.tier ? 'on' : ''}" aria-pressed="${t === this.tier}">${t}</button>`);
    // Batch 10 step 3: the sealed tier sits after the last free one; tapping it opens what's behind the Seal.
    if (atSeal(h)) tiers.push(`<button data-seal-open class="sealed-tier" data-sfx="open" aria-label="Tier ${SEAL_TIER}, sealed. See what's behind the Seal">${SEAL_TIER} · Sealed</button>`);
    const omens = omensFor(this.tier, weekOf(Date.now()));
    const nOmens = this.carriedOmens(omens).length;
    $('tiers').innerHTML = `<div class="dungeons${home ? '' : ' rows'}">${dungeons}</div>`
      // One tier unlocked: nothing to choose yet, so the row waits until tier 2 (tab mode hides it via .solo-tier).
      + `<div class="tiersec${h.maxTier === 1 ? ' solo-tier' : ''}"><div class="sec-h"><span>Difficulty</span><span class="muted">Tier ${this.tier}${nOmens ? ` · ${nOmens} ${nOmens === 1 ? 'Omen' : 'Omens'}` : ''}</span></div>`
      + `<div class="tierbar"><span class="dg-rowh" aria-hidden="true">Tier</span><div class="tierrow">${tiers.join('')}</div><i class="tiercut" aria-hidden="true" hidden></i></div>` + this.tierRuleLine()
      // Batch 6 fix step 6c: one line naming the place worth going back to (its door says "Fire built up").
      + (grown ? `<div class="hint firstwin-hint">Fire has built up in ${DUNGEONS[grown].name.replace(/^The /, 'the ')}: win there${fireNow ? '' : ` at tier ${keyTier(h.maxTier)}`} or with a Key for +${grownEmbers(h)} embers.</div>` : '')
      + (firstWin.places.length && this.tier === firstWin.tier ? `<div class="hint firstwin-hint">First win: a sure ${firstWinRarity}.</div>` : '')
      + (firstWin.places.length && this.tier !== firstWin.tier ? `<div class="hint firstwin-hint">Tier ${firstWin.tier}: a sure ${firstWinRarity} for your first win in ${firstWin.places.length === 1 ? DUNGEONS[firstWin.places[0]].name : `${firstWin.places.length} older places`}.</div>` : '')
      // Steve, 26 Nov: say what a tier does. One line; tier 15 is the top (MAX_TIER), and keys go on from there.
      + (h.maxTier > 1 && newcomer(h.runs ?? 0) ? `<div class="hint">${h.maxTier > MAX_TIER ? `Tier ${MAX_TIER} is the top. Delver's Keys keep going.` : `${FIRST_SIGHT.tier} Win your top tier to open the next.`}</div>` : '') + '</div>'
      + (h.maxTier === 1 ? `<div class="hint">${newcomer(h.runs ?? 0) ? `${FIRST_SIGHT.tier} ` : ''}Beat the Kiln Mother to unlock tier 2 and the Drowned Foundry.</div>` : '')
      + this.partyLine() + this.gritLine() + this.prepChips(omens);
    requestAnimationFrame(() => this.coverCut()); // (once the pane is laid out)
    $('tiers').querySelectorAll<HTMLButtonElement>('[data-d]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.d as DungeonId;
        if (b.dataset.lock === 'Sealed') { this.openSeal(); return; }
        if (b.dataset.lock) { this.lockTap = id; this.render(); return; }
        this.lockTap = null;
        this.dungeon = id;
        // The player's own pick: the once-only new place no longer steers the Delve button.
        this.newPick = this.ownPick = this.keyNext = null;
        this.render();
      }));
    $('tiers').querySelector<HTMLButtonElement>('[data-group]')?.addEventListener('click', () => this.go('group'));
    $('tiers').querySelector<HTMLButtonElement>('[data-fill]')?.addEventListener('click', () => {
      if (this.partyClasses.length > 1) this.hostFill = !this.hostFill;
      else this.fillBots = !this.fillBots;
      this.render();
    });
    $('tiers').querySelectorAll<HTMLButtonElement>('[data-prep]').forEach((b) =>
      b.addEventListener('click', () => this.openPrep(b.dataset.prep as PrepKind, omens)));
    $('tiers').querySelectorAll<HTMLButtonElement>('[data-seal-open]').forEach((b) => b.addEventListener('click', () => this.openSeal()));
    $('tiers').querySelectorAll<HTMLButtonElement>('[data-t]').forEach((b) =>
      b.addEventListener('click', () => {
        this.tier = Number(b.dataset.t);
        this.keyNext = null;
        this.render();
      }));
    // A long tier row scrolls: keep the picked tier on screen. Playtest 11 Dec: after Quit run (and Main menu) the hub
    // renders while still hidden, where nothing has a width, so the tier chip came back half off the edge. It runs again
    // on the next frame, once the hub shows. (The places no longer scroll sideways: batch 6 step 2's three rows.)
    const row = $('tiers').querySelector<HTMLElement>('.tierrow');
    const keepPicked = () => {
      const on = row?.querySelector<HTMLElement>('button.on');
      if (row && on && row.scrollWidth > row.clientWidth) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2;
    };
    keepPicked();
    if (!row?.clientWidth) requestAnimationFrame(() => { if (row?.isConnected) keepPicked(); });
    const blocked = this.partyBlocker();
    const start = $('startBtn') as HTMLButtonElement;
    start.disabled = !!blocked;
    // A solo hero in a group dungeon: point at Fill with bots, which sits well above this button on a phone.
    // Batch 6 step 2: the once-only new place says so on the button (the place pill says it too).
    const fresh = this.newPick === this.dungeon ? 'New: ' : '';
    const wait = blocked && this.canFill() ? 'Needs a party or bots' : blocked;
    // Batch 17 step 6: the action big, where it goes beside it. The dot is for screen readers and tools; the look drops it.
    if (wait) start.textContent = wait;
    else start.innerHTML = `<span class="go-do">Delve</span><span class="go-dot"> · </span><span class="go-at">${fresh}${DUNGEONS[this.dungeon].name.replace(/^The /, '')} ${this.keyOffered() ? `Key +${keyPlayed(h, this.dungeon)}` : this.tier}</span>`;
    this.renderBoss();
    this.renderTabs();
  }

  /** Bounty, key and cosmetic buttons, in their sheets. */
  private bindPrep(root: HTMLElement): void {
    const h = this.hero();
    root.querySelectorAll<HTMLButtonElement>('[data-cache]').forEach((b) =>
      b.addEventListener('click', () => {
        const got = pickCache(h, b.dataset.cache as CacheRewardKind);
        if (!got) return;
        this.cacheTaken = this.cacheTakenLine(got);
        this.save();
        this.render();
        if (!$('sheet').hidden && $('sheet').dataset.prep === 'board') this.openPrep('board', []);
      }));
    root.querySelectorAll<HTMLButtonElement>('[data-dare]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.dare as OmenId;
        const now = h.dares ?? [];
        h.dares = now.includes(id) ? now.filter((x) => x !== id) : daresFor([...now, id]);
        if (!h.dares.length) delete h.dares;
        this.keyNext = null;
        this.save();
        this.render();
        if (!$('sheet').hidden && $('sheet').dataset.prep === 'dares') this.openPrep('dares', omensFor(this.tier, weekOf(Date.now())));
      }));
    root.querySelector<HTMLButtonElement>('[data-bounty]')?.addEventListener('click', () => { $('sheet').hidden = true; this.onBounty(); });
    root.querySelector<HTMLButtonElement>('[data-rush]')?.addEventListener('click', () => { $('sheet').hidden = true; this.onRush(); });
    this.bindKey(root);
    root.querySelectorAll<HTMLButtonElement>('[data-wear]').forEach((b) =>
      b.addEventListener('click', () => {
        const kind = b.dataset.wear as 'title' | 'glow' | 'trail';
        const id = b.dataset.id || undefined;
        if (wearCosmetic(h, kind, h.wear?.[kind] === id ? undefined : id)) {
          this.save();
          this.render();
        }
      }));
  }

  /** The Key sheet: the Key slider and its −/+ (batch 16 step 5zzb), and Use the key, which the slider redraws. */
  private bindKey(root: HTMLElement): void {
    const h = this.hero();
    const use = () => {
      root.querySelector<HTMLButtonElement>('[data-key]')?.addEventListener('click', () => { $('sheet').hidden = true; this.onKey(); });
      const omens = root.querySelector<HTMLButtonElement>('[data-key-omens]');
      if (!omens) return;
      setTip(omens, () => this.keyOmenTip());
      omens.addEventListener('click', () => toggleTip(omens));
    };
    const slider = root.querySelector<HTMLInputElement>('[data-key-pick]');
    const info = root.querySelector<HTMLElement>('[data-key-info]');
    if (!slider || !info) return use();
    const steps = root.querySelectorAll<HTMLButtonElement>('[data-key-step]');
    const show = () => {
      slider.setAttribute('aria-valuetext', `Key +${slider.value}`);
      steps.forEach((b) => { b.disabled = b.dataset.keyStep === '1' ? slider.value === slider.max : slider.value === slider.min; });
    };
    // The sheet hangs from the bottom of the screen, so a shorter text would move the slider under the finger: hold the
    // tallest text's height (the own Key's, the one under it, the middle and +1 between them show every line there is).
    const own = Number(slider.max);
    const now = info.innerHTML;
    info.style.minHeight = `${Math.max(...[own, own - 1, Math.ceil(own / 2), 1].map((k) => { info.innerHTML = this.keyInfo(k); return info.offsetHeight; }))}px`;
    info.innerHTML = now;
    use();
    const pick = () => { pickKey(h, this.dungeon, Number(slider.value)); hideTip(); info.innerHTML = this.keyInfo(); use(); show(); };
    let kept = slider.value;
    const keep = () => { if (slider.value === kept) return; kept = slider.value; this.save(); this.render(); };
    show();
    slider.addEventListener('input', pick);
    slider.addEventListener('change', keep);
    // Batch 20 step 8: Safari's engine sends no 'change' after a touch on a slider, so the pick wasn't saved and the chip
    // behind the sheet kept the old Key. The finger lifting keeps it too.
    slider.addEventListener('touchend', keep);
    steps.forEach((b) => b.addEventListener('click', () => {
      slider.value = String(Number(slider.value) + Number(b.dataset.keyStep));
      pick();
      keep();
    }));
  }

  /** Omens, Dares, the Notice Board and the Key: one row of chips that open sheets, on every screen (batch 18 step 5). */
  private prepChips(omens: OmenId[]): string {
    const h = this.hero();
    const chips: string[] = [];
    // V4: today's Heat (every solo dungeon since Phase 14 X1) gets a chip too; on phones the full line is folded away.
    const heat = this.heatToday();
    if (heat) chips.push(`<button class="prep-chip" data-prep="heat" data-sfx="open" aria-label="Next delve's twist: ${heat.name}">${heatTile(heat.id, 22)}<span>${heat.name}</span></button>`);
    // QA 11 Dec design call: the chip counts every Omen the delve carries, the world boss's too.
    const carried = this.carriedOmens(omens);
    if (carried.length) {
      chips.push(`<button class="prep-chip" data-prep="omens" data-sfx="open">${omenTile(carried[0], 22)}<span>${carried.length} ${carried.length === 1 ? 'Omen' : 'Omens'}</span></button>`);
    }
    // Top ten step 13: Dares, the Omens a hero turns on for more loot.
    if (this.dareOpen()) {
      const n = this.daresOn(omens).length;
      chips.push(`<button class="prep-chip dare-chip${n ? ' on' : ''}" data-prep="dares" data-sfx="open" aria-label="Dares: ${n} on"><span class="star" aria-hidden="true">${townPix('dare')}</span><span>Dares${n ? ` <b>${n}</b>` : ''}</span></button>`);
    }
    // 1.0 CP6: the Notice Board (docs/design/quick-delve.md) holds Quick Delve and the Weekly Cache, after 3 delves.
    if (boardOpen(h)) {
      const day = dayOf(Date.now());
      const paid = h.bountyDay === day;
      const st = h.cache ? cacheState(h.cache, weekOf(Date.now())) : undefined;
      const fresh = !readFlag(BOARD_READ_KEY);
      const tag = fresh ? '<b>New</b>' : st?.pending ? `<b>pick ${st.pending}</b>` : paid ? '' : `<b>+${bountyEmbers(bountyFor(day, h.maxTier).tier)}</b>`;
      chips.push(`<button class="prep-chip board-chip ${fresh || st?.pending ? 'on' : ''}" data-prep="board" data-sfx="open" aria-label="Notice Board: Quick Delve${paid ? ', paid today' : ''}${st?.pending ? `, ${st.pending} Weekly Cache ${st.pending === 1 ? 'pick' : 'picks'} waiting` : ''}"><span class="star" aria-hidden="true">${townPix('star')}</span>`
        + `<span>Notice Board${tag ? ` ${tag}` : ''}</span></button>`);
    }
    if (this.keyOpen()) {
      chips.push(`<button class="prep-chip" data-prep="key" data-sfx="open"><span class="star" aria-hidden="true">${townPix('key')}</span>`
        + `<span>Key <b>+${keyPlayed(h, this.dungeon)}</b></span></button>`);
    } else if (keysOpen(h)) {
      // Batch 16 step 5zzd (5zza panel: on the Pressworks the Key chip was gone with no word, and Delve started a plain
      // delve when the tester meant a Key): a dim chip says why there is no Key here.
      chips.push(`<button class="prep-chip off" data-prep="nokey" data-sfx="open" aria-label="No Key here"><span class="star" aria-hidden="true">${townPix('key')}</span><span>No Key here</span></button>`);
    }
    // CP6: the Seen log moved into the Journal's Places page (docs/design/journal.md), so delve prep no longer shows it.
    // Seasons are off at launch (roadmap "Next batch" step 5): no season chip, sheet or In season badge.
    // In a party: a chip with the head count that opens the Group tab.
    if (this.partyClasses.length > 1) {
      chips.unshift(`<button class="prep-chip on" data-group data-sfx="open">${townPix('party')}<span>Party <b>${this.partyClasses.length}/4</b></span></button>`);
    }
    // The times on the board and the Key's sheet are asked for now, so they are there when the sheet opens.
    if (boardOpen(h)) this.bountyBoardHtml(dayOf(Date.now()), bountyFor(dayOf(Date.now()), h.maxTier).tier);
    if (this.keyOpen()) this.keyBoardHtml();
    return `<div class="prep">${chips.join('')}</div>`;
  }

  /** Opens the sheet for one prep chip. */
  private openPrep(kind: PrepKind, omens: OmenId[]): void {
    const titles = { heat: "Next delve's twist", omens: "This week's Omens", board: 'Notice Board', key: "Delver's Key", dares: 'Dares', nokey: "Delver's Key" };
    const body = kind === 'heat' ? this.heatLine() + '<div class="hint">A new one every delve.</div>'
      : kind === 'omens'
      ? this.omenSheet(omens.length ? omens : omensFor(this.tier, weekOf(Date.now())))
      : kind === 'board' ? this.boardLine() : kind === 'dares' ? this.dareLine(omens)
      : kind === 'nokey' ? `<div class="hint">${NO_KEY_HERE(this.partyClasses.length > 1)}</div>` : this.keyLine();
    if (kind === 'board') this.cacheTaken = '';
    openSheet(titles[kind], body, kind === 'board' ? 'board' : kind === 'key' || kind === 'nokey' ? 'key' : 'omens');
    if (kind === 'board') {
      const fresh = !readFlag(BOARD_READ_KEY);
      writeFlag(BOARD_READ_KEY);
      if (this.hero().cache && !fresh) writeFlag(CACHE_READ_KEY);
      // The chip's "New" mark goes once the board has been read.
      if (fresh) this.render();
    }
    $('sheet').dataset.prep = kind;
    this.bindPrep($('sheetBody'));
  }

  /** P3: Delver's Keys are open for this hero, in the picked dungeon, outside a party. */
  private keyOpen(): boolean {
    return keysOpen(this.hero()) && DUNGEONS[this.dungeon].style === 'solo' && this.partyClasses.length <= 1;
  }

  /** P3 leaderboards by dungeon: undefined = not asked yet, null = unreachable (or the table isn't there yet). */
  private keyBoards = new Map<string, KeyBoard | null | 'loading'>();

  /** R7: today's bounty board by `day:tier`: undefined = not asked yet, null = unreachable (or before migration 0006). */
  private bountyBoards = new Map<string, BountyBoard | null | 'loading'>();

  /** A bounty time was submitted: fetch the boards again on the next render. */
  bountyBoardStale(): void {
    this.bountyBoards.clear();
    this.render();
  }

  /** Quick Delve: today's five fastest clears at this hero's tier, and your rank; nothing while loading or offline. */
  private bountyBoardHtml(day: number, tier: number): string {
    const k = `${day}:${tier}`;
    const b = this.bountyBoards.get(k);
    if (b === undefined) {
      this.bountyBoards.set(k, 'loading');
      void cloud.topBounty(tier, 5).then((r) => {
        this.bountyBoards.set(k, r && Array.isArray(r.top) ? r : null);
        this.render();
      });
      return '';
    }
    if (!b || b === 'loading') return '';
    if (!b.top.length) return `<div class="key-board"><div class="lbl">Today's fastest, tier ${tier}</div><div class="hint">No times yet today. Win it to post the first.</div></div>`;
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const time = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    const isMe = (r: { rank: number; name: string }) => !!b.me && r.rank === b.me.rank && r.name === b.me.name;
    const row = (r: { rank: number; name: string; seconds: number }, you = false) =>
      `<li${you ? ' class="you"' : ''}><span class="kr">${r.rank}</span><b>${esc(r.name)}</b><span class="kl"></span><span class="kt">${time(r.seconds)}</span></li>`;
    const mine = b.me && !b.top.some(isMe) ? row(b.me, true) : '';
    return `<div class="key-board"><div class="lbl">Today's fastest, tier ${tier}</div><ol>${b.top.map((r) => row(r, isMe(r))).join('')}${mine}</ol></div>`;
  }

  /** A key was submitted: fetch that dungeon's board again on the next render. */
  keyBoardStale(dungeon: string): void {
    this.keyBoards.delete(dungeon);
    this.render();
  }

  /** The top five for the picked dungeon, and your rank; nothing while loading or offline. */
  private keyBoardHtml(): string {
    const d = this.dungeon;
    const b = this.keyBoards.get(d);
    if (b === undefined) {
      this.keyBoards.set(d, 'loading');
      void cloud.topKeys(d, 5).then((r) => {
        this.keyBoards.set(d, r && Array.isArray(r.top) ? r : null);
        if (this.dungeon === d) this.render();
      });
      return '';
    }
    // Security batch S step 7: until Key runs are checked on the server (migration 0017), the board shows nobody else's
    // claims; the Key box's "Best +N" is the player's own record.
    if (!b || b === 'loading' || !b.top.length || b.own_only) return '';
    const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const time = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    const row = (r: { rank: number; name: string; cls: string; level: number; seconds: number }, you = false) =>
      `<li${you ? ' class="you"' : ''}><span class="kr">${r.rank}</span><b>${esc(r.name)}</b><span class="kl">+${r.level}</span><span class="kt">${time(r.seconds)}</span></li>`;
    const mine = b.me && !b.top.some((r) => r.rank === b.me!.rank && r.name === b.me!.name) ? row(b.me, true) : '';
    // A board per season (keys.md) can come from the server (migration 0005); seasons are off at launch, so no season name.
    const title = 'Leaderboard';
    const ever = this.hero().keyBest?.[d];
    const everLine = typeof b.season === 'number' && ever ? `<div class="hint muted">Your best ever: +${ever}</div>` : '';
    return `<div class="key-board"><div class="lbl">${title}</div><ol>${b.top.map((r) => row(r, !!b.me && r.rank === b.me.rank && r.name === b.me.name)).join('')}${mine}</ol>${everLine}</div>`;
  }

  /** P3: the picked dungeon's Delver's Key: its level, what it adds, and the par time. */
  private keyLine(): string {
    if (!this.keyOpen()) return '';
    const h = this.hero();
    const best = h.keyBest?.[this.dungeon];
    const own = keyLevelOf(h, this.dungeon);
    // Batch 16 step 5zzb (Steve's pick, 22 Dec 2026): any lower Key can be picked. The slider stays put while it is
    // dragged; only [data-key-info] redraws (bindPrep).
    const pick = own < 2 ? '' : `<div class="key-pick"><button type="button" class="sbtn" data-key-step="-1" aria-label="One Key lower">−</button>`
      + `<input type="range" min="1" max="${own}" step="1" value="${keyPlayed(h, this.dungeon)}" data-key-pick aria-label="Pick your Key">`
      + `<button type="button" class="sbtn" data-key-step="1" aria-label="One Key higher">+</button></div>`;
    return `<div class="box key"><div class="lbl">Delver's Key${best ? `<span class="key-best">Best +${best}</span>` : ''}</div>${pick}`
      + `<div data-key-info>${this.keyInfo()}</div>${this.keyBoardHtml()}</div>`;
  }

  /** The Omens the picked Key's run carries: the week's tier Omens, the Key's extras and the world boss's. */
  private keyOmenMakeup(level: number): ReturnType<typeof omenMakeup> {
    const tier = keyTier(this.hero().maxTier);
    return omenMakeup(tier, keyOmens(tier, weekOf(Date.now()), level), this.bossOmen(tier));
  }

  /** A tap on the Key sheet's Omens: each one's icon, name and what to do about it, as the pause menu lists them. */
  private keyOmenTip(): string {
    return this.keyOmenMakeup(keyPlayed(this.hero(), this.dungeon)).all
      .map((id) => `<div class="tip-omen">${omenTile(id, 24)}<span><b>${OMENS[id].name}</b><i>${OMENS[id].text}</i></span></div>`).join('');
  }

  /** The Key sheet's part that follows the picked Key: the run it opens, what it adds, pays and does to the Key. */
  private keyInfo(level = keyPlayed(this.hero(), this.dungeon)): string {
    const h = this.hero();
    const own = keyLevelOf(h, this.dungeon);
    const lower = level < own;
    const tier = keyTier(h.maxTier);
    // Batch 14 fix 7e: the Omens the Key run carries, the world boss's too (as the run's chips count them), and where they come from.
    const mk = this.keyOmenMakeup(level);
    const om = mk.all;
    const omWord = `${om.length} ${om.length === 1 ? 'Omen' : 'Omens'}`;
    const from = keyOmenWords(tier, level, mk);
    const best = h.keyBest?.[this.dungeon];
    const sc = keyScale(level, this.dungeon, this.partyClasses.length > 1 ? undefined : h.cls ?? 'emberwright');
    // Batch 12 fix 9b: par per place, shown as a clock ("4:45"), as the end screen's line shows it.
    const parT = keyPar(this.dungeon);
    const par = clock(parT);
    const fast = clock(parT * KEYS.fast);
    // A key badge with its level, the run it opens, what each level adds, and how the key moves.
    return `<div class="key-head"><div class="key-badge" aria-hidden="true"><span class="kg">${townPix('key')}</span><b>+${level}</b></div>`
      + `<div class="key-run"><div class="ttl">${DUNGEONS[this.dungeon].name} +${level}</div>`
      // Batch 16 step 5zzzl: the icons are one button that names them (keyOmenTip). The line under it says the tier when there is one.
      + `<div class="key-sub">${from ? '' : `Tier ${tier}`}<button type="button" class="key-omens" data-key-omens aria-label="${omWord}: ${om.map((o) => OMENS[o].name).join(', ')}"><b>${omWord} ›</b>${om.map((o) => omenTile(o, 18)).join('')}</button></div>${from ? `<div class="key-from">${from}</div>` : ''}</div></div>`
      + `<div class="key-stats"><span>Foe health <b>+${Math.round((sc.hp - 1) * 100)}%</b></span><span>Foe damage <b>+${Math.round((sc.dmg - 1) * 100)}%</b></span><span>Par <b>${par}</b></span></div>`
      // Batch 16 step 5zzp: the loot promise comes first, against what you wear (keyLootLine).
      + `<div class="hint key-loot"><b>${keyLootLine(h, this.dungeon, level)}</b></div>`
      + (keyFxSheetLine(h, this.dungeon, level) ? `<div class="hint key-fxline">${keyFxSheetLine(h, this.dungeon, level)}</div>` : '')
      // Batch 6 fix step 6a: the one-line hint for the ladder past the caps (no-chores rule: new upgrades say what they do).
      // Batch 14 fix 7c: in item levels the player can hold against their own (the panel's min-maxer read "5 item levels
      // higher" as higher than what he wore, which was 7+ above every drop).
      // Batch 7 fix step 5d: say why a Key sits higher than it was left (the floor under the best Key won anywhere).
      + (lower ? `<div class="hint">Easier than your own +${own}, and pays less. Your +${own} stays where it is.</div>` : '')
      + (!lower && level > (h.keys?.[this.dungeon] ?? 1) ? `<div class="hint">You won a +${topKeyWon(h)}, so no Key goes under +${level}.</div>` : '')
      + (level <= (best ?? 0) || (best ?? 0) > 0 ? '' : '<div class="hint">A new best Key here lets the Forge go higher too.</div>')
      // Batch 7 fix step 5a: +2 only climbs back to the best Key won here; new ground goes up one a win.
      + `<div class="key-ladder">${KEYS.newGroundStep && level >= (best ?? 0) ? '' : `<span class="up2">▲▲ +2 inside ${fast}</span>`}<span class="up1">▲ +1 inside ${par}</span>${!lower && keyLossHeld(h, this.dungeon, level) ? `<span class="dn">▬ stays +${level} on a loss (within ${KEYS.floorGap} of your best)</span>` : '<span class="dn">▼ −1 on a loss</span>'}</div>`
      + `<div class="row2"><span>Win <span class="pay">+${keyEmbers(level, true)} embers</span></span><button class="sbtn gold" data-key>Start Key +${level}</button></div>`;
  }

  /** P6: every achievement with its progress, title and embers; shared by every class. */
  private deedsLine(): string {
    const h = this.hero();
    const view = achievementView(h);
    const done = new Set(h.achieved ?? []);
    const rows = ACHIEVEMENTS.map((a) => {
      const ok = done.has(a.id);
      const n = Math.min(a.need, a.have(view));
      return `<div class="wq deed${ok ? ' done' : ''}">${medalTile(a.id, ok)}<div class="wq-main">`
        + `<div class="wq-top"><b>${a.name}</b><span>${ok ? '<span class="got">Earned</span>' : `<span class="pay">+${a.embers}</span>`}</span></div>`
        + `<div class="wq-txt">${a.text}</div><div class="dtitle">Title <b>${a.title}</b></div>`
        + (a.need > 1 && !ok ? `<div class="wq-bar"><i style="width:${((100 * n) / a.need).toFixed(1)}%"></i></div><div class="wq-n">${n.toLocaleString()} / ${a.need.toLocaleString()}</div>` : '')
        + `</div></div>`;
    }).join('');
    return `<div class="box weekly deeds"><div class="lbl">Deeds <span class="wq-count">${done.size}/${ACHIEVEMENTS.length}</span></div>`
      + `<div class="deed-strip" aria-hidden="true">${ACHIEVEMENTS.map((a) => medalTile(a.id, done.has(a.id), 22)).join('')}</div>${this.titleWears()}${rows}`
      + `<div class="hint">Shared by every class. Each pays its title once, plus embers to your shared purse.</div></div>`;
  }

  /** CP6 (journal.md step 2): every title earned (deeds, Collection, seasons), worn from the Deeds page. Tap again to take off. */
  private titleWears(): string {
    const h = this.hero();
    const titles = h.titles ?? [];
    if (!titles.length) return '';
    return `<div class="sec-h"><span>Wear a title</span><span class="muted">Tap again to take off</span></div><div class="wears">`
      + titles.map((t) => `<button class="wear${h.wear?.title === t ? ' on' : ''}" data-wear="title" data-id="${t}" aria-pressed="${h.wear?.title === t}">${t}</button>`).join('')
      + `</div>`;
  }

  /** CP6: the hero card's one Journal button (docs/design/journal.md), once the Journal is lit. "New" until first opened. */
  private journalButton(): string {
    const fresh = !readFlag(JOURNAL_READ_KEY);
    return `<button class="bookbtn" data-journal data-sfx="open"><span class="crest" aria-hidden="true">${pix(BOOK_ICON, 16)}</span><span>Journal</span>`
      + `${fresh ? '<b class="jr-new">New</b>' : ''}<i class="chev" aria-hidden="true"></i></button>`;
  }

  /** CP6: the Journal sheet: Places (the old Seen log), Treasures (the old Collection) and Deeds (the old Achievements). */
  openJournal(page: JournalPage = this.journalPage, place?: DungeonId): void {
    const h = this.hero();
    this.journalPage = page;
    const places = journalPlaces(h);
    if (place) this.journalPlace = place;
    if (!places.includes(this.journalPlace)) this.journalPlace = places.includes(this.dungeon) ? this.dungeon : places[0] ?? 'kiln';
    const first = !readFlag(JOURNAL_READ_KEY);
    const tabs = `<div class="seg jr-tabs" role="tablist" aria-label="Journal pages">${JOURNAL_PAGES.map((p) =>
      `<button type="button" role="tab" data-jpage="${p}" class="${p === page ? 'on' : ''}" aria-selected="${p === page}">${JOURNAL_PAGE_NAME[p]}</button>`).join('')}</div>`;
    let body: string;
    if (page === 'places') {
      const pick = places.length > 1 ? `<div class="jr-places">${places.map((d) =>
        `<button type="button" data-jplace="${d}" class="${d === this.journalPlace ? 'on' : ''}" aria-pressed="${d === this.journalPlace}">${placePix(d)}<span>${TILE_NAME[d] ?? DUNGEONS[d].name.replace(/^The /, '')}</span></button>`).join('')}</div>` : '';
      const here = journalTreasures(h, collectionOf(h)).places.find((p) => p.place === this.journalPlace);
      const link = here ? `<button type="button" class="jr-link" data-jto="${here.place}">Treasures here<b>${here.treasures.filter((r) => r.found).length}/${here.treasures.length}</b><i class="chev" aria-hidden="true"></i></button>` : '';
      body = this.stillToOpen(h) + pick + `<div class="sec-h jr-here">${placePix(this.journalPlace, 3)}<span>${DUNGEONS[this.journalPlace].name}</span></div>` + link + this.seenLine(this.journalPlace);
    } else body = page === 'treasures' ? this.treasuresLine() : this.deedsLine();
    openSheet('Journal', `${tabs}<div class="jr-page">${first ? `<p class="jr-keeper">${JOURNAL_FIRST_LINE}</p>` : ''}${body}</div>`, 'journal');
    if (first) { writeFlag(JOURNAL_READ_KEY); this.render(); }
    const root = $('sheetBody');
    root.querySelectorAll<HTMLButtonElement>('[data-jpage]').forEach((b) => b.addEventListener('click', () => this.openJournal(b.dataset.jpage as JournalPage)));
    root.querySelectorAll<HTMLButtonElement>('[data-jplace]').forEach((b) => b.addEventListener('click', () => this.openJournal('places', b.dataset.jplace as DungeonId)));
    root.querySelectorAll<HTMLButtonElement>('[data-wear="title"]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.id || undefined;
      if (!wearCosmetic(h, 'title', h.wear?.title === id ? undefined : id)) return;
      this.save();
      this.render();
      const top = $('sheetBody').scrollTop;
      this.openJournal('deeds');
      $('sheetBody').scrollTop = top;
    }));
    root.querySelectorAll<HTMLButtonElement>('[data-jto]').forEach((b) => b.addEventListener('click', () => {
      this.openJournal('treasures');
      $('sheetBody').querySelector(`[data-tplace="${b.dataset.jto}"]`)?.scrollIntoView({ block: 'start' });
    }));
  }

  /**
   * Batch 6 step 2 (15 Dec panel: the casual hunted for Dares at tier 10 and read the Journal's "?" entries as locked):
   * what is still shut and what opens it, one short line each, on the Journal's Places page. Nothing when all is open.
   */
  private stillToOpen(h: HeroProfile): string {
    const rows: string[] = [];
    for (const d of DUNGEON_IDS) {
      const lock = h.maxTier >= (DUNGEONS[d].showTier ?? 0) ? placeLock(h, d) : '';
      if (lock) rows.push(`<li><b>${DUNGEONS[d].name}</b><span>${lock === `Tier ${DUNGEONS[d].unlockTier}` ? `reach tier ${DUNGEONS[d].unlockTier}` : `hero level ${DUNGEONS[d].openLevel}`}</span></li>`);
    }
    if (!rushOpen(h.maxTier)) rows.push(`<li><b>Boss Rush</b><span>reach tier ${RUSH_RUN.openTier}</span></li>`);
    if (!keysOpen(h)) rows.push(`<li><b>Delver's Keys</b><span>${h.maxTier < KEYS.unlockTier ? `reach tier ${KEYS.unlockTier}, ` : ''}${h.level < KEYS.openLevel ? `hero level ${KEYS.openLevel}` : ''}</span></li>`.replace(/, <\/span>/, '</span>'));
    if (!daresOpen(h.maxTier, h)) rows.push(`<li><b>Dares</b><span>reach tier ${DARE_TUNING.openTier}</span></li>`);
    return rows.length ? `<div class="box jr-soon"><div class="lbl">Still to open</div><ul>${rows.join('')}</ul></div>` : '';
  }

  /**
   * CP6: the Journal's Treasures page (treasures.md step 4, journal.md step 1): each reached place's Treasures, with
   * where it drops, who can find it and its rank; tap a found one for its line and rank ladder. The Collection rewards
   * below it pay as before (their data is unchanged; the old Sets, Mythics and weapon-effect pages are gone).
   */
  private treasuresLine(): string {
    const h = this.hero();
    const have = collectionOf(h);
    const book = journalTreasures(h, have);
    const icon = (t: TreasureDef): PixId => 'mythic' in t.rule ? MYTHIC_ICON[t.rule.mythic] : 'weaponFx' in t.rule ? WEAPON_FX_ICON[t.rule.weaponFx] : SET_ICON[t.rule.set];
    const row = ({ def: t, found, rank }: JournalTreasure): string => {
      const who = `${SLOT_LABEL[t.slot]} · ${t.cls ? CLASSES[t.cls].name : 'Any class'}`;
      const color = t.cls ? CLASS_ICON[t.cls].color : 'var(--gold)';
      if (!found) return `<div class="tr-row" style="--gc:${color}"><span class="gtile">${pix(icon(t), 24)}</span><span class="tr-txt"><b>Not found yet</b><span class="muted">${who}</span></span></div>`;
      const pips = rank ? `<span class="tr-rank" role="img" aria-label="Rank ${rank} of ${TREASURE_MAX_RANK}">${[1, 2, 3].map((n) => `<i class="${n <= rank ? 'on' : ''}"></i>`).join('')}</span>` : '';
      const now = rank ? t.rankText[rank - 1] : 'Not in your bags';
      const line = ITEM_LINES[t.name];
      return `<details class="tr-row on" style="--gc:${color}"><summary><span class="gtile">${pix(icon(t), 24)}</span>`
        + `<span class="tr-txt"><b>${t.name}</b><span class="muted">${who} · ${now}</span></span>${pips}<i class="chev" aria-hidden="true"></i></summary>`
        + `<div class="tr-more">${line ? `<p class="tr-line">${line}</p>` : ''}<p>${ruleText(t.rule, rank || 1)}</p>`
        + `<ol class="tr-ladder">${t.rankText.map((x, i) => `<li class="${i + 1 === rank ? 'on' : ''}"><b>Rank ${i + 1}</b> ${x}</li>`).join('')}</ol></div></details>`;
    };
    const places = book.places.map((p) => {
      const n = p.treasures.filter((r) => r.found).length;
      return `<div class="tr-place" data-tplace="${p.place}"><div class="lbl">${placePix(p.place)}<span>${DUNGEONS[p.place].name}</span> <span class="wq-count">${n}/${p.treasures.length}</span></div>`
        + (p.hoard ? '<div class="hint">Its foes also carry Treasures from every solo place.</div>' : '')
        + p.treasures.map(row).join('') + '</div>';
    }).join('');
    const paid = new Set(h.collectionPaid ?? []);
    const rewards = COLLECTION_REWARDS.map((r) => {
      const n = rewardProgress(r, have);
      const done = paid.has(r.id);
      return `<div class="wq${done ? ' done' : ''}"><span class="pip" aria-hidden="true">${townPix(done ? 'tick' : 'gem')}</span><div class="wq-main">`
        + `<div class="wq-top"><b>${r.name}</b><span>${done ? 'Done' : `<span class="pay">+${r.embers}</span>`}</span></div>`
        + (r.title ? `<div class="wq-txt">Title: ${r.title}</div>` : '')
        + `<div class="wq-bar"><i style="width:${((100 * n) / r.need).toFixed(1)}%"></i></div><div class="wq-n">${n} / ${r.need}</div></div></div>`;
    }).join('');
    return `<div class="box book treasures"><div class="tr-head"><b>${book.found}</b> of ${book.total} Treasures found</div>`
      + `<div class="hint">Epic and better drops are Treasures. Find another copy to raise its rank, up to 3.</div>`
      + places
      + (book.unseen ? `<div class="hint">${book.unseen} more wait in places you haven't reached.</div>` : '')
      + `<div class="lbl">Rewards</div>${rewards}`
      + `<div class="hint">Shared by every class. A Treasure counts once it reaches your bags. Rewards pay embers to your shared purse, which every class spends from.</div></div>`;
  }

  /**
   * 1.0 CP6 the Weekly Cache (docs/design/weekly-cache.md): the week's wins toward its 3 openings and, with a pick
   * waiting, its rewards to choose from. `keeper`: the Hearthkeeper's first line may show, once.
   */
  private cacheLine(keeper: boolean): string {
    const h = this.hero();
    if (!h.cache) return '';
    const st = cacheState(h.cache, weekOf(Date.now()));
    const marks = CACHE.opens.map((w) => `<span class="cache-mark${st.wins >= w ? ' on' : ''}">${st.wins >= w ? '✓' : '◆'} ${w} ${w === 1 ? 'win' : 'wins'}</span>`).join('');
    const next = cacheNextAt(st.wins);
    const first = keeper && !readFlag(CACHE_READ_KEY) ? `<div class="hint keeper">${CACHE_FIRST_LINE}</div>` : '';
    // Playtest fix (29 Nov panel): taking a pick says what you got and where it went, until the board is next opened.
    const taken = this.cacheTaken ? `<div class="cache-done" role="status"><span aria-hidden="true">✓</span> ${this.cacheTaken}</div>` : '';
    const pick = st.pending ? `<div class="lbl">Pick one${st.pending > 1 ? ` (${st.pending} waiting)` : ''}</div><div class="cache-picks">${cacheChoices(h).map((c) => this.cacheChoice(c)).join('')}</div>` : '';
    return `<div class="box weekly cache">${first}<div class="lbl">Weekly Cache <span class="wq-count">${st.wins}/${CACHE.opens[CACHE.opens.length - 1]} wins</span></div>`
      + `<div class="cache-marks">${marks}</div>${taken}${pick}`
      + `<div class="hint">Every win fills it, any place, any class. ${next ? `The next pick opens at ${next} wins.` : 'All three picks are open this week.'} It empties each week; a pick you haven't taken waits.</div></div>`;
  }

  /** The Cache pick just taken, said once on the board (cacheLine); cleared when the board next opens. */
  private cacheTaken = '';

  /** "Taken: +56 embers, in your purse" and the like, for the pick just taken. */
  private cacheTakenLine(c: CacheReward): string {
    if (c.kind === 'embers') return `Taken: <b>+${c.embers} embers</b>, in your purse`;
    if (c.kind === 'blueprint') {
      const relic = isRelicBlueprint(c.id);
      const name = relic ? RELICS[c.id as RelicId].name : TALENTS[c.id as keyof typeof TALENTS].name;
      return `Taken: <b>${name}</b>. ${relic ? 'Door guards can now offer this Relic' : 'This Spark can now show up when you level up'}`;
    }
    // A Treasure you already hold ranks up instead (treasures.md rule 3): say that, as the end screen does.
    if (c.treasure) return `Taken: ${treasureLine(c.treasure)}`;
    const worn = Object.values(this.hero().equipped).includes(c.item.id);
    return `Taken: <b style="color:${RARITY[c.item.rarity].color}">${c.item.name}</b>, ${worn ? 'equipped' : 'in your bags'}`;
  }

  /** One reward button in the Cache. */
  private cacheChoice(c: CacheReward): string {
    const pic = (svg: string): string => `<i class="cp-pic" aria-hidden="true">${svg}</i>`;
    if (c.kind === 'embers') return `<button class="sbtn cache-pick" data-cache="embers" data-sfx="equip">${pic(pix('embers', 32))}<b>+${c.embers} embers</b><span>For the Forge</span></button>`;
    if (c.kind === 'blueprint') {
      const relic = isRelicBlueprint(c.id);
      const name = relic ? RELICS[c.id as RelicId].name : TALENTS[c.id as keyof typeof TALENTS].name;
      return `<button class="sbtn cache-pick" data-cache="blueprint" data-sfx="equip">${pic(relic ? relicPix(c.id as RelicId, 32) : pix('scroll', 32))}<b>${name}</b><span>${relic ? 'A new Relic door guards can offer' : 'A new Spark for your level-ups'}</span></button>`;
    }
    const it = c.item;
    return `<button class="sbtn cache-pick" data-cache="item" data-sfx="equip" style="--rc:${RARITY[it.rarity].color}">${pic(pieceIcon(it.slot, 32, it.name))}<b style="color:var(--rc)">${it.name}</b><span>${RARITY[it.rarity].name} ${SLOT_LABEL[it.slot]}, item level ${it.ilvl}</span></button>`;
  }

  /**
   * 1.0 CP6 the Notice Board (docs/design/quick-delve.md): Quick Delve and the Weekly Cache in one place, after the
   * third finished delve. The Hearthkeeper's first lines show once.
   */
  private boardLine(): string {
    const h = this.hero();
    if (!boardOpen(h)) return '';
    const first = !readFlag(BOARD_READ_KEY) ? `<div class="hint keeper">${NOTICE_BOARD_FIRST_LINE}</div>` : '';
    // One Hearthkeeper line at a time: the Cache's waits until the board's own has been read.
    const cache = h.cache ? this.cacheLine(!first) : '<div class="box weekly cache"><div class="lbl">Weekly Cache</div><div class="hint">Win a delve to start it. Your 1st, 3rd and 6th win each week open a pick.</div></div>';
    return `<div class="board">${first}${this.quickLine()}${this.rushLine()}${cache}</div>`;
  }

  /**
   * Top ten step 14, Boss Rush (docs/design/boss-rush.md): the open places' bosses back to back on the Notice Board, from
   * the first tier 3 win (RUSH_RUN.openTier). Before it, one line on how it opens (batch 8 fix 9c: the First Seal moved to
   * the tier 7 door, so the hint no longer names it).
   */
  private rushLine(): string {
    const h = this.hero();
    if (!rushOpen(h.maxTier)) return `<div class="box bounty rush"><div class="lbl">Boss Rush</div><div class="hint">Opens when you win tier ${RUSH_RUN.openTier - 1}.</div></div>`;
    const places = rushPlaces(h.maxTier);
    const best = h.rushBest?.[rushKey(places.length)];
    return `<div class="box bounty rush"><div class="lbl">Boss Rush</div>`
      + `<div class="ttl">${places.length} bosses back to back, tier ${rushTier(places)}</div>`
      + `<div class="tw"><div>A Spark and ${Math.round(RUSH_RUN.heal * 100)}% health between bosses, no Omens.${places.some((d) => DUNGEONS[d].style === 'group') ? ' Bots join you for the party boss.' : ''}</div></div>`
      + `<div class="row2"><span>${best !== undefined ? `Your best <b>${clock(best)}</b>` : 'No best time yet'}<br><span class="pay">+${RUSH_RUN.embersPerBoss} embers a boss</span></span>`
      + `<button class="sbtn gold" data-rush>Boss Rush</button></div></div>`;
  }

  /** Quick Delve: today's seeded run, the same fights, map and twist for every player (sim/content/bounty.ts). */
  private quickLine(): string {
    const h = this.hero();
    const day = dayOf(Date.now());
    const b = bountyFor(day, h.maxTier);
    const paid = h.bountyDay === day;
    const best = h.bountyBest?.day === day ? h.bountyBest.seconds : undefined;
    const twist = OMENS[b.twist];
    return `<div class="box bounty quick"><div class="lbl">Quick Delve</div>`
      + `<div class="ttl">${placePix(b.dungeon)}<span>${DUNGEONS[b.dungeon].name}, tier ${b.tier}</span></div><div class="tsub">4 fights and the boss</div>`
      + `<div class="tw">${omenTile(b.twist, 30)}<div>Twist: <b>${twist.name}</b>. ${twist.text}</div></div>`
      + `<div class="row2">${paid ? `<span class="muted">Paid today.${best !== undefined ? ` Your best <b>${clock(best)}</b>.` : ''} Run it again to beat ${best !== undefined ? 'it' : 'your time'}.</span>` : `<span>First win today <span class="pay">+${bountyEmbers(b.tier)} embers</span></span>`}`
      + `<button class="sbtn gold" data-bounty>${paid ? 'Run again' : 'Quick Delve'}</button></div>`
      + `${newcomer(h.runs ?? 0) ? '<div class="hint">Same map and seed for everyone today. A win posts your time.</div>' : ''}${this.bountyBoardHtml(day, b.tier)}</div>`;
  }

  /** Grit after losses in a row on the picked dungeon and tier. */

  /** Classes in the delve: the party's, or yours plus any fill bots. */
  private classes(): string[] {
    return this.members().map((m) => m.cls);
  }

  /** The party as it would start, with Slagbinder stances (an Anvil tanks), bots included. */
  private members(): { cls: string; stance?: string }[] {
    const h = this.hero();
    const real = this.partyClasses.length
      ? this.partyClasses.map((cls, i) => ({ cls, stance: this.partyStances[i] }))
      : [{ cls: h.cls ?? 'emberwright', stance: h.stance }];
    return [...real, ...this.fillParty().map((cls) => ({ cls }))];
  }

  /**
   * Fill with bots is offered to a hero with no online party, or to the host of a party with
   * room left (V7), in a group dungeon or a raid (botFillBlocker).
   */
  canFill(): boolean {
    const n = this.partyClasses.length;
    return (n <= 1 || (this.hosting && n < BOT_FILL.partySize)) && !botFillBlocker(this.dungeon) && !sealed(this.hero(), { botFill: this.dungeon });
  }

  /** The bot allies' classes for this delve ([] when filling is off or not offered). */
  fillParty(): ClassId[] {
    if (!this.fillOn() || !this.canFill()) return [];
    const h = this.hero();
    if (this.partyClasses.length > 1) return fillClasses(this.partyClasses.map((cls, i) => ({ cls, stance: i === 0 ? h.stance : this.partyStances[i] })));
    return fillClasses([{ cls: h.cls ?? 'emberwright', stance: h.stance }]);
  }

  /**
   * The Long Hall's Group tab (batch 14 fix 7d): the bots that would fill a party with `free` open seats if the
   * delve started now, and the one line that says so (coopBotLine).
   */
  coopBots(free: number): { bots: ClassId[]; line: string } {
    const bots = free > 0 ? this.fillParty().slice(0, free) : [];
    const line = coopBotLine({ place: DUNGEONS[this.dungeon].name, blocker: botFillBlocker(this.dungeon), free, bots: bots.length, offered: this.canFill() });
    return { bots, line };
  }

  /** Whether the Fill with bots chip is on: by default alone, only when picked as a host. */
  private fillOn(): boolean {
    return this.partyClasses.length > 1 ? this.hostFill : this.fillBots;
  }

  /** Why the picked dungeon can't start with this party, or ''. */
  partyBlocker(): string {
    return partyBlocker(this.dungeon, this.classes().length);
  }

  /** Group dungeons: which roles the party has, and what it still needs. */
  private partyLine(): string {
    if (DUNGEONS[this.dungeon].style !== 'group') return '';
    const { missing } = partyLabel(this.dungeon, this.members());
    const chip = (role: 'tank' | 'healer', cls: 'bulwark' | 'lumen', name: string): string => {
      const ok = !missing.includes(role);
      return `<span class="rolechip ${ok ? 'ok' : 'need'}" role="img" aria-label="${name}: ${ok ? 'ready' : 'missing'}" style="--gc:${CLASS_ICON[cls].color}">${roleTile(cls, 16)}${name}${townPix(ok ? 'tick' : 'dare', 1)}</span>`;
    };
    const need = missing.length ? `Needs: ${missing.map((r) => (r === 'tank' ? 'Tank' : 'Healer')).join(' and ')}. ` : '';
    // A full party has nobody left to invite.
    const hint = need + (this.classes().length >= BOT_FILL.partySize ? '' : 'Invite friends with Party, or open it to Quick join.');
    // Top ten step 12: the bot party comes first, before the invite (link code) option.
    return `<div class="partyroles"><div class="chips"><span class="muted">Party</span>${chip('tank', 'bulwark', 'Tank')}${chip('healer', 'lumen', 'Healer')}</div>`
      + `${this.fillLine()}${hint ? `<div class="hint">${hint.trim()}</div>` : ''}</div>`;
  }

  /** The Fill with bots toggle, and what bots change. */
  private fillLine(): string {
    if (this.partyClasses.length > 1 && (!this.hosting || this.partyClasses.length >= BOT_FILL.partySize)) return '';
    const blocked = botFillBlocker(this.dungeon);
    if (blocked) return `<div class="hint">${blocked}: no bots.</div>`;
    const raid = DUNGEONS[this.dungeon].raid ? ' In the raid, a party with bots counts once toward the world boss, not triple.' : '';
    const tip = `Bots fill the party to ${BOT_FILL.partySize}. They wear copies of your gear at ${Math.round(BOT_FILL.gearScale * 100)}% strength, without the special powers of Mythic gear, weapons or sets, so a real party does better. A bot-filled win pays like a solo dungeon: no extra group item from the boss.${raid}`;
    const on = this.fillOn();
    return `<button class="prep-chip fillbots${on ? ' on' : ''}" data-fill aria-pressed="${on}" data-tip="${tip}">${pix(BOT_ICON, 16)}Fill with bots${on ? townPix('tick') : ''}</button>`;
  }

  private gritLine(): string {
    const n = gritFor(this.hero(), this.dungeon, this.tier);
    if (!n) return '';
    const pct = Math.round(n * GRIT.perStack * 100);
    return `<div class="grit">Grit ×${n}: +${pct}% damage and health here until you win.</div>`;
  }

  /**
   * CP5 tier rules (docs/design/tier-rules.md): what the picked tier adds, one line under the tier row, and the
   * earlier rules it keeps, by name. Nothing below tier 3.
   */
  private tierRuleLine(): string {
    const t = this.tier;
    if (t < OMEN_FROM_TIER) return '';
    const rule = tierRuleAt(t);
    // Batch 14 fix 7e: the count is the Omens chip's (the world boss's included), and names the boss's when it adds one.
    const adds = rule ? `<b>${rule.name}</b>: ${rule.text}` : OMEN_TIERS.includes(t) ? tierOmenWords(t, omenMakeup(t, omensFor(t, weekOf(Date.now())), this.bossOmen())) : '';
    // The rules the lower tiers added stay on: the Omens sheet lists them.
    return adds ? `<div class="hint tierrule">Tier ${t} adds ${adds}</div>` : '';
  }

  private omenRow(id: OmenId, cls = 'box omen'): string {
    const o = OMENS[id];
    return `<div class="${cls}">${omenTile(id)}<div><b>${o.name}</b><div>${o.text}</div></div></div>`;
  }

  /** Batch 18 step 13: an Omen in a few words on the sheets; a tap swaps them for the whole rule. `from` says who brought it. */
  private omenFold(id: OmenId, from = '', open = false): string {
    const o = OMENS[id];
    return `<details class="box omen fold"${open ? ' open' : ''}><summary>${omenTile(id)}<div><b>${o.name}</b><div class="short">${o.short}</div></div>${from ? `<span class="from">${from}</span>` : ''}<i class="chev" aria-hidden="true"></i></summary>`
      + `<div class="full">${o.text}${from ? ` It stays while the world boss lives, for ${Math.round(OMEN_TUNING.bossOmenLuck * 100)}% more loot.` : ''}</div></details>`;
  }

  /** The next delve's Heat (variety V4: one per delve) when it applies to the picked dungeon and tier; never on a hero's first delve. */
  private heatToday(): (typeof HEATS)[keyof typeof HEATS] | null {
    // A hero's first delve is the fixed tutorial run, which leaves the Heat out (World.firstDelve).
    if (!heatApplies(this.dungeon, this.tier) || (this.hero().runs ?? 0) === 0) return null;
    return HEATS[heatForRun(this.hero().runs ?? 0, this.dungeon)];
  }

  /** V4: today's Heat in the picked solo dungeon (Phase 14 X1: every solo dungeon, every tier). */
  private heatLine(): string {
    const h = this.heatToday();
    if (!h) return '';
    return `<div class="box omen">${heatTile(h.id)}<div><b>${h.name}</b><div>${h.text}</div></div></div>`;
  }

  /** Phase 15 Y4: what one place can show, met or not yet, by kind (the Journal's Places page since CP6). */
  private seenLine(dungeon: DungeonId): string {
    const sn = seenIn(this.hero(), dungeon);
    const kinds = (Object.keys(SEEN_KIND_NAME) as SeenKind[]).filter((k) => sn.entries.some((e) => e.kind === k));
    const rows = kinds.map((k) => `<div class="seen-k">${SEEN_KIND_NAME[k]}</div>${SEEN_KIND_NOTE[k] ? `<div class="hint seen-n">${SEEN_KIND_NOTE[k]}</div>` : ''}<div class="seen-row">`
      + sn.entries.filter((e) => e.kind === k).map((e) => {
        // Y6: a met entry carries its own glyph (the trait's badge, the event's mark, the Heat's glyph, a crown for a boss version).
        const ic = e.seen ? seenIcon(e.kind, e.id) : null;
        return `<span class="seen-e ${e.seen ? 'met' : ''}" title="${e.seen ? e.tip : 'Not met yet'}"${e.seen ? '' : ' role="img" aria-label="Not met yet"'}${ic ? ` style="--gc:${ic.color}"` : ''}>${ic ? pix(ic.px, 16) : e.seen ? '' : '<i aria-hidden="true">?</i>'}${e.seen ? e.name : ''}</span>`;
      }).join('')
      + '</div>').join('');
    return `<div class="seen">${rows}</div>`
      + `<div class="hint">${sn.seen} of ${sn.total} met. Bosses, named foes and delve twists change from run to run: keep delving to meet them all.</div>`;
  }

  /** Top ten step 13: the Dares menu is open (Kiln tier 3 won), in a solo dungeon, with no party or bots. */
  private dareOpen(): boolean {
    return daresOpen(this.hero().maxTier, this.hero()) && DUNGEONS[this.dungeon].style === 'solo' && this.partyClasses.length <= 1 && !this.fillParty().length;
  }

  /** The Dares the next delve takes (main.ts passes them as WorldOptions.dares): none where the menu is shut. */
  daresOn(omens: OmenId[] = omensFor(this.tier, weekOf(Date.now()))): OmenId[] {
    if (!this.dareOpen()) return [];
    const boss = this.bossOmen();
    return daresFor(this.hero().dares, boss ? [...omens, boss] : omens);
  }

  /** The Dares menu: every Omen as an add/remove row; the ones this delve already carries are shown as on and can't be dared. */
  private dareLine(omens: OmenId[]): string {
    if (!this.dareOpen()) return '';
    const boss = this.bossOmen();
    const carried = boss ? [...omens, boss] : omens;
    const on = this.daresOn(omens);
    // Batch 18 step 13: a Dare says itself in a few words, and the whole rule once it is on (a tap adds it, a tap takes it
    // off). The deal stands once, on top, not on every row; "Add" and "Added" stay (kid tester 12 Dec: a bare On/Off read
    // as a settings switch). What this delve carries anyway is no row to press: one line under them, opened by a tap.
    const rows = OMEN_IDS.filter((id) => !carried.includes(id)).map((id) => {
      const o = OMENS[id];
      const lit = on.includes(id);
      return `<button type="button" class="box omen dare${lit ? ' on' : ''}" data-dare="${id}" aria-pressed="${lit}">${omenTile(id)}`
        + `<div><b>${o.name}</b><div>${lit ? o.text : o.short}</div></div><span class="dare-st">${lit ? 'Added' : 'Add'}</span></button>`;
    }).join('');
    const has = OMEN_IDS.filter((id) => carried.includes(id));
    return `<div class="hint">${on.length ? `Harder solo delves, <b>${dareLootLine(on.length)}</b>.` : `Harder solo delves, ${dareLootLine(1)} for each.`}</div>`
      + `<div class="omens dares">${rows}</div>`
      + (has.length ? `<details class="fold more"><summary><span>Already in this delve: ${has.length}</span><i class="chev" aria-hidden="true"></i></summary><div class="omens">${has.map((id) => this.omenRow(id)).join('')}</div></details>` : '');
  }

  /** Every Omen the next delve carries: the week's, then the living world boss's (World drops a repeat). */
  private carriedOmens(omens: OmenId[]): OmenId[] {
    return omenMakeup(this.tier, omens, this.bossOmen()).all;
  }

  /** The Omens sheet: the week's rows, then the world boss's, then the lower tiers' rules behind one line. */
  private omenSheet(omens: OmenId[]): string {
    const boss = this.bossOmen();
    const extra = boss && !omens.includes(boss) ? boss : undefined;
    const kept = TIER_RULES.filter((r) => this.tier >= r.tier);
    const lone = omens.length + (extra ? 1 : 0) === 1;
    return `<div class="omens">${omens.map((o) => this.omenFold(o, '', lone)).join('')}${extra ? this.omenFold(extra, 'World boss', lone) : ''}</div>`
      + (kept.length ? `<details class="fold more"><summary><span>Tier ${this.tier} also has ${kept.length} ${kept.length === 1 ? 'rule' : 'rules'}</span><i class="chev" aria-hidden="true"></i></summary>`
        + `<ul class="kept">${kept.map((r) => `<li><b>${r.name}</b> ${r.text}</li>`).join('')}</ul></details>` : '')
      + '<div class="hint">Each adds loot. New ones every week.</div>';
  }

  /** The living boss's Omen, which every delve carries while it lives. */
  bossOmen(tier = this.tier): OmenId | undefined {
    const o = this.boss?.omen;
    // Same rule as the sim (World): no Omen below tier 3, the world boss's included.
    return cloud.online && o && o in OMENS && bossOmenAt(tier) ? (o as OmenId) : undefined;
  }

  private bossOmenLine(b: BossStatus): string {
    if (!b.omen || !(b.omen in OMENS)) return '';
    return this.omenRow(b.omen as OmenId, 'omen') + `<p>Every delve carries its Omen while it lives, for ${Math.round(OMEN_TUNING.bossOmenLuck * 100)}% more loot.</p>`;
  }

  /** Fetches the shared world boss and redraws its panel. */
  async refreshBoss(): Promise<void> {
    const was = this.bossOmen();
    const b = await cloud.bossStatus();
    if (b) this.boss = b;
    // Batch 13 fix 1a: under the wake screen the card waits for render() (uncover), as the rest of the hub does (its
    // portrait drew in the first wake tap's way, ~70 ms at 4x CPU).
    if (this.covered()) { this.stale = true; return; }
    // Batch 16 step 5g: the place pill and Omens rows count the boss's Omen, which arrives after the first render
    // ("5 Omens" on a fresh load, "6" after any other screen). Redraw the hub once when it arrives or changes.
    if (this.bossOmen() !== was) { this.render(); return; }
    this.renderBoss();
  }

  /** Whether a world boss reward waits to be claimed. */
  private bossReady(): boolean {
    const r = bossRewards(this.hero(), this.boss);
    return r.share || r.fallen.length > 0;
  }

  /** The world boss's health when the card last showed it, for the portrait's hit flash. */
  private bossSeen?: { id: number; hp: number };

  renderBoss(): void {
    const el = $('worldBoss');
    const b = this.boss;
    $('saveNote').textContent = cloud.online ? 'Your hero saves to the cloud and this device.' : 'Your hero saves on this device.';
    if (!b) {
      el.innerHTML = `<div class="top"><span class="lbl">World boss</span><span>${cloud.online === false ? 'Offline' : 'Looking for it…'}</span></div>`
        + (cloud.online === false ? '<p>The shared world boss needs the online build. Your delves still count here.</p>' : '');
      return;
    }
    // The card shows only what is true of this player: their own damage and their own goal. The server's fighter count
    // and total health also held our automated test runs (1,167 "heroes" on 23 Dec 2026), so neither is shown.
    const ready = bossRewards(this.hero(), b);
    const paid = bossShare(this.hero(), b) === 'paid';
    const claim = (id: number, words: string) => `<button class="primary" data-claim="${id}" ${this.claiming ? 'disabled' : ''}>${words}</button>`;
    const claims = ready.fallen.map((u) => claim(u.boss_id, `Claim reward: ${worldBossLabel(u.name)} fell`)).join('')
      + (ready.share ? claim(b.id, 'Claim your Epic') : '');
    const pct = Math.min(100, (100 * b.my_damage) / BOSS_SHARE);
    el.innerHTML = `
      <div class="wb-head"><canvas class="wb-art" width="96" height="96" aria-hidden="true"></canvas><div class="wb-name">
      <div class="top"><span class="lbl">World boss</span></div>
      <div class="ttl">${worldBossLabel(b.name)}, ${b.title}</div></div></div>
      <div class="meter danger"><div style="width:${paid ? 100 : pct}%"></div></div>
      <div class="kv"><span>${paid ? 'Your damage' : 'Toward its Epic'}</span><span>${paid ? `${b.my_damage.toLocaleString()} · Epic claimed` : `${Math.min(b.my_damage, BOSS_SHARE).toLocaleString()} of ${BOSS_SHARE.toLocaleString()}`}</span></div>
      ${this.bossOmenLine(b)}
      <p>${BOSS_RULE}</p>
      ${claims}${this.bossNote ? `<p style="color:var(--gold)">${this.bossNote}</p>` : ''}`;
    // X2: the boss's portrait, drawn from its in-game sheet. It flashes when its health has dropped since the
    // card last showed it (a delve's strike, or everyone else's).
    const art = el.querySelector<HTMLCanvasElement>('.wb-art');
    const actx = art?.getContext('2d');
    // Batch 13 step 6c: the 3D look draws the boss from its own pixel set once the 3D file is in (blank until then); the
    // 2D look, or a failed 3D load, keeps the old portrait.
    if (art && actx) {
      const flat = () => { if (art.isConnected && !drawWorldBossPortrait(actx, art.width, b.name)) art.remove(); };
      if (!hd2dWanted()) flat();
      else whenHd2dModule((m) => {
        if (!art.isConnected) return;
        if (!m?.drawBossPortrait?.(actx, art.width, b.name)) flat();
      });
    }
    const seen = this.bossSeen;
    if (art && seen && seen.id === b.id && b.hp < seen.hp) art.classList.add('hit');
    this.bossSeen = { id: b.id, hp: b.hp };
    $('groupBadge').hidden = !this.bossReady();
    // Tab mode hides the card's explanations (CSS); a long press on the card shows them.
    const om = b.omen && b.omen in OMENS ? OMENS[b.omen as OmenId] : undefined;
    setTip(el, () => `<b>${worldBossLabel(b.name)}</b><br>${BOSS_RULE}`
      + (om ? `<br><span class="tip-m">While it lives, every delve carries ${om.name} for ${Math.round(OMEN_TUNING.bossOmenLuck * 100)}% more loot.</span>` : ''));
    el.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((btn) =>
      btn.addEventListener('click', () => void this.claim(Number(btn.dataset.claim))));
  }

  private async claim(bossId: number): Promise<void> {
    if (this.claiming) return;
    this.claiming = true;
    this.renderBoss();
    // The living boss's share is this hero's own (its damage came from the server); a fallen boss's is the server's to pay.
    const own = this.boss?.id === bossId ? this.boss.my_damage : null;
    const r = own !== null ? { ok: true, damage: own } : await cloud.claim(bossId);
    this.claiming = false;
    if (r?.ok) {
      const reward = grantBossReward(this.hero(), bossId, r.damage ?? 0);
      this.save();
      this.bossNote = `Reward claimed: ${reward.item.name} and ${reward.embers} embers. Check your bags.`;
      this.onClaimed();
      this.render();
    } else {
      this.bossNote = r ? 'That reward was already claimed.' : 'Could not reach the server. Try again in a moment.';
    }
    await this.refreshBoss();
  }

  /** Items new since the bags were last opened, kept while the bag stays open. */
  private freshIds = new Set<string>();
  /** Batch 15 step 13e: the Bags' first-sight line shows from the first open until the Bags close. */
  private bagsHint = false;

  /** Equip, Salvage, Upgrade and Temper buttons for one item. */
  private itemActs(it: Item, isWorn: boolean): string {
    const h = this.hero();
    const up = canUpgrade(h, it);
    const tm = canTemper(h, it);
    // Batch 16 step 5h: the button's tip says what the raise adds before you pay ("+0.5% damage").
    const gain = upgradeGain(it, critFull(h, it));
    const forge = `<button class="sbtn" data-u="${it.id}" data-sfx="forge" ${up.ok ? '' : 'disabled'} title="${up.ok ? (up.refire ? 'Refire: raise item level by 1, past the Forge cap' : 'Raise item level by 1') + (gain ? `: ${gain}` : '') : up.reason}">${up.refire ? 'Refire' : 'Upgrade'}<span class="cost">${townPix('flame', 1)}${up.cost}</span></button>`
      // Batch 16 step 5n (min-maxer): the Temper tip names the stat it would reroll.
      + (it.stats.length > 1 || amuletTemper(it) ? `<button class="sbtn" data-tm="${it.id}" data-sfx="temper" ${tm.ok ? '' : 'disabled'} title="${tm.ok ? (amuletTemper(it) ? (amuletBuff(it) ? 'Reroll its skill buff' : 'Give it a skill buff') : `Reroll ${this.temperWord(it)} into a stat it lacks`) : tm.reason}">Temper<span class="cost">${townPix('flame', 1)}${tm.cost}</span></button>` : '');
    return (isWorn ? '' : `<button class="sbtn eq" data-e="${it.id}" data-sfx="equip">Equip</button><button class="sbtn danger" data-s="${it.id}" data-sfx="salvage" title="Break it down for ${RARITY[it.rarity].salvage} embers">Salvage<span class="cost">${townPix('flame', 1)}+${RARITY[it.rarity].salvage}</span></button>`) + forge;
  }

  /**
   * Batch 16 step 5h (min-maxer, 19 Dec panel: "Refire 197" on a worn piece and "Upgrade 107" on a bag piece read as
   * two things, and "Refire shows no gain before paying"): under an item's buttons, what the next raise adds, and for a
   * Refire that it is the same raise past the Forge cap, dearer each level past. Shown while embers are short too, so
   * the number is there to save for; not when the cap blocks it (the button's tip says how to lift the cap).
   */
  private forgeNext(it: Item): string {
    const h = this.hero();
    const up = canUpgrade(h, it);
    if (!up.ok && up.equipFirst) return `<div class="hint forge-next">${up.reason}.</div>`;
    const gain = upgradeGain(it, critFull(h, it));
    if (!gain || (!up.ok && !up.refire && !/^Needs/.test(up.reason))) return '';
    return `<div class="hint forge-next">${up.refire ? 'Refire' : 'Upgrade'} to iLvl ${it.ilvl + 1}: <b class="up">${gain}</b>`
      + '</div>';
  }

  /** Batch 16 step 5zzzzzf: what a raise adds and a Temper swaps, one line under the buttons that opens. A blocked raise says why. */
  private forgeFold(it: Item): string {
    const up = canUpgrade(this.hero(), it), next = this.forgeNext(it), swap = this.temperNext(it);
    if (!up.ok && up.equipFirst) return next + swap;
    const names = [next && (up.refire ? 'Refire' : 'Upgrade'), swap && 'Temper'].filter(Boolean);
    return names.length ? `<details class="sfold" data-f="forge"><summary><span>What ${names.join(' and ')} ${names.length > 1 ? 'change' : 'changes'}</span><i class="chev" aria-hidden="true"></i></summary>${next}${swap}</details>` : '';
  }

  /** The stat a Temper would reroll on `it`, as its card shows it: "Precision (+3.1% crit chance)". */
  private temperWord(it: Item): string {
    const t = temperTarget(it);
    return t ? `${STATS[t.stat].name} (${STATS[t.stat].format(t.value)})` : 'the weakest bonus stat';
  }

  /** Batch 16 step 5n (min-maxer, 20 Dec panel): under the buttons, which stat a Temper rerolls, before you pay. */
  private temperNext(it: Item): string {
    // Batch L step L4: an amulet's Temper rerolls its skill buff (any skill, cooldown or cost, inside its rarity's band).
    const band = amuletTemper(it) ? AMULET.pct[it.rarity] : undefined;
    if (band) return `<div class="hint temper-next">Temper ${amuletBuff(it) ? 'rerolls its skill buff' : 'gives it a skill buff'}: any skill, ${band[0]}-${band[1]}% at ${RARITY[it.rarity].name}.</div>`;
    return temperTarget(it) ? `<div class="hint temper-next">Temper swaps ${this.temperWord(it)}${newcomer(this.hero().runs ?? 0) ? ', its weakest bonus stat, for a random other one' : ''}.</div>` : '';
  }

  /**
   * Batch 16 step 5zzzzzo: the card's first line, over its buttons: the verdict its row in the bag gives (sim/hero.ts
   * wearVerdict, the numbers the chest and Equip best say). An effect that comes off is named, on its own line.
   */
  private swapStats(it: Item, cur: Item | undefined): string {
    const gone = cur ? effectsLost(it, cur) : [];
    // The line under it says a lost effect in full, so the verdict here leaves it out.
    return `<div class="hint swap-stats">${this.verdictHtml(it, true)}</div>`
      + (gone.length ? `<div class="hint swap-stats swap-lost">You lose ${gone.map((g) => `<b class="down">${g}</b>`).join(' and ')}</div>` : '');
  }

  /** A spare piece's verdict, its first word in the verdict's colour. */
  private verdictHtml(it: Item, card = false): string {
    const v = wearVerdict(this.hero(), it);
    const parts = card ? v.parts.filter((t) => !t.startsWith(LOSES)) : v.parts;
    const tip = (t: string) => (card && t.includes(ALL_DAMAGE) ? ` data-tip="${ALL_DAMAGE_TIP}"` : '');
    return `<b class="wv ${v.kind}">${v.word}</b>${parts.length ? ': ' : ''}${parts.map((t) => `<span class="wn"${tip(t)}>${t}</span>`).join(', ')}`;
  }

  /**
   * Batch 16 step 5n (co-op duo, 20 Dec panel: the Forge's lower half sat empty under "Equip best", with "no obvious
   * upgrade action" while the hub badge said Upgrade gear): on phones, above the bag grid (5r), the Forge's own line: the
   * cheapest next raise of a worn piece, as a button that opens its card, or what it waits on.
   */
  private forgeHere(h: HeroProfile): string {
    let best: { it: Item; cost: number; ok: boolean; refire: boolean; reason?: string } | undefined;
    for (const it of equippedItems(h)) {
      const c = canUpgrade(h, it);
      const cand = { it, cost: c.cost, ok: c.ok, refire: !!c.refire, reason: c.ok ? undefined : c.reason };
      if (!best || (cand.ok && !best.ok) || (cand.ok === best.ok && cand.cost < best.cost)) best = cand;
    }
    if (!best) return '';
    const verb = best.refire ? 'Refire' : 'Upgrade';
    const gain = upgradeGain(best.it, critFull(h, best.it));
    // The button names the piece and the level; its card (one tap) lists what the raise adds.
    const what = `${verb} your ${SLOT_LABEL[best.it.slot].toLowerCase()} to iLvl ${best.it.ilvl + 1}`;
    const body = best.ok
      ? `<button class="sbtn forge-go" data-fgo="${best.it.id}" data-sfx="open" title="${gain}">${what}<span class="cost fcost" aria-label="${best.cost} embers">${townPix('flame')}${best.cost}</span></button>`
      : `<div class="muted small">${/^Needs|needs/.test(best.reason ?? '') ? `Next: ${what}${gain ? ` (${gain})` : ''}, ${best.cost} embers (you have ${h.embers.toLocaleString()}).` : best.reason ?? ''}</div>`;
    return `<div class="fg-plate">${townPix('anvil', 2)}<div class="fg-main">${body}</div></div>${newcomer(h.runs ?? 0) ? '<div class="muted small fg-how">Tap a piece to Upgrade or Temper it</div>' : ''}`;
  }

  /**
   * Batch L step L6 (loot-chase.md 2g): Delver's Craft, five ranks bought in order with embers, each one making the
   * delve's chest better (never the hero). Shown on the Forge from the moment the Notice Board lights (3 finished
   * delves), so it never lands with the opening's first sights. Only the ranks held and the next one show: nothing
   * further is labelled (unlock-curve rule).
   */
  private craftHtml(h: HeroProfile, fold = false): string {
    if (!boardOpen(h)) return '';
    const held = craftRank(h);
    const next = nextCraft(h);
    const done = held ? `<div class="craft-held small">${CRAFT_RANKS.slice(0, held).map((r, i) => `<span class="craft-chip" data-crafted="${i}">${townPix('tick')}${r.name}</span>`).join(' ')}</div>` : '';
    const buy = next
      ? `<div class="craft-next"><div><b>Rank ${held + 1}: ${next.name}</b><div class="muted small">${next.text}</div></div>`
        + `<button class="sbtn" data-craft data-sfx="forge" ${h.embers >= next.cost ? '' : 'disabled'} title="${h.embers >= next.cost ? 'Learn it' : `Needs ${next.cost} embers`}">Learn<span class="cost fcost" aria-label="${next.cost} embers">${townPix('flame')}${next.cost.toLocaleString()}</span></button></div>`
      : '<div class="muted small">All five ranks learned.</div>';
    const what = 'Better chests, not a stronger hero';
    // Batch 16 step 5zzzzzo: on phones one line under the bag, lit when the next rank can be paid.
    if (fold) return bagFold('craft', 'Delver\'s Craft', next ? (h.embers >= next.cost ? `<b class="gold">Rank ${held + 1} ready</b>` : `Rank ${held} of ${CRAFT_RANKS.length}`) : 'All learned', `<div class="muted small">${what}</div>${done}${buy}`);
    return `<div class="sec-h"><span>Delver's Craft</span><span class="muted">${what}</span></div>${done}${buy}`;
  }

  /** Wires item action buttons under root; after() runs once the hero changed. */
  private bindActs(root: HTMLElement, after: (id: string, gone: boolean) => void): void {
    const h = this.hero();
    const act = (sel: string, key: string, fn: (id: string) => unknown, gone = false) =>
      root.querySelectorAll<HTMLButtonElement>(sel).forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset[key]!;
        if (fn(id) === false) return;
        this.save();
        after(id, gone);
      }));
    // Equip: the new piece settles into its slot, and a gear score change floats off the header.
    root.querySelectorAll<HTMLButtonElement>('[data-e]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.e!;
      const before = gearScore(h);
      equip(h, id);
      this.save();
      after(id, false);
      this.equipFlourish(id, gearDelta(before, gearScore(h)));
    }));
    act('[data-s]', 's', (id) => salvage(h, id), true);
    // The Forge: note the stats before the hammer falls, then light what changed on the redrawn card.
    const forged = (id: string, kind: 'up' | 'temper', fn: () => unknown): unknown => {
      const it = h.inventory.find((i) => i.id === id);
      const before = it ? it.stats.map((s) => `${s.stat}:${s.value}`) : [];
      const gs0 = gearScore(h);
      const r = fn();
      if (r !== false && it) {
        const changed = it.stats.map((s, k) => `${s.stat}:${s.value}` !== before[k]);
        // Batch 5 step 6: an Upgrade on a worn piece moves the gear score (one decimal), and it floats off the score.
        const gs = gearDelta(gs0, gearScore(h));
        queueMicrotask(() => { this.forgeFlourish(id, kind, changed); if (gs) this.gsFloat(gs); });
      }
      return r;
    };
    act('[data-u]', 'u', (id) => forged(id, 'up', () => {
      const it = h.inventory.find((i) => i.id === id);
      const refire = !!it && !!canUpgrade(h, it).refire;
      const ok = upgradeItem(h, id);
      if (ok && refire) telemetry.refired();
      return ok;
    }));
    // Batch L step L4: Temper on a Rare+ amulet rerolls its skill buff.
    const isAmulet = (id: string): boolean => { const it = h.inventory.find((i) => i.id === id); return !!it && amuletTemper(it); };
    act('[data-tm]', 'tm', (id) => forged(id, 'temper', () => (isAmulet(id) ? temperAmulet(h, id) : temperItem(h, id))));
  }

  /** Forge feedback on every card showing the item: a hammer flash and sparks, the item level (Upgrade) and changed stats lit. */
  private forgeFlourish(id: string, kind: 'up' | 'temper', changed: boolean[]): void {
    document.querySelectorAll<HTMLElement>(`[data-it="${id}"]`).forEach((card) => {
      card.classList.remove('forged', 'up', 'temper');
      void card.offsetWidth;
      card.classList.add('forged', kind);
      if (kind === 'up') card.querySelector('.il')?.classList.add('lit');
      card.querySelectorAll('.sv').forEach((sv, k) => { if (changed[k]) sv.classList.add('lit'); });
      if (!card.querySelector('.sparks')) {
        const sp = document.createElement('i');
        sp.className = 'sparks';
        sp.setAttribute('aria-hidden', 'true');
        sp.innerHTML = '<b></b>'.repeat(8);
        card.appendChild(sp);
      }
      setTimeout(() => { card.classList.remove('forged', 'up', 'temper'); card.querySelector('.sparks')?.remove(); }, 1400);
    });
  }

  /** Equip feedback on every tile and card showing the item, plus a gear score change on the shown gear scores. */
  private equipFlourish(id: string, delta: string): void {
    document.querySelectorAll<HTMLElement>(`[data-i="${id}"], [data-it="${id}"]`).forEach((el) => {
      el.classList.remove('slotin'); void el.offsetWidth; el.classList.add('slotin');
      setTimeout(() => el.classList.remove('slotin'), 900);
    });
    if (delta) this.gsFloat(delta);
  }

  /** A gear score change ("+0.2") floats off every gear score on screen: the bag's Equipped header, an item sheet's line. */
  private gsFloat(delta: string): void {
    for (const sel of ['#bagList [data-gs]', '#sheetBody [data-gs]']) {
      const gs = document.querySelector<HTMLElement>(sel);
      if (!gs) continue;
      gs.classList.add('gs-host');
      const up = document.createElement('i');
      up.className = `gs-up${delta.startsWith('-') ? ' down' : ''}`;
      up.setAttribute('aria-hidden', 'true');
      up.textContent = delta;
      gs.appendChild(up);
      setTimeout(() => up.remove(), 1300);
    }
  }

  /**
   * Batch 16 step 5g (19 Dec panel, min-maxer B3: "Gear score -3" for a piece 10 item levels lower, where the sheet says
   * gear score is the average item level of what you wear, about -1.7): the line beside "Wearing now" said the stat
   * score gap (itemScore) under the gear score's name. It now says how the gear score would move if you wore this
   * piece instead, the number the Equipped header shows. Step 5zzzc: with the slot's Forge levels carried over.
   */
  private swapDelta(h: HeroProfile, it: Item): string {
    const d = gearDelta(gearScore(h), gearScore(equipPreview(h, it).hero));
    return d ? `<b class="${d.startsWith('-') ? 'down' : 'up'}">${d}</b>` : '<b>same</b>';
  }

  /** Phones: one item's full card, what you wear in that slot, and its actions, in a sheet. */
  private openItem(id: string): void {
    const h = this.hero();
    const it = h.inventory.find((i) => i.id === id);
    if (!it) { $('sheet').hidden = true; return; }
    const wornIds = new Set(Object.values(h.equipped));
    const isWorn = wornIds.has(it.id);
    const sets = setsWorn(h);
    // The lit lines are a newcomer's (client/mystery.ts): a hero past their first few delves gets the piece alone.
    const firstForge = newcomer(h.runs ?? 0) && !h.tipsSeen?.includes('forge');
    if (firstForge) { (h.tipsSeen ??= []).push('forge'); this.save(); }
    const cur = isWorn ? undefined : equippedItems(h).find((i) => i.slot === it.slot);
    // Batch 16 step 5zzzzzo (both small phones, 5zzzzzl panel: the "Wearing now" line was cut through by the Equip button, and
    // the card ranked worst of every screen): the name is the sheet's title, then the verdict, the buttons, and the numbers.
    const low = newcomer(h.runs ?? 0) && cur ? higherButWeaker(h, it) : undefined;
    const body = (isWorn ? '' : this.swapStats(it, cur))
      + (low ? `<div class="hint swap-low">${low}: gear score counts iLvl only.</div>` : '')
      + `<div class="sheet-acts">${this.itemActs(it, isWorn)}</div>`
      + `<div class="item sheet-item" data-it="${it.id}" style="--rc:${RARITY[it.rarity].color}">${piecePic(it)}${itemHtml(it, isWorn ? '<span class="tagE">Equipped</span>' : '', sets, asWorn(h, it).ilvl)}</div>`
      + (cur
        // Batch 16 step 5zzzzzf: the worn piece is one line, its card a tap away.
        ? `<details class="sfold" data-f="cur" style="--rc:${RARITY[cur.rarity].color}"><summary><span>Wearing now: <b>${cur.name}</b>, iLvl ${cur.ilvl}</span><i class="chev" aria-hidden="true"></i></summary>`
        + `<div class="gs-row"><span>If you swap</span><span>Gear score ${this.swapDelta(h, it)}</span></div>`
        + `<div class="item sheet-item cur" style="--rc:${RARITY[cur.rarity].color}">${piecePic(cur)}${itemHtml(cur, '', sets)}</div></details>` : '')
      + this.forgeFold(it)
      // Batch 14 fix 7f (18 Dec panel: "Upgrade 6 / Temper 7" read as levels, "Temper" and "iLvl" unexplained): the first
      // item a hero opens says it lit, the costs first; after that the plain grey line.
      + (firstForge ? `<div class="hint firstSight">${amuletTemper(it) ? FIRST_SIGHT.forgeAmulet : FIRST_SIGHT.forge}</div>`
        : newcomer(h.runs ?? 0) ? `<div class="hint">Upgrade raises item level. ${amuletTemper(it) ? '' : 'Temper swaps the weakest bonus stat for a random other one. '}Salvage breaks spare gear into embers.</div>` : '');
    // A raise draws the card again: what you had opened on this piece stays open.
    const shown = !$('sheet').hidden && $('sheet').dataset.item === it.id ? [...$('sheetBody').querySelectorAll<HTMLElement>('details[open]')].map((d) => d.dataset.f ?? '') : [];
    openSheet(it.name, body, 'item');
    $('sheet').style.setProperty('--tc', RARITY[it.rarity].color);
    $('sheet').dataset.item = it.id;
    $('sheetBody').querySelectorAll<HTMLDetailsElement>('details').forEach((d) => { d.open = shown.includes(d.dataset.f ?? ''); });
    this.bindActs($('sheetBody'), (done, gone) => {
      this.openBag();
      if (gone) $('sheet').hidden = true;
      else this.openItem(done);
    });
  }

  openBag(): void {
    const h = this.hero();
    if ($('bag').hidden) {
      const key = h.cls ?? 'emberwright';
      const seen = new Set(this.seen[key] ?? h.inventory.map((i) => i.id));
      this.freshIds = new Set(h.inventory.filter((i) => !seen.has(i.id)).map((i) => i.id));
    }
    this.markSeen();
    $('bagBadge').hidden = true;
    const worn = new Set(Object.values(h.equipped));
    // Batch 16 step 5zzzu: strongest first by the score Equip best uses.
    const scores = new Map(h.inventory.map((i) => [i.id, heroScore(h, i)]));
    const sorted = [...h.inventory].sort((a, b) => (worn.has(b.id) ? 1 : 0) - (worn.has(a.id) ? 1 : 0) || scores.get(b.id)! - scores.get(a.id)!);
    $('bagSub').textContent = `${h.inventory.length} ${h.inventory.length === 1 ? 'item' : 'items'} · ${worn.size} equipped`;
    $('bagEmbers').textContent = h.embers.toLocaleString();
    const wornSets = setsWorn(h);
    const plan = salvageAllPlan(h);
    const grid = !!this.tabs?.matches;
    $('bagSub').hidden = grid;
    // A piece put on or a rank learned draws the Bags again: what you had opened stays open.
    const folds = $('bag').hidden ? [] : [...$('bagList').querySelectorAll<HTMLElement>('details[open]')].map((d) => d.dataset.f ?? '');
    $('bagList').classList.toggle('grid', grid);
    if (grid) {
      // Phones: icon tiles, tap one for its card and actions (docs/design/mobile-ux.md §3.4).
      const tile = (it: Item) => this.bagTile(it, worn.has(it.id));
      const wornItems = sorted.filter((i) => worn.has(i.id));
      // Batch 16 step 5zzd (5zza panel, min-maxer: ~600 tiles, almost all rings, and no way to find the new pieces):
      // pieces new since the last look come first in the bag, under their own line.
      const spare = sorted.filter((i) => !worn.has(i.id) && this.freshIds.has(i.id)).concat(sorted.filter((i) => !worn.has(i.id) && !this.freshIds.has(i.id)));
      // Batch 16 step 5zzzzzo: rows with a name and a verdict; past the new ones and the first few, the rest is one line.
      // What is better or a trade comes right after the new pieces, so it is never in the fold.
      const best = new Set(freeUpgrades(h, h.inventory).map((u) => u.item.id)), swaps = new Set(lootUpgrades(h, h.inventory).map((u) => u.item.id));
      const rank = (i: Item) => (this.freshIds.has(i.id) ? 0 : best.has(i.id) ? 1 : swaps.has(i.id) ? 2 : 3);
      spare.sort((a, b) => rank(a) - rank(b));
      const lead = spare.filter((i) => rank(i) < 3).length;
      const top = spare.length <= BAG_ROWS + 1 ? spare.length : Math.max(BAG_ROWS, lead);
      // Batch 15 step 13e (kid, new player, min-maxer: "Gear score", "iLvl" and the tile icons unexplained): the first
      // time a hero opens the Bags one lit line says both, and it stays until the Bags close.
      if (newcomer(h.runs ?? 0) && !h.tipsSeen?.includes('bags')) { (h.tipsSeen ??= []).push('bags'); this.save(); this.bagsHint = true; }
      const hint = this.bagsHint ? `<div class="hint firstSight" data-bagshint>${FIRST_SIGHT.bags}${sorted.some((i) => i.set) ? ` ${FIRST_SIGHT.bagsSet}` : ''}</div>` : '';
      $('bagList').innerHTML = `<div class="sec-h"><span>Equipped</span><span class="gold" data-gs title="${FIRST_SIGHT.bags}">Gear score ${gearText(gearScore(h))}</span></div>`
        + hint
        // Batch 17 step 6b: what you wear hangs on a rack of six pegs, always in the same order; a bare peg shows what goes there.
        + `<div class="rack">${SLOTS.map((s) => {
          const it = wornItems.find((i) => i.slot === s);
          return it ? tile(it) : `<span class="itile peg" role="img" aria-label="${SLOT_LABEL[s]}: nothing worn"><span class="ig">${pieceIcon(s, 32)}</span></span>`;
        }).join('')}</div>`
        + (wornItems.length ? '' : '<div class="muted small">Nothing yet. Equip loot from your bag.</div>')
        + this.equipBestBtn(h)
        // Batch 16 step 5r (min-maxer, 5o panel: the Forge line sat under 580 bag tiles, so nobody scrolled to it):
        // the Forge's line goes right under what you wear, above the bag grid.
        + this.forgeHere(h)
        + `<div class="sec-h"><span>Bag</span>${plan.items.length ? this.salvageAllBtn(plan) : `<span class="muted">${spare.length && newcomer(h.runs ?? 0) ? 'Tap an item · hold for stats' : ''}</span>`}</div>`
        + (spare.length ? `<div class="brows">${spare.slice(0, top).map((it) => this.bagRow(it, true)).join('')}</div>` : '<div class="muted small">Nothing spare. Loot drops during delves.</div>')
        + (top < spare.length ? bagFold('rest', `Show ${spare.length - top} more`, '', `<div class="brows">${spare.slice(top).map((it) => this.bagRow(it, false)).join('')}</div>`) : '')
        + this.craftHtml(h, true);
      // A veteran's bag holds hundreds: the fold's verdicts are worked out when it opens.
      const rest = $('bagList').querySelector<HTMLDetailsElement>('[data-f="rest"]');
      rest?.addEventListener('toggle', () => {
        if (rest.open) rest.querySelectorAll<HTMLElement>('.bw:empty').forEach((el) => { const it = h.inventory.find((i) => i.id === el.dataset.bw); if (it) el.innerHTML = this.verdictHtml(it); });
      });
      $('bagList').querySelector<HTMLButtonElement>('[data-fgo]')?.addEventListener('click', (e) => this.openItem((e.currentTarget as HTMLElement).dataset.fgo!));
      $('bagList').querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => {
        const it = h.inventory.find((i) => i.id === b.dataset.i)!;
        setTip(b, () => itemHtml(it, '', wornSets, asWorn(h, it).ilvl));
        b.addEventListener('click', () => this.openItem(it.id));
      });
    } else {
      $('bagList').innerHTML = `<div class="sec-h"><span>Equipped</span><span class="gold" data-gs title="${FIRST_SIGHT.bags}">Gear score ${gearText(gearScore(h))}</span></div>`
        + this.equipBestBtn(h) + this.equipLeftOut(h) + this.craftHtml(h) + (plan.items.length ? `<div class="sa-bar"><span class="muted small">${plan.items.length} ${plan.items.length === 1 ? 'spare' : 'spares'} to break down</span>${this.salvageAllBtn(plan)}</div>` : '') + sorted.map((it) => {
        const isWorn = worn.has(it.id);
        return `<div class="item" data-it="${it.id}" style="--rc:${RARITY[it.rarity].color}">${piecePic(it)}${itemHtml(it, isWorn ? '<span class="tagE">Equipped</span>' : '', wornSets, asWorn(h, it).ilvl)}<div class="acts">${this.itemActs(it, isWorn)}</div></div>`;
      }).join('') || '<div class="muted">Your bags are empty. Loot drops during delves.</div>';
      this.bindActs($('bagList'), () => this.openBag());
    }
    // 1.0 CP4 step 2: the Blueprints list sits under the bags on the Forge once the account holds two.
    const book = this.blueprintsHtml(h, grid);
    if (book) {
      $('bagList').insertAdjacentHTML('beforeend', book);
      $('bagList').querySelectorAll<HTMLElement>('[data-bpr]').forEach((el) => {
        const def = RELICS[el.dataset.bpr as RelicId];
        setTip(el, () => `<b>${def.name}</b><br>${def.text}<br><span class="tip-m">A Blueprint: this Relic can turn up in every class's Relic pick.</span>`);
      });
      $('bagList').querySelectorAll<HTMLElement>('[data-bp]').forEach((el) => {
        const def = TALENTS[el.dataset.bp as keyof typeof TALENTS];
        setTip(el, () => `<b>${def.name}</b><br>${def.text}<br><span class="tip-m">A Blueprint: this Spark can turn up in ${CLASSES[def.cls ?? h.cls ?? 'emberwright'].name} drafts.</span>`);
      });
    }
    $('bagList').querySelector<HTMLButtonElement>('[data-sall]')?.addEventListener('click', () => this.openSalvageAll());
    $('bagList').querySelector<HTMLButtonElement>('[data-craft]')?.addEventListener('click', () => {
      if (!buyCraft(h)) return;
      this.save();
      this.openBag();
    });
    $('bagList').querySelectorAll<HTMLElement>('[data-crafted]').forEach((el) => {
      const r = CRAFT_RANKS[Number(el.dataset.crafted)];
      setTip(el, () => `<b>${r.name}</b><br>${r.text}`);
    });
    $('bagList').querySelector<HTMLButtonElement>('[data-ebest]')?.addEventListener('click', () => {
      const before = gearScore(h);
      const { items } = equipBest(h);
      if (!items.length) return;
      this.save();
      this.openBag();
      this.equipFlourish(items[items.length - 1].id, gearDelta(before, gearScore(h)));
      for (const it of items.slice(0, -1)) this.equipFlourish(it.id, '');
    });
    $('bagList').querySelectorAll<HTMLDetailsElement>('details.bfold').forEach((d) => { d.open = folds.includes(d.dataset.f ?? ''); });
    $('bag').hidden = false;
  }

  /**
   * 1.0 CP4 step 2 (docs/design/blueprints.md): the pool view. Per class, its six Blueprints in order: found ones by
   * name (hold or hover for the card), the rest as "?". The played class comes first; a class with none found is one line.
   */
  private blueprintsHtml(h: HeroProfile, fold = false): string {
    const held = h.blueprints?.length ?? 0;
    if (held < BLUEPRINT_VIEW_AT) return '';
    const mine = h.cls ?? 'emberwright';
    const book = blueprintBook(h).sort((a, b) => (b.cls === mine ? 1 : 0) - (a.cls === mine ? 1 : 0));
    // Step 4: one more row for the Relic Blueprints, which every class shares, after the played class.
    const relics = relicBook(h);
    const total = book.reduce((n, c) => n + c.cards.length, 0) + relics.length;
    const relicFound = relics.filter((r) => r.held).length;
    const relicHead = `<div class="bp-k"><span>Relics</span><span>${relicFound} of ${relics.length}</span></div>`;
    const relicRow = !relicFound ? `<div class="bp-c none">${relicHead}</div>`
      : `<div class="bp-c">${relicHead}<div class="bp-row">${relics.map((r) => r.held
        ? `<span class="bp-e held" data-bpr="${r.id}" tabindex="0">${RELICS[r.id].name}</span>`
        : '<span class="bp-e" aria-label="Not found yet"><i aria-hidden="true">?</i></span>').join('')}</div></div>`;
    const classRows = book.map(({ cls, cards }) => {
      const found = cards.filter((c) => c.held).length;
      const head = `<div class="bp-k"><span>${CLASSES[cls].name}</span><span>${found} of ${cards.length}</span></div>`;
      if (!found) return `<div class="bp-c none">${head}</div>`;
      return `<div class="bp-c">${head}<div class="bp-row">${cards.map((c) => c.held
        ? `<span class="bp-e held${c.change ? ' change' : ''}" data-bp="${c.id}" tabindex="0">${TALENTS[c.id].name}</span>`
        : '<span class="bp-e" aria-label="Not found yet"><i aria-hidden="true">?</i></span>').join('')}</div></div>`;
    });
    const rows = [classRows[0], relicRow, ...classRows.slice(1)].join('');
    const count = `${held} of ${total} found`;
    const list = `<div class="bp">${rows}</div>`
      + '<div class="hint">Plans stolen from bosses and named foes. Each adds a Spark to that class\'s drafts, or a Relic to every Relic pick, for good. The first kill of every boss pays one.</div>';
    return fold ? bagFold('plans', 'Blueprints', count, list) : `<div class="sec-h"><span>Blueprints</span><span class="muted">${count}</span></div>${list}`;
  }

  /** One bag icon tile (phones). Without a tap target it is a look-only tile, for the Salvage all list. */
  private bagTile(it: Item, isWorn: boolean, tap = true): string {
    const r = RARITY[it.rarity];
    const tag = tap ? 'button' : 'span';
    // Playtest fix (29 Nov panel): a Treasure says so on its tile (rank pips), not only once opened.
    const rank = it.treasure ? Math.min(TREASURE_MAX_RANK, it.rank ?? 1) : 0;
    const pips = rank ? `<span class="itr" aria-hidden="true">${Array.from({ length: TREASURE_MAX_RANK }, (_, k) => `<i${k < rank ? ' class="on"' : ''}></i>`).join('')}</span>` : '';
    return `<${tag} class="itile${isWorn ? ' worn' : ''}${rank ? ' tr' : ''}"${tap ? ` data-i="${it.id}"` : ` data-ti="${it.id}" role="img"`} style="--rc:${r.color}" aria-label="${it.name}, ${r.name} ${SLOT_LABEL[it.slot]}, item level ${it.ilvl}${rank ? `, Treasure rank ${rank} of ${TREASURE_MAX_RANK}` : ''}${it.set ? `, ${SETS[it.set].name} set piece` : ''}${isWorn ? ', equipped' : ''}">`
      + `<span class="ig">${pieceIcon(it.slot, 32, it.name)}</span><span class="il">${it.ilvl}</span>${pips}`
      + (it.set ? `<span class="is" style="color:${SET_COLOR}">${pix(SET_ICON[it.set], 16)}</span>` : '')
      + (isWorn ? '<span class="ie">E</span>' : '') + (tap && this.freshIds.has(it.id) ? '<i class="inew" aria-hidden="true"></i>' : '') + `</${tag}>`;
  }

  /** Batch 16 step 5zzzzzo: a spare piece on the phone Bags: its tile, its name, and what it is to you (`now`: worked out at once). */
  private bagRow(it: Item, now: boolean): string {
    const fresh = this.freshIds.has(it.id);
    return `<button class="brow" data-i="${it.id}" style="--rc:${RARITY[it.rarity].color}">${this.bagTile(it, false, false)}`
      + `<span class="bt"><b class="bn">${it.name}</b><span class="bv">${fresh ? '<b class="gold">New</b> · ' : ''}<span class="bw" data-bw="${it.id}">${now ? this.verdictHtml(it) : ''}</span></span></span></button>`;
  }

  /**
   * "Equip best" (Steve, 25 Nov): one tap puts on the strongest piece in every slot that takes nothing for it (step
   * 5zzzzzs: a trade is put on from its own card). Shown only while the bag holds one; green, as an upgrade is good.
   */
  private equipBestBtn(h: HeroProfile): string {
    const ups = freeUpgrades(h, h.inventory);
    if (!ups.length) return '';
    // It counts the pieces rather than a score: the header's gear score is the average item level, while upgrades are
    // picked by heroScore, so a score here wouldn't match what the header then shows.
    // Batch 16 step 5zzzzzm (a small phone tester pressed "Equip best 2 upgrades" and lost 34 health): what it does to you, before the tap.
    const n = ups.length, does = wearWords(h, ups.map((u) => u.item));
    return `<button class="sbtn ebest" data-ebest data-sfx="open" aria-label="Equip best, ${n} ${n === 1 ? 'piece' : 'pieces'}: ${does}">Equip best<span class="gain">${does}</span></button>`;
  }

  /**
   * Batch 16 step 5zzzzv (both casuals, 5zzzzt panel: "Equip best" left an iLvl 21 ring in the bag beside a worn 16, "I expected
   * to be told why"): the highest such piece, and what it is short of. Said while Equip best is up, or while the piece is
   * new since the last look, so a full bag isn't nagged about old rings.
   */
  private equipLeftOut(h: HeroProfile): string {
    const ups = new Set(freeUpgrades(h, h.inventory).map((u) => u.item.id)), worn = new Set(Object.values(h.equipped));
    const trades = new Set(tradesFor(h, h.inventory).map((i) => i.id));
    const left = h.inventory.filter((i) => !worn.has(i.id) && !ups.has(i.id) && (ups.size > 0 || this.freshIds.has(i.id)))
      .map((it) => ({ it, why: trades.has(it.id) ? `A trade: ${wearWords(h, [it])}` : higherButWeaker(h, it) })).filter((q) => q.why).sort((a, b) => b.it.ilvl - a.it.ilvl)[0];
    return left ? `<div class="hint ebest-left">${left.it.name} stays in the bag. ${left.why}.</div>` : '';
  }

  private salvageAllBtn(plan: { items: Item[]; embers: number }): string {
    return `<button class="sbtn danger sall" data-sall data-sfx="open" aria-label="Salvage all: ${plan.items.length} spare items for ${plan.embers} embers">Salvage all<span class="cost">${townPix('flame', 1)}+${plan.embers}</span></button>`;
  }

  /** Salvage all: what breaks, what it pays and what stays, then one confirm. */
  private openSalvageAll(): void {
    const h = this.hero();
    const plan = salvageAllPlan(h);
    if (!plan.items.length) { $('sheet').hidden = true; this.openBag(); return; }
    const n = plan.items.length;
    const items = [...plan.items].sort((a, b) => itemScore(b) - itemScore(a));
    const body = `<div class="sa-sum"><b>${n} ${n === 1 ? 'item' : 'items'}</b><span class="sa-pay">${townPix('flame')}+${plan.embers}</span></div>`
      + `<div class="igrid sa-grid">${items.map((it) => this.bagTile(it, false, false)).join('')}</div>`
      + (plan.kept ? '<div class="hint">Keeps your Treasures and the best spares for each slot.</div>' : '')
      + `<div class="sheet-acts"><button class="sbtn" data-sa-no data-sfx="back">Cancel</button><button class="sbtn eq sa-go" data-sa-go data-sfx="salvageAll">Salvage ${n}<span class="cost">${townPix('flame', 1)}+${plan.embers}</span></button></div>`;
    openSheet('Salvage all', body, 'salvage');
    const wornSets = setsWorn(h);
    $('sheetBody').querySelectorAll<HTMLElement>('[data-ti]').forEach((t) => {
      const it = items.find((i) => i.id === t.dataset.ti)!;
      setTip(t, () => itemHtml(it, '', wornSets));
    });
    $('sheetBody').querySelector('[data-sa-no]')!.addEventListener('click', () => { $('sheet').hidden = true; });
    $('sheetBody').querySelector('[data-sa-go]')!.addEventListener('click', () => {
      const before = h.embers;
      const got = salvageAll(h);
      this.save();
      $('sheet').hidden = true;
      this.openBag();
      this.emberGain(before, got.embers);
    });
  }

  /** Batch 10 step 9: the store shop (client/seal.ts), set by main.ts. Without one (the web build) nothing is on sale. */
  sealShop: SealShopView | null = null;

  /**
   * Batch 10 step 3 (free-part.md "What the player sees" 2): the sheet behind the Court's First Seal. Step 9 wires it to
   * the store shop: Break the Seal shows the store's price and buys; Restore asks the store. With no store answering,
   * Break the Seal reads "Not on sale yet" and does nothing, and Restore says there's no store yet.
   */
  openSeal(): void {
    openSheet(SEAL_NAME, sealSheetHtml(!!this.hero().sealBroken), 'seal');
    const body = $('sheetBody');
    $('sheet').dataset.seal = '1';
    body.querySelector<HTMLButtonElement>('[data-seal-no]')?.addEventListener('click', () => { $('sheet').hidden = true; });
    const draw = () => {
      if ($('sheet').hidden || $('sheet').dataset.seal !== '1') return;
      const btn = body.querySelector<HTMLButtonElement>('[data-seal-buy]');
      const b = sealButtonFor(this.sealShop);
      if (btn) { btn.textContent = b.label; btn.setAttribute('aria-disabled', String(!b.enabled)); }
      if (b.note) $('sealMsg').textContent = b.note;
      // Batch 10 fix 9c: a buy or restore that broke it turns the sheet into its "every door is open" view.
      const root = body.querySelector<HTMLElement>('.seal-sheet');
      if (root && this.hero().sealBroken) sealBrokenView(root);
    };
    draw();
    body.querySelector<HTMLButtonElement>('[data-seal-buy]')?.addEventListener('click', () => {
      const shop = this.sealShop;
      if (!shop || !shop.button().enabled) return;
      $('sealMsg').textContent = '';
      const run = shop.buy();
      draw();
      void run.then(draw);
    });
    body.querySelector<HTMLButtonElement>('[data-seal-restore]')?.addEventListener('click', () => {
      void this.sealRestore((t) => { $('sealMsg').textContent = t; }).then(draw);
    });
  }

  /** Restore purchases from the sheet or Settings: the store's answer, or "no store yet" when none answers. */
  private async sealRestore(say: (t: string) => void): Promise<void> {
    const shop = this.sealShop;
    if (!shop || shop.state === 'none') { say(SEAL_NO_STORE); return; }
    say(SEAL_WORDS.restoring);
    await shop.restore();
    say(shop.note);
  }

  /** Batch 10 step 3 (free-part.md 3): Settings' Seal box, only while the Seal stands. */
  private renderSealBox(): void {
    const box = $('sealBox');
    box.hidden = !sealStands();
    if (box.hidden) return;
    $('sealBoxBody').innerHTML = sealSettingsHtml(this.hero());
    $('sealBoxBody').querySelector<HTMLButtonElement>('[data-seal-open]')?.addEventListener('click', () => this.openSeal());
    $('sealBoxBody').querySelector<HTMLButtonElement>('[data-seal-restore]')?.addEventListener('click', () => {
      const msg = () => $('sealBoxBody').querySelector<HTMLElement>('.seal-msg');
      void this.sealRestore((t) => { const m = msg(); if (m) m.textContent = t; });
    });
  }

  /**
   * Settings > Start over: one row per class you have made, plus Reset all progress. Each opens a
   * confirm sheet that says what goes and what stays. The online account and leaderboard times stay
   * (Delete my account removes those).
   */
  private renderStartOver(): void {
    const root = $('startOver');
    const h = this.hero();
    const rows = charactersMade(h).filter((c) => c.level > 1 || c.runs > 0);
    root.innerHTML = (rows.length
      ? rows.map((c) => `<div class="so-row"><span class="so-name">${CLASSES[c.cls].name}<span class="muted"> · level ${c.level}</span></span><button class="sbtn danger" data-reset-cls="${c.cls}" data-sfx="open" aria-label="Reset ${CLASSES[c.cls].name}">Reset</button></div>`).join('')
      : '<div class="hint">No hero has progress to reset yet.</div>')
      + '<button class="sbtn danger so-all" data-reset-all data-sfx="open">Reset all progress</button>';
    root.querySelectorAll<HTMLButtonElement>('[data-reset-cls]').forEach((b) =>
      b.addEventListener('click', () => this.confirmReset(b.dataset.resetCls as ClassId)));
    root.querySelector<HTMLButtonElement>('[data-reset-all]')!.addEventListener('click', () => this.confirmReset(null));
  }

  /** The confirm step for a reset: one class (cls) or everything (null). */
  private confirmReset(cls: ClassId | null): void {
    const name = cls ? CLASSES[cls].name : '';
    const body = cls
      ? `<p>Your ${name} goes back to level 1 and starts with the first delve again. Its talents, gear, bags, Delver's Keys and records are erased.</p>`
        + `<p class="hint">Stays: your other heroes, the shared embers, your collection, titles and deeds, and your leaderboard times.</p>`
      : `<p>Every hero goes back to level 1 and the game starts again from the first delve. All gear, embers, keys, collection, titles and deeds are erased, here and in your cloud save.</p>`
        + `<p class="hint">Stays: your online account, your leaderboard times and your display settings. To remove those too, use Delete my account.</p>`;
    openSheet(cls ? `Reset ${name}?` : 'Reset all progress?', body
      + `<div class="sheet-acts"><button class="sbtn" data-rs-no data-sfx="back">Cancel</button><button class="sbtn danger rs-go" data-rs-go data-sfx="click">${cls ? `Reset ${name}` : 'Reset everything'}</button></div>`
      + '<div class="hint">This can\'t be undone.</div>', 'reset');
    $('sheetBody').querySelector('[data-rs-no]')!.addEventListener('click', () => { $('sheet').hidden = true; });
    $('sheetBody').querySelector('[data-rs-go]')!.addEventListener('click', () => {
      $('sheet').hidden = true;
      $('settings').hidden = true;
      if (!cls) { this.onResetAll(); return; }
      const h = this.hero();
      resetCharacter(h, cls);
      if ((h.cls ?? 'emberwright') === cls) this.tier = startTier(h);
      this.save();
      this.render();
    });
  }

  /** The purse counts up and a +N floats off it after a bulk salvage. */
  private emberGain(from: number, gain: number): void {
    if (gain <= 0) return;
    const el = $('bagEmbers');
    const pill = el.closest<HTMLElement>('.pill');
    const to = from + gain;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (pill) {
      pill.classList.remove('gain'); void pill.offsetWidth; pill.classList.add('gain');
      pill.querySelector('.pill-up')?.remove();
      const up = document.createElement('i');
      up.className = 'pill-up';
      up.setAttribute('aria-hidden', 'true');
      up.textContent = `+${gain}`;
      pill.appendChild(up);
      setTimeout(() => { pill.classList.remove('gain'); up.remove(); }, 1300);
    }
    if (reduce) { el.textContent = to.toLocaleString(); return; }
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = Math.round(from + gain * (1 - (1 - k) ** 3)).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = from.toLocaleString();
    requestAnimationFrame(step);
  }
}

/**
 * Batch 16 step 5zz: the shut hero chip's tip (before the hero page opens): the skills the hero's bar holds, in bar
 * order. Game data only.
 */
export function heroSkillsTip(h: HeroProfile): string {
  const cls = h.cls ?? 'emberwright';
  const extra = bonusSlots(h) ?? [];
  const rows = CLASSES[cls].abilities.filter((_, i) => slotOpen(i, h.level) || extra.includes(i)).map((a) => a.name);
  return `<b>${CLASSES[cls].name}'s skills</b><br>${rows.join(' · ')}<br><span class="tip-m">They sit on your bar in a delve.</span>`;
}
