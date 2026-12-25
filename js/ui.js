// HTML UI: HUD strip, resource panel, tooltips, contextual menu, Victory/Defeat overlay
// and debug panel. Reads game state; reports clicks through callbacks. Menu and hover
// state live in `view` (UI state, not simulation).

import * as C from './config.js';
import { GameState, ActionState, WaveState } from './states.js';
import { laneStats, expectedResources, candidateProblems } from './scene.js';
import { routeBand, generateLayout } from './layout.js';
import { zoneIds, zoneQuota, zoneCandidates, quotaTotals } from './zones.js';
import { corridorWidth, featureMix, stuckTime, levelWaves, waveTotals, levelTotals, regionTwist, laneMinTurretSlots, occupiedRadius } from './levelSettings.js';
import { waveCount, waveEnemiesLeft } from './systems/waveSystem.js';
import { meleeInterval } from './systems/druidMeleeSystem.js';
import { createRng } from './rng.js';
import { RESOURCE_ICON_SVG } from './icons.js';
import { costRowsElement, costRowsKey, costRowData } from './costRows.js';
import { portraitCanvas } from './render/portraits.js';
import { canAfford, RESOURCE_KEYS, MATERIAL_KEYS, resourceName, formatCost } from './resources.js';
import { canStartBuild, summonAvailability, summonMax, isTravelling, SUMMONS } from './systems/actionSystem.js';
import { isDoubleTargeting, isDoubleTarget, doubleOnSlot, doubleJob } from './systems/doubleSystem.js';
import { DoubleState } from './entities/boughDouble.js';
import { AttackState } from './entities/enemy.js';
import { turretOnSlot } from './systems/buildSystem.js';
import { buildCost, levelStats, levelRange, levelName, nextLevelStats, maxLevel, turretType, TURRET_TYPE_KEYS, buildableTypes, turretMaxHp, isDamaged, isWallType, wallStats, wallReach } from './entities/turret.js';
import { wallPlacementOpen, wallMaxHp } from './systems/wallSystem.js';
import { isStepMode, stepCost, stepParts, canVisit, anyVisitable, routePreview, calibrationFigures, affordableTurretTypes } from './systems/stepSystem.js';
import { enemyTotals, waveCounts } from './game.js';
import { isMuted, soundStats, audioStatus } from './audio.js';
import { chosenSpeed } from './gameSpeed.js';
import { isRunComplete, mapNode, nodeRadius, deathLoss, nextRegionId } from './run.js';
import { potionName, potionOrder } from './potions.js';
import { raisedCount } from './systems/bogKingSystem.js';
import { resolveStats, changedStats, statLabel } from './stats.js';
import { drawSlotIcon, drawScrollIcon } from './render/items.js';
import { knownPatterns, newPatterns, totalPatterns, patternGrade, knownPotionRecipes, totalPotionRecipes } from './patterns.js';
import { resourcePrice, sellBundle, shopSummary, cheapResources } from './trade.js';
import { currentDeal } from './visit.js';
import { craftableCount, craftBlocker } from './tinker.js';
import { dialogueChoices, dialogueDebugLines } from './dialogue.js';
import { tipChoices } from './tips.js';

const RESOURCE_LABELS = Object.fromEntries(Object.entries(C.RESOURCES).map(([k, r]) => [k, r.name])); // full names (data/resources.csv)
// "Pits 3  Reeds 0  Feathers 2  Boughs 1": every resource, in display order (debug panel).
const resourceLine = (o) => RESOURCE_KEYS.map((k) => `${resourceName(k, 2)} ${o[k] ?? 0}`).join('  ');
const POPUP_GAP = 16; // px between a world object and its tooltip/menu

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(Math.floor(s % 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

// Static layout lines for the debug panel: lane lengths/travel times and expected resources.
function layoutDebugLines(scene) {
  const lines = ['', `Lanes (unopposed, wolf speed; target ×${C.LANE_LENGTH_FACTOR.toFixed(2)}):`];
  for (const lane of scene.lanes) {
    const st = laneStats(scene, lane);
    lines.push(`  ${lane.name.padEnd(12)}${Math.round(st.length)} px  ${st.travelTime.toFixed(1)} s  ×${st.factor.toFixed(2)}`);
  }
  // M1c §2: candidate validation summary (details are in the console and drawn red in the overlay).
  const failing = [...new Set(candidateProblems(scene).map((p) => p.index))];
  lines.push('', `Candidates: ${scene.candidates.length}, ${failing.length ? `failing validation: #${failing.join(' #')}` : 'all valid'}`);
  const res = expectedResources(scene.level);
  lines.push('', 'Search all features (avg):');
  lines.push(`  ${resourceLine(res)}`);
  lines.push(`  Search time ${res.searchTime.toFixed(1)} s`);
  return lines;
}

// Per-type enemy figures (M1e §6): wolves and Bears separately.
function enemyDebugLines(game) {
  return Object.entries(game.enemyCounts).map(([type, c]) => {
    const name = C.ENEMY_TYPES[type].plural;
    return `${`${name}:`.padEnd(14)} spawned ${c.spawned}/${waveCounts(game)[type] ?? 0}  alive ${c.alive}  killed ${c.killed}`;
  });
}

// Grim traits this battle (M2l §4): damage armor blocked, splash damage on summons, HP healed by lifesteal.
function traitDebugLine(game) {
  const s = game.traitStats;
  if (!s) return 'Grim traits: —';
  const n = (v) => (Number.isInteger(v) ? v : v.toFixed(2));
  return `Grim traits: armor blocked ${n(s.armorBlocked)}  splash ${n(s.splashDamage)}  lifesteal healed ${n(s.lifestealHealed)}\n`
    + `Level 5:     Twin shot 2nd pebbles ${n(s.twinShotDamage)}  Corrosion extra ${n(s.corrosionExtra)}\n` // M2m §3
    + `Rising dead: ${regionTwist(game.scene.level, 'risingDead') ? 'on' : 'off'}  rises ${s.rises}  burned to ash ${s.burnedToAsh}  bodies waiting ${game.bodies.length}
` // M3b §6
    + valeDebugLine(game);
}

// M6b: shields, hunters and turret HP this battle.
function valeDebugLine(game) {
  const shielded = game.enemies.filter((e) => e.statuses.shielded).length;
  const throwing = game.enemies.filter((e) => e.throwing).length;
  const damaged = game.turrets.filter((t) => isDamaged(t)).map((t) => `${t.type} ${Math.ceil(t.hp)}/${turretMaxHp(t)}`).join(', ');
  return `Vale:        shield absorbed ${Math.round(game.traitStats.shieldAbsorbed)}  shielded ${shielded}  hunters throwing ${throwing}  spears ${game.spears.length}  `
    + `wrecked ${game.turretsWrecked}  repairs ${game.doubleStats.repairs ?? 0}  damaged: ${damaged || 'none'}\n`
    + twistDebugLine(game) + '\n' + wallDebugLine(game);
}

// M6d §2: each Scale Bulwark's wall (HP or regrow timer), the enemies held at walls, thorns damage.
function wallDebugLine(game) {
  const walls = game.turrets.filter((t) => t.wall).map((t) => (t.wall.up ? `#${t.id} L${t.level} ${Math.ceil(t.wall.hp)}/${wallMaxHp(t)}` : `#${t.id} L${t.level} regrows ${Math.max(0, t.wall.regrowIn).toFixed(1)} s`));
  const ids = new Set(game.turrets.filter((t) => t.wall?.up).map((t) => t.wall.id));
  const held = game.enemies.filter((e) => ids.has(e.blockedBy)).length;
  return `Walls:       ${walls.join('  ') || 'none'}  held ${held}  thorns ${Math.round(game.damageStats.thorns ?? 0)}`;
}

// M6c §1.5, §2.4: hidden spots found / still hidden, and camouflaged hunters hidden / revealed.
function twistDebugLine(game) {
  const spots = game.hiddenSpots ?? [];
  const found = spots.filter((s) => s.revealed && !s.cleared).length;
  const cleared = spots.filter((s) => s.cleared).length;
  const camo = game.enemies.filter((e) => e.camoShow !== undefined);
  return `Vale twists: hidden spots ${spots.length}  revealed ${found}  still hidden ${spots.length - found - cleared}  cleared at Combat ${cleared}  `
    + `camouflaged hunters ${camo.filter((e) => e.camouflaged).length} hidden / ${camo.filter((e) => !e.camouflaged).length} revealed`;
}

// Waves (M2i §7): the wave and its sub-state, this wave's spawned / alive / left, and the countdown.
function waveDebugLines(game) {
  const w = game.wave;
  if (!w) return [`Wave:     — (${waveCount(game)} waves, from Combat)`];
  const timer = w.state === WaveState.WAVE ? `wave time ${game.waveTime.toFixed(1)} s, last spawn at ${w.lastSpawnAt.toFixed(1)}` : `next in ${w.remaining.toFixed(1)} s`;
  const reason = w.state === WaveState.GAP ? `  gap: ${w.gapReason}` : '';
  return [
    `Wave:     ${w.index + 1} / ${waveCount(game)}  ${w.state}${reason}  ${timer}  (done ${w.cleared})`,
    `          spawned ${w.spawned}  alive ${game.enemies.length}  left ${waveEnemiesLeft(game)}`,
  ];
}

// Mini-bosses (M2c §4): spawned / alive / killed over every boss type, then each living one's
// HP and attack (counting to its next wind-up, or the wind-up timer).
function bossDebugLines(game) {
  const types = Object.keys(C.ENEMY_TYPES).filter((type) => C.ENEMY_TYPES[type].boss);
  const sum = (k) => types.reduce((a, type) => a + game.enemyCounts[type][k], 0);
  const lines = [`Bosses:   spawned ${sum('spawned')}  alive ${sum('alive')}  killed ${sum('killed')}`];
  for (const e of game.enemies.filter((x) => C.ENEMY_TYPES[x.type].boss)) {
    const t = C.ENEMY_TYPES[e.type];
    const attack = e.attack === AttackState.WINDUP
      ? `WIND-UP ${e.windupElapsed.toFixed(2)} / ${t.windupTime} s → ${e.windupTarget.kind === 'druid' ? 'Druid' : `summon #${e.windupTarget.id}`}`
      : `ready to wind up in ${Math.max(0, t.attackInterval - t.windupTime - e.sinceBlow).toFixed(1)} s`;
    lines.push(`  ${t.name} #${e.id}: HP ${Math.ceil(e.hp)} / ${e.maxHp}  ${attack}`);
    // M3b §5.2: the Bog King's raising and sinking.
    // M6b §5: egg sacs and relic pulses.
    if (t.baseType === 'broodmother') lines.push(`    lays an egg sac in ${Math.max(0, (t.variant === 'grim' ? C.GRIM_BROOD_EGG_INTERVAL : C.BROOD_EGG_INTERVAL) - (e.layTimer ?? 0)).toFixed(1)} s  (sacs about ${game.enemies.filter((x) => x.laidBy === e.id).length})`);
    if (t.baseType === 'highShaman') lines.push(`    relic pulse in ${Math.max(0, C.HIGH_SHAMAN_PULSE_INTERVAL - (e.pulseTimer ?? 0)).toFixed(1)} s  shield ${Math.round(e.statuses.shielded?.amount ?? 0)}  speeding ${game.enemies.filter((x) => x.auraMult > 1).length}`);
    if (t.baseType === 'ironOracle') lines.push(`    ${e.bound ? 'BOUND on his perch' : 'descending'}  Iron Call in ${Math.max(0, C.ORACLE_CALL_INTERVAL - (e.callTimer ?? 0)).toFixed(1)} s  (${game.enemies.filter((x) => x.calledBy === e.id).length} of his called about)`);
    if (t.baseType === 'bogKing') lines.push(`    raises Thralls in ${Math.max(0, C.BOG_KING_SUMMON_INTERVAL - (e.summonTimer ?? 0)).toFixed(1)} s  (${raisedCount(game, e)} / ${C.BOG_KING_SUMMON_MAX} of his about)  ${e.hasSunk ? 'has sunk' : 'sinks at half HP'}`);
  }
  // M6b §6: the relic pylons.
  if (game.pylons?.length) lines.push(`  Pylons: ${game.pylons.map((p) => (p.broken ? 'broken' : `${Math.ceil(p.hp)} / ${p.maxHp}`)).join('  ')}`);
  for (const en of game.bossEntrances) lines.push(`  ${C.ENEMY_TYPES[en.type].name} rises from ${en.lane.id} in ${Math.max(0, en.timer).toFixed(1)} s`);
  for (const sub of game.submerged) lines.push(`  ${C.ENEMY_TYPES[sub.enemy.type].name} under the bog: resurfaces in ${Math.max(0, sub.timer).toFixed(1)} s`);
  return lines;
}

// Druid melee timer (M1e §6): counting / ready (waiting for an attacker) / paused while busy.
function druidMeleeLine(game) {
  const t = `${game.druidMeleeTimer.toFixed(2)} / ${Number(meleeInterval(game).toFixed(2))} s`;
  if (game.state !== GameState.COMBAT) return `Druid melee: ${t}  (Combat only)`;
  if (game.action.state !== ActionState.IDLE) return `Druid melee: ${t}  paused — ${game.action.state}`;
  const s = game.druidStrike;
  // M1f §4: the strike in progress (wind-up / swing / recover), else counting or ready.
  const status = s
    ? `striking: ${s.impactAt !== null ? 'recover' : s.elapsed < C.STRIKE_WINDUP_TIME ? 'wind-up' : 'swing'}`
    : game.druidMeleeTimer >= meleeInterval(game) ? 'READY' : 'counting';
  const target = game.druidMeleeTargetId === null ? 'no attacker' : `target #${game.druidMeleeTargetId}`;
  return `Druid melee: ${t}  ${status}, ${target}`;
}

// Turret figures for this encounter (M1f §7): active clouds, and damage dealt by turret type
// and, for each type, by impacts vs clouds. Damage counts only HP actually removed.
function turretDebugLines(game) {
  const n2 = (v) => (Number.isInteger(v) ? v : v.toFixed(2));
  const s = game.damageStats;
  const lines = [`Clouds active: ${game.clouds.length}   Turrets: ${TURRET_TYPE_KEYS.map((t) => `${turretType(t).name} ${game.turrets.filter((x) => x.type === t).length}`).join(', ')}`];
  // Damage keys carry the level that dealt it, e.g. "toader:cloud:2" (M1h §4).
  const sum = (type, kind, level = null) => Object.entries(s)
    .filter(([k]) => k.startsWith(`${type}:${kind}:`) && (level === null || k.endsWith(`:${level}`)))
    .reduce((a, [, v]) => a + v, 0);
  for (const type of TURRET_TYPE_KEYS) {
    const impact = sum(type, 'impact');
    const cloud = sum(type, 'cloud');
    const burn = sum(type, 'burn'); // M2o §5: Cinderjaw burns
    const split = turretType(type).attack === 'cloud' ? `  (impacts ${impact}, clouds ${cloud})`
      : turretType(type).attack === 'cone' ? `  (hits ${impact}, burns ${n2(burn)}, Wildfire spreads ${game.traitStats?.wildfireSpreads ?? 0})` : '';
    lines.push(`  damage ${turretType(type).name.padEnd(16)} ${n2(impact + cloud + burn)}${split}`);
    if (turretType(type).attack === 'cloud') {
      // Toader by level (M1h §4): impact + cloud damage from shots fired at each level.
      const byLevel = Array.from({ length: maxLevel(type) }, (_, i) => i + 1)
        .map((l) => `L${l} ${sum(type, 'impact', l) + sum(type, 'cloud', l)} (${sum(type, 'impact', l)} + ${sum(type, 'cloud', l)})`);
      lines.push(`    by level: ${byLevel.join('  ')}`);
    }
  }
  lines.push(`  damage ${'Squirrels'.padEnd(16)} ${s.squirrel ?? 0}`); // M1h §4: counter-attacks
  return lines;
}

// Enemy drop figures for this encounter (M1d §3).
function dropDebugLines(game) {
  const { dropped, collected, lost } = game.dropStats;
  const sum = (o) => RESOURCE_KEYS.reduce((a, k) => a + o[k], 0);
  const per = resourceLine;
  const mire = regionTwist(game.scene.level, 'sinkingDrops') ? `  lost to the mire ${sum(lost)}` : ''; // M3b §6
  return [
    `Drops (×${game.dropMult}, X toggles): dropped ${sum(dropped)}  collected ${sum(collected)}  on field ${game.drops.length}${mire}`,
    `  dropped:   ${per(dropped)}`,
    `  collected: ${per(collected)}`,
  ];
}

// Bough figures and Double jobs this encounter (M1i §4).
function doubleDebugLines(game) {
  const s = game.doubleStats;
  return [`Boughs: gained ${s.boughsGained}  spent ${s.boughsSpent}   Doubles active ${game.doubles.length}/${game.stats['double.max']}  `
    + `jobs completed ${s.completed}  cancelled ${s.cancelled}`];
}

// Sounds played / skipped by minGap or maxVoices over the last few seconds (M1g §5).
function soundDebugLines() {
  const stats = soundStats();
  const lines = ['', `Sound: ${audioStatus()}  (V mutes)  last ${C.SOUND_STATS_WINDOW} s — played / skipped gap / skipped cap`];
  for (const [name, s] of Object.entries(stats)) {
    lines.push(`  ${name.padEnd(14)} ${String(s.played).padStart(3)} / ${String(s.gap).padStart(3)} / ${String(s.cap).padStart(3)}`);
  }
  if (lines.length === 2) lines.push('  (none)');
  return lines;
}

// This run's layout lines for the debug panel (M1c §6.3, M1b §8). Recomputed each frame;
// the layout only changes on restart.
// Feature-route cost over many seeded layouts (M1j §6), computed once: { median, min, max, n }.
const TYPICAL_ROUTE_SEEDS = 40;
const typicalRoutes = {}; // per level

function typicalRouteCost(scene) {
  if (typicalRoutes[scene.levelId]) return typicalRoutes[scene.levelId];
  const costs = [];
  for (let seed = 1; seed <= TYPICAL_ROUTE_SEEDS; seed++) costs.push(generateLayout(createRng(seed), scene, { quiet: true }).routeCost);
  costs.sort((a, b) => a - b);
  typicalRoutes[scene.levelId] = { median: costs[Math.floor(costs.length / 2)], min: costs[0], max: costs[costs.length - 1], n: costs.length };
  return typicalRoutes[scene.levelId];
}

// Zones (M1j §6): per zone its candidates and quota (turret slots, resource spots, vacant), with
// this run's actual roles in brackets; totals derived from the quotas; typical route cost.
function zoneDebugLines(game, scene) {
  const roles = game.layout.roles;
  const lines = ['', 'Zones   cand  turret  feature  vacant   (this run: T / F / V)'];
  const level = scene.level;
  for (const zone of zoneIds(level)) {
    const q = zoneQuota(level, zone);
    const mine = zoneCandidates(level, zone).map((i) => roles[i].kind);
    const n = (k) => mine.filter((r) => r === k).length;
    lines.push(`  ${zone.padEnd(5)} ${String(mine.length).padStart(4)} ${String(q.turret).padStart(7)} ${String(q.feature).padStart(8)} ${String(q.vacant).padStart(7)}`
      + `   (${n('slot')} / ${n('feature')} / ${n('vacant')})${level.zoneQuotaOverrides[zone] ? '  override' : ''}`);
  }
  const t = quotaTotals(level);
  lines.push(`  total ${String(t.candidates).padStart(4)} ${String(t.turret).padStart(7)} ${String(t.feature).padStart(8)} ${String(t.vacant).padStart(7)}`);
  const r = typicalRouteCost(scene);
  lines.push(`  Feature route over ${r.n} seeds: median ${r.median} steps (${r.min}–${r.max}) vs stepBudget ${level.stepBudget}`);
  return lines;
}

function runDebugLines(game, scene) {
  const L = game.layout;
  const band = routeBand(scene.level);
  const failures = Object.entries(L.failures).map(([k, n]) => `${k.replace('coverage:', 'cover ')} ${n}`).join(' · ') || 'none';
  const lines = ['', `Layout: zone-based, ${L.randomised ? 'randomised' : `FIXED (RANDOMISE_LAYOUT false, seed ${C.FIXED_LAYOUT_SEED})`}  attempts ${L.attempts}/${C.MAX_LAYOUT_ATTEMPTS}  (L = new seed)`];
  lines.push(`  failed constraints over all attempts: ${failures}`);
  lines.push(`  Lane coverage (min ${laneMinTurretSlots(scene.level)}): ${scene.lanes.map((lane) => `${lane.name} ${L.coverage[lane.id]}`).join(' · ')}`);
  lines.push(`  Feature route ${L.routeCost} steps  (band ${Math.ceil(band.min)}–${Math.floor(band.max)})`);
  if (L.fallback) lines.push(`  ⚠ FALLBACK: best failed attempt used — fails ${L.failed.join(', ')}`);
  lines.push(...zoneDebugLines(game, scene));

  // M1b §8: greedy nearest-neighbour routes from home, for tuning the level's stepBudget.
  const cal = calibrationFigures(game);
  const budget = scene.level.stepBudget;
  const ratio = cal.featuresAndSlots.steps / budget;
  lines.push('', `Step calibration (greedy from home, budget ${budget}):`);
  lines.push(`  ${cal.features.visits} features            ${cal.features.steps} steps`);
  lines.push(`  + ${C.CALIBRATION_SLOT_COUNT} nearest slots (${cal.featuresAndSlots.visits})  ${cal.featuresAndSlots.steps} steps`);
  lines.push(`  = ${ratio.toFixed(2)} × budget (target ≈ ${C.CALIBRATION_TARGET_RATIO}; budget for target ${Math.round(cal.featuresAndSlots.steps / C.CALIBRATION_TARGET_RATIO)})`);
  return lines;
}

// Place a popup beside a world-space anchor: to the right, or to the left if it would
// leave the stage; kept below the HUD strip and above the bottom edge.
function placeBeside(popup, x, y, halfWidth) {
  const w = popup.offsetWidth;
  const h = popup.offsetHeight;
  const minTop = C.HUD_STRIP_HEIGHT + 8;
  const clampTop = (t) => Math.max(minTop, Math.min(C.STAGE_HEIGHT - h - 8, t));
  let left = x + halfWidth + POPUP_GAP;
  let top = clampTop(y - h / 2);
  if (left + w > C.STAGE_WIDTH - 8) left = x - halfWidth - POPUP_GAP - w;
  if (left < 8) {
    // Too wide for either side (e.g. three build cards by a central slot): centre it over or under the slot instead.
    left = Math.max(8, Math.min(C.STAGE_WIDTH - w - 8, x - w / 2));
    const below = y + halfWidth + POPUP_GAP;
    top = below + h <= C.STAGE_HEIGHT - 8 ? below : clampTop(y - halfWidth - POPUP_GAP - h);
  }
  popup.style.left = `${left}px`;
  popup.style.top = `${top}px`;
}

// callbacks: { onStartCombat(), onEndButton(), onMenuAction(), onSummonCard(), onToggleMute(), onCallNextWave() }
export function createUI(callbacks) {
  // Static layout lines of each level's scene, built once per level.
  const layoutLinesByLevel = {};
  const layoutLinesFor = (scene) => (layoutLinesByLevel[scene.levelId] ??= layoutDebugLines(scene));
  const el = {
    hud: document.getElementById('hud'),
    levelName: document.getElementById('level-name'),
    levelNameTitle: document.getElementById('level-name-title'),
    levelNameStage: document.getElementById('level-name-stage'),
    phase: document.getElementById('hud-phase'),
    timer: document.getElementById('hud-timer'),
    steps: document.getElementById('hud-steps'),
    stepsBar: document.getElementById('hud-steps-bar'),
    stepsFill: document.getElementById('hud-steps-fill'),
    stepsPreview: document.getElementById('hud-steps-preview'),
    stepsText: document.getElementById('hud-steps-text'),
    wolves: document.getElementById('hud-wolves'),
    hpFill: document.getElementById('hud-hp-fill'),
    hpText: document.getElementById('hud-hp-text'),
    res: {
      gold: document.getElementById('res-gold'), // M3e §2.1
      pits: document.getElementById('res-pits'),
      reeds: document.getElementById('res-reeds'),
      feathers: document.getElementById('res-feathers'),
      boughs: document.getElementById('res-boughs'),
      shells: document.getElementById('res-shells'),
      peat: document.getElementById('res-peat'),
      scales: document.getElementById('res-scales'), // M6d §1
    },
    startCombat: document.getElementById('btn-start-combat'),
    mute: document.getElementById('btn-mute'),
    speed: document.getElementById('hud-speed'),
    endOverlay: document.getElementById('end-overlay'),
    endTitle: document.getElementById('end-title'),
    endStats: document.getElementById('end-stats'),
    endCarry: document.getElementById('end-carry'),
    endCarryRows: document.getElementById('end-carry-rows'),
    endGathered: document.getElementById('end-gathered'),
    endGatheredRows: document.getElementById('end-gathered-rows'),
    endMessage: document.getElementById('end-message'),
    restart: document.getElementById('btn-restart'),
    abandon: document.getElementById('btn-abandon'),
    endLoss: document.getElementById('end-loss'),
    endLossRows: document.getElementById('end-loss-rows'),
    endLossItems: document.getElementById('end-loss-items'),
    crossing: document.getElementById('crossing-dialog'),
    crossingTitle: document.getElementById('crossing-title'),
    crossingText: document.getElementById('crossing-text'),
    cross: document.getElementById('btn-cross'),
    tooltip: document.getElementById('tooltip'),
    menu: document.getElementById('menu'),
    menuHeader: document.getElementById('menu-header'),
    menuOptions: document.getElementById('menu-options'),
    menuInfo: document.getElementById('menu-info'),
    summonPanel: document.getElementById('summon-panel'),
    modeBanner: document.getElementById('mode-banner'),
    uiLayer: document.getElementById('ui-layer'),
    bossBar: document.getElementById('boss-bar'),
    bossName: document.getElementById('boss-name'),
    bossFill: document.getElementById('boss-bar-fill'),
    bossHp: document.getElementById('boss-hp'),
    bossPips: document.getElementById('boss-pips'), // M6b §6
    bossBanner: document.getElementById('boss-banner'),
    itemFound: document.getElementById('item-found'),
    itemFoundIcon: document.getElementById('item-found-icon'),
    itemFoundText: document.getElementById('item-found-text'),
    hudItem: document.getElementById('hud-item'),
    hudItemIcon: document.getElementById('hud-item-icon'),
    endFound: document.getElementById('end-found'),
    endFoundLine: document.getElementById('end-found-line'),
    endFoundHint: document.getElementById('end-found-hint'),
    debugPanel: document.getElementById('debug-panel'),
    debugBox: document.getElementById('debug-box'),
    mapMessage: document.getElementById('map-message'),
    wavePreview: document.getElementById('wave-preview'),
    wavePreviewTitle: document.getElementById('wave-preview-title'),
    wavePreviewEntries: document.getElementById('wave-preview-entries'),
    nextWave: document.getElementById('btn-next-wave'),
  };

  el.hud.style.height = `${C.HUD_STRIP_HEIGHT}px`;
  // Resource icons from the shared definition (M1d §1.3), also used for drops on the canvas.
  // Gold keeps the full size; the materials' grid uses smaller icons.
  for (const icon of document.querySelectorAll('.res-icon')) {
    icon.innerHTML = RESOURCE_ICON_SVG[icon.dataset.resource];
    const size = icon.closest('#hud-resources') ? C.HUD_MATERIAL_ICON_SIZE : C.RESOURCE_ICON_SIZE;
    icon.style.width = `${size}px`;
    icon.style.height = `${size}px`;
  }
  el.stepsBar.style.setProperty('--blink-period', `${1 / C.STEP_BAR_BLINK_HZ}s`);
  el.startCombat.addEventListener('click', () => {
    callbacks.onStartCombat();
    el.startCombat.blur(); // so Space (Call next wave) doesn't press it again
  });
  el.nextWave.addEventListener('click', () => {
    callbacks.onCallNextWave();
    el.nextWave.blur();
  });
  el.restart.addEventListener('click', () => callbacks.onEndButton());
  el.abandon.addEventListener('click', () => callbacks.onAbandon()); // M3a §4
  el.cross.addEventListener('click', () => { el.cross.disabled = true; callbacks.onCross(); }); // M3a §3
  el.mute.addEventListener('click', () => {
    callbacks.onToggleMute();
    el.mute.blur(); // so Space / Enter later don't toggle it again
  });
  // One button cycling through the speeds (×1, ×2, ×4).
  el.speed.addEventListener('click', () => {
    const speeds = C.SIM_SPEEDS;
    callbacks.onSetSpeed(speeds[(speeds.indexOf(chosenSpeed()) + 1) % speeds.length]);
    el.speed.blur();
  });
  // Menu option buttons are created per menu (see updateMenu); clicks report the option index.
  // The whole option card is the click target (M1f §2), button or not.
  // A tile that can't be chosen (unaffordable, no steps, or info only) just shakes.
  el.menu.addEventListener('click', (e) => {
    const tile = e.target.closest('.menu-tile');
    if (tile) chooseTile(Number(tile.dataset.option));
  });
  function chooseTile(index) {
    const o = shownOptions[index];
    if (!o) return;
    if (o.disabled) shakeTile(el.menuOptions.children[index]);
    else callbacks.onMenuAction(index);
  }
  // Summon panel (M2q): a card does what its shortcut does, greyed out or not (a denied summon says why).
  el.summonPanel.addEventListener('click', (e) => {
    const card = e.target.closest('.menu-option');
    if (card) callbacks.onSummonCard(Object.keys(SUMMONS)[Number(card.dataset.option)]);
  });
  // Which tile the pointer is over (its details, and the build menu's range preview, M1f §5.2), and
  // the one last picked by key (1-6), shown when nothing is hovered.
  const menuPick = { hover: null, key: null };
  el.menu.addEventListener('mouseover', (e) => {
    const tile = e.target.closest('.menu-tile');
    menuPick.hover = tile ? Number(tile.dataset.option) : null;
  });
  el.menu.addEventListener('mouseleave', () => { menuPick.hover = null; });
  let shownOptions = []; // the open menu's options, as last drawn

  let lastState = null;
  let tooltipKey = null;
  let menuKey = null;

  function update(game, clock, view) {
    // Phase change closes any open menu (§16.2).
    if (game.state !== lastState) {
      if (lastState !== null) view.menu = null;
      lastState = game.state;
    }
    if (view.wallPlacement && !wallPlacementOpen(game, view.wallPlacement)) view.wallPlacement = null; // M6d §2.4
    updateHud(el, game);
    updateSpeedButtons(el, game);
    updateStepBar(el, game, view);
    tooltipKey = updateTooltip(el, game, view, tooltipKey);
    ({ key: menuKey, options: shownOptions } = updateMenu(el, game, view, menuKey, menuPick));
    updateSummonPanel(el, game, view);
    const placing = game.action.state === ActionState.SUMMON_PLACEMENT;
    el.modeBanner.hidden = !placing;
    if (placing) {
      setText(el.modeBanner, isDoubleTargeting(game)
        ? 'Bough Double — click a highlighted slot or turret · Esc / right-click to cancel'
        : `Placing ${SUMMONS[game.action.target].name} — click the battlefield to place · Esc / right-click to cancel`);
    }
    updateEndOverlay(el, game, view);
    updateCrossing(el, game);
    updateLevelName(el, game, view);
    updateBoss(el, game);
    updateWavePreview(el, game);
    updateFoundItem(el, game);
    updateMapMessage(el, game);
    updateDebugPanel(el, game, clock, view, layoutLinesFor(game.scene), game.scene);
    if (view.debug) updateSpawnLanes(game.scene);
  }

  // Stage coordinates of each HUD resource icon (M2d §2.2: where swept items fly to).
  function resourceTargets() {
    const stageRect = document.getElementById('stage').getBoundingClientRect();
    const s = stageRect.width / C.STAGE_WIDTH;
    const out = {};
    for (const icon of document.querySelectorAll('#hud .res-icon')) {
      const r = icon.getBoundingClientRect();
      out[icon.dataset.resource] = { x: (r.left + r.width / 2 - stageRect.left) / s, y: (r.top + r.height / 2 - stageRect.top) / s };
    }
    return out;
  }

  // M2p §6: pattern debug buttons; Forget asks for confirmation inside the panel.
  const confirmForget = document.getElementById('debug-forget-confirm');
  const forgetBtn = document.getElementById('btn-forget-patterns');
  document.getElementById('btn-learn-patterns').addEventListener('click', (e) => { e.currentTarget.blur(); callbacks.onLearnAllPatterns(); });
  forgetBtn.addEventListener('click', () => { confirmForget.hidden = false; forgetBtn.hidden = true; });
  const closeConfirm = () => { confirmForget.hidden = true; forgetBtn.hidden = false; };
  document.getElementById('btn-forget-yes').addEventListener('click', () => { callbacks.onForgetAllPatterns(); closeConfirm(); });
  document.getElementById('btn-forget-no').addEventListener('click', closeConfirm);

  // M5a §5: dialogue debug: forget the seen lists; play any dialogue (with its trigger's characters).
  document.getElementById('btn-forget-dialogues').addEventListener('click', (e) => { e.currentTarget.blur(); callbacks.onForgetDialogues(); });
  // G4: forget the seen tips (as Settings' Reset tips, without asking): each shows again at its next moment.
  document.getElementById('btn-forget-tips').addEventListener('click', (e) => { e.currentTarget.blur(); callbacks.onForgetTips(); });
  const playSelect = document.getElementById('debug-play-dialogue');
  for (const { id, label } of dialogueChoices()) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    playSelect.append(option);
  }
  playSelect.addEventListener('change', () => {
    const id = playSelect.value;
    playSelect.value = '';
    playSelect.blur(); // so the game's keys work again
    if (id) callbacks.onPlayDialogue(id);
  });
  // G4: preview any tutorial tip now (nothing marked seen).
  const tipSelect = document.getElementById('debug-show-tip');
  for (const { id, label } of tipChoices()) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    tipSelect.append(option);
  }
  tipSelect.addEventListener('change', () => {
    const id = tipSelect.value;
    tipSelect.value = '';
    tipSelect.blur();
    if (id) callbacks.onShowTip(id);
  });

  // M6a §5: Jump to region (any region's map, keeping resources and items) and Spawn enemy (any
  // type, with the count and lane beside it; the lanes are the current level's).
  const option = (select, value, label) => {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    select.append(o);
  };
  const regionSelect = document.getElementById('debug-jump-region');
  const loadoutBox = document.getElementById('debug-jump-loadout'); // set resources to the region's debugLoadouts rows
  for (const id of C.REGION_ORDER) option(regionSelect, id, C.REGIONS[id].name);
  regionSelect.addEventListener('change', () => {
    const id = regionSelect.value;
    regionSelect.value = '';
    regionSelect.blur();
    if (id) callbacks.onJumpToRegion(id, loadoutBox.checked);
  });
  loadoutBox.addEventListener('change', () => loadoutBox.blur());
  const typeSelect = document.getElementById('debug-spawn-type');
  const countSelect = document.getElementById('debug-spawn-count');
  const laneSelect = document.getElementById('debug-spawn-lane');
  for (const id of Object.keys(C.ENEMY_TYPES)) option(typeSelect, id, `${C.ENEMY_TYPES[id].name}${C.ENEMY_TYPES[id].region ? ` (${C.ENEMY_TYPES[id].region})` : ''}`);
  for (const n of [1, 2, 3, 5, 10]) option(countSelect, n, `×${n}`);
  typeSelect.addEventListener('change', () => {
    const type = typeSelect.value;
    typeSelect.value = '';
    typeSelect.blur();
    if (type) callbacks.onSpawnEnemy(type, Number(countSelect.value), laneSelect.value || null);
  });
  for (const s of [countSelect, laneSelect]) s.addEventListener('change', () => s.blur());
  let laneLevel = null;
  function updateSpawnLanes(scene) {
    if (scene.levelId === laneLevel) return;
    laneLevel = scene.levelId;
    laneSelect.replaceChildren();
    option(laneSelect, '', 'random lane');
    for (const lane of scene.lanes) option(laneSelect, lane.id, lane.name);
  }

  // Keys 1-6 (main.js): pick that tile of an open build menu, as a click would. False when no build
  // menu is open or it has no such tile (the key then does its usual job).
  function pickMenuTile(view, index) {
    if (!view.menu || (view.menu.kind !== 'build' && view.menu.kind !== 'doubleBuild') || !shownOptions[index]) return false;
    menuPick.key = index;
    chooseTile(index);
    return true;
  }

  return { update, resourceTargets, pickMenuTile };
}

// M2p §3.3: the map's short message ("Pattern learned: …"), fading over its last third.
function updateMapMessage(el, game) {
  const m = game.state === GameState.MAP ? game.mapMessage : null;
  el.mapMessage.hidden = !m;
  if (!m) return;
  setText(el.mapMessage, m.text);
  el.mapMessage.style.opacity = String(Math.min(1, (C.MAP_MESSAGE_TIME - m.age) / (C.MAP_MESSAGE_TIME / 3)));
}

// The current Wilds' name, bottom-left (M2a §6): during Prep and Combat, and still through
// ENDING and under the Victory / Defeat overlay.
// M5a §3.1: hidden under a dialogue, where it would show beside the left name plate.
function updateLevelName(el, game, view) {
  const shown = !view.dialogueOpen && ![GameState.START, GameState.MAP, GameState.TRADER, GameState.TINKER, GameState.VILLAGE, GameState.CROSSING, GameState.DEMO_END].includes(game.state); // not in a place scene (M2n §4.2)
  el.levelName.hidden = !shown;
  if (shown) {
    setText(el.levelNameTitle, game.scene.level.name);
    setText(el.levelNameStage, stageLine(game.scene.level));
  }
}

// "a Crown Charm", but "Shoes" (a plural slot label takes no article).
const withArticle = (label) => (label.endsWith('s') ? label : `a ${label}`);

// Draw a slot-type silhouette into a small canvas, only when the slot changes.
// slot: a slot type, or 'pattern' for the scroll (M2p §3.2).
function paintSlotIcon(canvas, slot) {
  if (canvas.dataset.slot === slot) return;
  canvas.dataset.slot = slot;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (slot === 'pattern') drawScrollIcon(ctx, canvas.width / 2, canvas.height / 2, canvas.width * 0.92);
  else drawSlotIcon(ctx, slot, canvas.width / 2, canvas.height / 2, canvas.width * 0.92);
}

// Found items (M2e §3.2–3.3): the centred "You found a …!" message fading over its last third,
// the HUD reminder for the rest of the battle, and the Victory overlay line. Only the slot type is
// ever named, never the item.
function updateFoundItem(el, game) {
  const inBattle = [GameState.PREP, GameState.COMBAT, GameState.ENDING].includes(game.state);
  const m = inBattle ? game.itemMessage : null;
  el.itemFound.hidden = !m;
  if (m) {
    paintSlotIcon(el.itemFoundIcon, m.pattern ? 'pattern' : m.slot);
    setText(el.itemFoundText, m.pattern ? 'You found a Pattern!' : `You found ${withArticle(C.SLOT_TYPES[m.slot].label)}!`);
    el.itemFound.style.opacity = String(Math.min(1, (C.ITEM_FOUND_TIME - m.age) / (C.ITEM_FOUND_TIME / 3)));
  }
  // found: the item's slot type, or 'pattern' (M2p §3.2–3.3).
  const h = game.hiddenFind;
  const found = h?.found ? (h.kind === 'pattern' ? 'pattern' : C.ITEMS[h.itemId].slot) : null;
  el.hudItem.hidden = !(inBattle && found);
  if (inBattle && found) paintSlotIcon(el.hudItemIcon, found);
  el.hudItem.title = found === 'pattern' ? 'You found a pattern this battle' : 'You found an item this battle';
  const shownOnVictory = game.state === GameState.VICTORY && found;
  el.endFound.hidden = !shownOnVictory;
  if (shownOnVictory) {
    setText(el.endFoundLine, found === 'pattern' ? 'Found: a Pattern' : `Found: ${C.SLOT_TYPES[found].label}`);
    setText(el.endFoundHint, found === 'pattern' ? 'You will learn it on the road.' : 'Check your equipment on the map.');
  }
}

// The living mini-boss, if any (M2c §2.7): the first one spawned.
function livingBoss(game) {
  // M3b §5: the Bog King's bar before any mini-boss's.
  return game.enemies?.find((e) => C.ENEMY_TYPES[e.type].role === 'boss') ?? game.enemies?.find((e) => C.ENEMY_TYPES[e.type].boss) ?? null;
}

// Mini-boss HP bar while one is alive (from its spawn, not its first damage), and the arrival
// banner fading out over its last third (M2c §2.6–2.7).
// Wave preview (M2i §4.2): during the countdown and gaps, the next wave's number, countdown and
// enemies (icons with counts, an Ogre outlined in red), with Call next wave.
// Enemy types in display order: by base type, each followed by its variants (a Grim, M2l §2.1).
const PREVIEW_ORDER = ['wolf', 'thrall', 'spider', 'stirge', 'lizardman', 'hunter', 'shaman', 'bear', 'brute', 'giantLizard', 'ogre', 'knight', 'broodmother', 'highShaman', 'broodEgg', 'bogKing', 'ironOracle'];
function enemyDisplayOrder() {
  const rank = (type) => {
    const base = C.ENEMY_TYPES[type].baseType;
    const i = PREVIEW_ORDER.indexOf(base);
    return (i < 0 ? PREVIEW_ORDER.length : i) * 2 + (type === base ? 0 : 1);
  };
  return Object.keys(C.ENEMY_TYPES).sort((a, b) => rank(a) - rank(b));
}

function wavePreviewEntries(wave) {
  return enemyIconEntries(waveTotals(wave));
}

// Enemy icons with counts, in display order, from { type: count } (wave preview, map tooltip):
// each type's portrait with its full look, Grims included (M2l §2.1), a boss with its name.
function enemyIconEntries(totals) {
  const row = document.createDocumentFragment();
  for (const type of enemyDisplayOrder().filter((t) => totals[t])) {
    const t = C.ENEMY_TYPES[type];
    const entry = document.createElement('span');
    entry.className = t.boss ? 'wave-entry boss' : 'wave-entry';
    entry.append(portraitCanvas(type, C.WAVE_ICON_SIZE), t.boss ? `${t.name} ×${totals[type]}` : `×${totals[type]}`);
    row.append(entry);
  }
  return row;
}

function updateWavePreview(el, game) {
  const w = game.wave;
  const shown = game.state === GameState.COMBAT && w && w.state !== WaveState.WAVE;
  el.wavePreview.hidden = !shown;
  el.phase.hidden = shown; // the preview takes the wave label's and the clock's place in the strip
  if (shown) el.timer.hidden = true;
  if (!shown) return;
  setText(el.wavePreviewTitle, `Wave ${w.index + 1}/${waveCount(game)} · in ${Math.max(1, Math.ceil(w.remaining))}`);
  const key = `${game.levelId}:${w.index}`;
  if (el.wavePreviewEntries.dataset.key !== key) {
    el.wavePreviewEntries.dataset.key = key;
    el.wavePreviewEntries.replaceChildren(wavePreviewEntries(levelWaves(game.scene.level)[w.index]));
  }
}

// Start-up check (M2i §4.2): the preview must not cover any candidate location, in any level. It is
// measured with the level's largest wave (most icons).
export function checkWavePreview(scenes) {
  for (const scene of scenes) {
    for (const p of wavePreviewProblems(scene)) console.warn(`${scene.levelId}: ${p.problem}`);
  }
}

// The UI-area problems below return { index, problem } per candidate under the area (M4a §5.4: the
// map editor shows them too, passing r, its area measured once); they measure the game page's own
// HTML elements.
const underArea = (r, c, radius) => Math.hypot(c.x - Math.max(r.left, Math.min(c.x, r.right)), c.y - Math.max(r.top, Math.min(c.y, r.bottom))) < radius;

// The rectangle the wave preview covers in one level, in stage coordinates.
export function wavePreviewArea(scene) {
  const panel = document.getElementById('wave-preview');
  const entries = document.getElementById('wave-preview-entries');
  const wasHidden = panel.hidden;
  panel.hidden = false;
  document.getElementById('wave-preview-title').textContent = 'Wave 3/5 · in 6';
  const waves = levelWaves(scene.level);
  const widest = waves.reduce((a, w) => (Object.keys(waveTotals(w)).length > Object.keys(waveTotals(a)).length ? w : a), waves[0]);
  entries.replaceChildren(wavePreviewEntries(widest));
  // Stage coordinates (the panel sits in the HUD strip, inside the scaled stage).
  const stage = document.getElementById('stage').getBoundingClientRect();
  const s = stage.width / C.STAGE_WIDTH;
  const b = panel.getBoundingClientRect();
  const r = { left: (b.left - stage.left) / s, top: (b.top - stage.top) / s, right: (b.right - stage.left) / s, bottom: (b.bottom - stage.top) / s };
  entries.replaceChildren();
  delete entries.dataset.key;
  panel.hidden = wasHidden;
  return r;
}

export function wavePreviewProblems(scene, r = wavePreviewArea(scene)) {
  const footprint = C.LOCATION_RADIUS; // visible footprint only, as for the boss bar
  return scene.candidates.filter((c) => underArea(r, c, footprint))
    .map((c) => ({ index: c.index, problem: `candidate ${c.index} at (${c.x}, ${c.y}) is under the wave preview` }));
}

function updateBoss(el, game) {
  const inBattle = game.state === GameState.COMBAT || game.state === GameState.ENDING;
  // M3b §5.3: the Bog King's bar stays up, greyed, while he is under the bog.
  const sunk = inBattle ? game.submerged?.[0]?.enemy ?? null : null;
  const boss = inBattle ? livingBoss(game) ?? sunk : null;
  el.bossBar.hidden = !boss;
  el.bossBar.classList.toggle('grim', !!boss && C.ENEMY_TYPES[boss.type].variant === 'grim'); // darker frame (M2l §2.1)
  el.bossBar.classList.toggle('submerged', !!boss && boss === sunk);
  el.bossBar.classList.toggle('king', !!boss && C.ENEMY_TYPES[boss.type].baseType === 'bogKing'); // M3b §5.3: with a crown
  // M6b §6: the Iron Oracle's bar is greyed and marked bound on his perch, with a pip per relic
  // pylon that goes dark as it falls.
  const oracle = !!boss && C.ENEMY_TYPES[boss.type].baseType === 'ironOracle';
  el.bossBar.classList.toggle('bound', oracle && !!boss.bound);
  const pips = oracle ? game.pylons ?? [] : [];
  el.bossPips.hidden = !pips.length;
  const key = pips.map((p) => (p.broken ? 0 : 1)).join('');
  if (el.bossPips.dataset.key !== key) {
    el.bossPips.dataset.key = key;
    el.bossPips.replaceChildren(...pips.map((p) => Object.assign(document.createElement('span'), { className: p.broken ? 'pip dark' : 'pip' })));
  }
  el.uiLayer.classList.toggle('boss-active', !!boss);
  if (boss) {
    const max = boss.maxHp; // scaled by the level's enemyHpMult (M2f §3.1)
    const hp = Math.max(0, Math.ceil(boss.hp));
    setText(el.bossName, C.ENEMY_TYPES[boss.type].name.toUpperCase());
    el.bossFill.style.width = `${(100 * hp) / max}%`;
    setText(el.bossHp, `${hp} / ${max}`);
  }
  const a = inBattle ? game.bossAnnouncement : null;
  el.bossBanner.hidden = !a;
  if (a) {
    setText(el.bossBanner, a.text);
    const fade = C.BOSS_BANNER_TIME / 3;
    el.bossBanner.style.opacity = String(Math.min(1, (C.BOSS_BANNER_TIME - a.age) / fade));
  }
}

// Start-up check (M2c §2.7): the boss HP bar must not cover any candidate location, in any level
// (like the level name label), measured with sample content. Agreed relaxation: only each
// candidate's visible footprint (LOCATION_RADIUS) must stay clear, not its jitter allowance, so a
// jittered top location may be partly under the bar while a boss is alive.
export function checkBossBar(scenes) {
  for (const scene of scenes) {
    for (const p of bossBarProblems(scene)) console.warn(`${scene.levelId}: ${p.problem}`);
  }
}

// The rectangle the boss HP bar covers, in stage coordinates.
export function bossBarArea() {
  const bar = document.getElementById('boss-bar');
  const wasHidden = bar.hidden;
  bar.hidden = false;
  document.getElementById('boss-name').textContent = 'OGRE';
  document.getElementById('boss-hp').textContent = '450 / 450';
  const r = { left: bar.offsetLeft - bar.offsetWidth / 2, top: bar.offsetTop, right: bar.offsetLeft + bar.offsetWidth / 2, bottom: bar.offsetTop + bar.offsetHeight };
  bar.hidden = wasHidden;
  return r;
}

export function bossBarProblems(scene, r = bossBarArea()) {
  const footprint = C.LOCATION_RADIUS; // visible footprint only (see above)
  return scene.candidates.filter((c) => underArea(r, c, footprint))
    .map((c) => ({ index: c.index, problem: `candidate ${c.index} at (${c.x}, ${c.y}) is under the boss HP bar` }));
}

// The name plate's second line: "<Region name> · Stage N/M", N the level's row, M the region's rows.
function stageLine(level) {
  const rows = Math.max(...Object.values(C.LEVELS).filter((l) => l.region === level.region).map((l) => l.row ?? 0));
  return `${C.REGIONS[level.region].name} · Stage ${level.row}/${rows}`;
}

// Start-up check (M2a §6): the label must not cover any candidate location, in any level. The
// label is measured with each level's name; a candidate's footprint + jitter must stay clear.
export function checkLevelNameLabel(scenes) {
  for (const scene of scenes) {
    for (const p of levelNameLabelProblems(scene)) console.warn(`${scene.levelId}: ${p.problem}`);
  }
}

// The rectangle the level name label covers with this level's name, in stage coordinates.
export function levelNameLabelArea(scene) {
  const label = document.getElementById('level-name');
  const title = document.getElementById('level-name-title');
  const stage = document.getElementById('level-name-stage');
  const wasHidden = label.hidden;
  const text = [title.textContent, stage.textContent];
  label.hidden = false;
  title.textContent = scene.level.name;
  stage.textContent = stageLine(scene.level);
  // Stage coordinates: the label sits at its CSS offsets inside the unscaled 1920×1080 stage.
  const r = { left: label.offsetLeft, top: label.offsetTop, right: label.offsetLeft + label.offsetWidth, bottom: label.offsetTop + label.offsetHeight };
  [title.textContent, stage.textContent] = text;
  label.hidden = wasHidden;
  return r;
}

export function levelNameLabelProblems(scene, r = levelNameLabelArea(scene)) {
  // M4b §2: each spot's footprint + its own jitter.
  return scene.candidates.filter((c) => underArea(r, c, occupiedRadius(c)))
    .map((c) => ({ index: c.index, problem: `candidate ${c.index} at (${c.x}, ${c.y}) is under the level name label` }));
}

function updateHud(el, game) {
  const isPrep = game.state === GameState.PREP;
  // ENDING (M1e §1) still reads as Combat in the HUD, frozen, until the result overlay appears.
  const isCombat = game.state === GameState.COMBAT || game.state === GameState.ENDING;

  // M2i §4.1: in Combat, the wave (the current one, or the next during the countdown and gaps).
  setText(el.phase, isCombat && game.wave
    ? `WAVE ${Math.min(game.wave.index + 1, waveCount(game))} / ${waveCount(game)}`
    : game.state === GameState.TINKER ? "TINKER'S REST" : game.state === GameState.CROSSING || game.state === GameState.DEMO_END ? 'MAP' : game.state); // M2p §4.2, M3a §3 (M6a: VILLAGE)
  if (isPrep) {
    // Countdown shows 00:25 at the start and 00:00 only at the moment Combat begins.
    setText(el.timer, formatTime(Math.ceil(game.prepRemaining)));
  } else {
    setText(el.timer, formatTime(game.combatTime));
  }
  // M2i §4.1: every enemy alive (from any wave) plus this wave's still to spawn; between waves only
  // while some are still alive (a gap started by WAVE_GAP_AFTER_LAST_SPAWN).
  const left = game.wave ? waveEnemiesLeft(game) : 0;
  const showLeft = isCombat && game.wave && (game.wave.state === WaveState.WAVE || left > 0);
  setText(el.wolves, showLeft ? `Enemies left: ${left}` : '');
  el.startCombat.hidden = !isPrep;
  const muted = isMuted();
  if (el.mute.classList.contains('muted') !== muted) {
    el.mute.classList.toggle('muted', muted);
    el.mute.title = muted ? 'Sound muted (V to unmute)' : 'Sound on (V to mute)';
  }
  setText(el.startCombat, isStepMode(game) ? 'Start Battle' : 'Start Combat');
  // Nothing left to click: prompt the player to start (M1b §5.6).
  el.startCombat.classList.toggle('pulse', isPrep && isStepMode(game) && !isTravelling(game) && !anyVisitable(game));

  const maxHp = game.stats['druid.maxHp']; // effective (M2e)
  const hpFrac = Math.max(0, game.druidHp) / maxHp;
  const hpWidth = `${hpFrac * 100}%`;
  if (el.hpFill.style.width !== hpWidth) el.hpFill.style.width = hpWidth;
  el.hpFill.dataset.level = hpFrac > 0.5 ? 'high' : hpFrac > 0.25 ? 'mid' : 'low';
  el.hpFill.classList.toggle('venom', !!game.druidVenom); // acid green while poisoned (venomSystem.js)
  // HP may be fractional (Stirge bites, M2h §2): the text rounds up (79.5 shows 80), the bar is exact.
  setText(el.hpText, `${Math.ceil(game.druidHp)} / ${maxHp}`);

  for (const [k, node] of Object.entries(el.res)) {
    // M3c §1: a regional resource's counter shows from its region on, or while any is held.
    const from = C.REGIONAL_RESOURCES[k];
    if (from) {
      const reached = game.run && C.REGIONS[game.run.regionId].order >= C.REGIONS[from].order;
      const shown = reached || game.scene?.level.region === from || game.resources[k] > 0 || (game.run?.inventory[k] ?? 0) > 0;
      if (node.parentElement.hidden === shown) node.parentElement.hidden = !shown;
    }
    setText(node, String(game.resources[k]));
    // M2d §2.2: a counter pulses briefly when a swept item lands on it.
    const pulsing = game.state === GameState.ENDING && game.endElapsed - (game.hudPulses?.[k] ?? -Infinity) < C.SWEEP_PULSE_TIME;
    node.parentElement.classList.toggle('sweep-pulse', pulsing);
  }
}

// Step bar (M1b §6): remaining fill, the segment the hovered marker would spend, and a red
// blink when it costs more than what's left. Visual state only; reads the shared preview.
function updateStepBar(el, game, view) {
  const shown = game.state === GameState.PREP && isStepMode(game);
  el.steps.hidden = !shown;
  el.timer.hidden = shown || [GameState.MAP, GameState.TRADER, GameState.TINKER, GameState.VILLAGE, GameState.DEMO_END].includes(game.state); // no clock on the map (M2a §4) or in a place scene
  if (!shown) return;

  const preview = routePreview(game, view.hover);
  const spend = preview?.affordable ? preview.cost : 0;
  const budget = game.stats['steps.budget']; // effective (M2e)
  const pct = (n) => `${(n / budget) * 100}%`;
  const fillWidth = pct(game.stepsRemaining - spend);
  if (el.stepsFill.style.width !== fillWidth) el.stepsFill.style.width = fillWidth;
  el.stepsPreview.hidden = spend === 0;
  el.stepsPreview.style.left = pct(game.stepsRemaining - spend);
  el.stepsPreview.style.width = pct(spend);
  el.stepsBar.classList.toggle('blink', !!preview && !preview.affordable);
  setText(el.stepsText, `${game.stepsRemaining} / ${budget}`);
}

// Tooltip content for the hovered object in Prep, or null (§8.4; step mode M1b §5.2.1).
// { title, lines: [[className, text]], anchor: { x, y, halfWidth } }.
function tooltipContent(game, hover) {
  if (game.state === GameState.COMBAT) return combatTooltip(game, hover);
  if (game.state !== GameState.PREP || !hover) return null;
  const stepMode = isStepMode(game);
  // Travel cost changes as the Druid moves; hidden mid-travel, when it has no origin yet.
  const preview = stepMode ? routePreview(game, hover) : null;
  const travelLine = preview && [preview.affordable ? '' : 'tip-warn', `Travel: ${preview.cost} ${preview.cost === 1 ? 'step' : 'steps'}`];

  // M6c §1.2: a fern clump says nothing of what it hides.
  if (hover.kind === 'hidden') {
    const s = game.hiddenSpots[hover.index];
    if (s.revealed) return null;
    return { title: C.FERN_TIP.title, lines: [['tip-muted', C.FERN_TIP.line], ...(travelLine ? [travelLine] : [])], anchor: { x: s.x, y: s.y, halfWidth: C.LOCATION_RADIUS } };
  }
  if (hover.kind === 'feature') {
    const feature = game.features[hover.index];
    const type = C.FEATURE_TYPES[feature.type];
    const lines = feature.exhausted
      ? [['tip-muted', 'Searched']]
      : RESOURCE_KEYS.filter((k) => type.yields[k]).map((k) => ['', `${RESOURCE_LABELS[k]}: ${type.yields[k][0]}–${type.yields[k][1]}`]);
    if (!feature.exhausted && !stepMode) lines.push(['', `Search: ${type.searchTime.toFixed(1)} sec`]);
    if (travelLine) lines.push(travelLine);
    return { title: type.name, lines, anchor: { x: feature.x, y: feature.y, halfWidth: C.LOCATION_RADIUS } };
  }
  // Empty slots have a tooltip in step mode (M1f §5.2): the travel cost and which turrets can be
  // built there with current resources. The costs themselves are in the build menu.
  if (hover.kind === 'slot' && stepMode) {
    const slot = game.slots[hover.index];
    const lines = [];
    if (travelLine) lines.push(travelLine);
    const buildable = affordableTurretTypes(game);
    if (buildable.length === 0) lines.push(['tip-warn', 'Not enough resources for any turret']);
    else lines.push(['tip-muted', 'Can build:'], ...buildable.map((type) => ['', `· ${turretType(type).name}`]));
    return { title: 'Turret slot', lines, anchor: { x: slot.x, y: slot.y, halfWidth: C.LOCATION_RADIUS } };
  }
  return null;
}

// Combat tooltips for turret slots (M1i §2.4). While targeting a Bough Double: the job on a valid
// target with its full cost rows (resources + Bough; red rows where short), or why a target is
// not valid. Otherwise: the hint on an empty slot, and the job on a slot a Double is building on.
function combatTooltip(game, hover) {
  if (!hover || (hover.kind !== 'slot' && hover.kind !== 'turret')) return null;
  const slot = game.slots[hover.index];
  const anchor = { x: slot.x, y: slot.y, halfWidth: C.LOCATION_RADIUS };
  const d = doubleOnSlot(game, hover.index);
  if (isDoubleTargeting(game)) {
    if (d) return { title: 'Bough Double at work', lines: [['tip-muted', 'One Double per target']], anchor };
    if (!isDoubleTarget(game, hover.index)) return { title: 'Max level', lines: [['tip-muted', 'Nothing to upgrade']], anchor };
    if (hover.kind === 'slot') {
      return { title: 'Build', cost: C.BOUGH_DOUBLE_COST, lines: [['tip-muted', 'Choose turret on click']], anchor };
    }
    const job = doubleJob(game, hover.index);
    if (job.job === 'repair') { // M6b §2.3
      const turret = turretOnSlot(game, hover.index);
      const lines = [['', `HP ${Math.ceil(turret.hp)} / ${turretMaxHp(turret)} · restores full HP`], ['', `${job.time.toFixed(1)} s · it doesn't fire meanwhile`]];
      if (!canAfford(game.resources, job.cost)) lines.push(['tip-warn', 'Not enough resources']);
      return { title: 'Repair', cost: job.cost, lines, anchor };
    }
    const lines = upgradeDetail(job.turretType, job.toLevel).split('\n').map((text) => ['', text]); // gains and time
    if (!canAfford(game.resources, job.cost)) lines.push(['tip-warn', 'Not enough resources']);
    return { title: `Upgrade to ${levelLabel(job.turretType, job.toLevel)}`, cost: job.cost, lines, anchor };
  }
  if (hover.kind === 'slot' && !d) {
    return { title: 'Turret slot', lines: [['tip-muted', 'Summon a Bough Double from the Druid to build here.']], anchor };
  }
  if (hover.kind === 'slot') {
    return { title: `Bough Double building ${turretType(d.turretType).name}`, lines: [['tip-muted', 'Click for the job · Cancel job refunds it']], anchor };
  }
  return null;
}

// Hover tooltip (Prep; turret slots in Combat). Rebuilt only when its content changes.
// Map node tooltip (M2a §4.3), e.g. "Gallows Copse — A restless swarm." / "Wolves 44 · Bears 3".
// Fell Wilds (M2c §1.3): "Forgotten Barrow — Fell Wilds", the description, the counts without the
// mini-bosses, then "Mini-boss: Ogre". Everything from the level data.
function mapTooltip(run, nodeId) {
  if (!nodeId) return null;
  const node = mapNode(run, nodeId);
  const anchor = { x: node.pos.x, y: node.pos.y, halfWidth: nodeRadius(node) * C.MAP_HOVER_SCALE };
  if (node.type === 'trader') return traderTooltip(run.traders[node.id], anchor);
  if (node.type === 'tinker') return tinkerTooltip(run, anchor);
  if (node.type === 'village') return villageTooltip(run, node, anchor);
  const level = C.LEVELS[node.levelId];
  // M2i §4.3: "3 waves · Wolves 42 · Stirges 4 · Bears 3" (types in display order, from the waves).
  const waves = `${levelWaves(level).length} waves`;
  const counts = (types) => [waves, ...types.map(([type, n]) => `${C.ENEMY_TYPES[type].plural} ${n}`)].join(' · ');
  const totals = levelTotals(level);
  const entries = enemyDisplayOrder().filter((type) => totals[type] > 0).map((type) => [type, totals[type]]);
  const icons = totals; // M2l §2.1: a row of enemy icons, so Grims show with their look
  if (node.type === 'wilds') return { title: `${node.name} — ${level.description}`, lines: [['', counts(entries)]], icons, anchor };
  // Fell Wilds: "Mini-boss: Ogre"; the Boss node (M2f §2): "Bosses: Ogre ×2" (counted from its level).
  const bosses = entries.filter(([type]) => C.ENEMY_TYPES[type].boss)
    .map(([type, n]) => (n > 1 ? `${C.ENEMY_TYPES[type].name} ×${n}` : C.ENEMY_TYPES[type].name)).join(', ');
  return {
    title: `${node.name} — ${C.NODE_TYPES[node.type].label}`,
    lines: [
      ['', level.description],
      ['', counts(entries.filter(([type]) => !C.ENEMY_TYPES[type].boss))],
      ['tip-boss', `${node.type === 'boss' ? 'Bosses' : 'Mini-boss'}: ${bosses || '—'}`],
    ],
    icons,
    anchor,
  };
}

// A Trader node (M2n §2.3, M3e §5.3): "Wandering Trader — Hettie Thistlewick", then what they sell
// (item and pattern counts with their rarities), the resources they sell cheap and their Bough
// stock, the last two left out when empty. All rolled with the map, so the hints are accurate.
function traderTooltip(trader, anchor) {
  const cheap = cheapResources(trader).map((k) => C.RESOURCES[k].plural);
  const lines = [['', `Sells: ${shopSummary(trader)}`]];
  if (cheap.length) lines.push(['', `Cheap: ${cheap.join(', ')}`]);
  if (trader.stock.boughs > 0) lines.push(['', `Has ${C.RESOURCES.boughs.plural}: ${trader.stock.boughs}`]);
  return { title: `${C.NODE_TYPES.trader.label} — ${trader.name}`, lines, anchor };
}

// A Tinker's Rest node (M2p §4.1), with M counted from the carried resources as it is hovered.
function tinkerTooltip(run, anchor) {
  const known = knownPatterns().filter((id) => C.RECIPES[id]).length;
  return {
    title: `${C.NODE_TYPES.tinker.label} — Craft equipment from your patterns.`,
    lines: [['', `Patterns known: ${known} · Potion recipes: ${knownPotionRecipes().length} · Craftable now: ${craftableCount(run)}`]],
    anchor,
  };
}

// A village node (M6a §2.2): "Rootkeeper Grove — Village. Trade and craft.", then its trader's shop
// hints (as a Trader's) and the Tinker's Rest's pattern line.
function villageTooltip(run, node, anchor) {
  const shop = traderTooltip(run.traders[node.id], anchor);
  const craft = tinkerTooltip(run, anchor);
  return { title: `${node.name} — ${C.NODE_TYPES.village.label}. Trade and craft.`, lines: [...shop.lines, ...craft.lines], anchor };
}

function updateTooltip(el, game, view, prevKey) {
  // No hover tooltip while a menu is open: it showed beside the same slot, like an older menu behind it.
  const content = game.state === GameState.MAP ? mapTooltip(game.run, view.mapHover) : view.menu ? null : tooltipContent(game, view.hover);
  const key = content ? JSON.stringify(content) + (content.cost ? costRowsKey(content.cost, game.resources) : '') : null;
  if (key === prevKey) return key;

  el.tooltip.hidden = !content;
  if (!content) return key;

  el.tooltip.replaceChildren();
  const title = document.createElement('div');
  title.className = 'tip-title';
  title.textContent = content.title;
  el.tooltip.append(title);
  if (content.cost) el.tooltip.append(costRowsElement(content.cost, game.resources));
  for (const [cls, text] of content.lines) {
    const line = document.createElement('div');
    line.className = cls;
    line.textContent = text;
    el.tooltip.append(line);
  }
  if (content.icons) {
    const row = document.createElement('div');
    row.className = 'tip-enemies';
    row.append(enemyIconEntries(content.icons));
    el.tooltip.append(row);
  }
  const { x, y, halfWidth } = content.anchor;
  if (game.state === GameState.MAP) placeByNode(el.tooltip, x, y, halfWidth);
  else placeBeside(el.tooltip, x, y, halfWidth);
  return key;
}

// A map node's tooltip: for a node in the top quarter of the map, below it (under its name); in the
// bottom quarter, above it; centred on the node and kept fully on screen. Otherwise beside it, as
// elsewhere.
const MAP_TIP_EDGE = 0.25; // fraction of the map's height at the top and bottom where tooltips flip

function placeByNode(popup, x, y, halfWidth) {
  const w = popup.offsetWidth;
  const h = popup.offsetHeight;
  const top = C.HUD_STRIP_HEIGHT + 8;
  const bottom = C.STAGE_HEIGHT - 8;
  const edge = (C.STAGE_HEIGHT - C.HUD_STRIP_HEIGHT) * MAP_TIP_EDGE;
  const below = y < C.HUD_STRIP_HEIGHT + edge;
  if (!below && y <= C.STAGE_HEIGHT - edge) {
    placeBeside(popup, x, y, halfWidth);
    return;
  }
  const nameSpace = C.MAP_LABEL_FONT_PX * 2 + 14; // below: clear of the node's name
  const at = below ? y + halfWidth + nameSpace : y - halfWidth - POPUP_GAP - h;
  popup.style.left = `${Math.max(8, Math.min(C.STAGE_WIDTH - w - 8, x - w / 2))}px`;
  popup.style.top = `${Math.max(top, Math.min(bottom - h, at))}px`;
}

// "Damage 3 → 5 · Every 0.75 → 0.6 s · Range 220 → 264": what the upgrade to `level` buys.
// For a cloud turret (M1h §2) also the cloud's radius, duration and tick interval.
function upgradeDetail(type, level) {
  const from = levelStats(type, level - 1);
  const to = levelStats(type, level);
  if (from.wall) { // M6d §2.6
    return `Wall ${from.wall.hp} → ${to.wall.hp} HP\n`
      + `Regrows after ${from.wall.regrow} → ${to.wall.regrow} s\n`
      + `Emitter ${from.hp} → ${to.hp} HP\n`
      + specialLines(to).map((line) => `${line}\n`).join('')
      + `Takes ${to.time} s — a broken wall doesn't regrow meanwhile`;
  }
  const cone = from.cone && to.cone // M2o §3.1
    ? `Cone ${from.cone.angle} → ${to.cone.angle}°, burn every ${from.cone.burn.tickInterval} → ${to.cone.burn.tickInterval} s\n`
    : '';
  const cloud = from.cloud && to.cloud
    ? `Cloud ${from.cloud.radius} → ${to.cloud.radius} px, ${from.cloud.duration} → ${to.cloud.duration} s, `
      + `tick every ${from.cloud.tickInterval} → ${to.cloud.tickInterval} s\n`
    : '';
  return `${from.cloud ? 'Impact' : from.cone ? 'Hit' : 'Damage'} ${from.damage} → ${to.damage}\n`
    + `Every ${from.fireInterval} → ${to.fireInterval} s\n`
    + `Range ${Math.round(levelRange(type, level - 1))} → ${Math.round(levelRange(type, level))}\n`
    + cloud
    + cone
    + specialLines(to).map((line) => `${line}\n`).join('')
    + `Takes ${to.time} s — turret stops firing`;
}

// "Level 4 — Hailstone", or "Level 2" for an unnamed level (M2m §2.1). word: 'Level' or 'level'.
function levelLabel(type, level, word = 'Level') {
  const name = levelName(type, level);
  return name ? `${word} ${level} — ${name}` : `${word} ${level}`;
}

// A level's special (M2m §2.3–2.4), as lines: Twin shot, Corrosion; none for most levels.
function specialLines(stats) {
  const lines = [];
  if (stats.targets > 1) lines.push(`Twin shot: ${stats.targets} targets per volley`);
  const corrode = stats.cloud?.corrode;
  if (corrode) lines.push(`Corrosion: +${Math.round((corrode.mult - 1) * 100)}% damage taken inside and ${corrode.linger} s after`);
  const spread = stats.cone?.burn.spreadRadius;
  if (spread) lines.push(`Wildfire: a burning enemy that dies sets those within ${spread} px burning`); // M2o §2.3
  if (stats.wall?.thornsRatio) lines.push(`Thorns: attackers take ${Math.round(stats.wall.thornsRatio * 100)}% of the damage they deal to the wall`); // M6d §2.6
  return lines;
}

// What a turret type does, for its build card (M1f §5.2).
function turretSummary(type) {
  const t = turretType(type);
  const l1 = t.levels[0];
  if (t.attack === 'wall') { // M6d §2
    return `Raises a wall of scales across a lane: ${l1.wall.hp} HP, holds ground enemies (bosses too), regrows after ${l1.wall.regrow} s\n`
      + `You choose where, within reach ${Math.round(l1.reach)}`;
  }
  if (t.attack === 'cone') { // M2o §2
    return `Fire cone (${l1.cone.angle}°): ${l1.damage} to every enemy in it, flyers too, then burning ${l1.cone.burn.tickDamage} every ${l1.cone.burn.tickInterval} s for ${l1.cone.burn.duration} s\n`
      + `Every ${l1.fireInterval} s · range ${Math.round(levelRange(type, 1))}`;
  }
  if (t.attack === 'cloud') {
    return `Poison cloud: ${l1.damage} on impact, then ${l1.cloud.tickDamage} every ${l1.cloud.tickInterval} s to all inside\n`
      + `Every ${l1.fireInterval} s · range ${Math.round(levelRange(type, 1))}`;
  }
  return `${l1.damage} damage every ${l1.fireInterval} s · range ${Math.round(levelRange(type, 1))}`;
}

// M2o §2.4: a short-range turret (the Cinderjaw) may not reach any lane from a slot: if no point of
// any lane's centreline is within its level 1 range, its card warns (building is still allowed).
function laneWarning(game, slotIndex, type) {
  const slot = game.slots[slotIndex];
  const reach = isWallType(type) ? wallReach(type) : levelRange(type, 1); // M6d §2.4: a wall's reach
  return game.lanes.some((lane) => lane.path.distanceTo(slot) <= reach) ? '' : 'Reaches no lane';
}

// Build menu (§9.2, M1f §5.2): one card per turret type. In step mode it also needs the steps
// to get there; choosing a turret travels there and builds on arrival.
function buildOptions(game, menu) {
  const stepMode = isStepMode(game);
  const steps = stepMode ? stepCost(game, { kind: 'slot', index: menu.index }) : 0;
  return buildableTypes(game.scene.level.region).map((type) => {
    const affordable = canAfford(game.resources, buildCost(type));
    const enoughSteps = !stepMode || steps <= game.stepsRemaining;
    const disabled = stepMode
      ? !affordable || !enoughSteps || game.action.state !== ActionState.IDLE
      : !canStartBuild(game, menu.index, type);
    const reason = !affordable ? 'Not enough resources' : !enoughSteps ? 'Not enough steps' : laneWarning(game, menu.index, type);
    return {
      title: turretType(type).name, portrait: type, cost: buildCost(type), costText: null,
      detail: turretSummary(type), action: 'Build', disabled, reason, turretType: type,
    };
  });
}

// Header line above a menu's options, or null: the travel cost of a step-mode build (M1f §5.2).
function menuHeader(game, menu) {
  if (menu.kind === 'doubleBuild') return { text: 'Bough Double: choose a turret to build', warn: false }; // M1i §2.4
  if (menu.kind !== 'build' || !isStepMode(game)) return null;
  const steps = stepCost(game, { kind: 'slot', index: menu.index });
  return { text: `Travel: ${steps} ${steps === 1 ? 'step' : 'steps'}`, warn: steps > game.stepsRemaining };
}

// Effective durations from the stats resolver (M2e §4.5: summon changes show in the summon panel).
const summonDetail = (game) => ({
  vulture: `Lasts ${game.stats['vulture.duration']} s · flies to the wolf nearest to it`,
  squirrel: `Lasts ${game.stats['squirrel.duration']} s · collects the nearest drop`
    + (C.SQUIRREL_BLOCKS_WOLVES ? ' · blocks wolves while waiting' : ''),
  double: 'Builds or upgrades one turret, then vanishes · plus that job\'s cost',
  slowWisp: `Floats to the point and bursts · slows enemies within ${C.WISP_BURST_RADIUS} px (flyers too) to ×${C.WISP_SLOW_MULT} for ${C.WISP_SLOW_DURATION} s`,
});

// Turret choice for a Bough Double's build job (M1i §2.4 step 3): one card per turret type, its
// cost rows including the Bough.
function doubleBuildOptions(game, menu) {
  return buildableTypes(game.scene.level.region).map((type) => {
    const job = doubleJob(game, menu.index, type);
    const affordable = canAfford(game.resources, job.cost);
    return {
      title: turretType(type).name, portrait: type, cost: job.cost, costText: null,
      detail: `${turretSummary(type)}\nBuild time ${job.time} s`, action: 'Build',
      disabled: !affordable, reason: affordable ? laneWarning(game, menu.index, type) : 'Not enough resources', turretType: type,
    };
  });
}

// "Damage 3 every 0.75 s · range 220": a built turret's current level (Combat info menu).
function turretStats(turret) {
  const s = levelStats(turret.type, turret.level);
  if (s.wall) { // M6d §2.5
    const w = turret.wall;
    const state = !w ? 'No wall' : w.up ? `Wall ${Math.ceil(w.hp)} / ${s.wall.hp} HP` : `Wall broken · regrows in ${Math.max(0, w.regrowIn).toFixed(1)} s`;
    return [`${state} · regrows after ${s.wall.regrow} s`, ...specialLines(s)].join('\n');
  }
  const range = Math.round(levelRange(turret.type, turret.level));
  if (s.cone) {
    return [`Hit ${s.damage} every ${s.fireInterval} s · range ${range} · cone ${s.cone.angle}°`,
      `Burn ${s.cone.burn.tickDamage} every ${s.cone.burn.tickInterval} s for ${s.cone.burn.duration} s`, ...specialLines(s)].join('\n');
  }
  if (s.cloud) {
    return [`Impact ${s.damage} every ${s.fireInterval} s · range ${range}`,
      `Cloud ${s.cloud.radius} px, ${s.cloud.duration} s, ${s.cloud.tickDamage} every ${s.cloud.tickInterval} s`, ...specialLines(s)].join('\n');
  }
  return [`Damage ${s.damage} every ${s.fireInterval} s · range ${range}`, ...specialLines(s)].join('\n');
}

// Turret menu in Combat (M1i §2.4, §2.6): type, level and stats, with no build or upgrade button
// (Bough Doubles do that). While a Double works here, its job comes first with "Cancel job",
// which refunds the full cost. `info` cards are shown normally but are not clickable.
function turretMenuOptions(game, menu) {
  const options = [];
  const d = doubleOnSlot(game, menu.index);
  if (d) {
    const what = d.job === 'build' ? `building ${turretType(d.turretType).name}` : d.job === 'repair' ? 'repairing' : `upgrading to ${levelLabel(d.turretType, d.toLevel, 'level')}`;
    const left = d.state === DoubleState.WISP ? 'arriving' : `${Math.max(0, d.duration - d.elapsed).toFixed(1)} s left`;
    options.push({
      title: `Bough Double: ${what}`, portrait: 'double', cost: null, costText: `Refund: ${formatCost(d.paid)}`, tileName: 'Cancel', tileText: 'job',
      detail: left, action: 'Cancel job', disabled: false, reason: '',
    });
  }
  const turret = turretOnSlot(game, menu.index);
  if (turret) {
    options.push({
      title: `${turretType(turret.type).name} · ${levelLabel(turret.type, turret.level, 'level')}`, portrait: turret.type, cost: null, tileText: `Lv ${turret.level}`,
      // "No upgrades available" stays for future single-level types (M1h §2.3).
      costText: maxLevel(turret.type) === 1 ? 'No upgrades available'
        : turret.level >= maxLevel(turret.type) ? 'Max level' : `Upgrade with a Bough Double (level ${turret.level + 1})`,
      detail: (isDamaged(turret) ? `HP ${Math.ceil(turret.hp)} / ${turretMaxHp(turret)} · repair with a Bough Double
` : '') + turretStats(turret), action: null, disabled: true, info: true, reason: '', // M6b §2.3
    });
  }
  return options;
}

// The options a menu shows, each { title, portrait, cost, costText, detail, action, disabled, reason }.
// portrait: entity image key (portraits.js) or null. cost: shown as cost rows (M1f §3); or
// costText instead (e.g. "Max level"). action: button label, or null for none. Every option
// card is clickable as a whole while not disabled (M1f §2).
function menuOptions(game, menu) {
  if (menu.kind === 'build') return buildOptions(game, menu);
  if (menu.kind === 'doubleBuild') return doubleBuildOptions(game, menu);
  return turretMenuOptions(game, menu);
}

// Summon panel (M2q, M1d §2.1, M1f §2): one card per summon with its image; greyed out with a
// reason if it is at its own cap or unaffordable. The detail shows above the card on hover.
function summonOptions(game) {
  return Object.entries(SUMMONS).map(([kind, s]) => {
    const { available, reason } = summonAvailability(game, kind);
    const active = `${s.active(game).length} / ${summonMax(game, kind)}`;
    return {
      title: `${s.name} ${active}`, portrait: kind, cost: s.cost, costText: null,
      detail: `Active: ${active}\n${summonDetail(game)[kind]}`,
      action: null, disabled: !available, reason,
      keyBadge: C.SUMMON_KEYS[kind].toUpperCase(), // its keyboard shortcut
    };
  });
}

function createMenuOption(index, option) {
  const card = document.createElement('div');
  card.className = 'menu-option';
  card.dataset.option = String(index);
  if (option.portrait) card.append(portraitCanvas(option.portrait));
  if (option.keyBadge) {
    const badge = document.createElement('span');
    badge.className = 'menu-key';
    badge.textContent = option.keyBadge;
    card.append(badge);
  }
  const body = document.createElement('div');
  body.className = 'menu-body';
  for (const part of ['title', 'cost', 'detail']) {
    const div = document.createElement('div');
    div.className = `menu-${part}`;
    body.append(div);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-action';
  const reason = document.createElement('div');
  reason.className = 'menu-reason';
  body.append(button, reason);
  card.append(body);
  return card;
}

// Fills an option card built by createMenuOption with its current values.
function updateOptionCard(node, o, game) {
  setText(node.querySelector('.menu-title'), o.title);
  // Cost rows are rebuilt only when what they show changes.
  const costBox = node.querySelector('.menu-cost');
  const costKey = o.cost ? costRowsKey(o.cost, game.resources) : `text:${o.costText}`;
  if (costBox.dataset.key !== costKey) {
    costBox.dataset.key = costKey;
    costBox.replaceChildren(o.cost ? costRowsElement(o.cost, game.resources) : document.createTextNode(o.costText ?? ''));
  }
  setText(node.querySelector('.menu-detail'), o.detail);
  setText(node.querySelector('.menu-reason'), o.reason);
  const button = node.querySelector('.menu-action');
  setText(button, o.action ?? '');
  button.hidden = !o.action;
  button.disabled = o.disabled;
  node.classList.toggle('disabled', o.disabled && !o.info);
  node.classList.toggle('clickable', !o.disabled);
}

// Summon panel (M2q). While a Bough Double is being aimed it fades and lets clicks through, so a
// target under it can still be chosen.
function updateSummonPanel(el, game, view) {
  const panel = el.summonPanel;
  panel.hidden = game.state !== GameState.COMBAT;
  if (panel.hidden) return;
  const options = summonOptions(game);
  if (panel.children.length === 0) panel.replaceChildren(...options.map((o, i) => createMenuOption(i, o)));
  const placing = game.action.state === ActionState.SUMMON_PLACEMENT ? game.action.target : null;
  const flash = view.flashSummon;
  const flashing = flash && performance.now() < flash.until ? flash.kind : null;
  Object.keys(SUMMONS).forEach((kind, i) => {
    const node = panel.children[i];
    updateOptionCard(node, options[i], game);
    node.classList.toggle('selected', kind === placing);
    node.classList.toggle('flash', kind === flashing); // a denied summon (real time, UI only)
  });
  panel.classList.toggle('pass-through', isDoubleTargeting(game));
}

// Contextual menu (§9.2, §11.1, §16.2): build menu in Prep; turret menu in Combat. Each option is greyed out with its cost and a reason when it cannot be confirmed.
// A tile's short name: the turret's last word ("Poison Toader" → "Toader").
const shortName = (title) => title.split(' · ')[0].split(' ').pop();

function createMenuTile(index, option, keyed) {
  const tile = document.createElement('div');
  tile.className = 'menu-tile';
  tile.dataset.option = String(index);
  if (option.portrait) tile.append(portraitCanvas(option.portrait, C.MENU_TILE_PORTRAIT_SIZE));
  if (keyed) {
    const badge = document.createElement('span');
    badge.className = 'tile-key';
    badge.textContent = String(index + 1);
    tile.append(badge);
  }
  const name = document.createElement('div');
  name.className = 'tile-name';
  const cost = document.createElement('div');
  cost.className = 'tile-cost';
  tile.append(name, cost);
  return tile;
}

// A tile's cost: icon and amount per resource, red where the player is short.
function tileCostItems(cost, resources) {
  return costRowData(cost, resources).map((row) => {
    const item = document.createElement('span');
    item.className = row.short ? 'tile-cost-item short' : 'tile-cost-item';
    const icon = document.createElement('span');
    icon.className = 'cost-icon';
    icon.style.width = `${C.MENU_TILE_COST_ICON_SIZE}px`;
    icon.style.height = `${C.MENU_TILE_COST_ICON_SIZE}px`;
    icon.innerHTML = RESOURCE_ICON_SVG[row.resource];
    item.append(icon, String(row.amount));
    return item;
  });
}

function updateMenuTile(node, o, game, selected) {
  setText(node.querySelector('.tile-name'), o.tileName ?? shortName(o.title));
  const costBox = node.querySelector('.tile-cost');
  const costKey = o.cost ? costRowsKey(o.cost, game.resources) : `text:${o.tileText ?? ''}`;
  if (costBox.dataset.key !== costKey) {
    costBox.dataset.key = costKey;
    costBox.replaceChildren(...(o.cost ? tileCostItems(o.cost, game.resources) : [document.createTextNode(o.tileText ?? '')]));
  }
  node.classList.toggle('disabled', o.disabled && !o.info);
  node.classList.toggle('clickable', !o.disabled);
  node.classList.toggle('selected', selected);
}

function shakeTile(node) {
  if (!node) return;
  node.classList.remove('shake');
  void node.offsetWidth; // restart the animation
  node.classList.add('shake');
  setTimeout(() => node.classList.remove('shake'), C.MENU_SHAKE_MS);
}

// The detail area under the tiles: the chosen option's name, full cost, stats and reason, or a hint.
function updateMenuInfo(box, o, game) {
  const key = o ? `${o.title}|${o.cost ? costRowsKey(o.cost, game.resources) : o.costText}|${o.detail}|${o.reason}` : 'hint';
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  const div = (className, textContent) => Object.assign(document.createElement('div'), { className, textContent });
  if (!o) {
    box.replaceChildren(div('menu-hint', 'Hover a turret for details'));
    return;
  }
  const parts = [div('menu-title', o.title)];
  if (o.cost) parts.push(costRowsElement(o.cost, game.resources));
  else if (o.costText) parts.push(div('menu-cost-text', o.costText));
  if (o.detail) parts.push(div('menu-detail', o.detail));
  if (o.reason) parts.push(div('menu-reason', o.reason));
  box.replaceChildren(...parts);
}

// The compact menu: one tile per option (up to MENU_TILES_PER_ROW per row); clicking one chooses it.
// The detail area shows the hovered tile, else the one last picked by key, else (turret menu) the
// turret itself, else a hint. Placed beside the slot, again whenever its size changes.
// Returns { key, options }.
function updateMenu(el, game, view, prevKey, pick) {
  const menu = view.menu;
  el.menu.hidden = !menu;
  view.menuHoverType = null;
  if (!menu) return { key: null, options: [] };

  const options = menuOptions(game, menu);
  if (options.length === 0) { // e.g. a cancelled build job's slot is empty again
    view.menu = null;
    el.menu.hidden = true;
    return { key: null, options: [] };
  }
  const header = menuHeader(game, menu);
  el.menuHeader.hidden = !header;
  if (header) {
    setText(el.menuHeader, header.text);
    el.menuHeader.classList.toggle('warn', header.warn);
  }
  const isBuild = menu.kind === 'build' || menu.kind === 'doubleBuild';
  const key = `${menu.kind}:${menu.index}:${options.map((o) => o.portrait).join()}`; // tiles change when a Double's job ends
  if (key !== prevKey || el.menuOptions.children.length !== options.length) {
    if (key !== prevKey) pick.key = null;
    el.menuOptions.style.gridTemplateColumns = `repeat(${Math.min(options.length, C.MENU_TILES_PER_ROW)}, ${C.MENU_TILE_WIDTH}px)`;
    el.menuOptions.replaceChildren(...options.map((o, i) => createMenuTile(i, o, isBuild)));
  }
  const chosen = pick.hover ?? pick.key ?? (menu.kind === 'turret' ? options.length - 1 : null);
  options.forEach((o, i) => updateMenuTile(el.menuOptions.children[i], o, game, i === chosen));
  updateMenuInfo(el.menuInfo, options[chosen] ?? null, game);
  if (isBuild && chosen !== null) view.menuHoverType = options[chosen]?.turretType ?? null;

  const size = `${el.menu.offsetWidth}x${el.menu.offsetHeight}`;
  if (key !== prevKey || el.menu.dataset.size !== size) {
    el.menu.dataset.size = size;
    const slot = game.slots[menu.index];
    placeBeside(el.menu, slot.x, slot.y, C.LOCATION_RADIUS);
  }
  return { key, options };
}

// Victory / Defeat (M2a §4.4): Victory with more nodes reachable shows what carries over and
// Continue (a region's boss too, M3a §3: Continue leads to the crossing); Victory that completes
// the run shows the region's closing line and Start again; Defeat shows Start again, or (M3a §4) in
// a region that keeps part of what the player had, what was lost, Return and Abandon.
const RUN_COMPLETE_LINE = 'The wilds are quiet… for now.';

// The crossing dialog (M3a §3): the next region's intro over the darkened map.
function updateCrossing(el, game) {
  const shown = game.state === GameState.CROSSING;
  el.crossing.hidden = !shown;
  if (!shown) {
    el.cross.disabled = false;
    return;
  }
  const next = C.REGIONS[nextRegionId(game.run)];
  setText(el.crossingTitle, next.introTitle);
  setText(el.crossingText, next.introText);
  setText(el.cross, `Enter ${next.name}`);
}

function updateEndOverlay(el, game, view) {
  // M5a §2.1: a battleWon / death dialogue plays first; the overlay shows when it closes.
  const ended = (game.state === GameState.VICTORY || game.state === GameState.DEFEAT) && !view.dialogueOpen;
  el.endOverlay.hidden = !ended;
  if (!ended) return;
  setText(el.endTitle, game.state);
  el.endOverlay.dataset.result = game.state;
  const totals = enemyTotals(game);
  const won = game.state === GameState.VICTORY;
  // M2i §4.3: the waves cleared (Victory) or the wave the Druid fell in (Defeat).
  const waves = won ? `Waves cleared: ${game.wave?.cleared ?? 0} / ${waveCount(game)}` : `Fell during wave ${(game.wave?.index ?? 0) + 1} of ${waveCount(game)}`;
  setText(el.endStats, `${waves}  ·  Combat time ${formatTime(game.combatTime)}  ·  Enemies killed ${totals.killed} / ${totals.total}`);
  const goesOn = won && !isRunComplete(game.run);
  // M2d §2.3: what the field sweep gathered, on Victory only and only if anything.
  const gathered = won ? game.sweep?.gathered : null;
  el.endGathered.hidden = !gathered || !Object.values(gathered).some((n) => n > 0);
  if (!el.endGathered.hidden) {
    const key = JSON.stringify(gathered);
    if (el.endGatheredRows.dataset.key !== key) {
      el.endGatheredRows.dataset.key = key;
      el.endGatheredRows.replaceChildren(costRowsElement(gathered, gathered));
    }
  }
  el.endCarry.hidden = !goesOn;
  el.endMessage.hidden = !(won && !goesOn);
  // M2f §2, M3a §3: winning the last region's boss closes the run with that region's line.
  if (!el.endMessage.hidden) setText(el.endMessage, C.REGIONS[game.run.regionId].finalLine ?? RUN_COMPLETE_LINE);
  // M3a §4: what this death took, and the choice to go back or give up.
  const loss = game.state === GameState.DEFEAT ? game.deathLoss : null;
  el.endLoss.hidden = !loss;
  el.abandon.hidden = !loss;
  if (loss) {
    const key = JSON.stringify(loss);
    if (el.endLoss.dataset.key !== key) {
      el.endLoss.dataset.key = key;
      const lost = Object.fromEntries(Object.entries(loss.resources).filter(([, n]) => n > 0));
      el.endLossRows.replaceChildren(Object.keys(lost).length ? costRowsElement(lost, lost) : document.createTextNode('No resources'));
      el.endLossItems.textContent = loss.items.length ? loss.items.map((id) => C.ITEMS[id].name).join(', ') : 'No equipment';
      // Potions §2: potions are lost like items, from the pack and the belt.
      const potions = { ...loss.potions };
      for (const { key: k } of loss.belt) potions[k] = (potions[k] ?? 0) + 1;
      const names = Object.keys(potions).sort(potionOrder).map((k) => (potions[k] > 1 ? `${potions[k]}x ` : '') + potionName(k));
      if (names.length) el.endLossItems.textContent += `. Potions: ${names.join(', ')}`;
    }
  }
  if (goesOn) {
    const inv = game.run.inventory;
    const key = JSON.stringify(inv);
    if (el.endCarryRows.dataset.key !== key) {
      el.endCarryRows.dataset.key = key;
      const any = Object.values(inv).some((n) => n > 0);
      el.endCarryRows.replaceChildren(any ? costRowsElement(inv, inv) : document.createTextNode('nothing'));
    }
  }
  // A run that ends here (its last boss won, or a death that ends it) goes back to the menu, its save cleared.
  // H7: after the last region's boss, Continue leads to the end-of-demo screen.
  setText(el.restart, goesOn || won ? 'Continue' : loss ? `Return to ${C.REGIONS[game.run.regionId].name}` : 'Back to the menu');
}

// Equipment (M2e §6): owned and equipped items, and every stat the resolver has changed
// (base → effective). In battle, the battle's fixed stats; on the map, what the next battle
// would get (for the last level shown).
function equipmentLines(game) {
  const r = game.run;
  const stats = game.state === GameState.MAP ? resolveStats(r.equipped, game.scene.level) : game.stats;
  const equipped = Object.entries(r.equipped).filter(([, id]) => id).map(([slot, id]) => `${slot} ${id}`);
  const changed = changedStats(stats, game.scene.level).map((c) => `${statLabel(c.stat)} ${fmt(c.base)} → ${fmt(c.value)}`);
  return [
    `Items:  ${r.items.join(', ') || '—'}   (I on the map adds one)`,
    `Equipped: ${equipped.join(', ') || '—'}`,
    `Changed stats: ${changed.join(' · ') || 'none'}`,
  ];
}
const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2));

// M2p §6: known patterns, and this battle's hidden find (item or pattern, and which).
function patternDebugLines(game) {
  const h = game.hiddenFind;
  const inBattle = [GameState.PREP, GameState.COMBAT, GameState.ENDING, GameState.VICTORY, GameState.DEFEAT].includes(game.state);
  const find = !h ? 'none' : `${h.kind} ${h.itemId} (${patternGrade(h.itemId)})${h.found ? ' — found' : ''}`;
  return [
    `Patterns known: ${knownPatterns().length} / ${totalPatterns()}${newPatterns().length ? `  (${newPatterns().length} New)` : ''}   (Shift+P on the map learns one)`,
    ...(inBattle ? [`Hidden find: ${find}`] : []),
  ];
}

// M3a §7: the region, its death loss and what a death right now would remove (the same roll the
// next death will make).
function regionLines(game) {
  const r = game.run;
  const region = C.REGIONS[r.regionId];
  const loss = deathLoss(r);
  const lost = loss ? Object.entries(loss.resources).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(', ') : '';
  return [
    `Region: ${r.regionId} (${region.name})  deathLossPct ${region.deathLossPct}  entries ${r.regionVisits}  deaths ${r.deaths}${nextRegionId(r) ? '   (Shift+H on the map: next region)' : ''}`,
    `  a death now: ${loss ? `loses ${lost || 'no resources'}; items ${loss.items.join(', ') || 'none'}` : 'ends the run'}`,
  ];
}

// Run figures (M2a §8): run seed, current and completed nodes, carried inventory, level.
function runLines(game) {
  const r = game.run;
  return [
    `Run seed: ${r.seed}  (reload for a new run)`,
    ...regionLines(game),
    `Node:   ${r.currentNodeId ?? '—'}   completed: ${r.completedNodeIds.join(', ') || '—'}${isRunComplete(r) ? '   RUN COMPLETE' : ''}`,
    `Carried: ${resourceLine(r.inventory)}   Druid HP ${Number.isFinite(r.druidHp) ? r.druidHp.toFixed(1) : 'full'} (carried, +${Math.round(C.HP_BETWEEN_BATTLES_PCT * 100)}% of max before each battle)`,
    ...equipmentLines(game),
    ...patternDebugLines(game),
    // M2d §4: items the field sweep gathered on the last Victory.
    `Last sweep: ${game.lastSweep ? `${game.lastSweep.items} items  ${resourceLine(game.lastSweep.gathered)}` : 'none yet'}`,
  ];
}

// M2k §1.1: ×1 / ×2 / ×4 in Combat (countdown, waves and gaps), the chosen one highlighted.
function updateSpeedButtons(el, game) {
  el.speed.hidden = game.state !== GameState.COMBAT;
  if (el.speed.hidden) return;
  const speed = chosenSpeed();
  setText(el.speed, `×${speed}`);
  el.speed.classList.toggle('fast', speed > 1);
}

// The trader scene (M3e §8): the profile, the rolled counts and the goods with their rarities and
// prices, each resource's stock, price multiplier, price and sell bundle, and the selected deal.
function traderDebugLines(game) {
  const v = game.visit;
  if (!v) return [];
  const t = v.trader;
  const p = C.TRADER_PROFILES[t.profileId];
  const goods = (list) => list.map((g) => `${g.id} (${C.RARITY[C.ITEMS[g.id].rarity].label}) ${g.price}g`).join(', ') || 'none';
  const lines = [
    `Trader: ${t.name} [${t.profileId}]${v.nodeId ? ` (node ${v.nodeId})` : ' (debug Shift+T: again for the next profile)'}   trades this visit: ${v.trades.length}`,
    `  mults: items ×${p.itemPriceMult}  patterns ×${p.patternPriceMult}  pays for items ×${p.itemBuyMult}`,
    `  itemCount rolled ${t.rolls.itemCount}: ${goods(t.items)}`,
    `  patternCount rolled ${t.rolls.patternCount}: ${goods(t.patterns)}`,
    `  potionCount rolled ${t.rolls.potionCount ?? 0}: ${(t.potions ?? []).map((g) => `${g.id} x${g.stock} ${g.price}g`).join(', ') || 'none'}`,
    `  recipeCount rolled ${t.rolls.recipeCount ?? 0}: ${(t.recipes ?? []).map((g) => `${g.id} ${g.price}g`).join(', ') || 'none'}`,
  ];
  for (const k of MATERIAL_KEYS) {
    const b = sellBundle(t, k);
    lines.push(`  ${k.padEnd(9)} stock ${String(t.stock[k]).padStart(2)}${t.offers.includes(k) ? '' : ' (not stocked)'}  ×${t.mult[k].toFixed(2)}  price ${resourcePrice(t, k)}  sells ${b ? `${b.n} → ${b.gold}` : 'not interested'}`);
  }
  const d = currentDeal(game);
  if (d) lines.push(`  selected: ${d.side} ${d.kind} ${d.id}  qty ${d.qty}/${d.max}  gold ${d.gold > 0 ? '+' : ''}${d.gold}${d.blocker ? `  (${d.blocker})` : ''}`);
  return lines;
}

// The Tinker's Rest (M2p §6): where it was opened from, the crafts this visit and the selected recipe.
function tinkerDebugLines(game) {
  const v = game.tinker;
  const lines = [`Tinker's Rest${v.nodeId ? ` (node ${v.nodeId})` : ' (debug Shift+K)'}   crafts this visit: ${v.crafts.map((c) => c.itemId).join(', ') || 'none'}`];
  lines.push(`  tab ${v.tab}   selected ${v.selected ?? 'none'}${v.selected ? ` (${craftBlocker(game.run, v.selected) ?? 'craftable'})` : ''}`);
  lines.push(`  craftable now: ${craftableCount(game.run)}`);
  return lines;
}

function updateDebugPanel(el, game, clock, view, layoutLines, scene) {
  el.debugBox.hidden = !view.debug;
  if (!view.debug) return;
  const dialogueLines = [...dialogueDebugLines(game.run), view.tipLine ?? '']; // M5a §5; G4: the tips
  if (!game.run) { // the title and menu (START): no run in play
    setText(el.debugPanel, [`State:  ${game.state}  (no run: title and menu)`, ...dialogueLines].join('\n'));
    return;
  }
  if (game.state === GameState.MAP || game.state === GameState.CROSSING || game.state === GameState.DEMO_END) {
    setText(el.debugPanel, [`State:  ${game.state}`, ...runLines(game), `Level:  ${game.levelId} (last scene)`, ...dialogueLines].join('\n'));
    return;
  }
  if (game.state === GameState.TRADER) {
    setText(el.debugPanel, [`State:  ${game.state}`, ...runLines(game), ...traderDebugLines(game), ...dialogueLines].join('\n'));
    return;
  }
  if (game.state === GameState.VILLAGE) { // M6a §2.3: both tabs, and the shared undo stack
    const v = game.village;
    const lines = [`Village: ${v.nodeId}  tab ${v.tab}   undo stack: ${v.history.join(', ') || 'empty'}`];
    setText(el.debugPanel, [`State:  ${game.state}`, ...runLines(game), ...lines, ...traderDebugLines(game), ...tinkerDebugLines(game), ...dialogueLines].join('\n'));
    return;
  }
  if (game.state === GameState.TINKER) {
    setText(el.debugPanel, [`State:  ${game.state}`, ...runLines(game), ...tinkerDebugLines(game), ...dialogueLines].join('\n'));
    return;
  }
  const speed = clock.paused ? `PAUSED (×${clock.speed})` : `×${clock.speed}`;
  const a = game.action;
  const target = a.state === ActionState.TRAVELLING ? `→ ${a.target.kind} #${a.target.index}`
    : a.state === ActionState.SUMMON_PLACEMENT ? a.target
      : a.state === ActionState.BECKONING ? `${a.target ? a.target.kind : 'potion'}${a.target?.appeared ? ' (appeared)' : ''}` : `#${a.target}`;
  const action = a.target === null ? a.state : `${a.state} ${target} ${a.elapsed.toFixed(1)}/${a.duration.toFixed(1)} s`;
  const stepLines = [];
  if (isStepMode(game)) {
    const d = game.druidPos;
    stepLines.push(`Steps:  ${game.stepsRemaining} / ${game.stats['steps.budget']}  (${game.stats['steps.length'].toFixed(2)} px/step)`);
    stepLines.push(`Druid at: (${Math.round(d.x)}, ${Math.round(d.y)})  moves ${game.moveHistory.length} (U undoes)`);
    const h = view.hover;
    if (game.state === GameState.PREP && (h?.kind === 'feature' || h?.kind === 'slot')) {
      const sp = stepParts(game, h); // M3c §6: the route's normal and mire parts
      const len = game.stats['steps.length'];
      const mireText = sp.inside > 0 ? `  (normal ${(sp.outside / len).toFixed(1)} + mire ${(sp.inside / len).toFixed(1)} × ${(1 + (C.MIRE_STEP_MULT - 1) * game.stats['mire.stepMult']).toFixed(1)})` : '';
      stepLines.push(`Hover:  ${h.kind} #${h.index}  cost ${sp.cost}${mireText}  ${canVisit(game, h) ? 'clickable' : 'not clickable'}`);
    }
  }
  setText(el.debugPanel, [
    ...runLines(game),
    `Level:  ${game.levelId} (${game.scene.level.name})  ([ / ] previous / next level)`,
    `  corridor ${corridorWidth(game.scene.level)} px · feature mix ${Object.entries(featureMix(game.scene.level)).map(([t, n]) => `${n} ${C.FEATURE_TYPES[t].name}`).join(', ')}`,
    `  enemy HP ×${game.stats['enemy.hpMult']} · stuck time ${stuckTime(game.scene.level)} s`, // M2f §3.1, §4
    `Seed:   ${game.seed}`,
    `Mode:   ${game.prepMode}  (M to toggle + restart)`,
    `State:  ${game.state}`,
    ...dialogueLines,
    `Action: ${action}`,
    ...stepLines,
    `Speed:  ${speed}`,
    `FPS:    ${Math.round(view.fps)}`,
    '',
    `Druid HP: ${game.druidHp.toFixed(1)} / ${game.stats['druid.maxHp']}`,
    druidMeleeLine(game),
    ...enemyDebugLines(game),
    traitDebugLine(game),
    ...bossDebugLines(game),
    ...waveDebugLines(game),
    `Resources: ${resourceLine(game.resources)}`,
    `Turrets: ${game.turrets.length}  Pebbles in flight: ${game.projectiles.length}  Vultures: ${game.vultures.length}/${game.stats['vulture.max']}  Squirrels: ${game.squirrels.length}/${C.MAX_SQUIRRELS}${C.SQUIRREL_BLOCKS_WOLVES ? ' (block wolves)' : ''}`,
    ...dropDebugLines(game),
    ...doubleDebugLines(game),
    ...turretDebugLines(game),
    ...soundDebugLines(),
    ...layoutLines,
    ...runDebugLines(game, scene),
  ].join('\n'));
}
