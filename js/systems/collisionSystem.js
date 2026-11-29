// Enemy–enemy collision (spec §12.4): ground enemies are circles of their collision radius
// (M2d §3.2) that must never overlap; flying enemies (M2h §3.1) are ignored here. Movement systems
// propose a position and ask here whether it is free.
// The check is in world space, so it also covers lanes converging near the Druid.

// Whether two enemies ignore each other: one is passing through the other (unstick rule, M2d §3.4).
export function passing(a, b) {
  return a.passThroughId === b.id || b.passThroughId === a.id;
}

// Returns the first other enemy that a circle of `radius` at (x, y) would overlap, or null.
// self: the enemy being moved (skipped, along with any enemy it is passing through), or null
// when testing a spawn point.
// Two enemies that already overlap (one came up on top of the other: a body rising where it fell,
// a Thrall the Bog King raised) may make any move that doesn't bring them closer, so they can
// separate; otherwise every step stays overlapping, is blocked, and both stand there for good.
export function findBlocker(enemies, self, x, y, radius) {
  for (const other of enemies) {
    if (other === self || other.flying || other.stationary || (self && passing(self, other))) continue; // flyers pass over (M2h §3.1); egg sacs block nothing (M6b §5.1)
    const touch = radius + other.collisionRadius;
    const d = Math.hypot(other.x - x, other.y - y);
    if (d >= touch) continue;
    if (self && d >= Math.hypot(other.x - self.x, other.y - self.y)) continue; // already overlapping: moving apart (or alongside)
    return other;
  }
  return null;
}
