# Store privacy answers (batch 4 step 7, 15 Dec 2026)

Paste-ready answers for Apple's App Privacy section and Google Play's Data safety form, plus the iOS
privacy manifest that goes inside the app. **Nothing has been entered in either console; no account
exists.** Every answer names where it comes from in the code. When the game starts sending something
new, change this file, `ios/App/App/PrivacyInfo.xcprivacy` and `client/public/privacy.html` in the same
PR (the rule in `client/telemetry.ts`).

What the game stores, from the code (15 Dec 2026, main abfe8c1):

| Data | Where in the code | Migration (table) |
| --- | --- | --- |
| Anonymous account: random id + sign-in token | `client/cloud.ts` (Supabase anonymous sign-in) | Supabase auth |
| Cloud save of the hero | `client/cloud.ts` | 0001 (`hero_saves`) |
| World boss damage | `client/cloud.ts` | 0001-0003 (`world_bosses`, `boss_strikes`) |
| Delver's Keys best times, shown as class + level | `client/cloud.ts` | 0004, 0005 (`key_bests`) |
| Quick Delve best times, shown as class + level; times checked by replaying the run's inputs on the server, not stored | `client/cloud.ts`, `server/quick-delve.ts` | 0006, 0011 (`bounty_bests`) |
| Link codes and linked saves ("Play on another device") | `client/cloud.ts` | 0009 (`save_links`, `link_codes`) |
| Play statistics, on by default, Settings > Play stats Off stops them | `client/telemetry.ts` | 0010 (`play_events`, kept 13 months: `prune_play_events`) |
| Delete my account removes all of the above | `client/main.ts` (Settings button), `client/cloud.ts` `deleteAccount` | 0008 (`delete_my_account()`) |

Play statistics events (the `EVENT_NAMES` list in `client/telemetry.ts`): `app_open`, `tutorial_step`,
`run_start`, `fight_end`, `run_end`, `draft_pick`, `ability_option`, `system_seen`, `quit_mid_run`,
`session_end` (with error, lost-3D and freeze counts and up to a few 80-character error messages).
`offer_viewed` is a reserved name that nothing in `client/` sends today (checked with grep on 15 Dec).
**Changed 17 Dec 2026 (batch 10 step 5):** the store apps now send `purchase` (kind broken/restored/
pending/refunded, no price or ids) and the server keeps the store's purchase id per account
(`seal_purchases`, migration 0013, live since some day between 18 and 25 Dec 2026, empty until a sale). It only happens once `horders.seal` is on sale, so
before C9 (closed-test.md) these answers and the manifest add **Purchase History** (Apple: linked to
the user, App Functionality + Analytics, not Tracking; Google Data safety: Financial info > Purchase
history, collected, not shared, required for the unlock). Not done yet: that is part of the store
listing work, with Steve's products. Each event carries the
anonymous account id, a random session id, the build and the platform (web, ios, android). No name,
email, IP address, location, contacts, advertising id or device id is read or sent.

Not collected: co-op moves go device to device over WebRTC (`client/net/party.ts`) and are not stored;
the handshake passes through Supabase only to connect. No ads SDK, no analytics SDK, no crash SDK: the
app is Capacitor 8.6.3 with no plugins beyond core (`package.json`).

## 1. iOS privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`)

Added in this PR and listed in the App target's Copy Bundle Resources
(`ios/App/App.xcodeproj/project.pbxproj`), so it ships inside the app.

- `NSPrivacyTracking` false, `NSPrivacyTrackingDomains` empty: no tracking (see section 2).
- `NSPrivacyAccessedAPITypes` empty. The app's own Swift code (`AppDelegate.swift`,
  `SceneDelegate.swift`) is the Capacitor template and calls no required-reason API. Capacitor's own
  framework ships a `PrivacyInfo.xcprivacy` that also declares none
  ([capacitor/ios/Capacitor/Capacitor/PrivacyInfo.xcprivacy](https://github.com/ionic-team/capacitor/blob/main/ios/Capacitor/Capacitor/PrivacyInfo.xcprivacy)).
  Capacitor's docs say a manifest entry is needed for plugins such as `@capacitor/preferences`
  (UserDefaults); we use none ([Capacitor privacy manifest](https://capacitorjs.com/docs/ios/privacy-manifest)).
  The game's own storage is the WebView's localStorage, which is not one of Apple's native API categories.
- `NSPrivacyCollectedDataTypes`: the five types in the Apple table below, all linked, none tracking.
  Constants checked against Apple's lists of
  [data types](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacycollecteddatatypes/nsprivacycollecteddatatype)
  and [purposes](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacycollecteddatatypes/nsprivacycollecteddatatypepurposes) (read 15 Dec 2026).

Check after the first archive: Xcode > Product > Archive, then Generate Privacy Report in the Organizer
(Apple's [Describing data use in privacy manifests](https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests)).
The report should list exactly the five types below.

## 2. Apple App Privacy (App Store Connect)

Definitions from Apple's [App privacy details](https://developer.apple.com/app-store/app-privacy-details/), read 15 Dec 2026.

**Do you or your third-party partners collect data from this app? Yes.**

| Category > Data type | Linked to the user | Used for tracking | Purposes | Comes from |
| --- | --- | --- | --- | --- |
| Identifiers > User ID | Yes | No | App Functionality, Analytics | anonymous account id, `client/cloud.ts`; also on every `play_events` row |
| User Content > Gameplay Content | Yes | No | App Functionality | 0001, 0004-0006, 0009, 0011 tables above |
| Usage Data > Product Interaction | Yes | No | Analytics | `play_events` (0010): opens, opening steps, delves, fights, picks |
| Diagnostics > Crash Data | Yes | No | Analytics | `session_end` error counts and short error messages (`client/telemetry.ts`) |
| Diagnostics > Performance Data | Yes | No | Analytics | `session_end` lost-3D and over-2-second freeze counts |

Why each call:
- **Linked: Yes for all.** Apple: data is linked unless direct identifiers such as a user ID are
  stripped before collection. Every row carries the anonymous account id (that is how Delete my
  account finds it), so it is linked even though the account has no name or email.
- **Tracking: No.** Apple's tracking means linking with other companies' data for ads or ad
  measurement, or sharing with a data broker. We do neither, there are no ads, and no data leaves
  Supabase (server), Netlify (site) and Google STUN (co-op connect only).
- **Play stats are disclosed even though they can be turned off.** Apple's optional-disclosure
  exemption needs all of its criteria, including that the user chooses each time; an on-by-default
  setting does not meet that, and Apple says data collected on an ongoing basis must be disclosed.
- **Not collected:** contact info, health, financial info, location, sensitive info, contacts,
  user content other than gameplay, browsing or search history, device ID, purchases, advertising
  data, other usage data.
- IP addresses: not stored by the game. Supabase and Netlify may keep request logs to run their
  services (privacy page "Who handles the data").

**Privacy policy URL:** https://horders.netlify.app/privacy.html (client/public/privacy.html, last updated 14 Dec 2026).

## 3. Google Play Data safety

Definitions from Google's [Data safety help page](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), read 15 Dec 2026.

- **Does your app collect or share any of the required user data types? Yes.**
- **Is all of the user data collected by your app encrypted in transit? Yes.** Supabase is reached only over https (`client/cloud.ts`), WebRTC is always DTLS-encrypted.
- **Which account creation methods does your app support?** None that asks the user for anything: the
  account is anonymous and made automatically. Pick the option for apps without a sign-up or login
  screen if the form offers it; otherwise "Other" and say "anonymous account created automatically,
  no personal info".
- **Delete account URL:** https://horders.netlify.app/delete-account.html (client/public/delete-account.html). In the app: Settings > Delete my account.

| Category > Data type | Collected | Shared | Ephemeral | Required or optional | Purposes | Comes from |
| --- | --- | --- | --- | --- | --- | --- |
| Personal info > User IDs | Yes | No | No | Required | App functionality, Account management, Analytics | anonymous account id |
| App activity > Other actions ("such as gameplay") | Yes | No | No | Required | App functionality | cloud save, leaderboards, world boss, link codes |
| App activity > App interactions | Yes | No | No | Optional | Analytics | `play_events` (0010) |
| App info and performance > Crash logs | Yes | No | No | Optional | Analytics | `session_end` error counts and messages |
| App info and performance > Diagnostics | Yes | No | No | Optional | Analytics | `session_end` lost-3D and freeze counts |

Why:
- **Shared: No.** Google exempts transfers to a service provider that processes data on the
  developer's behalf; Supabase, Netlify and the Google STUN server are that.
- **Optional** for play statistics: Google allows it only if every user, on every device and region,
  can opt out. Settings > Play stats Off does that on web, iOS and Android (`client/settings.ts`,
  `telemetry.enabled`).
- All other data types: not collected.

## 4. If anything here changes

Adding ads, purchases, a name or chat, or any SDK changes these answers and the manifest. Ads SDKs
collect device ids and usually mean Tracking: Yes on Apple; purchases add Purchase History; a typed
name shown to others adds User-Generated Content to the age rating too.
