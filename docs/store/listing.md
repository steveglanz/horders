# Horders store listing draft (1.0, M9)

Draft only, written 27 Nov 2026, refreshed 15 Dec 2026 (roadmap batch 4 step 7: the store kit). The kit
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
> Delve room to room, beat the boss, grab the loot. Five classes, five solo dungeons, group dungeons and four raids, all in runs of a few minutes. Free, no ads.

(158)

**Keywords** (100 bytes, comma separated, no spaces, no words already in the title):
`roguelite,raid,boss,co-op,loot,mmo,hero,arpg,fantasy,talent,offline,party,tank,healer,action`
(92 bytes)

**Description**: use the shared description in section 4.

## 3. Google Play text

**Short description** (80 max): `Quick dungeon runs, real boss fights and loot. Play solo or with friends.` (73)

**Full description**: section 4.

## 4. Shared full description (both stores, under 4,000)

> Horders is a pocket-sized dungeon crawler built for phones. Pick a hero, delve through a dungeon room by room, clear the packs in your way and take on a boss that fights back with real mechanics. A run takes a few minutes, and every one pays out loot.
>
> FIVE CLASSES
> Bulwark, the shield tank who holds the boss. Lumen, the healer who keeps the party standing. Emberwright, the fire caster. Cutwick, the fast blade. Slagbinder, the cannon gunner. Each unlocks new abilities as you level, and each has its own talent tree to shape how it plays.
>
> BOSSES THAT ASK SOMETHING OF YOU
> Bosses telegraph their big hits. Step out of the red, hide behind a pillar from the Glare, interrupt the cast that would heal them, find the light before the Long Night falls. Learn the fight, then beat it on a higher tier.
>
> SOLO, GROUP AND RAID
> Five solo dungeons, three group dungeons and four raids. Play with friends in co-op, or fill an empty seat with a bot that plays its role. Tanks hold, healers heal, everyone else stays out of the fire.
>
> LOOT AND PROGRESS
> Gear drops from Common to Mythic, and the rare ones really are rare. Climb fifteen difficulty tiers, then push the Delver's Keys as far as you can. From tier 3, Omens twist the rules, a daily Quick Delve on the Notice Board races the clock, and the whole player base fights a shared world boss.
>
> MADE FOR PHONES
> Drag anywhere to move. Your hero attacks on their own, and you choose when to use your abilities. The screen stays clear, and a run fits in a short break.
>
> FAIR AND PRIVATE
> Free, with no ads and no purchases. No sign-up: the game never asks for your name or email. Your hero is saved to the cloud under an anonymous id so a new phone doesn't lose it, anonymous play stats help us tune the game (turn them off in Settings), and you can delete everything any time from Settings.
>
> CREDITS
> Music by Steve Glanz, made with Suno, an AI music tool.

About 1,900 characters (counted 15 Dec 2026). The CREDITS line is the in-game music credit (`client/settings.ts` MUSIC_CREDIT, top-ten step 8); it changes only with Steve's yes and must match the game. On Apple's and Google's AI-content questions, if asked, answer: the music was made with Suno, an AI music tool; in-game text and code were drafted with an AI assistant and reviewed by a person (docs/design/made-with-ai.md). Facts checked against the game: classes `sim/content/classes.ts`; 5 solo,
3 group (minParty 2) and 4 raids (minParty 4) in `sim/content/dungeon.ts` DUNGEONS; tier cap 15
(#863); rarities Common to Mythic (#860, #862); world boss, Omens, daily bounty, Delver's Keys
and bots are in the game today. **Re-check the "Free, no ads, no purchases" line if Steve adds a
price, IAP or ads** (memory: he may at launch); then the privacy answers below change too.

## 5. AI disclosure (15 Dec 2026)

Not checked: whether either console asks about AI content (that shows only inside an account). The
music credit is already in the description and in Settings. If a reviewer, form or player asks, the answer is the short one in `docs/design/made-with-ai.md`: the music is Steve's
songs made with Suno, an AI music tool (18 songs, `client/audio/tracks.ts`); code and in-game text were
written with Claude, an AI assistant, and approved by Steve; character sprites are free pixel art by
human artists, recoloured in code (`client/settings.ts` ART_CREDIT, docs/art/credits.md); no image,
3D or voice generator made anything in the game. Never say "hand-made".

## 6. Age rating, privacy and screenshots

Moved to their own files on 15 Dec 2026 and checked against the stores' pages that day:
- Age rating: [age-rating.md](age-rating.md) (Apple 13+ expected; IARC answers).
- App Privacy, Data safety and the iOS privacy manifest: [privacy-answers.md](privacy-answers.md). The
  27 Nov answers here predated the play event log (migration 0010) and are replaced.
- Screenshots, icons and the feature graphic: [screenshots.md](screenshots.md).
