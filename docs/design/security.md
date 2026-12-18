# Security before anyone pays (audit, 18 Dec 2026)

Steve, 18 Dec 2026: "I think we should make sure there's some sort of security in place for db, connections, whatever. Right now this lives on netlify and it's public, and we're going to start asking people to pay for it at some point? We'll have to lock some stuff down." Same message: no outside feedback (cold testers, the closed test) until the game is "pretty much fully polished in our eyes".

What was checked, on main 69c1976: every file in `supabase/migrations/` (0001-0013), both Edge Functions (`server/quick-delve.ts`, `server/seal-verify.ts` + `sealcheck.ts`), what the client ships (`client/cloud.ts`, `client/net/*`, the built `dist/`), the site's response headers, and the live backend from outside with the same public key every player's browser holds (read-only calls that need no sign-in; nothing was written, no account made).

## The live backend today (probed 18 Dec 2026 ~00:25Z)

- Migrations **0001-0010 are applied; 0011, 0012 and 0013 are not** (`submit_bounty_checked`, `wipe_saves_for_launch` and the `seal_purchases` table don't exist; `bounty_bests` has no `checked` column; `key_bests` has `season`, `log_events` exists).
- **No Edge Function is deployed** (`/functions/v1/quick-delve` and `/functions/v1/seal-verify` answer NOT_FOUND).
- With only the public key: `hero_saves`, `boss_strikes`, `play_events`, `save_links`, `link_codes` answer "permission denied"; `key_bests` and `bounty_bests` answer `[]` (granted, but RLS with no policy hides every row); `world_bosses` is readable by design; `spawn_world_boss`, `delete_my_account`, `load_save`, `log_events` and the other player functions refuse anon.
- Auth: anonymous sign-ins on, **email sign-up on** (the game never uses it), sign-up open. The game's sign-up call sends no CAPTCHA token, so CAPTCHA must be off (it would refuse every new player otherwise).
- Site: Netlify sends HSTS (with preload) but **no Content-Security-Policy, X-Frame-Options, X-Content-Type-Options or Referrer-Policy** (`curl -I https://horders.netlify.app/`).
- The GitHub repository `steveglanz/horders` is **public**.

## What is already right

- The browser only holds the **publishable key**. No secret key, service-role key or private key is in the repository or the build (searched for `sb_secret`, `service_role` keys, PEM blocks, JWTs, cloud keys). Edge Function keys live in Supabase secrets.
- Every table has RLS on; tables players shouldn't touch have no policies and their grants revoked. Every `security definer` function sets `search_path = ''`, takes the player from `auth.uid()` (never from the client), and is revoked from `public`/`anon` with explicit grants.
- The Quick Delve check (0011 + `quick-delve`) and the Seal check (0013 + `seal-verify`) are built the right way: only the secret key may write those rows, after the server replayed the run or asked Apple/Google itself. Both only need switching on.
- Players' names from other players are cleaned (`client/net/lobby.ts cleanAd`, server name filter) and drawn with `textContent`/`esc()`, not raw HTML.
- Edge Functions allow only the site's and the app's origins (CORS) and cap the body size.
- Store rules: account deletion in Settings + `delete_my_account` (Apple 5.1.1(v), Google), privacy page, privacy manifest, purchases through StoreKit / Play Billing with Restore (Apple 3.1.1), all code bundled (Apple 2.5.2).

## Findings, worst first

| # | What | Why it matters | Fix | Who |
|---|---|---|---|---|
| H1 | **Quick Delve board takes any time a script sends** (live `submit_bounty` is still 0006's: any time 40-1,800 s) | Anyone can top the daily board with a fake time | Apply 0011 and deploy `quick-delve` (both built) | **Steve** |
| H2 | **Free accounts are unlimited and unchecked** (anonymous sign-in, no CAPTCHA) | Every per-player limit below (one strike a minute, 2,000 events a day, one key post a minute) is per *account*; a script makes as many as it likes. Supabase's own advice for anonymous sign-ins is CAPTCHA ([Security of Anonymous Sign-ins](https://supabase.com/docs/guides/troubleshooting/security-of-anonymous-sign-ins-iOrGCL)) | Turnstile CAPTCHA on sign-up: Steve makes a free Cloudflare Turnstile site and turns CAPTCHA on in Supabase ([Enable CAPTCHA Protection](https://supabase.com/docs/guides/auth/auth-captcha)); we add the widget to the first sign-in, invisible. Also lower the anonymous sign-in limit per IP (default 30 an hour; [Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous) recommends CAPTCHA or Turnstile too). Our step first checks that the anonymous sign-up endpoint takes the Turnstile token on a scratch project | Steve (keys, settings) + us (client) |
| H3 | **World boss damage is what the client says** (capped 168,000 a strike, one strike a minute, per account) | One script on one account takes the live boss (47.6M of 57.8M left on 18 Dec) down in about 5 hours; with H2's free accounts, minutes. Everyone's boss Omen and reward rides on it | Short term H2. Real fix: the boss share is checked like Quick Delve (replay, or credit only from a run the server saw start) | us |
| H4 | **Delver's Keys board takes the level the client says** (+2 a post, one post a minute) | A script reaches Key 99 in under an hour | Server check of Key runs like Quick Delve (replay from inputs), or hide the board until it exists | us |
| H5 | **The Seal check is not live** (0013, `seal-verify`, four store secrets) | Already in the closed-test runbook (D3/F1-F2): must be live before the store products, or Google refunds purchases after 3 days | As runbook, in that order | **Steve** |
| H6 | **A Seal purchase moves to whichever save shows its Apple transaction id** | Someone who learns another player's transaction id (a shared screenshot of a receipt) could move their Seal to their own save | Bind purchases to the player: StoreKit's `appAccountToken` (a uuid from the player's id) set at purchase and checked in `seal-verify`; Google's `obfuscatedExternalAccountId` the same | us |
| M1 | **No security headers on the site** | No CSP means any script injection runs freely; the game can be framed by another site (clickjacking) | **Built in this PR**: `tools/headers.cjs` writes `dist/_headers` with a strict CSP (only the game's own script by hash, only our Supabase project), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP; `tools/shellcheck.cjs` fails CI on any CSP violation | us (done) |
| M2 | **`hero_saves` can be written straight through the table API** | Goes round 0012's "an older save can't replace a newer one" | **Built in this PR**: migration 0014 D1 | Steve applies |
| M3 | **New tables and functions are open by default** (Supabase grants anon/authenticated everything on new objects in `public`; key/bounty tables still carry those grants) | One forgotten `revoke` in a future migration opens a table or function to everyone | **Built in this PR**: migration 0014 D2-D3 (fails closed from now on) | Steve applies |
| M4 | **Co-op lobby and party signalling use public Realtime channels** | Anyone with the public key can join `horders-lobby`, see every open party and flood it (the free plan allows 100 Realtime messages a second for the whole project), so co-op can be made unusable | Private channels ([Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization)): RLS on `realtime.messages`, the client joins with the player's token and `private: true`; then Steve turns off "Allow public access" in Realtime settings | us + Steve (one switch) |
| M5 | **Board names are free text to a script** (the game only sends "Bulwark 12", but the server takes any letters) | Slurs on a public board; Apple 1.2 asks apps with user content for filtering and reporting | Server builds the name itself (class + level, or "A hero") and ignores anything else | us |
| M6 | **Email sign-up is on but unused** | The Auth API will send confirmation mail from the project to any address anyone types (spam, and it burns the project's mail limit) | Turn off the Email provider (Authentication > Sign In / Providers) | **Steve** |
| M7 | **The repository is public** (Steve's choice on 22 Nov, for free Actions; issues/PRs limited to collaborators, outside Actions need approval, main protected) | The whole game, the backend design and every check is readable; anyone can build and host the game. Nothing secret is in it (no keys), and the Seal is only on the store apps anyway (the web build stays open, Steve's call) | Steve's call, nothing needed now. Making it private ends free CI: GitHub Free includes about $12 a month of Actions for private repositories (~2,000 Linux minutes), and this repository's CI uses far more ([GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Recommended: keep it public until the store launch, then look again with the CI bill in view | **Steve** |
| L1 | `quick-delve` replays up to a 4 MB body before its one-a-minute limit | CPU per call; Edge Function calls count against the plan | Lower the body cap to what the longest real run needs, and refuse a second claim within a minute before replaying | us |
| L2 | Link codes have no wrong-guess limit | 8 characters from 31 (8.5 x 10^11), 15 minutes, one use: guessing isn't practical | None now | - |
| L3 | Single-player progress lives in the player's own save | A player can edit their own hero; that only changes their own game. The Seal's state lives on the server (0013), boards and the world boss are H1-H4 | Accepted | - |

## Order

Nothing here blocks polish work, and none of it needs outside players. Before a paid build reaches anyone: H1, H2, H5, H6, M2-M6 done; H3 and H4 checked or their boards hidden; M7 decided.

## Steve's short list (only Steve can do these; nothing is waiting on them now)

1. **Supabase > SQL editor**: run migrations in order `0011_quick_delve_check.sql`, `0012_save_wipe.sql`, `0013_seal.sql`, `0014_lock_down.sql` (each is safe to apply now; 0012 wipes nothing until `wipe_saves_for_launch` is called; 0014 only takes grants away). Then deploy the `quick-delve` Edge Function (`npx tsx tools/quickfn.ts`, deploy `supabase/functions/quick-delve/index.ts`). (H1, M2, M3)
2. **Supabase > Authentication > Sign In / Providers**: turn **Email** off. (M6)
3. **Cloudflare Turnstile** (free): make a site for `horders.netlify.app` and the app, put its secret in **Supabase > Authentication > Bot and Abuse Protection > Enable CAPTCHA protection** (provider: Cloudflare Turnstile), and send us the site key (public). Do this only after our client step lands, or new players can't sign in. (H2)
4. **Supabase > Authentication > Rate Limits**: lower anonymous sign-ins per IP from the default 30 an hour (our suggestion: 10; [Anonymous Sign-Ins](https://supabase.com/docs/guides/auth/auth-anonymous)). (H2)
5. **Supabase > Realtime > Settings**: turn off "Allow public access", only after our private-channel step lands. (M4)
6. The Seal's order from `docs/store/closed-test.md` (0013, four secrets, `seal-verify`, then products). (H5)
7. Later, not now: whether the repository stays public after launch (your 22 Nov choice kept CI free). (M7)
