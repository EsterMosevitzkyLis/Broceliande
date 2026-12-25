// Enemy–enemy spacing (spec §12.4, reworked): ground enemies are circles of their collision radius
// (M2d §3.2); flying enemies (M2h §3.1) and egg sacs (M6b §5.1) are ignored here.
// - At a spawn point the circle must be free (findBlocker), and a confused enemy walking back still
//   collides hard (movementSystem.js walkBack).
// - Otherwise spacing is soft: overlapping enemies push each other apart (spacingPush), the smaller
//   one more; one that stands its ground (biting at its melee slots, held by a summon or a wall,
//   winding up a blow, throwing) isn't pushed, the other takes the whole push. An enemy squeezing past
//   (movementSystem.js) has a smaller spacing circle (its squeeze, down to ENEMY_SQUEEZE_MIN).
// The check is in world space, so it also covers lanes converging near the Druid.

import { EnemyState, AttackState } from '../entities/enemy.js';

const ignored = (e) => e.flying || e.stationary;

// Its spacing circle's radius now.
export const spacingRadius = (e) => e.collisionRadius * (e.squeeze ?? 1);

// Whether it stands its ground: other enemies are pushed off it, it isn't pushed.
export function holdsGround(e) {
  return e.state === EnemyState.BITING || e.blockedBy !== null || e.attack === AttackState.WINDUP || e.throwing === true;
}

// Returns the first other enemy that a circle of `radius` at (x, y) would overlap, or null.
// self: the enemy being moved (skipped), or null when testing a spawn point.
// Two enemies that already overlap may make any move that doesn't bring them closer, so they can
// separate.
export function findBlocker(enemies, self, x, y, radius) {
  for (const other of enemies) {
    if (other === self || ignored(other)) continue;
    const touch = radius + other.collisionRadius;
    const d = Math.hypot(other.x - x, other.y - y);
    if (d >= touch) continue;
    if (self && d >= Math.hypot(other.x - self.x, other.y - self.y)) continue; // already overlapping: moving apart (or alongside)
    return other;
  }
  return null;
}

// The push (world px) that would take `self`, standing at (x, y), out of every enemy it overlaps:
// its share of each overlap, by size (the other's radius over both radii: the smaller moves more),
// all of it against one that holds its ground. Exactly on top of another: apart sideways by id.
export function spacingPush(enemies, self, x, y) {
  const r = spacingRadius(self);
  let px = 0;
  let py = 0;
  for (const other of enemies) {
    if (other === self || ignored(other)) continue;
    const need = r + spacingRadius(other);
    let dx = x - other.x;
    let dy = y - other.y;
    let d = Math.hypot(dx, dy);
    if (d >= need) continue;
    if (d < 1e-6) {
      const a = (self.id * 2.399) % (Math.PI * 2);
      dx = Math.cos(a); dy = Math.sin(a); d = 1;
    }
    const share = holdsGround(other) ? 1 : other.collisionRadius / (self.collisionRadius + other.collisionRadius);
    const k = ((need - Math.hypot(x - other.x, y - other.y)) * share) / d;
    px += dx * k;
    py += dy * k;
  }
  return { x: px, y: py };
}
