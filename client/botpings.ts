/**
 * Bot pings (top ten step 12 part 2, docs/design/botfill.md): a small icon over a Fill with bots ally when it taunts,
 * heals someone, interrupts a cast, or is low on health, so you can read what your stand-ins are doing without words.
 *
 * Client only. It reads what the sim already keeps: a taunt is a threat table newly forced onto the bot
 * (sim/threat.ts taunt), a heal is the bot's Player.healsGiven going up (World.healAllies), an interrupt is its
 * Player.interrupts going up, and low health is under BOT_PING.low of its max. The 2D look draws each ping from the
 * textures made by pingTexture (client/textures.ts), the 3D look draws it on its overlay canvas (GameScene drawLabels3d).
 */
import { isBotAlly } from './icons';

export type PingKind = 'taunt' | 'heal' | 'kick' | 'low';

/** Each ping's colour and glyph (24 x 24, stroked like icons.ts glyphs). */
export const PING_ICON: Record<PingKind, { color: string; d: string }> = {
  // A shield with a shout on it: the boss (or pack) is on me now.
  taunt: { color: '#ffb35c', d: 'M12 3 5 6v5.5c0 4 3 7 7 9 4-2 7-5 7-9V6Z M12 8.5v4.5 M12 16.5v.01' },
  // A plus with two rays: mending someone.
  heal: { color: '#7dffa0', d: 'M12 6v12 M6 12h12 M5 5l1.6 1.6 M19 5l-1.6 1.6' },
  // The Spellsnuffer mark (icons.ts 'interrupts:2'): a rune ring split by a strike.
  kick: { color: '#8fd8ff', d: 'M17.7 5.8A8 8 0 1 0 19.8 14.5 M14 2.5 10.5 11h4l-3.5 9' },
  // A cracked heart: I'm about to go down.
  low: { color: '#ff5a4a', d: 'M12 20s-7.5-4.6-7.5-10A4 4 0 0 1 12 7.6 4 4 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z M12 7.6 10.6 11l2.4 2-1.6 3.4' },
};

export const BOT_PING = {
  /** Seconds a ping shows (it pops in, holds, then fades). */
  life: 1.4,
  /** A bot's low-health mark shows under this share of its max health (alive only). */
  low: 0.3,
  /** Seconds before the same bot can show the same ping again (heals and Charge taunts come often). */
  again: { taunt: 4, heal: 5, kick: 0, low: 0 } as Record<PingKind, number>,
  /** Which ping wins when two land together. */
  rank: { kick: 3, taunt: 2, heal: 1, low: 0 } as Record<PingKind, number>,
};

/** What pings read from a World (kept narrow so tests can pass a plain object). */
export interface PingWorld {
  fillBots: number;
  heroes: readonly { id: string }[];
  threat: readonly { forced: string | null; forcedT: number }[];
  heroData(k: number): { player: { hp: number; maxHp: number; interrupts?: number; healsGiven?: number } };
}

/** One ping to draw this frame: over hero `hero`, `t` 0..1 through its life (low health has t = -1, it pulses). */
export interface Ping { hero: number; kind: PingKind; t: number }

export class BotPings {
  private kicks = new Map<number, number>();
  private heals = new Map<number, number>();
  private forcedT: number[] = [];
  private shown = new Map<number, { kind: PingKind; at: number }>();
  private last = new Map<string, number>();

  /** Read the World at time `now` (seconds) and return the pings to draw. */
  update(w: PingWorld, now: number): Ping[] {
    const fresh = new Map<number, PingKind>();
    const offer = (k: number, kind: PingKind) => {
      const key = `${k}:${kind}`;
      if (now - (this.last.get(key) ?? -1e9) < BOT_PING.again[kind]) return;
      const had = fresh.get(k);
      if (had && BOT_PING.rank[had] >= BOT_PING.rank[kind]) return;
      fresh.set(k, kind);
    };
    const bots: number[] = [];
    for (let k = 0; k < w.heroes.length; k++) if (isBotAlly(w, k)) bots.push(k);
    if (!bots.length) return [];
    for (const k of bots) {
      const p = w.heroData(k).player;
      const kicks = p.interrupts ?? 0, heals = p.healsGiven ?? 0;
      if (this.kicks.has(k) && kicks > this.kicks.get(k)!) offer(k, 'kick');
      if (this.heals.has(k) && heals > this.heals.get(k)!) offer(k, 'heal');
      this.kicks.set(k, kicks);
      this.heals.set(k, heals);
    }
    // A taunt sets forced and resets forcedT to its full time, so a table whose forcedT went up was just taunted.
    for (let i = 0; i < w.threat.length; i++) {
      const t = w.threat[i];
      const was = this.forcedT[i] ?? 0;
      this.forcedT[i] = t.forced ? t.forcedT : 0;
      if (!t.forced || t.forcedT <= was + 1e-6) continue;
      const k = w.heroes.findIndex((h) => h.id === t.forced);
      if (k >= 0 && isBotAlly(w, k)) offer(k, 'taunt');
    }
    this.forcedT.length = w.threat.length;
    for (const [k, kind] of fresh) {
      const cur = this.shown.get(k);
      // A ping still young isn't cut off by a lesser one.
      if (cur && now - cur.at < BOT_PING.life * 0.5 && BOT_PING.rank[cur.kind] > BOT_PING.rank[kind]) continue;
      this.shown.set(k, { kind, at: now });
      this.last.set(`${k}:${kind}`, now);
    }
    const out: Ping[] = [];
    for (const k of bots) {
      const p = w.heroData(k).player;
      if (p.hp <= 0) { this.shown.delete(k); continue; }
      const cur = this.shown.get(k);
      if (cur && now - cur.at < BOT_PING.life) out.push({ hero: k, kind: cur.kind, t: (now - cur.at) / BOT_PING.life });
      else if (p.hp < p.maxHp * BOT_PING.low) out.push({ hero: k, kind: 'low', t: -1 });
    }
    return out;
  }
}

/** Scale and alpha for a ping at `t` (see Ping), `now` in seconds for the low-health pulse. */
export function pingLook(t: number, now: number): { scale: number; alpha: number } {
  if (t < 0) return { scale: 1, alpha: 0.7 + 0.3 * Math.sin(now * 6) };
  const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.55 : t < 0.25 ? 1.15 - ((t - 0.15) / 0.1) * 0.15 : 1;
  return { scale: pop, alpha: t > 0.75 ? (1 - t) / 0.25 : 1 };
}

/**
 * Draws a ping badge centred on (0, 0), `size` px across: a dark disc, a ring and the glyph in the ping's colour.
 * Used for the 2D textures and straight onto the 3D overlay.
 */
export function drawPing(ctx: CanvasRenderingContext2D, kind: PingKind, size: number): void {
  const ic = PING_ICON[kind];
  const r = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - size * 0.04, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12,8,6,0.82)';
  ctx.fill();
  ctx.lineWidth = size * 0.07;
  ctx.strokeStyle = ic.color;
  ctx.stroke();
  const g = (size * 0.62) / 24;
  ctx.translate(-12 * g, -12 * g);
  ctx.scale(g, g);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ic.color;
  ctx.lineWidth = 2.6;
  ctx.stroke(new Path2D(ic.d));
  ctx.restore();
}
