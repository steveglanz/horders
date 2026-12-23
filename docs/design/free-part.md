# Where the free part ends (batch 7 step 7)

*Design, 16 Dec 2026. Docs only: no purchase code, no store product, no account. The price, and whether this split is the one we sell, stay Steve's at Checkpoint 7 (roadmap.md, decision 4). Pillar 3 (short, fair, and it always pays) and pillar 5 (one world, one voice).*

## In one line

**The free part ends at the Court's First Seal, which now stands on the door to tier 7.** You keep everything up to and including your tier 6 wins: five places, two classes, Quick Delve, Boss Rush, the Notice Board and joining a paying friend's party. You can replay all of it for ever. The Seal is the only locked thing the game ever draws. It is a door with what's behind it, never a pop-up and never a timer.

## Why it moved from "Kiln tier 3"

The old plan (vision.md section 8, top-ten.md idea 5, unlock-curve.md) ended the free part at "Kiln tier 3 won, with the Foundry door shown". That no longer describes the game:

- **The Foundry is not behind tier 3 any more.** It opens at tier 2, the Glarewell at 3, the Coldmarrow at 4 and the Wrackline at 5 (`unlockTier` in sim/content/dungeon.ts, since 12 and 14 Dec, after Steve's "unlock different levels sooner"). The Foundry door is open long before tier 3 is won.
- **Players don't win tier 3 in the Kiln.** Tiers are one ladder across places (`hero.maxTier`). In the scripted run, tier 3 was won in the Glarewell and the Kiln was never played at tier 3 (project files `horders/design/hours-5-10/rerun-6e/report.md`, seed 7, average bot).
- **It would come too early.** In that run tier 4 opened at minute 19.8. The vision wants a free part of "about 60 to 90 minutes".

From that run (bot clock = fight time plus guessed screen time; the bot won every first try in hour 1, so real players will be slower):

| Top tier opened | Minute (bot clock) | What it opened |
|---|---|---|
| 4 (tier 3 won) | 19.8 | Coldmarrow; first Treasure came with the tier 3 win |
| 6 | 35.5 | |
| **7 (tier 6 won)** | **42.8** | **the Hammerdeep (shown from tier 7 then, from tier 4 since 23 Dec), the first party place** |
| 10 | 64.1 | |

**Recommendation: the Seal stands on tier 7.** Reasons:
1. **It shows depth.** Five places, each with its own foes, boss and Treasures; Sparks, Relics, Blueprints, Omens (one from tier 3, two from tier 6), the Forge, the Journal, Quick Delve and Boss Rush (opens at tier 4, `openTier` in sim/content/bossrush.ts). A buyer of DRG: Survivor said "the trial really doesn't show how deep the progression system goes" (top-ten.md idea 5). This one does.
2. **It lands in the vision's window.** 43 bot minutes is our best guess at 60 or more for a person who loses some fights and reads the screens (judgment, not measured: the closed test measures it).
3. **It is where the game changes shape.** Tier 7 is where party places start to show (the Hammerdeep), then the level-gated doors (Ashvents at level 9, the raids at 15-18) and Keys (tier 6 and level 10, `KEYS.unlockTier`/`openLevel`). The free part is the solo game; the paid part adds the party game and the long ladder.

**Measured again 16 Dec 2026 (batch 8 step 9, main 63a22ef):** `MINUTES=75 SEED=7 WARP=20 node tools/firsthour.cjs`, average bot: tier 7 opens at **43.6 bot minutes after 11 delves** (tier 4 at 20.3, tier 6 at 39.2; one Boss Rush loss, every other delve won). In the phone panel no tester reached the tier 7 door in a session: the impatient casual opened tier 6 in 8 delves and 19.6 game minutes (game time only, menus not counted, most rooms bot-played at 4x), and the kid opened tier 3 in 5 delves and 9.5 game minutes; each died once, the designed first Kiln Mother loss. So a person's minutes to the Seal are still not measured; the closed test measures them. No Seal is drawn in the game yet (it comes with the purchase build). Report: project files playtesters/reports/2026-12-16-batch8/SUMMARY.md.

**Alternative, if Steve wants a shorter free part:** the Seal on tier 4 (tier 3 won). Free = Kiln, Foundry, Glarewell, the first Treasure, about 20 bot minutes. It is easier on Checkpoint 7's "40% reach the free part's end" bar but shows two fewer places. Either way it is **one number** (`FREE_PART.lastTier` below), so the closed test can move it with no other change.

## Exactly what is free and what is behind the Seal

| | Free (no purchase) | Behind the Seal (the one purchase) |
|---|---|---|
| Tiers | 1 to 6, every place they open | 7 to 15, then Delver's Keys and Dares |
| Places | Kiln, Foundry, Glarewell, Coldmarrow, Wrackline | Hammerdeep, Ashvents, Pressworks, Crucible, Strongroom, Smeltery, Flue |
| Classes | Emberwright and Cutwick (vision.md "Which melee class is free") | Bulwark, Lumen, Slagbinder |
| Modes | Quick Delve and its board, Boss Rush, the Weekly Cache, the Journal, the Forge | Keys, Dares |
| Co-op | Join a friend's party anywhere **the host** has open; host a party in the free places | Host any door; fill any party door with bots |
| Updates | Bug fixes | Every free content update after launch |
| **Never sold** | Embers, loot, Forge upgrades, Treasures, Blueprints, revives, energy, time skips, loot boxes, ads (vision.md section 8) | |

Rules for the build:
- **Nothing you already have is ever taken.** A free player keeps every item, level, Treasure and ember. Levels keep coming past the Seal (replaying tiers 1-6), and the Forge cap stays `maxForgeLevel` (level + top tier + 1), so a free hero still grows a little.
- **One constant.** `FREE_PART = { lastTier: 6, classes: ['emberwright', 'duskblade'] }` in a new `sim/content/freepart.ts`; `hero.sealBroken` (boolean, an account field like the link code, not one of the per-class `CHARACTER_KEYS` in sim/hero.ts) decides it. Every check goes through one function, `sealed(hero, thing)`, so no place, tier or class check grows its own rule.
- **The Seal never hides what's open.** A hero who reached tier 9 before the purchase existed (the closed test, or any save from before Checkpoint 7) is wiped anyway by the save wipe (save-wipe.md), so no one loses access they had.
- **Unlock-curve rule kept:** "nothing locked is drawn on the hub", with exactly one exception: the Seal. Paid classes stay unlit in the Trade Hall until the Seal breaks (unlock-curve.md row "Bulwark, Lumen, Slagbinder"); the Keys chip and the party-place cards don't appear at all.

## What the player sees

Sketches at 390x844, flat mock-ups (not the game's renderer): [shots/free-part/](shots/free-part/) (sources in `src/`, re-shoot with `node src/shot.cjs` after copying `src/` to `/tmp/fp`).

1. **The Seal in Wick** ([1-seal.png](shots/free-part/1-seal.png)). After the tier 6 win, the end screen adds one line: "Tier 7 is sealed." Back in Wick the Hearthkeeper says one new line, once (24 characters, fits the 320 px bubble, keeperfit.cjs rule): **"The Court sealed tier 7."** The Delve sheet's tier row shows **7 · Sealed** after 6, and one row under the places: **The Court's First Seal · See what's behind ›**. Delve stays one tap on the player's own place. No pop-up, no badge, no timer, no count-down, no "limited offer".
2. **What's behind the Seal** ([2-behind.png](shots/free-part/2-behind.png)). Opened only by tapping the sealed tier or the Seal row. A sealed door (Court clay with a wax seal, the world's material rule), then "Behind it": tiers 7-15 and Keys and Dares, the three classes, the party places and raids, bots and hosting, every update after launch. Then the promise: "Everything you have stays yours, Seal or not. One price, paid once. No ads, no energy, nothing sold that makes you stronger." Buttons: **Break the Seal · price** (the store's localized price string, never typed by us), **Not now**, and **Restore purchases** under them.
3. **Settings** ([3-settings.png](shots/free-part/3-settings.png)). A Seal row (Sealed / Broken), **Restore purchases** always there, the link code beside them, and one line on offline. A purchase that waits (Apple's Ask to Buy, Google's pending payment) shows "Waiting for the store. Keep playing: the Seal breaks the moment it goes through."

Names for Steve's veto: "the Court's First Seal" (from vision.md), "Break the Seal", the keeper line.

## Restore, other phones, Family Sharing, offline

- **Restore purchases** is a button on the Seal sheet and in Settings. It asks the store for the player's purchases and breaks the Seal if the unlock is there. Apple 3.1.1: "you should make sure you have a restore mechanism for any restorable in-app purchases" ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)). On Android the app also checks purchases on every resume, which Google asks for: "call `queryPurchasesAsync()` in your app's `onResume()` method" ([Integrate the Google Play Billing Library](https://developer.android.com/google/play/billing/integrate)).
- **Tied to the cloud account.** A store-verified unlock sets `sealBroken` on the player's server row, so a phone linked by the link code gets it too, even across stores. Apple allows this only when the same thing is also sold in the app: 3.1.3(b) "Apps that operate across multiple platforms may allow users to access content ... they have acquired in your app on other platforms ... provided those items are also available as in-app purchases within the app" ([guidelines](https://developer.apple.com/app-store/review/guidelines/)). Both apps sell the same unlock, so this holds. The save wipe (save-wipe.md) does not touch it: the unlock lives in the store receipt and the server row, and Restore rebuilds it.
- **Family Sharing.** Apple: turn it **on** for the unlock (a non-consumable). It is a one-way switch: "once you turn on Family Sharing for an In-App Purchases in App Store Connect, you can't turn it off" ([App Store Connect Help](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/turn-on-family-sharing-for-in-app-purchases)); recommendation yes (a family game, one purchase), Steve's call when he makes the product. Google Play can't share it: "You can't share in-app purchases and apps downloaded at no charge with your family members" ([Use Google Play Family Library](https://support.google.com/googleplay/answer/7007852?hl=en)). Say so on the Play listing, not in the game.
- **Offline.** Solo play already works offline (#1109). The Seal is decided from the saved `sealBroken`; going offline never re-seals anything. Buying needs a connection: offline, the button reads "Break the Seal (needs a connection)" and does nothing else. A refund seen on the next online check seals tiers 7+ again, but never takes an item, level or ember.
- **Unfinished purchases.** Google refunds a purchase not acknowledged in three days: "must be done within three days so that the purchase isn't automatically refunded" ([Integrate](https://developer.android.com/google/play/billing/integrate)). Acknowledge only after the server has stored the unlock, and retry on every resume. Ask to Buy and pending payments must be tested in the sandbox ([Testing Ask to Buy in the sandbox](https://developer.apple.com/documentation/storekit/testing-ask-to-buy-in-the-sandbox-environment)).

## What a bot party may enter

- **Free hero:** no free place is a party place, so bots fill nothing there (bots only fill group places, `botFillBlocker` in sim/content/botfill.ts). One exception, kept on purpose: Boss Rush (free, opens at tier 4) ends on the Hammerdeep's Iron Uncle with a bot party (`places` in sim/content/bossrush.ts). That leg stays as built: it is a taste of the party game, inside a free mode, and the Hammerdeep itself stays behind the Seal. A free hero may **join** a real friend's party anywhere the host has open, earns loot there as normal, and is never asked to pay mid-party. Bots in that party are the host's.
- **After the Seal:** bots fill every party door the hero has open, with today's guardrails (`BOT_FILL.lootShare`, no triple world-boss credit). Bot classes don't need the player to own them (the Rush's Hammerdeep leg brings Bulwark and Lumen bots to a free hero today).
- This drops unlock-curve.md's "free players: one hosted run a day": with no free party places, a per-day count would be the only clock in the game.

## Store rules this follows

| Rule | Source | How this split meets it |
|---|---|---|
| Unlocking levels or a full version needs in-app purchase; no own keys or codes | Apple 3.1.1, [guidelines](https://developer.apple.com/app-store/review/guidelines/) | The unlock is a store non-consumable. The link code moves a save between phones, it never unlocks anything by itself (the server row is set only from a verified receipt) |
| Restore mechanism | Apple 3.1.1 | Restore on the Seal sheet and in Settings |
| Content bought elsewhere only if also sold in the app | Apple 3.1.3(b) | Same unlock on both stores; the web build sells nothing (below) |
| Free trials that are time-based follow a naming rule | Apple 3.1.1 | Not used: ours is free content with no clock, so no "XX-day Trial" item |
| Listing must say what needs a purchase | Apple 2.3.2: "clearly indicate whether any featured items, levels ... require additional purchases" | docs/store/listing.md loses "no purchases" and says "Free to start; one purchase opens every door" (step 8 owns the listing; noted for it) |
| Loot boxes must show odds | Apple 3.1.1 | We sell none |
| Digital content and features use Play billing | Google, [Understanding Google Play's Payments policy](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en): "new features not available in the free version" | Play Billing through the plugin below |
| Acknowledge in 3 days; check on resume | Google, [Integrate](https://developer.android.com/google/play/billing/integrate) | Above |
| Family sharing | Apple Help (one-way switch); Google Family Library (IAP not shared) | Above |

Pages read 14-16 Dec 2026. Re-read them before building: both stores change these.

## Which plugin

| Plugin | Version for our Capacitor 8 (package.json `@capacitor/core ^8.6.3`) | Needs an outside account | Licence |
|---|---|---|---|
| **`@capgo/native-purchases`** (recommended) | 8.x line, latest 8.11.2 (npm; 9.x needs Capacitor 9). Its README: "v8.\*.\* — v8.\*.\* — Maintained"; `purchaseProduct()` for non-consumables, `restorePurchases()` ([GitHub](https://github.com/Cap-go/capacitor-native-purchases)) | No. Receipt check runs on our own server | MPL-2.0 |
| `cordova-plugin-purchase` | 13.20.1 (npm, updated 11 Dec 2026). The one plugin Capacitor's own guide names ([Capacitor: In-App Purchases](https://capacitorjs.com/docs/guides/in-app-purchases)) | No (its hosted validator is optional) | MIT |
| `@revenuecat/purchases-capacitor` | 15.3.0, peer `@capacitor/core >=8.0.0` (npm) | Yes: a RevenueCat account and API key ([RevenueCat docs](https://www.revenuecat.com/docs/getting-started/installation/capacitor.md)), and a third party in the privacy answers | MIT |

**Recommendation: `@capgo/native-purchases` 8.x**, pinned like `@capacitor/haptics` (`^8`). It is a native Capacitor plugin (no Cordova layer), it is bundled in the app (store-safe, app-stores.md), and it needs no new account or data processor. The receipt check is one Supabase Edge Function (`seal-verify`: Apple App Store Server API / Google Play Developer API, writes `sealBroken`), written at Checkpoint 7 with its migration not applied until Steve's go, like 0011 and 0012. The store keys it needs come from Steve's store accounts. `cordova-plugin-purchase` is the fallback if the Capgo plugin falls behind Capacitor.

**The web build** (horders.netlify.app) sells nothing. At Checkpoint 7 it carries the same Seal, with "Get it on the App Store / Google Play" where the button would be, and a linked account that broke the Seal in a store plays the web build unsealed (3.1.3(b) allows it, Stripe or any web purchase would be new work and a new decision). Whether the web build keeps everything open until then is Steve's (it is his playtest build today).

## Checkpoint 7 build, in order (about 3-5 days once the price is set)

1. `sim/content/freepart.ts` (`FREE_PART`, `sealed()`), `hero.sealBroken`, tier and class checks through `sealed()`; tests: a free hero can't start tier 7, a party place, a paid class or a Key; a sealed hero keeps every item; flipping `sealBroken` opens everything.
2. The three screens above, the keeper line, the end-screen line; `tools/firsthour.cjs` marks "reached the Seal" and checks Play plus 2 on that screen.
3. Plugin, product id `horders.seal` (one non-consumable on each store), Restore, pending purchases, the offline button.
4. `seal-verify` Edge Function + migration (written, not applied without Steve).
5. **Fix `tools/cp7numbers.ts` first, it can be done now:** it counts "won Kiln tier 3" (`FREE_KILN_TIER`), which most players never do now. It should count a won `delve` at tier `FREE_PART.lastTier` or more in any place (roadmap batch 7 fix step 7a).

## What stays Steve's

The price (roadmap: $7.99 tested against $9.99) and launch-week price; this split or the shorter one; Family Sharing on; the store accounts, products and keys; applying the migration and deploying the Edge Function; the web build's split; a veto on the names and the keeper line.
