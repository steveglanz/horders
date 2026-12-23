import type { Player } from './world';

/**
 * The loss screen's "what hurt most" line (playtest: a new player's loss screen never said what killed them).
 * Reads the health this hero lost in the fight they fell in (Player.hurtBy, by foe name or hazard) and the last blow.
 * Returns '' when nothing was recorded (an older save's guest snapshot, or a loss with no hits).
 */
export function hurtRecap(p: Pick<Player, 'hurtBy' | 'hurtMoves' | 'lastHurtBy'>): string {
  // A boss's full title is long for a phone ("Smolderhusk, the Kiln Mother"): the name before the comma, as the end screen's own line.
  const by = Object.entries(p.hurtBy ?? {}).filter(([, v]) => v > 0).map(([n, v]) => [short(n), v] as const).sort((a, b) => b[1] - a[1]);
  const total = by.reduce((s, [, v]) => s + v, 0);
  if (!total) return '';
  const pct = (v: number) => `${Math.round((100 * v) / total)}%`;
  // Two causes at most, and a second one only when it took a real share (a phone line stays one or two lines).
  const top = by.slice(0, 2).filter(([, v], k) => k === 0 || v / total >= 0.15);
  // One cause took it all: "Hurt only by", no "(100%)". A name that already ends in a bracket ("Burnout (the fight ran too long)")
  // takes its share inside it, not a second bracket after it.
  // Batch 16 step 5zzzq (casual: "Cousin Fork (82%)" doesn't say which attack): the top cause names its worst one too.
  const cause = Object.keys(p.hurtBy ?? {}).find((n) => short(n) === top[0][0]) ?? '', worst = worstMove(p, cause);
  const share = (n: string, v: number, k: number) => {
    const in_ = [top.length === 1 && v === total ? '' : pct(v), k === 0 && worst ? `worst: ${worst}` : ''].filter(Boolean).join(', ');
    return !in_ ? n : n.endsWith(')') ? `${n.slice(0, -1)}, ${in_})` : `${n} (${in_})`;
  };
  const most = top.map(([n, v], k) => share(n, v, k)).join(' and ');
  const lastBy = p.lastHurtBy ? short(p.lastHurtBy) : '';
  const last = lastBy && lastBy !== top[0][0] ? ` Last blow: ${lastBy}.` : '';
  const sole = top.length === 1 && top[0][1] === total;
  return `Hurt ${sole ? 'only' : 'most'} by ${most}.${last}`;
}

/** The named attack that took the most of what `cause` took, or '' if its unnamed hits (swings) took more than any one. */
export function worstMove(p: Pick<Player, 'hurtBy' | 'hurtMoves'>, cause: string): string {
  const moves = Object.entries(p.hurtMoves?.[cause] ?? {}).sort((a, b) => b[1] - a[1]);
  if (!moves.length) return '';
  const plain = (p.hurtBy?.[cause] ?? 0) - moves.reduce((s, [, v]) => s + v, 0);
  return moves[0][1] >= plain ? moves[0][0] : '';
}

const short = (n: string) => n.split(',')[0].replace(/^The /, 'the ');
