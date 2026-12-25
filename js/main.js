// Bootstrap, stage scaling and the fixed-timestep loop (spec §3.4, §3.5).

import * as C from './config.js';
import { GameState, createGame, startEncounter, startCombat, beginEnding, updateGame, validateConfig, killAllEnemies, spawnDebugBear, spawnDebugOgre, spawnDebugStirges, spawnDebugGrimWolves, spawnDebugBogKing, grantResources, togglePrepMode, newRun, restartEncounter, continueRun, winNow, crossRegion, returnToRegion, debugNextRegion, debugJumpToRegion, spawnDebugEnemy, showRunOnHud, returnToMenu, resumeRun, showDemoEnd } from './game.js';
import { createInput } from './input.js';
import { setPixelRatio } from './render/resolution.js';
import { createRenderer } from './renderer.js';
import { createUI, checkLevelNameLabel, checkBossBar, checkWavePreview, levelNameLabelArea } from './ui.js';
import { callNextWave, skipWave } from './systems/waveSystem.js';
import { LEVEL_IDS, sceneFor, validateLevels, logWaveTotals, onSceneCreated } from './scene.js';
import { createInteraction, isInteractive } from './interaction.js';
import { pick } from './picking.js';
import { ActionState } from './states.js';
import { undoLastMove } from './systems/actionSystem.js';
import { toggleDropMult } from './systems/dropSystem.js';
import { initAudio, toggleMute } from './audio.js';
import { isRunComplete, isRegionComplete, availableNodeAt, validateMap, regenerateMap, addItem, equipItem, unequipSlot, randomUnownedItem, markSlotSeen, regionStartNode, enterRegion, consumePotion, runStats } from './run.js';
import { createEquipmentPanel } from './equipmentPanel.js';
import { createPotionBelt } from './potionBelt.js';
import { createPotionPanel } from './potionPanel.js';
import { usePotion, isBeltShown, isThrowSlot, potionUseBlocker } from './systems/potionSystem.js';
import { addFaintPotions, equipPotion, unequipPotion } from './potions.js';
import { validateItems } from './stats.js';
import { createRng, makeRandomSeed } from './rng.js';
import { events } from './events.js';
import { chosenSpeed, setChosenSpeed, resetChosenSpeed } from './gameSpeed.js';
import { buildShowcase } from './debug/showcase.js';
import { createTraderScreen } from './traderScreen.js';
import { createDemoEndScreen } from './demoEndScreen.js';
import { createTinkerScreen } from './tinkerScreen.js';
import { openDebugTinker, selectTab, selectRecipe, craft, undoCraft, leaveTinker } from './tinker.js';
import { learnPattern, randomUnknownPattern, knownPatterns, learnAllPatterns, forgetAllPatterns, patternName, prunePatterns } from './patterns.js';
import { openDebugTrader, selectGoods, stepQty, maxQty, makeDeal, undoVisitTrade, leaveVisit } from './visit.js';
import { initDialogues, takeNextDialogue, isDialogueOpen, forgetSeenDialogues, playDialogueNow, forgetSeenTrigger, hasTrigger, pruneSeenDialogues } from './dialogue.js';
import { writeSave, clearSave, readSave } from './save.js';
import { hasCrashed, setCrashContext } from './crash.js';
import { RELEASE, devParam, hasDevParam } from './release.js';
import { gameHasFocus } from './embed.js';
import { showPreparing, hideLoadScreen } from './loadScreen.js';
import { getSettings, resetTips, pruneSeenTips } from './settings.js';
import { TIPS } from './narrative.js';
import { createFrontEnd } from './frontEnd.js';
import { createDialogueBox } from './dialogueBox.js';
import { createTips } from './tips.js';
import { createTipBox } from './tipBox.js';
import { createVillageScreen } from './villageScreen.js';
import { selectVillageTab, villageDeal, villageCraft, undoVillage, leaveVillage } from './village.js';

const stage = document.getElementById('stage');
const focusLost = document.getElementById('focus-lost'); // H6: "Click to continue"
const canvas = document.getElementById('game-canvas');

// ---------------------------------------------------------------------------
// Stage scaling: fixed 1920×1080 stage, CSS-scaled and letterboxed to 16:9. The game canvas keeps
// the stage's size in CSS px but has as many pixels as it covers on the screen (devicePixelRatio
// capped at MAX_PIXEL_RATIO), so the browser's scaling doesn't blur it; drawing stays in world px
// (renderer.js sets the context's transform each frame).
// ---------------------------------------------------------------------------
let scale = 1;

function fitStage() {
  scale = Math.min(window.innerWidth / C.STAGE_WIDTH, window.innerHeight / C.STAGE_HEIGHT);
  const left = (window.innerWidth - C.STAGE_WIDTH * scale) / 2;
  const top = (window.innerHeight - C.STAGE_HEIGHT * scale) / 2;
  stage.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  const k = scale * Math.min(window.devicePixelRatio || 1, C.MAX_PIXEL_RATIO);
  const w = Math.round(C.STAGE_WIDTH * k);
  if (canvas.width !== w) {
    canvas.width = w;
    canvas.height = Math.round(C.STAGE_HEIGHT * k);
  }
  setPixelRatio(canvas.width / C.STAGE_WIDTH);
}

canvas.style.width = `${C.STAGE_WIDTH}px`;
canvas.style.height = `${C.STAGE_HEIGHT}px`;

stage.style.width = `${C.STAGE_WIDTH}px`;
stage.style.height = `${C.STAGE_HEIGHT}px`;
window.addEventListener('resize', fitStage);
fitStage();

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
validateConfig();

// H1: the per-level layout, quota and overlap checks are for development: skipped in release mode
// (the data checks that protect the game ran in boot.js either way).
if (!RELEASE) validateLevels(); // every level's scene checks (M2a §5.1)
validateMap();    // MAP_NODES levels, types and rows, per region (M2a §4.1, M2g §1, M3a §1.2)
validateItems();  // ITEMS slots, stats and ops (M2e §2)
// H2: permanent progress is kept across updates; only entries the data no longer has are dropped.
prunePatterns();
pruneSeenDialogues();
pruneSeenTips(TIPS.map((t) => t.id));

const game = createGame(regionStartNode(C.REGION_ORDER[0]));
// Acts on simulation time only. speed: the speed in effect this frame, the player's chosen speed in
// Combat and ×1 everywhere else (M2k §1.2); paused: debug P.
const clock = { speed: 1, paused: false };
// UI-only state: never read by the simulation.
const debugAllowed = !RELEASE; // H1: no debug panel, overlay or debug key in release mode
let wavesLogged = C.DEBUG_START_ENABLED; // per-wave totals logged (M2i §2)
const view = { debug: debugAllowed && C.DEBUG_START_ENABLED, showcase: null, revealItem: false, clickMarker: null, fps: 0, hover: null, menu: null, pointer: null, menuHoverType: null, mapHover: null, wallPlacement: null, aiming: null }; // wallPlacement (M6d §2.4): { slotIndex, type, via: 'build' | 'double' } while choosing a wall's position // menuHoverType: build-menu card under the pointer (range preview); mapHover: available map node under the pointer; showcase: debug Shift+C comparison row
document.body.classList.toggle('debug-on', view.debug); // the data warnings panel shows only with the debug overlay on (boot.js, styles.css)
const interaction = createInteraction(game, view);

// UI state to clear whenever an encounter (re)starts or the map opens.
function afterRestart() {
  resetChosenSpeed(); // M2m §1: a (re)started encounter is back at ×1
  view.clickMarker = null;
  view.mapHover = null;
  interaction.closeMenu();
}

// options.newSeed: always a new seed, so a new layout even with DEBUG_SEED set (debug L).
function restart(options) {
  startEncounter(game, options);
  afterRestart();
}

// New run (the menu; M2a §2.1): a new run on the map. (The old debug Shift+R new run is gone, M2k §4.)
// Settings' Play the intro on new runs: the opening dialogue may play again (otherwise once ever).
function startNewRun() {
  if (getSettings().introOnNewRuns && C.INTRO_TRIGGER) forgetSeenTrigger(C.INTRO_TRIGGER);
  newRun(game);
  afterRestart();
}

// ---------------------------------------------------------------------------
// Saving (js/save.js): one slot. Written when the player arrives on the region map (after a stage,
// a trade, a craft, a crossing, a new run) and after equipping or drinking there; marked "in a
// stage" when a stage starts (and again as the page closes mid-stage, with the potions used), so
// leaving a stage counts as a defeat on Continue. A run that ends clears it. Not in ?level= plays
// (the map editor's Play this level), which mustn't overwrite the player's run.
// ---------------------------------------------------------------------------
const savingOn = !hasDevParam('level');
// H4: what the error screen's Details say about the game now.
setCrashContext(() => ({ version: C.GAME_VERSION, itchUrl: C.ITCH_URL, fullStack: C.CRASH_FULL_STACK, state: game.state, hasSave: readSave().status === 'ok' }));
const inStage = () => [GameState.PREP, GameState.COMBAT, GameState.ENDING].includes(game.state);
let savedState = game.state;
function autosave() {
  if (game.state === savedState) return;
  const from = savedState;
  savedState = game.state;
  const run = game.run;
  if (!savingOn || !run) return;
  switch (game.state) {
    case GameState.MAP: writeSave(run, 'map'); break;
    case GameState.PREP: if (from === GameState.MAP) writeSave(run, 'stage'); break;
    case GameState.CROSSING: writeSave(run, 'crossing'); break;
    case GameState.VICTORY:
      if (isRunComplete(run)) clearSave(); // the run ends here
      else writeSave(run, isRegionComplete(run) ? 'crossing' : 'map');
      break;
    case GameState.DEFEAT:
      if (game.deathLoss) writeSave(run, 'return'); // the losses are taken: Continue goes back to the region's start
      else clearSave(); // a death that ends the run
      break;
    default: break;
  }
}
function saveOnMap() {
  if (savingOn && game.run && game.state === GameState.MAP) writeSave(game.run, 'map');
}
window.addEventListener('pagehide', () => {
  autosave();
  if (savingOn && game.run && inStage()) writeSave(game.run, 'stage');
});

// Return to menu (the pause menu; the end of a run): the title and menu. Leaving a stage saves it
// as left unfinished (the potions used count), so Continue applies its defeat.
function backToMenu() {
  autosave();
  if (savingOn && game.run && inStage()) writeSave(game.run, 'stage');
  returnToMenu(game);
  savedState = game.state;
  afterRestart();
  view.aiming = null;
  view.wallPlacement = null;
  view.showcase = null;
}

// The run ends (its last boss won, a death that ends it, Abandon): the save is cleared, back to the menu.
function endRun() {
  if (savingOn) clearSave();
  backToMenu();
  front.showMenu();
}

// Continue (the menu): the saved run where it left off; a stage left unfinished is a defeat.
function continueSavedRun(save) {
  const result = resumeRun(game, save.run, save.resume);
  if (result.ended && savingOn) clearSave();
  if (result.ok && !result.ended) afterRestart();
  return result;
}

const front = createFrontEnd({
  onContinue: continueSavedRun,
  onNewRun: startNewRun,
  onReturnToMenu: backToMenu,
});
if (C.INTRO_TRIGGER && !hasTrigger(C.INTRO_TRIGGER)) console.warn(`globals INTRO_TRIGGER: no trigger "${C.INTRO_TRIGGER}" in the Narrative sheet's triggers tab`);

// The Victory / Defeat overlay's button (M2a §4.4): Continue back to the map (or, after a region's
// boss, to the crossing, M3a §3) while the run goes on; after a death in a region that keeps part of
// what the player had, Return to it (M3a §4); otherwise Start again.
function endButton() {
  const goOn = game.state === GameState.VICTORY && !isRunComplete(game.run);
  if (showDemoEnd(game)) return; // H7: the run's last boss won: the end-of-demo screen, then the menu
  if (goOn) continueRun(game);
  else if (game.state === GameState.DEFEAT && game.deathLoss) returnToRegion(game);
  else {
    endRun(); // the run is over: back to the menu
    return;
  }
  afterRestart();
}

// M3a §3: the crossing dialog's button fades to black (CROSSING_FADE_TIME / 2), then the next
// region's map fades in. Visual timing only (wall-clock); the crossing itself is one step.
let crossingFadeFrom = null;
function startCrossing() {
  crossingFadeFrom = performance.now();
}

// Debug [ / ] (M2a §8): jump to the previous / next level in LEVELS, starting its Prep with the
// resources the player has now. The run treats it as entering that level's map node, if any.
function switchLevel(step) {
  const i = LEVEL_IDS.indexOf(game.levelId);
  const levelId = LEVEL_IDS[(i + step + LEVEL_IDS.length) % LEVEL_IDS.length];
  const node = game.run.map.nodes.find((n) => n.levelId === levelId);
  if (node) game.run.currentNodeId = node.id;
  game.encounterStart = { levelId, resources: { ...game.resources } };
  restart(game.encounterStart);
}

initAudio(); // M1g §3: subscribes to gameplay events; starts on the first click or key press
initDialogues(); // M5a §2: subscribes to the dialogue events, before the first run starts (regionEntered)
const dialogueBox = createDialogueBox(); // M5a §3: after initAudio, so the first key still unlocks audio

// G4: the tutorial tips, one at a time, never over a dialogue (and no dialogue opens over a tip).
// None in the map editor's test plays (?level=).
const tipBox = createTipBox({ canTakeKeys: () => !front.isOpen() && !isDialogueOpen() });
const tips = createTips(game, tipBox, { enabled: !hasDevParam('level') });

// M5a §2: opens the next queued dialogue if one can show now (none while one, or a tip, is open).
function openNextDialogue() {
  if (tips.isOpen()) return;
  const entry = takeNextDialogue(game);
  if (entry) dialogueBox.open(entry);
}

const renderer = createRenderer(canvas);
const ui = createUI({
  onStartCombat: () => interaction.onStartCombat(),
  onEndButton: endButton,
  onAbandon: () => { endRun(); },               // M3a §4: Abandon the run (back to the menu)
  onCross: startCrossing,                       // M3a §3: Enter the next region
  onMenuAction: (option) => interaction.onMenuAction(option),
  onSummonCard: (kind) => interaction.onSummonKey(kind),
  onToggleMute: toggleMute,
  onCallNextWave: () => callNextWave(game), // M2i §3.2
  onSetSpeed: setSpeed,                     // M2k §1.1
  onLearnAllPatterns: learnAllPatterns,     // M2p §6
  onForgetAllPatterns: forgetAllPatterns,
  onForgetDialogues: () => forgetSeenDialogues(game.run), // M5a §5
  onForgetTips: resetTips,                  // G4: as Settings' Reset tips
  onPlayDialogue: playDialogueNow,
  onShowTip: (id) => tips.preview(id),       // G4
  onJumpToRegion: (id, useLoadout) => { if (debugJumpToRegion(game, id, useLoadout)) afterRestart(); }, // M6a §5
  onSpawnEnemy: (type, count, laneId) => spawnDebugEnemy(game, type, count, laneId),
});
// Each scene's level-name label area, where drops don't land (dropSystem.js), as each scene is made.
onSceneCreated((scene) => { scene.labelArea = levelNameLabelArea(scene); });
if (!RELEASE) { // H1: dev-only overlap checks, over every level
  checkLevelNameLabel(LEVEL_IDS.map(sceneFor)); // M2a §6: the label must not cover a candidate in any level
  checkBossBar(LEVEL_IDS.map(sceneFor));        // M2c §2.7: nor may the boss HP bar
  checkWavePreview(LEVEL_IDS.map(sceneFor));    // M2i §4.2: nor the wave preview
}
if (view.debug) logWaveTotals();              // M2i §2: per-wave totals, to compare with the comments
// Equipment panel on the map (M2e §4): equipping is free and only possible there, between battles.
// The HUD's HP bar follows (Potions §6: his max HP may change, and drinking heals him).
const onMap = (done) => {
  if (done && game.state === GameState.MAP) {
    showRunOnHud(game);
    saveOnMap();
  }
  return done;
};
const equipPanel = createEquipmentPanel({
  onEquip: (itemId) => onMap(equipItem(game.run, itemId)),
  onUnequip: (slot) => onMap(unequipSlot(game.run, slot)),
  onSlotViewed: (slot) => markSlotSeen(game.run, slot),
});
// Potions §3.2: the belt and the potion inventory on the map; §3.3: the belt in battle.
const potionPanel = createPotionPanel({
  onEquip: (key) => onMap(equipPotion(game.run, key)),
  onUnequip: (slot) => onMap(unequipPotion(game.run, slot)),
  onConsume: (key, slot) => onMap(consumePotion(game.run, key, slot)),
});
const potionBelt = createPotionBelt({ onUse: (slot) => chooseSlot(slot) });

// A belt slot is chosen (a click or keys 1-5). A flask starts aiming (Potions §4.4; the click that
// throws it is in interaction.js); its own slot again cancels; while aiming, another flask's slot
// aims that one instead, and any other potion is used as usual.
function chooseSlot(slot) {
  if (view.aiming?.slot === slot) {
    view.aiming = null;
    return;
  }
  if (isThrowSlot(game, slot)) {
    if (!potionUseBlocker(game, slot)) {
      view.aiming = { slot };
      view.menu = null;
    }
    return;
  }
  if (usePotion(game, slot)) view.aiming = null;
}

// The trader scene's controls (M2n §4, M3e §5); also a village's Trade tab (M6a §2.3), whose deals,
// Undo and Back to the road are the village's.
const inVillage = () => game.state === GameState.VILLAGE;
const traderScreen = createTraderScreen({
  onSelect: (kind, side, id) => selectGoods(game, kind, side, id),
  onStep: (delta) => stepQty(game, delta),
  onMax: () => maxQty(game),
  onDeal: () => (inVillage() ? villageDeal(game) : makeDeal(game)),
  onUndo: () => (inVillage() ? undoVillage(game) : undoVisitTrade(game)),
  onLeave: () => (inVillage() ? leaveVillage(game) : leaveVisit(game)),
});

// The Tinker's Rest's controls (M2p §4); also a village's Craft tab.
const tinkerScreen = createTinkerScreen({
  onTab: (tab) => selectTab(game, tab),
  onSelect: (itemId) => selectRecipe(game, itemId),
  onCraft: () => (inVillage() ? villageCraft(game) : craft(game)),
  onUndo: () => (inVillage() ? undoVillage(game) : undoCraft(game)),
  onLeave: () => (inVillage() ? leaveVillage(game) : leaveTinker(game)),
});

// A village's name and Trade / Craft tabs (M6a §2.3).
const villageScreen = createVillageScreen({ onTab: (tab) => selectVillageTab(game, tab) });

// H7: the end-of-demo screen; Back to the menu ends the run (its save was cleared at the Victory).
const demoEndScreen = createDemoEndScreen({ onMenu: endRun });

// The fade into and out of a place scene (M2n §1): each scene's screen says how dark it should be;
// back on the map after one, it fades in from black (visual only, wall-clock).
const sceneFade = document.getElementById('scene-fade');
let fadeLastState = null;
let mapFadeFrom = null; // performance.now() when the map came back after a place scene
let mapFadeTime = C.TRADER_FADE_TIME;
function updateSceneFade(opacity) {
  if (game.state === GameState.CROSSING && crossingFadeFrom !== null) {
    const k = (performance.now() - crossingFadeFrom) / 1000 / (C.CROSSING_FADE_TIME / 2);
    opacity = Math.max(opacity, k);
    if (k >= 1) {
      crossingFadeFrom = null;
      crossRegion(game);
      afterRestart();
      mapFadeFrom = performance.now();
      mapFadeTime = C.CROSSING_FADE_TIME / 2;
      fadeLastState = game.state;
    }
  }
  if (game.state !== fadeLastState) {
    if (isPlaceScene(fadeLastState) && game.state === GameState.MAP) {
      mapFadeFrom = performance.now();
      mapFadeTime = C.TRADER_FADE_TIME;
    }
    fadeLastState = game.state;
  }
  if (game.state === GameState.MAP && mapFadeFrom !== null) {
    opacity = Math.max(opacity, 1 - (performance.now() - mapFadeFrom) / 1000 / mapFadeTime);
  }
  const value = Math.max(0, Math.min(1, opacity)).toFixed(3);
  if (sceneFade.style.opacity !== value) sceneFade.style.opacity = value;
}

// A place scene (M2n §1): the Trader's, the Tinker's Rest's or (M6a §2.3) a village's.
function isPlaceScene(state) {
  return state === GameState.TRADER || state === GameState.TINKER || state === GameState.VILLAGE;
}

const input = createInput(stage, canvas, () => scale, {
  onPointerDown(world, button) {
    if (front.isOpen()) return; // the title, menu or pause menu takes the clicks
    if (tips.isOpen() && game.state === GameState.COMBAT) return; // G4: Combat is paused under a tip
    if (button === 0) {
      view.clickMarker = world;
      interaction.onLeftClick(world);
    } else if (button === 2) {
      interaction.onEscape();
    }
  },
  onKeyDown(key, e) {
    // The title, menu or pause menu takes every key: Esc goes back, any key leaves the title.
    if (front.isOpen()) {
      if (key === 'Tab' && !isTextField(e.target)) e.preventDefault();
      front.onKey(key);
      return;
    }
    // Game speed (M2k §1, Potions §3.3): Shift+1 / 2 / 4 set it directly, Tab cycles it. Tab never
    // moves the page's focus here, except in a text field.
    if (e.shiftKey && /^Digit\d$/.test(e.code)) {
      const n = Number(e.code.slice(5));
      if (C.SIM_SPEEDS.includes(n)) setSpeed(n);
      return;
    }
    if (RELEASE && !isPlayerKey(key, e)) return; // H1: debug keys do nothing in release mode
    if (key === 'Tab') {
      if (isTextField(e.target)) return;
      e.preventDefault();
      const speeds = C.SIM_SPEEDS;
      setSpeed(speeds[(speeds.indexOf(chosenSpeed()) + 1) % speeds.length]);
      return;
    }
    switch (key) {
      case 'd':
        view.debug = !view.debug;
        document.body.classList.toggle('debug-on', view.debug); // the data warnings panel shows with the overlay (boot.js)
        if (view.debug && !wavesLogged) { logWaveTotals(); wavesLogged = true; } // M2i §2: once
        break;
      case ' ': callNextWave(game); e.preventDefault(); break; // M2i §3.2: Call next wave (countdown / gap only)
      case 'p': // P: pause; Shift+P on the map (M2p §6): learn a random unknown pattern
        if (e.shiftKey) { if (game.state === GameState.MAP) debugLearnPattern(); } else clock.paused = !clock.paused;
        break;
      // Keys 1-6 pick a build menu's tiles while it is open; otherwise 1-5 use the potion belt's
      // slots (Potions §3.3), and do nothing without a belt.
      case '1': case '2': case '3': case '4': case '5': case '6':
        if (ui.pickMenuTile(view, Number(key) - 1)) break;
        if (isBeltShown(game) && Number(key) <= C.POTION_MAX_SLOTS) chooseSlot(Number(key) - 1);
        break;
      case 'f': if (e.shiftKey && game.run) addFaintPotions(game.run); break; // debug Shift+F (Potions §8): one of each Faint potion
      case 'n': // N: start Combat from Prep; Shift+N (M2i §7): kill all and skip the rest of this wave
        if (e.shiftKey) skipWave(game);
        else if (game.state === GameState.PREP) startCombat(game);
        break;
      case 'r': // M2k §4: R the Slow Wisp shortcut; Shift+R (debug) this encounter again
        if (!e.shiftKey) summonShortcut(key);
        else if (inEncounter()) { restartEncounter(game); afterRestart(); }
        break;
      case 'w': // Shift+W (debug): win the battle now (Combat only); W alone is the Squirrel shortcut
        if (e.shiftKey) winNow(game); else summonShortcut(key);
        break;
      case 'q': case 'e': summonShortcut(key); break; // summon shortcuts (Combat only)
      case 'l': // M1c §6.1: restart with a new layout; on the map (M2g §4), a new map
        if (inEncounter()) restart({ newSeed: true });
        else if (game.state === GameState.MAP) debugNewMap();
        break;
      case 'm': // M1b §2: switch timed / steps Prep, then restart this encounter
        togglePrepMode(game);
        if (inEncounter()) { restartEncounter(game); afterRestart(); }
        break;
      case 'u': undoLastMove(game); break;              // M1b §8: undo last step-mode move
      case 'c': // debug Shift+C: each normal enemy beside its Grim, standing still mid-stage; again to remove
        if (e.shiftKey && inEncounter()) view.showcase = view.showcase ? null : buildShowcase(game.scene.level.region);
        break;
      case 'k': // extra debug key (not in §18.1): kill all living enemies; Shift+K on the map (M2p §6): a Tinker's Rest scene
        if (e.shiftKey) openDebugTinker(game); else killAllEnemies(game);
        break;
      // M1e §6, M2c §4, M2h §6: B / O / S spawn a Bear / an Ogre / a flock of Stirges at a random lane
      // (Combat only); with Shift, their Grim versions (M2l §4).
      case 'b': spawnDebugBear(game, e.shiftKey ? 'grimBear' : 'bear'); break;
      case 'o': spawnDebugOgre(game, e.shiftKey ? 'grimOgre' : 'ogre'); break; // (an error if the corridors are too narrow)
      case 's': spawnDebugStirges(game, e.shiftKey ? 'grimStirge' : 'stirge'); break;
      case '[': if (inEncounter() || game.state === GameState.MAP) switchLevel(-1); break; // M2a §8: previous / next level in LEVELS (both regions, M3a §7),
      case ']': if (inEncounter() || game.state === GameState.MAP) switchLevel(1); break;  //   starting its Prep with the current resources
      case 'g': if (e.shiftKey) spawnDebugGrimWolves(game); else grantResources(game); break; // Shift+G (M2l §4): 4 Grim Wolves
      case 'h': if (e.shiftKey && debugNextRegion(game)) afterRestart(); break; // M3a §7: Shift+H on the map, the next region's map
      case 't': if (e.shiftKey) openDebugTrader(game); break; // M2n §6, M3e §8: Shift+T on the map opens a trader scene, again: the next profile
      case 'j': if (e.shiftKey) spawnDebugBogKing(game); break; // M3b §6: the Bog King (Combat only)
      case 'v': toggleMute(); break;                    // M1g §3.6: mute / unmute sound
      case 'x': toggleDropMult(game); break;            // M1d §3: enemy drop chances ×1 / ×DEBUG_DROP_MULT
      case 'i': // M2e §6: on the map, add a random unowned item; in battle, reveal the hidden item's spot (debug overlay)
        if (game.state === GameState.MAP) debugAddItem();
        else view.revealItem = !view.revealItem;
        break;
      case 'Escape': // cancels what's in progress; otherwise the pause menu (Prep, Combat, the map)
        if (e.defaultPrevented || interaction.onEscape()) break;
        if (game.state === GameState.PREP || game.state === GameState.COMBAT) front.openPause('stage');
        else if (game.state === GameState.MAP) front.openPause('map');
        break;
      default: break;
    }
  },
});

// Temporary console hook so VICTORY/DEFEAT and Restart can be tested before wolves exist:
//   broceliande.forceEnd('VICTORY')  /  broceliande.forceEnd('DEFEAT')
// H1: dev only (none in release mode).
if (!RELEASE) window.broceliande = {
  game,
  view, // the UI's view state (menus, wall placement), for checking from the console
  forceEnd: (result) => beginEnding(game, result),
  // Temporary equipment helpers (M2e E1, until the map's equipment panel exists):
  //   broceliande.equip('talonCrown')  — adds the item to the run if needed and equips it
  //   broceliande.unequip('crown')     — empties a slot
  // Equipment applies from the next battle that starts (stats are resolved at its start).
  equip: (itemId) => { addItem(game.run, itemId); return equipItem(game.run, itemId); },
  unequip: (slot) => unequipSlot(game.run, slot),
};

// In an encounter (Prep to Victory / Defeat), not on the map or in a place scene (M2n §4): the
// debug keys that restart or switch the encounter only work there.
function inEncounter() {
  return game.state !== GameState.MAP && game.state !== GameState.CROSSING && game.state !== GameState.DEMO_END && !isPlaceScene(game.state);
}

// M2k §1.1: the HUD speed button, Tab and Shift+1 / 2 / 4 choose the game speed, in Combat only.
function setSpeed(speed) {
  if (game.state === GameState.COMBAT) setChosenSpeed(speed);
}

// H1: the keys a player has (everything else is a debug key): Esc, Space (Call next wave), Tab and
// Shift+1 / 2 / 4 (game speed), 1-6 (build tiles, potion belt), Q W E R (summons), V (mute).
function isPlayerKey(key, e) {
  if (key === 'Escape' || key === 'Tab' || key === ' ') return true;
  if (e.shiftKey) return /^Digit[124]$/.test(e.code);
  return ['1', '2', '3', '4', '5', '6', 'q', 'w', 'e', 'r', 'v'].includes(key);
}

// A text field (the debug panel's inputs), where Tab keeps moving focus as usual.
function isTextField(el) {
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

// Q / W / E / R (SUMMON_KEYS): the summon shortcuts, Combat only (ignored in Prep, on the map, in ENDING).
function summonShortcut(key) {
  const kind = Object.keys(C.SUMMON_KEYS).find((k) => C.SUMMON_KEYS[k] === key);
  if (kind) interaction.onSummonKey(kind);
}

// Debug L on the map (M2g §4): the map from a new seed; the run goes on if its current node is
// still in the same row, else a new run starts.
function debugNewMap() {
  if (!regenerateMap(game.run, makeRandomSeed())) startNewRun();
  view.mapHover = null;
}

// Debug Shift+P on the map (M2p §6): learn a random unknown pattern, weighted as when found
// (seeded from the run seed and how many are known).
function debugLearnPattern() {
  const id = randomUnknownPattern(createRng(game.run.seed + 104729 * (knownPatterns().length + 1)));
  if (id && learnPattern(id)) game.mapMessage = { text: `Pattern learned: ${patternName(id)}`, age: 0 };
}

// Debug key I on the map (M2e §6): a random unowned item joins the run (seeded from the run seed),
// crafted ones included so every item can be tried (M2p).
function debugAddItem() {
  if (game.state !== GameState.MAP) return;
  const id = randomUnownedItem(game.run, createRng(game.run.seed + 7919 * (game.run.items.length + 1)), { anyItem: true });
  if (id) addItem(game.run, id);
}

// On page load: the title screen, then the menu (START); ?level= (the map editor's Play this level)
// goes straight to that level instead.
if (hasDevParam('level')) {
  newRun(game);
  playLevelFromUrl();
} else {
  front.showTitle();
}

// M4a §5.6: index.html?level=<id> (the map editor's Play this level) goes straight to that level's
// Prep, in a new run of its region, with the run's starting resources; &debugResources adds the
// debug grant (debug G). The run treats it as entering that level's map node, if any.
function playLevelFromUrl() {
  const levelId = devParam('level');
  if (!levelId) return;
  const level = C.LEVELS[levelId];
  if (!level) {
    console.warn(`?level=${levelId}: no such level`);
    return;
  }
  if (level.region !== game.run.regionId) enterRegion(game.run, level.region);
  const node = game.run.map.nodes.find((n) => n.levelId === levelId);
  if (node) game.run.currentNodeId = node.id;
  game.encounterStart = { levelId, resources: { ...game.run.inventory } };
  restart(game.encounterStart);
  if (hasDevParam('debugResources')) grantResources(game);
}

// ---------------------------------------------------------------------------
// Loop: fixed simulation step via accumulator, one render per animation frame.
// ---------------------------------------------------------------------------
let lastTime = performance.now();
let accumulator = 0;

// H3: a stage whose ground is slow to build shows "Preparing the stage..." for that moment instead of
// a frozen frame. Frame 1 puts the screen up (it paints before the next), frame 2 builds the ground,
// frame 3 draws the stage and takes the screen down (the same paint, so nothing flickers). The game
// doesn't run meanwhile, and the build's time isn't game time.
let preparing = null; // { scene, built } while a stage is being prepared
function prepareStage() {
  if (preparing?.built) {
    preparing = null;
    hideLoadScreen();
    return false; // this frame runs and draws the stage
  }
  if (preparing) {
    renderer.prepareScene(preparing.scene);
    preparing.built = true;
    lastTime = performance.now();
    return true;
  }
  const scene = [GameState.PREP, GameState.COMBAT].includes(game.state) ? game.scene : null;
  if (!renderer.needsPreparing(scene)) return false;
  preparing = { scene, built: false };
  showPreparing();
  return true;
}

function frame(now) {
  if (hasCrashed()) return; // H4: the error screen is up; the game stops here (nothing more is saved)
  if (prepareStage()) {
    requestAnimationFrame(frame);
    return;
  }
  const realDt = Math.min((now - lastTime) / 1000, C.MAX_FRAME_DT);
  lastTime = now;
  if (realDt > 0) view.fps = view.fps * 0.9 + (1 / realDt) * 0.1;

  if (game.state !== GameState.COMBAT) resetChosenSpeed(); // every battle's Combat starts at ×1 (M2m §1)
  clock.speed = game.state === GameState.COMBAT ? chosenSpeed() : 1; // M2k §1.2
  // M5a §3.1: a dialogue pauses the game underneath. One that became due since the last frame (a
  // map node's prepStart, an item bought) opens before any simulation runs.
  // The title, menu and pause menu stop the game underneath (and no dialogue opens over them).
  // G4: so does a tutorial tip in Combat.
  // H6: the player clicked elsewhere on the page (the itch page around the game): "Click to continue",
  // and the game waits, in a run (not on the title or menu).
  const away = !gameHasFocus() && !!game.run && game.state !== GameState.START;
  focusLost.hidden = !away;
  const frozen = clock.paused || away || front.isOpen() || (tips.isOpen() && game.state === GameState.COMBAT);
  if (!front.isOpen()) openNextDialogue();
  // H7: time played, for the run summary: real time in the run, not on a menu or with the page left.
  if (game.run && !away && !front.isOpen() && game.state !== GameState.DEMO_END) runStats(game.run).playTime += realDt;
  if (!frozen && !isDialogueOpen()) accumulator += realDt * clock.speed;

  let steps = 0;
  while (!frozen && accumulator >= C.SIM_STEP && steps < C.MAX_STEPS_PER_FRAME && !isDialogueOpen()) {
    updateGame(game, C.SIM_STEP);
    accumulator -= C.SIM_STEP;
    steps++;
    openNextDialogue(); // e.g. battleWon / death, as the end delay ends: before the overlay is drawn
  }
  if (steps === C.MAX_STEPS_PER_FRAME) accumulator = 0; // drop backlog rather than spiral
  dialogueBox.update(now);
  view.dialogueOpen = isDialogueOpen(); // the UI holds back the Victory / Defeat overlay meanwhile
  tips.update(realDt, { blocked: isDialogueOpen() || front.isOpen(), paused: clock.paused || away }); // G4
  view.tipLine = view.debug ? tips.debugLine() : '';

  // Hover is re-picked every frame so it stays correct when objects change under a still cursor.
  view.pointer = input.mouse.inside ? { x: input.mouse.x, y: input.mouse.y } : null;
  if (view.aiming && potionUseBlocker(game, view.aiming.slot)) view.aiming = null; // Potions §4.4: the flask can't be thrown now (the battle ended)
  if (view.dialogueOpen) {
    view.hover = null; // M5a §3.3: nothing under the dialogue reacts to the pointer
    view.mapHover = null;
    canvas.style.cursor = 'default';
  } else if (isPlaceScene(game.state) || game.state === GameState.CROSSING || game.state === GameState.DEMO_END) {
    view.hover = null; // M2n §4, M2p §4: the scene's controls are HTML (M3a §3: and the crossing dialog's)
    view.mapHover = null;
    canvas.style.cursor = 'default';
  } else if (game.state === GameState.MAP) {
    // Map (M2a §4.3): the available node under the pointer, with a soft tick on entering one.
    view.hover = null;
    const mapHover = input.mouse.inside ? availableNodeAt(game.run, input.mouse) : null;
    if (mapHover && mapHover !== view.mapHover) events.emit('mapNodeHover', { nodeId: mapHover });
    view.mapHover = mapHover;
    canvas.style.cursor = mapHover ? 'pointer' : 'default';
  } else {
    view.mapHover = null;
    view.hover = input.mouse.inside ? pick(game, input.mouse) : null;
    // Placement: crosshair, except over a valid Bough Double target (pointer).
    const placing = game.action.state === ActionState.SUMMON_PLACEMENT;
    const interactive = isInteractive(game, view.hover) && (!placing || game.action.target === 'double');
    canvas.style.cursor = view.aiming ? 'crosshair' : interactive ? 'pointer' : placing ? 'crosshair' : 'default';
  }

  // M2d §2.2: HUD counter positions for the field sweep, measured at the start of each sweep.
  view.resourceTargets = game.sweep ? (view.resourceTargets ?? ui.resourceTargets()) : null;
  renderer.render(game, view);
  ui.update(game, clock, view);
  demoEndScreen.update(game);
  equipPanel.update(game);
  potionPanel.update(game);
  potionBelt.update(game, view.aiming?.slot ?? null);
  updateSceneFade(Math.max(traderScreen.update(game), tinkerScreen.update(game), villageScreen.update(game)));
  front.update(game);
  autosave();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
