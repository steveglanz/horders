# The closed test, step by step (roadmap batch 8 step 8)

*Design + app stores, 16 Dec 2026, brought up to date 25 Dec 2026 (main e5e7858). Docs only: nothing here was bought, opened, uploaded, applied or
deployed. This is Checkpoint 7 of the 1.0 plan (roadmap.md, checkpoint table): "Closed test with the real purchase (3
weeks build + 14 days test)". Its bar: 90%+ finish the tutorial, 40%+ reach the free part's end, 40%+ come back on day 1
and 15%+ on day 7, 99.5%+ crash-free sessions, purchase and restore pass on both stores, offline solo play ready.*

Every step from Steve's "go" to 20-50 strangers playing, in order. Each row says **who** does it (**Steve** or **us**,
meaning a Claude thread), **where** (a command or a console page), and **how long**. Rows marked **Steve** need his
accounts, his money, his card or his yes; nobody else does them. Rows marked **us** need nothing from him except, where
it says so, a key he has made.

Store rules below were first read on Apple's and Google's own pages on 16 Dec 2026 (links in "Sources"); the fees and
the 12-tester rule were read again on 25 Dec and hadn't changed. Re-read them the day each step is done: both stores
change these pages without notice. Steve's own steps, on one page: [steves-list.md](steves-list.md).

## Where things stand today (25 Dec 2026, batch 20 step 7)

| | State | Proof |
|---|---|---|
| Live web build | main **1704435, 20 Dec** (Netlify 6b286346, publishing still locked). Main is 251 commits on | Netlify's public API, `git rev-list --count 1704435..origin/main` |
| Live database | **0001-0014 are applied; 0015, 0017, 0018, 0019 and 0020 are not.** 0016 can't be seen from outside (running it again is safe). Until 25 Dec these docs said 0010; who applied 0011-0014, and when, isn't written down anywhere we looked | read-only probes with the public key, [security.md](../design/security.md) "The live backend today" |
| Quick Delve check | live, but on the game of **17 Dec** (sim 9b44f33d), while the live site plays 5183224a. It refuses a run from another build, so **every Quick Delve time from the live site is turned away** with "Update the game to post today's time". F6 fixes it | GET on the function; the hash in the live page; `sim/quickcheck.ts` `wrong_build` |
| Seal check | `seal-verify` not deployed | the function answers NOT_FOUND |
| Email sign-up | off (security.md M6 done) | `/auth/v1/settings` |
| App shell | iOS simulator build, Android debug APK, emulator delve and the unsigned release job green in Dec; signed paths never run (no keys) | App shell runs 49870518593, 50118174259 |
| Store kit | privacy answers, age rating, listing, shots v7 (17 Dec; v8 is batch 20 step 6): written, nothing entered anywhere | [privacy-answers.md](privacy-answers.md), [age-rating.md](age-rating.md), [listing.md](listing.md), [screenshots.md](screenshots.md) |
| Save wipe | built and **off** (`SAVE_WIPE.epoch = 0`); its function (0012) is in the live database, never called as far as we can see | [save-wipe.md](../design/save-wipe.md) |
| Purchase | **built** (D1-D4), seen only on the fake store; nothing is locked until the store sells `horders.seal` | [free-part.md](../design/free-part.md) |
| Checkpoint 7 numbers | query and script ready, run on a fixture only | `tools/cp7numbers.sql`, `tools/cp7numbers.ts` |
| Contact email | missing on both privacy pages (A4) | `CONTACT EMAIL` in client/public |
| Store accounts | none that we know of | |

## The whole path at a glance

Days are working days. "Ours" are our estimates, not measured. "Store" times are what the store's own page says, or are
marked as a guess when it says nothing.

| Phase | What | Who | How long | Can start |
|---|---|---|---|---|
| A | Steve's calls: price, free part, Family Sharing, contact email, names | Steve | an evening | now |
| B | Store accounts | Steve | Apple: their processing time (no fixed time on Apple's page); Google: verification time | after A's "go" |
| C | App records, agreements, privacy labels, age rating, listing | Steve, with our answers | 1-2 evenings | after B |
| D | The purchase build (free-part.md) | us | **built**; D5, the sandbox test, is half a day | D5 after C and E |
| E | Release signing and upload from CI | us, with keys Steve makes | job **built**; allow a day for the first signed run + an evening Steve's | after B |
| F | Database, publish, Quick Delve check, switches | **Steve's yes** (done in his Supabase dashboard) | ~20 min | **now** |
| F | Seal check, save wipe, the test's own publish | **Steve's yes**, with our text and files | ~1 hour | after C10 and E |
| G | TestFlight + Play closed test up, testers invited | Steve (consoles), us (build, messages) | TestFlight's first external build goes through Beta App Review; Play closed test needs its opt-in link | after F |
| H | 14 days of play, reading the numbers | us read, Steve forwards answers | **14 days** (Google's minimum for a new personal account) | after G |
| I | Google's production access application | Steve | Google: "usually takes seven days or less" | after H |

Best case from Steve's go to strangers playing: about **1-2 weeks**, nearly all of it the stores' own checks (our build
is done but for the first signed run), then the 14-day test. Phase B is the one we can't estimate: start it first.

## Phase A: Steve's calls (needs Steve, nothing to buy)

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| A1 | **The price.** Recommended $7.99, tested against $9.99 (roadmap "Money") | **Steve** | say it in the project chat | minutes |
| A2 | **The free part.** Recommended: the Seal on the tier 7 door (tiers 1-6, five solo places, Emberwright + Cutwick free). Shorter option: the Seal on tier 4 | **Steve** | free-part.md | minutes |
| A3 | **Family Sharing on** for the unlock (Apple: a one-way switch once turned on) | **Steve** | free-part.md "Restore, other phones" | minutes |
| A4 | **Contact email** for the privacy and delete pages (the `CONTACT EMAIL` spot in `client/public/privacy.html` and `delete-account.html`). The stores ask for a support/contact address too | **Steve** makes the address, **us** the 2-line PR | project chat | minutes + one small PR |
| A5 | **Personal or organization Play account, and which Android phone** (see B2: a personal account must run the 12-tester, 14-day test **and** prove it has an Android device; Steve tests on an iPhone). Laid out with costs and our recommendation (personal account, borrowed phone) in [The Android device choice](#the-android-device-choice-a5-and-b3) | **Steve** | that section | minutes |
| A6 | Yes or veto on names and lines waiting since batch 4 (the thank-you title "the Early Kindler", "the Court's First Seal", "Break the Seal", the keeper line "The Court sealed tier 7.", listing text) | **Steve** | roadmap batch lists, listing.md | an evening |
| A7 | Whether Settings keeps "Look: 2D (saves battery)" (our recommendation: retire it) | **Steve** | roadmap batch 8 "Still only Steve" | minutes |

## Phase B: store accounts (Steve's money and identity)

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| B1 | **Apple Developer Program.** "99 USD per membership year" | **Steve** | developer.apple.com/programs/enroll, with his Apple Account | Apple's processing time; Apple's page gives no fixed time (forum reports range from a day to weeks: allow a week) |
| B2 | **Google Play Console.** "US$25 one-time registration fee"; Google may ask for "a government ID and a credit card, both in your legal name". **Personal** accounts made after 13 Nov 2023 must run "a closed test for their app with a minimum of 12 testers who have been opted in continuously for at least 14 days", and the owner "must verify access to an Android device through the Play Console mobile app". An **organization** account is not under the 12-tester rule but needs a D-U-N-S number (app-stores.md) | **Steve** | play.google.com/console/signup | Google's verification time (not stated) |
| B3 | **An Android phone for B2's device check** if he picks a personal account: any non-rooted Android 10+ phone, his own or borrowed, signed in to the Play Console app as the account owner for about a minute (see [The Android device choice](#the-android-device-choice-a5-and-b3)) | **Steve** | Play Console > "Verify that you have access to an Android mobile device" task, QR code to the Play Console app | under a minute (Google's page) |

## The Android device choice (A5 and B3)

*Batch 9 step 5, 17 Dec 2026. Google's pages below were fetched live on 17 Dec 2026; quotes are theirs. Nothing was
bought or created.*

**What Google asks.** A personal Play account made after 13 Nov 2023 has two extra steps before its app can go public:
the owner "verify[s] that they have access to a real Android mobile device using the Play Console mobile app", and the
app runs "a closed test ... with a minimum of 12 testers who have been opted in continuously for at least 14 days",
then applies for production access. Google's Get started page marks both steps "(Personal accounts only)". The device:
"any non-rooted physical Android mobile device that runs at least the Android 10 operating system". How: in Play Console
on the web open the task "Verify that you have access to an Android mobile device", scan its QR code to get the Play
Console app, sign in there as the account owner, pick the account, tap Verify. Google says it takes under a minute,
the phone's number need not match the account's, one phone can verify several accounts, and "We may ask you to verify in the future, but you
will not have to use same device."

| | 1. Personal account, **borrowed** phone | 2. Personal account, **bought** phone | 3. **Organization** account |
|---|---|---|---|
| Cost | US$25 Play fee only | US$25 + a phone. Used two-year-old budget phones sell for about US$90-100 (BGR, Aug 2026: Galaxy A15 US$100, Galaxy A52 US$92 on Swappa). Not checked for a specific listing: check it says Android 10 or newer and is not rooted | US$25 + a registered business. The D-U-N-S number itself is free ("a completely free process"); forming a company (e.g. an LLC) costs a state fee we have not checked |
| Time | Minutes, once someone hands him the phone | Shipping time, then minutes | Google: a D-U-N-S number "can take up to 30 days"; Apple's page says up to 5 business days from D&B. Plus forming the business first if Steve has none |
| What it needs | Someone with an Android 10+ phone who lets Steve sign in to the Play Console app as himself for a minute, then sign out | Nothing else | An "organization or business" ("commercial, industrial, professional, or governmental activities", Google); the D-U-N-S number must be the business's. Apple says sole proprietors enroll as individuals and does not accept "DBAs, fictitious businesses, trade names"; Google's page does not say either way |
| Device check | Done on the borrowed phone | Done on his phone | **None**: Google marks it personal accounts only |
| 12 testers, 14 days | **Still required** | **Still required** | **Not required**: Google marks testing "personal accounts only" (it lists no rule for organization accounts) |
| Later re-checks | Borrow again, or any Android 10+ phone | The same phone | None |
| Changes later? | Account type "cannot be changed later" (Google's verification page for older accounts) | same | same |

**Does the same phone cover the closed test's "12+ Android testers"?** No. The 12 are testers "who have been opted in"
to the closed test, each with their own Google Account; the device check only proves the account owner has a phone.
One phone can't stand in for 12 people. Google's page does not say whether the owner's own account counts as one of
the 12, and our plan doesn't count Steve anyway (G5: strangers only). A bought phone is still handy for G2's smoke
test on a real Android (we use the emulator otherwise).

**What the organization account really saves.** Our Checkpoint 7 plan already runs a 14-day closed test with 20-50
strangers (phase H), so the organization route saves only Google's two conditions on it: that **12+ Android** testers
stay opted in **every day** for 14 days in a row, and the production-access application after it (Google: "usually
takes seven days or less"). It costs a business, a D-U-N-S number (up to 30 days) and the store listing showing the
business as the developer.

**Our recommendation: option 1, a personal account and a borrowed Android phone.** It costs nothing beyond the US$25,
takes minutes, and Google lets any phone do a later re-check. Horders is one person's game, which matches Google's
description of a personal account ("you can earn money on Google Play" with one). The 12-Android-tester rule is the
real cost, and G5 already plans 15-16 Android testers for it. If nobody near Steve has an Android 10+ phone, option 2
(about US$100 used) works the same way. Pick option 3 only if Steve already has, or wants for other reasons, a
registered business: forming one just to skip the tester rule costs more time than the 14 days it saves.

## Phase C: app records and store forms (Steve types, we wrote the answers)

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| C1 | **App Store Connect app record**: bundle id `com.steveglanz.horders` (in `capacitor.config.ts`, final once uploaded), name Horders, primary language English, iPhone only | **Steve** | App Store Connect > Apps > + | 15 min |
| C2 | **Paid Apps Agreement + tax + banking.** Apple: "the membership Account Holder must accept the Paid Apps Agreement ... and provide banking and tax information"; "The agreement must be Active to test In-App Purchases in the sandbox" | **Steve** | App Store Connect > Business | an evening; Apple's processing after |
| C3 | **Play Console app**, package `com.steveglanz.horders`, game, free with in-app purchase | **Steve** | Play Console > Create app | 15 min |
| C4 | **Google payments (merchant) profile** for selling the unlock. Google's billing-testing page does not say this; check the Play Console "Monetize" page that day | **Steve** | Play Console > Monetize setup | an evening |
| C5 | **App Privacy (Apple) and Data safety (Google)**: copy the answers row by row | **Steve**, answers by **us** | [privacy-answers.md](privacy-answers.md) | 30 min each |
| C6 | **Age rating** (Apple questionnaire, IARC on Play); expected 13+ | **Steve**, answers by **us** | [age-rating.md](age-rating.md) | 20 min each |
| C7 | **Listing text**, privacy URL `https://horders.netlify.app/privacy.html`, delete URL `https://horders.netlify.app/delete-account.html`, support email (A4) | **Steve**, text by **us** | [listing.md](listing.md) | 30 min each. Which listing fields a closed test needs is not on the pages read here: fill them all |
| C8 | **Screenshots**: re-shoot from the closed-test build, then upload | **us** shoot, **Steve** uploads | `npm ci && npm run build && node tools/storeshots.cjs <out> phonemid phone feature seal` (v8 of 25 Dec took ~10 min here); sizes in [screenshots.md](screenshots.md) | 30 min us, 20 min Steve |
| C9 | **The product**: one non-consumable `horders.seal` on each store at the price from A1, Family Sharing per A3 | **Steve** | App Store Connect > In-App Purchases; Play Console > Monetize > One-time products. Apple: "If you're submitting your first In-App Purchase, you must submit it with a new version of your app" | 20 min each |
| C10 | **Store keys for the Seal check**: an App Store Connect In-App Purchase key (App Store Server API) and a Google service account with Play Developer API access, stored as Supabase Edge Function secrets | **Steve** makes them; **us** say which ones and where they go | App Store Connect > Users and Access > Integrations; Google Cloud + Play Console > API access | an evening |
| | The four secrets `seal-verify` reads (Supabase > Edge Functions > Secrets; names exact): `APPLE_IAP_ISSUER_ID` (the Issuer ID on that Keys page), `APPLE_IAP_KEY_ID` (the key's ID), `APPLE_IAP_PRIVATE_KEY` (the downloaded .p8 file's whole text), `GOOGLE_PLAY_SERVICE_ACCOUNT` (the service account's JSON key file's whole text; in Play Console > Users and permissions, give that account "View financial data, orders, and cancellation survey responses" for the app). Nothing goes in GitHub secrets: only the function uses them. After F2, `GET .../functions/v1/seal-verify` answers `{"apple": true, "google": true}` when all four are set (it never shows a key) | | | |
| C11 | Add **license testers** on Play (they buy the unlock without being charged: "authorized users can also purchase one-time products ... without charging their accounts"); on Apple, TestFlight purchases use the sandbox | **Steve** | Play Console > Settings > License testing | 10 min |

## Phase D: the purchase build (ours, built 17 Dec; D5 waits on accounts)

From [free-part.md](../design/free-part.md) "Checkpoint 7 build, in order", one thread and PR each, labelled `automerge`,
`CHECK=1` gate passing:

| # | Step | Who | How long (ours) |
|---|---|---|---|
| D1 | **Built 17 Dec 2026** (batch 10 step 2, #1328). `sim/content/freepart.ts` (`FREE_PART`, `sealed()`), `hero.sealBroken`, every tier/place/class check through `sealed()`; tests | us | 1 day |
| D2 | **Built 17 Dec 2026** (batch 10 step 3 #1335, wired to the shop in #1338; end line a button in #1340). The Seal screens (Wick row, "What's behind the Seal", Settings), keeper line, end-screen line; `tools/firsthour.cjs` marks "reached the Seal" | us | 1 day |
| D3 | Plugin `@capgo/native-purchases` 8.x, product `horders.seal`, Restore, pending purchases, offline button | us | 1-2 days  **Built 17 Dec 2026** (batch 10 step 4, client/seal.ts). Every path runs on the fake store (`?store=fake`) with no account. **Still needs Steve:** the products (C9) before any phone shows the Seal, license testers (C11) and a signed build (E) for D5. **Order matters:** step 5's `seal-verify` must be live (F) before C9's products are, or a real Google purchase is never acknowledged and Google refunds it after three days (the app breaks the Seal on the phone, but only the server's "stored" acknowledges). |
| D4 | `seal-verify` Edge Function + migration (written, not applied) | us | 0.5-1 day  **Built 17 Dec 2026** (batch 10 step 5): `server/seal-verify.ts` + `server/sealcheck.ts` (bundle: `npx tsx tools/sealfn.ts`), migration `0013_seal.sql` (tables `seal_purchases`/`seal_holds`, functions `seal_store`/`seal_status` for the secret key only, `load_save` adds `seal`), checked by `tests/seal-verify.test.ts` and `bash tools/sealsqlcheck.sh` (throwaway Postgres). The app already calls it (client/cloud.ts `sealVerify`); until it is live the call 404s and nothing is acknowledged. The event log's `purchase` event (kind broken/restored/pending/refunded) is sent from this build on. **0013 is in the live database (25 Dec); 0019 is not (F1); the function is not deployed (F2).** |
| D5 | Purchase and restore tested in Apple's sandbox and Play's license-test track (needs C2, C9, C10, C11 and a build from E) | us on the emulator; **Steve** on his iPhone for Apple | 0.5 day |

Already done: `tools/cp7numbers` counts the free end as a won tier 6+ delve in any place (batch 7 fix 7a, #1274).

## Phase E: signing and upload (ours, with keys Steve makes)

Today CI builds an **unsigned** iOS simulator app and a **debug** APK ([app-shell.md](../design/app-shell.md)). Stores
need signed release builds. Steve's PC is Windows, so iOS builds and uploads run on GitHub's macOS runner.

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| E1 | **Android upload key**: a keystore made once and kept safe; Play App Signing holds the app's signing key (check Play's App signing page that day) | **Steve** keeps it; **us** give the one `keytool` command | his PC, then GitHub > Settings > Secrets (as base64 + passwords) | 20 min **The one command** (any PC with a JDK, e.g. Android Studio's): `keytool -genkeypair -v -keystore horders-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`. Keep the .jks and both passwords safe (lose them and Play support must reset the upload key). **Secrets:** `HORDERS_UPLOAD_KEYSTORE_B64` (on Windows: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("horders-upload.jks"))` in PowerShell), `HORDERS_UPLOAD_STORE_PASSWORD`, `HORDERS_UPLOAD_KEY_ALIAS` (`upload`), `HORDERS_UPLOAD_KEY_PASSWORD`; for G1's upload also `PLAY_SERVICE_ACCOUNT_JSON` (a Google Cloud service account invited in Play Console > Users and permissions with release rights) |
| E2 | **iOS distribution**: an App Store Connect API key (Team key, App Manager) so CI can sign with automatic signing and upload | **Steve** makes it; stored as GitHub secrets | App Store Connect > Users and Access > Integrations | 20 min **Secrets:** `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_KEY_P8` (the downloaded AuthKey_….p8 file's text), `APPLE_TEAM_ID` (Membership details page) |
| E3 | A new `release` job in the App shell workflow (manual run only): `./gradlew bundleRelease` signed with E1 (an .aab for Play) and an `xcodebuild archive` + export + upload to TestFlight with E2. Version and build number from the run | us | `.github/workflows/app-shell.yml` | 1-2 days (first macOS signing runs are slow to get right) **Built 17 Dec 2026** (batch 11 step 5): jobs `release-android` and `release-ios` in app-shell.yml, run only by Actions > App shell > Run workflow with **release** ticked (the debug checks skip on that run). Version name = package.json, build number = the run number (versionCode / CFBundleVersion), both checked in the log (bundletool for the .aab, PlistBuddy for the archive). With no secrets: unsigned `app-release.aab` + `Horders.xcarchive.zip` as run artifacts (30 days) and one "unsigned ..., nothing uploaded" notice per job. With E1/E2 secrets: signed .aab, signed archive + .ipa (automatic signing with the API key). Ticking **upload** (G1 only) sends the .aab to Play internal test as a draft and the iOS build to App Store Connect (TestFlight); ticked without the secrets the run fails and uploads nothing. The signed paths have never run (no keys yet): expect the first signed macOS run to need a fix |
| E4 | First archive: **Xcode's Privacy Report** (Generate Privacy Report) checked against privacy-answers.md | **Steve** if he has a Mac; else us from the CI archive | Xcode Organizer | 10 min |

## Phase F: the server side

Nobody runs any row here without Steve saying so in his own words. The Supabase connector in our threads reaches only his
other projects, so the dashboard rows are done in his own browser: by him, or by us in his Chrome once he says yes (how the
early migrations went in). "Steve" below means one or the other.

**The one order.** Now: F5 (publish), F1, F6, F8, and the first half of F9. On the closed test's day: F2, F3, F4, F5 again,
F6 again, F7. F1 doesn't have to wait for F5: the live build of 20 Dec already works with everything in it.

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| F1 | **The database: 0015 to 0020 in one paste.** `bash tools/dbpaste.sh > paste.sql` prints them in number order inside one transaction, so if any line fails nothing changes. Today's copy: project files `horders/engineering/db-paste/horders-0015-0020.sql`. Don't add 0011-0014: they are live, and 0013 run twice stops the whole paste. Adds: names on boards made by the server (0015), co-op channels for players only (0016), world boss credit only from runs the server saw start, and each player's own Keys only (0017), one Quick Delve claim a minute (0018), purchases tied to the buyer (0019), a world boss sized to real players (0020: 57.75M health to 500,000 or more). No save changes | **Steve** | Supabase > SQL Editor > paste > Run | 5 min |
| F2 | **The Seal check**: C10's four secrets, then `npx tsx tools/sealfn.ts` and `npx -y supabase@3.6.0 functions deploy seal-verify --remote=gadnkjsxpnchmvsjgnum --use-api --no-verify-jwt --yes`, from main with F1 done. Its GET must answer `{"apple": true, "google": true}`. **Only then the products (C9)**, then D5: the product is what puts the Seal up in the app, and a Google purchase the server can't store is refunded after three days | **Steve** runs it, **us** the files | his PC, with a Supabase access token | 15 min |
| F3 | **The save wipe. It can't be undone.** Copy the database first: Supabase's Free plan makes no backups by itself (it says to use its command line tool). Then once: `select public.wipe_saves_for_launch(1, 'the Early Kindler');` (answers `{"wiped": N, "titled": M}`; again answers `wiped: 0`) | **Steve** | Supabase > SQL Editor | 10 min |
| F4 | Ship `SAVE_WIPE.epoch = 1` (sim/savewipe.ts) in the closed-test build, so saves only on a phone are wiped too | us, one PR, merged before F3 and published right after it | | 10 min |
| F5 | **Publish the web build.** On the closed test's day it is F4's commit (privacy pages with the contact email, the same Seal, "Get it on the App Store / Google Play" where the buy button is) | **Steve's "publish"**, then us | Netlify, locked site: Publish in Steve's Chrome (never `netlify deploy --prod`, it unlocks the site) | 15 min |
| F6 | **The Quick Delve check, from the commit that was just published.** `git checkout <that commit>`, `npm ci`, `npx tsx tools/quickfn.ts`, then `npx -y supabase@3.6.0 functions deploy quick-delve --remote=gadnkjsxpnchmvsjgnum --use-api --no-verify-jwt --yes`. Check: `curl https://gadnkjsxpnchmvsjgnum.supabase.co/functions/v1/quick-delve` answers the same `sim` as `npx tsx tools/simhash.ts`. **After every publish that changes sim/.** Don't add `SUPABASE_ACCESS_TOKEN` to GitHub while publishing is locked: that job deploys main, not the published game ([quick-delve.md](../design/quick-delve.md)) | **Steve** runs it, **us** the exact commit | his PC, with a Supabase access token | 10 min |
| F7 | Before each store build: `node tools/soakcheck.cjs` (30-min 3D session flat), `node tools/offlinecheck.cjs` (offline solo), the CI never-lose and art jobs green, the last Art nightly and Phone checks nightly green (docs/store/README.md "Art checks: where each runs") | us | docs/store/README.md | ~20 min wall |
| F8 | **Realtime: "Allow public access" off**, after F1. The live build already joins co-op privately | **Steve** | Supabase > Realtime > Settings | 1 min |
| F9 | **Sign-ups.** Now: anonymous sign-ins per address from 30 an hour to 10. Later: a Cloudflare Turnstile key, in security.md's order (site key to us, publish, only then the secret in Supabase); leave CAPTCHA off while a store build is out until one is proven to get a token | **Steve** | Supabase > Authentication > Rate Limits; then Cloudflare | 2 min; 10 min |

**What breaks if one goes too early** (the database rows were run on a scratch Postgres on 25 Dec, or read in the code):

| Done too early | What happens | Today |
|---|---|---|
| 0017 before a build from 18 Dec or later is live | world boss hits count nothing (`needs_check`) until it is | safe: the live build is from 20 Dec |
| 0019 before 0013 | it stops with an error, nothing changes | safe: 0013 is live |
| 0011-0014 pasted again | 0013 stops it ("already exists") and the whole paste is undone | start at 0015 |
| 0018 before the new quick-delve | nothing: the old one never calls it. The other way round each server copy keeps its own one-a-minute memory | either way |
| quick-delve from another game version than the live site | every time posted is refused (`wrong_build`) | **so today**; F6 |
| `seal-verify` before 0019 | no purchase can be stored: 0019 replaces the function it calls | do F1 first |
| the product (C9) before `seal-verify` | the Seal goes up, and Google refunds each sale after three days | F2's order |
| Realtime's switch before 0016, or with a build older than 18 Dec live | co-op stops for everyone | F1, then F8 |
| CAPTCHA's secret before the build with our site key | new players can't sign in (they play on, saved on the device) | F9's order |
| the wipe (F3) before F4's build is ready | the server turns away saves from the old build, and saves only on a phone come back unwiped | F4 merged first |

**Tried 25 Dec 2026**: `bash tools/securitysqlcheck.sh`, 212 of 212 checks, on a throwaway Postgres 16 in three orders: all in
number order, 0014 first, and from the state the live database is in (0001-0014 with a save, board rows and the 57.75M boss
in it), pasted as one block, twice. The save and the times stand, only a made-up board name goes, the boss is cut to 500,000
less the player's damage, and the second paste changes nothing. `tools/sealsqlcheck.sh` (0019) and `tools/savewipe-db.sh`
(F3) pass too. Not tried: Supabase itself. Its Realtime table is a stand-in here.

## Phase G: put the build in testers' hands

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| G1 | Run E3's `release` job on the F4 commit: .aab to Play's **internal test** first, iOS build to **TestFlight** | us | GitHub Actions > App shell > Run workflow | ~1 hour |
| G2 | Smoke the store builds: Steve on his iPhone through TestFlight internal (up to 100 App Store Connect users), us on the emulator from the internal track; buy and restore the Seal in the sandbox (D5) | **Steve** (iPhone), us (Android) | TestFlight app; Play internal test | 30 min |
| G3 | **TestFlight external group** with a **public link**. Apple: "When you add the first build of your app to a group, the build gets sent to App Review ... A review is required only for the first build"; "You can test a build for up to 90 days"; up to 10,000 external testers | **Steve** | App Store Connect > TestFlight | review time not stated on the page (Apple said in 2022 that "90% of submissions are reviewed in less than 24 hours"; a guess for TestFlight review) |
| G4 | **Play closed test track**: promote the build, add testers by email list (up to 2,000 a list) or a Google Group, copy the **opt-in link** (it "appears only when the app status is Published"; "Each tester needs to opt in using the link"; testers need a Google Account) | **Steve** | Play Console > Testing > Closed testing | 30 min (whether Google reviews the track first is not on its page) |
| G5 | **Pick 20-50 testers**: strangers, 18+, never seen Horders; at least **12 on Android** for B2's rule (aim 15-16, since one who opts out restarts their 14 days), the rest on iPhone. Steve can't count as a stranger | **Steve** | | days, his network |
| G6 | **Messages**: Message 1 and 2 from the cold-tester kit (project files `horders/playtesters/cold/cp3/messages.md`, refreshed 25 Dec) with step 3 swapped for the TestFlight public link or the Play opt-in link. We write the closed-test version on the day, with both links in | **us** write, **Steve** sends | project chat | 30 min us; Steve's sending |

## Phase H: the 14 days

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| H1 | Count Android testers still opted in (must be 12+ every day for 14 days in a row) | **Steve** reads it, or tells us the number | Play Console > Closed testing > Testers | daily, 1 min |
| H2 | **Read the Checkpoint 7 numbers**: paste `tools/cp7numbers.sql` into the Supabase dashboard SQL editor (read-only, one select on `public.play_events`); or export the table and run `npx tsx tools/cp7numbers.ts <export.json>`. Bars: tutorial 90%+, free end 40%+, crash-free 99.5%+; day 1 40%+ and day 7 15%+ from the checkpoint table | **Steve's go** to read live rows (the script's header: "Never point it at a live export without Steve's say-so"), then us | Supabase > SQL editor | 5 min, on days 2, 8 and 14 |
| H3 | Purchase and restore on both stores pass for testers (Checkpoint 7 bar), from the event log and tester answers | us | | |
| H4 | Tester videos and answers into the project chat; a design thread fills the scoring sheet and writes fix steps | **Steve** forwards, us score | project chat | ongoing |
| H5 | Fixes ship as new builds through G1 (TestFlight builds after the first "may not require a full review") | us | | as needed |

## Phase I: after the test

| # | Step | Who | Where | How long |
|---|---|---|---|---|
| I1 | **Google production access** (personal accounts): "apply for production access from the Dashboard"; three parts (about your closed test, your app, production readiness); "Review usually takes seven days or less" | **Steve**, answers drafted by **us** | Play Console > Dashboard | 30 min + Google's review |
| I2 | Checkpoint 7 verdict: the numbers against the bar, top issues as fix steps; then Checkpoint 8 (soft launch) | us, Steve decides | roadmap.md | |

## Dry runs (16 Dec 2026, main bb7a996; the database ones again 25 Dec, phase F)

Every command above that needs none of Steve's accounts was run once here. Outputs in project files
`horders/design/batch8-step8/`:

| Command | Result | File |
|---|---|---|
| `npm ci && npm run build` (includes the never-lose post-build check) | built, exit 0 | build.txt |
| `npx cap sync` (copies the build into `android/` and `ios/`; the store build's first step) | synced, haptics plugin found on both | cap-sync.txt |
| `npx vitest run tests/savewipe.test.ts tests/cp7numbers.test.ts` | 20/20 pass | vitest.txt |
| `bash tools/savewipe-db.sh` (F1 + F3 on a throwaway local Postgres 16, never live) | ALL PASS (old save refused, link row kept) | savewipe-db.txt |
| `bash tools/cp7sqlcheck.sh` (H2's SQL and TS on the fixture, local Postgres) | SQL and TS agree on all five numbers (the fixture is built to fail crash-free on purpose) | cp7sqlcheck.txt |
| App shell workflow (iOS simulator build, debug APK, emulator delve) | all 3 jobs green, run 49870518593 | app-shell-run.txt |
| Netlify public deploy list (which build is live) | live = 51d16ab, 12 Dec | netlify-live.txt |

Not run here: `./gradlew assembleDebug` (no Android SDK in this container; CI's android job runs it, green above);
`tools/storeshots.cjs` (~25 min; v6 shots from 16 Dec are in project files `horders/visuals/store/v6/`); anything in
phases B, C, E1-E2, F1-F6 on live systems, G and I (Steve's accounts or go).

## Sources (read 16 Dec 2026 unless noted; Apple's fee, Google's registration and testing pages again 25 Dec, unchanged)

- Supabase, [Does Supabase automatically back up my database on the Free plan?](https://supabase.com/kb/faqs/platform/free-plan-backups): "No, but you can perform backups manually through the Supabase CLI" (read 25 Dec 2026).
- Apple, [What's included (membership fee)](https://developer.apple.com/programs/whats-included/): "99 USD per membership year".
- Apple, [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/): 100 internal, 10,000 external testers, first external build reviewed, 90 days per build, public link.
- Apple, [Overview for configuring In-App Purchases](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/overview-for-configuring-in-app-purchases/): Paid Apps Agreement, banking and tax; first IAP with a new app version (cached copy of 11 Dec).
- Apple, [Get your apps ready for the holidays (2022)](https://developer.apple.com/news/?id=xpkhwg3l): "90% of submissions are reviewed in less than 24 hours" (old; a guess for today).
- Google, [App testing requirements for new personal developer accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en): 12 testers, 14 days, production access application, seven-day review.
- Google, [Registration](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en): US$25, ID and card, Android device check for personal accounts (cached copy of 15 Dec).
- Google, [Device verification requirements for new developer accounts](https://support.google.com/googleplay/android-developer/answer/14316361?hl=en): personal accounts, non-rooted Android 10+, how to verify, re-checks on any phone (read live 17 Dec).
- Google, [Choose a developer account type](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en): personal vs organization, D-U-N-S required for organizations, free (read live 17 Dec).
- Google, [Get started with Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en): testing and device verification "(Personal accounts only)" (read live 17 Dec).
- Google, [Required information to create a Play Console developer account](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en): D-U-N-S "can take up to 30 days" (cached copy of 16 Dec).
- Google, [Verifying your Play Console developer account (accounts before Sept 2023)](https://support.google.com/googleplay/android-developer/answer/14177239?hl=en): account type "cannot be changed later" (cached copy of 13 Dec).
- Apple, [D-U-N-S Number](https://developer.apple.com/support/D-U-N-S/): legal entity only, sole proprietors enroll as individuals, up to 5 business days (cached copy of 16 Dec).
- BGR, [Can You Buy A Decent Android Phone For Under $100 In 2026?](https://www.bgr.com/2240288/android-phones-under-100-dollars-2026/) (24 Aug 2026): used Galaxy A15 US$100, A52 US$92 on Swappa.
- Google, [Target API level](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en): new apps must target Android 16 (API 36) since 31 Aug 2026; `android/` targets SDK 36.
- Google, [Set up an open, closed, or internal test](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en): email lists, Google Groups, opt-in link.
- Google, [Test in-app billing with application licensing](https://support.google.com/googleplay/android-developer/answer/6062777?hl=en): license testers buy without being charged (cached copy of 8 Dec).
- Earlier store reads behind the rules here: [app-stores.md](../design/app-stores.md) (25 Nov), [free-part.md](../design/free-part.md) (14-16 Dec).
