# Your share in a bot party (batch 16 step 5zy, 21 Dec 2026)

The 5zv panel's three party testers said they could not see that they mattered: "with bots and 13k-HP elites I couldn't
tell I mattered" (casual, wants a damage share at the end), "the bots killed things whether I played or not" (survivors
fan), "bots did most of the damage, and aimed heals show +1 / +2" (co-op duo).

## Measured (main dd691a4)

`tools/partyshare.ts`: one hero plus the client's Fill bots, 8 seeds each (1-8), the panel's saves
(playtesters/reports/2026-12-19-batch16/heroes/casual-bulwark-l10.json and kid-ember-l9.json at Fill Ashvents t9;
skills/balance/heroes-r2/lumen/hero-t13-0.json at Fill Flue t12). Damage = `hit` events by hero; healing = effective
healing to other heroes (`World.healAllies`, the only path that heals a friend). Raw output: project files
horders/design/party-share-5zy/.

| Place | You | Play | Wins | Your damage (rooms / boss) | Your healing to others |
|---|---|---|---|---|---|
| Ashvents t9 | Bulwark | avg | 5/8 | 27% (29% / 26%) | 0% (bot Lumen heals) |
| | | casual | 2/8 | 29% (31% / 27%) | 0% |
| | | still | **0/8** | 15% (16% / 4%) | 0% |
| Ashvents t9 | Emberwright | avg | 4/8 | 54% (42% / 59%) | 0% |
| | | casual | 3/8 | 57% (45% / 65%) | 0% |
| | | still | **0/8** | 52% (42% / 53%) | 0% |
| Flue t12 | Lumen | avg | 6/8 | 28% (33% / 26%) | 100% |
| | | casual | 6/8 | 28% (33% / 26%) | 100% |
| | | still | **0/8** | 26% (34% / 22%) | 100% |

A party of 4 is 25% each. So the testers' read is wrong on the numbers: the player does at least a fair share (the
Emberwright more than all three bots together, the Lumen all the party's healing), and a still player's party loses
every run. What's missing is that none of this shows: the end screen shows only your own damage total, and every damage
number looks the same whoever dealt it.

**Aimed heal vs Sunmote ticks** (Lumen at Flue t12, AIM=1: the player re-aims at the most hurt friend whenever the aim is
spent, about 17-18 aims a run):

| Heal | Count (8 runs) | Median | p10-p90 | Share of friend's max health |
|---|---|---|---|---|
| Aimed heal (HEAL_AIM 15%) | 128-135 | +86 | +18 to +96 | median 15%; 16-19% land under half (friend nearly full) |
| Every other heal to a friend (Sunmote ticks etc.) | 2,200-2,600 | **+1** | +1 to +2 | 92-94% under 1% |

So the aimed heal is a real 15% heal, but it floats in the same 18 px green as about 20 times as many +1 / +2 ticks
(GameScene.healText), which is most likely what the co-op duo read (client not traced). Aim also helped wins: avg 7/8
with aim vs 6/8 without (8 seeds, within noise).

Side finding, not this step's: Fill Ashvents t9 wins on these saves are low (Bulwark casual 2/8, Emberwright 3-4/8).

## Options (card to Steve, 21 Dec)

1. An end-screen "Your share" line in party runs (damage and healing, a bar per hero).
2. The aimed heal drawn big on the friend; friend heals under 1% of their health draw no number.
3. Your hits in your own colour, bots' hits smaller and dimmer.
4. All three (recommended: display only, no balance change, each answers a different tester).

Build only Steve's pick.

## Built (22 Dec 2026): Steve picked "All three"

Steve, 22 Dec 07:05Z, while it was being built: "I don't think we should see bot damage numbers. Maybe only if they're
healing. We need to keep the ui tight." So option 3 became: your hits stand out, bots' hits draw no number.

- **Your share at the end.** `World.partyShare()` gives each hero's damage and effective healing to others
  (`Player.healDone`, counted in `healAllies`). The end screen's short lines carry `shareLine` right after a level (and
  a loss's blow and Key): "Your share: 57% of the damage", or with healing "Your share: 28% damage, 100% healing" (the
  longer "of the damage, 100% of the healing" was cut at 320 px). More shows a bar of the party's damage, a part per
  hero in its class colour, yours first and outlined, "You N% · Party", and each friend's share on its button.
- **The aimed heal drawn big.** Its number floats 30 px (`AIM_HEAL_NUM`, the bolt's green) over the friend from the
  `aimHeal` event; its own `heal` event (`aim: true`) draws nothing so it isn't doubled. A heal on another hero under
  `HEAL_SMALL` (1%) of their max health draws no number (`small: true`): the +1 / +2 Sunmote ticks. Heals still apply.
- **Your hits in your colour.** In a party run your damage numbers draw in `PARTY_NUM.mine` (gold #ffd27a, clear of the
  SIGNAL colours), 2 px larger. A Fill bot's hits draw no number. A co-op friend's crits draw 3 px smaller, ash grey at
  0.55 alpha (their taps drew none already).
- No balance or seeded change: event fields and a counter only.

Check: `tools/partyshare5zy.cjs` (Lumen + Fill bots at Ashvents t9, 390x844 and 320x568): your numbers gold, no bot
numbers, the aimed heal +60 at 30 px, the share line on the short end screen uncut, the bar in More. ALL PASS. Shots:
project files horders/design/party-share-5zy/shots/. Unit tests: tests/party-share-5zy.test.ts.

**23 Dec 2026 (step 5zzzzf).** "Show less" now goes back to the win screen it was tapped from, so a phone no longer passes
the short end screen that carried the line. More's own heading says it instead: "You 28%, 100% healing · Party". A tank's
says what it soaked: "You 20%, 61% soaked · Party" (`Player.faced`, the damage aimed at each hero before armour, shields and blocks).
