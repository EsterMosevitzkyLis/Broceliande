// Enemy data (spec §12.3, §13; Bear M1e §3). One entity for every type; per-type stats come
// from ENEMY_TYPES. Behaviour lives in the systems.

import * as C from '../config.js';

// Explicit per-enemy state machine:
//   WALKING     → following its lane
//   WAITING     → at the lane end, no free melee slot(s) yet (a big one reserves its slots; others pass it)
//   APPROACHING → left the lane, walking to its claimed melee slot(s)
//   BITING      → in place at its slot(s), attacking the Druid
export const EnemyState = Object.freeze({
  WALKING: 'WALKING',
  WAITING: 'WAITING',
  APPROACHING: 'APPROACHING',
  BITING: 'BITING',
});

// Attack state machine of enemies whose attacks have a wind-up (ENEMY_TYPES windupTime, the Ogre,
// M2c §2.5); other enemies stay READY and use the plain bite timers.
//   READY  → counting since the last blow; winds up once the interval allows and it has a target
//   WINDUP → club raised for windupTime; the blow then lands on that target if it is still there
export const AttackState = Object.freeze({
  READY: 'READY',
  WINDUP: 'WINDUP',
});

export function enemyType(enemy) {
  return C.ENEMY_TYPES[enemy.type];
}

// Movement speed multiplier from its statuses (M2k §3.4): slowed moves at its mult (movement only;
// attack timing is unchanged).
// M6b §5.3: the High-Shaman's aura speeds up the lizardfolk near him (enemy.auraMult, shamanSystem.js).
export function moveMult(enemy) {
  return (enemy.statuses.slowed?.mult ?? 1) * (enemy.auraMult ?? 1);
}

// Its current movement speed, px/s: the type's speed times its statuses' multiplier.
export function enemySpeed(enemy) {
  return enemyType(enemy).speed * moveMult(enemy);
}

// Largest |offset| that keeps the enemy's collision circle inside its lane's corridor (the level's
// width, M2b §2; collision radius, M2d §3.2 — the Ogre's drawn body may overhang a little).
// Never below 0: an enemy wider than its corridor walks the centreline (M2c §2.4).
export function maxOffset(type, lane) {
  return Math.max(0, lane.corridorWidth / 2 - collisionRadiusOf(type));
}

// The offsets an enemy may walk at, distance s along its lane: { lo, hi }, within maxOffset and, on
// the inside of a bend, within ENEMY_BEND_OFFSET of the bend's radius, so its path never folds back.
// The inside limit eases in before a tight bend and out after it (ENEMY_BEND_EASE px of offset per px
// along the lane), so an enemy drifts toward the centreline and back out rather than jumping.
export function offsetRange(type, lane, s) {
  const max = maxOffset(type, lane);
  const b = bendLimits(lane.path);
  const i = sampleAt(lane.path.points, s);
  return { lo: -Math.min(max, b.minus[i]), hi: Math.min(max, b.plus[i]) };
}

// Per lane path: how far an enemy may stand on each side (+ the normal's side, − the other) at each
// sample, from the bend radius there. Worked out once per path.
const bends = new WeakMap();
const BEND_SPAN = 3; // samples either side used to measure the bend radius at a sample
function bendLimits(path) {
  let b = bends.get(path);
  if (b) return b;
  const pts = path.points;
  const n = pts.length;
  const plus = new Array(n).fill(Infinity);
  const minus = new Array(n).fill(Infinity);
  for (let i = BEND_SPAN; i < n - BEND_SPAN; i++) {
    const a = pts[i - BEND_SPAN], p = pts[i], c = pts[i + BEND_SPAN];
    const cross = (p.x - a.x) * (c.y - a.y) - (p.y - a.y) * (c.x - a.x);
    if (Math.abs(cross) < 1e-6) continue;
    const r = (Math.hypot(c.x - p.x, c.y - p.y) * Math.hypot(c.x - a.x, c.y - a.y) * Math.hypot(p.x - a.x, p.y - a.y)) / (2 * Math.abs(cross));
    // Turning toward the normal (the walker's right on screen) puts the inside of the bend on + side.
    (cross > 0 ? plus : minus)[i] = r * C.ENEMY_BEND_OFFSET;
  }
  for (const lim of [plus, minus]) {
    for (let i = 1; i < n; i++) lim[i] = Math.min(lim[i], lim[i - 1] + C.ENEMY_BEND_EASE * (pts[i].s - pts[i - 1].s));
    for (let i = n - 2; i >= 0; i--) lim[i] = Math.min(lim[i], lim[i + 1] + C.ENEMY_BEND_EASE * (pts[i + 1].s - pts[i].s));
  }
  b = { plus, minus };
  bends.set(path, b);
  return b;
}

// The sample nearest distance s along a path's points (binary search).
function sampleAt(pts, s) {
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].s < s) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && s - pts[lo - 1].s < pts[lo].s - s ? lo - 1 : lo;
}

// Collision radius of a type (M2d §3.2): its own collisionRadius, else its radius.
export function collisionRadiusOf(type) {
  return C.ENEMY_TYPES[type].collisionRadius ?? C.ENEMY_TYPES[type].radius;
}

// Whether a level's corridors are wide enough for an enemy type (M2c §2.4): 2 × radius + 2, with
// the drawn radius (M2d §3.2).
export function fitsCorridor(type, corridorWidth) {
  return corridorWidth >= 2 * C.ENEMY_TYPES[type].radius + 2;
}

// Where an enemy at distance s along its lane and `offset` from the centreline stands, off the
// centreline along the smoothly turning normal (so its path has no little jumps at the samples).
export function laneWorldPos(lane, s, offset) {
  const p = lane.path.pointAt(s);
  const n = lane.path.smoothNormalAt(s);
  return { x: p.x + n.x * offset, y: p.y + n.y * offset };
}

// hpMult: the level's enemyHpMult (M2f §3.1, through the stats resolver); HP rounds to whole points.
export function createEnemy(id, type, lane, offset, rng, hpMult = 1) {
  const t = C.ENEMY_TYPES[type];
  const pos = laneWorldPos(lane, 0, offset);
  return {
    id,
    type,
    radius: t.radius,      // drawn size: drawing, HP bar, hover, Druid melee positioning
    collisionRadius: collisionRadiusOf(type), // collisions with other enemies, corridor clamping (M2d §3.2)
    flying: !!t.flying,    // M2h §3: flies over the ground enemies (no collision with them, no melee slots)
    stationary: !!t.stationary, // M6b §5.1: an egg sac: never moves, blocks nothing, attacks nothing
    lane,
    state: EnemyState.WALKING,
    s: 0,                  // distance along the lane
    offset,                // lateral offset from the centreline, along the normal
    wanderTarget: offset,
    wanderTimer: rng.range(C.ENEMY_WANDER_INTERVAL[0], C.ENEMY_WANDER_INTERVAL[1]),
    x: pos.x,
    y: pos.y,
    hp: Math.round(t.hp * hpMult),
    maxHp: Math.round(t.hp * hpMult), // its full HP in this level (HP bars, boss bar)
    slots: [],             // claimed Druid melee slot indices (meleeSlotsUsed of them, adjacent)
    stand: null,           // where it stands while attacking the Druid { x, y, angle }
    biteTimer: 0,          // s since the last bite (or since reaching its slot)
    bites: 0,
    bitingSince: Infinity, // combat time it started biting the Druid (M1e §2.3)
    facing: 1,             // +1 right, −1 left (side-view drawing)
    stride: 0,             // distance walked, drives the leg animation
    lastHitTime: -Infinity, // combat time of the last pebble hit (hit flash)
    lastKnockTime: -Infinity, // combat time of the last Druid strike (visual knock-back, M1f §4)
    knockDir: null,        // unit direction of that knock-back
    lastStruckTime: -Infinity, // combat time of the last Squirrel strike (white flash only, M1h §3.2)
    lastBiteTime: -Infinity, // combat time of its last bite on the Druid or a summon (lunge)
    blockedBy: null,       // id of the landed Vulture (or Squirrel) holding it up (§15.4), or null
    vultureBiteTimer: 0,   // s since it started biting that blocker / last bit it
    // Wind-up attacks only (M2c §2.5): see AttackState. sinceBlow starts ready to wind up.
    attack: AttackState.READY,
    sinceBlow: t.windupTime ? t.attackInterval - t.windupTime : 0, // s since the last blow
    windupElapsed: 0,
    windupTarget: null,    // { kind: 'druid' } or { kind: 'summon', id } chosen at the wind-up
    lastBlowTime: -Infinity, // combat time of the last blow (club-down pose)
    stepTimer: 0,          // s towards the next footstep sound (stepSoundInterval)
    sideOffset: offset,    // keepSide enemies: the offset of the side it keeps to (M2d §3.3)
    heldTime: 0,           // s its forward step has been held up by other enemies (soft spacing, movementSystem.js)
    squeeze: 1,            // its spacing circle as a share of its collision radius (down to ENEMY_SQUEEZE_MIN while squeezing past)
    heldBy: null,          // id of the enemy holding up its step this step, or null (debug overlay)
    statuses: {},          // timed statuses (M2k §3.4): slowed: { until, mult } (combat time)
  };
}

// Remaining lane distance (turret targeting, §12.3). Enemies off the lane count as 0.
export function remainingDistance(enemy) {
  return enemy.state === EnemyState.WALKING || enemy.state === EnemyState.WAITING
    ? enemy.lane.path.length - enemy.s
    : 0;
}
