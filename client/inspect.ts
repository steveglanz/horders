/**
 * Top ten step 16, "Look at your party" (docs/design/eternal-hero.md, roadmap.md): in co-op, tap a party hero in the
 * lobby or on the end screen to see their class, gear score, worn gear (Treasures marked) and this run's Sparks.
 * Bots too. Read-only: no trade, no chat, no buttons but Close.
 *
 * Lobby cards come from other players (HeroCard over the network), so every field is checked or escaped here before
 * it is drawn; nothing from a peer reaches innerHTML raw.
 */
import { CLASSES } from '../sim/content/classes';
import type { ClassId } from '../sim/content/emberwright';
import { Item, RARITY, SLOTS, Slot, TREASURES, TREASURE_MAX_RANK } from '../sim/content/items';
import { BOT_BADGE, CLASS_ICON } from './icons';
import { gridSvg, pix } from './pixicons';
import { pieceKey } from './weaponpix';
import { ICONS as PIECES, IPAL } from './winflow';
import { roleOf } from './net/lobby';

/** One Spark as the sheet shows it (the Hud resolves names and branch colours). */
export interface InspectSpark { name: string; n: number; maxRank: number; color: string }

export interface InspectHero {
  name: string;
  cls: ClassId;
  level: number;
  gear: readonly unknown[];
  stance?: string;
  bot?: boolean;
  you?: boolean;
  /** This run's Sparks; undefined before a delve (the lobby), when the sheet says they come in the delve. */
  sparks?: InspectSpark[];
}

const SLOT_LABEL: Record<Slot, string> = { weapon: 'Weapon', head: 'Head', chest: 'Chest', hands: 'Hands', ring: 'Ring', trinket: 'Amulet' };

export function esc(t: string): string {
  return t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const own = (o: object, k: unknown): boolean => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

/** A worn piece reduced to what the sheet draws, or undefined when it isn't a real item (a peer's card can be anything). */
export function cleanPiece(x: unknown): { slot: Slot; rarity: Item['rarity']; ilvl: number; name: string; treasure?: string; rank: number } | undefined {
  const it = x as Partial<Item> | null;
  if (!it || typeof it !== 'object') return undefined;
  if (!SLOTS.includes(it.slot as Slot) || !own(RARITY, it.rarity)) return undefined;
  const ilvl = typeof it.ilvl === 'number' && Number.isFinite(it.ilvl) ? Math.max(0, Math.min(9999, Math.round(it.ilvl))) : 0;
  const name = typeof it.name === 'string' ? it.name.slice(0, 48) : '';
  const treasure = own(TREASURES, it.treasure) ? (it.treasure as string) : undefined;
  const rank = typeof it.rank === 'number' && Number.isFinite(it.rank) ? Math.max(1, Math.min(TREASURE_MAX_RANK, Math.floor(it.rank))) : 1;
  return { slot: it.slot as Slot, rarity: it.rarity as Item['rarity'], ilvl, name, treasure, rank };
}

/** Gear score as the hub counts it (sim/hero.ts gearScore): the average item level of worn pieces. */
export function pieceScore(pieces: { ilvl: number }[]): number {
  return pieces.length ? Math.round((pieces.reduce((a, p) => a + p.ilvl, 0) / pieces.length) * 10) / 10 : 0;
}

/** One decimal, as the hub shows it (sim/hero.ts gearText). */
function pieceText(n: number): string {
  return n ? n.toFixed(1) : '0';
}

/** The sheet's body. */
export function inspectHtml(h: InspectHero): string {
  const cls: ClassId = own(CLASSES, h.cls) ? h.cls : 'emberwright';
  const ic = CLASS_ICON[cls];
  const role = roleOf(CLASSES[cls].role, typeof h.stance === 'string' ? h.stance : undefined);
  const roleName = role === 'tank' ? 'Tank' : role === 'healer' ? 'Healer' : 'Damage';
  const level = Math.max(1, Math.min(999, Math.floor(Number(h.level) || 1)));
  const pieces = (Array.isArray(h.gear) ? h.gear : []).map(cleanPiece).filter((p): p is NonNullable<typeof p> => !!p);
  const bySlot = new Map<Slot, (typeof pieces)[number]>();
  for (const p of pieces) if (!bySlot.has(p.slot)) bySlot.set(p.slot, p);
  const worn = [...bySlot.values()];
  const treasures = worn.filter((p) => p.treasure).length;
  const head = `<div class="ins-top" style="--gc:${ic.color}"><span class="gtile">${pix(ic.px, 24)}${h.bot ? `<span class="pfbot" aria-label="Bot">${pix(BOT_BADGE, 8)}</span>` : ''}</span>`
    + `<span class="ins-who"><b>${esc(CLASSES[cls].name)}</b><i>${h.sparks === undefined ? 'Level' : 'Run level'} ${level} · ${roleName}${h.bot ? ' · Bot' : ''}</i></span>`
    + `<span class="ins-gs"><b>${pieceText(pieceScore(worn))}</b><i>Gear score</i></span></div>`;
  const rows = SLOTS.map((s) => {
    const p = bySlot.get(s);
    const pic = `<span class="it-pic" aria-hidden="true">${gridSvg(PIECES[pieceKey(s, p?.name)], 32, IPAL, false)}</span>`;
    if (!p) return `<div class="ins-row empty">${pic}<span class="ins-slot">${SLOT_LABEL[s]}</span><span class="ins-nm">Nothing worn</span></div>`;
    const c = RARITY[p.rarity].color;
    const t = p.treasure ? `<em class="ins-tre">Treasure · rank ${p.rank}</em>` : '';
    return `<div class="ins-row" style="--rc:${c}">${pic}<span class="ins-slot">${SLOT_LABEL[s]}</span><span class="ins-nm">${esc(p.name) || RARITY[p.rarity].name}${t}</span><span class="ins-il">${p.ilvl}</span></div>`;
  }).join('');
  const gear = `<div class="sec-h"><span>Gear</span><span class="muted">${worn.length}/${SLOTS.length} worn${treasures ? ` · ${treasures} ${treasures === 1 ? 'Treasure' : 'Treasures'}` : ''}</span></div><div class="ins-gear">${rows}</div>`;
  const sparks = h.sparks === undefined
    ? `<div class="sec-h"><span>Sparks</span></div><p class="muted ins-note">Sparks are picked in the delve.</p>`
    : `<div class="sec-h"><span>Sparks this delve</span><span class="muted">${h.sparks.length}</span></div>`
      + (h.sparks.length
        ? `<div class="ins-sparks">${h.sparks.map((s) => `<span class="chip" style="--branch:${s.color}">${esc(s.name)}${s.maxRank >= 99 ? ` x${s.n}` : s.maxRank > 1 ? ` ${s.n}` : ''}</span>`).join('')}</div>`
        : `<p class="muted ins-note">No Sparks yet.</p>`);
  const note = h.bot ? '<p class="muted ins-note">A bot ally: it picks its own Sparks.</p>' : '';
  return `<div class="inspect">${head}${gear}${sparks}${note}</div>`;
}

/** Opens the shared bottom sheet (index.html #sheet) on a party hero. View-only. */
export function openInspect(h: InspectHero): void {
  const title = document.getElementById('sheetTitle');
  const body = document.getElementById('sheetBody');
  const sheet = document.getElementById('sheet');
  if (!title || !body || !sheet) return;
  title.textContent = (h.name || 'Hero').slice(0, 40) + (h.you ? ' (you)' : '');
  body.innerHTML = inspectHtml(h);
  delete sheet.dataset.prep;
  delete sheet.dataset.leave;
  delete sheet.dataset.seal;
  sheet.dataset.hand = 'hero';
  sheet.hidden = false;
}
