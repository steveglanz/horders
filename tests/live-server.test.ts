import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

// 23 Dec 2026: the world boss card said "1165 heroes fighting". They were our own automated checks: a browser script that
// opens the built game without cutting the game server off signs up, saves and strikes the live world boss as a player.
// So every script that opens the game must route (stub or abort) the Supabase host.

function scripts(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === 'node_modules' ? [] : e.isDirectory() ? scripts(join(dir, e.name)) : /\.(cjs|mjs|js|ts)$/.test(e.name) ? [join(dir, e.name)] : []);
}

describe('no automated check plays on the live game server', () => {
  const opens = [...scripts('tools'), ...scripts('docs')].map((f) => ({ f, src: readFileSync(f, 'utf8') }))
    // Opens a page, and that page is the built game.
    .filter(({ src }) => /\.goto\(/.test(src) && /dist\b/.test(src));

  it('finds the scripts', () => expect(opens.length).toBeGreaterThan(200));

  it('each one cuts off or stubs Supabase', () => {
    const cuts = /\.route\(\s*(['"`/][^\n]*supabase|\(u\) => u\.hostname !== '127\.0\.0\.1'|['"`]\*\*\/\*['"`]|\/\^?https)/;
    expect(opens.filter(({ src }) => !cuts.test(src)).map(({ f }) => f)).toEqual([]);
  });
});
