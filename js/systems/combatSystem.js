// Damage and death: turrets, pebbles and Toader pellets (spec §10, M1f §6), enemies attacking the Druid (§12.5).
// Vulture pecks and blocking live in vultureSystem.js and use damageEnemy from here.
// Every enemy type goes through the same code; per-type values come from ENEMY_TYPES.

import * as C from '../config.js';
import { EnemyState, AttackState, enemyType, remainingDistance } from '../entities/enemy.js';
import { turretType, turretRange, turretDamage, turretFireInterval, turretMuzzle, turretTargets, levelStats, isWallType } from '../entities/turret.js';
import { createProjectile } from '../entities/projectile.js';
import { dropLoot } from './dropSystem.js';
import { createCloud, isInsideCloud } from './cloudSystem.js';
import { corrodeMult, applyBurn, isConfused } from './statusSystem.js';
import { spreadWildfire } from './burnSystem.js';
import { isBeingUpgraded } from './doubleSystem.js';
import { events } from '../events.js';
import { willRise, layBody, burnToAsh } from './riseSystem.js';
import { sinkAtHalf } from './bogKingSystem.js';
import { pylonFell, pylonsInRange, targetById } from './oracleSystem.js';
import { canTarget } from './camouflageSystem.js';
import { wallById, damageWall } from './wallSystem.js';
import { isDruidImmune, savedByPhoenix } from './potionSystem.js';
import { applyVenom } from './venomSystem.js';
import { addHitNumber } from '../effects.js';

const TIMER_EPSILON = 1e-9; // s, so timers built from 1/60 s steps fire on time

// ---------------------------------------------------------------------------
// Turrets (§10.2)
// ---------------------------------------------------------------------------

// The in-range enemies by priority, best first: least remaining lane distance to the Druid
// (enemies already at the Druid count as 0), whatever its type (M1e §3.4). Ties go to the nearer
// one. The Sprinkler aims at the first; Twin shot (M2m §2.3) at the first two.
// M6b §6: never the bound Iron Oracle; relic pylons (nearest first) only when no enemy is in range.
// M6c §2.1: never a camouflaged hunter (though its range reveals one, camouflageSystem.js).
function selectTargets(game, turret, count) {
  const range = turretRange(turret);
  const inRange = [];
  for (const enemy of game.enemies) {
    if (!canTarget(enemy)) continue;
    const dist = Math.hypot(enemy.x - turret.x, enemy.y - turret.y);
    if (dist <= range) inRange.push({ enemy, dist, remaining: remainingDistance(enemy) });
  }
  if (!inRange.length) return pylonsInRange(game, turret.x, turret.y, range).slice(0, count);
  inRange.sort((a, b) => a.remaining - b.remaining || a.dist - b.dist);
  return inRange.slice(0, count).map((c) => c.enemy);
}

function turnToward(turret, target, dt) {
  const desired = Math.atan2(target.y - turret.y, target.x - turret.x);
  const diff = Math.atan2(Math.sin(desired - turret.angle), Math.cos(desired - turret.angle));
  const maxTurn = C.TURRET_TURN_SPEED * dt;
  turret.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
}


export function updateTurrets(game, dt) {
  for (const turret of game.turrets) {
    if (isWallType(turret.type)) continue; // M6d §2: a Scale Bulwark raises a wall instead of firing
    turret.cooldown -= dt;
    // No firing while a Bough Double upgrades it (§11.2, M1i §2.5). It stays ready, so a cancel resumes firing immediately.
    if (isBeingUpgraded(game, turret.slotIndex)) {
      turret.cooldown = Math.max(0, turret.cooldown);
      turret.targetId = null;
      continue;
    }
    const cloud = turretType(turret.type).attack === 'cloud';
    const targets = cloud ? [selectCloudTarget(game, turret)].filter(Boolean) : selectTargets(game, turret, turretTargets(turret));
    const target = targets[0];
    turret.targetId = target ? target.id : null;
    if (!target) {
      turret.cooldown = Math.max(0, turret.cooldown); // stays ready while there is no target
      continue;
    }

    turnToward(turret, target, dt);
    if (turret.cooldown > 0) continue;
    if (turretType(turret.type).attack === 'cone') {
      breatheFire(game, turret, target);
      continue;
    }
    // Twin shot (M2m §2.3): one pebble per target, leaving side by side; one sound per volley.
    const muzzle = turretMuzzle(turret);
    targets.forEach((t, i) => {
      const from = targets.length > 1 ? { x: muzzle.x + (i ? 1 : -1) * C.TWIN_SHOT_SPREAD, y: muzzle.y } : muzzle;
      const p = createProjectile(game.nextEntityId++, from, t.id, turretDamage(turret), cloud ? 'pellet' : 'pebble', turret.type, turret.level);
      p.twin = i > 0; // a second shot, for the debug panel (M2m §3)
      game.projectiles.push(p);
    });
    events.emit('turretFired', { type: turret.type, x: turret.x, y: turret.y });
    turret.lastFireTime = game.combatTime;
    turret.cooldown += turretFireInterval(turret); // carry the remainder so the rate is exact
  }
}

// Cinderjaw (M2o §2.1): a cone from the turret's centre, `range` long and the level's angle wide,
// pointed at the target. Every enemy whose centre is inside it, ground or flying, catches fire and
// takes the hit, once, now (burning first, so a breath that kills spreads Wildfire at level 5).
// The cone shows briefly (game.coneBursts, visual only).
function breatheFire(game, turret, target) {
  const stats = levelStats(turret.type, turret.level);
  const range = turretRange(turret);
  const aim = Math.atan2(target.y - turret.y, target.x - turret.x);
  const half = (stats.cone.angle / 2) * (Math.PI / 180);
  const inCone = game.enemies.filter((e) => {
    if (e.bound) return false; // M6b §6
    const dx = e.x - turret.x;
    const dy = e.y - turret.y;
    if (Math.hypot(dx, dy) > range) return false;
    return Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aim), Math.cos(Math.atan2(dy, dx) - aim))) <= half;
  });
  for (const e of inCone) {
    applyBurn(game, e, stats.cone.burn, turret.id, turret.level);
    hitTarget(game, e, stats.damage, `${turret.type}:impact:${turret.level}`);
  }
  if (target.pylon) hitTarget(game, target, stats.damage, `${turret.type}:impact:${turret.level}`); // M6b §6
  game.coneBursts.push({ x: turret.x, y: turret.y, aim, half, range, level: turret.level, type: turret.type, age: 0 }); // type: its look (M3c §4.2)
  turret.aim = aim;
  events.emit('turretFired', { type: turret.type, x: turret.x, y: turret.y });
  turret.lastFireTime = game.combatTime;
  turret.cooldown += stats.fireInterval;
}

// Poison Toader targeting (M1f §6.3): among enemies in range, prefer those not already inside
// an active cloud, then the least remaining lane distance (ties: nearer). If every enemy in
// range is already in a cloud, the second rule alone. M6b §6: as selectTargets, never the bound
// Iron Oracle, and the nearest relic pylon when no enemy is in range.
function selectCloudTarget(game, turret) {
  const range = turretRange(turret);
  let best = null;
  let bestKey = null;
  for (const enemy of game.enemies) {
    const dist = Math.hypot(enemy.x - turret.x, enemy.y - turret.y);
    if (dist > range) continue;
    if (enemy.flying && !C.CLOUDS_HIT_FLYERS) continue; // M2h §3.4: Toaders don't target flyers
    if (!canTarget(enemy)) continue; // M6b §6, M6c §2.1
    const key = [isInsideCloud(game, enemy) ? 1 : 0, remainingDistance(enemy), dist];
    if (!best || key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) {
      best = enemy;
      bestKey = key;
    }
  }
  return best ?? pylonsInRange(game, turret.x, turret.y, range)[0] ?? null;
}

// ---------------------------------------------------------------------------
// Pebbles (§10.3): homing; vanish without damage if the target died first.
// ---------------------------------------------------------------------------
export function updateProjectiles(game, dt) {
  const remaining = [];
  for (const p of game.projectiles) {
    const pellet = p.kind === 'pellet';
    const step = turretType(p.source).projectileSpeed * dt; // pebble or pellet speed, per turret type
    const target = targetById(game, p.targetId); // an enemy, or a relic pylon (M6b §6)
    if (target) {
      // Remember where the target was: a pellet bursts there if it dies in flight (M1f §6.4).
      p.lastX = target.x;
      p.lastY = target.y;
      p.lastHitHeight = target.pylon ? target.hitHeight : enemyType(target).hitHeight;
    } else if (!pellet || p.lastX === null) {
      continue; // pebble: target gone, it disappears
    }

    const tx = target ? target.x : p.lastX;
    const ty = (target ? target.y : p.lastY) - p.lastHitHeight;
    const dist = Math.hypot(tx - p.x, ty - p.y);
    if (dist <= step) {
      if (pellet) {
        // Impact: damage the target if it is still alive, and a cloud bursts on the ground there.
        if (target) hitTarget(game, target, p.damage, `${p.source}:impact:${p.level}`);
        createCloud(game, p.lastX, p.lastY, p.source, p.level);
      } else {
        const taken = hitTarget(game, target, p.damage, `${p.source}:impact:${p.level}`);
        if (p.twin) game.traitStats.twinShotDamage += taken; // M2m §3
      }
      continue;
    }
    p.dirX = (tx - p.x) / dist;
    p.dirY = (ty - p.y) / dist;
    p.x += p.dirX * step;
    p.y += p.dirY * step;
    remaining.push(p);
  }
  game.projectiles = remaining;
}

// source: what dealt it, '<turretType>:impact:<level>', '<turretType>:cloud:<level>' or
// 'squirrel', for the debug panel's damage figures (M1f §7, M1h §4). Only damage actually taken
// is counted (no overkill). Every damage source goes through here, so armor (M2l §1.3, the Grim
// Bear's Thick hide) applies to all of them: each hit loses `armor`, but never below 1 (a hit of 1
// or less stays as it is). A reduced hit throws a small grey spark. A Corroded enemy (M2m §2.4)
// takes its mult more from every hit, before armor. M6b §3: then a shield takes what it can (it
// shatters when used up), and the rest comes off HP. Returns the HP damage actually taken.
export function damageEnemy(game, enemy, damage, source = null) {
  if (enemy.bound) return 0; // M6b §6: the Iron Oracle on his perch, while any pylon stands
  const armor = enemyType(enemy).armor ?? 0;
  const afterArmor = (d) => (armor > 0 ? Math.min(d, Math.max(1, d - armor)) : d);
  let plain = afterArmor(damage);
  let dealt = afterArmor(damage * corrodeMult(enemy));
  if (plain < damage) {
    game.traitStats.armorBlocked += damage - plain;
    game.armorSparks.push({ x: enemy.x, y: enemy.y - enemyType(enemy).hitHeight * 0.6, age: 0 });
  }
  const shield = enemy.statuses.shielded;
  if (shield) {
    const absorbed = Math.min(shield.amount, dealt);
    shield.amount -= absorbed;
    game.traitStats.shieldAbsorbed += absorbed;
    dealt -= absorbed;
    plain = Math.max(0, plain - absorbed);
    if (shield.amount <= 1e-9) {
      delete enemy.statuses.shielded;
      game.shieldShatters.push({ x: enemy.x, y: enemy.y - enemyType(enemy).hitHeight * 0.6, r: enemy.radius, seed: enemy.id, age: 0 });
      events.emit('shieldBroken', { type: enemy.type, x: enemy.x, y: enemy.y });
    }
    enemy.lastHitTime = game.combatTime;
    if (dealt <= 0) return 0;
  }
  const left = Math.max(0, enemy.hp);
  const taken = Math.min(dealt, left);
  game.traitStats.corrosionExtra += taken - Math.min(plain, left);
  if (source) recordDamage(game, source, taken);
  enemy.hp -= dealt;
  enemy.lastHitTime = game.combatTime;
  if (sinkAtHalf(game, enemy)) return taken; // M3b §5.2: the Bog King sinks at half HP
  if (enemy.hp <= 0) killEnemy(game, enemy);
  return taken;
}

// M6b §6: a relic pylon takes a hit: PYLON_ARMOR off it as an enemy's armor (never below 1), then
// HP; at 0 it breaks (oracleSystem.js pylonFell). Returns the damage taken.
export function damagePylon(game, pylon, damage, source = null) {
  if (pylon.broken) return 0;
  const armor = C.PYLON_ARMOR;
  const dealt = armor > 0 ? Math.min(damage, Math.max(1, damage - armor)) : damage;
  if (dealt < damage) {
    game.traitStats.armorBlocked += damage - dealt;
    game.armorSparks.push({ x: pylon.x, y: pylon.y - pylon.hitHeight, age: 0 });
  }
  const taken = Math.min(dealt, pylon.hp);
  if (source) recordDamage(game, source, taken);
  pylon.hp -= dealt;
  pylon.lastHitTime = game.combatTime;
  if (pylon.hp <= 0) {
    pylon.hp = 0;
    pylonFell(game, pylon);
  }
  return taken;
}

// A hit on what a turret or Vulture aims at: an enemy or a relic pylon, with its damage number
// (none on the bound Iron Oracle or a broken pylon, which take no damage).
export function hitTarget(game, target, damage, source = null) {
  if (!target.bound && !target.broken) addHitNumber(game, target, damage);
  return target.pylon ? damagePylon(game, target, damage, source) : damageEnemy(game, target, damage, source);
}

// After one of its bites or blows lands on anything (M2l §1.3, the Grim Stirge's Bloodsucker):
// heals its type's lifesteal, up to its max HP, with a tiny red sparkle.
export function lifestealOnBite(game, enemy) {
  const heal = Math.min(enemyType(enemy).lifesteal ?? 0, enemy.maxHp - enemy.hp);
  if (heal <= 0) return;
  enemy.hp += heal;
  game.traitStats.lifestealHealed += heal;
  game.healSparkles.push({ enemyId: enemy.id, age: 0 });
}

function recordDamage(game, source, amount) {
  game.damageStats[source] = (game.damageStats[source] ?? 0) + amount;
}

// ---------------------------------------------------------------------------
// Enemies attacking the Druid (§12.5), each with its type's damage and interval
// ---------------------------------------------------------------------------
// An enemy's blow (or a venom tick) lands on the Druid: its damage × druid.damageTakenMult (M2p,
// Ward Torc, Ward of Bark). Returns the HP actually lost. Potions §5: none while a Phoenix save's
// immunity lasts, and a blow that would bring him to 0 is taken by a Phoenix Draught on his belt.
export function hurtDruid(game, damage) {
  if (isDruidImmune(game)) return 0;
  const lost = Math.min(game.druidHp, damage * game.stats['druid.damageTakenMult']);
  if (lost > 0 && lost >= game.druidHp && savedByPhoenix(game)) return 0;
  game.druidHp -= lost;
  return lost;
}

export function updateMelee(game, dt) {
  for (const enemy of game.enemies) {
    if (enemy.state !== EnemyState.BITING) continue;
    if (enemy.blockedBy !== null) continue; // attacking a Vulture instead; Druid attacks pause
    const t = enemyType(enemy);
    if (t.windupTime) continue; // wind-up attackers: updateWindupAttacks
    enemy.biteTimer += dt;
    if (enemy.biteTimer >= t.attackInterval) {
      enemy.biteTimer -= t.attackInterval;
      enemy.bites++;
      enemy.lastBiteTime = game.combatTime;
      hurtDruid(game, t.damage);
      applyVenom(game, enemy); // spiders' bites poison him (venomSystem.js)
      game.druidLastHitTime = game.combatTime;
      lifestealOnBite(game, enemy);
      events.emit('enemyAttacked', { type: enemy.type, target: 'druid' });
    }
  }
}

// ---------------------------------------------------------------------------
// Wind-up attacks (M2c §2.5): enemies with a windupTime (the Ogre) attack the Druid and the
// summons blocking them (Vultures, Squirrels) with one readable sequence: wind-up, then a blow
// whose damage lands at that moment. The interval is measured between blows. Its target is the
// blocker if held up, else the Druid if it stands at its melee slots. If that target dies or
// leaves during the wind-up, the blow lands on nothing; the next wind-up picks the current one.
// ---------------------------------------------------------------------------
function currentAttackTarget(enemy) {
  if (enemy.blockedBy !== null) return { kind: 'summon', id: enemy.blockedBy };
  if (enemy.state === EnemyState.BITING) return { kind: 'druid' };
  return null;
}

// M6d §2.5: or the Scale Bulwark wall holding it up.
function summonById(game, id) {
  return game.vultures.find((v) => v.id === id) ?? game.squirrels.find((s) => s.id === id) ?? wallById(game, id);
}

export function updateWindupAttacks(game, dt) {
  for (const enemy of game.enemies) {
    const t = enemyType(enemy);
    if (!t.windupTime) continue;
    if (isConfused(enemy)) { // Potions §5: attacks nothing while confused (applyConfuse dropped any wind-up)
      enemy.attack = AttackState.READY;
      continue;
    }
    if (enemy.attack === AttackState.READY) {
      // Counts up to the moment it may wind up, then waits there for a target.
      enemy.sinceBlow = Math.min(enemy.sinceBlow + dt, t.attackInterval - t.windupTime);
      const target = currentAttackTarget(enemy);
      if (!target || enemy.sinceBlow < t.attackInterval - t.windupTime - TIMER_EPSILON) continue;
      enemy.attack = AttackState.WINDUP;
      enemy.windupElapsed = 0;
      enemy.windupTarget = target;
      events.emit('enemyWindup', { type: enemy.type, x: enemy.x, y: enemy.y });
      continue;
    }
    // WINDUP
    enemy.windupElapsed += dt;
    if (enemy.windupElapsed < t.windupTime - TIMER_EPSILON) continue;
    blow(game, enemy, t);
  }
}

// The blow: damage to the wind-up's target if it is still there and still this enemy's target.
// Dust ring at the target (or in front of the club if it hit nothing), flash, screen shake.
// Splash (M2l §1.3, the Grim Ogre's Crushing blow): a blow that lands also hits every other
// summon within splashRadius of its target for splashRatio × its damage (never the Druid, who is
// only hurt as the target), and its dust ring spreads to splashRadius.
function blow(game, enemy, t) {
  const aim = enemy.windupTarget;
  const now = currentAttackTarget(enemy);
  const same = now && now.kind === aim.kind && now.id === aim.id;
  let at = { x: enemy.x + enemy.facing * enemy.radius * 1.1, y: enemy.y + enemy.radius * 0.4 };
  let landed = false;
  if (same && aim.kind === 'druid') {
    hurtDruid(game, t.damage);
    applyVenom(game, enemy); // the Broodmother's bite poisons him (venomSystem.js)
    game.druidLastHitTime = game.combatTime;
    at = { ...game.scene.level.druidPos };
    landed = true;
    events.emit('enemyAttacked', { type: enemy.type, target: 'druid' });
  } else if (same) {
    const unit = summonById(game, aim.id);
    if (unit && unit.hp > 0) {
      if (unit.isWall) {
        damageWall(game, unit, t.damage, enemy); // M6d §2.5: a boss's full blow
      } else {
        unit.hp -= t.damage;
        unit.lastHitTime = game.combatTime;
      }
      at = { x: unit.x, y: unit.y };
      landed = true;
      events.emit('enemyAttacked', { type: enemy.type, target: unit.isWall ? 'wall' : 'summon' });
    }
  }
  if (!same) events.emit('enemyAttacked', { type: enemy.type, target: 'nothing' });
  if (landed) {
    lifestealOnBite(game, enemy);
    if (t.splashRatio) splash(game, at, aim.kind === 'summon' ? aim.id : null, t);
  }
  // M3b §5.3: the Bog King's slam throws up a wide splash ring and shakes the screen harder (M6b §6:
  // the Iron Oracle's staff too, a dust ring).
  const king = t.role === 'boss';
  game.dustRings.push({ x: at.x, y: at.y, age: 0, wet: t.baseType === 'bogKing', radius: king ? C.BOG_KING_SPLASH_RADIUS : landed && t.splashRatio ? t.splashRadius : C.OGRE_DUST_RADIUS });
  game.shake = king ? { age: 0, px: C.BOG_KING_SHAKE_PX, time: C.BOG_KING_SHAKE_TIME } : { age: 0 };
  enemy.attack = AttackState.READY;
  enemy.sinceBlow = 0;
  enemy.windupTarget = null;
  enemy.lastBlowTime = game.combatTime;
  enemy.lastBiteTime = game.combatTime;
  enemy.bites++;
}

// Splash damage on the Vultures and Squirrels near a blow's target, except the target itself.
// They flash like any hit.
function splash(game, at, targetId, t) {
  const damage = t.damage * t.splashRatio;
  for (const unit of [...game.vultures, ...game.squirrels]) {
    if (unit.id === targetId || unit.hp <= 0) continue;
    if (Math.hypot(unit.x - at.x, unit.y - at.y) > t.splashRadius) continue;
    game.traitStats.splashDamage += Math.min(damage, unit.hp);
    unit.hp -= damage;
    unit.lastHitTime = game.combatTime;
  }
}

// Remove an enemy immediately, release all its melee slots and roll its drops (§12.5, §13,
// M1d §1, M1e §3.3, §3.5).
export function killEnemy(game, enemy) {
  const i = game.enemies.indexOf(enemy);
  if (i === -1) return;
  game.enemies.splice(i, 1);
  for (const s of enemy.slots) game.meleeSlots[s].enemyId = null;
  enemy.slots = [];
  // M3b §3: rising dead. A first death leaves a body that rises again (no drops yet); dying while
  // burning instead burns it to ash, and it stays dead.
  if (willRise(game, enemy)) {
    if (!enemy.statuses.burning) {
      layBody(game, enemy);
      return;
    }
    burnToAsh(game, enemy);
  } else {
    game.deathFades.push({ enemy: { ...enemy, statuses: {} }, age: 0 }); // visual only (renderer.js)
  }
  game.enemyCounts[enemy.type].alive--;
  game.enemyCounts[enemy.type].killed++;
  events.emit('enemyDied', { type: enemy.type, x: enemy.x, y: enemy.y });
  dropLoot(game, enemy);
  spreadWildfire(game, enemy); // M2o §2.3: a burning enemy with a Wildfire burn lights those near it
}
