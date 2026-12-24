// Turrets with a hand-drawn look (the turrets tab's sprite, head and tint per level; docs/ART_GUIDE.md).
// A level whose sprite is named is drawn from it instead of its procedural drawing: the sprite (the
// whole turret, or a turning turret's still base) with its anchor on the location's centre, 1:1, and
// for a turning turret (the Pebble Sprinkler, the Cinderjaw and the Peatjaw) its head on top, drawn
// facing up and turned to the turret's aim with the RotSprite copies (render/sprites.js). The head's
// pivot (pivotX, pivotY in the sprites tab) sits on the base's pivot (where the head is mounted; the
// base's anchor if it has none). A tint is multiplied over both. The game adds the ground shadow and
// the hit flash; the level rings of the procedural turrets are left to the art.
//
// Motion (render/motion.js): on each shot a turret without a head kicks back along its aim (the
// turret profile), a turning head kicks back instead and its base stays. Optional part sprites (the
// turrets tab's parts) go on top, each with its pivot on the base's pivot (riding the head's kick on
// a turning turret) and moved by its sprites tab motion: spin (turning round its pivot, the
// Sprinkler's vane), recoil (kicking back along the aim) or jaw (dropping as it fires, the Toader's).

import * as C from '../config.js';
import { spriteFor, spriteFrame, artSprite } from '../sprites.js';
import { drawSprite, drawRotatedSprite, rotatedFrames, pivotOf } from './sprites.js';
import { drawShadow } from './environment.js';
import { spriteMotion, profileOf } from './motion.js';

// The hand-drawn look of a turret at its level: { base, head (or null), parts: [sprites], tint (or
// null) }, or null (procedural). type: the turret's type, or fallback when it has none (a menu portrait).
export function turretLook(turret, fallback) {
  const art = C.TURRET_TYPES[turret.type ?? fallback]?.levels[(turret.level ?? 1) - 1]?.art;
  const base = spriteFor(art?.sprite);
  return base ? { base, head: spriteFor(art.head), parts: art.parts.map(spriteFor).filter(Boolean), tint: art.tint } : null;
}

// A turret draw function (ctx, turret, upgrading, ...) that draws from the sprites when its level
// names one, else calls draw (the procedural one) as before. animAt: which of the extra arguments is
// the animation clock (its shots' recoil), or null when it has none.
export function withTurretSprite(fallback, draw, animAt = null) {
  return (ctx, turret, upgrading, ...rest) => {
    const look = turretLook(turret, fallback);
    if (look) drawTurretSprite(ctx, turret, look, upgrading, animAt === null ? 0 : rest[animAt] ?? 0);
    else draw(ctx, turret, upgrading, ...rest);
  };
}

function drawTurretSprite(ctx, t, { base, head, parts, tint }, upgrading, anim) {
  const time = performance.now() / 1000; // a looping sprite's frame (visual only)
  const s = C.SPOT_SCALE;
  const aim = t.angle ?? -Math.PI / 2;
  const fired = { aim, fireAge: anim - (t.lastFireTime ?? -Infinity), time: anim };
  ctx.save();
  if (upgrading) ctx.globalAlpha *= 0.5;
  drawShadow(ctx, t.x, t.y + C.TURRET_BASE_OFFSET * s, 24 * s, 8 * s);
  const kick = spriteMotion(head ? 'still' : profileOf(base, 'turret'), fired);
  drawSprite(ctx, base, spriteFrame(base, { time }), t.x + kick.dx, t.y + kick.dy, { multiply: tint });
  // Where the head and the parts are mounted, moved with the base's kick or the head's.
  const mount = pivotOf(base);
  let x = Math.round(t.x) + kick.dx + mount.x - base.anchorX;
  let y = Math.round(t.y) + kick.dy + mount.y - base.anchorY;
  if (head) {
    const back = spriteMotion(profileOf(head, 'turret'), fired).kick;
    x -= Math.round(Math.cos(aim) * back);
    y -= Math.round(Math.sin(aim) * back);
    const p = pivotOf(head);
    // Drawn facing up; turret.angle 0 aims right (a quarter turn clockwise).
    drawRotatedSprite(ctx, head, spriteFrame(head, { time }), x, y, aim + Math.PI / 2, p.x, p.y, { multiply: tint });
  }
  for (const part of parts) {
    const m = spriteMotion(profileOf(part, 'still'), { ...fired, time }); // a spin runs on the clock, in Prep too
    const p = pivotOf(part);
    const frame = spriteFrame(part, { time });
    if (profileOf(part, 'still') === 'spin') drawRotatedSprite(ctx, part, frame, x, y, m.angle, p.x, p.y, { multiply: tint });
    else drawSprite(ctx, part, frame, x + m.dx - (p.x - part.anchorX), y + m.dy - (p.y - part.anchorY), { multiply: tint });
  }
  ctx.restore();
}

// Makes the turned copies of every turret head, spinning part and the spear when the art loads
// (boot.js), so the first shot doesn't stall.
export function prepareRotations() {
  for (const job of rotationJobs()) job();
}

// The same as small jobs, one per frame to turn (the loading screen counts them and paints between, H3).
export function rotationJobs() {
  const jobs = [];
  for (const type of Object.values(C.TURRET_TYPES)) {
    for (const level of type.levels) {
      const turning = [spriteFor(level.art.head), ...level.art.parts.map(spriteFor).filter((sp) => sp?.motion === 'spin')];
      for (const sp of turning) {
        if (!sp) continue;
        const p = pivotOf(sp);
        for (let f = 0; f < sp.frames; f++) jobs.push(() => rotatedFrames(sp, f, p.x, p.y, level.art.tint));
      }
    }
  }
  const spear = artSprite('spear');
  if (spear) {
    const p = pivotOf(spear.sp);
    jobs.push(() => rotatedFrames(spear.sp, 0, p.x, p.y, spear.tint));
  }
  return jobs;
}
