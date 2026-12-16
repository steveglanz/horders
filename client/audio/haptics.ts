/**
 * Phone vibration for the moments you should feel: taking a big hit, a boss
 * winding up something deadly, Anvilfall picking you.
 *
 * Two ways out (batch 7 step 3):
 * - In the store app (Capacitor, iOS and Android) every pattern goes through the bundled
 *   @capacitor/haptics plugin as one impact or notification style (`nativeFor`), since iOS has
 *   no navigator.vibrate and the Taptic Engine only plays named styles.
 * - The web build keeps navigator.vibrate (Android browsers; iOS Safari has none, so there the
 *   toggle is hidden and nothing happens).
 * Same moments and the same throttle either way; nothing new buzzes.
 *
 * The mappings are pure so they can be tested; `Haptics` does the throttled call.
 */
import type { SimEvent } from '../../sim/world';
import type { CueContext } from './cues';
import type { ImpactStyle, NotificationType } from '@capacitor/haptics';
import { BUZZ_INTERRUPT, FEEL, FURY_FEEL } from '../feel';

/** A vibrate pattern: on, off, on... in milliseconds. */
export type Buzz = number[];

export const BUZZ = {
  // CP2 feel kit: the blows you take and the interrupt come from client/feel.ts (hits you land buzz from GameScene,
  // which knows how heavy each one is for your hero).
  hurt: FEEL.hurt.buzz!,
  hurtBig: FEEL.hurtBig.buzz!,
  telegraph: [30, 70, 30],
  targeted: [70, 50, 70, 50, 140],
  bossSpawn: [90, 60, 90],
  phase: [50, 40, 110],
  levelUp: [20, 40, 20],
  down: [160],
  interrupt: BUZZ_INTERRUPT,
} satisfies Record<string, Buzz>;

/** What a simulation event feels like, if anything. Only your own hero's hits buzz. */
export function buzzFor(ev: SimEvent, c: CueContext): Buzz | null {
  const mine = (hero?: number) => hero === undefined || hero === c.acting;
  switch (ev.type) {
    case 'playerHurt':
      if (!mine(ev.hero)) return null;
      return ev.amount >= 20 ? BUZZ.hurtBig : BUZZ.hurt;
    case 'castStart': return BUZZ.telegraph;
    case 'bossSpawn': return BUZZ.bossSpawn;
    case 'phase': return BUZZ.phase;
    case 'namedSpawn': return BUZZ.telegraph;
    case 'levelUp': return mine(ev.hero) ? BUZZ.levelUp : null;
    case 'interrupt': return BUZZ.interrupt;
    case 'slam':
    case 'glare': return BUZZ.hurtBig;
  }
  return null;
}

/**
 * What a pattern plays as on the native haptics engine. The values are the plugin's own enum
 * strings (ImpactStyle / NotificationType in @capacitor/haptics), kept as plain strings here so
 * the web build and the tests never load the plugin.
 */
export type NativeBuzz =
  | { kind: 'impact'; style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }
  | { kind: 'notification'; type: 'SUCCESS' | 'WARNING' | 'ERROR' };

const key = (p: Buzz) => p.join(',');
/** Patterns of more than one pulse that are good news or a blow, not a warning. */
const MULTI = new Map<string, NativeBuzz>([
  [key(BUZZ.levelUp), { kind: 'notification', type: 'SUCCESS' }],
  [key(BUZZ_INTERRUPT), { kind: 'notification', type: 'SUCCESS' }], // you landed the kick
  [key(FEEL.bossKill.buzz!), { kind: 'notification', type: 'SUCCESS' }],
  [key(FEEL.bigKill.buzz!), { kind: 'impact', style: 'HEAVY' }],
  [key(FURY_FEEL.crack.buzz), { kind: 'impact', style: 'HEAVY' }], // you cracked the boss
]);

/**
 * One pulse is a blow, sized by its length: your hits light (tap 8, crit 12 ms), a heavy hit of
 * yours or a blow you take medium (22-30 ms), a big blow you take heavy (45 ms), going down an
 * error (160 ms). Any other pattern of several pulses is a threat (a cast on you, a boss arriving,
 * a phase, a Fury): warning.
 */
export function nativeFor(p: Buzz): NativeBuzz {
  if (p.length === 1) {
    const ms = p[0];
    if (ms <= 15) return { kind: 'impact', style: 'LIGHT' };
    if (ms <= 30) return { kind: 'impact', style: 'MEDIUM' };
    if (ms <= 100) return { kind: 'impact', style: 'HEAVY' };
    return { kind: 'notification', type: 'ERROR' };
  }
  return MULTI.get(key(p)) ?? { kind: 'notification', type: 'WARNING' };
}

/** Plays one native style; the real one loads the plugin on first use (store app only). */
export type NativeSend = (b: NativeBuzz) => void;

/** True inside the Capacitor store app on a phone (not the web build, not tests). */
function isNativeApp(): boolean {
  const g = globalThis as { Capacitor?: { isNativePlatform?: () => boolean } };
  try {
    return g.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/** The plugin, loaded once on the first buzz so the web build never pulls it in up front. */
function pluginSend(): NativeSend {
  let plugin: Promise<typeof import('@capacitor/haptics')> | null = null;
  return (b) => {
    plugin ??= import('@capacitor/haptics');
    plugin
      .then(({ Haptics: H }) =>
        b.kind === 'impact'
          ? H.impact({ style: b.style as ImpactStyle })
          : H.notification({ type: b.type as NotificationType }),
      )
      .catch(() => {
        // A plugin call can fail while the app is backgrounded; the next buzz tries again.
      });
  };
}

/** Shortest gap between two buzzes, so a flurry of hits doesn't become one long drone. */
const GAP_MS = 140;

export class Haptics {
  /** The native plugin in the store app, else null (web: navigator.vibrate). */
  private readonly native: NativeSend | null;
  /** False on devices without vibration (iOS Safari, desktop); true in the store app on any phone. */
  readonly supported: boolean;
  enabled = true;
  private last = -1e9;
  /** Higher-priority patterns (longer) may cut in on a short one. */
  private lastLen = 0;

  /** `native` is for tests; left out, the store app uses the plugin and the web build doesn't. */
  constructor(native?: NativeSend | null) {
    this.native = native !== undefined ? native : isNativeApp() ? pluginSend() : null;
    this.supported = this.native !== null || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');
  }

  buzz(p: Buzz | null, now = performance.now()): void {
    if (!p || !this.enabled || !this.supported) return;
    const len = p.reduce((a, b) => a + b, 0);
    if (now - this.last < GAP_MS && len <= this.lastLen) return;
    this.last = now;
    this.lastLen = len;
    if (this.native) {
      this.native(nativeFor(p));
      return;
    }
    try {
      navigator.vibrate(p);
    } catch {
      // Some browsers throw before the first tap; the next buzz will try again.
    }
  }
}
