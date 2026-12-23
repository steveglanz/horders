# An honest world boss (23 Dec 2026)

Steve, 23 Dec: "The world boss dies just while we're offline because it says 1100 players fighting it? Who are these players?"

**They were our own automated checks.** `tools/cooprejoincheck.cjs` runs in every CI run and finishes a co-op delve in real browsers. It never cut off the game server, so its fresh browser signed up as a new player and struck the live boss. At 15:26-15:28Z on 23 Dec the live server showed 23,539,487 health and 1,165 fighters, then 23,479,491 and 1,167; CI run 51368127413 finished that check's delve at 15:27:23Z. The third boss, up since 13 Dec, had lost about 34.3M to 1,167 accounts: 29,400 each, about one delve an account. CI ran 638 times in that time. (The strikes table can't be read with the public key, so the share that is real people is not known.)

The boss never loses health by itself. Only a finished delve's strike lowers it.

**It also broke the boss for real players.** The server gives a boss 250,000 health for each account that struck the last one, so this one has 57.75M and the next would have about 290M.

## What changed in the client
- **No check reaches the live server.** Every script that opens the built game cuts off or stubs Supabase; `tests/live-server.test.ts` fails on one that doesn't. This also keeps the checks out of the play event log.
- **No hero count and no shared health on the card**, because both hold the checks' numbers. The card shows your own damage.
- **Your own goal** (`BOSS_SHARE`, sim/hero.ts): 250,000 damage earns the boss's Epic, whoever else is playing, once a boss (`bossPaid` on the save). That is the server's own size for one fighter. An early delve deals about 25,000 (horders-world-boss-credit), so about ten; the most a strike can count for is 168,000. A boss that falls first still pays everyone who struck it, but never twice.

Design call, open to Steve's veto: the goal's size, and one Epic a boss.

## What waits for Steve: migration 0020 (not applied)
`supabase/migrations/0020_honest_world_boss.sql` sizes a boss only by accounts that struck in two or more delves (a check's account strikes once), at least 500,000, and resizes the living boss the same way. Nothing is deleted. Until it is applied each player can still earn this boss's Epic, but the boss itself won't fall, so the next one never comes. Tested by `tools/securitysqlcheck.sh`.
