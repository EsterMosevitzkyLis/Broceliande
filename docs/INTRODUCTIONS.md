# Introductions: what the player meets first, and where

The base for the first-encounter tutorial tips. Built from the code and the data (`levels`, `spawns`, `enemies`, `drops`, `features`, `regions`, `turrets`, `summons`, the Narrative sheet's `triggers` tab, `js/mapGen.js` for where optional nodes go, and the event bus `js/events.js`), not from memory. One row per introduced thing is in `data/narrative/introductions.csv`.

## How to read it

- **Run order.** A run plays the Cinderwood, then Hag's Causeway, then the Lost Vale. "Earlier rows" includes every row of the earlier regions, so a Stirge isn't new in Hag's Causeway.
- **Introduces** lists only what no stage in an earlier row has. Two stages in the same row can both introduce the same thing, because a path plays only one of them.
- **Certain by row** is the first row where the thing is on every battle stage of that row, so every path has met it by then. **Never** means some path can always miss it: a Fell Wilds stage, an optional node, a find.
- **Caveat on "certain".** A path can take a Trader, Tinker's Rest or the village instead of a battle in its row, so "certain" assumes a battle in each row. Strictly, only the region's row 1 and its boss are guaranteed.
- **Fell Wilds** stages (marked "(fell)") are always avoidable: the map check `fellAvoidable` keeps a path round them.
- **Enemies** come from the `spawns` tab, what actually spawns on the stage. Egg Sacs count as enemies. The Thralls the Bog King raises and the lizardmen the Iron Oracle calls are already on those stages.
- **Resources** are what a stage can give: its enemies' drops (chance above 0) and its search spots' yields (the levels tab `mix_` counts, 0-1 rolls included).
- **Turrets.** Nothing is gated by row. All five levels of each turret are open from the first battle. A region only swaps or adds a type: the Peatjaw replaces the Cinderjaw in Hag's Causeway (the Cinderjaw is back in the Lost Vale), and the Scale Bulwark joins from region order 3.
- **Hooks** name an event on the event bus (`events.emit` in the code) or a game state. Where nothing is emitted at that moment, the hook says so.


## 1. Basics

Everything here is first met in the Cinderwood, except the village (the Lost Vale). "Hook" is what the code does at that moment: an event on the event bus (`js/events.js`) or a game state a tip could watch. Only five events can start a narrative trigger today (`prepStart`, `battleWon`, `death`, `itemAcquired`, `regionEntered`), so most tips will need to listen to the bus directly.

| Basic | First happens | Certain by | Hook | Existing trigger | Notes |
|---|---|---|---|---|---|
| Prep and the step budget | Tornville Haunt (row 1) | row 1 | prepStart | introAwakening (opening dialogue on that Prep, explains no mechanic) | Step mode (PREP_MODE steps): the level stepBudget, STEP_PX 25 px of travel a step. Shoes (Fernstep Boots and others) and a Foresight Draught add steps. The Start Battle button ends it |
| Travelling | Tornville Haunt (row 1) | row 1 | prepStart (first click on a spot or slot starts it, action TRAVELLING, no event) | none | Clicking a spot or slot walks the Druid there and spends its steps (U undoes in debug only) |
| Searching spots | Tornville Haunt (row 1) | row 1 | searchStarted | none | resourcesGained when it gives something, magicFound when it holds the hidden find |
| Building turrets | Tornville Haunt (row 1) | row 1 | turretBuilt | none | In Prep the Druid builds (after travelling there). In Combat only a Bough Double builds |
| Upgrading turrets | Tornville Haunt (row 1) | row 1 | upgradeCompleted | none | Only through a Bough Double job in Combat (target the turret). Levels 1-5 of every turret are open from the start |
| Starting Combat | Tornville Haunt (row 1) | row 1 | state PREP to COMBAT (startCombat, no event) | none | The Start Battle button or N. Combat opens with a FIRST_WAVE_DELAY countdown |
| Waves and Call next wave | Tornville Haunt (row 1) | row 1 | waveStarts, waveCleared | none | The wave preview and Next wave button (Space) show during the countdown and the gaps between waves |
| Game speed | Tornville Haunt (row 1) | row 1 | state COMBAT (no event when the speed changes) | none | The HUD button, Tab or Shift+1/2/4, Combat only. Each Combat starts at the Settings default speed |
| Summons (Q W E R) and their costs | Tornville Haunt (row 1) | row 1 | summonPlaced, summonDenied | none | Vulture (Q, 1 Feather), Squirrel (W, 1 Pit), Bough Double (E, 1 Bough), Slow Wisp (R, 2 Snail Shells). Combat only, through the summon panel or the keys |
| The Bough Double's jobs | Tornville Haunt (row 1) | row 1 | doubleAppears | none | Build on an empty slot, upgrade a turret, Cancel job from the turret menu, place a Scale Bulwark wall (Lost Vale), Repair a damaged turret (Lost Vale). Needs a Bough |
| The Druid's strike | Tornville Haunt (row 1) | row 1 | druidSwing | none | Automatic in Combat on an enemy in his melee ring while he is idle. druidImpact when it lands |
| Drops and the Victory sweep | Tornville Haunt (row 1) | row 1 | enemyDied (no event for a drop itself), resourcesGained | none | Killed enemies drop resources by their drops tab chances. A Squirrel fetches them in Combat. On Victory the field sweep flies the rest to the HUD (Gathered from the field) |
| The hidden find (an item or a pattern in one spot) | Tornville Haunt (row 1) | never | magicFound | none | One per battle (ITEMS_PER_BATTLE). Found only by searching the right spot, so never certain. The item joins on Victory (itemAcquired), a pattern is learned with a map message |
| The region map and choosing a path | Tornville Haunt (the map at the start of a run), first choice at row 2 (row 1) | row 2 | regionEntered, mapNodeChosen | none | Row 1 has one stage, so the first real choice is after it. Fell Wilds stages (red eyes) can always be avoided |
| Equipment | The map, from the first Victory with an item (row 1) | never | itemAcquired | none (the itemAcquired event exists, no trigger uses it) | The equipment panel is on the map from the start. Items come from hidden finds, Traders and crafting |
| Potions | A Wandering Trader (rows 2-4) or a Tinker's Rest (rows 4-7) (row 2) | never | potionUsed (no event when the first potion arrives, run.hasPotions turns true) | none | No battle gives potions. Healing (Faint) is known from the start (POTION_RECIPES_KNOWN), so the first Tinker's Rest can craft it. The belt shows from the first potion |
| The Wandering Trader | A Trader node in rows 2-4, another in rows 5-7 (random per map) (row 2) | never | state TRADER, traderGreet | none | An optional node, so never certain |
| The Tinker's Rest and crafting | A Tinker's Rest node in rows 4-5, another in rows 6-7 (random per map) (row 4) | never | state TINKER, craftComplete | none | Crafts items from known patterns and potions from known recipes. An optional node |
| Defeat and the death penalty | Any stage (row 1) | never | death | none (the death event exists, no trigger uses it) | In the Cinderwood a death ends the run (deathLossPct 1, Back to the menu). From Hag's Causeway it takes part of the pack instead (see deathKeepsPart) |
| The crossing into a new region | After The Heartwood (the region boss) (row 8) | row 8 | state CROSSING, then regionCrossing and regionEntered | none | The crossing dialog shows the next region's introTitle and introText |
| Saving and Continue | The first map of a run (the first autosave), Continue on the next visit to the menu (row 1) | row 1 | main.js autosave() on arriving on the map, frontEnd.js menu with a saved run (no event bus event) | none | Leaving a stage before it ends counts as a defeat on Continue (resumeRun, the map line "You fled the battle") |
| A village (Rootkeeper Grove: Trade and Craft tabs) | Rootkeeper Grove (row 5) | never | state VILLAGE, traderGreet | none | An optional node beside the row 5 stages |
| A boss battle's hidden find may be a Sovereign potion recipe | The Heartwood (row 8) | row 8 | magicFound (pattern) in a boss battle | none | Each region's boss |

## 2. Stage by stage

For each region, each stage in map order with what it introduces that no stage in an earlier row has (earlier regions included). Stages that add nothing say so.


### The Cinderwood

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Tornville Haunt | wilds | **Enemies:** Wolf, Bear, Stirge<br>**Abilities:** Flying (Poison Toader clouds miss it while CLOUDS_HIT_FLYERS is FALSE)<br>**Spots:** Tree search spot, Reed Patch search spot, Shrub search spot, Ruins search spot, Pond search spot<br>**Resources:** Gold, Peach Pits, Reeds, Feathers, Mossy Boughs, Snail Shells<br>**Turrets:** Pebble Sprinkler (levels 1-5), Poison Toader (levels 1-5), Cinderjaw (levels 1-5) |
| 2 | Gallows Copse | wilds | nothing new |
| 2 | Blackthorn Hollow | wilds | nothing new |
| 3 | The Burnt Hamlet | wilds | nothing new |
| 3 | Wychwood Circle | wilds | nothing new |
| 3 | Forgotten Barrow | fell | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 4 | Charcoal Burner's Camp | wilds | **Enemies:** Grim Wolf<br>**Abilities:** Slow resistance |
| 4 | Stag's Crossing | wilds | **Enemies:** Grim Wolf<br>**Abilities:** Slow resistance |
| 5 | Briar Chapel | wilds | **Enemies:** Grim Stirge<br>**Abilities:** Lifesteal (heals as it bites) |
| 5 | The Ember Road | wilds | **Enemies:** Grim Stirge<br>**Abilities:** Lifesteal (heals as it bites) |
| 5 | Blackbark Orchard | wilds | **Enemies:** Grim Stirge<br>**Abilities:** Lifesteal (heals as it bites) |
| 6 | Mossbound Cairn | wilds | **Enemies:** Grim Bear<br>**Abilities:** Armor (each hit loses some damage) |
| 6 | The Ashen Glade | fell | **Enemies:** Grim Bear<br>**Abilities:** Armor (each hit loses some damage) |
| 7 | Bone Orchard | wilds | nothing new |
| 7 | The Weeping Stones | wilds | nothing new |
| 7 | Hollow of Bells | wilds | nothing new |
| 8 | The Heartwood | boss | **Enemies:** Grim Ogre (mini-boss)<br>**Abilities:** Splash damage (its blow also hits what stands near)<br>**Other:** A boss battle's hidden find may be a Sovereign potion recipe |

### Hag's Causeway

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Tallow Fen | wilds | **Enemies:** Drowned Thrall, Mirebound Brute<br>**Abilities:** Rising dead (a killed body stands up again unless finished)<br>**Spots:** Peat Bog search spot<br>**Resources:** Peat<br>**Rules:** Mire ground (each step through it costs more), Sinking drops (drops left on the ground sink after a while), A death no longer ends the run: back to the region start, losing part of the pack<br>**Turrets:** Peatjaw (levels 1-5, the Cinderjaw's Hag's Causeway variant, costs Peat) |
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
| 8 | Bog King's Rest | boss | **Enemies:** Grim Drowned Knight (mini-boss), The Bog King (boss)<br>**Abilities:** Raises Drowned Thralls around him, Sinks at half HP and resurfaces in another lane |

### The Lost Vale

| Row | Stage | Type | Introduces |
|---|---|---|---|
| 1 | Emerald Gully | wilds | **Enemies:** Spider, Lizardman, Lizard Hunter, Giant Lizard, Lizard Shaman<br>**Abilities:** Venom (poisons the Druid over time), Ranged spears, Spears that hit turrets, Shields on nearby lizardfolk<br>**Spots:** Saurian Den search spot, Hidden spots under ferns (revealed near the Druid)<br>**Resources:** Lizard Scales<br>**Rules:** Camouflage (Lizard Hunters are hidden until revealed), Turret HP and wrecks (a turret can be destroyed), Repair (a Bough Double job on a damaged turret)<br>**Turrets:** Scale Bulwark (a wall, levels 1-5, costs Lizard Scales) |
| 2 | Serpent's Rest | wilds | nothing new |
| 2 | Fernbound Court | wilds | nothing new |
| 2 | The Whispering Canopy | wilds | nothing new |
| 3 | The Blackstone Steps | wilds | **Enemies:** Grim Lizardman |
| 3 | Broodmother's Hollow | fell | **Enemies:** Grim Spider, The Broodmother (mini-boss), Egg Sac<br>**Abilities:** Egg sacs (hatch spiders unless destroyed) |
| 4 | Sunken Atrium | wilds | nothing new |
| 4 | The Moss-Crowned Gate | wilds | **Enemies:** Grim Lizard Shaman |
| 4 | Glasswater Basin | wilds | **Enemies:** Grim Lizard Hunter |
| 5 | The Scale-Shrine | fell | **Enemies:** The High-Shaman (mini-boss)<br>**Abilities:** Relic pulse and speed aura (shields and hastens lizardfolk around him) |
| 5 | The Drowned Observatory | wilds | nothing new |
| 5 | The Coilstone Circle | wilds | **Enemies:** Grim Giant Lizard |
| 5 | Rootkeeper Grove | village | **Other:** a village (Trade and Craft tabs) |
| 6 | The Fallen Colossus | wilds | nothing new |
| 6 | The Fernsea | wilds | nothing new |
| 6 | Broodmother's Den | fell | **Enemies:** Grim Broodmother (mini-boss), Grim Egg Sac |
| 7 | The Saurian Crossing | wilds | nothing new |
| 7 | The Hollow Ziggurat | wilds | nothing new |
| 7 | The Ironspan | wilds | nothing new |
| 8 | The Shaman's Perch | boss | **Enemies:** The Iron Oracle (boss)<br>**Abilities:** Relic pylons (he is invulnerable while they stand), Iron Call (shields every lizardfolk, brings lizardmen) |

## 3. Certainly met versus might have met, by row

"Certain" is new this row: on every battle stage of some row up to it. "Might have met" is everything seen on some stage up to this row but not certain yet. Optional nodes (Traders, Tinker's Rests, the village) are never certain and are left out here.


### The Cinderwood

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | **Enemies:** Stirge, Bear, Wolf<br>**Abilities:** Flying (Poison Toader clouds miss it while CLOUDS_HIT_FLYERS is FALSE)<br>**Resources:** Feathers, Gold, Mossy Boughs, Peach Pits, Reeds, Snail Shells<br>**Spots:** Pond search spot, Ruins search spot, Tree search spot, Reed Patch search spot, Shrub search spot<br>**Turrets:** Poison Toader (levels 1-5), Cinderjaw (levels 1-5), Pebble Sprinkler (levels 1-5) | - |
| 2 | - | - |
| 3 | - | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 4 | **Enemies:** Grim Wolf<br>**Abilities:** Slow resistance | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 5 | **Enemies:** Grim Stirge<br>**Abilities:** Lifesteal (heals as it bites) | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 6 | **Enemies:** Grim Bear<br>**Abilities:** Armor (each hit loses some damage) | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 7 | - | **Enemies:** Ogre (mini-boss)<br>**Abilities:** Wind-up blow (a slow, heavy strike with a screen shake) |
| 8 | **Enemies:** Grim Ogre (mini-boss), Ogre (mini-boss)<br>**Abilities:** Splash damage (its blow also hits what stands near), Wind-up blow (a slow, heavy strike with a screen shake)<br>**Other:** A boss battle's hidden find may be a Sovereign potion recipe | - |

### Hag's Causeway

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | **Enemies:** Drowned Thrall, Mirebound Brute<br>**Abilities:** Rising dead (a killed body stands up again unless finished)<br>**Resources:** Peat<br>**Spots:** Peat Bog search spot<br>**Turrets:** Peatjaw (levels 1-5, the Cinderjaw's Hag's Causeway variant, costs Peat)<br>**Rules:** Mire ground (each step through it costs more), A death no longer ends the run: back to the region start, losing part of the pack, Sinking drops (drops left on the ground sink after a while) | - |
| 2 | - | - |
| 3 | **Enemies:** Grim Drowned Thrall | **Enemies:** The Drowned Knight (mini-boss) |
| 4 | - | **Enemies:** The Drowned Knight (mini-boss) |
| 5 | - | **Enemies:** The Drowned Knight (mini-boss), Grim Mirebound Brute |
| 6 | **Enemies:** Grim Mirebound Brute | **Enemies:** The Drowned Knight (mini-boss) |
| 7 | - | **Enemies:** The Drowned Knight (mini-boss) |
| 8 | **Enemies:** The Bog King (boss), The Drowned Knight (mini-boss), Grim Drowned Knight (mini-boss)<br>**Abilities:** Sinks at half HP and resurfaces in another lane, Raises Drowned Thralls around him | - |

### The Lost Vale

| Row | Certainly met by now (new this row) | Might have met (some paths only) |
|---|---|---|
| 1 | **Enemies:** Lizardman, Lizard Hunter, Lizard Shaman, Spider, Giant Lizard<br>**Abilities:** Spears that hit turrets, Ranged spears, Shields on nearby lizardfolk, Venom (poisons the Druid over time)<br>**Resources:** Lizard Scales<br>**Spots:** Saurian Den search spot, Hidden spots under ferns (revealed near the Druid)<br>**Turrets:** Scale Bulwark (a wall, levels 1-5, costs Lizard Scales)<br>**Rules:** Turret HP and wrecks (a turret can be destroyed), Camouflage (Lizard Hunters are hidden until revealed), Repair (a Bough Double job on a damaged turret) | - |
| 2 | - | - |
| 3 | - | **Enemies:** Grim Lizardman, The Broodmother (mini-boss), Egg Sac, Grim Spider<br>**Abilities:** Egg sacs (hatch spiders unless destroyed) |
| 4 | - | **Enemies:** Grim Lizardman, Grim Lizard Shaman, The Broodmother (mini-boss), Grim Lizard Hunter, Egg Sac, Grim Spider<br>**Abilities:** Egg sacs (hatch spiders unless destroyed) |
| 5 | - | **Enemies:** Grim Lizardman, Grim Lizard Shaman, The Broodmother (mini-boss), Grim Lizard Hunter, Egg Sac, The High-Shaman (mini-boss), Grim Giant Lizard, Grim Spider<br>**Abilities:** Relic pulse and speed aura (shields and hastens lizardfolk around him), Egg sacs (hatch spiders unless destroyed) |
| 6 | - | **Enemies:** Grim Lizardman, Grim Broodmother (mini-boss), Grim Lizard Shaman, The Broodmother (mini-boss), Grim Lizard Hunter, Egg Sac, The High-Shaman (mini-boss), Grim Giant Lizard, Grim Spider, Grim Egg Sac<br>**Abilities:** Relic pulse and speed aura (shields and hastens lizardfolk around him), Egg sacs (hatch spiders unless destroyed) |
| 7 | **Enemies:** Grim Lizard Shaman | **Enemies:** Grim Lizardman, Grim Broodmother (mini-boss), The Broodmother (mini-boss), Grim Lizard Hunter, Egg Sac, The High-Shaman (mini-boss), Grim Giant Lizard, Grim Spider, Grim Egg Sac<br>**Abilities:** Relic pulse and speed aura (shields and hastens lizardfolk around him), Egg sacs (hatch spiders unless destroyed) |
| 8 | **Enemies:** Grim Lizardman, Grim Lizard Hunter, Grim Giant Lizard, The Iron Oracle (boss)<br>**Abilities:** Relic pylons (he is invulnerable while they stand), Iron Call (shields every lizardfolk, brings lizardmen) | **Enemies:** Grim Broodmother (mini-boss), The Broodmother (mini-boss), Egg Sac, The High-Shaman (mini-boss), Grim Spider, Grim Egg Sac<br>**Abilities:** Relic pulse and speed aura (shields and hastens lizardfolk around him), Egg sacs (hatch spiders unless destroyed) |

## 4. Every first appearance: existing trigger and hook

One line per introduced thing, as in `data/narrative/introductions.csv`. The only trigger in the triggers tab is `introAwakening` (prepStart, region 1, row 1), the opening dialogue on Tornville Haunt. It sets the scene but explains no mechanic, and there are no Reeva first-appearance barks yet.


### The Cinderwood

| Thing | Kind | First row | First stage(s) | Certain by | Hook | Existing trigger |
|---|---|---|---|---|---|---|
| Wolf | enemy | 1 | Tornville Haunt | row 1 | enemySpawned (type wolf) | introAwakening |
| Bear | enemy | 1 | Tornville Haunt | row 1 | enemySpawned (type bear) | introAwakening |
| Stirge | enemy | 1 | Tornville Haunt | row 1 | enemySpawned (type stirge) | introAwakening |
| Flying (Poison Toader clouds miss it while CLOUDS_HIT_FLYERS is FALSE) | ability | 1 | Tornville Haunt | row 1 | enemySpawned (type stirge) | introAwakening |
| Gold | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes gold) | introAwakening |
| Peach Pits | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes pits) | introAwakening |
| Reeds | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes reeds) | introAwakening |
| Feathers | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes feathers) | introAwakening |
| Mossy Boughs | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes boughs) | introAwakening |
| Snail Shells | resource | 1 | Tornville Haunt | row 1 | resourcesGained (resources includes shells) | introAwakening |
| Tree search spot | spot | 1 | Tornville Haunt | row 1 | searchStarted (its featureIndex is a tree) | introAwakening |
| Reed Patch search spot | spot | 1 | Tornville Haunt | row 1 | searchStarted (its featureIndex is a reedPatch) | introAwakening |
| Shrub search spot | spot | 1 | Tornville Haunt | row 1 | searchStarted (its featureIndex is a shrub) | introAwakening |
| Ruins search spot | spot | 1 | Tornville Haunt | row 1 | searchStarted (its featureIndex is a ruins) | introAwakening |
| Pond search spot | spot | 1 | Tornville Haunt | row 1 | searchStarted (its featureIndex is a pond) | introAwakening |
| Pebble Sprinkler (levels 1-5) | turret | 1 | Tornville Haunt | row 1 | prepStart (the build menu offers it) | introAwakening |
| Poison Toader (levels 1-5) | turret | 1 | Tornville Haunt | row 1 | prepStart (the build menu offers it) | introAwakening |
| Cinderjaw (levels 1-5) | turret | 1 | Tornville Haunt | row 1 | prepStart (the build menu offers it) | introAwakening |
| Ogre (mini-boss) | enemy | 3 | Forgotten Barrow (fell) | row 8 | enemySpawned (type ogre) | none |
| Wind-up blow (a slow, heavy strike with a screen shake) | ability | 3 | Forgotten Barrow (fell) | row 8 | enemyWindup | none |
| Grim Wolf | enemy | 4 | Charcoal Burner's Camp, Stag's Crossing | row 4 | enemySpawned (type grimWolf) | none |
| Slow resistance | ability | 4 | Charcoal Burner's Camp, Stag's Crossing | row 4 | enemySpawned (a Grim with slowResist) | none |
| Grim Stirge | enemy | 5 | Briar Chapel, The Ember Road, Blackbark Orchard | row 5 | enemySpawned (type grimStirge) | none |
| Lifesteal (heals as it bites) | ability | 5 | Briar Chapel, The Ember Road, Blackbark Orchard | row 5 | enemySpawned (type grimStirge) | none |
| Grim Bear | enemy | 6 | Mossbound Cairn, The Ashen Glade (fell) | row 6 | enemySpawned (type grimBear) | none |
| Armor (each hit loses some damage) | ability | 6 | Mossbound Cairn, The Ashen Glade (fell) | row 6 | enemySpawned (a type with armor) | none |
| Grim Ogre (mini-boss) | enemy | 8 | The Heartwood | row 8 | enemySpawned (type grimOgre) | none |
| Splash damage (its blow also hits what stands near) | ability | 8 | The Heartwood | row 8 | enemyWindup (a type with splash) | none |
| A boss battle's hidden find may be a Sovereign potion recipe | basic | 8 | The Heartwood | row 8 | magicFound (pattern) in a boss battle | none |

### Hag's Causeway

| Thing | Kind | First row | First stage(s) | Certain by | Hook | Existing trigger |
|---|---|---|---|---|---|---|
| Drowned Thrall | enemy | 1 | Tallow Fen | row 1 | enemySpawned (type thrall) | none |
| Mirebound Brute | enemy | 1 | Tallow Fen | row 1 | enemySpawned (type brute) | none |
| Rising dead (a killed body stands up again unless finished) | ability | 1 | Tallow Fen | row 1 | enemyRose | none |
| Peat | resource | 1 | Tallow Fen | row 1 | resourcesGained (resources includes peat) | none |
| Peat Bog search spot | spot | 1 | Tallow Fen | row 1 | searchStarted (its featureIndex is a peatBog) | none |
| Peatjaw (levels 1-5, the Cinderjaw's Hag's Causeway variant, costs Peat) | turret | 1 | Tallow Fen | row 1 | prepStart (the build menu offers it) | none |
| Mire ground (each step through it costs more) | rule | 1 | Tallow Fen | row 1 | prepStart in a region with mireGround | none |
| Sinking drops (drops left on the ground sink after a while) | rule | 1 | Tallow Fen | row 1 | enemyDied in a region with sinkingDrops | none |
| A death no longer ends the run: back to the region start, losing part of the pack | rule | 1 | Tallow Fen | row 1 | death | none |
| Grim Drowned Thrall | enemy | 3 | The Corpse Reedbeds, The Drowned Gallows (fell) | row 3 | enemySpawned (type grimThrall) | none |
| The Drowned Knight (mini-boss) | enemy | 3 | The Drowned Gallows (fell) | row 8 | enemySpawned (type knight) | none |
| Grim Mirebound Brute | enemy | 5 | The Drowned Tannery | row 6 | enemySpawned (type grimBrute) | none |
| Grim Drowned Knight (mini-boss) | enemy | 8 | Bog King's Rest | row 8 | enemySpawned (type grimKnight) | none |
| The Bog King (boss) | enemy | 8 | Bog King's Rest | row 8 | enemySpawned (type bogKing) | none |
| Raises Drowned Thralls around him | ability | 8 | Bog King's Rest | row 8 | bogKingSummons | none |
| Sinks at half HP and resurfaces in another lane | ability | 8 | Bog King's Rest | row 8 | bogKingSinks | none |

### The Lost Vale

| Thing | Kind | First row | First stage(s) | Certain by | Hook | Existing trigger |
|---|---|---|---|---|---|---|
| Spider | enemy | 1 | Emerald Gully | row 1 | enemySpawned (type spider) | none |
| Lizardman | enemy | 1 | Emerald Gully | row 1 | enemySpawned (type lizardman) | none |
| Lizard Hunter | enemy | 1 | Emerald Gully | row 1 | enemySpawned (type hunter) | none |
| Giant Lizard | enemy | 1 | Emerald Gully | row 1 | enemySpawned (type giantLizard) | none |
| Lizard Shaman | enemy | 1 | Emerald Gully | row 1 | enemySpawned (type shaman) | none |
| Venom (poisons the Druid over time) | ability | 1 | Emerald Gully | row 1 | druidVenomTick | none |
| Ranged spears | ability | 1 | Emerald Gully | row 1 | spearThrown | none |
| Spears that hit turrets | ability | 1 | Emerald Gully | row 1 | turretHit | none |
| Shields on nearby lizardfolk | ability | 1 | Emerald Gully | row 1 | shamanCast | none |
| Lizard Scales | resource | 1 | Emerald Gully | row 1 | resourcesGained (resources includes scales) | none |
| Saurian Den search spot | spot | 1 | Emerald Gully | row 1 | searchStarted (its featureIndex is a saurianDen) | none |
| Hidden spots under ferns (revealed near the Druid) | spot | 1 | Emerald Gully | row 1 | fernsParted | none |
| Scale Bulwark (a wall, levels 1-5, costs Lizard Scales) | turret | 1 | Emerald Gully | row 1 | prepStart (the build menu offers it) | none |
| Camouflage (Lizard Hunters are hidden until revealed) | rule | 1 | Emerald Gully | row 1 | enemySpawned (type hunter) | none |
| Turret HP and wrecks (a turret can be destroyed) | rule | 1 | Emerald Gully | row 1 | turretHit | none |
| Repair (a Bough Double job on a damaged turret) | rule | 1 | Emerald Gully | row 1 | turretHit | none |
| Grim Lizardman | enemy | 3 | The Blackstone Steps | row 8 | enemySpawned (type grimLizardman) | none |
| Grim Spider | enemy | 3 | Broodmother's Hollow (fell) | never | enemySpawned (type grimSpider) | none |
| The Broodmother (mini-boss) | enemy | 3 | Broodmother's Hollow (fell) | never | enemySpawned (type broodmother) | none |
| Egg Sac | enemy | 3 | Broodmother's Hollow (fell) | never | eggLaid | none |
| Egg sacs (hatch spiders unless destroyed) | ability | 3 | Broodmother's Hollow (fell) | never | eggLaid | none |
| Grim Lizard Shaman | enemy | 4 | The Moss-Crowned Gate | row 7 | enemySpawned (type grimShaman) | none |
| Grim Lizard Hunter | enemy | 4 | Glasswater Basin | row 8 | enemySpawned (type grimHunter) | none |
| The High-Shaman (mini-boss) | enemy | 5 | The Scale-Shrine (fell) | never | enemySpawned (type highShaman) | none |
| Grim Giant Lizard | enemy | 5 | The Coilstone Circle | row 8 | enemySpawned (type grimGiantLizard) | none |
| Relic pulse and speed aura (shields and hastens lizardfolk around him) | ability | 5 | The Scale-Shrine (fell) | never | relicPulse | none |
| Grim Broodmother (mini-boss) | enemy | 6 | Broodmother's Den (fell) | never | enemySpawned (type grimBroodmother) | none |
| Grim Egg Sac | enemy | 6 | Broodmother's Den (fell) | never | eggLaid | none |
| The Iron Oracle (boss) | enemy | 8 | The Shaman's Perch | row 8 | enemySpawned (type ironOracle) | none |
| Relic pylons (he is invulnerable while they stand) | ability | 8 | The Shaman's Perch | row 8 | enemySpawned (type ironOracle) | none |
| Iron Call (shields every lizardfolk, brings lizardmen) | ability | 8 | The Shaman's Perch | row 8 | ironCall | none |

## 5. Optional nodes

These are extra map nodes, never "certainly met".

| Region | Wandering Trader | Tinker's Rest (crafting items and potions) | Village |
|---|---|---|---|
| The Cinderwood | 2: one in rows 2-4, one in rows 5-7 | 2: one in rows 4-5, one in rows 6-7 (preferring rows without a Trader) | - |
| Hag's Causeway | 2: rows 2-4 and 5-7 | 2: rows 4-5 and 6-7 | - |
| The Lost Vale | 1: rows 2-7 | 1: rows 4-7 | Rootkeeper Grove, row 5 (Trade and Craft tabs) |

The row in each band is picked at random per map (`regions` traders, tinkers and tinkerMinRow).

## 6. Hooks a tip system would need

- **Already a narrative event** (a triggers tab row can use it today): `prepStart`, `battleWon`, `death`, `itemAcquired`, `regionEntered`.
- **On the event bus but not a narrative event:** `enemySpawned` (with its type), `searchStarted`, `resourcesGained`, `magicFound`, `turretBuilt`, `upgradeCompleted`, `waveStarts`, `waveCleared`, `summonPlaced`, `summonDenied`, `doubleAppears`, `druidSwing`, `enemyDied`, `enemyRose`, `enemyWindup`, `druidVenomTick`, `spearThrown`, `turretHit`, `turretWrecked`, `turretRepaired`, `shamanCast`, `shieldBroken`, `eggLaid`, `relicPulse`, `bogKingSummons`, `bogKingSinks`, `ironCall`, `pylonBroken`, `oracleReleased`, `hunterRevealed`, `fernsParted`, `hiddenSlotFound`, `wallRisen`, `traderGreet`, `craftComplete`, `potionUsed`, `mapNodeChosen`, `regionCrossing`, `runComplete`.
- **No event today** (a tip would watch a state or a field): starting Combat (state PREP to COMBAT), changing the game speed, the first potion arriving (`run.hasPotions`), stepping into mire, a drop sinking, entering a Tinker's Rest (state TINKER), the crossing dialog (state CROSSING), saving and Continue (`main.js` autosave, `frontEnd.js`).
- **A "first time" rule.** A tip for something only some paths meet must fire on the run's first sighting, not on a fixed stage. For example, the Ogre is met on Forgotten Barrow or else on The Heartwood. `enemySpawned` with a per-type "seen" list (stored like the seen tips) does that. Stage-keyed `prepStart` triggers can only cover things in the "certain" column.

## 7. The tutorial tips (G4)

The tips are the Narrative sheet's `tips` tab (`data/narrative/tips.csv`), shown by `js/tips.js` and `js/tipBox.js`. Each row's `hook` (with `hookArg` where it takes one) says when it shows; `appearsWhen` is the designer's note. The hooks:

- **Bus events:** `prepStart` (hookArg: a region), `searchStarted`, `waveStarts`, `doubleAppears`, `itemAcquired`, `regionEntered` (hookArg: a region), `enemySpawned` (hookArg: an enemy type, which also matches its Grim), `enemyRose`, `bogKingSinks`, `hunterRevealed`, `turretHit`, `shamanCast`, `druidVenomTick`, `eggLaid`, `relicPulse`, `ironCall`.
- **Events added for the tips:** `combatStarted` (Prep to Combat, `game.js` startCombat), `dropSpawned` (a killed enemy drops something), `potionGained` (the run's first potion), `defeatSurvived` (back on the map at the region's start after a defeat that didn't end the run: Return on the Defeat overlay, or Continue after fleeing a battle; tipDeathCauseway). The hooks `buildMenuOpened`, `magicFound` and `fernsParted` went with tipBuild, tipPeatjaw, tipBulwark, tipFind and tipHidden.
- **Derived:** `grimSpawned` (an enemySpawned of a Grim type).
- **States the game arrives in:** `mapChoice` (the region map with more than one node to choose), `traderVisit` (a Wandering Trader's scene), `tinkerVisit` (a Tinker's Rest's scene), `unequippedItem` (the region map with an item in the pack that isn't equipped: checked on every arrival on the map until its tip has been seen; tipEquip, which used `itemAcquired` and could be lost when the map was left before the gap ran out).

A tip shows once ever, one at a time, at least `TIP_GAP` s of play after the last (globals), never over a dialogue, and in its hook's states. Tips tied to a place (`searchStarted`, `prepStart`, `defeatSurvived` and the arrival states) show only in the state their moment happened in; if it passes while they wait they are dropped unseen and come again the next time. A Combat tip whose moment happened in Combat does the same. Every other tip is kept until it can show: in its own states or at the next calm moment, the region map or the next Prep (an item or potion gained on Victory, a moment during the sweep, a new region after the crossing, a potion bought in a scene left too soon). A tip that is waiting when the game arrives on the region map, or that comes up on arriving there, skips `TIP_GAP`. In Combat an open tip pauses the game.

Every tip whose speaker is the Druid is a thought (a cloud, no portrait or name), whatever its `style` cell says; `style` thought matters only for another speaker.

A tip's line and hint, and a dialogue's lines, may use `{item}`: the item the tip or dialogue is about (for `unequippedItem` the pack's newest unequipped item, for `itemAcquired` the item gained). It reads as the items tab's `phrase`, or, blank, the item's name, with "pair of " in front for shoes ("This {item}..." reads "This pair of Fernstep Boots..."). In a debug preview, with no item, it reads "item". A tips row with no id is a draft line and is skipped.
