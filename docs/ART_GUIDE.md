# Art Guide

> **Pixel scale policy (decided): all world art is drawn 1:1.** One art pixel = one world pixel of
> the 1920 x 1080 stage. This covers creatures, the Druid, summons, turrets, spots, decor, landmarks
> and ground textures. Full-screen art (region maps, scenes, title) is drawn at 1920 x 1080. Every
> sprite's `scale` in the sprites tab is 1 (the start-up checks warn otherwise): to make a thing
> bigger or smaller, redraw it at the size it should show. The game renders at the screen's real
> resolution (devicePixelRatio, at most 2) and scales sprites up with smoothing off, so art pixels
> stay square and sharp.

## Export checklist

1. **Canvas** at the final size from the start, never resized. Draw at 1:1, using the size in this
   guide. Search spots fit within the 90 x 90 rule.
2. **Crisp pixels:** use a hard-edged pixel brush, with no soft or anti-aliased edges.
3. **Transparent background:** hide or delete the Background layer before exporting.
4. **Export:** File > Export > PNG, with "Store alpha channel" ticked.
5. **No shadows:** don't paint shadows under creatures, allies or turrets. The game draws those, and
   it draws the flat oval under search spots too.
6. **Facing:** creatures face right; the game flips them. Spots and scenery are drawn as they stand.
7. **Ground point:** know where the object touches the ground and tell Claude Code. For search spots,
   that's the middle of the object's base, which the game centres on the oval. For creatures and
   scenery, it's the feet or trunk base.
8. **File name:** all lowercase, no spaces, region first if it's region-specific, for example
   `spot_tree_01.png`, `spot_reeds_01.png`, `spot_shrub_01.png`.
9. **Where to save it:** the PNG goes in `assets/sprites/`. Keep the .kra file elsewhere, outside the
   game folder.
10. **Then** tell Claude Code the file name, what it is and its ground point. It adds the sprites row
    and links it to the right tab. Re-import whichever tabs it lists.

Everything in the itch release (The Cinderwood, Hag's Causeway, The Lost Vale) that is drawn, one row
each, built from the game's code and data. Sizes were measured from the game's drawings: each thing
drawn alone at 1:1, its painted pixels counted (soft glows, see-through effects and ground shadows
left out). Hand-drawn things show their sprite; procedural things show what the code draws today,
which is the size to draw the art at.

## How to read the tables

- **Art now:** the sprite id if it is hand-drawn (sprites tab), else *procedural* (drawn by code).
- **Frame / Visible:** *Visible* is the painted area to draw. *Frame* is the PNG frame: for a sprite,
  its sprites tab size; for a procedural thing, a suggestion with 2 px of transparent margin on each
  side (any margin works).
- **Anchor (frame px):** the point that sits on the thing's position in the game, as `anchorX`,
  `anchorY` from the frame's top left (for the suggested frames, with that 2 px margin). What the
  point is differs per group and is said at the top of each.
- **Facing:** draw creatures facing **right** (`facing` = right); the game flips them. Turrets and
  scenery are drawn as they stand.
- **Main colours:** the drawing's most-used colours today, most used first. Scenery takes its
  level's palette, so its colours are from the level named.
- **Shadows** under creatures, allies and turrets are drawn by the game: don't paint them in.
  **Effects** (hit flash, slow, burning, Corrode, roots, shields, the Grim outline and smoke, HP bars,
  range rings) are drawn by the game over the art.

## How to add art

1. Save the PNG in `assets/sprites/`: a horizontal strip of frames, transparent background.
2. Add a row to the `sprites` tab: `id`, `file`, `frames`, `frameW`, `frameH`, `scale` (1),
   `anchorX`, `anchorY`, `frameAnchorX` (optional: one anchorX per frame, separated by spaces (`35 31 27`, so the sheet can't read it as one number),
   for a thing whose body shifts sideways between frames, so it stays put; blank: `anchorX`), `stride` (px walked per full walk cycle, for movers) or `fps` (for loops),
   `loop` (a loop's order: blank plays the frames forward, 1-2-3-1; `pingpong` there and back,
   1-2-3-2-1, so a wingbeat needs no repeated frames), `facing`, and `motion` (how the game moves it, see [Motion](#motion); blank: the usual one).
3. Put its id where the thing names its art: the table rows' **Sprite goes in** column says where.
   In short: the enemies tab's `sprite`, the druid tab's `sprite` keys, the summons tab's `sprite`
   (and the Vulture's `spriteFlying`), the turrets tab's `sprite`, `head` and `tint` per level, the
   features and decor tabs' `sprite_<region>` (scenery and landmarks), the groundTextures tab, and
   the **art tab** for everything else (one row per slot: projectiles, the pylon, the fern clump, the
   wall, the wreck, the Elder Squirrel, map icons and backgrounds, scenes and their characters, the
   equipment Druid, item, pattern and potion icons). An art tab row has `sprite`, `tint`, and
   `sprite_<region>` / `tint_<region>` for a region of its own (blank: `sprite` / `tint`).

Anything whose cell is blank, or whose file isn't there, keeps its procedural drawing. A thing
drawn from a sprite loses the code drawing's own little animations (a spinning vane, a Toader's
mouth, a pedlar's blink); the game moves the sprite instead (see [Motion](#motion)), or give it
frames and an `fps` to loop them, or turret parts (below).

## Motion

**Single still frames are enough.** The game moves each sprite in code, so a creature can be one
frame. It only ever shifts the frame by whole pixels, flips it, or tilts it a little (up to 8
degrees, with turned copies made when the art loads, the same RotSprite method as turret heads). It
never scales or squashes art. A sprite with real frames for an action (a walk strip with `stride`,
or the druid tab's `spriteWalk` and the other action sprites) shows its frames for that action, and
the code motion only fills in what has no frames.

The sprites tab's `motion` column picks a profile (blank: the usual one where the sprite is used):

| Profile | Usual for | What it does |
|---|---|---|
| `walker` | creatures, the Druid | breathing at rest, a bob and a lean into the way it walks, an attack (a short lean back, then a lunge at the target; bosses and mini-bosses rise and lean further back and slam down harder), the Druid's Beckoning (see the Druid's rows below), a 1 to 2 px knock-back with the hit flash, and on death it sinks a few pixels and dissolves in a pixel dither |
| `flyer` | the Stirge, the flying Vulture | a hovering bob with a quick wing-beat flutter, the attack lunge, the knock-back and the dissolve (the Vulture's swoop to its target stays as it is) |
| `hopper` | the Squirrel, the map's Druid token | a hop on each stride as it runs, breathing at rest |
| `pecker` | the landed Vulture | breathing, tipping forward on each peck |
| `floater` | the Slow Wisp | floating up and down and drifting from side to side |
| `turret` | turret bases and heads | a kick back along its aim on each shot (a turning turret's head kicks, its base stays) |
| `spin`, `recoil`, `jaw` | turret parts (below) | turning round its pivot, kicking back along the aim, or dropping as the turret fires |
| `scene` | the pedlar, the Rootkeeper, the scene Druid | breathing and a slow shift of weight |
| `still` | scenery, search spots, everything else | nothing |

All the amounts are the globals tab's `MOTION_` rows. With reduced motion (the computer's
setting, or `MOTION_REDUCED`) the ambient motion and the tilts stop and the action cues shrink to 1 px.
Scenery and search spots stay still (they're drawn once and cached), apart from the fern clump's
sway. Draw creatures standing on their feet on the bottom painted row: the lean and the wind-up
tilt them about their anchor.

**Turret parts.** A turret level can name extra part sprites in the turrets tab's `parts` (ids
separated by commas), drawn over the base and head. Each part's pivot (`pivotX`, `pivotY`, else its
anchor) sits on the base's pivot, the same mount point as a head, and on a turning turret it rides
the head's kick. Its `motion` says what it does: `spin` (turns round its pivot all the time, the
Sprinkler's vane), `recoil` (kicks back along the aim on a shot) or `jaw` (drops a few pixels as the
turret fires, the Toader's). Easiest: draw a part in a frame the same size as the base, in its
place, with the same anchor. A turret without parts just recoils.

**Tints.** A `tint` (`#rrggbb`) is multiplied over the whole sprite (white keeps the art as drawn):
the Peatjaw's over the Cinderjaw's art, a scene's per region.

**Key colours: parts the code colours.** Some art is coloured by the game: an item icon in its
item's two colours, a potion's liquid, the pedlar's cloak per trader. Paint those parts in shades of
two key colours, and the game swaps each for its colour at that pixel's brightness:

- **Magenta** (pure red + blue, no green: `#ff00ff` for the full colour, darker for shade, such as
  `#c000c0`, `#800080`; not below `#400040`): item icons' main colour (`iconColor`), the potion's
  liquid, the pedlar's cloak.
- **Cyan** (pure green + blue, no red: `#00ffff`, `#00c0c0`, `#008080` ...): item icons' accent
  (`iconAccent`), the pedlar's hood lining.

Keep the key colours pure (red and blue equal and green 0, or green and blue equal and red 0, give
or take 10), so the ordinary colours of your art are never swapped by mistake. Everything else is
drawn as painted.

**Turning turrets.** The Pebble Sprinkler and the Cinderjaw (and so the Peatjaw) can turn to aim:
give each level two sprites, `sprite` (the still base, its anchor on the location's centre) and
`head` (drawn **facing up**). In the sprites tab, the head's `pivotX`, `pivotY` is the point it turns
about, and the base's `pivotX`, `pivotY` is where that point sits on the base (blank: the base's
anchor). The game makes 32 turned copies of each head when the art loads (the RotSprite method:
scaled up 8x with Scale2x, turned, scaled back down, so the pixels stay crisp) and draws the nearest.
A turret with only `sprite` doesn't turn. The game draws its shadow and hit flash; the coloured
level rings on the pad belong to the art.

**Icons** (item marks, slot icons, the pattern scroll, potion vessels) are 64 x 64 frames, drawn
centred and scaled to the size shown (30 to 92 px): crisp when scaled up, smooth when down.

Ground textures are tiles in `assets/textures/`, named in the `groundTextures` tab instead; see
[Ground textures](#ground-textures).

## 1. Creatures

Anchor: the creature's ground point, under its centre, where its feet meet the ground. A flyer's body
floats above its ground point, so its anchor lies below the drawing (an `anchorY` bigger than the
frame is fine). **Grims** use their base type's art: a sprite-drawn Grim is drawn at its base
sprite's size with a darker tint, red eye, ember outline and smoke added by the game; a procedural
Grim is drawn larger (its `drawScale`, 1.1 for most). Their rows show the procedural Grim, for art of
their own later.

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| Wolf (`wolf`) | regular | Cinderwood | `wolfWalk` | enemies `sprite` (row `wolf`) | 54 x 37 (4 frames) | 54 x 34 | right | 27, 35 | #8b8271, #867d6c, #5e5543, #958c7a | Walk cycle (4 frames, stride 42). |
| Bear (`bear`) | regular | Cinderwood | `bearWalk` | enemies `sprite` (row `bear`) | 70 x 47 (4 frames) | 70 x 47 | right | 32, 47 | #3e3c41, #2f2c31, #484247, #474247 | Walk cycle (4 frames, stride 20). The procedural bear was 70 x 43. |
| Stirge (`stirge`) | regular, flies | Cinderwood, Hag's Causeway | `stirgeFlight` | enemies `sprite` (row `stirge`) | 57 x 36 (3 frames) | 57 x 33 | right | 35, 46 (frameAnchorX `35 31 27`) | #4a423f, #262425, #353030, #60504a | Wingbeat, 3 frames played 1-2-3-2 (`loop` pingpong, fps 16: 0.25 s); hovers, lunges and dissolves in code (`flyer`). Flies 18 px up. Also in Hag's Causeway. The still `stirge1` is kept in the sprites tab. |
| Ogre (`ogre`) | mini-boss | Cinderwood | `ogreWalk` | enemies `sprite` (row `ogre`) | 66 x 118 (4 frames) | 65 x 115 | right | 26, 115 | #857d66, #383b30, #7e7761, #604c32 | Walk cycle (4 frames, stride 28: about one step, a 0.93 s loop at his speed of 30), the club on his shoulder (red eye glow for the Grim at 47, 20 in frame 1, 46, 20 in the others); frame 1 is held while he stands, and he winds up, slams and dissolves in code (`walker`). The still `ogre1` is kept in the sprites tab. Also ends the Cinderwood: the Heartwood has no boss creature of its own, it ends with an Ogre and a Grim Ogre. The procedural Ogre was 114 x 115. Its enemies `radius` is blank, so its drawn size (feet, shadow, how far from the Druid it stands) is half its sprite's frame width, 33 (any enemy with a sprite may leave `radius` blank the same way). |
| Grim Wolf (`grimWolf`) | Grim regular | Cinderwood | base sprite `wolfWalk` | enemies `sprite` (row `grimWolf`; blank: its base type's) | 54 x 37 (4 frames) | 54 x 34 | right | 27, 35 | #8b8271, #867d6c, #5e5543, #958c7a | Grim of the Wolf: drawn from `wolfWalk` at its size, nothing to draw unless it gets its own art (the procedural Grim is 63 x 46). |
| Grim Bear (`grimBear`) | Grim regular | Cinderwood | base sprite `bearWalk` | enemies `sprite` (row `grimBear`; blank: its base type's) | 70 x 47 (4 frames) | 70 x 47 | right | 32, 47 | #3e3c41, #2f2c31, #484247, #474247 | Grim of the Bear: drawn from `bearWalk` at its size, nothing to draw unless it gets its own art (the procedural Grim is 81 x 64). |
| Grim Stirge (`grimStirge`) | Grim regular, flies | Cinderwood, Hag's Causeway | base sprite `stirgeFlight` | enemies `sprite` (row `grimStirge`; blank: its base type's) | 57 x 36 (3 frames) | 57 x 33 | right | 35, 46 (frameAnchorX `35 31 27`) | #4a423f, #262425, #353030, #60504a | Grim of the Stirge: drawn from `stirgeFlight` at its size (red eye glow per frame at 45, 14, then 41, 12, then 37, 10), nothing to draw unless it gets its own art (the procedural Grim is 45 x 40). Flies too. |
| Grim Ogre (`grimOgre`) | Grim mini-boss | Cinderwood | base sprite `ogreWalk` | enemies `sprite` (row `grimOgre`; blank: its base type's) | 66 x 118 (4 frames) | 65 x 115 | right | 26, 115 | #857d66, #383b30, #7e7761, #604c32 | Grim of the Ogre: drawn from `ogreWalk` at its size (red eye glow as the Ogre's), nothing to draw unless it gets its own art (the procedural Grim is 119 x 144). |
| Drowned Thrall (`thrall`) | regular | Hag's Causeway | procedural | enemies `sprite` (row `thrall`) | 32 x 41 | 28 x 37 | right | 15, 37 | #3e4a44, #6f8290, #46545e, #3f5e30 | Rises again from its body once (risen dead, muddy tint added by the game). Raised by the Bog King. |
| Mirebound Brute (`brute`) | regular | Hag's Causeway | procedural | enemies `sprite` (row `brute`) | 56 x 59 | 52 x 55 | right | 26, 56 | #5c5e4a, #3b3d2e, #5e4026, #2c2419 | Splash blow. Rises again like the Thrall. |
| The Drowned Knight (`knight`) | mini-boss | Hag's Causeway | procedural | enemies `sprite` (row `knight`) | 78 x 142 | 74 x 138 | right | 24, 138 | #7a4e30, #4a3020, #8a8a84, #a06a40 | Rises again like the Thrall. |
| The Bog King (`bogKing`) | boss | Hag's Causeway | procedural | enemies `sprite` (row `bogKing`) | 137 x 182 | 133 x 178 | right | 78, 174 | #211b14, #5a3e24, #3a3024, #cfc4a8 | Region boss. Rises out of the peat at his entrance (code), raises Thralls. |
| Grim Drowned Thrall (`grimThrall`) | Grim regular | Hag's Causeway | procedural (from its base type) | enemies `sprite` (row `grimThrall`; blank: its base type's) | 39 x 48 | 35 x 44 | right | 18, 42 | #2f3a42, #4c5d6a, #4b5c69, #3e4a44 | Grim of the Drowned Thrall. |
| Grim Mirebound Brute (`grimBrute`) | Grim regular | Hag's Causeway | procedural (from its base type) | enemies `sprite` (row `grimBrute`; blank: its base type's) | 65 x 71 | 61 x 67 | right | 30, 66 | #3e4234, #272a1f, #5e4026, #2c2419 | Grim of the Mirebound Brute. |
| Grim Drowned Knight (`grimKnight`) | Grim mini-boss | Hag's Causeway | procedural (from its base type) | enemies `sprite` (row `grimKnight`; blank: its base type's) | 82 x 160 | 78 x 156 | right | 26, 154 | #2e2018, #4e3424, #8a8a84, #7ee0a8 | Grim of the Drowned Knight. |
| Spider (`spider`) | regular | Lost Vale | procedural | enemies `sprite` (row `spider`) | 38 x 23 | 34 x 19 | right | 19, 20 | #2a1f33, #1e1626, #291e32, #1d1525 | Swarm. Its bite poisons the Druid (venom, code). |
| Lizardman (`lizardman`) | regular | Lost Vale | procedural | enemies `sprite` (row `lizardman`) | 46 x 51 | 42 x 47 | right | 23, 47 | #3f5224, #6f8a3e, #c4b27a, #8c8a80 |  |
| Lizard Hunter (`hunter`) | regular | Lost Vale | procedural | enemies `sprite` (row `hunter`) | 41 x 51 | 37 x 47 | right | 21, 47 | #3f5224, #6f8a3e, #c8a04a, #c4b27a | Throws spears that also hit turrets (see projectiles). Camouflaged: fades in the ferns (code). |
| Giant Lizard (`giantLizard`) | regular | Lost Vale | procedural | enemies `sprite` (row `giantLizard`) | 83 x 32 | 79 x 28 | right | 45, 27 | #6f8a3e, #3f5224, #b5552c, #c4b27a |  |
| Lizard Shaman (`shaman`) | regular | Lost Vale | procedural | enemies `sprite` (row `shaman`) | 35 x 52 | 31 x 48 | right | 19, 49 | #6e5238, #3f5224, #6f8a3e, #9b7941 | Shields allies (the bubble and threads are code). |
| Egg Sac (`broodEgg`) | egg sac (stationary) | Lost Vale | procedural | enemies `sprite` (row `broodEgg`) | 22 x 27 | 18 x 23 | right | 11, 24 | #e6dcc4, #c3ae9a, #c0aa96, #dbcdb7 | Laid by the Broodmother, stands still and hatches Spiders (the hatch is code). |
| The Broodmother (`broodmother`) | mini-boss | Lost Vale | procedural | enemies `sprite` (row `broodmother`) | 113 x 71 | 109 x 67 | right | 55, 67 | #2a1c30, #1e1424, #120a16, #c8bca8 | Lays egg sacs. Its bite poisons. |
| The High-Shaman (`highShaman`) | mini-boss | Lost Vale | procedural | enemies `sprite` (row `highShaman`) | 86 x 159 | 82 x 155 | right | 49, 153 | #5a3e2a, #4e3820, #7a3a24, #c8a04a | Raises the relic (pulse is code). |
| The Iron Oracle (`ironOracle`) | boss | Lost Vale | procedural | enemies `sprite` (row `ironOracle`) | 98 x 193 | 94 x 189 | right | 58, 188 | #26272c, #3a3f46, #1c1f24, #6f8a3e | Region boss. Stands on his perch, linked to the relic pylons (links are code). |
| Grim Spider (`grimSpider`) | Grim regular | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimSpider`; blank: its base type's) | 45 x 34 | 41 x 30 | right | 23, 29 | #1a1220, #1e1626, #1a121f, #120c18 | Grim of the Spider. |
| Grim Lizardman (`grimLizardman`) | Grim regular | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimLizardman`; blank: its base type's) | 54 x 61 | 50 x 57 | right | 27, 55 | #283318, #7a2f1c, #e2d6b6, #46582a | Grim of the Lizardman. |
| Grim Lizard Hunter (`grimHunter`) | Grim regular | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimHunter`; blank: its base type's) | 48 x 60 | 44 x 56 | right | 24, 54 | #283318, #46582a, #283317, #7a3a24 | Grim of the Lizard Hunter. |
| Grim Giant Lizard (`grimGiantLizard`) | Grim regular | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimGiantLizard`; blank: its base type's) | 95 x 39 | 91 x 35 | right | 51, 32 | #46582a, #283318, #465829, #997429 | Grim of the Giant Lizard. |
| Grim Lizard Shaman (`grimShaman`) | Grim regular | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimShaman`; blank: its base type's) | 41 x 65 | 37 x 61 | right | 22, 59 | #4a3626, #283318, #ff8928, #4e3820 | Grim of the Lizard Shaman. |
| Grim Egg Sac (`grimBroodEgg`) | Grim egg sac (stationary) | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimBroodEgg`; blank: its base type's) | 26 x 30 | 22 x 26 | right | 13, 25 | #b8a0b0, #b89fae, #b99fac, #b8a0af | Grim of the Egg Sac. |
| Grim Broodmother (`grimBroodmother`) | Grim mini-boss | Lost Vale | procedural (from its base type) | enemies `sprite` (row `grimBroodmother`; blank: its base type's) | 117 x 75 | 113 x 71 | right | 57, 69 | #1a1020, #1e1424, #120a16, #e6dcc4 | Grim of the Broodmother. |
| Pebble (`pebble`) | projectile | all | procedural | art `pebble` | 18 x 16 | 14 x 12 | its flight direction | 9, 8 | #c9c2b2, #4a443a, #b5afa0, #686157 | The Pebble Sprinkler's shot, with a short trail (code). Anchor: its centre. |
| Toader pellet (`pellet`) | projectile | all | procedural | art `pellet` | 14 x 14 | 10 x 10 | - | 7, 7 | #8f4fc4, #d6b3f0, #9151c5, #cca5ea | The Poison Toader's shot; bursts into a poison cloud (code). Anchor: its centre. |
| Hunter spear (`spear`) | projectile | Lost Vale | procedural | art `spear` | 36 x 10 | 32 x 6 | its flight direction (drawn pointing right) | 23, 5 | #dcd0af, #d1c5a4, #dbcfae, #d0c4a4 | Thrown by Lizard Hunters; it can hit turrets. Anchor: near the tip. |
| Relic pylon (`relicPylon`) | boss prop | Lost Vale (Shaman's Perch) | procedural | art `pylon` | 52 x 87 | 48 x 83 | - | 26, 85 | #5c665a, #2c3036, #7c8a74, #cfd8e2 | Three stand in the Iron Oracle's level; they take hits and break. Anchor: its base. |
| Relic pylon, broken | boss prop | Lost Vale (Shaman's Perch) | procedural | art `pylonBroken` | 94 x 45 | 90 x 41 | - | 26, 39 | #5c665a, #2c3036, #7c8a74, #383d44 | Its rubble once broken, same anchor. |

## 2. The Druid and allies

Anchor for the Druid and summons: the ground point under them (a flying Vulture floats above it).
Anchor for turrets, the slot pad and wrecks: the **build location's centre** (each location is a
38 px radius circle; turret art is designed for a 45 px footprint and scaled to it by the game today,
so a sprite should simply be drawn at the size listed). Turning turrets: a base and a head, see
[How to add art](#how-to-add-art). The wall is one scale tile (about 15 x 15, anchor at its centre)
the game repeats in rows along the wall's curve, and a cracked tile for below two thirds of its HP
(without one, the game draws cracks over the scales). An Elder Squirrel without its own sprite is
the Squirrel's, in silver with a faint glow, at the same size.

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| Druid (`druidStill`) | the Druid | all | `druidStill` | druid tab: `sprite`, `spriteIdle` ... `spriteDeath` | 73 x 104 | 51 x 104 | right | 39, 104 | #454a51, #454d56, #1c1c1c, #646973 | In battle only (Prep and Combat). The druid tab can name a sprite per action (`spriteIdle`, `spriteWalk`, `spriteStrike`, `spriteBeckon`, `spriteHit`, `spriteDeath`); until then the game moves the still frame. The procedural Druid is 45 x 80. |
| Druid, Beckoning | the Druid | all | procedural motion on `druidStill` (rise, lean back, staff-tip glow) | druid tab: `spriteBeckon` | 73 x 104 per frame, 2 frames (146 x 104 strip) | - | right | 39, 104 (as `druidStill`; `frameAnchorX` if his body shifts between the poses) | as `druidStill` | His summoning move, as he summons (Q W E R) or uses a potion: 0.8 s in 4 steps of 0.2 s (`MOTION_BECKON_STEP`). Frame 1: **arms half up**. Frame 2: **arms fully up**, staff raised (draw any glow at the tip into it). Played frame 1, frame 2, frame 1, then his still. With the strip the code rise, lean and glow stop; the summon's own effects stay. |
| Bough Double (`double`) | summon | all | `druidStill` (tinted by the game) | - (the Druid's) | 73 x 104 | 51 x 104 | right | 39, 104 | #454a51, #454d56, #1c1c1c, #646973 | The Druid's sprite, brown and see-through. No art of its own needed. |
| Vulture, landed (`vulture`) | summon | all | procedural | summons `sprite` (row `vulture`) | 66 x 45 | 62 x 41 | right | 34, 37 | #2f2019, #4a3326, #e9e2d2, #d98b80 | Pecks while landed. |
| Vulture, flying | summon | all | procedural | summons `spriteFlying` (row `vulture`) | 66 x 38 | 62 x 34 | right | 34, 63 | #4a3326, #e9e2d2, #d98b80, #e3c15a | Flies 26 px up and dives; wings beat (code). |
| Squirrel (`squirrel`) | summon | all | procedural | summons `sprite` (row `squirrel`) | 55 x 60 | 51 x 56 | right | 31, 51 | #a0623a, #8b5530, #c58a5a, #e6cfa6 | Runs to drops and bites enemies. |
| Elder Squirrel | summon (potion) | all | procedural | art `elderSquirrel` | 69 x 78 | 65 x 74 | right | 39, 67 | #b4b0aa, #8e8a86, #f1ede4, #efe9dc | From the Burrowcall potion: the Squirrel at 1.3x in silver with a faint glow. |
| Slow Wisp (`slowWisp`) | summon | all | procedural | summons `sprite` (row `slowWisp`) | 38 x 38 | 34 x 34 | its flight direction | 13, 19 | #cddff1, #d3e3f3, #deeaf6, #dbe8f5 | A glowing orb with a fading trail (code). Anchor: its centre. |
| Reeva | familiar | all | none on the battlefield | - | - | - | - | - | - | The Druid's raven, a telepathic voice in dialogue only: Reeva's art is the dialogue portrait (group 4). |
| Slot pad (empty build spot) | turret base | all | procedural | not yet (code) | 56 x 41 | 52 x 37 | - | 28, 5 | (see-through) | Drawn under every turret, see-through (its opacity is set in globals). |
| Pebble Sprinkler level 1 (`sprinkler`) | turret | all | procedural | turrets `sprite` (base) + `head` (row `sprinkler` level 1) | 46 x 56 | 42 x 52 | as it stands | 23, 35 | #5b3d22, #8a6236, #4a3a2c, #896235 | Turns to aim (drawn facing up). One sprite per level. |
| Pebble Sprinkler level 2 (`sprinkler`) | turret | all | procedural | turrets `sprite` (base) + `head` (row `sprinkler` level 2) | 54 x 70 | 50 x 66 | as it stands | 27, 35 | #e8c547, #5b3d22, #4a3a2c, #8a6236 | One sprite per level. |
| Pebble Sprinkler level 3 (`sprinkler`) | turret | all | procedural | turrets `sprite` (base) + `head` (row `sprinkler` level 3) | 62 x 74 | 58 x 70 | as it stands | 31, 36 | #8fd8ff, #5b3d22, #4a3a2c, #8a6236 | One sprite per level. |
| Pebble Sprinkler level 4 (`sprinkler`) | turret | all | procedural | turrets `sprite` (base) + `head` (row `sprinkler` level 4) | 72 x 77 | 68 x 73 | as it stands | 36, 36 | #8fd8ff, #d9dee6, #5b3d22, #8a6236 | One sprite per level. Level name: Hailstone. |
| Pebble Sprinkler level 5 (`sprinkler`) | turret | all | procedural | turrets `sprite` (base) + `head` (row `sprinkler` level 5) | 72 x 77 | 68 x 73 | as it stands | 36, 36 | #8fd8ff, #ffd23f, #5b3d22, #8a6236 | One sprite per level. Level name: Stormspinner. Levels 4 and 5 are the same size today. |
| Poison Toader level 1 (`toader`) | turret | all | procedural | turrets `sprite` (row `toader` level 1) | 44 x 36 | 40 x 32 | as it stands | 22, 18 | #4f8a3c, #9cc46a, #a173c4, #2b4a22 | Mouth opens on each shot. One sprite per level. |
| Poison Toader level 2 (`toader`) | turret | all | procedural | turrets `sprite` (row `toader` level 2) | 54 x 53 | 50 x 49 | as it stands | 27, 18 | #4f8a3c, #9cc46a, #a173c4, #2b4a22 | One sprite per level. |
| Poison Toader level 3 (`toader`) | turret | all | procedural | turrets `sprite` (row `toader` level 3) | 62 x 64 | 58 x 60 | as it stands | 31, 26 | #4f8a3c, #9cc46a, #a173c4, #6c3d8c | One sprite per level. |
| Poison Toader level 4 (`toader`) | turret | all | procedural | turrets `sprite` (row `toader` level 4) | 72 x 70 | 68 x 66 | as it stands | 36, 29 | #4f8a3c, #9cc46a, #a173c4, #6c3d8c | One sprite per level. Level name: Bog Belcher. |
| Poison Toader level 5 (`toader`) | turret | all | procedural | turrets `sprite` (row `toader` level 5) | 72 x 70 | 68 x 66 | as it stands | 36, 29 | #9cc46a, #4f8a3c, #a173c4, #9cdb6a | One sprite per level. Level name: Rotmaw. Levels 4 and 5 are the same size today. |
| Cinderjaw level 1 (`cinderjaw`) | turret | Cinderwood, Lost Vale | procedural | turrets `sprite` (base) + `head` (row `cinderjaw` level 1) | 44 x 41 | 40 x 37 | as it stands | 19, 22 | #6d675c, #6f6c4c, #4d4b34, #8c867a | Turns to aim; breathes a fire cone (code). One sprite per level. |
| Cinderjaw level 2 (`cinderjaw`) | turret | Cinderwood, Lost Vale | procedural | turrets `sprite` (base) + `head` (row `cinderjaw` level 2) | 54 x 57 | 50 x 53 | as it stands | 27, 22 | #6d675c, #4d4b34, #8c867a, #6f6c4c | One sprite per level. |
| Cinderjaw level 3 (`cinderjaw`) | turret | Cinderwood, Lost Vale | procedural | turrets `sprite` (base) + `head` (row `cinderjaw` level 3) | 62 x 62 | 58 x 58 | as it stands | 31, 24 | #6d675c, #4d4b34, #8c867a, #6f6c4c | One sprite per level. |
| Cinderjaw level 4 (`cinderjaw`) | turret | Cinderwood, Lost Vale | procedural | turrets `sprite` (base) + `head` (row `cinderjaw` level 4) | 72 x 65 | 68 x 61 | as it stands | 36, 24 | #6d675c, #4d4b34, #8c867a, #ffb260 | One sprite per level. Level name: Searing Maw. |
| Cinderjaw level 5 (`cinderjaw`) | turret | Cinderwood, Lost Vale | procedural | turrets `sprite` (base) + `head` (row `cinderjaw` level 5) | 72 x 65 | 68 x 61 | as it stands | 36, 24 | #6d675c, #8c867a, #4d4b34, #ffb260 | One sprite per level. Level name: Inferno Jaw. Levels 4 and 5 are the same size today. |
| Peatjaw level 1 (`peatjaw`) | turret | Hag's Causeway (replaces the Cinderjaw) | procedural | turrets `sprite` + `head` (row `peatjaw` level 1; blank: the Cinderjaw's, with `tint`) | 44 x 41 | 40 x 37 | as it stands | 19, 22 | #4a3c2e, #4e4632, #342e20, #6a8a4a | The Cinderjaw's Hag's Causeway form. One sprite per level. |
| Peatjaw level 2 (`peatjaw`) | turret | Hag's Causeway (replaces the Cinderjaw) | procedural | turrets `sprite` + `head` (row `peatjaw` level 2; blank: the Cinderjaw's, with `tint`) | 54 x 57 | 50 x 53 | as it stands | 27, 22 | #4a3c2e, #342e20, #6a8a4a, #4e4632 | One sprite per level. |
| Peatjaw level 3 (`peatjaw`) | turret | Hag's Causeway (replaces the Cinderjaw) | procedural | turrets `sprite` + `head` (row `peatjaw` level 3; blank: the Cinderjaw's, with `tint`) | 62 x 62 | 58 x 58 | as it stands | 31, 24 | #4a3c2e, #342e20, #6a8a4a, #4e4632 | One sprite per level. |
| Peatjaw level 4 (`peatjaw`) | turret | Hag's Causeway (replaces the Cinderjaw) | procedural | turrets `sprite` + `head` (row `peatjaw` level 4; blank: the Cinderjaw's, with `tint`) | 72 x 65 | 68 x 61 | as it stands | 36, 24 | #4a3c2e, #342e20, #6a8a4a, #d86a3a | One sprite per level. Level name: Smoulder Maw. |
| Peatjaw level 5 (`peatjaw`) | turret | Hag's Causeway (replaces the Cinderjaw) | procedural | turrets `sprite` + `head` (row `peatjaw` level 5; blank: the Cinderjaw's, with `tint`) | 72 x 65 | 68 x 61 | as it stands | 36, 24 | #4a3c2e, #6a8a4a, #342e20, #d86a3a | One sprite per level. Level name: Bogfire Jaw. Levels 4 and 5 are the same size today. |
| Scale Bulwark level 1 (`bulwark`) | turret | Lost Vale (region 3 on) | procedural | turrets `sprite` (row `bulwark` level 1) | 40 x 38 | 36 x 34 | as it stands | 20, 19 | #6b675d, #8a8576, #66803c, #4f6a34 | Raises a wall across its lane (below). One sprite per level. |
| Scale Bulwark level 2 (`bulwark`) | turret | Lost Vale (region 3 on) | procedural | turrets `sprite` (row `bulwark` level 2) | 54 x 54 | 50 x 50 | as it stands | 27, 19 | #6b675d, #8a8576, #66803c, #4f6a34 | One sprite per level. |
| Scale Bulwark level 3 (`bulwark`) | turret | Lost Vale (region 3 on) | procedural | turrets `sprite` (row `bulwark` level 3) | 62 x 62 | 58 x 58 | as it stands | 31, 24 | #6b675d, #8a8576, #c8d888, #66803c | One sprite per level. |
| Scale Bulwark level 4 (`bulwark`) | turret | Lost Vale (region 3 on) | procedural | turrets `sprite` (row `bulwark` level 4) | 72 x 65 | 68 x 61 | as it stands | 36, 24 | #6b675d, #c8d888, #8a8576, #66803c | One sprite per level. Level name: Shieldscale Rampart. |
| Scale Bulwark level 5 (`bulwark`) | turret | Lost Vale (region 3 on) | procedural | turrets `sprite` (row `bulwark` level 5) | 72 x 70 | 68 x 66 | as it stands | 36, 29 | #6b675d, #c8d888, #8a8576, #66803c | One sprite per level. Level name: Thornscale Bastion. Levels 4 and 5 are the same size today. |
| Scale Bulwark wall | turret wall | Lost Vale | procedural | art `bulwarkScale`, `bulwarkScaleCracked` | 130 x 47 | 126 x 43 | across the lane | 65, 35 | #66803c, #94884a, #7f8f42, #4f6a34 | Rows of overlapping 15 px scales along a curve spanning the corridor (95 to 125 px wide), 30 px high, rising from the ground; it follows the lane's direction, so art would be one scale (about 15 x 15) the game repeats. Measured across a 110 px corridor. Cracks as it weakens (code). |
| Turret wreck | turret, broken | Lost Vale (turrets hit by spears) | procedural | art `turretWreck` | 37 x 21 | 33 x 17 | - | 21, 0 | #7a766c, #3a2c1e, #4c4942, #5e4a34 | Planks, stones and a bent cup on the slot once a turret is destroyed; the same for every turret type. Anchor: the location centre (the pile lies just below it). |

## 3. World

### Ground textures

The battle ground can be hand-painted: tiled textures replace the procedural floor and corridors
where the `groundTextures` tab names them. Decoration, search spots, mire, streams and flat patches
(water, mist, ash) are still drawn by the game on top.

| Region | Art now | Sprite goes in | Tiles | Main colours today | Notes |
|---|---|---|---|---|---|
| Cinderwood | hand-painted (`groundTextures` row `cinderwood`) | groundTextures (a row per region or level) | `cinder_ground_2.png` (was `cinder_ground.png`), `cinder_patch_a_2.png`, `cinder_patch_b_2.png`, `cinder_lane_2.png` (were `cinder_patch_a.png`, `cinder_patch_b.png`, `cinder_lane.png`), 512 x 512 each | - | Transition `smooth`. |
| Hag's Causeway | procedural | groundTextures (a row per region or level) | ground, patch A, patch B, lane: 512 x 512 each, seamless | floor #2c3a32, corridor #5a5c4c, edge #2a2c24 (from Tallow Fen) | Each level has its own palette in its map file; a region row covers them all, a level row overrides it. |
| Lost Vale | procedural | groundTextures (a row per region or level) | ground, patch A, patch B, lane: 512 x 512 each, seamless | floor #20402a, corridor #5a5434, edge #263220 (from Emerald Gully) | Each level has its own palette in its map file; a region row covers them all, a level row overrides it. |

| Slot | Column | Size | Where it goes |
|---|---|---|---|
| Ground | `ground` | 512 x 512, seamless | tiled over the whole stage |
| Patch A | `patchA` | 512 x 512, seamless | blended into the ground in organic areas |
| Patch B | `patchB` | 512 x 512, seamless | the same, with its own areas (drawn over patch A) |
| Lane | `lane` | 512 x 512, seamless | the corridors and the Druid's clearing |
| Mire | `mire` | 512 x 512, seamless | the wet body of the mire patches (Hag's Causeway) |

Every tile is drawn **1:1 with world px** from the stage's top left, never scaled or rotated.

**The tab.** One row per region (`id` = the region), plus optional rows for single levels (`id` =
the level), whose filled cells override their region's. Per layer: the file, an optional `Tint`
(`#rrggbb`, multiplied over the texture) and `Opacity` (0 to 1, blank = 1). Settings:

- `transitionStyle`: `dither` (the two textures interleave pixel by pixel through an 8 x 8 Bayer
  pattern, so the art stays crisp) or `smooth` (an alpha fade).
- `patchScale`: px, the size of a typical patch area. `patchACoverage` / `patchBCoverage`: the share
  of the stage (0 to 1) each patch texture covers. `patchTransition`: px, how wide the blend between
  a patch and the ground is.
- `laneFadeWidth`: px. The lane texture is at full strength in the corridor's middle, starts fading
  this far inside the corridor's edge and is gone this far past it. The middle 40% of the corridor
  always stays at full strength. `laneEdgeNoise`: px, a gentle wobble of the edge.

**How it is blended.** The patches follow a seeded noise field over the whole stage (each level gets
its own, the same every time), so they are irregular areas with wide, gradual edges. The lane
follows the corridors' shape as one piece, so curves and joins have no seams, and it has no darker
rim. Every blend is worked out on the textures' own pixel grid, so a dither pattern lines up with
your pixels. A blank file, or one that isn't there yet, keeps that part procedural (without a ground
texture the patches are dropped too). Corridors are 95 to 125 px wide, depending on the level.

**Painting tips.** Make every tile seamless and avoid one striking detail that repeats visibly every
512 px. Keep the contrast gentle: units, spots and effects must read on top. Keep ground, patch and
lane textures close in value, told apart more by hue and texture, so dithered transitions look like
natural mixing. The lane should still read as the walkable path. Paint fully opaque tiles.

### The mire and other ground shapes

| Thing | Region(s) | Art now | Sprite goes in | Size | Notes |
|---|---|---|---|---|---|
| Mire | Hag's Causeway | procedural | groundTextures `mire` | patches on a 16 px cell grid, each cell a round dab, deeper cells darker, with bubbles | Placed per level in its map file (the map editor paints it). Drops sink into it (the sink is code). A `mire` texture (512 x 512, seamless, with `mireTint` and `mireOpacity`) fills the patches' wet body, 1:1 from the stage's top left; the muddy rim, sheen, reed tufts and bubbles are still drawn over it. |
| Ground patches, mist, water, streams, the Sallow Mere, ash pits | all (ash pits: Cinderwood) | procedural | not yet (code) | per object in the map files | Flat shapes on the ground under everything, coloured by the level's palette. |

### Search spots

Anchor: the object's ground point, in the middle of its footprint (not the front edge). The game
centres a flat 94 x 36 px oval on it (brighter on hover, gone once searched), the same for every
spot. A hand-drawn spot is named per region in the features tab's `sprite_<region>` columns; several
ids separated by commas are **variants**, one picked per spot from where the layout put it. Every
spot draws the same in every region today (the regions differ only by which spots they use). For a
procedural spot the anchor is given at its ground point too (the code draws it round the location
centre, its ground point a few px lower).

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| Tree (`tree`) | search spot | all | `fruitTree1` | features `sprite_<region>` (row `tree`) | 90 x 90 | 63 x 76 | - | 41, 89 | greens, orange fruit, brown trunk | No variants yet. Anchor: the middle of the trunk base. The procedural tree is 50 x 72 with its anchor at its middle (25, 39); the sprite stands on its base, so it rises higher above the spot. |
| Reed Patch (`reedPatch`) | search spot | all | `reeds1` | features `sprite_<region>` (row `reedPatch`) | 65 x 90 | 53 x 84 | - | 34, 83 | teal pool, dark green-grey stems, brown heads | No variants yet. Anchor: the middle of the pool at its base. The procedural reed patch is 54 x 51; the sprite is taller. |
| Shrub (`shrub`) | search spot | all | `shrub1` | features `sprite_<region>` (row `shrub`) | 90 x 90 | 74 x 34 | - | 44, 66 | dark and mid greens | No variants yet. Anchor: the middle of its base. The procedural shrub is 58 x 46; the sprite is wider and lower. |
| Ruins (`ruins`) | search spot | all | `ruins2` (was `ruins1`) | features `sprite_<region>` (row `ruins`) | 90 x 74 | 90 x 73 | - | 45, 55 | #22272e, #21262d, #23282f, #20252c | No variants yet. The procedural ruins is 54 x 45. The sprite is about 1.7x as big: redraw smaller if it should match. |
| Pond (`pond`) | search spot | all | `pond1` | features `sprite_<region>` (row `pond`) | 90 x 60 | 80 x 36 | - | 45, 45 | #2e5571, #4e5c71, #66595a, #696e81 | No variants yet. The procedural pond is 61 x 40. The sprite is wider and flatter, close in size. |
| Peat Bog (`peatBog`) | search spot | Hag's Causeway | procedural | features `sprite_<region>` (row `peatBog`) | 58 x 44 | 54 x 40 | - | 29, 23 | #2e2419, #3e2c1c, #1c2a2a, #9a9a92 |  |
| Saurian Den (`saurianDen`) | search spot | Lost Vale | procedural | features `sprite_<region>` (row `saurianDen`) | 56 x 35 | 52 x 31 | - | 28, 16 | #4a3b26, #5e4b30, #16110a, #6e5232 |  |
| Fern clump (hidden spot) | search spot cover | Lost Vale | procedural | art `fernClump` | 68 x 67 | 64 x 63 | - | 34, 45 | #4a7f36, #2c4f26, #79ad4e, #a3cc6a | Covers a hidden search spot until revealed; sways, parts while being searched and clears (code). Anchor: the location centre. |

### Scenery per region

Anchor: the object's base point (its x, y in the map file), where it meets the ground: a tree's
trunk base, a rock's bottom middle. That point is also its depth (lower on screen = in front). Sizes
are for the median object of each kind in that region's maps; *Scale range* is the spread of the
map objects' `scale` (a multiplier of the kind's default size). A hand-drawn kind is drawn at its
sprite's own size (a map object's scale is left out so pixels stay crisp), so draw each variant at
the size it should show, and give a kind several variants to vary it.

**How to add scenery art:** save the PNG in `assets/sprites/` (one still frame), add a sprites tab
row, and name it in the decor tab: the kind's row (`id` = the map files' type), the region's
`sprite_<region>` column. Several ids separated by commas are variants; each object picks one from
where it stands, or the map editor sets one per object. A blank cell keeps the procedural drawing.
Leave transparent margin round the drawing if you like: the footprint that keeps scenery off
corridors and spots comes from the visible pixels only.

**Cinderwood**

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| `bush` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `bush`) | 44 x 33 | 40 x 29 | - | 22, 29 | #3d5348, #566d60, #3c5247, #3c5248 | 994 in maps, scale 0.80-1.25, colours from Gallows Copse. |
| `tree` | scenery | Cinderwood | `cinderTree1` | decor `sprite_cinderwood` (row `tree`) | 90 x 90 | 56 x 56 | - | 45, 71 | #554029, #4c5f48, #615141, #71776a | 494 in maps (99 turned into stumps), scale 0.80-1.25, colours from Mossbound Cairn. The procedural one is 52 x 87; the sprite is shorter. |
| `thornBush` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `thornBush`) | 50 x 34 | 46 x 30 | - | 25, 32 | #3f2836, #7a4a62, #794961, #794a61 | 143 in maps, scale 0.80-1.25, colours from Blackthorn Hollow. |
| `charredBush` | scenery | Cinderwood | `charredShrub1`, `charredShrub2` | decor `sprite_cinderwood` (row `charredBush`) | 69 x 60 | 60 x 57, 42 x 41 | - | 33, 57 and 34, 56 | - | Tornville Haunt's shrubs, a variant each by where it stands. Without a sprite it draws as a plain `bush`. |
| `rock` | scenery | Cinderwood | `rock1`, `rock2` | decor `sprite_cinderwood` (row `rock`) | 69 x 60 | 24 x 15, 47 x 25 | - | 33, 53 and 36, 53 | - | A variant each by where it stands; Tornville Haunt names them (3 of each). The procedural one is 32 x 23. |
| `charredTree` | scenery | Cinderwood | `charredTree1` | decor `sprite_cinderwood` (row `charredTree`) | 90 x 90 | 55 x 63 | - | 40, 89 | #161210, #74623a, #15110f, #151110 | 42 in maps, scale 0.81-1.25, colours from Blackbark Orchard. |
| `gnarledTree` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `gnarledTree`) | 72 x 87 | 68 x 83 | - | 37, 80 | #1d3524, #2f2530, #2f5838, #2e242f | 33 in maps, scale 0.80-1.25, colours from Wychwood Circle. |
| `bareTree` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `bareTree`) | 56 x 93 | 52 x 89 | - | 30, 87 | #f2ece0, #d8d2c4, #f2ecdf, #f2ebe0 | 27 in maps, scale 0.81-1.25, colours from Bone Orchard. |
| `standingStone` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `standingStone`) | 24 x 38 | 20 x 34 | - | 12, 36 | #46445a, #6a6878, #605f70, #4c4a5f | 10 in maps, scale 0.60, colours from Wychwood Circle. |
| `stump` | scenery | Cinderwood | `stump1` | decor `sprite_cinderwood` (row `stump`) | 50 x 44 | 48 x 44 | - | 25, 40 | #1c1714, #622e1b, #1b1613, #251915 | 107 in maps (99 of them were trees, about 1 in 6 of each Cinderwood map's), colours from The Burnt Hamlet. The procedural one is 25 x 25; the sprite is twice its size. |
| `mushrooms` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `mushrooms`) | 21 x 16 | 17 x 12 | - | 11, 14 | #b48ce0, #d8d0c0, #b28bde, #d7cfbf | 7 in maps, scale 0.82-1.21, colours from Wychwood Circle. |
| `root` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `root`) | 80 x 38 | 76 x 34 | - | 40, 21 | #3a2a20, #5a4232, #20160e, #39291f | 5 in maps, scale 0.85, colours from The Heartwood. |
| `scorchedStones` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `scorchedStones`) | 45 x 18 | 41 x 14 | - | 22, 12 | #5a524a, #3a342e, #1a1512, #584f48 | 3 in maps, scale 0.65-0.69, colours from The Ember Road. |
| `charredBeams` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `charredBeams`) | 45 x 18 | 41 x 14 | - | 23, 14 | #141110, #13100f, #3a2e26, #392d25 | 2 in maps, scale 0.70-0.88, colours from The Burnt Hamlet. |
| `gravestone` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `gravestone`) | 25 x 35 | 21 x 31 | - | 11, 32 | #5e5e58, #8a8a84, #74746e, #70706b | 2 in maps, scale 0.83-1.02, colours from Forgotten Barrow. |
| `kiln` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `kiln`) | 64 x 36 | 60 x 32 | - | 32, 27 | #3d342c, #5a4c3e, #1a120c, #3c332b | 2 in maps, scale 0.82-1.23, colours from Charcoal Burner's Camp. |
| `charredRoof` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `charredRoof`) | 61 x 31 | 57 x 27 | - | 29, 24 | #141110, #3a2e26, #13100f, #392d25 | 1 in maps, scale 0.77, colours from The Burnt Hamlet. |
| `slab` | scenery | Cinderwood | procedural | decor `sprite_cinderwood` (row `slab`) | 40 x 26 | 36 x 22 | - | 20, 17 | #8a8a84, #5e5e58, #888882, #72726c | 1 in maps, scale 0.85, colours from Forgotten Barrow. |

**Hag's Causeway**

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| `bush` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `bush`) | 44 x 33 | 40 x 29 | - | 22, 29 | #3e4630, #6a7448, #3d452f, #3d4530 | 1065 in maps, scale 0.80-1.25, colours from The Drowned Tannery. |
| `tree` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `tree`) | 56 x 91 | 52 x 87 | - | 28, 89 | #1c2c1c, #2c2a1e, #2b291d, #1b2b1b | 609 in maps, scale 0.80-1.25, colours from The Corpse Reedbeds. |
| `reeds` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `reeds`) | 30 x 29 | 26 x 25 | - | 15, 26 | #6a7448, #4a3622, #697347, #4a3822 | 167 in maps, scale 0.80-1.23, colours from The Drowned Tannery. |
| `willowTree` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `willowTree`) | 90 x 71 | 86 x 67 | - | 48, 64 | #a8a69a, #e4e0d2, #ccc8ba, #8e8a7e | 83 in maps, scale 0.80-1.25, colours from Bonewhite Willows. |
| `reedWall` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `reedWall`) | 49 x 48 | 45 x 44 | - | 27, 45 | #7a8a46, #3e5a2e, #3e3220, #798a45 | 79 in maps, scale 0.94-1.26, colours from The Corpse Reedbeds. |
| `wormwoodBush` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `wormwoodBush`) | 38 x 25 | 34 x 21 | - | 18, 22 | #9aa88e, #6a7a62, #99a88e, #697961 | 61 in maps, scale 0.81-1.25, colours from Wormwood Hollow. |
| `rock` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `rock`) | 32 x 23 | 28 x 19 | - | 16, 19 | #5a5e58, #3a3e3a, #7a7e76, #595d57 | 56 in maps, scale 0.81-1.25, colours from The Widow's Mire. |
| `orchardTree` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `orchardTree`) | 79 x 94 | 75 x 90 | - | 41, 87 | #22261e, #2c241c, #1c1418, #32382c | 47 in maps, scale 0.82-1.22, colours from Carrion Orchard. |
| `sunkenRoof` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `sunkenRoof`) | 54 x 28 | 50 x 24 | - | 25, 26 | #4a3622, #7a5e3a, #795d39, #493521 | 13 in maps, scale 0.58-0.95, colours from The Drowned Tannery. |
| `brokenFence` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `brokenFence`) | 38 x 23 | 34 x 19 | - | 19, 19 | #2c261e, #4c4232, #2b251d, #483f2f | 11 in maps, scale 0.64-0.95, colours from The Blackwater Shrine. |
| `tallowCandles` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `tallowCandles`) | 32 x 22 | 28 x 18 | - | 15, 15 | #e8e0c8, #ffe2a0, #c8bfa4, #d2c9af | 8 in maps, scale 0.61-0.97, colours from Tallow Fen. |
| `leechStones` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `leechStones`) | 47 x 21 | 43 x 17 | - | 22, 14 | #3a423e, #5a645e, #1a1210, #59635d | 5 in maps, scale 0.66-0.99, colours from The Leechwater Pools. |
| `lanternPole` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `lanternPole`) | 23 x 59 | 19 x 55 | - | 5, 55 | #2a2822, #ffd890, #3a2e22, #4c4330 | 3 in maps, scale 0.85-1.02, colours from The Lantern Fen. |
| `dryingRack` | scenery | Hag's Causeway | procedural | decor `sprite_hags` (row `dryingRack`) | 50 x 42 | 46 x 38 | - | 25, 38 | #7a5e42, #4a3622, #664d34, #493622 | 1 in maps, scale 1.14, colours from The Drowned Tannery. |

**Lost Vale**

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| `fernBush` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `fernBush`) | 48 x 19 | 44 x 15 | - | 24, 13 | #4a8a40, #2a5e2e, #498940, #4a893f | 1634 in maps, scale 0.80-1.62, colours from The Moss-Crowned Gate. |
| `fernTree` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `fernTree`) | 79 x 70 | 75 x 66 | - | 32, 64 | #3c3222, #164024, #2e622e, #153f23 | 1121 in maps, scale 0.80-1.25, colours from Serpent's Rest. |
| `tree` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `tree`) | 68 x 80 | 64 x 76 | - | 34, 78 | #173e22, #2a5c2c, #3c3222, #163d21 | 590 in maps, scale 0.80-1.25, colours from The Saurian Crossing. |
| `rock` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `rock`) | 34 x 23 | 30 x 19 | - | 17, 19 | #5c665a, #3a4438, #7c8a74, #5d685b | 130 in maps, scale 0.80-1.25, colours from Serpent's Rest. |
| `reeds` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `reeds`) | 30 x 29 | 26 x 25 | - | 15, 26 | #4a8a40, #4a3a24, #4a893f, #498a3f | 36 in maps, scale 0.90, colours from Sunken Atrium. |
| `web` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `web`) | 56 x 52 | 52 x 48 | - | 28, 50 | #26201a | 10 in maps, scale 0.85-1.22, colours from Broodmother's Den. |
| `totem` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `totem`) | 20 x 84 | 16 x 80 | - | 10, 82 | #5a4630, #4a3a24, #b04e2a, #1a1410 | 10 in maps, scale 0.84-1.02, colours from The Scale-Shrine. |
| `baskingStones` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `baskingStones`) | 64 x 24 | 60 x 20 | - | 34, 14 | #82806a, #2e3430, #a19a77, #918d70 | 9 in maps, scale 0.90-1.24, colours from Serpent's Rest. |
| `ironStake` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `ironStake`) | 14 x 36 | 10 x 32 | - | 6, 34 | #2e3338, #44443c, #7f7348, #353939 | 9 in maps, scale 0.80-1.18, colours from The Ironspan. |
| `glyphStone` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `glyphStone`) | 27 x 47 | 23 x 43 | - | 13, 45 | #1e2124, #857d4c, #a89b59, #404031 | 8 in maps, scale 0.83-1.09, colours from The Hollow Ziggurat. |
| `lilyPads` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `lilyPads`) | 39 x 21 | 35 x 17 | - | 20, 11 | #2a5e2e, #f0e6f0, #d4d2d4, #efe4e7 | 6 in maps, scale 1.00, colours from Glasswater Basin. |
| `scaleOffering` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `scaleOffering`) | 28 x 38 | 24 x 34 | - | 14, 36 | #5a4630, #4f8a3a, #f0cc5c, #4e8a39 | 6 in maps, scale 0.83-1.24, colours from The Scale-Shrine. |
| `coilStone` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `coilStone`) | 28 x 46 | 24 x 42 | - | 14, 44 | #2e3430, #565a50, #4f8a3a, #787e70 | 6 in maps, scale 1.00, colours from The Coilstone Circle. |
| `hangingVines` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `hangingVines`) | 34 x 67 | 30 x 63 | - | 17, 73 | #4a8a40, #2a5e2e, #295e2d, #498a3f | 5 in maps, scale 0.87-1.19, colours from The Whispering Canopy. |
| `elderColumn` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `elderColumn`) | 22 x 53 | 18 x 49 | - | 11, 51 | #4e5650, #2e3430, #6e786c, #616a60 | 5 in maps, scale 0.82-1.00, colours from Sunken Atrium. |
| `violetGlow` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `violetGlow`) | 24 x 17 | 20 x 13 | - | 11, 15 | #a47ce0, #a37ce0 | 5 in maps, scale 0.82-1.25, colours from Broodmother's Den. |
| `flagstones` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `flagstones`) | 64 x 35 | 60 x 31 | - | 30, 22 | #4e5650, #4f8a3a, #2e3430, #4a534d | 4 in maps, scale 1.04-1.23, colours from Fernbound Court. |
| `cocoons` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `cocoons`) | 42 x 67 | 38 x 63 | - | 19, 63 | #26201a, #595552, #433f3b, #5c5a56 | 4 in maps, scale 0.82-1.18, colours from Broodmother's Den. |
| `glowFungus` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `glowFungus`) | 32 x 21 | 28 x 17 | - | 15, 19 | #c8f0d8, #c7f0d7 | 4 in maps, scale 0.91-1.11, colours from Broodmother's Hollow. |
| `boneLitter` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `boneLitter`) | 40 x 14 | 36 x 10 | - | 21, 8 | #d8cfb6, #efe8d8, #dfd6c0, #efe8d7 | 4 in maps, scale 0.90-1.24, colours from Broodmother's Den. |
| `lizardTracks` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `lizardTracks`) | 58 x 22 | 54 x 18 | - | 29, 11 | #181209 | 3 in maps, scale 0.82-1.11, colours from The Coilstone Circle. |
| `tribalStandard` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `tribalStandard`) | 28 x 71 | 24 x 67 | - | 10, 69 | #a8462a, #5a4630, #ddd4bc, #ae522f | 2 in maps, scale 0.98-1.00, colours from The Saurian Crossing. |
| `mossSteps` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `mossSteps`) | 57 x 23 | 53 x 19 | - | 29, 20 | #2e3430, #6e786c, #454c46, #4e5650 | 1 in maps, scale 0.82, colours from Emerald Gully. |
| `bronzeRing` | scenery | Lost Vale | procedural | decor `sprite_vale` (row `bronzeRing`) | 52 x 39 | 48 x 35 | - | 26, 33 | #4f8a3a, #8e6c36, #c49a54, #7ea580 | 1 in maps, scale 1.09, colours from The Drowned Observatory. |

### Landmarks per stage

One large set piece in a stage (a few have more). Anchor: its base point in the map file. Its
default size in px is config.js `DECOR.landmarkSize` (in brackets); the map object's `scale` is a
multiplier, 1 in every map today. A landmark's sprite goes in the decor tab like scenery (a row per
landmark kind, its region's `sprite_<region>` column), drawn 1:1; the map editor shows it too.

| Name (id) | Category | Region(s) | Art now | Sprite goes in | Frame | Visible | Facing | Anchor (frame px) | Main colours | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| `mound` | landmark | Cinderwood | procedural | decor `sprite_cinderwood` (row `mound`) | 274 x 65 | 270 x 61 | - | 137, 63 | #5b6833, #7a8846, #1a1612, #aaaaa2 | Forgotten Barrow [135 px] |
| `chapelWall` | landmark | Cinderwood | procedural | decor `sprite_cinderwood` (row `chapelWall`) | 224 x 58 | 220 x 54 | - | 112, 54 | #555552, #141a12, #7a7a76, #2c4a26 | Briar Chapel [110 px] |
| `cairn` | landmark | Cinderwood | procedural | decor `sprite_cinderwood` (row `cairn`) | 164 x 74 | 160 x 70 | - | 82, 64 | #a2a49a, #76786e, #5a8a34, #8f9e80 | Mossbound Cairn [90 px] |
| `bell` | landmark | Cinderwood | procedural | decor `sprite_cinderwood` (row `bell`) | 135 x 85 | 131 x 81 | - | 58, 63 | #4a381a, #284426, #8a6a34, #c09a4a | Hollow of Bells [60 px] |
| `footbridge` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `footbridge`) | 143 x 42 | 139 x 38 | - | 72, 33 | #6a5234, #3e2e1e, #3d2d1d, #685033 | The Rotting Ford [70 px] |
| `gallows` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `gallows`) | 114 x 93 | 110 x 89 | - | 57, 73 | #10181a, #262c2a, #2e261e, #b8a888 | The Drowned Gallows [55 px] |
| `tanneryVats` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `tanneryVats`) | 124 x 67 | 120 x 63 | - | 62, 46 | #1a1a10, #33301e, #3a2a16, #7a5e42 | The Drowned Tannery [60 px] |
| `ossuary` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `ossuary`) | 103 x 71 | 99 x 67 | - | 46, 53 | #0c1618, #7a7a72, #9c9a90, #141616 | The Sunken Ossuary [52 px] |
| `widowTree` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `widowTree`) | 50 x 82 | 46 x 78 | - | 26, 76 | #7b7f77, #2a2620, #7a7e77, #29251f | The Widow's Mire [30 px] |
| `plagueCart` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `plagueCart`) | 89 x 50 | 85 x 46 | - | 41, 40 | #4a3a26, #9a8a68, #7a6444, #796343 | The Plague Carts [42 px], 3 of them, at scales 0.95 to 1.05 (the middle one measured) |
| `sluiceGate` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `sluiceGate`) | 114 x 79 | 110 x 75 | - | 57, 57 | #3e2e1e, #0a1a1c, #6a5234, #1e3634 | The Weeping Sluice [55 px] |
| `sunkenBelfry` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `sunkenBelfry`) | 106 x 111 | 102 x 107 | - | 53, 93 | #646a68, #081418, #3a3a36, #424846 | The Drowned Bell Tower [46 px] |
| `altarStone` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `altarStone`) | 92 x 49 | 88 x 45 | - | 46, 31 | #040808, #141c1c, #5c625c, #7c827a | The Blackwater Shrine [44 px] |
| `peatThrone` | landmark | Hag's Causeway | procedural | decor `sprite_hags` (row `peatThrone`) | 88 x 116 | 84 x 112 | - | 44, 112 | #20170f, #2a1e14, #36271a, #2e241a | Bog King's Rest [50 px] |
| `ruinedArch` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `ruinedArch`) | 114 x 144 | 110 x 140 | - | 57, 142 | #4e5650, #2e3430, #4f8a3a, #6e786c | Emerald Gully [60 px] |
| `serpentStatue` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `serpentStatue`) | 116 x 111 | 112 x 107 | - | 58, 93 | #5e5a4c, #2e3430, #82806a, #3c3222 | Serpent's Rest [55 px] |
| `dryFountain` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `dryFountain`) | 104 x 70 | 100 x 66 | - | 52, 56 | #2e3430, #4e5650, #1d2820, #6e786c | Fernbound Court [50 px] |
| `ropeBridge` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `ropeBridge`) | 150 x 144 | 146 x 140 | - | 75, 142 | #33291c, #1b4626, #6e5634, #5a4630 | The Whispering Canopy [70 px] |
| `giantTrunk` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `giantTrunk`) | 93 x 148 | 89 x 144 | - | 47, 146 | #33291c, #4f8a3a, #4a8a40, #261e15 | The Whispering Canopy [45 px], 2 of them |
| `basaltSteps` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `basaltSteps`) | 144 x 54 | 140 x 50 | - | 72, 51 | #16181a, #232629, #2a2d30, #1c1f21 | The Blackstone Steps [70 px] |
| `mossGate` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `mossGate`) | 192 x 150 | 188 x 146 | - | 96, 148 | #4e5650, #2e3430, #86bc5a, #5a9a40 | The Moss-Crowned Gate [90 px] |
| `waterfall` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `waterfall`) | 144 x 144 | 140 x 140 | - | 72, 124 | #2e3430, #0e4442, #4e5650, #2a5a4e | Glasswater Basin [70 px] |
| `relicAltar` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `relicAltar`) | 104 x 69 | 100 x 65 | - | 52, 67 | #2e3430, #f0cc5c, #4e5650, #4f8a3a | The Scale-Shrine [50 px] |
| `observatoryDome` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `observatoryDome`) | 172 x 102 | 168 x 98 | - | 86, 78 | #103a3e, #2e3430, #24504a, #4e5650 | The Drowned Observatory [80 px] |
| `fallenColossus` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `fallenColossus`) | 301 x 67 | 297 x 63 | - | 152, 56 | #363c36, #5a6058, #4f8a3a, #353b35 | The Fallen Colossus [150 px] |
| `caveMouth` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `caveMouth`) | 164 x 97 | 160 x 93 | - | 82, 95 | #2e3430, #4f8a3a, #07090a, #0a0b0e | Broodmother's Den [80 px] |
| `ziggurat` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `ziggurat`) | 184 x 118 | 180 x 114 | - | 92, 116 | #2e3430, #52584c, #3b423a, #4f8a3a | The Hollow Ziggurat [90 px] |
| `ironBridge` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `ironBridge`) | 164 x 88 | 160 x 84 | - | 82, 83 | #2e3338, #060908, #22272a, #4a5058 | The Ironspan [80 px] |
| `relicPylon` | landmark | Lost Vale | procedural | art `pylon` (group 1) | 52 x 87 | 48 x 83 | - | 26, 85 | #5c665a, #2c3036, #7c8a74, #cfd8e2 | The Shaman's Perch [24 px], 3 of them, the relic pylons (group 1) |
| `oraclePerch` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `oraclePerch`) | 76 x 72 | 72 x 68 | - | 38, 70 | #262c2a, #464c46, #4f8a3a, #363c38 | The Shaman's Perch [45 px] |
| `gorgeEdge` | landmark | Lost Vale | procedural | decor `sprite_vale` (row `gorgeEdge`) | 304 x 78 | 300 x 74 | - | 152, 84 | #050807, #262c2a, #6e786c, #1b1f1c | The Shaman's Perch [150 px] |

## 4. Screens and faces

Full-screen art is 1920 x 1080, drawn from its top left (anchor 0, 0). A region map's painting
replaces its whole drawn background (the roads, nodes, names and the token are drawn over it). A
scene's painting replaces the ground, the trees and the place's props (the Trader's cart and
campfire; the Tinker's ruins, forge, beam and workbench; the Grove's ferns, trees, huts, walkway and
workshop); the characters and the foreground (the goods blanket, the coin pile, the anvil and its
crafting, the Grove's craft-tab workbench and mist) are still drawn over it. Node icons sit on the
node's centre over its drawn disc and rim; the characters stand on their feet; the equipment Druid's
anchor is the bottom centre of its box.

| Name | Category | Region(s) | Art now | Sprite goes in | Size | Notes |
|---|---|---|---|---|---|---|
| Region map: Cinderwood | region map | Cinderwood | procedural | art `mapBackground`, `sprite_cinderwood` | 1920 x 1080 | Background painting under the node network (paths, nodes and the Druid token are drawn over it). Its palette is `mapCinderwood`. |
| Region map: Hag's Causeway | region map | Hag's Causeway | procedural | art `mapBackground`, `sprite_hags` | 1920 x 1080 | Background painting under the node network (paths, nodes and the Druid token are drawn over it). Its palette is `mapHags`. |
| Region map: Lost Vale | region map | Lost Vale | procedural | art `mapBackground`, `sprite_vale` | 1920 x 1080 | Background painting under the node network (paths, nodes and the Druid token are drawn over it). Its palette is `mapVale`. Includes the Vale ruins and the Ironspan. |
| Region title on the map | text | all | procedural (text) | not yet (code) | not measured | The region name over the map; could stay text. |
| Wilds node | map node icon | all | procedural | art `nodeWilds` | 60 x 60 circle (icon about 37 x 37) | a wolf head. Wilds stages. Locked nodes fade to 50%, bypassed to 30%. |
| Fell Wilds node | map node icon | all | procedural | art `nodeFell` | 60 x 60 circle (icon about 37 x 37) | a wolf head with red eyes. Harder stages. Locked nodes fade to 50%, bypassed to 30%. |
| Boss node | map node icon | all | procedural | art `nodeBoss` | 90 x 90 circle | the wolf head with red eyes, 1.5x, dark red rim, slow red pulse. Each region's last stage (90 px circle). Locked nodes fade to 50%, bypassed to 30%. |
| Wandering Trader node | map node icon | all | procedural | art `nodeTrader` | 60 x 60 circle (icon about 37 x 37) | a lantern. Gold rim; a coin mark once visited. Locked nodes fade to 50%, bypassed to 30%. |
| Tinker's Rest node | map node icon | all | procedural | art `nodeTinker` | 60 x 60 circle (icon about 37 x 37) | an anvil. Copper rim; a hammer mark once visited. Locked nodes fade to 50%, bypassed to 30%. |
| Village node (Rootkeeper Grove) | map node icon | Lost Vale | procedural | art `nodeVillage` | 60 x 60 circle (icon about 37 x 37) | a hut. Lost Vale only. Locked nodes fade to 50%, bypassed to 30%. |
| Completed marks (coin, hammer) | map node icon | all | procedural | art `mapMarkCoin`, `mapMarkHammer` | small, on the node (not measured) | Over a visited Trader or village (coin) or Tinker (hammer). |
| Druid token | map token | all | procedural | art `druidToken` | not measured | The Druid standing beside his current node. |
| Trader scene: Cinderwood | scene | Cinderwood | procedural | art `sceneTrader` (one picture), `tint_cinderwood` | 1920 x 1080 | A forest clearing (palette `trader`): back trees, side bushes, the cart, a campfire, the goods blanket (the shop sits on it), the Druid's satchel and his gold pile. |
| Trader scene: Hag's Causeway | scene | Hag's Causeway | procedural | art `sceneTrader` (one picture), `tint_hags` | 1920 x 1080 | A forest clearing (palette `traderHags`): back trees, side bushes, the cart, a campfire, the goods blanket (the shop sits on it), the Druid's satchel and his gold pile. |
| Trader scene: Lost Vale | scene | Lost Vale | procedural | art `sceneTrader` (one picture), `tint_vale` | 1920 x 1080 | A forest clearing (palette `traderVale`): back trees, side bushes, the cart, a campfire, the goods blanket (the shop sits on it), the Druid's satchel and his gold pile. |
| Wandering Trader (the pedlar) | scene character | all | procedural | art `pedlar` (key colours) | about 2.4x a battle figure (feet at 1520, 600) | Hooded pedlar with a pack; 5 colour looks (cloak, lining, pack), one per trader profile. |
| Tinker's Rest scene: Cinderwood | scene | Cinderwood | procedural | art `sceneTinker` (one picture), `tint_cinderwood` | 1920 x 1080 | Ruins (broken arch, pillars, wall), a forge, a beam with hanging tools (tongs, hammer, saw, horseshoe), the workbench with the pattern book, the anvil with the crafting animation. No host character. |
| Tinker's Rest scene: Hag's Causeway | scene | Hag's Causeway | procedural | art `sceneTinker` (one picture), `tint_hags` | 1920 x 1080 | Ruins (broken arch, pillars, wall), a forge, a beam with hanging tools (tongs, hammer, saw, horseshoe), the workbench with the pattern book, the anvil with the crafting animation. No host character. |
| Tinker's Rest scene: Lost Vale | scene | Lost Vale | procedural | art `sceneTinker` (one picture), `tint_vale` | 1920 x 1080 | Ruins (broken arch, pillars, wall), a forge, a beam with hanging tools (tongs, hammer, saw, horseshoe), the workbench with the pattern book, the anvil with the crafting animation. No host character. |
| Rootkeeper Grove scene | scene | Lost Vale | procedural | art `sceneGrove` | 1920 x 1080 | A village in living trees: back ferns, huts, a walkway, the workshop, carvings and shavings, mist; the trade and craft tabs share it. |
| The Rootkeeper | scene character | Lost Vale | procedural | art `rootkeeper` | about 2.4x a battle figure (feet at 1520, 600) | Robed host of the Grove (hidden on the Craft tab behind the book). |
| The Druid in scenes | scene character | all | procedural | art `sceneDruid` | about 108 x 194 (2.4x, feet at 400, 640) | The procedural Druid enlarged, not his battle sprite. |
| Dialogue portrait: The Druid (`druid`) | dialogue portrait | all | procedural bust | narrative characters `portrait` (a file) | 380 x 480 frame | Put the file in `data/narrative/portraits/` and its name in the narrative characters tab's `portrait` column; blank = the drawn bust. |
| Dialogue portrait: Diaena (`diaena`) | dialogue portrait | all | procedural bust | narrative characters `portrait` (a file) | 380 x 480 frame | Put the file in `data/narrative/portraits/` and its name in the narrative characters tab's `portrait` column; blank = the drawn bust. |
| Dialogue portrait: Reeva (`reeva`) | dialogue portrait | all | procedural bust | narrative characters `portrait` (a file) | 380 x 480 frame | Put the file in `data/narrative/portraits/` and its name in the narrative characters tab's `portrait` column; blank = the drawn bust. Telepathic: the frame tilts at the shoulders (about 80% down). The Druid's raven familiar. |
| Dialogue portrait: unknown speaker | dialogue portrait | all | procedural silhouette | not yet (code) | 380 x 480 frame | The fallback for a character with no bust. |
| Equipment panel Druid | portrait | all | procedural | art `equipmentDruid` | 260 x 400 box | The Druid behind the equipment slots; his belt carries the potion sockets. |
| Item icons | icon | all | procedural | art `itemMark<Mark>` (key colours), over its slot icon | 64 x 64 design grid | **28 items** (5 crowns, 5 necklaces, 5 belts, 5 shoes, 4 grips, 4 ferrules; 10 of them crafted). Each is its slot's silhouette in the item's two colours plus one mark (28 marks). Shown at 60 (equipment slot), 52 (Trader card), 92 (Trader deal), 40 (popover), 26 (Tinker book), framed by rarity. |
| Equipment slot silhouettes | icon | all | procedural | art `slotIcon<Slot>` (key colours) | 64 x 64 design grid | **6** (crown, necklace, belt, shoes, grip, ferrule): the empty slots, and the base of every item icon. |
| Pattern icon | icon | all | procedural | art `patternScroll` | 64 x 64 design grid | **1** rolled scroll for every pattern: 28 item patterns and 72 potion patterns (100). Drawn over the item or potion it teaches. |
| Potion icons | icon | all | procedural | art `vessel<Tier>` (key colours) | shown at 30 to 84 px | **72 potions**: 18 potions x 4 tiers (faint, potent, sublime, sovereign). Drawn as 4 vessel shapes (one per tier) x 18 liquid colours. |
| Resource icons | icon | all | drawn (SVG in code) | not yet (code) | 24 x 24 design grid, shown at 14 to 28 px | **8**: gold, peach pits, reeds, feathers, mossy boughs, snail shells, peat, lizard scales. Also the drops on the ground (about 20 px) and the floaters (28 px). |
| Title art | title | - | none | not yet (code) | 1920 x 1080 | The game has no title screen yet: it opens on a "Loading" line, then the region map. A title screen would need code. |

**Made from other art (nothing to draw):** the build and summon menu portraits (40 x 40, 34 x 34 on
tiles) and the wave preview icons (30 x 30) are cropped from the battlefield drawings, so new
battlefield art shows there by itself.

## Counts

| Group | Rows |
|---|---|
| 1. Creatures | 36 |
| 2. The Druid and allies | 36 |
| 3. World | 99 |
| 4. Screens and faces | 33 |
| **Total** | **204** |

## Drawn in code, not in the tables

Effects and particles that can stay in code (listed so nothing is missed):

- **Combat effects:** hit flashes, the Druid's strike swipe and sparks, armor sparks, heal sparkles,
  dust rings (Ogre blows, splashes), poison clouds, the Cinderjaw's fire cone and burning flames,
  ember jumps, Corrode drips, the Toader's mouth bubbles and drips, pebble trails.
- **Enemy effects:** the Grim outline, smoke and sparks; the risen dead's bodies waiting to rise
  (with a green glow) and ash; the Bog King's entrance and sunk ring with bubbles; the Shaman's
  threads and shield bubble and its shatter; the High-Shaman's relic pulse; the Iron Oracle's ward,
  pylon links, link snaps, pylon breaks and his iron call; egg sac hatching; camouflage fading;
  debris from broken things; lane pulses and lane glows.
- **Ally effects:** the Bough Double's wisp, puff, fade, chips and targeting line; the Slow Wisp's
  target ring, ghost, burst and slow spiral; summon status rings and placement ghosts; the Scale
  Bulwark wall's rise, crumble, thorn pricks and placement ghost.
- **Potions:** flasks in flight, their ground fields (fire, spores, vines, acid), auras and pulses,
  the Phoenix burst and ward, confused stars, the aim ring, root markers.
- **Interface on the battlefield:** HP bars (enemies, the Druid, turrets, walls, pylons), range
  rings, progress bars, floating text and damage numbers, resource floaters, drops and the Victory
  sweep, the click marker, footsteps and the footstep preview, spot ovals and hover glows.
- **Ambience:** ash flecks, mist, bubbles in the mire, the fern sway.

Things that are drawn but might deserve art (not effects):

- **The risen dead's bodies** (Hag's Causeway): a fallen Thrall or Brute lying where it died until
  it rises; today a dark shape with a green glow.
- **Drops** use the resource icons (8), and the **Victory sweep** flies them to the HUD.
- **Scenery kinds the game can draw that no map uses** (sunken stones, weeping stone, stepping
  stones, star stone, bone chime, fern blind): left out of the tables.
