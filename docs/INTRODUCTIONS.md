# Introductions: what each stage brings in first

A planning aid for the tutorial. It's built from the data (`levels`, `spawns`, `enemies`, `drops`, `features`, `regions`, `turrets`, `summons`, the narrative `triggers` tab and `js/mapGen.js` for where Traders and Tinker's Rests can go), not from memory. The per-stage table is also in `data/narrative/introductions.csv`.

## How to read it

- **Run order.** A run plays the Cinderwood, then Hag's Causeway, then the Lost Vale. "Earlier rows" includes every row of the earlier regions, so a Stirge isn't new in Hag's Causeway.
- **Introduces** lists only what no stage in an earlier row has. Two stages in the same row can both introduce the same thing, because you play only one of them.
- **Certainly met by now** means the thing is on every battle stage of some row up to this one, so every path has fought it. **Might have met** means it's on some stage up to this row, but not on every stage of any row yet.
- **Enemies** come from the `spawns` tab: what actually spawns on the stage, not the `waves` summary columns. Egg Sacs count as enemies because you can and should shoot them. Thralls the Bog King raises and lizardmen the Iron Oracle calls are already on those stages.
- **Resources** are what the stage can give: drops of its enemies with a chance above 0, plus what its search spots can yield (the levels tab `mix_` counts, including 0-1 rolls such as Shells from a Shrub).
- **Turrets and summons** have no row gating in the data. All three turrets, at all five levels, and all four summons are there from the first battle. A region only swaps or adds turrets: the Peatjaw replaces the Cinderjaw in Hag's Causeway (the Cinderjaw is back in the Lost Vale), and the Scale Bulwark joins from region order 3.
- **Caveat on "certain".** A path can go through a Trader, Tinker's Rest or the village instead of a battle in that row, so "certain" assumes a battle in each row. Strictly, only things on row 1 and on the boss are guaranteed. Someone who visits every Trader and Tinker's Rest in rows 4 to 7 of the Cinderwood never fights a Grim Wolf before the Heartwood.
- **Fell Wilds** stages are always avoidable: the map check `fellAvoidable` guarantees a path round them.

## The Cinderwood

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Tornville Haunt | wilds | **Enemies:** Wolf, Bear, Stirge<br>**Enemy abilities:** flying (Stirge)<br>**Resources:** Gold, Peach Pits, Reeds, Feathers, Mossy Boughs, Snail Shells<br>**Search spots:** Tree search spot, Reed Patch search spot, Shrub search spot, Ruins search spot, Pond search spot<br>**Turrets:** Pebble Sprinkler, Poison Toader, Cinderjaw<br>**Summons:** Vulture, Squirrel, Bough Double, Slow Wisp<br>**Equipment and potions:** hidden find after a battle (item or pattern), potion belt, Healing (Faint) recipe known<br>**Twists and rules:** death ends the run |
| 2 | Gallows Copse | wilds | nothing new |
| 2 | Blackthorn Hollow | wilds | nothing new |
| 3 | The Burnt Hamlet | wilds | nothing new |
| 3 | Wychwood Circle | wilds | nothing new |
| 3 | Forgotten Barrow | fell | **Enemies:** Ogre (mini-boss) |
| 4 | Charcoal Burner's Camp | wilds | **Enemies:** Grim Wolf<br>**Enemy abilities:** slow resistance |
| 4 | Stag's Crossing | wilds | **Enemies:** Grim Wolf<br>**Enemy abilities:** slow resistance |
| 5 | Briar Chapel | wilds | **Enemies:** Grim Stirge<br>**Enemy abilities:** lifesteal |
| 5 | The Ember Road | wilds | **Enemies:** Grim Stirge<br>**Enemy abilities:** lifesteal |
| 5 | Blackbark Orchard | wilds | **Enemies:** Grim Stirge<br>**Enemy abilities:** lifesteal |
| 6 | Mossbound Cairn | wilds | **Enemies:** Grim Bear<br>**Enemy abilities:** armor |
| 6 | The Ashen Glade | fell | **Enemies:** Grim Bear<br>**Enemy abilities:** armor |
| 7 | Bone Orchard | wilds | nothing new |
| 7 | The Weeping Stones | wilds | nothing new |
| 7 | Hollow of Bells | wilds | nothing new |
| 8 | The Heartwood | boss | **Enemies:** Grim Ogre (mini-boss)<br>**Enemy abilities:** splash damage<br>**Equipment and potions:** boss hidden find may be a Sovereign potion recipe |

**By row**

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | Enemies: Bear, Stirge, Wolf<br>Enemy abilities: flying (Stirge)<br>Resources: Feathers, Gold, Mossy Boughs, Peach Pits, Reeds, Snail Shells<br>Search spots: Pond search spot, Reed Patch search spot, Ruins search spot, Shrub search spot, Tree search spot<br>Turrets: Cinderjaw, Pebble Sprinkler, Poison Toader<br>Summons: Bough Double, Slow Wisp, Squirrel, Vulture<br>Equipment and potions: hidden find after a battle (item or pattern), potion belt, Healing (Faint) recipe known<br>Twists and rules: death ends the run | - |
| 2 | - | - |
| 3 | - | Enemies: Ogre (mini-boss) |
| 4 | Enemies: Grim Wolf<br>Enemy abilities: slow resistance | Enemies: Ogre (mini-boss) |
| 5 | Enemies: Grim Stirge<br>Enemy abilities: lifesteal | Enemies: Ogre (mini-boss) |
| 6 | Enemies: Grim Bear<br>Enemy abilities: armor | Enemies: Ogre (mini-boss) |
| 7 | - | Enemies: Ogre (mini-boss) |
| 8 | Enemies: Grim Ogre (mini-boss), Ogre (mini-boss)<br>Enemy abilities: splash damage<br>Equipment and potions: boss hidden find may be a Sovereign potion recipe | - |

## Hag's Causeway

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Tallow Fen | wilds | **Enemies:** Drowned Thrall, Mirebound Brute<br>**Enemy abilities:** rising dead<br>**Resources:** Peat<br>**Search spots:** Peat Bog search spot<br>**Turrets:** Peatjaw (replaces the Cinderjaw)<br>**Twists and rules:** mire ground (steps cost double), sinking drops, death sends you back to the region start, keeping part of your pack |
| 2 | The Lantern Fen | wilds | nothing new |
| 2 | The Rotting Ford | wilds | nothing new |
| 2 | Bonewhite Willows | wilds | nothing new |
| 3 | The Corpse Reedbeds | wilds | **Enemies:** Grim Drowned Thrall |
| 3 | The Drowned Gallows | fell | **Enemies:** The Drowned Knight (mini-boss), Grim Drowned Thrall |
| 4 | The Leechwater Pools | wilds | nothing new |
| 4 | Wormwood Hollow | wilds | nothing new |
| 4 | The Sallow Mere | wilds | nothing new |
| 5 | The Drowned Tannery | wilds | **Enemies:** Grim Mirebound Brute |
| 5 | The Sunken Ossuary | fell | nothing new |
| 6 | The Widow's Mire | wilds | nothing new |
| 6 | The Plague Carts | wilds | nothing new |
| 6 | The Weeping Sluice | wilds | nothing new |
| 7 | Carrion Orchard | wilds | nothing new |
| 7 | The Drowned Bell Tower | fell | nothing new |
| 7 | The Blackwater Shrine | wilds | nothing new |
| 8 | Bog King's Rest | boss | **Enemies:** Grim Drowned Knight (mini-boss), The Bog King (boss)<br>**Enemy abilities:** raises Drowned Thralls, sinks and resurfaces in another lane |

**By row**

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | Enemies: Drowned Thrall, Mirebound Brute<br>Enemy abilities: rising dead<br>Resources: Peat<br>Search spots: Peat Bog search spot<br>Turrets: Peatjaw (replaces the Cinderjaw)<br>Twists and rules: death sends you back to the region start, keeping part of your pack, mire ground (steps cost double), sinking drops | - |
| 2 | - | - |
| 3 | Enemies: Grim Drowned Thrall | Enemies: The Drowned Knight (mini-boss) |
| 4 | - | Enemies: The Drowned Knight (mini-boss) |
| 5 | - | Enemies: Grim Mirebound Brute, The Drowned Knight (mini-boss) |
| 6 | Enemies: Grim Mirebound Brute | Enemies: The Drowned Knight (mini-boss) |
| 7 | - | Enemies: The Drowned Knight (mini-boss) |
| 8 | Enemies: Grim Drowned Knight (mini-boss), The Bog King (boss), The Drowned Knight (mini-boss)<br>Enemy abilities: raises Drowned Thralls, sinks and resurfaces in another lane | - |

## The Lost Vale

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Emerald Gully | wilds | **Enemies:** Spider, Lizardman, Lizard Hunter, Giant Lizard, Lizard Shaman<br>**Enemy abilities:** venom (poisons the Druid), ranged spears, turret damage, camouflage, shields on lizardfolk<br>**Resources:** Lizard Scales<br>**Search spots:** Saurian Den search spot<br>**Turrets:** Scale Bulwark (wall)<br>**Twists and rules:** hidden spots (revealed near the Druid), turret HP, Bough Double Repair job |
| 2 | Serpent's Rest | wilds | nothing new |
| 2 | Fernbound Court | wilds | nothing new |
| 2 | The Whispering Canopy | wilds | nothing new |
| 3 | The Blackstone Steps | wilds | **Enemies:** Grim Lizardman |
| 3 | Broodmother's Hollow | fell | **Enemies:** Grim Spider, The Broodmother (mini-boss), Egg Sac<br>**Enemy abilities:** egg sacs (hatch spiders) |
| 4 | Sunken Atrium | wilds | nothing new |
| 4 | The Moss-Crowned Gate | wilds | **Enemies:** Grim Lizard Shaman |
| 4 | Glasswater Basin | wilds | **Enemies:** Grim Lizard Hunter |
| 5 | The Scale-Shrine | fell | **Enemies:** The High-Shaman (mini-boss)<br>**Enemy abilities:** speed aura |
| 5 | The Drowned Observatory | wilds | nothing new |
| 5 | The Coilstone Circle | wilds | **Enemies:** Grim Giant Lizard |
| 5 | Rootkeeper Grove | village | **Services:** Village (trade and craft in one stop) |
| 6 | The Fallen Colossus | wilds | nothing new |
| 6 | The Fernsea | wilds | nothing new |
| 6 | Broodmother's Den | fell | **Enemies:** Grim Broodmother (mini-boss), Grim Egg Sac |
| 7 | The Saurian Crossing | wilds | nothing new |
| 7 | The Hollow Ziggurat | wilds | nothing new |
| 7 | The Ironspan | wilds | nothing new |
| 8 | The Shaman's Perch | boss | **Enemies:** The Iron Oracle (boss)<br>**Enemy abilities:** relic pylons (invulnerable while they stand), Iron Call (shields all lizardfolk, brings lizardmen) |

**By row**

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | Enemies: Giant Lizard, Lizard Hunter, Lizard Shaman, Lizardman, Spider<br>Enemy abilities: camouflage, ranged spears, shields on lizardfolk, turret damage, venom (poisons the Druid)<br>Resources: Lizard Scales<br>Search spots: Saurian Den search spot<br>Turrets: Scale Bulwark (wall)<br>Twists and rules: hidden spots (revealed near the Druid), turret HP, Bough Double Repair job | - |
| 2 | - | - |
| 3 | - | Enemies: Egg Sac, Grim Lizardman, Grim Spider, The Broodmother (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders) |
| 4 | - | Enemies: Egg Sac, Grim Lizard Hunter, Grim Lizard Shaman, Grim Lizardman, Grim Spider, The Broodmother (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders) |
| 5 | - | Enemies: Egg Sac, Grim Giant Lizard, Grim Lizard Hunter, Grim Lizard Shaman, Grim Lizardman, Grim Spider, The Broodmother (mini-boss), The High-Shaman (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders), speed aura<br>Services: Village (trade and craft in one stop) |
| 6 | - | Enemies: Egg Sac, Grim Broodmother (mini-boss), Grim Egg Sac, Grim Giant Lizard, Grim Lizard Hunter, Grim Lizard Shaman, Grim Lizardman, Grim Spider, The Broodmother (mini-boss), The High-Shaman (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders), speed aura<br>Services: Village (trade and craft in one stop) |
| 7 | Enemies: Grim Lizard Shaman | Enemies: Egg Sac, Grim Broodmother (mini-boss), Grim Egg Sac, Grim Giant Lizard, Grim Lizard Hunter, Grim Lizardman, Grim Spider, The Broodmother (mini-boss), The High-Shaman (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders), speed aura<br>Services: Village (trade and craft in one stop) |
| 8 | Enemies: Grim Giant Lizard, Grim Lizard Hunter, Grim Lizardman, The Iron Oracle (boss)<br>Enemy abilities: Iron Call (shields all lizardfolk, brings lizardmen), relic pylons (invulnerable while they stand) | Enemies: Egg Sac, Grim Broodmother (mini-boss), Grim Egg Sac, Grim Spider, The Broodmother (mini-boss), The High-Shaman (mini-boss)<br>Enemy abilities: egg sacs (hatch spiders), speed aura<br>Services: Village (trade and craft in one stop) |
## Traders, Tinker's Rests and the village

These are extra map nodes, so they're always optional: never "certainly met".

| Region | Wandering Trader | Tinker's Rest (crafting items and potions) | Village |
|---|---|---|---|
| The Cinderwood | 2: one in rows 2-4, one in rows 5-7 | 2: one in rows 4-5, one in rows 6-7 (preferring rows without a Trader) | - |
| Hag's Causeway | 2: rows 2-4 and 5-7 | 2: rows 4-5 and 6-7 | - |
| The Lost Vale | 1: rows 2-7 | 1: rows 4-7 | Rootkeeper Grove, row 5 (trade and craft tabs) |

The row in each band is picked at random per map. So the first Trader is possible from Cinderwood row 2 and the first Tinker's Rest (the first crafting, including potions) from row 4. Neither is guaranteed in any region. Equipment itself comes earlier: every battle's hidden find (an item or a pattern) starts on Tornville Haunt.

Region intro cards (`introTitle` and `introText` in the regions tab) already open Hag's Causeway and the Lost Vale. They're not triggers, but they set the scene for each region's twists.

## Narrative triggers coverage

The triggers tab has **one** trigger, `introAwakening` (prepStart, region 1, row 1, onceEver). It plays the opening dialogue on Tornville Haunt. It sets the scene (Diaena, Reeva, "bad beasts" coming) but doesn't explain any mechanic.

| First appearance | Where | Trigger |
|---|---|---|
| Wolf, Bear, Stirge, search spots, the first resources (Gold, Pits, Reeds, Feathers, Boughs, Shells), the three turrets, the four summons, hidden finds, the potion belt | Cinderwood row 1, Tornville Haunt | `introAwakening` plays here, but doesn't explain any of these |
| Ogre (mini-boss) | Cinderwood row 3, Forgotten Barrow (fell), else the Heartwood | none |
| Grim Wolf (slow resistance) | Cinderwood row 4 | none |
| Grim Stirge (lifesteal) | Cinderwood row 5 | none |
| Grim Bear (armor) | Cinderwood row 6 | none |
| Grim Ogre (splash), Sovereign recipe find | Cinderwood row 8, the Heartwood | none |
| Wandering Trader | Cinderwood rows 2-7 | none |
| Tinker's Rest, crafting | Cinderwood rows 4-7 | none |
| Drowned Thrall, Mirebound Brute, rising dead, mire ground, sinking drops, Peat and Peat Bogs, Peatjaw, death no longer ends the run | Hag's Causeway row 1, Tallow Fen | none (the region intro card only) |
| Grim Drowned Thrall | Hag's Causeway row 3 | none |
| The Drowned Knight (mini-boss) | Hag's Causeway row 3, The Drowned Gallows (fell) | none |
| Grim Mirebound Brute | Hag's Causeway row 5, The Drowned Tannery | none |
| Grim Drowned Knight, the Bog King (raises Thralls, sinks and resurfaces) | Hag's Causeway row 8 | none |
| Spider (venom), Lizardman, Lizard Hunter (ranged spears, turret damage, camouflage), Giant Lizard, Lizard Shaman (shields), Lizard Scales, Saurian Dens, hidden spots, turret HP and Repair, Scale Bulwark | Lost Vale row 1, Emerald Gully | none (the region intro card only) |
| Grim Lizardman | Lost Vale row 3, The Blackstone Steps | none |
| The Broodmother (egg sacs), Grim Spider | Lost Vale row 3, Broodmother's Hollow (fell) | none |
| Grim Lizard Shaman, Grim Lizard Hunter | Lost Vale row 4 | none |
| The High-Shaman (speed aura), Grim Giant Lizard | Lost Vale row 5 | none |
| Village (Rootkeeper Grove) | Lost Vale row 5 | none |
| Grim Broodmother, Grim Egg Sac | Lost Vale row 6, Broodmother's Den (fell) | none |
| The Iron Oracle (relic pylons, Iron Call) | Lost Vale row 8 | none |

There are no Reeva first-appearance barks in the triggers tab yet.

**What the trigger system can express today.** Its events are `prepStart`, `battleWon`, `death`, `itemAcquired` and `regionEntered`, and it can filter on region order, row, level, item and occurrence. That covers things that are **certain** at a row: for example `prepStart`, region 1, row 4, onceEver for the Grim Wolf, which fires on either row-4 stage. It can't express "the first time this enemy appears" for things that are only possible:
- The Ogre is first met on Forgotten Barrow or else on the Heartwood. A trigger keyed on the Heartwood would also fire for players who met the Ogre on Forgotten Barrow.
- No event fires on entering a Trader, Tinker's Rest or village, or on an enemy's first spawn.

Barks for those would need a new event, such as an enemy's first sighting in the run, or a node visit.
