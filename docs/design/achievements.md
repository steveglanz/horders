# P6: achievements (21 Nov 2026)

**Problem.** Titles show over a hero in co-op (engineering's P6 work), but only weekly quests, the season track and the collection book give them. Nothing recognises what a player has *done*: beating each boss, the raid, a deep key, every class.

**Design.** Sixteen achievements (deed titles with banned "-breaker"/"-bane" renamed 30 Nov, TITLE_RENAMES in sim/hero.ts; raid titles: Flue-Sweep was Sealbreaker, Rivet-Picker was Platebreaker, the Crawproof was Crawbreaker) (fifteen at launch, plus Pressproof), shared by every class like titles and the book. Each one pays its title once, plus embers to the class playing. All the numbers are in `sim/content/achievements.ts`.

| Achievement | What to do | Title | Embers |
|---|---|---|---|
| Kiln-Opener (was Kiln-Breaker) | Beat the Kiln Mother | Kiln-Opener | 40 |
| Floodwalker | Beat Maelra in the Drowned Foundry | Floodwalker | 40 |
| Seldom Seen (was Lightproof) | Beat the Lensmother in the Glarewell | Seldom Seen | 40 |
| Still Warm (was Winterproof) | Beat Nhevra in the Coldmarrow | Still Warm | 40 |
| High and Dry (was Ebbproof) | Beat Hessa of the Ebb in the Wrackline | High and Dry | 40 |
| Slightly Dented (was Hammerproof) | Beat Ondrel in the Hammerdeep | Slightly Dented | 40 |
| Twice-Burned | Beat Ysmeret in the Ashvents | Twice-Burned | 40 |
| Unstamped (was Pressproof) | Beat Oskel in the Pressworks | Unstamped | 40 |
| Slag-Skimmer (was Slagbane) | Beat Grandmother Slag in the Crucible | Slag-Skimmer | 100 |
| Many Hands | Win a delve with every class | the Many-Handed | 100 |
| Quencher | Interrupt 100 casts | the Quencher | 40 |
| Spellsnuffer | Interrupt 1,000 casts | Spellsnuffer | 100 |
| Name-Taker (was Namebreaker) | Fell 25 named foes | Name-Taker | 40 |
| Board Regular (was Bountysworn, renamed CP6: "-sworn" banned) | Win 10 Quick Delves | Board Regular | 40 |
| Keybearer | Beat a level 5 Delver's Key | the Keybearer | 40 |
| Lock-Turner (was Lockbreaker) | Beat a level 10 Delver's Key | the Lock-Turner | 100 |

All sixteen together pay 880 embers (840 before Pressproof) over a long time. That is a little under the collection book's 1,120, so it doesn't move the Forge targets in economy.md.

**Names (checked 21 Nov 2026).** Steve's rule is no names from WoW or Azeroth Survivors.
- **WoW:** each of the 14 titles was checked against Wowpedia's full title list (the Title page's wikitext, through the fandom API) and with web searches. None is a WoW title. Two were renamed anyway:
  - "Frostborn" became "the Winterproof", because the Frostborn are WoW's frost dwarves (warcraft.wiki.gg/wiki/The_Frostborn).
  - "Castbreaker" became "Spellsnuffer", because Castbreaker is the name of a WoW addon on CurseForge.
  - "the Rekindler" was considered and dropped, because Rekindle is a WoW spell.
- **Azeroth Survivors:** wowsurvivors.com shows no achievements or titles, and searches found none.
- Close WoW titles that don't match: the Stormbreaker, the Flamebreaker, Ironbane, Gnomebane and the Lightbringer.
- warcraft.wiki.gg blocks automated fetches, so Wowpedia was the list used.

**Batch 18 step 6 (23 Dec 2026): six titles were one "-proof" formula.** Each new one says what that fight left you as: Seldom Seen (hid from the Glass Heir's glare), Still Warm (the Banked Queen), High and Dry (Aunt Ebb), Slightly Dented (the Iron Uncle), Unstamped (Cousin Stamp), Spat Out (was Crawproof; Uncle Glut). Ids stay, and TITLE_RENAMES changes old saves on load. Web searches on the WoW wikis and Wowhead found none of them as a title; "High and Dry" is a common phrase. Open to Steve's veto.

**How it works.**
- `hero.deeds` sums every run in `applyRun`:
  - wins per dungeon, for any victory (a delve, a bounty or a key run)
  - which classes have won
  - interrupts and named kills, from wins and losses alike
  - bounty wins
- `hero.achieved` lists the achievements already paid.
- The key achievements read the best key beaten in any dungeon, by any class.
- **Old saves:** a save from before this gets credit for what it already records. Every class with a win counts toward Many Hands, and any win means the Kiln was beaten, because the Kiln is the only tier 1 dungeon. This is read before the current run counts, so nothing is counted twice.
- **Hub:** an Achievements button sits under Collection on the hero card. Its sheet shows each achievement's progress, title and embers. Earned titles are worn from the Season sheet, as before.
- **End screen:** a note for each achievement the run completed.

**Later:** skill deeds that need new run tracking, such as winning at tier 6 or higher without dropping below half health. Those would need a `lowHp` field on the run summary.

Screenshots: since CP6 the list is the Journal's Deeds page (docs/design/journal.md); `node tools/journalshots.cjs <outDir>` after a build.
