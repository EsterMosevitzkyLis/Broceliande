// Enemy movement (spec §12.3–12.5, M1e §3.4–3.5): lane-space walking with lateral offset and
// wander, then leaving the lane for the Druid's melee slots.
// Spacing between enemies is soft (collisionSystem.js): overlapping enemies push each other apart,
// the smaller one more, and nobody is stopped for good by another enemy. One held up steers to
// whichever side of the corridor has room; held up for the stuck time (the level's stuckTime, else
// STUCK_TIME) its spacing circle shrinks, down to ENEMY_SQUEEZE_MIN, while it squeezes past, then
// grows back. Every enemy in a queue does this, whatever holds it up (a slower walker, one waiting at
// the lane end, one held by a summon or a wall). The Druid, summons, walls and melee slots stay hard.
// On a bend an enemy's offset is limited on the inside (offsetRange), so its path never folds back;
// its progress is measured along the centreline (s), which never goes back.
// Per-type values come from ENEMY_TYPES; everything else is shared.

import * as C from '../config.js';
import { EnemyState, AttackState, enemyType, enemySpeed, moveMult, maxOffset, offsetRange, laneWorldPos, remainingDistance } from '../entities/enemy.js';
import { findBlocker, spacingPush, spacingRadius, holdsGround } from './collisionSystem.js';
import { events } from '../events.js';
import { stuckTime } from '../levelSettings.js';
import { isConfused } from './statusSystem.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Its offset kept inside the corridor and, on a bend, off the inside (at s, default where it is).
const clampOffset = (enemy, o, s = enemy.s) => {
  const r = offsetRange(enemy.type, enemy.lane, s);
  return clamp(o, r.lo, r.hi);
};

// How much wider than a wolf an enemy is. Larger enemies stand and walk round the Druid this
// much further out (M1e §3.5); for a wolf it is 0, so wolves use the original positions.
const extraRadius = (enemy) => enemy.radius - C.ENEMY_TYPES.wolf.radius;

// Wrap an angle to [−π, π].
function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function updateEnemyMovement(game, dt) {
  // Front-most enemies move first, so followers react to where leaders went this step.
  dropStaleReservations(game);
  const order = [...game.enemies].sort((a, b) => remainingDistance(a) - remainingDistance(b));
  for (const enemy of order) {
    if (enemy.blockedBy !== null) continue; // held up by a landed Vulture (§15.4)
    if (enemy.attack === AttackState.WINDUP) continue; // finishes its swing where it stands (M2c §2.5)
    if (isConfused(enemy)) {
      const before = { x: enemy.x, y: enemy.y };
      walkBack(game, enemy, dt); // Potions §5
      footsteps(enemy, before, dt);
      continue;
    }
    if (enemy.offLane) resume(game, enemy); // its confusion just ended before it got back to its lane
    if (enemy.flying) {
      moveFlyer(game, enemy, dt); // M2h §3: its own rules, over the ground enemies
      continue;
    }
    if (enemy.throwing || enemy.stationary) continue; // M6b §5.1: an egg sac stays where it was laid // M6b §4.2: a hunter stands still while it throws (rangedSystem.js)
    const before = { x: enemy.x, y: enemy.y };
    switch (enemy.state) {
      case EnemyState.WALKING: walk(game, enemy, dt); break;
      case EnemyState.WAITING:
        tryClaimSlots(game, enemy);
        if (enemy.state === EnemyState.WAITING) easeApart(game, enemy, dt);
        break;
      case EnemyState.APPROACHING: approach(game, enemy, dt); break;
      case EnemyState.BITING: break; // stands still; attacking is handled by the combat system
      default: break;
    }
    footsteps(enemy, before, dt);
  }
}

// ---------------------------------------------------------------------------
// Confused (Potions §5): the enemy turns and walks back along its lane at its normal speed (slows
// still apply), first back to the lane if it had left it for the Druid. Ground enemies still collide
// (one blocked from behind just stands there); flyers never do.
// ---------------------------------------------------------------------------
function walkBack(game, enemy, dt) {
  const step = enemySpeed(enemy) * dt;
  let s = enemy.s;
  let target = laneWorldPos(enemy.lane, s, enemy.offset);
  if (!enemy.offLane) {
    s = Math.max(0, s - step);
    target = laneWorldPos(enemy.lane, s, enemy.offset);
  }
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const k = dist > step ? step / dist : 1;
  const x = enemy.x + dx * k;
  const y = enemy.y + dy * k;
  if (enemy.flying) {
    faceToward(enemy, dx, dy);
    enemy.stride += Math.hypot(x - enemy.x, y - enemy.y);
    enemy.x = x;
    enemy.y = y;
  } else if (tryMoveTo(game, enemy, x, y)) return; // blocked: stands
  if (enemy.offLane) {
    if (k === 1) enemy.offLane = false; // back on its lane
  } else enemy.s = s;
}

// Its confusion ended while it was still off its lane: it goes for the Druid again from where it is.
function resume(game, enemy) {
  enemy.offLane = false;
  if (enemy.flying) {
    const d = game.scene.level.druidPos;
    const angle = game.rng.range(0, Math.PI * 2);
    enemy.stand = { x: d.x + Math.cos(angle) * C.STIRGE_DRUID_RING, y: d.y + Math.sin(angle) * C.STIRGE_DRUID_RING, angle };
    enemy.state = EnemyState.APPROACHING;
  } else enemy.state = EnemyState.WAITING;
}

// ---------------------------------------------------------------------------
// Flying enemies (M2h §3.1, §3.3). They follow their lane (s + lateral offset) like the others,
// with a quicker flutter, but never collide with ground enemies (so no queues and no unstick
// rule); flyers only ease apart from each other a little. At the lane end each picks a random
// point on STIRGE_DRUID_RING over the Druid, flies straight to it and hovers there biting, with
// no melee slots, so any number can attack at once.
// ---------------------------------------------------------------------------
function moveFlyer(game, enemy, dt) {
  if (enemy.state === EnemyState.WALKING) flyAlongLane(game, enemy, dt);
  else if (enemy.state === EnemyState.APPROACHING) flyToStand(game, enemy, dt);
  // BITING: hovers in place; the combat system handles its bites.
}

function flyAlongLane(game, enemy, dt) {
  const lane = enemy.lane;
  const max = maxOffset(enemy.type, lane);
  enemy.wanderTimer -= dt;
  if (enemy.wanderTimer <= 0) {
    enemy.wanderTarget = game.rng.range(-max, max);
    enemy.wanderTimer = game.rng.range(C.STIRGE_WANDER_INTERVAL[0], C.STIRGE_WANDER_INTERVAL[1]);
  }
  let offset = enemy.offset + clamp(enemy.wanderTarget - enemy.offset, -C.STIRGE_WANDER_SPEED * moveMult(enemy) * dt, C.STIRGE_WANDER_SPEED * moveMult(enemy) * dt);
  // Light separation from other flyers on the same lane: ease apart sideways, never blocked.
  for (const other of game.enemies) {
    if (other === enemy || !other.flying || other.lane !== lane || other.state !== EnemyState.WALKING) continue;
    if (Math.hypot(other.x - enemy.x, other.y - enemy.y) >= C.STIRGE_SEPARATION) continue;
    const away = Math.sign(offset - other.offset) || (enemy.id % 2 ? 1 : -1);
    offset += away * C.STIRGE_SEPARATION_SPEED * dt;
  }
  offset = clamp(offset, -max, max);
  const exitS = lane.path.length - C.ENEMY_SLOT_CLAIM_DISTANCE;
  const s = Math.min(enemy.s + enemySpeed(enemy) * dt, exitS);
  const p = laneWorldPos(lane, s, offset);
  enemy.stride += Math.hypot(p.x - enemy.x, p.y - enemy.y);
  enemy.s = s;
  enemy.offset = offset;
  enemy.x = p.x;
  enemy.y = p.y;
  faceAlongLane(enemy);
  if (s >= exitS) {
    const d = game.scene.level.druidPos;
    const angle = game.rng.range(0, Math.PI * 2);
    enemy.stand = { x: d.x + Math.cos(angle) * C.STIRGE_DRUID_RING, y: d.y + Math.sin(angle) * C.STIRGE_DRUID_RING, angle };
    enemy.state = EnemyState.APPROACHING;
  }
}

function flyToStand(game, enemy, dt) {
  const dx = enemy.stand.x - enemy.x;
  const dy = enemy.stand.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.min(enemySpeed(enemy) * dt, dist);
  if (dist > 0) {
    faceToward(enemy, dx, dy);
    enemy.x += (dx / dist) * step;
    enemy.y += (dy / dist) * step;
    enemy.stride += step;
  }
  if (dist - step < 0.5) {
    enemy.state = EnemyState.BITING;
    enemy.biteTimer = 0;
    enemy.bitingSince = game.combatTime; // the Druid's strike counts it as an attacker (M1e §2.3)
    const d = game.scene.level.druidPos;
    enemy.facing = d.x >= enemy.x ? 1 : -1;
  }
}

// Heavy footsteps (M2c §2.9): a sound event every stepSoundInterval s of walking.
function footsteps(enemy, before, dt) {
  const interval = enemyType(enemy).stepSoundInterval;
  if (!interval || (enemy.x === before.x && enemy.y === before.y)) return;
  enemy.stepTimer += dt * moveMult(enemy); // slowed: slower steps (M2k §3.5)
  if (enemy.stepTimer < interval) return;
  enemy.stepTimer -= interval;
  events.emit('enemyStep', { type: enemy.type, x: enemy.x, y: enemy.y });
}

// Move the enemy to (x, y) if nothing is in the way. Returns the blocking enemy, or null on success.
function tryMoveTo(game, enemy, x, y) {
  const blocker = findBlocker(game.enemies, enemy, x, y, enemy.collisionRadius);
  if (blocker) return blocker;
  const dx = x - enemy.x;
  faceToward(enemy, dx, y - enemy.y);
  enemy.stride += Math.hypot(dx, y - enemy.y);
  enemy.x = x;
  enemy.y = y;
  return null;
}

// Faces the way it is heading (dx, dy): left or right only once that is clearly sideways on screen
// (ENEMY_FACING_DEADZONE), so heading up or down the screen, or nudged sideways by a push or a
// drift, never flips the sprite back and forth.
function faceToward(enemy, dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len > 1e-6 && Math.abs(dx) >= C.ENEMY_FACING_DEADZONE * len) enemy.facing = Math.sign(dx);
}

// A lane walker faces along its lane where it is (the way it travels), never by its sideways moves.
function faceAlongLane(enemy) {
  const n = enemy.lane.path.smoothNormalAt(enemy.s); // the tangent is (n.y, -n.x)
  faceToward(enemy, n.y, -n.x);
}


function updateWander(game, enemy, dt) {
  const t = enemyType(enemy);
  enemy.wanderTimer -= dt;
  if (enemy.wanderTimer <= 0) {
    // keepSide (M2d §3.3): only a little wander round the side it keeps to.
    enemy.wanderTarget = t.keepSide
      ? clampOffset(enemy, enemy.sideOffset + game.rng.range(-t.sideWander, t.sideWander))
      : game.rng.range(-maxOffset(enemy.type, enemy.lane), maxOffset(enemy.type, enemy.lane));
    enemy.wanderTimer = game.rng.range(C.ENEMY_WANDER_INTERVAL[0], C.ENEMY_WANDER_INTERVAL[1]);
  }
}

function walk(game, enemy, dt) {
  const lane = enemy.lane;
  const exitS = lane.path.length - C.ENEMY_SLOT_CLAIM_DISTANCE;
  updateWander(game, enemy, dt);

  // Forward: the whole step, or as much of it as doesn't close on an enemy it touches ahead.
  const ds = Math.max(0, Math.min(enemySpeed(enemy) * dt, exitS - enemy.s));
  const { step, holder } = forwardStep(game, enemy, ds);
  enemy.heldBy = holder ? holder.id : null;

  // Held up: steer to the side with room; held up long enough: squeeze (a smaller spacing circle).
  if (holder) {
    enemy.heldTime += dt;
    steerAround(game, enemy, holder, step);
  } else enemy.heldTime = Math.max(0, enemy.heldTime - dt);
  const rate = C.ENEMY_SQUEEZE_RATE * dt;
  enemy.squeeze = enemy.heldTime > stuckTime(game.scene.level)
    ? Math.max(C.ENEMY_SQUEEZE_MIN, enemy.squeeze - rate)
    : Math.min(1, enemy.squeeze + rate);

  const lateral = (holder ? C.ENEMY_SIDESTEP_SPEED : C.ENEMY_WANDER_SPEED) * moveMult(enemy) * dt;
  const s = enemy.s + step;
  let offset = enemy.offset + clamp(enemy.wanderTarget - enemy.offset, -lateral, lateral);

  // Soft spacing: pushed sideways out of anyone it overlaps (its share), never back along the lane.
  const p = laneWorldPos(lane, s, offset);
  const push = spacingPush(game.enemies, enemy, p.x, p.y);
  const n = lane.path.normalAt(s);
  offset += (push.x * n.x + push.y * n.y) * Math.min(1, C.ENEMY_PUSH_RATE * dt);
  placeOnLane(enemy, s, clampOffset(enemy, offset, s));

  if (enemy.s >= exitS) {
    enemy.state = EnemyState.WAITING;
    tryClaimSlots(game, enemy);
  }
}

// Puts a lane walker at (s, offset), facing along its lane, its stride counted.
function placeOnLane(enemy, s, offset) {
  const pos = laneWorldPos(enemy.lane, s, offset);
  enemy.stride += Math.hypot(pos.x - enemy.x, pos.y - enemy.y);
  enemy.s = s;
  enemy.offset = offset;
  enemy.x = pos.x;
  enemy.y = pos.y;
  faceAlongLane(enemy);
}

// How far along its lane it can go this step (up to ds) without closing on an enemy its spacing
// circle touches there, and the nearest such enemy (null: the full step is free).
function forwardStep(game, enemy, ds) {
  if (ds <= 0) return { step: 0, holder: null };
  const r = spacingRadius(enemy);
  let holder = null;
  for (const f of [1, 0.5, 0.25, 0]) {
    const pos = laneWorldPos(enemy.lane, enemy.s + ds * f, enemy.offset);
    let blocked = null;
    let nearest = Infinity;
    for (const other of game.enemies) {
      if (other === enemy || other.flying || other.stationary) continue;
      const d = Math.hypot(other.x - pos.x, other.y - pos.y);
      const gap = d - r - spacingRadius(other);
      if (gap >= 0 || d >= Math.hypot(other.x - enemy.x, other.y - enemy.y)) continue; // clear, or not closing on it
      if (gap < nearest) { blocked = other; nearest = gap; }
    }
    if (!blocked) return { step: ds * f, holder };
    holder ??= blocked;
  }
  return { step: 0, holder };
}

// Held up by `holder`: aim for the side of it with room: inside the corridor (and off a bend's
// inside) and clear of other enemies there; failing both, the side with less in the way.
function steerAround(game, enemy, holder, step) {
  const lane = enemy.lane;
  const s = enemy.s + step;
  const c = lane.path.pointAt(s);
  const n = lane.path.normalAt(s);
  const holderOffset = (holder.x - c.x) * n.x + (holder.y - c.y) * n.y;
  const need = spacingRadius(enemy) + spacingRadius(holder) + 1;
  const range = offsetRange(enemy.type, lane, s);
  let best = null;
  for (const dir of [1, -1]) {
    const want = holderOffset + dir * need;
    const target = clamp(want, range.lo, range.hi);
    const pos = laneWorldPos(lane, s, target);
    let crowd = Math.abs(want - target); // short of room against the corridor's side
    for (const other of game.enemies) {
      if (other === enemy || other === holder || other.flying || other.stationary) continue;
      crowd += Math.max(0, spacingRadius(enemy) + spacingRadius(other) - Math.hypot(other.x - pos.x, other.y - pos.y));
    }
    crowd += Math.abs(target - enemy.offset) * 0.01; // all else equal, the nearer side
    if (!best || crowd < best.crowd) best = { crowd, target };
  }
  enemy.wanderTarget = best.target;
  enemy.wanderTimer = Math.max(enemy.wanderTimer, C.ENEMY_WANDER_INTERVAL[0]);
}

// Waiting at its lane end: eased sideways out of enemies that squeeze in beside it.
function easeApart(game, enemy, dt) {
  if (holdsGround(enemy)) return;
  const push = spacingPush(game.enemies, enemy, enemy.x, enemy.y);
  const n = enemy.lane.path.normalAt(enemy.s);
  const offset = clampOffset(enemy, enemy.offset + (push.x * n.x + push.y * n.y) * Math.min(1, C.ENEMY_PUSH_RATE * dt));
  if (offset !== enemy.offset) placeOnLane(enemy, enemy.s, offset);
}

// Where an enemy holding melee slots [first, first + n) stands: the slot itself for one slot;
// for more, the midpoint angle between them, further out by its extra radius (M1e §3.5).
function standPoint(game, enemy, first, n) {
  const slots = game.meleeSlots;
  if (n === 1 && extraRadius(enemy) === 0) {
    const slot = slots[first];
    return { x: slot.x, y: slot.y, angle: slot.angle };
  }
  const angle = slots[first].angle + ((n - 1) / 2) * ((Math.PI * 2) / slots.length);
  const r = C.DRUID_MELEE_RADIUS + extraRadius(enemy);
  const home = game.scene.level.druidPos;
  return { x: home.x + Math.cos(angle) * r, y: home.y + Math.sin(angle) * r, angle };
}

// Claim the nearest group of meleeSlotsUsed adjacent free slots (§12.5, M1e §3.5), not reserved by
// another enemy. Without one, the enemy keeps waiting at the lane end; one needing several slots
// then reserves a group (the one with the fewest slots taken, then the nearest), so as its slots free
// up no single-slot enemy takes them and it gets its turn.
function tryClaimSlots(game, enemy) {
  const slots = game.meleeSlots;
  const n = enemyType(enemy).meleeSlotsUsed;
  const groupAt = (first) => Array.from({ length: n }, (_, k) => (first + k) % slots.length);
  const othersReserve = (i) => slots[i].reservedBy !== null && slots[i].reservedBy !== enemy.id;
  let best = null;
  let bestDist = Infinity;
  for (let first = 0; first < slots.length; first++) {
    const group = groupAt(first);
    if (group.some((i) => slots[i].enemyId !== null || othersReserve(i))) continue;
    const stand = standPoint(game, enemy, first, n);
    const d = Math.hypot(stand.x - enemy.x, stand.y - enemy.y);
    if (d < bestDist) {
      bestDist = d;
      best = { group, stand };
    }
  }
  if (!best) {
    if (n > 1 && !slots.some((sl) => sl.reservedBy === enemy.id)) reserveSlots(game, enemy, groupAt, othersReserve);
    return;
  }
  for (const sl of slots) if (sl.reservedBy === enemy.id) sl.reservedBy = null;
  for (const i of best.group) slots[i].enemyId = enemy.id;
  enemy.slots = best.group;
  enemy.stand = best.stand;
  enemy.state = EnemyState.APPROACHING;
}

function reserveSlots(game, enemy, groupAt, othersReserve) {
  const slots = game.meleeSlots;
  let best = null;
  for (let first = 0; first < slots.length; first++) {
    const group = groupAt(first);
    if (group.some(othersReserve)) continue;
    const taken = group.filter((i) => slots[i].enemyId !== null).length;
    const stand = standPoint(game, enemy, first, group.length);
    const d = Math.hypot(stand.x - enemy.x, stand.y - enemy.y);
    if (!best || taken < best.taken || (taken === best.taken && d < best.d)) best = { group, taken, d };
  }
  if (best) for (const i of best.group) slots[i].reservedBy = enemy.id;
}

// A reservation lapses once its enemy is gone or no longer waiting (it claimed its slots, was
// confused, died).
function dropStaleReservations(game) {
  for (const sl of game.meleeSlots ?? []) {
    if (sl.reservedBy === null) continue;
    const e = game.enemies.find((x) => x.id === sl.reservedBy);
    if (!e || e.state !== EnemyState.WAITING) sl.reservedBy = null;
  }
}

// Steering tries: straight at the target first, then turned progressively further.
// Always trying the same side first makes two enemies meeting head-on pass each other.
const STEER_ANGLES = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5];

// Walk to the claimed stand point (world space): straight at it when it is close in angle,
// otherwise round the Druid along the approach ring so the enemy passes outside the biters.
function approach(game, enemy, dt) {
  const stand = enemy.stand;
  const d = game.scene.level.druidPos;
  const angle = Math.atan2(enemy.y - d.y, enemy.x - d.x);
  const dAngle = wrapAngle(stand.angle - angle);

  let target = stand;
  if (Math.abs(dAngle) > C.ENEMY_DIRECT_APPROACH_ANGLE) {
    // A point a little further round the approach ring, toward the stand point.
    const a = angle + Math.sign(dAngle) * C.ENEMY_DIRECT_APPROACH_ANGLE * 0.5;
    const ring = C.DRUID_APPROACH_RADIUS + extraRadius(enemy);
    target = { x: d.x + Math.cos(a) * ring, y: d.y + Math.sin(a) * ring };
  }

  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.min(enemySpeed(enemy) * dt, dist);
  const heading = Math.atan2(dy, dx);
  const minDruidDist = C.DRUID_RADIUS + enemy.radius;
  for (const turn of STEER_ANGLES) {
    const x = enemy.x + Math.cos(heading + turn) * step;
    const y = enemy.y + Math.sin(heading + turn) * step;
    if (Math.hypot(x - d.x, y - d.y) < minDruidDist) continue; // never walk into the Druid
    // Soft spacing: steps toward the stand, pushed out of the enemies it overlaps (its share; all of
    // it off the biters at their slots), never into the Druid.
    const push = spacingPush(game.enemies, enemy, x, y);
    const k = Math.min(1, C.ENEMY_PUSH_RATE * dt);
    let nx = x + push.x * k;
    let ny = y + push.y * k;
    const fromDruid = Math.hypot(nx - d.x, ny - d.y);
    if (fromDruid < minDruidDist) {
      nx = d.x + ((nx - d.x) / (fromDruid || 1)) * minDruidDist;
      ny = d.y + ((ny - d.y) / (fromDruid || 1)) * minDruidDist;
    }
    faceToward(enemy, Math.cos(heading + turn), Math.sin(heading + turn)); // where it heads, not where a push nudges it
    enemy.stride += Math.hypot(nx - enemy.x, ny - enemy.y);
    enemy.x = nx;
    enemy.y = ny;
    break;
  }

  if (Math.hypot(stand.x - enemy.x, stand.y - enemy.y) < C.ENEMY_STAND_SNAP) { // there (a push may keep it a hair off): it steps onto its stand
    enemy.x = stand.x;
    enemy.y = stand.y;
    enemy.state = EnemyState.BITING;
    enemy.biteTimer = 0;
    enemy.bitingSince = game.combatTime; // Druid melee tie-break: attacking longest (M1e §2.3)
    enemy.facing = d.x >= enemy.x ? 1 : -1;
  }
}
