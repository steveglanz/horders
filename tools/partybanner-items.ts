// Every banner a party on a phone can meet, for tools/partybanner17s11b.cjs, as JSON:
// each fight's banner (client/GameScene.ts encounterStart), and every hud.banner / hud.warn call there written with plain
// words (a "${...}" is mostly an ability's name, so it reads as a long one, "Cooling Shell").
import { readFileSync } from 'node:fs';
import { ENCOUNTERS, type EncounterId } from '../sim/content/dungeon';
import { BOSS_BRIEFS, SHORT_TIP, SHORT_TITLE } from '../client/shorttips';

type Item = { kind: 'banner' | 'warn'; title: string; sub: string; short?: string; shortTitle?: string; oneLine?: boolean };
const items: Item[] = [];
const fight = (id: EncounterId, tip: string): void => { items.push({ kind: 'banner', title: ENCOUNTERS[id].name, sub: tip, short: SHORT_TIP[tip], shortTitle: SHORT_TITLE[id], oneLine: true }); };
for (const id of Object.keys(ENCOUNTERS) as EncounterId[]) fight(id, ENCOUNTERS[id].tip);
for (const b of BOSS_BRIEFS) fight(b.boss, b.tip);
// The tester's second one: a met fight's banner, a named foe's trick.
items.push({ kind: 'banner', title: 'Trick: Ringing', sub: 'Stay behind your tank.', oneLine: true });

const src = readFileSync(new URL('../client/GameScene.ts', import.meta.url), 'utf8');
const str = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\`[^\`]*\`)`;
const plain = (q: string): string => q.slice(1, -1).replace(/\\(.)/g, '$1').replace(/\$\{bossHim[^}]*\}/g, 'him').replace(/\$\{BOSS_FURY[^}]*\}/g, '5').replace(/\$\{(his|furyName)\}/g, 'her Fury').replace(/\$\{[^}]*\}/g, 'Cooling Shell');
for (const m of src.matchAll(new RegExp(String.raw`hud\.(banner|warn)\(${str}, ${str}\)`, 'g'))) items.push({ kind: m[1] as Item['kind'], title: plain(m[2]), sub: plain(m[3]) });

const seen = new Set<string>();
console.log(JSON.stringify(items.filter((q) => { const k = `${q.kind}|${q.title}|${q.sub}`; return !seen.has(k) && !!seen.add(k); })));
