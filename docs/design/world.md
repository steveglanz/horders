# Horders: world bible and voice guide

*Design, 27 Nov 2026. Checkpoint 1 of the vision v2 plan ([roadmap.md](roadmap.md), "1.0: the road to launch"; [vision/vision.md](vision/vision.md) section 3). Pillar 5: one world, one voice, honestly made.*

**Status: settled for the rename work (27 Nov 2026).** Steve said not to wait on him, so the names here are approved by design and queued; he can veto any of them. The game's title stays Horders until he decides (rename-map.md section 8). Sample lines are drafts: the line-writing pass shows Steve the first batch of about 50, without blocking on it. New names are in [rename-map.md](rename-map.md), with the searches behind them. Ids in code never change; only display text does.

**How to use this file.** Any PR that adds or changes a name, a line of text, a foe, a place or a sound checks it against this page first and says so in the PR body. If something here and the roadmap disagree, the roadmap wins and this page gets fixed.

---

## Part 1: the world bible

### The world in one paragraph

The surface has gone cold. Long ago a family of fire-kings and fire-mothers, **the Furnace Court**, pulled every flame in the land down into one mountain-sized furnace, **the Hoard**, and sealed themselves inside with it. They did not need it. They wanted it. Above, the last town, **Wick**, huddles round one guttering hearth. You are a **delver** from Wick. You go down into the Hoard, steal fire from the Court and carry it home as **embers**. Each ember you bring back keeps Wick alive one more night and lights one more of its buildings. The Court notices. The Court minds.

### Three facts every writer must know

1. **The Court are hoarders, not monsters.** They are greedy, grand and very old. They talk down to you. They are a little funny because they are so sure of themselves. They are never sad, never tragic, and never explained at length.
2. **Fire is the only thing that matters.** Embers are stolen fire. Your class's power is fire put to work. Water is the one thing the Court fears, which is why every interrupt is called **Quench**. Cold is what happens when fire is lost.
3. **Clay against iron.** *Everything the Court made is fired clay*: terracotta, glaze and stoneware, glowing through cracks, and it shatters when it breaks. *Everything Wick made is iron, cloth and brass*: dented, patched, warm. If you can't tell which side something is on by its material, it is designed wrong. (Art: [vision/proposal-art.md](vision/proposal-art.md). Sound: clay, iron, fire, water and steam, glass and bells.)

### The Furnace Court

A family, not an army. The members below are the bosses. Their creatures are fired by the Kiln Mother and sent where they are needed. Names marked *new* are proposals from the rename map.

| Member | Where | Who they are, in one line | How they talk |
|---|---|---|---|
| **Grandmother Slag** | The Crucible (raid, held for a season) | The matriarch. She hoarded the first fire, before Wick had a name, and she has never let go of anything since. | Slow, certain, bored by you. |
| **The Furnace Regent** | The Flue (raid, held for a season) | Rules in Grandmother's name while she sleeps, and hands out burning Decrees to prove it. | Pompous, official, "by order of". |
| **The Kiln Mother** | The Kiln Depths | Fires every clay creature in the Court. The Kiln is the Hoard's mouth, so she is the first member you meet and the one who knows you best. | Proud of her "pots"; calls you "little thief". |
| **Dowager Bellows** *(new; was Maelra)* | The Drowned Foundry | Her bellows-works drowned when the river broke in. She is soaked, steaming and in a very bad Temper. | Fussy, put-upon, house-proud about a flooded house. |
| **The Glass Heir** *(new; was the Lensmother)* | The Glarewell | The vain youngest, who watches the cold world through great lenses and Brands whatever she sees. | Curious, spoiled, bored easily. |
| **The Banked Queen** *(new; was Nhevra)* | The Coldmarrow | She banked her fire to sleep through the ages and woke to find it cold. She wants yours. | Quiet, hungry, the only one who isn't funny. |
| **Aunt Ebb** *(new; was Hessa)* | The Wrackline | Runs the underground quay where stolen fire came in by barge. She holds the drain and keeps whatever floats. | Brisk, a dockside bargainer, "dear". |
| **The Iron Uncle** *(new; was Ondrel)* | The Hammerdeep (group dungeon) | The Court can't forge iron, so he collects Wick's: stolen anvils, tools and armor he wears a size too big. | Boastful, a collector showing off. |
| **Uncle Glut** *(new; was Old Vorhulm)* | The Strongroom (the Hoard raid) | Keeps the Court's strongroom and eats the embers he is meant to guard. | Greedy, chewing, delighted. |
| **Cousin Fork** *(new; was Ysmeret)* | The Ashvents (held) | A forked flame who argues with herself and splits the room in two. | Two voices that finish each other's lines. |
| **Cousin Stamp** *(new; was Oskel)* | The Pressworks (held) | Stamps the Court's mark on everything that leaves the works, including delvers. | Clipped, bureaucratic, "next". |
| **The Colossus** *(shortened)* | The Smeltery (raid, held) | Not family: the Kiln Mother's largest firing, a clay giant with a plated front. | Doesn't talk. It groans like a cooling kiln. |

**The rule for Court names:** a family title plus one plain English word tied to what they do (Aunt Ebb, Uncle Glut, Cousin Stamp), or "The" plus one plain word plus the title (The Kiln Mother, The Glass Heir). Titles in use: Grandmother, Mother, Regent, Dowager, Heir, Queen, Aunt, Uncle, Cousin. No invented personal names.

### Wick, the last town

Wick is one fixed scene at night: a square of iron-roofed houses round **the Hearth**, with the mouth of the Hoard at the bottom of the hill. It is the hub. Buildings stay dark until their system unlocks, and each one is one system (layout, unlocks and build plan: [town.md](town.md)):

| Building | What it holds |
|---|---|
| **The Hearth** | The middle of town and the Play button. It burns brighter as you bring embers home. |
| **The Forge** | Gear upgrades, paid in embers (the one currency sink). |
| **The Notice Board** | Quick Delve (the daily seed), Boss Rush and the Weekly Cache. |
| **The Journal** (kept by the Hearthkeeper) | Where each Treasure drops, foes met, titles earned. From hour 2. |
| **The Trade Hall** | One hall for the five trades (a window each): class, talents, ability options. *(11 Dec: one building, not one per class; [town.md](town.md).)* |
| **The Long Hall** *(new)* | Where delvers meet to go down together: co-op and the world boss. |

**People of Wick.** The **Hearthkeeper** is an old woman who kept the last coal alight. She is the only voice in town: dry, warm, short with words. Bots who fill your party are Wick folk with a trade and a first name ("Anvil-smith Brenna", "Coal-carrier Tam"), never "Hero 2". First names are short, old, ordinary ones: Brenna, Tam, Hal, Edda, Wyn, Pell, Ruth, Mags, Ossie, Jory, Nell, Abe. Never a famous fantasy or Warcraft name.

### The five trades (classes)

Each class is one of Wick's fire trades. Its kit, colour and sound come from that trade. Each has one signature verb (roadmap, "What changes").

| Class | Trade | One line | Verb | Material and sound |
|---|---|---|---|---|
| **Emberwright** | Coal-carrier | Carries live fire from hearth to hearth, and can throw it. Every new delver starts here. | Overheat | Brass tongs, a coal-pan; crackle and roar |
| **Bulwark** | Anvil-smith | Holds the line with a shield that was an anvil's face. The only tank. | Parry | Iron; deep rings and clangs |
| **Lumen** | Lamp-bearer | Carries the lamp that keeps a party alive in the dark. The healer. | Light motes | Brass lamp, glass; bells and chimes |
| **Cutwick** *(new; was Duskblade)* | Lamp-snuffer | Trims wicks and puts out lamps for a living, so works best in the dark and from behind. Born thief. | Snip (was Backstab, a WoW Rogue ability) | Shears, cloth; snips, hisses, soft steps |
| **Slagbinder** | Foundry gunner | Pours slag into a hand cannon and makes the Court's own clay brittle. | Charged shot | Iron barrel; thump, hiss, crack |

### The layers of the Hoard (places)

The Hoard goes down in layers. Each place is one layer, has one Court member, one landmark room, two accent colours on top of the shared palette ([vision/vision.md](vision/vision.md) section 7), and its own foes (no two places share a trash list, roadmap). The **launch places** are the five solo layers and the Hammerdeep, plus the Strongroom if Checkpoint 5 is on time.

| Place | Layer | One line | What the floor does |
|---|---|---|---|
| **The Kiln Depths** | The mouth | Where the Kiln Mother fires her pots. Hot, close, orange through cracks. | Fire on the floor, gold safe spots |
| **The Drowned Foundry** | Second | The river broke in and drowned the Court's bellows-works. Steam, standing water, sunk machinery. | Steam vents boil off Temper |
| **The Glarewell** | Third | The lens-tower where the Court watches the cold world above. White glare, black shadow, pillars. | Hide from the Glare behind pillars |
| **The Coldmarrow** | The bottom | Where even the Court's fire died. Frost on clay. Your coal is the only light. | Keep your coal alight |
| **The Wrackline** | Off the side | The underground quay where stolen fire was shipped in. Rafts, barges, black water. | Stay on your raft when the Ebb pulls |
| **The Hammerdeep** | Group dungeon | The Iron Uncle's armoury of stolen Wick iron, the one place below with iron in it. | Tank holds, party stays behind |
| **The Strongroom** *(new; the Hoard raid)* | The vault | Where Uncle Glut keeps (and eats) the Court's embers. The goal of the whole game. | Raid: roles, swallowed allies |
| **The Ashvents** | Held (a season) | Twin vents where Cousin Fork burns in two places at once. | Fill each gold vent |
| **The Pressworks** | Held (a season) | Cousin Stamp's presses, where the Court's mark is struck. | Take turns under the press |
| **The Crucible** | Held (raid) | Grandmother Slag's own pot, the oldest fire in the Hoard. | Molten lanes, a ladle |
| **The Smeltery** | Held (raid) | Where the Colossus was fired and still stands. | Hit its back, not its plates |
| **The Flue** | Held (raid) | The great chimney the Regent rules from. | Pass the Decree |

"The Hoard" means the whole furnace and nothing else. The raid that used to share the name is the Strongroom (rename map).

### Foes: what the Court sends

Every Court foe is a fired-clay creature from the Kiln Mother's kiln, built from one of 8 jobs (charger, spitter, shielder, caster, mender, bomber, swarmling, brute; roadmap). Each place re-glazes 4 or 5 jobs and adds one twist foe. **Naming rule for foes:** name it for the pot or clay thing it is, or for its job in plain words (an Urn Warden, a Spout, a Sherd swarm), never with an Ember-, Cinder- or Ash- prefix. Today's foes get their final names in the job pass: the Kiln's are done (Checkpoint 3, [kiln-foes.md](kiln-foes.md)), the Foundry's too (Checkpoint 5, [foundry-foes.md](foundry-foes.md)), the Glarewell's too ([glarewell-foes.md](glarewell-foes.md)), the Coldmarrow's too ([coldmarrow-foes.md](coldmarrow-foes.md)), the Wrackline's too ([wrackline-foes.md](wrackline-foes.md)), and the Hammerdeep's ([hammerdeep-foes.md](hammerdeep-foes.md)); the held places and raids come back to theirs later. Each one's place in the world:

| Place | Foe (today's name) | Its place in the world |
|---|---|---|
| Kiln | **Hound** (charger; was Cinderhound) | A clay hound, the Kiln Mother's favorite firing; hunts in packs and lunges down a red line. |
| Kiln | **Urn Warden** (brute; was Hollow Warden) | A tall hollow urn that guards doors and slams the floor. |
| Kiln | **Crock** (caster; was Cinder Brute) | A heavy crock of a thing whose Ground Pound is a blue cast: Quench it. |
| Kiln | **Spout** (spitter; was Ember Spitter) | A spouted pot that lobs fire from a distance. |
| Kiln | **Censer** (mender; was Ember Acolyte) | A censer that mends the Crock; break it first. |
| Kiln | **Wall Crack**, **Sherd** (the Kiln's twist; were Hollow Rift, Ashling) | A crack in the kiln wall that spills sherds until it breaks. |
| Kiln | The Taster (named) | Uncle Glut's taster, sent up to eat stolen embers first. |
| Kiln | Kiln Bellows | The Kiln Mother's bellows, part of her fight. |
| Foundry | **Glass Warden** (caster) | A glazed guard whose Mirror Ward throws your damage back: Quench it. |
| Foundry | **Sluice Crawler** (bomber) | Crawls out of the flood and leaves a bursting ring that mends any foe inside. |
| Foundry | **Ballast** (brute) | A drowned weight that anchors when you're close. |
| Foundry | **Kettle** (charger; was Ashbuck) | A waterlogged kettle that builds a head of steam, shows its lane and runs it. |
| Foundry | **Platter** (shielder; was Ashwall) | A great clay platter carried as a shield; it shelters whatever stands behind it. |
| Foundry | **Twin Jug** (the Foundry's twist; was Ember Twin) | Two jugs fired together; break them together or one relights the other. |
| Glarewell | **Inkpot** (swarm; was Shade) | A black-glazed pot that is hard to hit in shadow; pull it into the light. |
| Glarewell | **Lensbearer** (caster), **Lampeye** (spitter) | The Glass Heir's lens and lamp: they look, and what they see burns. |
| Glarewell | **Brandkeeper** (bomber) | Marks you with a Brand that bursts. |
| Glarewell | **Twin Lamp** (the Glarewell's twist) | Two lamps with a beam of light between them; break one to end it. |
| Coldmarrow | **Rimehound** (charger), **Frost Jar** (brute; was Frost Warden) | Clay gone cold: brittle, slow to crack unless warmed by your coal. |
| Coldmarrow | **Snuffer** (swarm), **Hoarfrost Weaver** (caster) | The Banked Queen's servants: they drink light and weave frost. |
| Coldmarrow | **Dimhorn** (the Coldmarrow's twist) | A horn that hangs in the dark and calls the pack; keep it in your coal's light and it can't sound. |
| Wrackline | **Shoal Lurker** (charger), **Barge Hauler** (caster) | Aunt Ebb's dock crew: swimmers that can't climb a raft, and a hauler who yanks you off yours. |
| Wrackline | **Bilge Pot** (spitter), **Bollard** (brute) | The quay's own clay: a bailing pot that lobs bilge, and a mooring post that walks; the Ebb drags them to the drain. |
| Wrackline | **Conchblower** (the Wrackline's twist) | A horn that brings the Ebb sooner; Quench its call. |
| Hammerdeep | **Anvil Guard** (caster), **Banded Jar** (brute) | Court clay fitted with stolen Wick iron, the Iron Uncle's pride: a guard with an anvil for a fist whose Ground Pound you Quench, and a jar bound in iron hoops that slams the floor. |
| Hammerdeep | **Andiron** (charger), **Solder Pot** (mender) | Stolen hearth iron: andirons that run in pairs like the dogs they are, and a pot of hot solder that mends whatever leads its pack. |
| Hammerdeep | **Scrap Bin**, **Filings** (the Hammerdeep's twist) | A bin of stolen scrap that spills iron filings until it breaks. |
| Ashvents | **Clinker** (charger), **Chimney Pot** (spitter), **Fire Screen** and **Firebox** (casters), **Smoker** (bomber) | The clay of Cousin Fork's vents: clinker that runs, chimney pots that lob, a screen that throws your fire back, a firebox that pounds, a smoker that leaves a mending ring (batch 5, ashvents-foes.md). |
| Ashvents | **Split Pot** (the Ashvents' twist) | One pot split in two, like Cousin Fork: break both halves together. |
| Pressworks | **Mallet** (charger), **Hand Press** (caster), **Grease Pot** (mender), **Press Weight** (brute) | The clay tools of Cousin Stamp's presses (batch 5, pressworks-foes.md). |
| Pressworks | **Mould**, **Blank** (the Pressworks' twist) | A mould that stamps out blanks until it breaks. |
| Crucible | **Dross** (charger), **Skim Pot** (bomber), **Stirrer** (caster), **Spill Pan** and its **Drips** (twist) | Grandmother Slag's pot: molten dross, a pot that skims, the great stirrer, a pan that spills (batch 5, raid-foes.md). |
| Strongroom | **Coal Scuttle** (brute), **Tally Jar** (mender), **Strong Jar** (caster), **Tithe Pot** (twist) | Uncle Glut's vault: the coal he hoards, the jars that count and keep it, and a tithe pot in two halves. |
| Smeltery | **Billet** (charger), **Tap Pot** (spitter), **Platehand** (caster), **Flywheel** and its **Swarf** (twist) | Where the Colossus was fired: hot billets that run their lane, tapping pots, a plated hand, a wheel that throws off swarf. |
| Flue | **Soot Brush** (charger), **Crier** and **Beadle** (casters), **Damper** (twist) | The Regent's chimney and its clay officials: brushes from the sweeps' gallery, a crier and a beadle "by order of", a damper in two halves. |
| Raids | Craw, Slagling | Parts of Uncle Glut and Grandmother Slag's fights. |

Since batch 5 step 2 (15 Dec 2026) every one of the 12 places has its own list; tests/variety.test.ts fails if two share a pack or a foe.

### Systems, in the world

One word, one meaning (vision rule 5). Each system has a reason to exist in the world. Words marked *new* are rename-map proposals.

| Word | What it is in the world |
|---|---|
| **Embers** | Stolen fire you carry home. The only currency. You keep what you carried whether you win or lose. Never experience: that is always "experience" or "XP". |
| **Heat** | The Emberwright's resource: fire you are holding. (The daily twist that was also called Heat becomes the Court's Mood.) |
| **Quench** | Water thrown on a cast. The Court fears water, so it breaks their spells. |
| **Sparks** *(new; were in-run talent cards)* | Little fires you catch as you level in a delve. Gone when the delve ends. |
| **Run level** *(batch 16 step 5a; was "Delve level")* | Your level for this run only: the badge top left and the end screen tile say "Run Lv"; the badge fills with XP. Starts over each delve (any Sparks at the entrance raise it before the first fight); each new one brings a Spark. "Lv" alone is always the hero's level. |
| **Talents** | Your trade's permanent tree. Nothing else is called a talent. |
| **Relics** | One thing of the Court's you pick up after the door guard (1 of 2). Lasts the delve. |
| **Blueprints** | Plans you steal from bosses and named foes. Each adds a Spark, Relic or Fusion to your pool for good. |
| **Treasures** *(new; was Heirlooms)* | About 40 named things of the Court's, each tied to a place, each one changes a rule. A second copy raises its rank, up to 3 ([treasures.md](treasures.md)). |
| **The Forge** | Where Wick's smith uses your embers to improve gear. |
| **Grit** | Help that builds after losses in a row: Wick's stubbornness. |
| **Omens** | Rules the Court sets for a tier or a week ("foes cast faster"). |
| **The Court's Mood** *(new; was the Day's Heat)* | One gentle twist each day, the same for everyone: "The Court is restless today." |
| **Delver's Keys** | The endgame ladder past the tiers: keys cut by delvers to go deeper, faster. |
| **Quick Delve** | The daily seeded run on the Notice Board. |
| **The Weekly Cache** | Wick's shared store, filled by your wins that week. |
| **Old Tricks** *(new; were boss Echoes)* | A boss falls back on a move from her other version in her last stage. The Court are old and repeat themselves. |
| **Boil-over** *(new; replaces Burnout)* | The visible enrage at 90 s: the boss boils over. |
| **The Hoard stirs** | The "dungeon stirs" reactions, now said of the one Hoard. |

---

## Part 2: the voice guide

### Three voices

| Voice | Who | Sounds like | Length |
|---|---|---|---|
| **The Court** | Boss taunts (about 100, chosen by what happened in the run) | Grand, old, greedy, condescending, dryly funny. Speaks of "my kiln", "my pots", "our fire". Calls you "little thief", "delver", "dear" (Aunt Ebb). Never explains the plot. | 12 words or fewer |
| **The Hearthkeeper** | Wick's one voice (about 30 lines that react to progress) | Dry, warm, practical, few words. Says what matters and stops. Never cheers. | 15 words or fewer |
| **The game** | Tips, buttons, tooltips, loss and win screens, store text | Plain, second person, imperative. Tells you what to do, with exact numbers. Never in character. | Tips 20 words or fewer; buttons 1 or 2 words |

### Rules for every line

1. **Concrete over grand.** Name a thing you could hold or see: a pot, a coal, a ladle, a raft. "Mind the pots" beats "Beware the ancient guardians".
2. **Short.** Inside the lengths above. One idea per line. No line needs a second sentence to make sense.
3. **Funny by being sure of itself, never by joking.** The Court is funny because it takes itself seriously. No puns on purpose, no winks at the player, no pop-culture lines, no "lol"-style UI ("Oops!").
4. **Dark, never grim.** Cold, hunger and loss are in the world; gore, despair, death speeches and cruelty to Wick are not.
5. **The game voice is never in character.** A tip says "Quench the blue cast." It never says "The ancient flame stirs; heed its call."
6. **Exact numbers in the game voice.** "Take 60% less damage for 6 s." Not "greatly reduces damage".
7. **US spelling in player text** (armor, color). Player text already uses "armor" (sim/content/classes.ts:65); code comments mix both, which doesn't matter. The slop sweep checks player text.
8. **No exclamation marks** in the Court's or Hearthkeeper's voice, and at most one in the whole game voice per screen.
9. **Sentence case** for buttons and headings ("Delve again", not "DELVE AGAIN" or "Delve Again"), except proper names.
10. **No em-dashes or ellipses for drama.** Use a full stop.

### Banned words (they read as generated)

Never in any player-facing name or line. The list is enforced by one editor (and, once Checkpoint 2 has text tables, by a unit test over sim/content).

- **From the vision (rule 4):** ancient, eldritch, arcane, void, titan, shadow- (as a prefix or compound), -heart (as a suffix), -breaker, -bane, doom-.
- **Added here:** abyss, abyssal, celestial, infernal, primal, primordial, ethereal, mystic, mystical, nexus, essence, realm, destiny, chosen, forsaken, cursed, unholy, soul-, blood- (as prefix), -born, -forged, -sworn, everlasting, eternal, legend/legendary and epic (except as the Steve-picked rarity names), unleash, embark, journey, adventure (in store or UI text), "rise of", "dawn of", "age of".
- **Shapes, not words:** made-up syllables (Nhevra, Ysmeret), apostrophes for flavor (Ka'zul), fake Latin, "-ia" or "-or" endings on invented words, double vowels for exotic feel (Aaeron), and any "Adjective-noun of the Noun" chain ("Blade of the Endless Night").
- **Fire-word budget:** *ember* means the currency and stolen fire. No new name uses Ember-, Cinder-, Ash- or Smolder- as a prefix. Today's content leans on them hard (grep over sim/content names: Slag 31, Cinder 21, Ember 16, Ashbuck 9), and that repetition is itself a "generated" tell.

### Never from WoW, Blizzard, D&D or Azeroth Survivors

Vision rule 7, with the near-misses found so far. Search every new proper name or coined word on wowhead.com, warcraft.wiki.gg and wowpedia before it merges, and on the web as "<name> game" (method: /mnt/project-files/horders/design/wow-name-audit.md; Steve 21 Nov: ordinary English words WoW happens to use may stay).

| Don't use | Because | Source |
|---|---|---|
| Hearthstone, "Hearth" as a recall or travel | Blizzard's card game and WoW's recall item | [warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Hearth_Stone) |
| Heirloom(s) | A WoW item system since 2008 | [warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Heirlooms), [Blizzard](https://worldofwarcraft.com/en-us/news/17862500) |
| Keystone, affix, Mythic+, Great Vault | WoW's dungeon ladder and weekly chest | vision rule 7 |
| Lamplighter(s) | A WoW: The War Within faction (Lamplighter Kaerter, Lamplighter Recruit) | [warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Lamplighter_Kaerter), [warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Lamplighter_Recruit) |
| Duskblade | A Dungeons & Dragons 3.5 base class (Player's Handbook II) | [Wikipedia](https://en.wikipedia.org/wiki/Player%27s_Handbook_II), [3.5 SRD page](https://drinkinganddragons.com/d20/srd/classes/duskblade.htm) |
| "The Counting House" | A Baldur's Gate 3 location; WoW has Orgrimmar and Tradewinds Counting Houses | [bg3.wiki](https://bg3.wiki/wiki/The_Counting_House), [warcraft.wiki.gg](https://warcraft.wiki.gg/wiki/Orgrimmar_Counting_House) |
| Any WoW zone, raid, class ability or named character | Steve's rule | wow-name-audit.md |

### Do and don't

| Don't | Do | Why |
|---|---|---|
| Titanheart Hauberk | The Kiln Mother's Apron: *she never once wiped her hands.* | A maker and one line beats prefix plus slot (items.ts:107-132 is deleted) |
| Nhevra, the Cold Hearth | The Banked Queen | A title and a real word you can picture |
| Shadow of the World Boss | (named with Season 1) | "Shadow" is banned filler |
| "Defeat!" | "You carried home 34 embers." | The loss screen is never empty (pillar 3) |
| "Embark on an epic journey into the depths" | "Steal fire from a furnace full of greedy kings." | Store text uses the pitch, not genre filler |
| "The ancient guardian awakens!" | "Warden ahead. Step out of the red." | Game voice: what to do |
| "Choose a talent" | "Catch a Spark" | One word, one meaning |
| Hero 2 | Anvil-smith Brenna | Bots are Wick folk |

### Sample lines (drafts for Steve, not final)

These set the voice. The first batch of about 50 goes to Steve to read (vision, risks); work doesn't stop for it.

**The Kiln Mother**
- Back again, little thief? You still smell of my kiln.
- Mind the pots. I fired every one of them.
- *(you fall)* Into the kiln with you. Everything comes out harder.
- *(she falls)* Take it, then. I can always make more than you can carry.

**Dowager Bellows**
- Wipe your feet. Oh, what's the point now.
- *(her Temper builds)* Do you know what the damp does to my bellows?

**The Glass Heir**
- Hold still. I want to see what all the fuss is about.
- *(you hide behind a pillar)* I can wait. I'm very good at looking.

**The Banked Queen**
- Shut the door. You're letting the warm in.
- *(your coal goes out)* There. Isn't that better.

**Aunt Ebb**
- Everything that floats down here is mine, dear. That includes you.

**Uncle Glut**
- Is that for me? It's always for me.

**The Furnace Regent**
- By order of the Regent, acting for Grandmother, who is asleep: burn.

**Grandmother Slag**
- I hoarded fire before your town had a name.

**The Hearthkeeper**
- *(first launch)* The Court took the fire. Go down and take some back.
- *(after the Quench lesson)* It fears water. Of course it does.
- *(first ember home)* Bring more.
- *(after a loss)* You came back. That's the part that counts. The embers help.
- *(the Forge lights)* The smith says the Forge is warm enough to work. Don't tell her I said thank you.
- *(idle in town)* Sit a minute. The fire's not going anywhere. That's the trouble.

### The first-hour word list

No more than about 10 game words in the first hour (vision rule 6), each arriving with its system, one line and one reward:

1. Wick, 2. the Court, 3. the Hoard, 4. embers, 5. Quench, 6. Sparks, 7. the Kiln Mother, 8. the Forge, 9. Relics, 10. the Notice Board (Quick Delve).

Everything else (Talents, Blueprints, Omens, Treasures, the Journal, Grit, Keys) waits for its slot on the unlock curve (vision section 4).

### Checklist for a PR that adds text or a name

- [ ] It fits a row of this page (a Court member, a place, a trade, a foe job or a system).
- [ ] New names are in rename-map.md with their searches.
- [ ] No banned word or banned shape; no Ember-, Cinder-, Ash- or Smolder- prefix.
- [ ] The line is in one of the three voices and inside its length.
- [ ] Steve has seen the batch it belongs to (he can veto; work doesn't wait).
