# Age rating answers (batch 4 step 7, 15 Dec 2026)

Paste-ready answers for Apple's age rating questions and Google Play's IARC content rating
questionnaire. Nothing has been entered; no account exists. **Design call, Steve may veto** (roadmap
batch 4: "the store kit's age rating and data answers as written").

## Apple (App Store Connect, iOS 26 questions)

Categories and the rating each answer gives are from Apple's
[Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/age-ratings)
page, read 15 Dec 2026. Apple now rates 4+, 9+, 13+, 16+ and 18+
([Updated age ratings in App Store Connect](https://developer.apple.com/news/?id=ks775ehf)).

| Question | Answer | Rating it gives | Why, from the game |
| --- | --- | --- | --- |
| Parental controls | No | - | None in the game |
| Age assurance | No | - | The game never asks an age |
| Unrestricted web access | No | - | The only links open our own privacy and delete pages and the art licence (`client/settings.ts`) |
| User-generated content | No | - | Nothing a player types is shown to others: boards show class and level only (`client/cloud.ts`, privacy page) |
| Social media | No | - | |
| Messaging and chat | No | - | Co-op has no chat (`client/net/party.ts` sends game moves only) |
| Shared location | No | - | No location is read |
| Advertising | No | - | No ads |
| Profanity or crude humor | None | - | Voice guide `docs/design/world.md` |
| Horror/fear themes | Infrequent | 9+ | Dark places and menacing foes (the Coldmarrow's Long Night, Inkpots in the dark), no gore or body horror |
| Alcohol, tobacco or drug use or references | None | - | Health potions are magic, not drink |
| Dating and relationships | None | - | |
| Medical or treatment information, health or wellness topics | None | - | |
| Mature or suggestive themes, sexual content or nudity, graphic sexual content | None | - | |
| Cartoon or fantasy violence | **Frequent** | **13+** | Combat is the whole game: pixel-art heroes fight clay and iron creatures; no blood |
| Realistic violence | None | - | No lifelike humans fighting |
| Prolonged graphic or sadistic realistic violence | None | - | |
| Guns or other weapons | Frequent | 13+ | Swords, shears, hammers in every fight, and the Slagbinder's slag cannon (`sim/content/classes.ts`). Apple's definition includes swords and knives |
| Gambling | No | - | |
| Simulated gambling | None | - | Loot drops from foes; nothing is wagered |
| Contests | Infrequent | 4+ | Delver's Keys and Quick Delve boards rank times, but they are side features, not the main loop |
| Loot boxes | No | - | Apple: randomized items "for purchase". Nothing is bought (no purchases, `client/telemetry.ts` sends no `purchase` event) |

**Expected rating: 13+**, set by frequent cartoon or fantasy violence (and frequent weapons). The
form computes the real rating; if it shows something else, the answers above are what to check.

## Google Play (IARC questionnaire)

Google's [content rating page](https://support.google.com/googleplay/android-developer/answer/9898843?hl=en)
(read 15 Dec 2026) says apps without a rating are removed and that the questionnaire must be answered
again when content changes; it does not list the questions, so these answers follow the same facts
and must be matched to the live form:

- Category: **Game**.
- Violence: yes, fantasy violence against non-human, fantastical creatures; no blood or gore; no
  violence against realistic humans; no realistic weapons used on people.
- Fear: mild (dark places, menacing creatures).
- Sexuality, nudity, crude humor, bad language, drugs, alcohol, tobacco: none.
- Gambling or simulated gambling: none. Random loot drops from play only; nothing is bought.
- Users interact: yes, in co-op play only (game moves); **no chat or messaging, no content sharing**.
- Shares user location: no.
- Digital purchases: no.
- Unrestricted internet: no.

IARC gives each region's rating from these answers; we don't guess them here.

## Google Play target audience

13 and over, matching Apple. Not a Designed for Families app.
