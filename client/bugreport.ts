/**
 * Batch 11 step 7 (roadmap "Store builds, and checks that stay green"): a closed tester can tell us their build and
 * hand over a bug report. Settings > About shows the build; "Copy bug report" puts one plain block on the clipboard.
 * Nothing is sent anywhere: the tester pastes it to whoever sent them the game (there is no contact address yet; that
 * is Steve's). The block holds no personal data beyond a link code, and only one the player made this session.
 */

import { DUNGEONS, type DungeonId } from '../sim/content/dungeon';
import { BUILD_ID } from './resume';
import type { LastDelve, RecentError } from './telemetry';

declare const __HORDERS_VERSION__: string | undefined;
declare const __HORDERS_COMMIT__: string | undefined;
/** package.json's version (vite.config.ts). */
export const VERSION = typeof __HORDERS_VERSION__ === 'string' ? __HORDERS_VERSION__ : 'dev';
/** The commit this build came from, 7 characters, or 'dev' (vite.config.ts commitShort). */
export const COMMIT = typeof __HORDERS_COMMIT__ === 'string' ? __HORDERS_COMMIT__ : 'dev';

/** The words on screen (listed in the PR for Steve's veto). */
export const BUG_WORDS = {
  head: 'About',
  button: 'Copy bug report',
  hint: 'Paste it to whoever sent you the game.',
  copied: 'Copied. Paste it to whoever sent you the game.',
  manual: "Couldn't copy by itself. Select the text below and copy it.",
} as const;

export interface BuildInfo {
  version: string;
  commit: string;
  build: string;
  platform: 'web' | 'ios' | 'android';
  /** The store app's own build number (App.getInfo().build), when there is one. */
  appBuild?: string;
}

/** The About row's line, for example "Horders 0.1.0 (a1b2c3d), web" or "Horders 0.1.0 build 12 (a1b2c3d), Android". */
export function buildLine(b: BuildInfo): string {
  const where = b.platform === 'ios' ? 'iPhone app' : b.platform === 'android' ? 'Android app' : 'web';
  return `Horders ${b.version}${b.appBuild ? ` build ${b.appBuild}` : ''} (${b.commit}), ${where}`;
}

/**
 * Device and OS from the user agent, short: "iPhone, iOS 17.2", "Android 14, Pixel 7", "Windows, Chrome 120".
 * Only the model the browser itself names; nothing else from the user agent goes in the report.
 */
export function deviceOf(ua: string): string {
  const ios = /\((iPhone|iPad|iPod)[^)]*OS (\d+)[._](\d+)/.exec(ua);
  if (ios) return `${ios[1]}, iOS ${ios[2]}.${ios[3]}`;
  const and = /Android (\d+(?:\.\d+)?)(?:; ([^;)]+?))?(?: Build\/[^;)]*)?[;)]/.exec(ua);
  const browser = ([['Edge', /Edg\/(\d+)/], ['Firefox', /Firefox\/(\d+)/], ['Chrome', /Chrome\/(\d+)/], ['Safari', /Version\/(\d+)/]] as const)
    .map(([n, re]) => [n, re.exec(ua)?.[1]] as const).find(([, v]) => v);
  const bpart = browser ? `, ${browser[0]} ${browser[1]}` : '';
  if (and) {
    const model = and[2] && and[2].trim() !== 'K' && !/^wv$/.test(and[2].trim()) ? `, ${and[2].trim()}` : '';
    return `Android ${and[1]}${model}${bpart}`;
  }
  if (/Macintosh|Mac OS X/.test(ua)) return `Mac${bpart}`;
  if (/Windows/.test(ua)) return `Windows${bpart}`;
  if (/CrOS/.test(ua)) return `ChromeOS${bpart}`;
  if (/Linux/.test(ua)) return `Linux${bpart}`;
  return 'Unknown device';
}

export interface ReportInput {
  build: BuildInfo;
  userAgent: string;
  screen: { w: number; h: number; dpr: number };
  /** The link code on screen in Settings this session, if the player made one; otherwise none is included. */
  linkCode: string | null;
  lastDelve: LastDelve | null;
  errors: RecentError[];
  now: number;
}

const placeName = (d: string): string => (DUNGEONS as Record<string, { name: string } | undefined>)[d as DungeonId]?.name ?? d;
const hhmm = (t: number, now: number): string => {
  const mins = Math.max(0, Math.round((now - t) / 60000));
  return mins < 60 ? `${mins} min ago` : mins < 48 * 60 ? `${Math.round(mins / 60)} h ago` : `${Math.round(mins / 1440)} days ago`;
};

/** The block "Copy bug report" puts on the clipboard. Plain text, one fact a line. */
export function bugReport(r: ReportInput): string {
  const d = r.lastDelve;
  const lines = [
    'Horders bug report',
    `Build: ${buildLine(r.build)} · ${r.build.build}`,
    `Device: ${deviceOf(r.userAgent)}`,
    `Screen: ${Math.round(r.screen.w)}x${Math.round(r.screen.h)} at ${Math.round(r.screen.dpr * 100) / 100}x`,
    `Link code: ${r.linkCode || 'none'}`,
    `Last delve: ${d ? `${placeName(d.dungeon)}, tier ${d.tier}${d.mode !== 'delve' ? ` (${d.mode})` : ''}, ${hhmm(d.at, r.now)}` : 'none yet'}`,
    `Last errors: ${r.errors.length ? '' : 'none'}`,
    ...r.errors.slice(-5).map((e) => `- ${e.k} in ${e.p === 'hub' ? 'town' : placeName(e.p)}, ${hhmm(e.at, r.now)}: ${e.m}${e.f ? ` (${e.f})` : ''}`),
    'What happened:',
    '',
  ];
  return lines.join('\n');
}

/** This build, now. */
export function buildInfo(platform: BuildInfo['platform'], appBuild?: string): BuildInfo {
  return { version: VERSION, commit: COMMIT, build: BUILD_ID, platform, ...(appBuild ? { appBuild } : {}) };
}

/** Puts text on the clipboard: the async API first, then the old select-and-copy. false when neither worked. */
export async function copyText(text: string, doc: Document = document): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the old way (some WebViews refuse the async API).
  }
  try {
    const ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    doc.body.append(ta);
    ta.select();
    const ok = doc.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
