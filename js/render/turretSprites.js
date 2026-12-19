// Turrets with a hand-drawn look (the turrets tab's sprite, head and tint per level; docs/ART_GUIDE.md).
// A level whose sprite is named is drawn from it instead of its procedural drawing: the sprite (the
// whole turret, or a turning turret's still base) with its anchor on the location's centre, 1:1, and
// for a turning turret (the Pebble Sprinkler, the Cinderjaw and the Peatjaw) its head on top, drawn
// facing up and turned to the turret's aim with the RotSprite copies (render/sprites.js). The head's
// pivot (pivotX, pivotY in the sprites tab) sits on the base's pivot (where the head is mounted; the
// base's anchor if it has none). A tint is multiplied over both. The game adds the ground shadow and
// the hit flash; the level rings of the procedural turrets are left to the art.

import * as C from '../config.js';
import { spriteFor, spriteFrame, artSprite } from '../sprites.js';
import { drawSprite, drawRotatedSprite, rotatedFrames, pivotOf } from './sprites.js';
import { drawShadow } from './environment.js';

// The hand-drawn look of a turret at its level: { base, head (or null), tint (or null) }, or null
// (procedural). type: the turret's type, or fallback when it has none (a menu portrait).
export function turretLook(turret, fallback) {
  const art = C.TURRET_TYPES[turret.type ?? fallback]?.levels[(turret.level ?? 1) - 1]?.art;
  const base = spriteFor(art?.sprite);
  return base ? { base, head: spriteFor(art.head), tint: art.tint } : null;
}

// A turret draw function (ctx, turret, upgrading, ...) that draws from the sprites when its level
// names one, else calls draw (the procedural one) as before.
export function withTurretSprite(fallback, draw) {
  return (ctx, turret, upgrading, ...rest) => {
    const look = turretLook(turret, fallback);
    if (look) drawTurretSprite(ctx, turret, look, upgrading);
    else draw(ctx, turret, upgrading, ...rest);
  };
}

function drawTurretSprite(ctx, t, { base, head, tint }, upgrading) {
  const time = performance.now() / 1000; // a looping sprite's frame (visual only)
  const s = C.SPOT_SCALE;
  ctx.save();
  if (upgrading) ctx.globalAlpha *= 0.5;
  drawShadow(ctx, t.x, t.y + C.TURRET_BASE_OFFSET * s, 24 * s, 8 * s);
  drawSprite(ctx, base, spriteFrame(base, { time }), t.x, t.y, { multiply: tint });
  if (head) {
    const mount = pivotOf(base);
    const p = pivotOf(head);
    const x = Math.round(t.x) + mount.x - base.anchorX;
    const y = Math.round(t.y) + mount.y - base.anchorY;
    // Drawn facing up; turret.angle 0 aims right (a quarter turn clockwise).
    const angle = (t.angle ?? -Math.PI / 2) + Math.PI / 2;
    drawRotatedSprite(ctx, head, spriteFrame(head, { time }), x, y, angle, p.x, p.y, { multiply: tint });
  }
  ctx.restore();
}

// Makes the turned copies of every turret head and the spear when the art loads (boot.js), so the
// first shot doesn't stall.
export function prepareRotations() {
  for (const type of Object.values(C.TURRET_TYPES)) {
    for (const level of type.levels) {
      const head = spriteFor(level.art.head);
      if (!head) continue;
      const p = pivotOf(head);
      for (let f = 0; f < head.frames; f++) rotatedFrames(head, f, p.x, p.y, level.art.tint);
    }
  }
  const spear = artSprite('spear');
  if (spear) {
    const p = pivotOf(spear.sp);
    rotatedFrames(spear.sp, 0, p.x, p.y, spear.tint);
  }
}
