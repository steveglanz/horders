# Horders store listing draft (1.0, M9)

Draft only, written 27 Nov 2026, refreshed 15 Dec 2026 (roadmap batch 4 step 7: the store kit) and re-read against the game on 16 Dec 2026 (batch 7 step 8: what changed and why is in section 7). Last re-read 25 Dec 2026 (section 9). The kit
is this file (name, text, AI disclosure), [privacy-answers.md](privacy-answers.md) (Apple App Privacy,
Google Data safety, the iOS privacy manifest), [age-rating.md](age-rating.md) and
[screenshots.md](screenshots.md). Nothing has been uploaded or entered anywhere. No store account exists yet (M10, Steve). Everything here is
pasted into App Store Connect and the Play Console when the accounts are opened. Facts about what
the game stores come from `client/cloud.ts`, `client/net/party.ts` and the privacy page
(`client/public/privacy.html`, PR #866).

Field limits, read 27 Nov 2026:
- Apple: name 2-30 characters and subtitle 30 ([App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/)); promotional text 170, description 4000 (no HTML), keywords 100 bytes ([Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/)).
- Google Play: app name 30, short description 80, full description 4,000 ([Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)).

## 1. Name check

Searched 27 Nov 2026 (web search of apps.apple.com, play.google.com, Steam and itch.io, then
each hit opened):

| Where | What came up | Clash? |
| --- | --- | --- |
| Google Play | [HORDERS](https://play.google.com/store/apps/details?id=hawkinscookerslimited.android.orders&hl=en_US&gl=US) by Hawkins Cookers Ltd: a Business app for its own sales staff to place dealer orders, 1K+ downloads, updated 8 Sep 2026 | Same word, different category (Business, not Games). Play does not block duplicate names, but a search for "Horders" will show both, so use a longer listing title (below) |
| App Store | No app titled "Horders". Nearby game titles: Horde.io, Heroes vs Hordes, Hold the Horde, Against the Horde | No exact match |
| itch.io | [-Project- H.O.R.D.E.R.S](https://doogan-inc-studios.itch.io/horders/community) by Doogan Inc Studios: an early devlog for a space ship game, URL slug `horders` | Not a store app; an acronym title. Low risk |
| Steam | Nothing named Horders (closest: Hordelord, an arena shooter) | No |
| WoW | "Horde" is one of the two WoW factions ([warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/The_Horde)). "Horders" is a different word, and WoW has no place, character or item called Horders that the search found | The game name never says Horde, Warcraft or WoW, and the listing text below doesn't either. Keep WoW, Warcraft and other games' names out of the keywords too |

This is a search, not a trademark clearance. A registered-trademark search (USPTO, EUIPO) is
a Steve step before paying for accounts, if he wants one.

**Listing title (both stores, 30 max): `Horders: Dungeon Delve RPG`** (26 characters). The plain
"Horders" stays the in-game name; the store title adds the genre so it doesn't sit next to an
order-entry app with nothing to tell them apart.

## 2. App Store text

**Subtitle** (30 max): `Raid bosses in quick runs` (25)

**Promotional text** (170 max):
> Delve room to room, beat the boss, grab the loot. Five classes, five solo dungeons, group dungeons and four raids, all in runs of a few minutes. Free to start, no ads.

(167)

**Keywords** (100 bytes, comma separated, no spaces, no words already in the title):
`roguelite,raid,boss,co-op,loot,mmo,hero,arpg,fantasy,talent,offline,party,tank,healer,action`
(92 bytes)

**Description**: use the shared description in section 4.

## 3. Google Play text

**Short description** (80 max): `Quick dungeon runs, real boss fights and loot. Play solo or with friends.` (73)

**Full description**: section 4, plus one line at its end for Play only, once the purchase exists: `The unlock can't be shared through Google Play Family Library.` (Google: "You can't share in-app purchases and apps downloaded at no charge with your family members", [Family Library](https://support.google.com/googleplay/answer/7007852?hl=en); free-part.md.)

## 4. Shared full description (both stores, under 4,000)

> Horders is a pocket-sized dungeon crawler built for phones. The Furnace Court took the fire, and the last town above is cold. Pick a hero, go down room by room, break the clay things in your way and take on a boss of the Court who fights back with real mechanics. A run takes a few minutes, and every one pays out loot.
>
> FIVE CLASSES
> Bulwark, the shield tank who holds the boss. Lumen, the healer who keeps the party standing. Emberwright, the fire caster. Cutwick, the fast blade. Slagbinder, the cannon gunner. Each unlocks new abilities as you level, and each has its own talent tree to shape how it plays.
>
> BOSSES THAT ASK SOMETHING OF YOU
> Bosses telegraph their big hits, and each one has something to say about you. Roll out of the red, hide behind a pillar from the Glare, interrupt the cast that would mend them, keep your coal bright for the Long Night. Learn the fight, then beat it on a higher tier.
>
> SOLO, GROUP AND RAID
> Five solo dungeons, three group dungeons and four raids. Play with friends in co-op, or fill an empty seat with a bot that plays its role. Tanks hold, healers heal, everyone else stays out of the fire.
>
> LOOT AND PROGRESS
> Gear drops from Common to Mythic, and the rare ones really are rare. Every place hides its own named Treasures, 43 in all, each one bending a rule of a fight, and your Journal keeps the ones you've found. Climb fifteen difficulty tiers, then push the Delver's Keys as far as you can. From tier 3, every tier adds a rule and Omens twist the fight, a daily Quick Delve on the Notice Board races the clock, a Weekly Cache fills with your wins, and every delve you finish strikes the world boss, with an Epic for those who hurt it enough.
>
> MADE FOR PHONES
> Drag anywhere to move and tap Roll to dodge. Your hero attacks on their own, and you choose when to use your abilities. The screen stays clear, a run fits in a short break, and solo runs play offline.
>
> FAIR AND PRIVATE
> Free to start, with no ads. The five solo dungeons up to tier 6, two classes (Emberwright and Cutwick), Boss Rush and the daily Quick Delve are free for ever. One purchase opens every door: tiers 7 to 15, the group dungeons and raids, the other three classes and the Delver's Keys. No sign-up: the game never asks for your name or email. Your hero is saved to the cloud under an anonymous id so a new phone doesn't lose it, anonymous play stats help us tune the game (turn them off in Settings), and you can delete everything any time from Settings.
>
> CREDITS
> Music by Steve Glanz, made with Suno, an AI music tool.

About 1,900 characters (counted 15 Dec 2026). The CREDITS line is the in-game music credit (`client/settings.ts` MUSIC_CREDIT, top-ten step 8); it changes only with Steve's yes and must match the game. On Apple's and Google's AI-content questions, if asked, answer: the music was made with Suno, an AI music tool; in-game text and code were drafted with an AI assistant and reviewed by a person (docs/design/made-with-ai.md). Facts checked against the game: classes `sim/content/classes.ts`; 5 solo,
3 group (minParty 2) and 4 raids (minParty 4) in `sim/content/dungeon.ts` DUNGEONS; tier cap 15
(#863); rarities Common to Mythic (#860, #862); world boss, Omens, daily bounty, Delver's Keys
and bots are in the game today. **Re-check the "Free to start" lines if Steve changes the free part or adds ads** (memory: he may at launch); then the privacy answers below change too.

## 5. AI disclosure (15 Dec 2026)

Not checked: whether either console asks about AI content (that shows only inside an account). The
music credit is already in the description and in Settings. If a reviewer, form or player asks, the answer is the short one in `docs/design/made-with-ai.md`: the music is Steve's
songs made with Suno, an AI music tool (18 songs, `client/audio/tracks.ts`); code and in-game text were
written with Claude, an AI assistant, and approved by Steve; character and foe sprites are free pixel art by
human artists, recoloured in code (`client/settings.ts` ART_CREDIT, docs/art/credits.md), or drawn in code (the
Pressworks' press tools, #1235); no image,
3D or voice generator made anything in the game. Never say "hand-made".

## 6. Age rating, privacy and screenshots

Moved to their own files on 15 Dec 2026 and checked against the stores' pages that day:
- Age rating: [age-rating.md](age-rating.md) (Apple 13+ expected; IARC answers).
- App Privacy, Data safety and the iOS privacy manifest: [privacy-answers.md](privacy-answers.md). The
  27 Nov answers here predated the play event log (migration 0010) and are replaced.
- Screenshots, icons and the feature graphic: [screenshots.md](screenshots.md).

## 7. Re-read against the game, 16 Dec 2026 (batch 7 step 8)

Each claim in sections 2-4 checked against main 6cb1df3. Nothing was uploaded.

| Claim | Checked in | Result |
| --- | --- | --- |
| Five classes, named Bulwark, Lumen, Emberwright, Cutwick, Slagbinder | `sim/content/classes.ts` CLASSES | Holds |
| Five solo dungeons, three group dungeons, four raids | `sim/content/dungeon.ts` DUNGEONS: 5 solo; Hammerdeep, Ashvents, Pressworks `minParty` 2; Crucible, Strongroom, Smeltery, Flue `raid` | Holds |
| "The Furnace Court took the fire, and the last town above is cold" (new) | Hearthkeeper's first line, `sim/keeper.ts`: "The Court took the fire. Go down and take some back."; world.md | Added |
| "break the clay things in your way" (new) | Clay foes and glaze pass (#1031, #1131, #1235); store shot `8-pressworks` | Added |
| "each one has something to say about you" (new) | Court taunts for eleven bosses (`sim/content/court.ts` COURT_TAUNTS) plus the Kiln Mother's (`sim/content/kilnmother.ts`); store shot `5-maelra` | Added |
| "Roll out of the red" (was "Step out") | Roll button on every class (CP2, #883); store shots show it | Changed |
| "find the light before the Long Night falls" | The Banked Queen's tip says "keep your coal bright for the Long Night" (`sim/content/dungeon.ts` nhevra, EMBERDRIFT_TIP) | **Was wrong**, reworded |
| "interrupt the cast that would heal them" | Uncle Glut's Gorge heals him unless it is interrupted (`sim/world.ts` startCast `gorge`/`coalGorge`, interruptible) | Holds, reworded |
| Hide behind a pillar from the Glare | `sim/content/dungeon.ts` lensbearer and lampeye tips | Holds |
| 43 named Treasures, a Journal (new) | `TREASURES` in `sim/content/items.ts` has 43 (batch 7 step 1, #1259); `sim/journal.ts` | Added |
| Common to Mythic | `RARITIES` in `sim/content/items.ts` | Holds |
| Fifteen tiers, Delver's Keys | `MAX_TIER = 15` in `sim/content/scaling.ts`; Keys in `client/coach.ts`, `client/cloud.ts` | Holds |
| "From tier 3 every tier adds a rule and Omens twist the fight" (was "Omens twist the rules") | Omens at tiers 3/6/9/12/15 and a rule on each tier between (`sim/content/tierrules.ts`, #945) | Changed |
| Quick Delve on the Notice Board, Weekly Cache (new) | `sim/noticeboard.ts` | Holds / added |
| Shared world boss | Hub world boss card (`client/hub.ts` renderBoss), online build only | Holds |
| "Drag anywhere to move", attacks on their own | First-delve coach line, `client/coach.ts`: "Drag anywhere to move. Your attack fires on its own." | Holds |
| Solo runs play offline (new) | Offline solo play (#1109, tools/offlinecheck.cjs); co-op and the world boss need a connection, so the line says solo | Added |
| "Free to start ... One purchase opens every door" (was "Free, with no ads and no purchases") | docs/design/free-part.md (batch 7 step 7, #1271): the Court's First Seal on the tier 7 door, free = tiers 1-6 in the five solo places, Emberwright + Cutwick, Boss Rush, Quick Delve; Apple 2.3.2 asks the listing to say what needs a purchase. No ad code in `client/` | Changed. The store text only goes up with the purchase (Checkpoint 7). If anything is uploaded before the purchase exists, use the old line "Free, with no ads and no purchases." The price, the Seal's tier and Family Sharing stay Steve's |
| Music credit | `MUSIC_CREDIT` in `client/settings.ts`, matches word for word | Holds |
| Bots fill an empty seat | Fill with bots (`sim/bot.ts`, top ten step 12); store shots `3-ondrel-party`, `6-raid`, `8-pressworks` | Holds |

The description is about 2,500 characters after these edits (counted 16 Dec 2026), under both stores' 4,000. The
subtitle, keywords and Play short description still hold and are unchanged; the promotional text now says "Free to start" (167 of 170).

## 8. Re-read against the game, 17 Dec 2026 (batch 10 step 8)

Every claim in section 7's table re-checked against main e426a6c (after batch 9's art and a11y pass and batch 10 steps
2, 4, 5 and 7). Nothing was uploaded. All hold; two "Checked in" pointers moved:

| Claim | Checked in (17 Dec) | Result |
| --- | --- | --- |
| Five classes | `CLASSES` in `sim/content/classes.ts`: Emberwright, Cutwick (id `duskblade`), Bulwark, Lumen, Slagbinder | Holds |
| Five solo dungeons, three group dungeons, four raids | `DUNGEONS` in `sim/content/dungeon.ts`: 5 at `minParty` 1, 3 at 2, 4 at 4 with `raid: true` | Holds |
| "The Furnace Court took the fire" | The opening's line is now in `client/opening.ts` ("The Court took the fire. Go down and take some back."), no longer `sim/keeper.ts` | Holds, pointer moved |
| Court bosses have something to say | `COURT_TAUNTS` in `sim/content/court.ts`; store shot `5-maelra` | Holds |
| Roll, hide behind a pillar, interrupt the mending cast, keep your coal bright for the Long Night | Roll on every class; `lensbearer` tip; `gorge` interruptible channel in `sim/world.ts`; `nhevra` tip in `sim/content/dungeon.ts` | Holds |
| 43 named Treasures, a Journal | `TREASURES` has 43 (counted with tsx); `sim/journal.ts` | Holds |
| Common to Mythic | `RARITIES`: common, uncommon, rare, epic, legendary, mythic | Holds |
| Fifteen tiers, Delver's Keys | `MAX_TIER = 15` | Holds |
| Tier rules and Omens from tier 3, Quick Delve, Weekly Cache, world boss | `sim/content/tierrules.ts`, `sim/noticeboard.ts`, `client/hub.ts` renderBoss | Holds |
| "Drag anywhere to move", attacks on their own | `client/coach.ts` move line | Holds |
| Solo runs play offline | `tools/offlinecheck.cjs` | Holds |
| Bots fill an empty seat | Fill with bots (`client/hub.ts`, `sim/content/botfill.ts`); shots `3-ondrel-party`, `6-raid`, `8-pressworks`, `9-colossus`, `10-regent` | Holds |
| "Free to start ... One purchase opens every door: tiers 7 to 15, the group dungeons and raids, the other three classes and the Delver's Keys" | Now in code: `FREE_PART` in `sim/content/freepart.ts` (`lastTier` 6, classes Emberwright + Cutwick, places the five solo ones; `sealed()` also seals Keys and Dares, joining and bot fill outside the free places) | Holds. The Seal stands only once the store returns `horders.seal` (Steve's product), and its screens (batch 10 step 3) are not built yet, so the line still goes up only with the purchase at Checkpoint 7 |
| Music credit | `MUSIC_CREDIT` in `client/settings.ts`, word for word | Holds |

No new lines were written, so nothing new waits on Steve's veto.

## 9. Re-read against the game, 25 Dec 2026 (batch 20 step 6)

Every claim in sections 2 to 4 checked against main 29de64b. Nothing was uploaded.

| Claim | Checked in (25 Dec) | Result |
| --- | --- | --- |
| "the whole player base fights a shared world boss" | The town's card shows no shared health or hero count since #1652; its rule (`BOSS_RULE`, `client/hub.ts`) is "Every delve you finish strikes it ... Deal 250,000 for an Epic reward". And until migration 0020 is applied the live boss is too big to fall | **Reworded**: "every delve you finish strikes the world boss, with an Epic for those who hurt it enough" |
| Five classes; five solo dungeons, three group, four raids; 43 Treasures; Common to Mythic; fifteen tiers | Counted by running `CLASSES`, `DUNGEONS`, `TREASURES`, `RARITIES`, `MAX_TIER` | Holds |
| "Pick a hero, go down" | The first delve is always the Emberwright; the pick comes right after its win (`client/classpick.ts`), from the classes the Seal leaves open | Holds, for every delve after the first |
| New abilities as you level, a talent tree each | Ability options from level 8 (`sim/content/classes.ts`), Talents on the hero page | Holds |
| Glare and pillar, coal bright for the Long Night, a mending cast to interrupt | `lampeye` and `nhevra` tips in `sim/content/dungeon.ts`; `gorge` in `sim/world.ts` | Holds |
| Bosses have something to say about you | `sim/content/court.ts`; store shot `5-maelra` | Holds |
| A rule or Omen on every tier from 3, Quick Delve, Weekly Cache, Boss Rush | `sim/content/tierrules.ts`, `sim/noticeboard.ts`, `client/hub.ts` | Holds in the game. Quick Delve's times need the live server on the same build (closed-test.md F6) |
| "Drag anywhere to move" | `client/coach.ts` | Holds |
| Solo runs play offline | `tools/offlinecheck.cjs` run on this build, requests failing and requests never answering: a delve won, saved, reloaded and sent once back online | Holds |
| Free part and "One purchase opens every door" | `FREE_PART` in `sim/content/freepart.ts`: tier 6, Emberwright + Cutwick, five solo places | Holds; still goes up only with the purchase |
| Music credit | `MUSIC_CREDIT` in `client/settings.ts`, word for word | Holds |

The one new line is open to Steve's veto.
