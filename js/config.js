// Broceliande — code-side settings (M2j §2.2): stage and loop, UI and drawing sizes, visual-only
// timings, decoration sizes, debug. Balancing data (global settings, Druid, enemies, turrets,
// summons, items, levels, waves…) lives in data/*.csv, edited in the Google Sheet, and each battle
// level's ground in data/maps/<id>.json (M4a); both are filled in at the bottom of this file by
// applyData() at start-up (see js/boot.js).

import { levelFromMap } from './mapFile.js';
import { RELEASE } from './release.js';

// ---------------------------------------------------------------------------
// Stage & loop (§3.4, §3.5)
// ---------------------------------------------------------------------------
export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;
export const MAX_PIXEL_RATIO = 2; // the canvas renders at the screen's real resolution, at most this many device px per CSS px (main.js fitStage)

export const SIM_STEP = 1 / 60;          // seconds, fixed timestep
export const ENEMY_STAND_SNAP = 2;       // px from its melee stand at which an approaching enemy steps onto it and starts biting
export const ENEMY_FACING_DEADZONE = 0.3; // TUNING - an enemy turns to face left or right only when the way it is heading is at least
                                         // this much sideways on screen (|x| of the unit direction); nearer to straight up or down it keeps its facing
export const MAX_FRAME_DT = 0.05;        // real seconds; larger frame gaps (tab switch) are clamped
export const MAX_STEPS_PER_FRAME = 12;   // hard cap on sim steps per animation frame (covers ×4 speed)
export const SIM_SPEEDS = [1, 2, 4];     // game speeds for the player in Combat (M2k §1: the HUD button, Tab to cycle, Shift+1 / 2 / 4)

// ---------------------------------------------------------------------------
// M1b addendum §9 — step-budget Prep (docs/M1B_STEPS_ADDENDUM.md)
// ---------------------------------------------------------------------------
export const PREP_MODE = 'steps';          // 'steps' | 'timed' — mode at page load; debug key M toggles it
export const STEP_BAR_BLINK_HZ = 3;        // TUNING — red blink rate of the step bar on an unaffordable hover (§5.2)
// M1g §2: footstep route preview (UI time, visual only).
export const FOOTPRINT_SIDE_OFFSET = 5;    // TUNING — px each footprint sits left / right of the route line
export const FOOTPRINT_REVEAL_TIME = 0.5;  // TUNING — s for the trail to appear from the Druid to the target, whatever the distance
export const TRAIL_FOOTPRINT_ALPHA = 0.45; // TUNING — committed route-trail footprints (M1h §1), fainter than the preview
export const FOOTPRINT_FADE_TIME = 0.06;   // s each footprint takes to fade in
export const CALIBRATION_SLOT_COUNT = 5;   // debug panel: "all features + N nearest slots" greedy figure (§8)
export const CALIBRATION_TARGET_RATIO = 1.4; // that figure should be about this × the level's stepBudget (§9 budget intent)

// ---------------------------------------------------------------------------
// 17.2 Druid
// ---------------------------------------------------------------------------
export const DRUID_ACTION_OFFSET = { x: -58, y: 20 };    // TUNING — Druid position beside a target (just outside LOCATION_RADIUS)
// M1f §4: each strike is wind-up → swing + lunge → impact (damage lands here) → recover.
export const STRIKE_RECOVER_TIME = 0.18;                 // s, staff and Druid return to rest (visual only)
export const STRIKE_LUNGE_PX = 10;                       // px the Druid lunges toward the target (visual only)

// ---------------------------------------------------------------------------
// Enemies — visual and debug only (their stats and drops are in data/enemies.csv, drops.csv)
// ---------------------------------------------------------------------------

// Flying enemies (M2h §3, the Stirge).
export const DEBUG_STIRGE_FLOCK = 4; // debug key S: Stirges per flock (M2h §6)

// Mini-boss feedback (M2c §2.5–2.7). Visual only.
export const SCREEN_SHAKE_ENABLED = true; // false: no screen shake
export const OGRE_SHAKE_PX = 6;           // TUNING — px, canvas drawing only
export const OGRE_SHAKE_TIME = 0.2;       // TUNING — s
export const OGRE_DUST_TIME = 0.45;       // s a dust ring spreads and fades at the blow's target
export const OGRE_DUST_RADIUS = 46;       // px, its final radius
export const OGRE_BLOW_POSE_TIME = 0.3;   // s the club stays down after a blow (drawing)
export const BOSS_BANNER_TIME = 2;        // s the "An Ogre approaches!" banner shows, fading out
export const BOSS_LANE_PULSE_TIME = 2;    // s the boss's lane entrance pulses red
export const BOSS_LANE_PULSE_RADIUS = 90; // px

// Grim enemies (M2l). Their stats, traits, drawScale and soundPitch are in data/enemies.csv; this is
// their look and debug only.
export const GRIM_OUTLINE_COLOR = '#ff8a2a'; // TUNING — ember outline round the whole silhouette
export const GRIM_OUTLINE_WIDTH = 1.6;      // px
export const GRIM_OUTLINE_PERIOD = 1;       // s per pulse
export const GRIM_OUTLINE_ALPHA = [0.55, 1]; // its opacity at the pulse's low and high
export const GRIM_CRACK_COLOR = '#ff9a3a';  // glowing crack lines across the body
export const GRIM_SPIKE_COLOR = '#b9b4aa';  // the Grim Ogre's club spikes (iron)
export const GRIM_SMOKE_PUFFS = 5;          // TUNING — pale ash puffs rising off each Grim at once
export const GRIM_SMOKE_RGB = '214, 208, 200'; // pale ash grey
export const GRIM_SMOKE_ALPHA = 0.62;       // a puff's peak opacity
export const GRIM_SMOKE_RATE = 0.55;        // TUNING — rises per s (each puff's cycle)
export const GRIM_SMOKE_RISE = 1.6;         // × radius a puff rises before it fades
export const GRIM_SPARKS = 3;               // tiny ember sparks rising through the smoke
export const GRIM_SPARK_RATE = 0.9;         // rises per s
export const ARMOR_SPARK_TIME = 0.18;       // s the grey spark shows where armor reduced a hit
// M6b §3: shields (the shielded status) and the Lizard Shamans' casts; turret HP, wrecks and spears.
export const LIZARDFOLK = new Set(['lizardman', 'hunter', 'giantLizard', 'shaman', 'highShaman', 'ironOracle']); // M6b §1: base types a shaman shields (never spiders)
export const SPEAR_SPEED = 520;              // TUNING — px/s, a hunter's spear (fast but not instant, M6b §4.2)
export const SPEAR_HIT_RADIUS = 10;          // px from its target's centre at which a spear lands
export const SHIELD_COLOR = 'rgba(120, 235, 200, 0.85)'; // its bubble's scale edges and HP bar segment
export const SHIELD_BAR_COLOR = '#7fe8c8';
export const SHIELD_SHATTER_TIME = 0.45;     // s the scale fragments fly when a shield breaks
export const SHAMAN_CAST_TIME = 0.6;         // s the staff stays raised and the threads show after a cast
export const TURRET_HIT_FLASH_TIME = 0.12;   // s a turret flashes when a spear hits it
export const TURRET_HP_BAR = { width: 40, below: 30 }; // px: a damaged turret's bar, its top this far below the slot centre
export const WRECK_DEBRIS_TIME = 0.6;        // s the debris flies when a turret collapses
// M6b §5: the mini-bosses. Which egg sac a Broodmother lays (her variant's), and what hatches.
export const BROOD_EGG_TYPE = { broodmother: 'broodEgg', grimBroodmother: 'grimBroodEgg' };
export const BROOD_HATCH_TYPE = 'spider';
export const EGG_LAY_GAP = 14;               // px between her back end and the sac she lays
export const EGG_HATCH_SPREAD = 14;          // px the hatchlings spread round the sac
export const LAY_POSE_TIME = 0.5;            // s her abdomen dips as she lays (drawing)
export const EGG_HATCH_TIME = 0.5;           // s a hatching sac's shreds and goo show
export const RELIC_PULSE_TIME = 0.9;         // s the High-Shaman's expanding ring shows
// M6b §6: the Iron Oracle and his relic pylons (landmark:relicPylon in a level's map file).
export const ORACLE_CALL_TYPE = 'lizardman';   // what an Iron Call brings at his lane's entrance
export const ORACLE_PERCH_DIST = 220;          // TUNING — px along his lane from its entrance where he stands bound
export const ORACLE_RELEASE_BANNER = "The Oracle's link is broken!";
export const IRON_CALL_TIME = 1.1;             // s his Iron Call's cold ring shows (and his staff stays raised)
export const PYLON_BREAK_TIME = 0.9;           // s a breaking pylon's crack of light shows
export const LINK_SNAP_TIME = 0.5;             // s a snapped link's two ends whip back and fade
export const PYLON_HUM_INTERVAL = 3.5;         // s between the standing pylons' hums (sound only)
export const PYLON_HP_BAR = { width: 40, lift: 3.4 }; // px wide; its top this many × the pylon's size above its base
export const PYLON_COUNT = 3;                  // relic pylons a level whose waves bring the Iron Oracle needs (map checks)
export const PYLON_MIN_SPOTS = 2;              // candidate spots each pylon needs within the base TURRET_RANGE
// M6c §1: hidden spots (ferns) in Prep.
export const FERN_PART_TIME = 0.6;             // s a revealed spot's ferns take to part and fade
export const FERN_CLEAR_TIME = 0.9;            // s every fern clump takes to sway and fade when Combat starts
export const FERN_SWAY = 0.05;                 // rad, the clump's slight sway
export const FERN_TIP = { title: 'Ferns', line: 'Something may be hidden here.' };
export const ONLY_FERNS_TEXT = 'Only ferns';
// M6c §2: camouflaged hunters in Combat (look only; the reveal rules' times are in the globals).
export const CAMO_ALPHA = 0.13;                // opacity of a camouflaged hunter's shimmer
export const CAMO_WOBBLE = 1.6;                // px, the shimmer's slight wobble
export const CAMO_FADE_TIME = 0.35;            // s from shimmer to the full hunter and back
export const CAMO_SHIVER_TIME = 0.4;           // s of the soft "shiver" as it resolves
export const THROW_FLASH_TIME = 0.25;          // s of the shimmer-flash as a camouflaged hunter throws
// M6d §2: the Scale Bulwark's wall (drawing, and how far it reaches along its lane).
export const WALL_THICKNESS = 18;              // px, the wall's depth along its lane (enemies stop at its face)
export const WALL_RISE_TIME = 0.5;             // s a wall takes to rise from the ground (and push enemies inside it back)
export const WALL_CRUMBLE_TIME = 0.8;          // s the scale pieces of a broken wall fly and fade
export const WALL_HIT_FLASH_TIME = 0.12;       // s a wall flashes when hit
export const WALL_HP_BAR = { width: 44, above: 26 }; // px: a damaged wall's bar, its bottom this far above the wall's centre
export const WALL_GHOST_VALID = 'rgba(150, 220, 140, 0.55)';
export const WALL_GHOST_INVALID = 'rgba(230, 90, 70, 0.55)';
export const WALL_REACH_COLOR = 'rgba(190, 220, 150, 0.5)';
export const WALL_LIT_LANE_COLOR = 'rgba(200, 240, 150, 0.55)';
export const HEAL_SPARKLE_TIME = 0.4;       // s the red sparkle shows on a biter that healed
export const DOGGED_SPIRAL_SPEED = 3;       // × the slow spiral's turn rate on a slow-resistant enemy
export const DOGGED_SPIRAL_ALPHA = 0.5;     // its opacity
export const DEBUG_GRIM_WOLVES = 4;         // debug Shift+G: Grim Wolves (the region's swarm Grims, M3b §1) spawned at once
// Undead Grims (M3b §2): the same look rules in cold green, with pale mist instead of ash smoke.
export const UNDEAD_OUTLINE_COLOR = '#7fe0a8'; // TUNING — cold green outline
export const UNDEAD_CRACK_COLOR = '#8af0b4';   // glowing crack lines
export const UNDEAD_MIST_RGB = '200, 226, 214'; // pale mist

// Rising dead (M3b §3.3) and sinking drops (§4). Visual only; the timings are in data/globals.csv.
export const RISE_ANIM_TIME = 0.6;          // s a risen enemy takes to pull itself up (drawing)
export const RISEN_TINT = 'rgba(70, 96, 46, 0.42)'; // the muddy green tint risen enemies keep
export const BODY_GLOW_RGB = '120, 230, 150'; // the faint green glow round a body waiting to rise
export const ASH_TIME = 1.2;                // s a body burnt to ash smoulders before it is gone
export const DROP_SINK_BLINK_TIME = 3;      // s: in its last this-many s a sinking drop blinks
export const DROP_SINK_DEPTH = 0.45;        // × icon size a drop settles into the mire by the end
export const DROP_SINK_SHRINK = 0.90;      // how much smaller it is by the end
export const DROP_SINK_DARKEN = 0.70      // how much darker it is by the end (0 = not at all, 1 = black)
// Mire ground (M3c §3.1): each level's patches are fixed in its map file (M4a §1.2). The draft
// generator (mapDraft.js, for the map editor) makes each a cluster of overlapping round blobs,
// kept MIRE_CORRIDOR_GAP px off every corridor.
export const MIRE_SEED_OFFSET = 7331;
export const MIRE_BLOBS = [4, 8];           // blobs per patch
export const MIRE_BLOB_RADIUS = [26, 64];   // px
export const MIRE_PATCH_SPREAD = 70;        // px a patch's blobs scatter round its centre
export const MIRE_CORRIDOR_GAP = 6;         // px
export const MIRE_SAMPLE_PX = 4;            // px between samples when measuring travel inside the mire
// M3d: dark and wet in the middle (base, deep), a soft lighter muddy rim (rim, rimOuter), a sheen,
// reeds and a slow bubble.
export const MIRE_COLORS = {
  base: 'rgba(22, 32, 24, 0.86)', deep: 'rgba(10, 18, 14, 0.45)', rim: 'rgba(96, 82, 56, 0.55)', rimOuter: 'rgba(110, 96, 66, 0.22)',
  sheen: 'rgba(170, 210, 190, 0.3)', reed: '#6a8a52', bubble: 'rgba(200, 228, 210, 0.7)',
};
// The Bog King (M3b §5.3). Visual only; his stats and timings are in data/.
export const BOSS_ENTRANCE_TIME = 2;        // s his lane's entrance bubbles and darkens before he rises from it
export const BOG_KING_SHAKE_PX = 13;        // TUNING — px, the screen shake of his slam (an Ogre's: OGRE_SHAKE_PX)
export const BOG_KING_SHAKE_TIME = 0.35;    // s
export const BOG_KING_SPLASH_RADIUS = 96;   // px, the splash ring of his slam
export const BOG_KING_SUMMON_POSE_TIME = 0.9; // s he holds his arms spread after raising Thralls
export const SHOWCASE_GAP = 28;             // debug Shift+C: px between the figures in the comparison row
export const SHOWCASE_PAIR_GAP = 70;        // px between one normal / Grim pair and the next


// ---------------------------------------------------------------------------
// Turrets — visual only (their stats are in data/turrets.csv)
// ---------------------------------------------------------------------------

export const CLOUD_GROW_TIME = 0.3;       // s, a cloud grows from pellet size to full radius (visual only)
export const CLOUD_FADE_TIME = 0.6;       // s, it fades out over its last moments (visual only)
export const TURRET_TURN_SPEED = 9;       // TUNING — rad/s, how fast a turret visibly turns toward its target (visual; firing does not wait for it)
export const TWIN_SHOT_SPREAD = 5;        // px either side of the muzzle the Stormspinner's two pebbles leave from (M2m §2.5, visual)
export const CONE_BURST_TIME = 0.4;       // s a Cinderjaw breath shows (M2o §4.2, visual; the damage is instant)
export const EMBER_JUMP_TIME = 0.45;      // s Wildfire embers take to jump to a newly lit enemy (M2o §4.2)
export const CINDERJAW_TONGUE_PERIOD = 2.6; // s between idle tongue flicks (visual)

// ---------------------------------------------------------------------------
// 17.5 Vulture
// ---------------------------------------------------------------------------
export const VULTURE_FLIGHT_HEIGHT = 26;    // px a flying Vulture is drawn above its ground shadow (visual only)

// ---------------------------------------------------------------------------
// 17.6 Scene layout
// ---------------------------------------------------------------------------
export const HUD_STRIP_HEIGHT = 80;       // px
export const LANE_LENGTH_FACTOR = 2.0;    // TUNING — target lane length ÷ straight-line spawn→Druid distance
export const LANE_LENGTH_TOLERANCE = 0.15; // start-up warning if a lane's length factor is off LANE_LENGTH_FACTOR by more than this fraction
export const LANE_SAMPLES_PER_SEGMENT = 24; // polyline samples between two waypoints (§12.2)

// Spot art (slot pads, turrets of every type and level, features) is drawn for a footprint of
// SPOT_ART_RADIUS and scaled by SPOT_SCALE = LOCATION_RADIUS / SPOT_ART_RADIUS round the location
// centre, so it keeps its proportions when the footprint changes. The sizes below are design sizes.
export const SPOT_ART_RADIUS = 45;        // px, the footprint the spot drawings were made for
export const TURRET_SLOT_RADIUS = 30;     // TUNING — px, slot pad size (drawing only; must fit SPOT_ART_RADIUS)
export const TURRET_BASE_OFFSET = 18;     // px the slot pad sits below its location centre, so pad + turret fit the footprint (M1c §2.1)

// ---------------------------------------------------------------------------
// 17.7 Searchable features
// ---------------------------------------------------------------------------

export const SPOT_BASE_OVAL = { rx: 47, ry: 18 }; // px, the oval glow under every search spot (the hand-drawn spots' width, about a slot pad's height), centred on the spot's ground point; also its click area
// px (design size, x SPOT_SCALE on screen) a procedural search spot's ground point (trunk base, water's
// edge, foot) sits below its location centre, so each drawing's extent is centred on the location.
// Visual only: gameplay (range, travel cost, targeting) uses the location centre.
export const FEATURE_BASE_OFFSET = { tree: 36, reedPatch: 15, shrub: 20, ruins: 22, pond: 0, peatBog: 4, saurianDen: 6 };
export const FEATURE_RADIUS = 32;         // TUNING — px, feature sprite scale (drawing only; sprites must fit SPOT_ART_RADIUS)

// ---------------------------------------------------------------------------
// M1c addendum — candidate locations and randomised layout (docs/M1C_LAYOUT_ADDENDUM.md §7)
// ---------------------------------------------------------------------------
export const DECOR_MARGIN = 15;           // TUNING — px, draft decoration keeps this far beyond footprint + jitter (M4c: the editor allows closer)


// ---------------------------------------------------------------------------
// Decorative forest (§5.3, M1c §5) — visual only, no gameplay effect.
// Every object is fixed in the level's map file (M4a §1.2); the draft generator (mapDraft.js)
// scatters it on a jittered grid from a seed. Each object's drawn extent (a circle `lift` px above its base with
// radius `r`, both × its size) must stay clear of every corridor. The drafts also keep it clear of
// every candidate location's footprint + jitter + DECOR_MARGIN, including vacant ones; a designer
// may place it over a candidate by hand (M4c).
// ---------------------------------------------------------------------------
export const DECOR = {
  cellSize: 64,               // px, jittered grid cell; one candidate object per cell
  treeChance: 0.42,           // per cell, away from corridors; these three chances × the level's decorDensity
  bushChance: 0.22,
  rockChance: 0.08,
  edgeBand: 110,              // px from the screen border where trees always grow (boundary)
  corridorGap: 2,             // px kept between any object's drawn extent and a corridor edge
  extent: {                   // drawn extent per kind, in units of the object's size (matches render/environment.js)
    tree: { lift: 40, r: 48 },
    bush: { lift: 10, r: 22 },
    rock: { lift: 7, r: 17 },
    // Themed kinds (M2b §3); gnarled trees use `tree`.
    reeds: { lift: 12, r: 16 },
    sunkenRoof: { lift: 15, r: 40 },
    brokenFence: { lift: 12, r: 30 },
    mushrooms: { lift: 5, r: 16 },
    standingStone: { lift: 30, r: 34 },
    gravestone: { lift: 14, r: 17 },
    slab: { lift: 4, r: 22 },
    kiln: { lift: 8, r: 26 },          // M2f §4.1
    sunkenStones: { lift: 8, r: 36 },  // M2f §4.4
    stump: { lift: 6, r: 18 },         // M2f §4.7
    weepingStone: { lift: 30, r: 28 }, // M2f §4.9
    root: { lift: 6, r: 44 },          // M2f §4.11 (ring round the Druid)
    // M3d §2: Hag's Causeway's signature decoration.
    tallowCandles: { lift: 8, r: 22 }, // floating in Tallow Fen's pools
    leechStones: { lift: 8, r: 30 },   // in the Leechwater Pools
    lanternPole: { lift: 30, r: 22 },  // The Lantern Fen
    reedWall: { lift: 20, r: 14 },     // along The Corpse Reedbeds' corridors
    footbridge: { lift: 8, r: 60 },    // The Rotting Ford (landmark)
    gallows: { lift: 40, r: 50 },      // The Drowned Gallows (landmark)
    tanneryVats: { lift: 12, r: 60 },  // The Drowned Tannery (landmark)
    dryingRack: { lift: 20, r: 22 },
    ossuary: { lift: 30, r: 52 },      // The Sunken Ossuary (landmark)
    widowTree: { lift: 50, r: 30 },    // The Widow's Mire (landmark, on the mire)
    plagueCart: { lift: 14, r: 42 },   // The Plague Carts (landmarks)
    sluiceGate: { lift: 24, r: 55 },   // The Weeping Sluice (landmark)
    sunkenBelfry: { lift: 40, r: 46 }, // The Drowned Bell Tower (landmark)
    altarStone: { lift: 12, r: 44 },   // The Blackwater Shrine (landmark)
    peatThrone: { lift: 45, r: 50 },   // Bog King's Rest (landmark, at a lane's far end)
    relicPylon: { lift: 80, r: 26 },   // M6b §6: The Shaman's Perch (landmarks, the Iron Oracle's pylons)
    charredRoof: { lift: 15, r: 40 },  // M3a §2: The Burnt Hamlet's ash pits
    charredBeams: { lift: 10, r: 32 },
    scorchedStones: { lift: 8, r: 36 }, // M3a §2: The Ember Road's ash pits
    // M6e §2: the Lost Vale's signature decoration (landmarks: their size is px, the rest a multiplier).
    mossSteps: { lift: 10, r: 34 }, baskingStones: { lift: 5, r: 30 }, flagstones: { lift: 3, r: 28 }, hangingVines: { lift: 40, r: 18 },
    glyphStone: { lift: 20, r: 16 }, cocoons: { lift: 35, r: 22 }, web: { lift: 22, r: 26 }, glowFungus: { lift: 6, r: 18 },
    elderColumn: { lift: 35, r: 14 }, lilyPads: { lift: 2, r: 18 }, totem: { lift: 32, r: 12 }, steppingStones: { lift: 2, r: 28 },
    ruinedArch: { lift: 60, r: 70 }, serpentStatue: { lift: 40, r: 60 }, dryFountain: { lift: 25, r: 52 }, giantTrunk: { lift: 70, r: 50 },
    ropeBridge: { lift: 60, r: 70 }, basaltSteps: { lift: 20, r: 72 }, mossGate: { lift: 60, r: 92 }, waterfall: { lift: 50, r: 72 },
    scaleOffering: { lift: 18, r: 14 }, boneChime: { lift: 20, r: 12 }, bronzeRing: { lift: 12, r: 24 }, starStone: { lift: 3, r: 20 },
    coilStone: { lift: 28, r: 16 }, lizardTracks: { lift: 1, r: 26 }, boneLitter: { lift: 2, r: 22 }, violetGlow: { lift: 6, r: 18 },
    tribalStandard: { lift: 32, r: 14 }, fernBlind: { lift: 12, r: 30 }, ironStake: { lift: 16, r: 8 },
    relicAltar: { lift: 50, r: 52 }, observatoryDome: { lift: 30, r: 84 }, fallenColossus: { lift: 25, r: 155 }, caveMouth: { lift: 50, r: 82 },
    ziggurat: { lift: 50, r: 92 }, ironBridge: { lift: 45, r: 82 }, gorgeEdge: { lift: 35, r: 152 }, oraclePerch: { lift: 35, r: 46 },
  },
  clearingRadius: 120,        // px, open dirt clearing around the Druid
  groundPatches: 70,          // subtle floor colour blobs
  // M4a: a signature landmark's drawn size in px at scale 1 (its drawing takes its size in px);
  // a map file's scale multiplies it, as it multiplies every other object's default size.
  landmarkSize: {
    mound: 135, bell: 60, altarStone: 44, peatThrone: 50, chapelWall: 110, sunkenBelfry: 46, gallows: 55,
    tanneryVats: 60, cairn: 90, plagueCart: 40, footbridge: 70, ossuary: 52, sluiceGate: 55, widowTree: 30,
    relicPylon: 24, // M6b §6: half its base's width; a breakable target in battle (oracleSystem.js)
    // M6e §2: the Lost Vale's landmarks.
    ruinedArch: 60, serpentStatue: 55, dryFountain: 50, giantTrunk: 45, ropeBridge: 70, basaltSteps: 70, mossGate: 90, waterfall: 70,

    relicAltar: 50, observatoryDome: 80, fallenColossus: 150, caveMouth: 80, ziggurat: 90, ironBridge: 80, gorgeEdge: 150, oraclePerch: 45,
  },
};

// ---------------------------------------------------------------------------
// 17.8 Wave
// ---------------------------------------------------------------------------
export const WAVE_ICON_SIZE = 30;       // px, enemy images in the wave preview (M2i §4.2)

// ---------------------------------------------------------------------------
// Summons — UI and visual only (their stats are in data/summons.csv)
// ---------------------------------------------------------------------------

// Summon shortcuts in Combat (same as clicking the summon's card in the summon panel), shown as key badges there.
export const SUMMON_DENIED_FLASH_TIME = 0.45; // s an unavailable summon's card flashes in the summon panel

// Slow Wisp (M2k §3.5), visual only; its stats are in data/summons.csv.
export const WISP_COLOR = '#c8dcf0';          // pale silver-blue: the orb, its trail, the burst and the slowed tint
export const WISP_GLOW = 'rgba(190, 215, 245, 0.35)';
export const WISP_TRAIL_POINTS = 10;          // TUNING — trail length, in past positions
export const WISP_TRAIL_SPACING = 0.05;       // s of flight between trail points
export const WISP_SPIRAL_RADIUS = 6;          // TUNING — px, the lazy spiral the orb and trail wobble along
export const WISP_SPIRAL_RATE = 3;            // rad/s of that wobble
export const WISP_BURST_TIME = 0.8;           // s the burst takes to fade out
export const SLOW_TINT_FILTER = 'grayscale(0.55) sepia(0.25) hue-rotate(175deg) brightness(1.25)'; // TUNING — pale silver-blue tint on a slowed enemy (canvas filter)
export const CORRODE_TINT_FILTER = 'sepia(0.55) hue-rotate(30deg) saturate(1.6) brightness(1.08)'; // TUNING — faint yellow-green tint on a Corroded enemy (M2m §2.5)
export const SLOW_CORRODE_TINT_FILTER = 'grayscale(0.5) sepia(0.4) hue-rotate(110deg) saturate(1.3) brightness(1.2)'; // TUNING — teal mix while both slowed and Corroded
export const SLOW_SPIRAL_SIZE = 7;            // px, radius of the spiral floating above a slowed enemy's head
export const SLOW_SPIRAL_TURN_RATE = 1.2;     // rad/s it turns
export const SOUND_WISP_FREQ = 620;           // TUNING — Hz, the Wisp's airy whistle

// Bough Double (M1i §2): a summon that does one build or upgrade job at a turret slot in
// Combat, then disappears. Its full cost (the job's cost plus BOUGH_DOUBLE_COST) is paid at
// once; cancelling refunds it all. It appears beside its target at DRUID_ACTION_OFFSET.
export const DOUBLE_TINT = '#7a5530';       // monochrome brown version of the Druid's drawing
export const DOUBLE_ALPHA = 0.6;
export const DOUBLE_CRAFT_SWING_INTERVAL = 0.45; // s between staff swings (each one a craft hit)
export const DOUBLE_APPEAR_TIME = 0.2;      // s to fade and scale in (visual only)
export const DOUBLE_FADE_TIME = 0.3;        // s to fade out on completion or cancel (visual only)
export const DOUBLE_BOB_PX = 2;             // px of gentle bob while crafting (visual only)
export const DOUBLE_CHIP_TIME = 0.45;       // s a wood chip flies before vanishing (visual only)

export const RESOURCE_ICON_SIZE = 28;     // px, resource icons in the HUD panel (gold)
export const HUD_MATERIAL_ICON_SIZE = 20; // px, material icons in the HUD's two-row grid
export const MENU_PORTRAIT_SIZE = 40;     // px, creature / turret images in menus (M1f §2)
export const MENU_COST_ICON_SIZE = 18;    // px, resource icons in cost rows (M1f §3)
export const MENU_TILE_WIDTH = 66;        // px, one tile of the compact build / turret menu
export const MENU_TILES_PER_ROW = 4;      // tiles per row before the menu wraps
export const MENU_TILE_PORTRAIT_SIZE = 34; // px, the turret image on a tile
export const MENU_TILE_COST_ICON_SIZE = 14; // px, resource icons in a tile's cost row
export const MENU_SHAKE_MS = 300;         // real time: the shake of a tile that can't be chosen
export const DROP_ICON_SCALE = 0.7;       // drop icons on the ground, relative to RESOURCE_ICON_SIZE
// M1g §1: drops pop out of the death point and arc to their resting spot (simulation time).
export const DROP_SETTLE_TIME = 0.08;     // s of squash-and-settle on landing (visual only)
export const DROP_VALUE_SCALE = 0.1;      // a merged item (worth more than 1) is drawn 1 + this × log2(value) times larger (visual only)
export const DROP_VALUE_SCALE_MAX = 1.5;  // ...at most this
export const DROP_PLACE_TRIES = 6;        // tries for a spot DROP_MIN_GAP clear of the kill's other items before one is accepted anyway

// ---------------------------------------------------------------------------
// Sound (M1g §3) — synthesised in js/audio.js, triggered by gameplay events. Never affects the simulation.
// ---------------------------------------------------------------------------
export const SOUND_RESOURCE_FREQ = { pits: 440, reeds: 660, feathers: 990, boughs: 300, shells: 520, peat: 180, scales: 1250 }; // TUNING — Hz, chime pitch per resource (Boughs lowest and woody, M1i §1.3; Shells soft and hollow, M2k §2.1)
export const SOUND_CHIME_STAGGER = 0.07;  // s between chimes when one search finds several resources
export const SOUND_SUMMON_FREQ = { vulture: 330, squirrel: 880 }; // TUNING — Hz, shimmer base pitch per summon
export const SOUND_STATS_WINDOW = 5;      // s, debug panel: sounds played / skipped over this much real time (M1g §5)
export const SOUND_MUTE_KEY = 'broceliande.muted'; // localStorage key for the mute state

// ---------------------------------------------------------------------------
// Saving, settings and the front end (title, menu, pause). localStorage keys; the saved run is one
// slot. H2: every save holds the globals' SAVE_FORMAT and GAME_VERSION; one with another
// SAVE_FORMAT is cleared instead of loaded (js/save.js), and SAVE_FORMAT is raised whenever a change
// alters what a save holds or how it's read (CLAUDE.md).
// Permanent progress (patterns, seen dialogues, seen tips) has keys of its own and survives a new run.
// ---------------------------------------------------------------------------
export const SAVE_KEY = 'broceliande.save';
export const CRASH_FULL_STACK = !RELEASE;  // H4: the error screen's Details show the whole stack in dev, its first line only in release mode (H1)
export const SETTINGS_KEY = 'broceliande.settings.v1';
export const TIPS_SEEN_KEY = 'broceliande.tipsSeen.v1';  // tutorial tips already shown (permanent; Settings: Reset tips)
export const TITLE_DIM = 0.5;               // darkness laid over the title's backdrop (0 = none, 1 = black) until the title art exists
export const TITLE_BACKDROP_SEED = 20240;   // the map seed the title's Cinderwood backdrop is drawn from (its shapes avoid its nodes)

// ---------------------------------------------------------------------------
// Place scenes (M2n §1): full-screen scenes of non-combat map nodes, the Trader's first. A scene
// template: a background in the place's palette (PLACE_PALETTE) with decoration, a character on
// the left (the Druid) and one on the right (the host), and the interaction area between them.
// Stage px; feet positions. Drawing and layout only.
// ---------------------------------------------------------------------------
export const PLACE_SCENE = {
  horizonY: 430,                          // the clearing's back edge: forest above, open ground below
  clearing: { x: 960, y: 760, rx: 1000, ry: 330 }, // the open ground ellipse
  druid: { x: 400, y: 640, scale: 2.4 },  // left character (zone kept clear for a sprite later)
  host: { x: 1520, y: 600, scale: 2.4 },  // right character
  decorSeed: 4242,                        // the background trees and bushes (visual only)
  backTrees: 16,                          // trees along the clearing's back edge
  sideBushes: 10,                         // bushes along its sides
};
export const TRADER_SCENE = {
  cart: { x: 1700, y: 520 },              // behind the trader
  campfire: { x: 690, y: 470 },           // at the back of the clearing, behind and right of the Druid
  blanket: { x: 1510, y: 845, rx: 400, ry: 195 }, // the goods lie on it (DOM over it, traderScreen.js)
  coins: { x: 545, y: 650 },              // the Druid's little pile of gold, beside him (M3e §5.1)
  coinsPerCoin: 15,                       // gold per coin drawn in that pile (visual only)
  coinsMax: 14,                           // most coins drawn
};
// The Tinker's Rest (M2p §4.2): ruins and an old forge on the left by the Druid, the open book on
// its workbench on the right (the book's pages are HTML over it, tinkerScreen.js).
export const TINKER_SCENE = {
  forge: { x: 760, y: 520 },              // the forge's base, centre (behind the anvil)
  anvil: { x: 640, y: 700 },              // the anvil's base, centre; the craft animation plays over it
  beam: { x1: 560, x2: 960, y: 250 },     // the beam the tools hang from, above the forge
  book: { x: 990, y: 150, w: 870, h: 790 }, // the open book (both pages), stage px
};
// A village (M6a §2.3, Rootkeeper Grove): timber dwellings round two living trees joined by a rope
// walkway with lanterns, a workshop with half-finished carvings on the right, tree ferns and mist at
// the back. The Trade tab's goods lie on TRADER_SCENE's blanket; the Craft tab's book is
// TINKER_SCENE's, its craft animation over TINKER_SCENE's anvil. Drawing only.
export const VILLAGE_SCENE = {
  trees: [{ x: 250, base: 470, width: 120 }, { x: 1180, base: 450, width: 104 }], // the living trees' trunks
  huts: [{ x: 250, y: 300, w: 230, h: 120 }, { x: 1180, y: 270, w: 200, h: 110 }], // on platforms round them (y: the floor)
  walkway: { from: { x: 365, y: 300 }, to: { x: 1080, y: 270 }, sag: 70, lanterns: 4 },
  workshop: { x: 1700, y: 440, w: 300, h: 190 },    // its floor's centre
  carvings: [{ x: 1500, y: 470, h: 150 }, { x: 905, y: 455, h: 110 }], // half-finished totems
  ferns: 9,                                         // tree ferns along the back edge
  shavings: 26,                                     // curls of wood shavings on the ground
};
export const TINKER_FADE_TIME = 0.35;     // s, the fade into and out of the Tinker's Rest (M2n §1)
export const CRAFT_ANIM = {               // s from Craft (M2p §4.3): visual timings only
  strikes: [0.25, 0.6],                   // the hammer hits the anvil
  appear: 0.95,                           // the item appears in a burst of sparks
  end: 1.9,                               // the animation is over (Craft and Undo are back)
};
export const CRAFT_POP = { rise: 40, drift: 14, spin: 25, time: 0.6, pulse: 0.45 }; // the crafted item's icon pops out of the book's page: px up, px sideways, degrees, s; then the Owned tag's pulse (s)
export const FORGE_CRACKLE_GAPS = [0.8, 1.3, 0.6, 1.1, 0.9]; // s between the forge's quiet crackles, in turn (M2p §4.4)
export const TRADER_FADE_TIME = 0.35;     // s, the fade into and out of the trader scene (M2n §1)
export const TRADER_LOOKS = [             // per-trader colour variation (cloak, hood lining, pack), by profile (traderProfiles order)
  { cloak: '#5b3a5e', lining: '#8a5a8e', pack: '#7a5a34' },
  { cloak: '#3d5a3a', lining: '#6d8a5a', pack: '#80613a' },
  { cloak: '#6a3a2a', lining: '#a0603e', pack: '#6c5232' },
  { cloak: '#2f4a5e', lining: '#5a7a90', pack: '#7d5c3a' },
  { cloak: '#5e5230', lining: '#8f8048', pack: '#6a4a2c' },
];

// ---------------------------------------------------------------------------
// 17.9 Debug
// ---------------------------------------------------------------------------
export const DEBUG_SEED = null;          // null = new random seed each restart; integer = fixed seed
export const DEBUG_START_ENABLED = false;
// Venom on the Druid (venomSystem.js): it ticks once a second (venomDps is damage per second).
export const VENOM_TICK_INTERVAL = 1;   // s
export const VENOM_COLOR = '#b6ec3c';    // his HP bars while poisoned (an acid lime, apart from the healthy green)
export const VENOM_TEXT_COLOR = '#c4f25a'; // the small damage number each venom tick shows on him
export const HEAL_TEXT_COLOR = '#ff8f8f';  // the "+20" a Healing potion shows over him (Potions §5)
export const HIT_NUMBER_COLOR = '#c8c8c8'; // the small damage number over an enemy on a direct hit (effects.js addHitNumber), a quiet light grey
export const DEBUG_GRANT_GOLD = 50; // M3e §8: debug G also grants this much gold
export const DEBUG_GRANT_AMOUNT = 10;   // G key: +this many of each resource
export const DEBUG_DROP_MULT = 10;      // X key toggles wolf drop chances between ×1 and ×this (M1d §3)

// ---------------------------------------------------------------------------
// Feedback (§16.3) — visual only
// ---------------------------------------------------------------------------
export const FLOATING_TEXT_TIME = 1.4;   // s a "+2 Pits" style text stays up (simulation time)
export const FLOATING_TEXT_RISE = 40;    // px it drifts upward over that time
// Resource floaters (M2d §1): every resource gain (searches, Squirrel pickups, debug G) shows one
// rising icon + "×N" per resource, instead of floating text. Damage numbers stay as text.
export const FLOATER_ICON_SIZE = 28;     // TUNING — px
export const DRUID_SWIPE_TIME = 0.25;   // s a Druid strike swoosh arc stays visible (M1e §2.4, M1f §4)
export const STRIKE_SPARK_TIME = 0.2;   // s the impact spark on the target stays visible (M1f §4)
export const STRIKE_KNOCKBACK_PX = 3;   // px the target is pushed back visually on impact (simulation position unchanged)
export const STRIKE_KNOCKBACK_TIME = 0.15; // s for that visual knock-back to settle

// ---------------------------------------------------------------------------
// Level map and run (M2a §2–§4, M3a). A run crosses the regions in order; in each, a path through
// the region's map from its row 1 node to its boss. Each region's map is generated (M2g, js/mapGen.js): the nodes stay
// in their rows, at fixed row heights on the 1920×1080 stage, the start at the bottom; their order,
// x positions and roads vary. Nothing in the code is tied to these particular nodes.
// ---------------------------------------------------------------------------
// Node types (M2c §1.1): every type plays the same (an encounter from its levelId); they differ in
// label (tooltip), icon (a draw function in render/map.js) and whether that icon has red eyes. A
// Fell Wilds' level includes a mini-boss.
export const NODE_TYPES = {
  wilds: { label: 'Wilds',      icon: 'wolfHead', redEyes: false },
  fell:  { label: 'Fell Wilds', icon: 'wolfHead', redEyes: true  },
  // M2f §2: a region's final node, drawn MAP_BOSS_SCALE × as large with a dark red rim and a slow
  // red pulse; winning the last region's completes the run with that region's finalLine (M3a §3).
  boss:  { label: 'Boss', icon: 'wolfHead', redEyes: true, large: true },
  // M2n §2.2: a Wandering Trader (no battle): a warm amber rim, a lantern, and a gold coin mark
  // instead of the red V once visited. Generated with the map, not listed in MAP_NODES.
  trader: { label: 'Wandering Trader', icon: 'lantern', rim: '#e0a63c', fill: '#5a3c1e', completedMark: 'coin' },
  // M2p §4.1: a Tinker's Rest (no battle): a copper rim, an anvil, and a small hammer mark once
  // visited. Generated with the map, like the Traders.
  tinker: { label: "Tinker's Rest", icon: 'anvil', rim: '#c8784a', fill: '#4e3226', completedMark: 'hammer' },
  // M6a §2.2: a fixed village (no battle), a levels row of its own (always on its region's map, in
  // its row): a timber hut under a broad tree in a warm wood-and-green circle, the coin mark once
  // visited. Its scene has a Trade and a Craft tab (village.js).
  village: { label: 'Village', icon: 'hut', rim: '#c89a56', fill: '#2f4a26', completedMark: 'coin' },
};

// A levels row that is a village (M6a §2.2), not a battle level.
export const isVillageRow = (r) => r.nodeType === 'village';

// A features tab sprite_<region> cell: its sprite ids, separated by commas (one variant each).
export const spriteList = (cell) => String(cell ?? '').split(',').map((x) => x.trim()).filter(Boolean);

// M2e §4.6 (as revised): the map's ground runs across the whole screen; its nodes use the right
// half (x ≥ EQUIP_PANEL_WIDTH), and it doesn't scroll.
// The rows are spread evenly over the map's height (mapGen.js rowY): the top row's node, rim
// included, MAP_TOP_MARGIN below the HUD strip; the bottom row's label MAP_BOTTOM_MARGIN above the
// screen's bottom edge. Positions within a row are generated (M2g).
export const MAP_TOP_MARGIN = 95;         // px from the HUD strip's bottom to the top row's node (the boss, with its rim); room for the region title (M3a §5.1)
export const MAP_TITLE = { y: 44, fontPx: 46, letterSpacing: 6 }; // M3a §5.1: the region's name, centred over the map area, its middle y px below the HUD strip
export const MAP_BOTTOM_MARGIN = 25;      // px from the bottom row's label (the start node's) to the screen's bottom edge
export const MAP_LABEL_PILL = { padX: 7, padY: 2, radius: 8, color: 'rgba(12, 16, 10, 0.6)' }; // the soft backing behind node names
export const MAP_LABEL_FONT_PX = 18;      // node names; a name wider than MAP_LABEL_MAX_WIDTH wraps onto two lines
export const MAP_LABEL_MAX_WIDTH = 170;   // px
// M2g §1, M3a §1.2: the map's nodes, one per level (built in applyData from the levels tab), each
// in its level's region and row: row 1 the region's start, its last row the boss (M6a: and one per
// village row, with no level). Their order within a row, their positions and the roads between rows
// are generated per region map (js/mapGen.js). { id (= levelId), levelId (null for a village), name,
// type, region, row }.
export let MAP_NODES;
export const MAP_NODE_RADIUS = 30;        // px (M2e §4.6, was 44)
export const MAP_BOSS_SCALE = 1.5;        // M2f §2: a large node (the Boss) is drawn and hit-tested this much bigger
export const MAP_BOSS_PULSE_HZ = 0.35;    // its slow, faint red pulse
export const MAP_HOVER_SCALE = 1.08;      // an available node under the pointer grows this much
export const MAP_PULSE_HZ = 0.8;          // gentle glow pulse of available nodes
export const MAP_DECOR_SEED = 909;        // the map's procedural background shapes, identical every run
// M3a §5.2: each region's map background, drawn in its palette (palettes rows map<Region>). Counts
// of each kind of shape, scattered with MAP_DECOR_SEED and kept clear of the nodes and the equipment.
export const MAP_BACKGROUNDS = {
  cinderwood: { clusters: 120, embers: 14, ashMotes: 40 },          // charred tree clusters, faint ember glows, drifting ash
  hags: { pools: 22, reeds: 40, willows: 12, stones: 10, mist: 9 }, // still pools, reed clumps, dead willows, causeway fragments, mist wisps
  // M6a §3: tree-fern crowns, a river with small falls, moss-covered ruin fragments, light shafts,
  // mist bands, and the Ironspan's silhouette near the top (the boss end).
  vale: { ferns: 70, ruins: 9, shafts: 6, mist: 12, river: true, ironspan: true },
};
export const MAP_VALE_RIVER = { width: 34, falls: 3, sway: 140 }; // px: the river's width, how many small falls, how far it winds sideways
export const MAP_ASH_DRIFT = { speed: 14, sway: 10 };       // px/s the ash motes fall, px they sway (wall-clock, visual only)
export const MAP_MIST_DRIFT = { speed: 9, wobble: 12 };     // px/s the mist wisps drift sideways, px they bob
export const MAP_AMBIENCE_GAPS = [3.2, 4.5, 2.6, 5.1, 3.8]; // s between the map's quiet ambience sounds, in turn (M3a §6)
export const CROSSING_FADE_TIME = 1.2;    // s, the fade into the next region's map after the crossing dialog (M3a §3)

// Generated map (M2g §2–§5): node order and x positions within each row, the roads between
// adjacent rows (never crossing) and their curves, from the run seed. Rows stay at fixed heights.
export const MAP_RANDOMISE = true;        // false = every run uses the map from MAP_FIXED_SEED (§3)
export const MAP_FIXED_SEED = 2024;
export const MAP_Y_JITTER = 8;            // px, a node's height may differ from its row's by up to this
export const MAP_MIN_NODE_GAP = 150;      // px between nodes in one row, so their labels don't collide
export const MAP_X_MARGIN = 110;          // px kept from the map area's edges (EQUIP_PANEL_WIDTH … stage edge), for labels
export const MAP_SINGLE_NODE_SPREAD = 60; // px, a single-node row (start, boss) sits within this of the map area's centre
export const MAP_ROAD_REACH = 220;        // px; a road's weight falls as exp(−horizontal distance / this): short roads are likelier
export const MAP_EXTRA_ROAD_CHANCE = 0.25; // TUNING — chance per extra non-crossing road candidate (× its distance weight)
export const MAP_MAX_ATTEMPTS = 200;      // whole maps tried until one passes every check; else the best one, with a warning
export const MAP_BOSS_MAX_ROADS_IN = 4;    // roads the boss node may take in: the one exception to 1–3 (M2n), so the row under it can hold a Trader
export const MAP_ROAD_BEND = 26;          // px, the most a road's curve bows sideways (seeded per road)
export const MAP_ROAD_CLEARANCE = 12;     // px a road keeps from other nodes' circles and labels

// ---------------------------------------------------------------------------
// Druid equipment (M2e §1–§2). Six slots: three staff charms, each strengthening one summon,
// and three pieces of personal equipment with passive effects. Items are data: effects are
// { stat, op: 'add' | 'mult', value } on the stats in js/stats.js (adds first, then mults),
// applied by the stats resolver when a battle starts. Item IDs are stable keys.
// ---------------------------------------------------------------------------
export const SLOT_TYPES = {
  crown:    { label: 'Crown Charm',   group: 'staff' },    // Vulture
  grip:     { label: 'Grip Charm',    group: 'staff' },    // Squirrel
  ferrule:  { label: 'Ferrule Charm', group: 'staff' },    // Bough Double
  necklace: { label: 'Necklace',      group: 'personal' }, // HP and survival
  belt:     { label: 'Belt',          group: 'personal' }, // work and gathering
  shoes:    { label: 'Shoes',         group: 'personal' }, // movement
};

// Item rarity (M2p §1.1): the items tab's `rarity` → its label and icon frame colour. Whether an
// item is craft-only is its own `crafted` column, not a rarity.
export const RARITY = {
  0: { label: 'Common',    frame: '#b07a4a' }, // bronze
  1: { label: 'Uncommon',  frame: '#5fae5a' }, // green
  2: { label: 'Rare',      frame: '#e0b83a' }, // gold
  3: { label: 'Very Rare', frame: '#4fb8e8' }, // sky blue
};
export const RARITY_FRAME_WIDTH = 2.5;   // px, the frame round an item icon (at a 64 px icon; scales with it)

// Potions (Potions addendum §1): the tiers (the potions tab's `tier`, in rank order), each with its
// label and the colour its name is shown in; the `use` values; each potion's liquid colour (drawing
// only, also its aura's colour later). The numbers are in data/potions.csv.
// Tier colours: their own scale, pale grey through lilac and violet to a vivid magenta, so they read
// low to high and match no item rarity colour (bronze, green, gold, sky blue). color: on dark panels
// (belt, inventory, Trader, tooltips); page: on the Tinker book's parchment.
export const POTION_TIERS = {
  faint:     { rank: 1, label: 'Faint',     color: '#cdc7bb', page: '#5e574a' },
  potent:    { rank: 2, label: 'Potent',    color: '#c7a9ec', page: '#7a5a9e' },
  sublime:   { rank: 3, label: 'Sublime',   color: '#a676f4', page: '#6232b0' },
  sovereign: { rank: 4, label: 'Sovereign', color: '#ec58f0', page: '#a0189e' },
};
export const POTION_USES = ['drink', 'prepOnly', 'throw', 'auto'];
export const POTION_LIQUID = {
  healing: '#d8323a', regeneration: '#ef7fa0', cleansing: '#dff4ee', phoenix: '#ff8a1e',
  wardBark: '#9a6a3a', wardVenom: '#8fd23a', fury: '#9e1c22', quickening: '#f2d23a', foresight: '#9a6ae0',
  mireAura: '#6a7442', rootgripAura: '#3f9a52', bewilderAura: '#e070d8', thornAura: '#5d8a2a',
  burrowcall: '#c88a48', firebomb: '#ff5a1a', acidFlask: '#c4f020', sporecapFlask: '#cdbcec', tanglevineFlask: '#2f7a3a',
};
export const POTION_MAX_SLOTS = 5;        // the most belt slots the UI lays out (§3.1: 5 is for future belts)
export const POTION_SOCKET_SIZE = 44;     // px, a battle belt socket (in the HUD strip beside the HP bar, §3.3)
export const POTION_MAP_SOCKET_SIZE = 30; // px, a socket on the equipment portrait's belt (§3.2)
export const FIT_TEXT_MIN = 0.8;          // a long name in a tight row shrinks to this share of its font size before it wraps (fitText.js)
export const POTION_EFFECT_ICON_SIZE = 30; // px, an active potion effect's icon by the HUD HP bar (§5)
export const PHOENIX_BURST_TIME = 0.9;    // s, a Phoenix save's burst of flame (visual only)
export const AURA_FADE_TIME = 3;          // s, an aura's ring fades out over its last this many seconds (§5, visual only)
export const AURA_PULSE_TIME = 0.6;       // s, a Rootgrip pulse's ring spreading out (visual only)
export const FLASK_FLIGHT_TIME = 0.45;    // s, a thrown flask's arc from the Druid to its spot; its effect lands on arrival (§4.4, visual)
export const FLASK_ARC_HEIGHT = 80;       // px, how high the arc rises at its middle (visual only)
export const FLASK_BREAK_TIME = 0.4;      // s, the glass shards bursting where a flask breaks (visual only)
export const ACID_SPLASH_TIME = 0.9;      // s, Acid's splash on the ground (visual only; the Corrosion lasts its duration)
export const POTION_FIELD_FADE_TIME = 0.6; // s, a flask's fire, cloud or vines fade out over their last this many seconds (visual only)
export const ROOT_MARKER_SIZE = 1.25;     // a rooted enemy's vines reach this many times its radius round its feet (drawing only)
// Hand-drawn enemy sprites (render/sprites.js), drawing only.
// Hand-painted ground (render/groundTextures.js, the groundTextures tab), drawing only.
export const GROUND_TEXTURE = {
  laneCore: 0.4,       // of the corridor's width, always at the lane texture's full strength (the walkable middle stays readable)
  octaves: 3,          // layers of detail in the patch noise (each half the size of the last)
  edgeNoiseScale: 56,  // px, the length of one wobble along a lane's edge
  fieldStep: 4,        // px, the grid the noise is worked out on (smooth in between)
};
export const SPRITE_HIT_FLASH = 'rgba(255, 236, 236, 0.5)';    // a hit's flash over the sprite
export const SPRITE_STRIKE_FLASH = 'rgba(244, 240, 255, 0.85)'; // a Druid strike's white flash
export const SPRITE_GRIM_TINT = 'rgba(28, 8, 12, 0.42)';        // a Grim drawn from its base type's sprite: darker
// The Druid's staff tip in his still sprite (druidStill), frame px: where the Beckoning's placeholder glow sits.
export const DRUID_STAFF_TIP = { x: 23, y: 2 };
export const BECKON_GLOW_COLOR = '190, 255, 170'; // r, g, b of that glow
export const BECKON_MARKER = { radius: 20, alpha: 0.4, pulse: 0.15 }; // the faint ring where a summon is coming (its colour BECKON_GLOW_COLOR)
export const SPRITE_EYES = { wolfWalk: { x: 48, y: 7 }, bearWalk: { x: 62, y: 13 }, ogre1: { x: 46, y: 20 }, ogreWalk: [{ x: 47, y: 20 }, { x: 46, y: 20 }, { x: 46, y: 20 }, { x: 46, y: 20 }], stirge1: { x: 39, y: 12 }, stirgeFlight: [{ x: 45, y: 14 }, { x: 41, y: 12 }, { x: 37, y: 10 }] }; // by sprite id, px in the frame (or one per frame): where a Grim's red eye glow sits
export const ELDER_SQUIRREL_SCALE = 1.3;  // an Elder Squirrel (Burrowcall) is drawn this much larger (drawing only; never a sprite)
export const SPRITE_ELDER_TINT = 'rgba(214, 210, 202, 0.62)';  // an Elder Squirrel drawn from the Squirrel's sprite: silver
export const SPRITE_PYLON_FLASH = 'rgba(232, 238, 246, 0.7)';  // a relic pylon's sprite just hit: pale
export const ROTATION_STEPS = 32;          // a turning sprite (a turret head, a spear) is prepared at this many angles (RotSprite)


// Finding items (M2e §3): one hidden in a random resource spot of each battle.
export const ITEM_FOUND_TIME = 2.5;       // s the "You found a …!" message stays, fading over its last third
export const MAP_MESSAGE_TIME = 4;        // s the map's "Pattern learned: …" message stays, fading over its last third (M2p §3.3)
export const ITEM_FLOATER_SIZE = 40;      // px, the slot-type silhouette floater rising from the spot

// Dialogues (M5a §3): the box's sizes (its timings are in the globals tab). Visual only.
export const DIALOGUE_PORTRAIT_W = 380;     // px, each portrait's frame (§3.1)
export const DIALOGUE_PORTRAIT_H = 480;
export const TIP_PORTRAIT_W = 110;          // px, a tutorial tip's portrait (G4, js/tipBox.js), the dialogue portrait's proportions
export const TIP_PORTRAIT_H = 139;
export const DIALOGUE_TILT_ANGLE = 4;       // degrees, a telepathic speaker's head tilt as she hops (visual only)
export const DIALOGUE_TILT_TIME_MULT = 2.2; // the tilt lasts this many hop times
export const DIALOGUE_SEEN_KEY = 'broceliande.dialoguesSeen.v1';   // localStorage: onceEver trigger IDs already played (§2.2)
export const DIALOGUE_COUNTS_KEY = 'broceliande.dialogueCounts.v1'; // localStorage: how often each dialogue event has fired, all runs (occurrence)

// Equipment area on the map (M2e §4, as revised): about the left half of the screen, below the HUD
// strip, drawn straight over the map's ground (no panel background). Panel px: x from the stage's
// left edge, y from the HUD strip's bottom. The portrait's centre is at about mid-screen height.
export const EQUIP_PANEL_WIDTH = 960;     // px of the 1920 px stage: the equipment half; the map nodes use the rest
export const EQUIP_SLOT_SIZE = 88;        // px, slot circle diameter
export const EQUIP_PORTRAIT = { x: 350, y: 260, w: 260, h: 400 }; // px in the panel: the Druid portrait's box
// Slot centres in the panel (px). Staff slots on the viewer's left, level with their part of the
// staff (held in the Druid's right hand, on the viewer's left); personal slots on the right, level
// with neck, waist and feet.
export const EQUIP_SLOT_POS = {
  crown:    { x: 256, y: 296 },
  grip:     { x: 256, y: 470 },
  ferrule:  { x: 256, y: 644 },
  necklace: { x: 704, y: 376 },
  belt:     { x: 704, y: 502 },
  shoes:    { x: 704, y: 638 },
};
// The staff and body points each slot is level with (panel px): the staff's x, and the slot rows.
export const EQUIP_SLOT_ANCHOR = {
  crown:    { x: 378, y: 282 },
  grip:     { x: 378, y: 470 },
  ferrule:  { x: 378, y: 652 },
  necklace: { x: 496, y: 376 },
  belt:     { x: 518, y: 502 },
  shoes:    { x: 516, y: 638 },
};
// Where the map's tree clusters thin out to a natural clearing round the equipment (stage px): an
// ellipse; clusters stop at a ragged edge (±EQUIP_CLEARING_RAGGED of its size) rather than a line.
export const EQUIP_CLEARING = { x: 480, y: 640, rx: 380, ry: 470 };
export const EQUIP_CLEARING_RAGGED = 0.2;

// ===========================================================================
// Balancing data (M2j): loaded from data/*.csv (edited in the Google Sheet) at start-up by
// js/boot.js, which calls applyData() before any other game module runs. These keep the names
// they had when they lived above, so systems still read C.NAME. Their meaning is documented in the
// CSVs' `notes` column and docs/M2J_DATA_SHEET_ADDENDUM.md.
// ===========================================================================

// Code-side lists the data must match: the resources the game draws (icons, HUD) and its summons.
export const RESOURCE_IDS = ['gold', 'pits', 'reeds', 'feathers', 'boughs', 'shells', 'peat', 'scales'];
// M3c §1: a regional resource's HUD counter shows only from its region on (or while any is held).
// M6d §1: Lizard Scales from the Lost Vale (region 3) on.
export const REGIONAL_RESOURCES = { peat: 'hags', scales: 'vale' };
export const SUMMON_KINDS = ['vulture', 'squirrel', 'double', 'slowWisp'];
// The art tab's slots (js/sprites.js artSprite): each a thing still drawn in code that a sprite can
// replace. Besides these, an item mark's slot is itemMarkSlot(mark) (itemMarkAcorn for the items tab's
// iconMark acorn), and a slot icon's slotIcon + the slot (slotIconCrown).
export const ART_SLOTS = [
  'pebble', 'pellet', 'spear', 'pylon', 'pylonBroken', 'fernClump', 'bulwarkScale', 'bulwarkScaleCracked', 'turretWreck', 'elderSquirrel',
  'nodeWilds', 'nodeFell', 'nodeBoss', 'nodeTrader', 'nodeTinker', 'nodeVillage', 'mapMarkCoin', 'mapMarkHammer', 'druidToken', 'mapBackground', 'titleArt',
  'sceneTrader', 'sceneTinker', 'sceneGrove', 'pedlar', 'rootkeeper', 'sceneDruid', 'equipmentDruid',
  'slotIconCrown', 'slotIconNecklace', 'slotIconBelt', 'slotIconShoes', 'slotIconGrip', 'slotIconFerrule',
  'patternScroll', 'vesselFaint', 'vesselPotent', 'vesselSublime', 'vesselSovereign',
];
const capital = (s) => s[0].toUpperCase() + s.slice(1);
export const itemMarkSlot = (mark) => `itemMark${capital(mark)}`;
export const slotIconSlot = (slot) => `slotIcon${capital(slot)}`;
export const vesselSlot = (tier) => `vessel${capital(tier)}`;
// Palettes of non-combat places (M2n §1): rows of the palettes tab that aren't levels.
// M3a §5: a region's own version of a place (trader + 'Hags' = 'traderHags') is used there if it
// exists; and each region's map background (map + 'Cinderwood').
// M6a §2.3, §3: the village scene (Rootkeeper Grove) and the Vale's own versions.
export const PLACE_PALETTES = ['trader', 'tinker', 'traderHags', 'tinkerHags', 'mapCinderwood', 'mapHags', 'village', 'traderVale', 'tinkerVale', 'mapVale'];
// The traders tab's kinds (M2n §4.5, M3e §7): the lines for each moment (names are in traderProfiles).
export const TRADER_LINE_KINDS = ['greet', 'buy', 'sell', 'poor', 'soldout', 'leave'];
// The traderTables tab's tables (M3e §3.2).
export const TRADER_TABLES = ['itemCount', 'patternCount', 'itemRarity', 'patternRarity', 'potionCount', 'potionTier', 'recipeCount', 'recipeTier'];

// globals tab
export let PREP_DURATION, END_DELAY, STEP_PX, TRAVEL_TWEEN_TIME;
export let ENEMY_WANDER_SPEED, ENEMY_WANDER_INTERVAL, ENEMY_SIDESTEP_SPEED, ENEMY_SLOT_CLAIM_DISTANCE,
  DRUID_APPROACH_RADIUS, ENEMY_DIRECT_APPROACH_ANGLE, STUCK_TIME, SIDE_KEEP_MARGIN,
  ENEMY_SQUEEZE_MIN, ENEMY_SQUEEZE_RATE, ENEMY_PUSH_RATE, ENEMY_BEND_OFFSET, ENEMY_BEND_EASE;
export let STIRGE_DRUID_RING, STIRGE_WANDER_SPEED, STIRGE_WANDER_INTERVAL, STIRGE_SEPARATION,
  STIRGE_SEPARATION_SPEED, CLOUDS_HIT_FLYERS;
export let BURST_STAGGER, FIRST_WAVE_DELAY, WAVE_GAP_AFTER_LAST_SPAWN;
export let RISE_DELAY, RISE_HP_FRAC, DROP_SINK_TIME; // M3b §3–§4
export let BOG_KING_SUMMON_INTERVAL, BOG_KING_SUMMON_COUNT, BOG_KING_SUMMON_MAX, BOG_KING_SINK_TIME; // M3b §5
export let MIRE_STEP_MULT, ITEM_BURN_TICK, ITEM_BURN_DAMAGE; // M3c §3.2, §5
export let SPOT_SCALE; // LOCATION_RADIUS / SPOT_ART_RADIUS, set in applyData
export let CORRIDOR_WIDTH, RANDOMISE_LAYOUT, FIXED_LAYOUT_SEED, LOCATION_RADIUS, LOCATION_JITTER, LOCATION_GAP,
  LANE_MIN_TURRET_SLOTS, FEATURE_ROUTE_MIN_FACTOR, FEATURE_ROUTE_MAX_FACTOR, MAX_LAYOUT_ATTEMPTS;
export let ZONE_NEAR_TURRET, ZONE_NEAR_FEATURE, ZONE_FAR_TURRET, ZONE_FAR_FEATURE;
export let DROP_SPACING, DROP_POP_HEIGHT, DROP_POP_TIME, DROP_POP_STAGGER, DROP_SINGLE_OFFSET;
export let DROP_SCATTER_BASE, DROP_SCATTER_PER, DROP_SCATTER_MAX, DROP_MIN_GAP, DROP_COIN_VALUES, DROP_GOLD_MAX_ITEMS, DROP_MERGE_OVER;
export let FLOATER_RISE_PX, FLOATER_TIME, FLOATER_STAGGER, FLOATER_STACK_PX;
export let SWEEP_FLIGHT_TIME, SWEEP_STAGGER, SWEEP_END_MARGIN, SWEEP_END_SCALE, SWEEP_PULSE_TIME;
export let ITEMS_PER_BATTLE, RARITY_WEIGHT_0, RARITY_WEIGHT_1, RARITY_WEIGHT_2, RARITY_WEIGHT_3, FIND_PATTERN_CHANCE, WORK_SPEED, SEARCH_MAIN_BONUS, BOUGH_REFUND_CHANCE;
export let TIP_THOUGHT_FILL, TIP_THOUGHT_EDGE, TIP_THOUGHT_TEXT, TIP_THOUGHT_OPACITY, TIP_THOUGHT_TRAIL_OPACITY; // G7: a thought tip's look (js/tipBox.js)
export let MASTER_VOLUME, SOUND_PITCH_JITTER, TIP_GAP, BECKON_SUMMON_STEP; // TIP_GAP: s of play between two tutorial tips (js/tips.js) // MASTER_VOLUME: the Settings' master volume until the player moves it (js/settings.js)
export let SAVE_FORMAT; // H2: the saved runs' format (js/save.js), from the globals
export let GAME_TITLE, GAME_VERSION, CREDITS_BYLINE, ITCH_URL, ITCH_FEEDBACK_LINE, INTRO_TRIGGER; // title, menu and credits (js/frontEnd.js); ITCH_URL and INTRO_TRIGGER may be null
export let DEMO_END_TITLE, DEMO_END_TEXT, DEMO_END_NEXT, DEMO_END_FEEDBACK; // H7: the end-of-demo screen (js/demoEndScreen.js)
export let TRADE_TAG_CHEAP, TRADE_TAG_PRICEY, GOLD_PER_VALUE, RESOURCE_SELL_FRACTION, ITEM_SELL_FRACTION, SHOP_PRICE_JITTER;
export let ITEM_PRICE_R0, ITEM_PRICE_R1, ITEM_PRICE_R2, ITEM_PRICE_R3, PATTERN_PRICE_R0, PATTERN_PRICE_R1, PATTERN_PRICE_R2, PATTERN_PRICE_R3;
export let ITEM_PRICE, PATTERN_PRICE; // M3e §4: rarity → default price (from the globals above)
export let DIALOGUE_TYPE_SPEED, DIALOGUE_HOP_HEIGHT, DIALOGUE_HOP_TIME, DIALOGUE_DIM_BRIGHTNESS; // M5a §3.6
export let REPAIR_COST, REPAIR_TIME; // M6b §2.3: REPAIR_COST as a cost ({ pits: n }), on top of the Double's Bough
export let BROOD_EGG_INTERVAL, BROOD_HATCH_TIME, BROOD_HATCH_COUNT, GRIM_BROOD_EGG_INTERVAL, GRIM_BROOD_HATCH_COUNT, BROOD_EGG_MIN_DIST, BROOD_EGG_SPACING; // M6b §5.1–§5.2
export let ORACLE_CALL_INTERVAL, ORACLE_CALL_SHIELD, ORACLE_CALL_SHIELD_DURATION, ORACLE_CALL_SPAWNS, PYLON_HP, PYLON_ARMOR; // M6b §6
export let REVEAL_RADIUS, REVEAL_LINGER, THROW_REVEAL, WISP_REVEAL; // M6c
export let WALL_MIN_GAP, WALL_DRUID_CLEARANCE; // M6d §2.4
export let POTION_COOLDOWN, POTION_SLOTS_BASE; // Potions §3.1, §4.1
export let PHOENIX_IMMUNE_TIME, POTION_TICK_INTERVAL; // Potions §5: after a Phoenix save; Regeneration's and Thorn Aura's ticks
export let ROOTGRIP_INTERVAL, BEWILDER_REPEAT; // Potions §5: the auras' pulse and repeat times
export let SLOT_FILL_ALPHA, SLOT_OUTLINE_ALPHA, SPOT_BASE_ALPHA; // spot markings' opacity, x the full look (1 = full)
export let ENEMY_DAMAGE_NUMBERS; // a damage number over an enemy on each direct hit (effects.js addHitNumber)
export let HP_BETWEEN_BATTLES_PCT; // Potions §6: the share of his max HP the Druid regains before each battle
export let POTION_RECIPES_KNOWN, SOVEREIGN_RECIPE_FIND_CHANCE; // Potions §7: recipes known from the start (potion keys); a boss find
export let BELT_SLOT_ODDS; // Potions §3.1: rarity → chances of [2, 3, 4, 5] potion slots (BELT_SLOT_ODDS_R0-3)
export let HIGH_SHAMAN_PULSE_INTERVAL, HIGH_SHAMAN_RANGE, HIGH_SHAMAN_PULSE_SHIELD, HIGH_SHAMAN_SELF_SHIELD, HIGH_SHAMAN_SHIELD_DURATION, HIGH_SHAMAN_AURA_SPEED; // M6b §5.3
// Sprite motion (render/motion.js): MOTION.<key> from the globals' MOTION_<key> rows (schema.js
// MOTION_KEYS); MOTION_REDUCED: every motion at its minimum.
export let MOTION, MOTION_REDUCED;
export let SHAMAN_SHIELD_INTERVAL, SHAMAN_SHIELD_TARGETS, SHAMAN_SHIELD_RANGE, SHAMAN_SHIELD_AMOUNT, SHAMAN_SHIELD_DURATION,
  GRIM_SHAMAN_SHIELD_INTERVAL, GRIM_SHAMAN_SHIELD_AMOUNT; // M6b §4.3

// druid tab
export let DRUID_HP, DRUID_RADIUS, DRUID_MELEE_RADIUS, DRUID_MELEE_SLOTS, DRUID_MELEE_DAMAGE, DRUID_MELEE_INTERVAL,
  STRIKE_WINDUP_TIME, STRIKE_SWING_TIME, DRUID_REGEN_AMOUNT, DRUID_REGEN_INTERVAL;
export let DRUID_SPRITES; // { base, idle, walk, strike, beckon, hit, death }: sprites tab ids (or undefined)

// resources: id → { name, singular, plural, order, kind }; RESOURCE_ORDER: ids in display order;
// MATERIAL_ORDER: the same without currency (M3e §2.1: gold is never part of a cost)
export let RESOURCES, RESOURCE_ORDER, MATERIAL_ORDER;
// features: id → { name, searchTime, yields: { resource: [min, max] }, mainResource, sprites: { region: [sprite ids] } }
export let FEATURE_TYPES;
// enemies + drops: id → { baseType (its own id for a base row), variant (e.g. 'grim', or null), name, plural, hp, speed, radius, damage, attackInterval, meleeSlotsUsed,
// hitHeight, drops: [{ resource, chance, min, max }], and optional collisionRadius, windupTime,
// flying, flyHeight, burstStagger, dropSpacing, keepSide, sideWander, boss, stepSoundInterval }
export let ENEMY_TYPES;
// decor tab: decoration kind → { region: [sprite ids] } (its hand-drawn variants there; js/sprites.js decorLook)
export let DECOR_SPRITES;
// groundTextures: id (a region or a level) → its row's settings (blank cells absent; a level's row
// overrides its region's, js/groundTextures.js)
export let GROUND_TEXTURES;
// sprites tab: id → { file, frames, frameW, frameH, scale, anchorX, anchorY, stride, fps, facing (1 right, -1 left), pivotX, pivotY (or null), motion (a profile, or null: the usual one where it is used) }
export let SPRITES;
// art tab: slot (ART_SLOTS) → { sprite, tint, sprites: { region: id }, tints: { region: colour } }
export let ART;
// turrets: id → { name, attack: 'projectile' | 'cloud' | 'cone', range (level 1), projectileSpeed (not for a cone),
// muzzleHeight, levels: [{ damage, fireInterval, range, cost, time, name (or null), targets (M2m §2.3:
// pebbles per volley), cloud?: { radius, duration, tickInterval, tickDamage, corrode?: { mult, linger } },
// cone?: { angle (degrees), burn: { duration, tickInterval, tickDamage, spreadRadius } } }] }.
// Level 1's cost / time are the build; later levels' the upgrade to that level.
export let TURRET_TYPES;
export let TURRET_RANGE; // the Pebble Sprinkler's level-1 range: lane coverage for layouts (M1c §4.1)
// summons: id → its row; and the values systems read by name
export let SUMMON_TYPES, SUMMON_KEYS;
export let VULTURE_COST, VULTURE_HP, VULTURE_DAMAGE, VULTURE_ATTACK_INTERVAL, VULTURE_DURATION, MAX_VULTURES,
  VULTURE_SPEED, VULTURE_RADIUS, VULTURE_MELEE_RANGE, VULTURE_BLOCK_RADIUS;
export let SQUIRREL_COST, SQUIRREL_HP, SQUIRREL_DURATION, SQUIRREL_SPEED, MAX_SQUIRRELS, SQUIRREL_RADIUS,
  SQUIRREL_PICKUP_RANGE, SQUIRREL_BLOCKS_WOLVES, SQUIRREL_DAMAGE, SQUIRREL_ATTACK_INTERVAL, SQUIRREL_BLOCK_RADIUS;
export let WISP_COST, WISP_SPEED, MAX_WISPS, WISP_RADIUS, WISP_BURST_RADIUS, WISP_SLOW_MULT, WISP_SLOW_DURATION; // Slow Wisp (M2k §3)
export let BOUGH_DOUBLE_COST, MAX_BOUGH_DOUBLES, DOUBLE_WISP_TIME;
// items: id → { slot, rarity, crafted (craft-only: never sold or found as an item), price (M3e §4, or undefined: its rarity's default), name, phrase (how a tip or dialogue's {item} names it, or undefined: the rule in js/narrative.js), description, effects: [{ stat, op, value }], colors: [main, accent], mark }
export let ITEMS;
// M2p §5: item ID → { cost, patternWeight, patternPrice } (its pattern's crafting cost, find weight and,
// M3e §4, Trader price or undefined: its rarity's default).
export let RECIPES;
// stats: stat → description (labels; the stats themselves are in js/stats.js)
export let STATS;
// regions (M3a §1.1): id → { name, order, deathLossPct, traders, tinkers, tinkerMinRow, risingDead,
// sinkingDrops, mireGround, hiddenSpots, camouflage, hiddenShareNear, hiddenShareFar (M6c),
// introTitle, introText, finalLine }; REGION_ORDER: ids in order
export let REGIONS, REGION_ORDER;
// villages (M6a §2.2): id → { name, description, region, row, trader (a TRADER_PROFILES id) }
export let VILLAGES;
// levels: id → its map file's fields (mapFile.js levelFromMap: lanes, druidPos, sectors, corridorWidth,
// candidateLocations, palette, ground, mire…) and background (an Image or null), plus name, description,
// region, row, nodeType, stepBudget, featureMix, zoneQuotas, waves, and optional enemyHpMult, stuckTime
export let LEVELS;
// sounds: id → { volume, pitch, minGap, maxVoices, enabled }
export let SOUNDS;
// trade (M2n §3.1, M3e §4): resource → { baseValue, stockMin, stockMax (default's fallback), regions, minRegionOrder (M6d) }
export let TRADE;
// traders (M2n §4.5, M3e §7): kind → [{ trader (a profile id, or null: any trader), text }] (TRADER_LINE_KINDS)
export let TRADER_TEXT;
// traderProfiles + traderTables + traderStock (M3e §3): id → { name, regions (null = any), itemPriceMult,
// patternPriceMult, itemBuyMult, tables: { table: [{ value, weight }] }, stock: { resource: { stockMin,
// stockMax, priceMin, priceMax } } }; `default` fills in what a profile leaves out
export let TRADER_PROFILES;
// palettes of non-combat places (PLACE_PALETTES): id → palette, like a level's
export let PLACE_PALETTE;
// potions (Potions §1, §9): potion-tier key ('healing:faint', potionKey) → { key, id, potion (its name
// without the tier), tier, rank, category, use, amount, unit, duration, radius, price, cost,
// patternWeight, patternPrice }; POTION_IDS: the potions in the tab's order
export let POTIONS, POTION_IDS;
// debugLoadouts (debug only): region → { resource: amount }; regions without rows are absent
export let DEBUG_LOADOUTS;

// Builds every value above from the loaded tabs (rows as from js/data/loader.js, already checked by
// js/data/validate.js). Leaves out blank cells so the code's defaults apply, and keeps row order.
// t: the tables; maps: each level's map file, backgrounds: its background image (M4a §1.3).
export function applyData(t, maps = {}, backgrounds = {}) {
  const keyed = (rows) => Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const byId = (rows, f, col = 'id') => Object.fromEntries(rows.map((r) => [r[col], f(r)]));
  const opt = (obj, key, value) => { if (value !== undefined) obj[key] = value; return obj; };
  const cost = (r) => {
    const c = {};
    for (const k of Object.keys(r)) if (k.startsWith('cost_')) c[k.slice(5)] = r[k];
    return c;
  };

  ({
    PREP_DURATION, END_DELAY, STEP_PX, TRAVEL_TWEEN_TIME,
    ENEMY_WANDER_SPEED, ENEMY_WANDER_INTERVAL, ENEMY_SIDESTEP_SPEED, ENEMY_SLOT_CLAIM_DISTANCE,
    DRUID_APPROACH_RADIUS, ENEMY_DIRECT_APPROACH_ANGLE, STUCK_TIME, SIDE_KEEP_MARGIN,
    ENEMY_SQUEEZE_MIN, ENEMY_SQUEEZE_RATE, ENEMY_PUSH_RATE, ENEMY_BEND_OFFSET, ENEMY_BEND_EASE,
    STIRGE_DRUID_RING, STIRGE_WANDER_SPEED, STIRGE_WANDER_INTERVAL, STIRGE_SEPARATION, STIRGE_SEPARATION_SPEED, CLOUDS_HIT_FLYERS,
    BURST_STAGGER, FIRST_WAVE_DELAY, WAVE_GAP_AFTER_LAST_SPAWN,
    RISE_DELAY, RISE_HP_FRAC, DROP_SINK_TIME,
    BOG_KING_SUMMON_INTERVAL, BOG_KING_SUMMON_COUNT, BOG_KING_SUMMON_MAX, BOG_KING_SINK_TIME,
    MIRE_STEP_MULT, ITEM_BURN_TICK, ITEM_BURN_DAMAGE,
    CORRIDOR_WIDTH, RANDOMISE_LAYOUT, FIXED_LAYOUT_SEED, LOCATION_RADIUS, LOCATION_JITTER, LOCATION_GAP,
    LANE_MIN_TURRET_SLOTS, FEATURE_ROUTE_MIN_FACTOR, FEATURE_ROUTE_MAX_FACTOR, MAX_LAYOUT_ATTEMPTS,
    ZONE_NEAR_TURRET, ZONE_NEAR_FEATURE, ZONE_FAR_TURRET, ZONE_FAR_FEATURE,
    DROP_SPACING, DROP_POP_HEIGHT, DROP_POP_TIME, DROP_POP_STAGGER, DROP_SINGLE_OFFSET,
    DROP_SCATTER_BASE, DROP_SCATTER_PER, DROP_SCATTER_MAX, DROP_MIN_GAP, DROP_COIN_VALUES, DROP_GOLD_MAX_ITEMS, DROP_MERGE_OVER,
    FLOATER_RISE_PX, FLOATER_TIME, FLOATER_STAGGER, FLOATER_STACK_PX,
    SWEEP_FLIGHT_TIME, SWEEP_STAGGER, SWEEP_END_MARGIN, SWEEP_END_SCALE, SWEEP_PULSE_TIME,
    ITEMS_PER_BATTLE, RARITY_WEIGHT_0, RARITY_WEIGHT_1, RARITY_WEIGHT_2, RARITY_WEIGHT_3, FIND_PATTERN_CHANCE, WORK_SPEED, SEARCH_MAIN_BONUS, BOUGH_REFUND_CHANCE,
    MASTER_VOLUME, SOUND_PITCH_JITTER, TIP_GAP, BECKON_SUMMON_STEP,
    TRADE_TAG_CHEAP, TRADE_TAG_PRICEY, GOLD_PER_VALUE, RESOURCE_SELL_FRACTION, ITEM_SELL_FRACTION, SHOP_PRICE_JITTER,
    ITEM_PRICE_R0, ITEM_PRICE_R1, ITEM_PRICE_R2, ITEM_PRICE_R3, PATTERN_PRICE_R0, PATTERN_PRICE_R1, PATTERN_PRICE_R2, PATTERN_PRICE_R3,
    DIALOGUE_TYPE_SPEED, DIALOGUE_HOP_HEIGHT, DIALOGUE_HOP_TIME, DIALOGUE_DIM_BRIGHTNESS,
    REPAIR_COST, REPAIR_TIME, SHAMAN_SHIELD_INTERVAL, SHAMAN_SHIELD_TARGETS, SHAMAN_SHIELD_RANGE, SHAMAN_SHIELD_AMOUNT,
    SHAMAN_SHIELD_DURATION, GRIM_SHAMAN_SHIELD_INTERVAL, GRIM_SHAMAN_SHIELD_AMOUNT,
    BROOD_EGG_INTERVAL, BROOD_HATCH_TIME, BROOD_HATCH_COUNT, GRIM_BROOD_EGG_INTERVAL, GRIM_BROOD_HATCH_COUNT, BROOD_EGG_MIN_DIST, BROOD_EGG_SPACING,
    HIGH_SHAMAN_PULSE_INTERVAL, HIGH_SHAMAN_RANGE, HIGH_SHAMAN_PULSE_SHIELD, HIGH_SHAMAN_SELF_SHIELD, HIGH_SHAMAN_SHIELD_DURATION, HIGH_SHAMAN_AURA_SPEED,
    ORACLE_CALL_INTERVAL, ORACLE_CALL_SHIELD, ORACLE_CALL_SHIELD_DURATION, ORACLE_CALL_SPAWNS, PYLON_HP, PYLON_ARMOR,
    REVEAL_RADIUS, REVEAL_LINGER, THROW_REVEAL, WISP_REVEAL, WALL_MIN_GAP, WALL_DRUID_CLEARANCE,
    POTION_COOLDOWN, POTION_SLOTS_BASE, HP_BETWEEN_BATTLES_PCT, POTION_RECIPES_KNOWN, SOVEREIGN_RECIPE_FIND_CHANCE,
    PHOENIX_IMMUNE_TIME, POTION_TICK_INTERVAL, ROOTGRIP_INTERVAL, BEWILDER_REPEAT,
    SLOT_FILL_ALPHA, SLOT_OUTLINE_ALPHA, SPOT_BASE_ALPHA, ENEMY_DAMAGE_NUMBERS,
  } = keyed(t.globals));
  const g = keyed(t.globals);
  ({ TIP_THOUGHT_FILL, TIP_THOUGHT_EDGE, TIP_THOUGHT_TEXT, TIP_THOUGHT_OPACITY, TIP_THOUGHT_TRAIL_OPACITY } = g);
  ({ SAVE_FORMAT } = g);
  ({ GAME_TITLE, GAME_VERSION, CREDITS_BYLINE, ITCH_FEEDBACK_LINE } = g);
  ({ DEMO_END_TITLE, DEMO_END_TEXT, DEMO_END_NEXT, DEMO_END_FEEDBACK } = g);
  ITCH_URL = g.ITCH_URL || null;
  INTRO_TRIGGER = g.INTRO_TRIGGER || null;
  POTION_RECIPES_KNOWN = String(POTION_RECIPES_KNOWN ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  BELT_SLOT_ODDS = [g.BELT_SLOT_ODDS_R0, g.BELT_SLOT_ODDS_R1, g.BELT_SLOT_ODDS_R2, g.BELT_SLOT_ODDS_R3];
  REPAIR_COST = { pits: REPAIR_COST };
  ITEM_PRICE = [ITEM_PRICE_R0, ITEM_PRICE_R1, ITEM_PRICE_R2, ITEM_PRICE_R3];
  PATTERN_PRICE = [PATTERN_PRICE_R0, PATTERN_PRICE_R1, PATTERN_PRICE_R2, PATTERN_PRICE_R3];
  SPOT_SCALE = LOCATION_RADIUS / SPOT_ART_RADIUS;
  MOTION_REDUCED = g.MOTION_REDUCED ?? false;
  MOTION = Object.fromEntries(Object.entries(g).filter(([k]) => k.startsWith('MOTION_') && k !== 'MOTION_REDUCED').map(([k, v]) => [k.slice(7), v]));

  ({
    hp: DRUID_HP, radius: DRUID_RADIUS, meleeRadius: DRUID_MELEE_RADIUS, meleeSlots: DRUID_MELEE_SLOTS,
    meleeDamage: DRUID_MELEE_DAMAGE, meleeInterval: DRUID_MELEE_INTERVAL, strikeWindupTime: STRIKE_WINDUP_TIME,
    strikeSwingTime: STRIKE_SWING_TIME, regenAmount: DRUID_REGEN_AMOUNT, regenInterval: DRUID_REGEN_INTERVAL,
  } = keyed(t.druid));
  const druidKeys = keyed(t.druid);
  DRUID_SPRITES = { base: druidKeys.sprite };
  for (const a of ['idle', 'walk', 'strike', 'beckon', 'hit', 'death']) DRUID_SPRITES[a] = druidKeys[`sprite${a[0].toUpperCase()}${a.slice(1)}`];

  RESOURCES = byId(t.resources, (r) => ({ name: r.name, singular: r.singular, plural: r.plural, order: r.order, kind: r.kind }));
  RESOURCE_ORDER = [...t.resources].sort((a, b) => a.order - b.order).map((r) => r.id);
  MATERIAL_ORDER = RESOURCE_ORDER.filter((k) => RESOURCES[k].kind === 'material');

  FEATURE_TYPES = byId(t.features, (r) => {
    const yields = {};
    for (const res of RESOURCE_ORDER) if (r[`${res}_min`] !== undefined) yields[res] = [r[`${res}_min`], r[`${res}_max`]];
    // sprite_<region> columns: region → its sprite ids (variants); a region without any is procedural.
    const sprites = {};
    for (const [col, cell] of Object.entries(r)) {
      const m = col.match(/^sprite_(.+)$/);
      if (m && spriteList(cell).length) sprites[m[1]] = spriteList(cell);
    }
    return { name: r.name, searchTime: r.searchTime, yields, mainResource: r.mainResource, sprites };
  });

  DECOR_SPRITES = byId(t.decor ?? [], (r) => {
    const sprites = {};
    for (const [col, cell] of Object.entries(r)) {
      const m = col.match(/^sprite_(.+)$/);
      if (m && spriteList(cell).length) sprites[m[1]] = spriteList(cell);
    }
    return sprites;
  });
  GROUND_TEXTURES = byId(t.groundTextures ?? [], (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== undefined && k !== 'id' && !k.startsWith('_'))));

  // Hand-drawn sprites (sprites.js): the anchor defaults to the frame's bottom centre.
  SPRITES = byId(t.sprites, (r) => ({ file: r.file, frames: r.frames, frameW: r.frameW, frameH: r.frameH, scale: r.scale ?? 1,
    anchorX: r.anchorX ?? r.frameW / 2, anchorY: r.anchorY ?? r.frameH,
    frameAnchorX: r.frameAnchorX !== undefined ? String(r.frameAnchorX).split(/[\s,]+/).filter(Boolean).map(Number) : null, stride: r.stride ?? null, fps: r.fps ?? null, pingpong: r.loop === 'pingpong', facing: r.facing === 'left' ? -1 : 1,
    pivotX: r.pivotX ?? null, pivotY: r.pivotY ?? null, motion: r.motion ?? null }));
  ART = byId(t.art ?? [], (r) => {
    const a = { sprite: r.sprite ?? null, tint: r.tint ?? null, sprites: {}, tints: {} };
    for (const [col, cell] of Object.entries(r)) {
      const m = col.match(/^(sprite|tint)_(.+)$/);
      if (m && cell !== undefined) a[`${m[1]}s`][m[2]] = cell;
    }
    return a;
  });

  // Variant rows (M2l §1.1): every blank cell takes the baseType row's value.
  const enemyRows = byId(t.enemies, (r) => r);
  ENEMY_TYPES = byId(t.enemies.map((r) => (r.baseType ? { ...enemyRows[r.baseType], ...r } : r)), (r) => {
    // radius: its drawn size (feet, shadow, stand-off from the Druid); blank with a sprite: half the sprite's frame width.
    const radius = r.radius ?? (SPRITES[r.sprite] ? SPRITES[r.sprite].frameW / 2 : undefined);
    const e = { baseType: r.baseType ?? r.id, variant: r.variant ?? null, name: r.name, plural: r.plural, hp: r.hp, speed: r.speed, radius, damage: r.damage, attackInterval: r.attackInterval, meleeSlotsUsed: r.meleeSlots, hitHeight: r.hitHeight };
    opt(e, 'collisionRadius', r.collisionRadius);
    opt(e, 'windupTime', r.windup);
    for (const k of ['flying', 'flyHeight', 'burstStagger', 'dropSpacing', 'keepSide', 'sideWander', 'boss', 'stepSoundInterval']) opt(e, k, r[k]);
    // M3b §1–§3: its role, whether it rises again (rising dead), its region (blank: every region) and
    // a boss's arrival banner.
    e.role = r.role;
    e.rises = r.rises ?? false;
    e.region = r.region ?? null;
    opt(e, 'banner', r.banner);
    // Traits (M2l §1.3) and look; absent = none / ×1.
    for (const k of ['slowResist', 'armor', 'splashRatio', 'splashRadius', 'lifesteal', 'drawScale', 'soundPitch']) opt(e, k, r[k]);
    // Venom (venomSystem.js): its bite poisons the Druid for venomDps per second over venomDuration s.
    for (const k of ['venomDps', 'venomDuration']) opt(e, k, r[k]);
    // A hand-drawn sprite (sprites.js, render/sprites.js); absent = its procedural drawing.
    opt(e, 'sprite', r.sprite);
    // M6b §2.1, §4.2: whether it can damage turrets, a ranged enemy's range, camouflage (M6c).
    e.attacksTurrets = r.attacksTurrets ?? false;
    opt(e, 'attackRange', r.attackRange);
    e.camouflage = r.camouflage ?? false;
    e.stationary = r.stationary ?? false; // M6b §5.1
    e.drops = t.drops.filter((d) => d.enemy === r.id).map((d) => ({ resource: d.resource, chance: d.chance, min: d.min, max: d.max }));
    return e;
  });

  TURRET_TYPES = {};
  // M3c §4.1: a variant row (baseType) takes every blank cell from its base type's row at the same level.
  const turretRow = (id, level) => t.turrets.find((x) => x.turret === id && x.level === level);
  for (const row of t.turrets) {
    const r = row.baseType ? { ...turretRow(row.baseType, row.level), ...row } : row;
    const type = (TURRET_TYPES[r.turret] ??= { name: r.name, attack: r.attack, range: r.range, projectileSpeed: r.projectileSpeed, muzzleHeight: r.muzzleHeight, baseType: row.baseType ?? r.turret, region: row.region ?? null, minRegionOrder: r.minRegionOrder ?? null, levels: [] });
    const level = { damage: r.damage, fireInterval: r.fireInterval, range: r.range, cost: cost(r), time: r.time, name: r.levelName ?? null, targets: r.targets ?? 1, hp: r.hp };
    level.art = { sprite: r.sprite ?? null, head: r.head ?? null, tint: r.tint ?? null, parts: spriteList(r.parts) }; // its hand-drawn look (render/turretSprites.js)
    // M6d §2.6: the Scale Bulwark's wall: its HP, regrow delay and thorns, and the reach of its placement.
    if (r.attack === 'wall') { level.wall = { hp: r.wallHp, regrow: r.wallRegrow, thornsRatio: r.thornsRatio ?? 0 }; level.reach = r.reach; }
    if (r.attack === 'cloud') level.cloud = { radius: r.cloudRadius, duration: r.cloudDuration, tickInterval: r.cloudTick, tickDamage: r.cloudTickDamage };
    if (r.corrodeMult !== undefined) level.cloud.corrode = { mult: r.corrodeMult, linger: r.corrodeLinger }; // M2m §2.4: Corrosion
    // M2o §3.1: the Cinderjaw's cone (total angle, degrees) and the burn it sets; spreadRadius: Wildfire.
    if (r.attack === 'cone') level.cone = { angle: r.coneAngle, burn: { duration: r.burnDuration, tickInterval: r.burnTick, tickDamage: r.burnTickDamage, spreadRadius: r.spreadRadius ?? 0 } };
    type.levels.push(level);
  }
  TURRET_RANGE = TURRET_TYPES.sprinkler.range;

  SUMMON_TYPES = byId(t.summons, (r) => ({ ...r, cost: cost(r) }));
  SUMMON_KEYS = byId(t.summons, (r) => r.key);
  const v = SUMMON_TYPES.vulture;
  VULTURE_COST = v.cost; VULTURE_HP = v.hp; VULTURE_DAMAGE = v.damage; VULTURE_ATTACK_INTERVAL = v.attackInterval;
  VULTURE_DURATION = v.duration; MAX_VULTURES = v.max; VULTURE_SPEED = v.speed; VULTURE_RADIUS = v.radius;
  VULTURE_MELEE_RANGE = v.meleeRange; VULTURE_BLOCK_RADIUS = v.blockRadius;
  const s = SUMMON_TYPES.squirrel;
  SQUIRREL_COST = s.cost; SQUIRREL_HP = s.hp; SQUIRREL_DURATION = s.duration; SQUIRREL_SPEED = s.speed; MAX_SQUIRRELS = s.max;
  SQUIRREL_RADIUS = s.radius; SQUIRREL_PICKUP_RANGE = s.pickupRange; SQUIRREL_BLOCKS_WOLVES = s.blocks ?? false;
  SQUIRREL_DAMAGE = s.damage; SQUIRREL_ATTACK_INTERVAL = s.attackInterval; SQUIRREL_BLOCK_RADIUS = s.blockRadius;
  const d = SUMMON_TYPES.double;
  BOUGH_DOUBLE_COST = d.cost; MAX_BOUGH_DOUBLES = d.max; DOUBLE_WISP_TIME = d.wispTime;
  const w = SUMMON_TYPES.slowWisp;
  WISP_COST = w.cost; WISP_SPEED = w.speed; MAX_WISPS = w.max; WISP_RADIUS = w.radius;
  WISP_BURST_RADIUS = w.burstRadius; WISP_SLOW_MULT = w.slowMult; WISP_SLOW_DURATION = w.slowDuration;

  ITEMS = byId(t.items, (r) => {
    const effects = [];
    for (let n = 1; r[`effect${n}_stat`] !== undefined || r[`effect${n + 1}_stat`] !== undefined; n++) {
      if (r[`effect${n}_stat`] !== undefined) effects.push({ stat: r[`effect${n}_stat`], op: r[`effect${n}_op`], value: r[`effect${n}_value`] });
    }
    return { slot: r.slot, rarity: r.rarity, crafted: r.crafted ?? false, price: r.price, name: r.name, phrase: r.phrase, description: r.description, effects, colors: [r.iconColor, r.iconAccent], mark: r.iconMark };
  });
  STATS = byId(t.stats, (r) => r.description, 'stat');
  RECIPES = byId(t.recipes, (r) => ({ cost: cost(r), patternWeight: r.patternWeight, patternPrice: r.patternPrice }), 'item');

  REGIONS = byId(t.regions, (r) => ({
    name: r.name, order: r.order, deathLossPct: r.deathLossPct, traders: r.traders, tinkers: r.tinkers, tinkerMinRow: r.tinkerMinRow,
    risingDead: r.risingDead ?? false, sinkingDrops: r.sinkingDrops ?? false, mireGround: r.mireGround ?? false,
    hiddenSpots: r.hiddenSpots ?? false, camouflage: r.camouflage ?? false, hiddenShareNear: r.hiddenShareNear ?? 0, hiddenShareFar: r.hiddenShareFar ?? 0, // M6c
    introTitle: r.introTitle ?? r.name, introText: r.introText ?? '', finalLine: r.finalLine ?? null,
  }));
  REGION_ORDER = [...t.regions].sort((a, b) => a.order - b.order).map((r) => r.id);

  const featureIds = Object.keys(FEATURE_TYPES);
  VILLAGES = byId(t.levels.filter(isVillageRow), (r) => ({ name: r.name, description: r.description, region: r.region, row: r.row, trader: r.trader }));
  LEVELS = byId(t.levels.filter((r) => !isVillageRow(r)), (r) => {
    // M4a §1.3: the level's ground (lanes, Druid, sectors, candidates, decoration, mire, palette…)
    // from its map file; the numbers about play from the levels tab.
    const level = { ...levelFromMap(maps[r.id]), name: r.name, description: r.description, region: r.region, row: r.row, nodeType: r.nodeType, stepBudget: r.stepBudget };
    level.background = backgrounds[r.id] ?? null;
    for (const k of ['enemyHpMult', 'stuckTime', 'hiddenShareNear', 'hiddenShareFar']) opt(level, k, r[k]); // M6c §1.1: blank = the region's share
    level.featureMix = Object.fromEntries(featureIds.map((f) => [f, r[`mix_${f}`] ?? 0]));
    level.zoneQuotas = { near: { turret: ZONE_NEAR_TURRET, feature: ZONE_NEAR_FEATURE }, far: { turret: ZONE_FAR_TURRET, feature: ZONE_FAR_FEATURE } };
    level.waves = t.waves.filter((w) => w.level === r.id).map((w) => {
      // M3b §1: each spawn is its region's enemy for the role (a wolf in Hag's Causeway is a Drowned Thrall).
      const wave = { gapAfter: w.gapAfter, spawns: t.spawns.filter((sp) => sp.level === r.id && sp.wave === w.wave).map((sp) => ({ t: sp.t, lane: sp.lane, type: regionalEnemy(sp.type, r.region), count: sp.count })) };
      return opt(wave, 'tolls', w.tolls);
    });
    return level;
  });
  // Map nodes (M3a §1.2): one per level, with its name, type and region (and its row, M2g §1:
  // mapGen.js reads it there).
  MAP_NODES = [
    ...Object.entries(LEVELS).map(([id, l]) => ({ id, levelId: id, name: l.name, type: l.nodeType, region: l.region, row: l.row })),
    ...Object.entries(VILLAGES).map(([id, v]) => ({ id, levelId: null, name: v.name, type: 'village', region: v.region, row: v.row })),
  ];

  SOUNDS = byId(t.sounds, (r) => ({ volume: r.volume, pitch: r.pitch, minGap: r.minGap, maxVoices: r.maxVoices, enabled: r.enabled }));

  // regions (M3c §1): where traders stock it; null = everywhere. minRegionOrder (M6d §1.1): stocked only
  // in regions of that order or later; null = any.
  TRADE = byId(t.trade, (r) => ({ baseValue: r.baseValue, stockMin: r.stockMin, stockMax: r.stockMax, regions: r.regions ? r.regions.split(',').map((x) => x.trim()) : null, minRegionOrder: r.minRegionOrder ?? null }), 'resource');
  TRADER_TEXT = Object.fromEntries(TRADER_LINE_KINDS.map((kind) => [kind, t.traders.filter((r) => r.kind === kind).map((r) => ({ trader: r.trader ?? null, text: r.text }))]));
  TRADER_PROFILES = byId(t.traderProfiles, (r) => {
    const tables = {};
    for (const x of t.traderTables.filter((x) => x.trader === r.id)) (tables[x.table] ??= []).push({ value: x.value, weight: x.weight });
    const stock = Object.fromEntries(t.traderStock.filter((x) => x.trader === r.id)
      .map((x) => [x.resource, { stockMin: x.stockMin, stockMax: x.stockMax, priceMin: x.priceMin, priceMax: x.priceMax }]));
    return {
      name: r.name ?? '', regions: r.regions ? r.regions.split(',').map((x) => x.trim()) : null,
      itemPriceMult: r.itemPriceMult, patternPriceMult: r.patternPriceMult, itemBuyMult: r.itemBuyMult, tables, stock,
    };
  });
  PLACE_PALETTE = Object.fromEntries(PLACE_PALETTES.map((id) => [id, unflatten(t.palettes.find((p) => p.level === id) ?? {}, ['level', '_row'])]));
  POTIONS = {};
  for (const r of t.potions) {
    const key = potionKey(r.id, r.tier);
    POTIONS[key] = { key, id: r.id, potion: r.potion, tier: r.tier, rank: r.rank, category: r.category, use: r.use, amount: r.amount, unit: r.unit ?? '', duration: r.duration, radius: r.radius, price: r.price, cost: cost(r), patternWeight: r.patternWeight ?? 0, patternPrice: r.patternPrice };
  }
  POTION_IDS = [...new Set(t.potions.map((r) => r.id))];
  DEBUG_LOADOUTS = {};
  for (const r of t.debugLoadouts) (DEBUG_LOADOUTS[r.region] ??= {})[r.resource] = r.amount;
}

// Potions §1: a potion-tier's key, the unit of inventory, belt slots and stock.
export function potionKey(id, tier) {
  return `${id}:${tier}`;
}

// M3b §1: the enemy a region uses in the place of `type`: the type itself if it belongs to that
// region (or to every region, like the Stirge), else that region's enemy with the same role and
// variant (a Grim Wolf in Hag's Causeway is a Grim Drowned Thrall). The type itself if there is none.
export function regionalEnemy(type, regionId) {
  const t = ENEMY_TYPES[type];
  if (!t || !t.region || t.region === regionId) return type;
  return Object.keys(ENEMY_TYPES).find((id) => {
    const o = ENEMY_TYPES[id];
    return o.region === regionId && o.role === t.role && o.variant === t.variant;
  }) ?? type;
}


// A palette row's flattened columns ("treeDark_canopy_0") back into nested objects and arrays.
function unflatten(row, skip) {
  const out = {};
  for (const [col, value] of Object.entries(row)) {
    if (skip.includes(col)) continue;
    const path = col.split('_');
    let node = out;
    path.forEach((part, i) => {
      if (i === path.length - 1) { node[part] = value; return; }
      node[part] ??= /^\d+$/.test(path[i + 1]) ? [] : {};
      node = node[part];
    });
  }
  return out;
}
