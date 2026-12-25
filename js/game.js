// Game state, phase transitions and restart (spec §6).

import { updateRanged, updateSpears } from './systems/rangedSystem.js';
import { updateShamans } from './systems/shamanSystem.js';
import { updateValeBosses } from './systems/valeBossSystem.js';
import { updateOracle, createPylons } from './systems/oracleSystem.js';
import { createHiddenSpots, revealNear, clearFerns } from './systems/hiddenSpotSystem.js';
import { updateCamouflage } from './systems/camouflageSystem.js';
import { updateWalls } from './systems/wallSystem.js';
import * as C from './config.js';
import { createRng, makeRandomSeed } from './rng.js';
import { buildWavePlans, updateSpawning, queueDebugEnemy } from './systems/spawnSystem.js';
import { startWaves, updateWaveClock, checkWaveCleared } from './systems/waveSystem.js';
import { updateEnemyMovement } from './systems/movementSystem.js';
import { updateMelee, updateWindupAttacks, killEnemy, updateTurrets, updateProjectiles } from './systems/combatSystem.js';
import { updateVenom, clearVenom } from './systems/venomSystem.js';
import { startQueuedEffects, endPotionEffects } from './systems/potionSystem.js';
import { fitsCorridor } from './entities/enemy.js';
import { corridorWidth, levelTotals } from './levelSettings.js';
import { createIdleAction, updateAction, enforceActionAllowed } from './systems/actionSystem.js';
import { createFeatures } from './entities/searchableFeature.js';
import { generateLayout } from './layout.js';
import { emptyDropStats, updateDrops } from './systems/dropSystem.js';
import { emptyResources, add, MATERIAL_KEYS } from './resources.js';
import { updateEffects, addResourceFloaters } from './effects.js';
import { updateVultures, updateBlocking, expireVultures } from './systems/vultureSystem.js';
import { updateSquirrels, updateSquirrelStrikes, expireSquirrels } from './systems/squirrelSystem.js';
import { updateWisps } from './systems/wispSystem.js';
import { updateStatuses } from './systems/statusSystem.js';
import { updateBurns } from './systems/burnSystem.js';
import { updateBodies } from './systems/riseSystem.js';
import { updateBogKing } from './systems/bogKingSystem.js';
import { isStepMode } from './systems/stepSystem.js';
import { GameState, PrepMode, ActionState } from './states.js';
import { sceneFor } from './scene.js';
import { updatePotions } from './systems/potionSystem.js';
import { createRun, mapNode, nodeState, encounterSeed, recordVictory, isRunComplete, isRegionComplete, startingDruidHp, currentDruidHp, randomUnownedItem, addItem, enterRegion, nextRegionId, regionStartNode, deathLoss, applyDeathLoss, runStats } from './run.js';
import { resolveStats } from './stats.js';
import { events } from './events.js';
import { updateDruidMelee } from './systems/druidMeleeSystem.js';
import { updateClouds } from './systems/cloudSystem.js';
import { updateDoubles } from './systems/doubleSystem.js';
import { startSweep, updateSweep, finishSweep } from './systems/sweepSystem.js';
import { updateVisit, enterTrader, isTraderNode } from './visit.js';
import { updateTinker, enterTinker, isTinkerNode } from './tinker.js';
import { updateVillage, enterVillage, isVillageNode } from './village.js';
import { learnPattern, randomUnknownPattern, randomUnknownSovereignRecipe, patternName } from './patterns.js';

export { GameState };

// Allowed transitions (M2a §2.1). Restart (→ PREP) is allowed from any encounter state, since the
// debug R key can restart mid-encounter; a new run (→ MAP) from any state (Start again, Shift+R).
const TRANSITIONS = {
  [GameState.START]: [GameState.MAP, GameState.PREP, GameState.CROSSING], // PREP: a direct start without the map (tests, debug); CROSSING: Continue a run saved after a region's boss
  [GameState.MAP]: [GameState.PREP, GameState.MAP, GameState.TRADER, GameState.TINKER, GameState.VILLAGE, GameState.START],
  [GameState.TRADER]: [GameState.MAP], // M2n §4.1
  [GameState.TINKER]: [GameState.MAP], // M2p §4.2
  [GameState.VILLAGE]: [GameState.MAP], // M6a §2.3
  [GameState.CROSSING]: [GameState.MAP, GameState.START], // M3a §3: Enter the next region
  [GameState.PREP]: [GameState.COMBAT, GameState.PREP, GameState.MAP, GameState.START],
  [GameState.COMBAT]: [GameState.ENDING, GameState.PREP, GameState.MAP, GameState.START],
  [GameState.ENDING]: [GameState.VICTORY, GameState.DEFEAT, GameState.PREP, GameState.MAP, GameState.START],
  [GameState.VICTORY]: [GameState.MAP, GameState.PREP, GameState.CROSSING, GameState.DEMO_END, GameState.START],
  [GameState.DEMO_END]: [GameState.START], // H7: Back to the menu
  [GameState.DEFEAT]: [GameState.MAP, GameState.PREP, GameState.START],
}; // START (the title and menu, js/frontEnd.js): Return to menu from the map, a stage or a run's end

// Druid melee slots: DRUID_MELEE_SLOTS evenly spaced on the melee ring around home (§12.5).
function createMeleeSlots(home) {
  const slots = [];
  for (let i = 0; i < C.DRUID_MELEE_SLOTS; i++) {
    const angle = (i / C.DRUID_MELEE_SLOTS) * Math.PI * 2;
    slots.push({
      index: i,
      angle,
      x: home.x + Math.cos(angle) * C.DRUID_MELEE_RADIUS,
      y: home.y + Math.sin(angle) * C.DRUID_MELEE_RADIUS,
      enemyId: null, // enemy holding this slot (a Bear holds two adjacent slots, M1e §3.5)
      reservedBy: null, // a waiting enemy needing several slots that has reserved this one (movementSystem.js)
    });
  }
  return slots;
}

// levelId: a LEVELS key (M2a §5.1). game.scene is that level's static scene from scene.js (its
// lanes, candidates and decoration never change between encounters); game.scene.level its data.
export function createGame(levelId) {
  const scene = sceneFor(levelId);
  return {
    state: GameState.START,
    prepMode: C.PREP_MODE, // PrepMode; kept across restarts, toggled by debug M (M1b §2)
    run: null,             // M2a §2.2: the run (map progress, inventory), kept apart from the encounter state
    mapMessage: null,      // M2p §3.3: { text, age } shown on the map, e.g. "Pattern learned: …"
    deathLoss: null,       // M3a §4: what the last death took ({ resources, kept, items }), shown on its Defeat overlay; null if it ended the run
    mapAmbience: { at: C.MAP_AMBIENCE_GAPS[0], count: 0 }, // M3a §6: s on the map until the next quiet ambience sound
    encounterStart: null,  // how the current encounter started { levelId, seed, resources, druidHp } (debug R)
    stats: resolveStats(null, scene.level), // M2e §2.2: effective stats, resolved again when each battle starts
    levelId,
    scene,
    lanes: scene.lanes,
    seed: null,
    rng: null,
    prepRemaining: 0,  // s, counts down during timed PREP
    stepsRemaining: 0, // step-mode PREP budget (M1b §4)
    druidPos: scene.level.druidPos, // where the Druid logically stands; only leaves home in step-mode Prep
    trail: [],             // step-mode Prep: committed legs, each the list of its footprints (M1h §1)
    moveHistory: [],       // step-mode Prep: per-move snapshots for the debug undo (M1b §8)
    combatTime: 0,     // s, counts up during COMBAT
    pendingResult: null, // ENDING (M1e §1): VICTORY or DEFEAT, shown when endRemaining reaches 0
    endRemaining: 0,      // s of END_DELAY left during ENDING
    endElapsed: 0,        // s spent in ENDING; extends the animation clock so effects finish (see animationTime)
    druidHp: 0,
    druidLastHitTime: -Infinity, // combat time of the last bite (hit flash)
    druidMeleeTimer: 0,   // M1e §2: s counted while the Druid is idle in Combat; strikes at DRUID_MELEE_INTERVAL
    druidWasBusy: false,  // the Druid was upgrading / placing last step; the timer restarts when that ends
    druidMeleeTargetId: null, // enemy the next strike would hit (debug overlay)
    swipes: [],           // Druid strike swoosh arcs { x1, y1, x2, y2, age } (visual only)
    sparks: [],           // Druid strike impact sparks { x, y, age } (visual only)
    druidStrike: null,    // strike in progress (M1f §4): { elapsed, targetId, dirX, dirY, fromReady, impactAt }
    resources: emptyResources(),
    visit: null,       // M2n §4: the Trader visit in progress (visit.js), in the TRADER state only
    tinker: null,      // M2p §4: the Tinker's Rest visit in progress (tinker.js), in the TINKER state only (and VILLAGE, its Craft tab)
    village: null,     // M6a §2.3: the village visit in progress (village.js), in the VILLAGE state only (with visit and tinker for its tabs)
    layout: null,      // this run's layout (M1c §3): slots, features, candidate roles, fairness stats
    slots: [],         // this run's turret slot positions { x, y, candidate, lanes }
    features: [],
    turrets: [],
    projectiles: [],
    clouds: [],        // Toader poison clouds (M1f §6.4)
    damageStats: {},   // damage dealt this encounter by source, e.g. "sprinkler:impact", "toader:cloud" (M1f §7)
    vultures: [],
    squirrels: [],                // Squirrel summons (M1d §2)
    wisps: [],                    // Slow Wisps in flight (M2k §3)
    wispBursts: [],               // their bursts fading out { x, y, age, seed } (visual only)
    doubles: [],                  // Bough Doubles at work (M1i §2), each with its job
    doubleFades: [],              // Doubles fading out after a job { x, y, facing, age } (visual only)
    chips: [],                    // wood chips from crafting swings { x, y, vx, vy, age } (visual only)
    doubleStats: emptyDoubleStats(), // this encounter's Bough figures and Double jobs (M1i §4)
    drops: [],                   // wolf drop items on the field (M1d §1): { id, resource, x, y, lane }
    dropStats: emptyDropStats(), // this encounter's dropped / collected units per resource
    dropMult: 1,                 // debug X: drop chance multiplier; kept across restarts
    action: createIdleAction(),  // Druid action state machine (§7)
    floatingTexts: [],
    floaters: [],                // resource gain floaters (M2d §1)
    sweep: null,                 // field sweep in progress on Victory (M2d §2), see sweepSystem.js
    lastSweep: null,             // what the last Victory's sweep gathered (debug panel); kept across encounters
    hudPulses: {},               // resource → endElapsed when a swept item landed on its counter
    nextEntityId: 1,
    enemies: [],       // all living enemies, every type (M1e §3.4)
    bodies: [],        // M3b §3: bodies waiting to rise
    ashes: [],         // M3b §3.1: risers burnt to ash (visual only)
    bossEntrances: [], // M3b §5.3
    submerged: [],     // M3b §5.2
    pylons: [],        // M6b §6
    meleeSlots: createMeleeSlots(scene.level.druidPos),
    spawnQueues: [],   // the current wave's spawns per lane (M2i §2)
    wavePlans: [],     // every wave's spawns per lane, lanes resolved at encounter start
    wave: null,        // M2i §3: wave sub-state in Combat (see waveSystem.js); null before Combat
    waveTime: 0,       // s since the current wave began
    enemyCounts: emptyEnemyCounts(), // per type: { spawned, alive, killed }
  };
}

export function setState(game, next) {
  if (!TRANSITIONS[game.state].includes(next)) {
    console.error(`Invalid game state transition ${game.state} → ${next}`);
    return false;
  }
  game.state = next;
  return true;
}

// A map node (MAP → PREP) or a restart (any encounter state → PREP). seed: the encounter's seed
// (a node's is derived from the run seed, M2a §2.2); without one, a new seed is drawn (unless
// DEBUG_SEED is set). The layout is generated from it before anything else uses the RNG (M1c §3).
// newSeed: always draw a new seed, even with DEBUG_SEED (debug key L, §6.1). levelId: switch to
// that level first; otherwise the current level. resources: start Prep with these instead of
// none. druidHp: start with this HP instead of full (the run's, Potions §6).
export function startEncounter(game, { newSeed = false, levelId = null, resources = null, seed = null, druidHp = null } = {}) {
  if (levelId && levelId !== game.levelId) {
    game.levelId = levelId;
    game.scene = sceneFor(levelId);
    game.lanes = game.scene.lanes;
  }
  const level = game.scene.level;
  // M2e §2.2: effective stats from the run's equipment, fixed for this battle.
  game.stats = resolveStats(game.run?.equipped, level);
  game.seed = seed ?? (newSeed ? makeRandomSeed() : (C.DEBUG_SEED ?? makeRandomSeed()));
  game.rng = createRng(game.seed);
  game.layout = generateLayout(game.rng, game.scene);
  game.slots = game.layout.slots;
  game.prepRemaining = C.PREP_DURATION;
  game.stepsRemaining = game.stats['steps.budget'];
  game.druidPos = level.druidPos;
  game.trail = [];
  game.moveHistory = [];
  game.combatTime = 0;
  game.pendingResult = null;
  game.endRemaining = 0;
  game.endElapsed = 0;
  game.druidHp = druidHp ?? game.stats['druid.maxHp'];
  game.regenTimer = 0; // M2e: s towards the next regen tick (Sap Pendant)
  game.druidLastHitTime = -Infinity;
  game.druidVenom = null; // venomSystem.js: { until, nextTick, dps, duration } while poisoned
  game.potionCooldown = 0; // Potions §4.1: s left of the shared cooldown (Combat time)
  game.potionEffects = {}; // Potions §5: timed effects (potionSystem.js)
  game.foresightSteps = 0; // Potions §5: Foresight's extra steps this Prep
  game.phoenixUsed = false; // Potions §5: one Phoenix save per battle
  game.druidImmuneUntil = -Infinity; // combat time the Phoenix save's immunity ends
  game.phoenixBursts = []; // { x, y, age } a Phoenix save's burst of flame (visual only)
  game.auraPulses = [];    // { x, y, radius, color, age } a Rootgrip pulse spreading out (visual only)
  game.flasks = [];        // Potions §4.4: thrown flasks in flight (potionSystem.js)
  game.potionFields = [];  // Potions §5: what broken flasks leave on the ground (potionSystem.js)
  game.druidMeleeTimer = 0;
  game.druidWasBusy = false;
  game.druidMeleeTargetId = null;
  game.swipes = [];
  game.sparks = [];
  game.druidStrike = null;
  game.resources = resources ? { ...emptyResources(), ...resources } : emptyResources();
  game.features = createFeatures(game.layout);
  game.hiddenSpots = createHiddenSpots(game); // M6c §1.1: rolled right after the layout, from the same RNG
  game.hiddenFind = hideFind(game); // M2p §3.1 (was M2e §3.1): chosen from the encounter's seed, after its layout
  game.itemMessage = null;          // M2e §3.2: { slot, pattern, age } of the "You found a …!" message (pattern: M2p §3.2)
  game.turrets = [];
  game.projectiles = [];
  game.clouds = [];
  game.damageStats = {};
  game.vultures = [];
  game.squirrels = [];
  game.wisps = [];
  game.wispBursts = [];
  game.doubles = [];
  game.doubleFades = [];
  game.deathFades = [];  // { enemy (as it died), age }: a killed enemy drawn from a sprite sinks and dissolves away (render/motion.js, visual only)
  game.chips = [];
  game.doubleStats = emptyDoubleStats();
  game.drops = [];
  game.dropStats = emptyDropStats();
  game.action = createIdleAction();
  game.floatingTexts = [];
  game.floaters = [];
  game.sweep = null;
  game.hudPulses = {};
  game.bossAnnouncement = null; // M2c §2.6: { text, age } of the arrival banner
  game.lanePulses = [];         // M2c §2.6: { laneId, age }, a boss's lane entrance pulsing red
  game.dustRings = [];          // M2c §2.5: { x, y, age, radius } at each Ogre blow
  game.armorSparks = [];        // M2l §2.2: { x, y, age } where armor reduced a hit (visual only)
  game.coneBursts = [];         // M2o §4.2: Cinderjaw breaths { x, y, aim, half, range, level, age } (visual only)
  game.emberJumps = [];         // M2o §4.2: Wildfire embers { from, toId, to, age } (visual only)
  game.healSparkles = [];       // M2l §2.2: { enemyId, age } when a bite healed its biter (visual only)
  game.traitStats = { armorBlocked: 0, splashDamage: 0, lifestealHealed: 0, twinShotDamage: 0, corrosionExtra: 0, wildfireSpreads: 0, rises: 0, burnedToAsh: 0, shieldAbsorbed: 0 }; // M2l §4, M2m §3, M2o §5, M3b §6, M6b §3: this battle's figures
  game.shake = null;            // M2c §2.5: { age } of the screen shake after a blow (drawing only)
  game.nextEntityId = 1;
  game.enemies = [];
  game.bodies = [];  // M3b §3: bodies waiting to rise (riseSystem.js)
  game.ashes = [];   // M3b §3.1: risers burnt to ash (visual only)
  game.bossEntrances = []; // M3b §5.3: a Bog King about to rise from his lane's entrance
  game.submerged = [];     // M3b §5.2: a Bog King under the bog
  game.spears = [];        // M6b §4.2: Lizard Hunters' spears in flight
  game.wrecks = [];        // M6b §2.2: { slotIndex, x, y, type, seed } turrets collapsed on their slots
  game.debris = [];        // M6b §2.2: { x, y, seed, age } a collapse's flying pieces (visual only)
  game.shieldShatters = []; // M6b §3: { x, y, r, seed, age } a shield breaking (visual only)
  game.turretsWrecked = 0;  // M6b: this battle's figure (debug panel)
  game.eggHatches = [];     // M6b §5.1: { x, y, seed, grim, age } a sac splitting open (visual only)
  game.relicPulses = [];    // M6b §5.3: { x, y, age } the High-Shaman's expanding ring (visual only)
  game.pylons = createPylons(game); // M6b §6: the Iron Oracle's relic pylons, from the map file
  game.pylonHumTimer = 0;
  game.ironCalls = [];      // M6b §6: { x, y, age } an Iron Call's cold ring (visual only)
  game.pylonBreaks = [];    // M6b §6: { x, y, size, seed, age } a pylon's crack of light (visual only)
  game.linkSnaps = [];      // M6b §6: { x1, y1, x2, y2, age } a snapped link (visual only)
  game.wallCrumbles = [];   // M6d §2.5: { x, y, tx, ty, half, seed, age } a broken wall's scale pieces (visual only)
  game.thornPricks = [];    // M6d §2.6: { x, y, age } thorns pricking a wall's attacker (visual only)
  game.meleeSlots = createMeleeSlots(level.druidPos);
  game.wavePlans = buildWavePlans(level, game.lanes, game.rng);
  game.spawnQueues = [];
  game.wave = null;
  game.waveTime = 0;
  game.tolls = []; // M2f §4.10: this wave's bell tolls still to ring (s, wave time)
  game.enemyCounts = emptyEnemyCounts();
  setState(game, GameState.PREP);
  revealNear(game); // M6c §1.3: the ferns around where the Druid starts
  events.emit('prepStart', { run: game.run, levelId: game.levelId }); // M5a §2.1: its dialogue shows before anything else
}

// Prep timer reaching 0, Start Combat / Start Battle button, or debug N.
export function startCombat(game) {
  if (game.state !== GameState.PREP) return;
  game.prepRemaining = 0;
  game.druidPos = game.scene.level.druidPos; // step mode: the Druid snaps home and the trail is cleared (M1b §5.6)
  game.trail = [];
  game.moveHistory = [];
  game.druidMeleeTimer = 0; // M1e §2.2: the melee timer starts from zero when Combat begins
  game.druidStrike = null;
  game.druidWasBusy = false;
  clearFerns(game); // M6c §1.4: every fern clump clears
  setState(game, GameState.COMBAT);
  startQueuedEffects(game); // Potions §4.2: effects drunk in Prep start their timers now
  startWaves(game); // M2i §3: the countdown to wave 1
  enforceActionAllowed(game); // a search, build or travel in progress is cancelled (§9.3)
  events.emit('combatStarted', { run: game.run, levelId: game.levelId }); // G4: the tutorial tips
}

// Debug key M (M1b §2): switch Prep mode. The caller restarts the encounter.
export function togglePrepMode(game) {
  game.prepMode = isStepMode(game) ? PrepMode.TIMED : PrepMode.STEPS;
}

// M1e §1: Combat → ENDING. Gameplay stops at once: pebbles in flight are removed and summon
// placement is cancelled (an upgrade in progress just freezes). The result shows after END_DELAY.
export function beginEnding(game, result) {
  if (game.state !== GameState.COMBAT) return;
  setState(game, GameState.ENDING);
  game.pendingResult = result;
  clearVenom(game); // venom ends with the fight
  endPotionEffects(game); // Potions §5: and so do all potion effects
  game.endRemaining = C.END_DELAY;
  game.endElapsed = 0;
  game.projectiles = [];
  if (game.action.state === ActionState.SUMMON_PLACEMENT) game.action = createIdleAction();
  if (game.action.state === ActionState.BECKONING) game.action = createIdleAction(); // A7: a summon still coming never appears (not refunded)
  if (result === GameState.VICTORY) startSweep(game); // M2d §2: the field's drops fly to the HUD
}

// ENDING → VICTORY / DEFEAT once END_DELAY has passed.
// On Victory the node is won and the resources carry over (M2a §3); winning a node with no
// `next` completes the run.
function finishEnding(game) {
  setState(game, game.pendingResult);
  game.clouds = []; // M1f §6.4: clouds clear when Combat ends (they froze during ENDING)
  game.action = createIdleAction();
  if (game.run) { // H7: the run summary's tallies
    const stats = runStats(game.run);
    stats.enemiesDefeated += enemyTotals(game).killed;
    if (game.state === GameState.VICTORY) {
      stats.stagesWon++;
      if (game.scene.level.nodeType === 'boss') stats.bossesBeaten++;
    }
  }
  if (game.state === GameState.VICTORY) {
    finishSweep(game); // every swept item counted before the carry-over is saved (M2d §2.1)
    // M2e §3.3: a found item joins the run only now, on Victory. M2p §3.3: a found pattern is
    // learned now (permanently), and named on the map afterwards.
    const h = game.hiddenFind;
    const itemJoined = h?.found && h.kind === 'item' && addItem(game.run, h.itemId);
    if (itemJoined) runStats(game.run).itemsGained++;
    if (h?.found && h.kind === 'pattern' && learnPattern(h.itemId)) {
      game.mapMessage = { text: `Pattern learned: ${patternName(h.itemId)}`, age: 0 };
    }
    recordVictory(game.run, game.resources, game.druidHp);
    if (isRunComplete(game.run)) events.emit('runComplete', {});
    // M5a §2.1: dialogue events; battleWon's shows before the Victory overlay, the item's on the map.
    events.emit('battleWon', { run: game.run, levelId: game.levelId });
    if (itemJoined) events.emit('itemAcquired', { run: game.run, levelId: game.levelId, itemId: h.itemId });
  }
  if (game.state === GameState.DEFEAT) events.emit('death', { run: game.run, levelId: game.levelId }); // M5a §2.1: before the Defeat overlay
  // M3a §4: a death where deathLossPct < 1 takes its share now (listed on the Defeat overlay); the
  // run goes on from the region's start (Return) unless the player abandons it.
  game.deathLoss = null;
  if (game.state === GameState.DEFEAT && game.run) {
    game.deathLoss = deathLoss(game.run);
    if (game.deathLoss) applyDeathLoss(game.run, game.deathLoss);
  }
}

// ---------------------------------------------------------------------------
// Run and map (M2a §2–§4)
// ---------------------------------------------------------------------------

// Page load, Start again and Shift+R: a new run on the map — progress, inventory and the
// Druid's HP all reset.
export function newRun(game) {
  game.run = createRun();
  game.encounterStart = null;
  game.deathLoss = null;
  showRunOnHud(game);
  setState(game, GameState.MAP);
  emitRegionEntered(game);
}

// Return to menu (js/frontEnd.js): the title and menu, with no run in play. The run itself is in
// the save (js/save.js); leaving a stage this way counts as a defeat when it's continued.
export function returnToMenu(game) {
  if (game.state === GameState.START || !setState(game, GameState.START)) return false;
  game.run = null;
  game.encounterStart = null;
  game.deathLoss = null;
  game.mapMessage = null;
  game.visit = null;
  game.tinker = null;
  game.village = null;
  return true;
}

// Continue (js/frontEnd.js): the saved run (js/save.js) picks up where its resume says. A stage
// left before it ended counts as a defeat there, exactly as losing it: in a region where a death
// ends the run, the run is over (returns { fled: true, ended: true }, back on the menu); otherwise
// the death's losses are taken and the run goes back to the region's start, with a line on the map.
export function resumeRun(game, run, resume) {
  if (game.state !== GameState.START) return { ok: false };
  game.run = run;
  game.encounterStart = null;
  game.deathLoss = null;
  game.mapMessage = null;
  game.mapAmbience = { at: C.MAP_AMBIENCE_GAPS[0], count: 0 };
  if (resume === 'stage') {
    const loss = deathLoss(run);
    if (!loss) {
      game.run = null;
      return { ok: true, fled: true, ended: true };
    }
    applyDeathLoss(run, loss);
  }
  if (resume === 'stage' || resume === 'return') enterRegion(run, run.regionId); // M3a §4: a new map of the region, from its start
  showRunOnHud(game);
  if (!setState(game, resume === 'crossing' ? GameState.CROSSING : GameState.MAP)) return { ok: false };
  if (resume === 'stage' || resume === 'return') emitRegionEntered(game);
  if (resume === 'stage') events.emit('defeatSurvived', { run, regionId: run.regionId }); // fled: a defeat too
  if (resume === 'stage') game.mapMessage = { text: 'You fled the battle: it counts as a defeat', age: 0 };
  return { ok: true, fled: resume === 'stage' };
}

// M5a §2.1: a region's map opens at its start (a new run, a crossing, a return after a death).
function emitRegionEntered(game) {
  events.emit('regionEntered', { run: game.run, regionId: game.run.regionId });
}

// On the map the HUD shows the run (M3a: after a crossing or a return too): its carried resources and
// the Druid's HP between battles (Potions §6). Also after equipping or drinking on the map (main.js).
export function showRunOnHud(game) {
  const run = game.run;
  game.stats = resolveStats(run.equipped, C.LEVELS[regionStartNode(run.regionId)]);
  game.resources = { ...run.inventory };
  game.druidHp = currentDruidHp(run, game.stats['druid.maxHp']);
}

// Clicking an available map node: its encounter's Prep, with the carried resources, the node's
// derived seed and the carried HP plus the regained share (Potions §6). Returns false for any other node.
export function enterNode(game, nodeId) {
  if (game.state !== GameState.MAP || nodeState(game.run, nodeId) !== 'available') return false;
  if (isTraderNode(game.run, nodeId)) return enterTrader(game, nodeId); // M2n §4.1: a Trader's scene, not an encounter
  if (isTinkerNode(game.run, nodeId)) return enterTinker(game, nodeId); // M2p §4.2: a Tinker's Rest, not an encounter
  if (isVillageNode(game.run, nodeId)) return enterVillage(game, nodeId); // M6a §2.3: a village, not an encounter
  const node = mapNode(game.run, nodeId);
  game.run.currentNodeId = nodeId;
  game.encounterStart = {
    levelId: node.levelId,
    seed: encounterSeed(game.run, nodeId),
    resources: { ...game.run.inventory },
    druidHp: startingDruidHp(game.run, resolveStats(game.run.equipped, C.LEVELS[node.levelId])['druid.maxHp']),
  };
  events.emit('mapNodeChosen', { nodeId });
  startEncounter(game, game.encounterStart);
  return true;
}

// Debug R (M2a §8): the current encounter again, from how it started (same node, layout,
// resources). Before any node was entered, a plain restart of the current level.
export function restartEncounter(game) {
  if (game.state === GameState.MAP) return;
  if (game.encounterStart) startEncounter(game, { ...game.encounterStart, resources: { ...game.encounterStart.resources } });
  else startEncounter(game);
}

// Victory with more nodes reachable: Continue, back to the map (§4.4); after a region's boss with
// another region to come, the crossing dialog (M3a §3).
export function continueRun(game) {
  if (game.state !== GameState.VICTORY || isRunComplete(game.run)) return false;
  return setState(game, isRegionComplete(game.run) ? GameState.CROSSING : GameState.MAP);
}

// H7: Continue after the run's last boss: the end-of-demo screen over the region's map.
export function showDemoEnd(game) {
  if (game.state !== GameState.VICTORY || !isRunComplete(game.run)) return false;
  return setState(game, GameState.DEMO_END);
}

// The crossing dialog's button (M3a §3): the next region's map, newly generated, the Druid at its
// first node with everything carried over and full HP.
export function crossRegion(game) {
  if (game.state !== GameState.CROSSING) return false;
  arriveInNextRegion(game);
  if (!setState(game, GameState.MAP)) return false;
  emitRegionEntered(game);
  return true;
}

function arriveInNextRegion(game) {
  enterRegion(game.run, nextRegionId(game.run));
  game.encounterStart = null;
  game.mapAmbience = { at: C.MAP_AMBIENCE_GAPS[0], count: 0 };
  showRunOnHud(game);
  events.emit('regionCrossing', { regionId: game.run.regionId });
}

// Defeat in a region that keeps part of what the player had (M3a §4): Return starts the region
// again, on a newly generated map, with what was kept.
export function returnToRegion(game) {
  if (game.state !== GameState.DEFEAT || !game.deathLoss) return false;
  enterRegion(game.run, game.run.regionId);
  game.encounterStart = null;
  showRunOnHud(game);
  if (!setState(game, GameState.MAP)) return false;
  emitRegionEntered(game);
  events.emit('defeatSurvived', { run: game.run, regionId: game.run.regionId }); // its tip (the tips tab)
  return true;
}

// Debug Shift+H on the map (M3a §7): straight to the next region's map (Hag's Causeway from the
// Cinderwood), as if its boss had just been won, keeping resources and items.
export function debugNextRegion(game) {
  if (game.state !== GameState.MAP || !nextRegionId(game.run)) return false;
  arriveInNextRegion(game);
  emitRegionEntered(game);
  return true;
}

// M6a §5: the debug panel's Jump to region: that region's map, newly generated (as on arriving),
// keeping items. From the map or any encounter state; not from a place scene or the crossing dialog.
// useLoadout: the run's resources are set to the region's debugLoadouts rows (unlisted ones to 0);
// a region with no rows, or useLoadout false, keeps the resources.
export function debugJumpToRegion(game, regionId, useLoadout = false) {
  const from = [GameState.MAP, GameState.PREP, GameState.COMBAT, GameState.ENDING, GameState.VICTORY, GameState.DEFEAT];
  if (!C.REGIONS[regionId] || !from.includes(game.state) || !game.run) return false;
  if (game.state !== GameState.MAP && !setState(game, GameState.MAP)) return false;
  enterRegion(game.run, regionId);
  const loadout = useLoadout ? C.DEBUG_LOADOUTS[regionId] : null;
  if (loadout) game.run.inventory = { ...emptyResources(), ...loadout };
  game.encounterStart = null;
  game.deathLoss = null;
  game.mapAmbience = { at: C.MAP_AMBIENCE_GAPS[0], count: 0 };
  showRunOnHud(game);
  emitRegionEntered(game);
  return true;
}

// Debug W (M2a §8): win the battle now (Combat only), through ENDING to Victory.
export function winNow(game) {
  beginEnding(game, GameState.VICTORY);
}

function checkEndConditions(game) {
  if (game.druidHp <= 0) {
    beginEnding(game, GameState.DEFEAT);
  } else if (checkWaveCleared(game)) { // M2i §3.1: the last wave cleared
    beginEnding(game, GameState.VICTORY);
  }
}

// M2p §3.1 (overrides M2e §3.1): hide one find in one random resource spot, all with the
// encounter's seeded RNG: a pattern (FIND_PATTERN_CHANCE) the player doesn't know yet, weighted by
// patternWeight, or else an item the run doesn't own (never a crafted one), weighted by rarity. If the
// chosen pool is empty the other one is used. Nothing in the spot's look or tooltip shows it. Null
// when there is no run (direct starts), no spot, or both pools are empty.
// Potions §7: a pattern may be a potion recipe; in a region's boss battle (its node has no `next`) the
// find is first, with SOVEREIGN_RECIPE_FIND_CHANCE, a Sovereign recipe not known yet (found only).
// hiddenFind: { featureIndex, kind: 'item' | 'pattern', itemId (the item, or the item the pattern is
// for, or the potion key of a potion recipe), found }
function hideFind(game) {
  if (!game.run || C.ITEMS_PER_BATTLE < 1 || game.features.length === 0) return null;
  const pools = { item: () => randomUnownedItem(game.run, game.rng), pattern: () => randomUnknownPattern(game.rng) };
  const node = game.run.currentNodeId ? mapNode(game.run, game.run.currentNodeId) : null;
  const sovereign = node && node.levelId === game.levelId && node.next.length === 0 && game.rng.next() < C.SOVEREIGN_RECIPE_FIND_CHANCE
    ? randomUnknownSovereignRecipe(game.rng) : null;
  let kind = sovereign || game.rng.next() < C.FIND_PATTERN_CHANCE ? 'pattern' : 'item';
  let itemId = sovereign ?? pools[kind]();
  if (!itemId) {
    kind = kind === 'item' ? 'pattern' : 'item';
    itemId = pools[kind]();
  }
  if (!itemId) return null;
  return { featureIndex: game.rng.int(0, game.features.length - 1), kind, itemId, found: false };
}

// M3a §6: the region's quiet map ambience, one sound every MAP_AMBIENCE_GAPS s (in turn) on the map.
function updateMapAmbience(game, dt) {
  const a = game.mapAmbience;
  a.at -= dt;
  if (a.at > 0) return;
  a.count++;
  a.at += C.MAP_AMBIENCE_GAPS[a.count % C.MAP_AMBIENCE_GAPS.length];
  events.emit('mapAmbience', { regionId: game.run.regionId });
}

// Bell tolls (M2f §4.10): at each of the level's toll times in Combat, a bellToll event (heard as a
// deep bell just before a surge; The Drowned Bell Tower's own tollSound, M3d §2). No gameplay effect.
function updateTolls(game) {
  while (game.tolls.length && game.tolls[0] <= game.waveTime) {
    game.tolls.shift();
    events.emit('bellToll', { sound: game.scene.level.tollSound ?? 'bellToll' });
  }
}

// Equipment HP regen (M2e §2.3, Sap Pendant): druid.regenAmount HP every druid.regenInterval s of
// Combat (M2p, Heartwood Amulet), never above his max HP. Nothing happens without it.
function updateDruidRegen(game, dt) {
  const amount = game.stats['druid.regenAmount'];
  if (amount <= 0) return;
  const interval = game.stats['druid.regenInterval'];
  game.regenTimer += dt;
  if (game.regenTimer < interval - 1e-9) return;
  game.regenTimer -= interval;
  game.druidHp = Math.min(game.stats['druid.maxHp'], game.druidHp + amount);
}

// Expected number of each enemy type over all the level's waves (M2i §2).
export function waveCounts(game) {
  return levelTotals(game.scene.level);
}

// M1i §4: Boughs gained (searches and debug G) and spent (net of refunds); Double jobs done.
function emptyDoubleStats() {
  return { boughsGained: 0, boughsSpent: 0, completed: 0, cancelled: 0 };
}

function emptyEnemyCounts() {
  return Object.fromEntries(Object.keys(C.ENEMY_TYPES).map((type) => [type, { spawned: 0, alive: 0, killed: 0 }]));
}

// Combined counts for the HUD and end screen: { total, killed, remaining }.
export function enemyTotals(game) {
  const total = Object.values(waveCounts(game)).reduce((a, b) => a + b, 0);
  const killed = Object.values(game.enemyCounts).reduce((a, c) => a + c.killed, 0);
  return { total, killed, remaining: Math.max(0, total - killed) };
}

// Clock for animations and hit flashes: combat time, plus time spent in ENDING so that
// effects started in the last moments of Combat finish playing (M1e §1.2). Visual only.
export function animationTime(game) {
  return game.combatTime + game.endElapsed;
}

// Extra debug key K (not in spec §18.1, kept on request): kill every living enemy, e.g. to check Victory and Restart quickly.
export function killAllEnemies(game) {
  if (game.state !== GameState.COMBAT) return;
  for (const enemy of [...game.enemies]) killEnemy(game, enemy);
}

// Debug key B (M1e §6): spawn one Bear at the start of a random lane. Combat only. Shift+B: a
// Grim Bear (M2l §4).
export function spawnDebugBear(game, type = 'bear') {
  if (game.state !== GameState.COMBAT) return;
  queueDebugEnemy(game, type);
}

// Debug key O (M2c §4): spawn an Ogre at the start of a random lane. Combat only; nothing but an
// error if the level's corridors are too narrow for it. Shift+O: a Grim Ogre (M2l §4).
export function spawnDebugOgre(game, type = 'ogre') {
  if (game.state !== GameState.COMBAT) return false;
  type = C.regionalEnemy(type, game.scene.level.region); // M3b §1: the Drowned Knight in Hag's Causeway
  const width = corridorWidth(game.scene.level);
  if (!fitsCorridor(type, width)) {
    console.error(`${game.levelId}: corridors are ${width} px, too narrow for the ${C.ENEMY_TYPES[type].name} (needs ${2 * C.ENEMY_TYPES[type].radius + 2})`);
    return false;
  }
  queueDebugEnemy(game, type);
  return true;
}

// Debug Shift+J (M3b §6): the Bog King at the start of a random lane. Combat only; an error and
// nothing else if the level's corridors are too narrow for him.
export function spawnDebugBogKing(game) {
  if (game.state !== GameState.COMBAT) return false;
  const width = corridorWidth(game.scene.level);
  if (!fitsCorridor('bogKing', width)) {
    console.error(`${game.levelId}: corridors are ${width} px, too narrow for the Bog King (needs ${2 * C.ENEMY_TYPES.bogKing.radius + 2})`);
    return false;
  }
  queueDebugEnemy(game, 'bogKing');
  return true;
}

// Debug key S (M2h §6): spawn a flock of Stirges at the start of a random lane. Combat only.
// Shift+S: a flock of Grim Stirges (M2l §4).
export function spawnDebugStirges(game, type = 'stirge') {
  if (game.state !== GameState.COMBAT) return false;
  queueDebugEnemy(game, type, C.DEBUG_STIRGE_FLOCK);
  return true;
}

// M6a §5: the debug panel's Spawn enemy: count of exactly this type (any enemy, any region) at a
// lane (null: random). Combat only; an error if the corridors are too narrow for it.
export function spawnDebugEnemy(game, type, count, laneId = null) {
  if (game.state !== GameState.COMBAT || !C.ENEMY_TYPES[type]) return false;
  const width = corridorWidth(game.scene.level);
  if (!fitsCorridor(type, width)) {
    console.error(`${game.levelId}: corridors are ${width} px, too narrow for the ${C.ENEMY_TYPES[type].name} (needs ${2 * C.ENEMY_TYPES[type].radius + 2})`);
    return false;
  }
  queueDebugEnemy(game, type, count, { laneId, exact: true });
  return true;
}

// Debug key Shift+G (M2l §4): spawn DEBUG_GRIM_WOLVES Grim Wolves at a random lane. Combat only.
export function spawnDebugGrimWolves(game) {
  if (game.state !== GameState.COMBAT) return false;
  queueDebugEnemy(game, 'grimWolf', C.DEBUG_GRIM_WOLVES);
  return true;
}

// Debug key G: +DEBUG_GRANT_AMOUNT of each material, and +DEBUG_GRANT_GOLD gold (M3e §8).
export function grantResources(game) {
  const n = C.DEBUG_GRANT_AMOUNT;
  const grant = { ...Object.fromEntries(MATERIAL_KEYS.map((k) => [k, n])), gold: C.DEBUG_GRANT_GOLD }; // every material, Boughs too (M1i §1.3)
  add(game.resources, grant);
  game.doubleStats.boughsGained += n;
  // On the map and in a place scene (M2n §5, M2p §4), the grant goes to the carried inventory the next encounter starts with (M2a §3).
  if ([GameState.MAP, GameState.TRADER, GameState.TINKER, GameState.VILLAGE].includes(game.state)) add(game.run.inventory, grant);
  // M2d §1.3: the same floaters as any gain, above the Druid (not on the map or at a Trader).
  else addResourceFloaters(game, grant, game.druidPos.x, game.druidPos.y - C.DRUID_RADIUS * 2.2);
}

// One fixed simulation step. VICTORY / DEFEAT / START: simulation is stopped.
export function updateGame(game, dt) {
  switch (game.state) {
    case GameState.TRADER:
      updateVisit(game, dt); // M2n §4: the scene's clock and leaving
      break;
    case GameState.TINKER:
      updateTinker(game, dt); // M2p §4: the scene's clock, the craft animation's sound cues and leaving
      break;
    case GameState.VILLAGE:
      updateVillage(game, dt); // M6a §2.3: both tabs' clocks and leaving
      break;
    case GameState.MAP:
      // M2p §3.3: the "Pattern learned" message ages only while the map is shown.
      if (game.mapMessage) {
        game.mapMessage.age += dt;
        if (game.mapMessage.age >= C.MAP_MESSAGE_TIME) game.mapMessage = null;
      }
      updateMapAmbience(game, dt);
      break;
    case GameState.PREP:
      // Step mode has no countdown: Prep ends only via Start Battle (M1b §5.6).
      if (!isStepMode(game)) game.prepRemaining -= dt;
      updateAction(game, dt);
      updateWalls(game, dt); // M6d §2.5: a wall built in Prep rises
      updateEffects(game, dt);
      if (!isStepMode(game) && game.prepRemaining <= 0) startCombat(game);
      break;
    case GameState.COMBAT:
      game.combatTime += dt;
      updateWaveClock(game, dt);    // M2i §3: countdown, gap, the wave's own clock
      updateSpawning(game);
      updateTolls(game);             // M2f §4.10: a bell toll just before each surge (sound only)
      updateWalls(game, dt);         // M6d §2.5: Scale Bulwark walls regrow and push back what is inside them
      updateBlocking(game, dt);      // wolves held by landed Vultures (and, if enabled, waiting Squirrels) stop and bite them
      updateSquirrelStrikes(game, dt); // M1h §3: a Squirrel being attacked strikes back
      updateRanged(game, dt);        // M6b §4.2: hunters stop and throw spears at what is in range
      updateEnemyMovement(game, dt);
      updateCamouflage(game, dt);    // M6c §2: camouflaged hunters revealed or hidden, before anything targets them
      updateTurrets(game, dt);
      updateProjectiles(game, dt);
      updateSpears(game, dt);
      updateClouds(game, dt);
      updateVultures(game, dt);
      updateDrops(game, dt);         // drop pop flight (M1g §1); before Squirrels so a just-landed item can be claimed
      updateSquirrels(game, dt);
      updateWisps(game, dt);         // M2k §3.3: Slow Wisps fly and burst
      updateBurns(game);             // M2o §2.2: burn ticks (before burns run out)
      updateBodies(game, dt);        // M3b §3: bodies waiting to rise stand up
      updateBogKing(game, dt);       // M3b §5: his entrance, raising Thralls, resurfacing
      updateShamans(game, dt);       // M6b §4.3: shield casts
      updateValeBosses(game, dt);    // M6b §5: egg sacs laid and hatching, relic pulses and the aura
      updateOracle(game, dt);        // M6b §6: Iron Call, pylon hums, his descent when the last pylon falls
      updateStatuses(game);          // M2k §3.4: timed statuses (slowed) run out
      updateDoubles(game, dt);       // Bough Double jobs (M1i §2)
      updateMelee(game, dt);
      updateWindupAttacks(game, dt); // the Ogre's wind-up and blow (M2c §2.5), on the Druid or a blocker
      updateVenom(game);             // spider venom ticks on the Druid
      updatePotions(game, dt);       // Potions §4.1, §5: the shared cooldown, timed effects
      expireVultures(game, dt);
      expireSquirrels(game, dt);
      updateAction(game, dt);
      updateDruidMelee(game, dt);   // after updateAction, so a just-finished upgrade restarts the timer
      updateDruidRegen(game, dt);   // M2e: equipment HP regen
      updateEffects(game, dt);
      checkEndConditions(game);
      break;
    case GameState.ENDING:
      // M1e §1.2: gameplay is frozen; only visual effects keep playing.
      game.endElapsed += dt;
      game.endRemaining -= dt;
      updateSweep(game);             // M2d §2.2: swept items landing on their counters
      updateEffects(game, dt);
      if (game.endRemaining <= 0) finishEnding(game);
      break;
    default:
      break;
  }
}

// Start-up validation of global config (spec §14). Per-level checks, waves included: scene.js validateLevels.
export function validateConfig() {
  if (!Object.values(PrepMode).includes(C.PREP_MODE)) {
    console.error(`PREP_MODE is "${C.PREP_MODE}", expected one of: ${Object.values(PrepMode).join(', ')}`);
  }
}
