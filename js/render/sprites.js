// Drawing hand-drawn sprites (js/sprites.js). drawSprite puts one frame on the canvas with image
// smoothing off and on whole pixels, so its pixels stay crisp, its anchor on the thing's ground
// point, flipped to the way the thing faces. Tints (a hit's flash, a Grim's darkening) touch only the
// sprite's own pixels.
//
// drawSpriteEnemy is an enemy's draw function when its type names a sprite: the same call as the
// procedural ones (enemyLook.js), so the Grim outline and smoke, status marks and HP bars all work
// round it unchanged, and it moves by its motion profile (render/motion.js). e.part: 'shadow' draws
// only the ground shadow, 'body' everything but it.

import * as C from '../config.js';
import { spriteFor, spriteFrame, anchorXOf } from '../sprites.js';
import { drawShadow } from './environment.js';
import { EnemyState, AttackState } from '../entities/enemy.js';
import { drawMovingSprite, reducedMotion } from './motion.js';

const scratches = new Map(); // "w x h" → a canvas the size of one frame, reused every draw

// One frame of sprite sp (spriteFor) with its anchor at x, y. facing: 1 right, -1 left (flipped when
// the sprite is drawn the other way). size: × its scale. tints: fill colours laid over its pixels.
// multiply: a colour multiplied over it (a tint from the data); keys: the colours its key-coloured
// parts take (frameVariant). tilt: degrees about its anchor, + toward where it faces (the nearest
// prepared tilt: tiltedFrame). dissolve: 0 … 1 of its pixels gone, in an ordered dither. ground: a
// world y it is cut off below (sinking into the ground), or null.
export function drawSprite(ctx, sp, frame, x, y, { facing = 1, size = 1, tints = [], multiply = null, keys = null, tilt = 0, dissolve = 0, ground = null } = {}) {
  // The picture: its source, the frame's box in it and where the anchor lies in that box.
  let pic = { src: sp.img, sx: frame * sp.frameW, w: sp.frameW, h: sp.frameH, ax: anchorXOf(sp, frame), ay: sp.anchorY };
  const step = tiltStep(tilt);
  if (step) {
    const t = tiltedFrame(sp, frame, step, { multiply, keys });
    pic = { src: t.canvas, sx: 0, w: t.canvas.width, h: t.canvas.height, ax: t.x, ay: t.y };
  } else if (multiply || keys) {
    pic = { ...pic, src: frameVariant(sp, frame, { multiply, keys }), sx: 0 };
  }
  if (tints.length || dissolve > 0) pic = { ...pic, src: overlaid(pic, tints, dissolve), sx: 0 };
  const k = sp.scale * size;
  ctx.save();
  if (ground !== null) {
    ctx.beginPath();
    ctx.rect(-1e5, -1e5, 2e5, Math.round(ground) + 1e5);
    ctx.clip();
  }
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing * sp.facing * k, k);
  ctx.drawImage(pic.src, pic.sx, 0, pic.w, pic.h, -pic.ax, -pic.ay, pic.w, pic.h);
  ctx.restore();
}

// A picture's box copied to a scratch canvas with tints laid over its pixels and `dissolve` of them
// cut away in a 4 x 4 ordered (Bayer) dither, so it breaks up into pixels instead of fading smoothly.
function overlaid(pic, tints, dissolve) {
  const key = `${pic.w}x${pic.h}`;
  let c = scratches.get(key);
  if (!c) scratches.set(key, (c = Object.assign(document.createElement('canvas'), { width: pic.w, height: pic.h })));
  const cx = c.getContext('2d');
  cx.imageSmoothingEnabled = false;
  cx.globalCompositeOperation = 'copy';
  cx.drawImage(pic.src, pic.sx, 0, pic.w, pic.h, 0, 0, pic.w, pic.h);
  cx.globalCompositeOperation = 'source-atop';
  for (const fill of tints) {
    cx.fillStyle = fill;
    cx.fillRect(0, 0, pic.w, pic.h);
  }
  const level = Math.min(16, Math.floor(dissolve * 17));
  if (level > 0) {
    cx.globalCompositeOperation = 'destination-out';
    cx.fillStyle = cx.createPattern(ditherTile(level), 'repeat');
    cx.fillRect(0, 0, pic.w, pic.h);
  }
  cx.globalCompositeOperation = 'source-over';
  return c;
}

// The 4 x 4 dither tile with the first `level` (of 16) pixels of the Bayer order set.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const ditherTiles = [];
function ditherTile(level) {
  if (!ditherTiles[level]) {
    const c = Object.assign(document.createElement('canvas'), { width: 4, height: 4 });
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    BAYER.forEach((b, i) => { if (b < level) g.fillRect(i % 4, Math.floor(i / 4), 1, 1); });
    ditherTiles[level] = c;
  }
  return ditherTiles[level];
}

// ---------------------------------------------------------------------------
// Recoloured frames, made once and kept.
//
// multiply: a colour (#rrggbb) multiplied over the frame's colours (the Peatjaw's tint, a scene's
// region tint). keys: the colours the code gives the frame's key-coloured parts (docs/ART_GUIDE.md):
// pixels in shades of pure magenta (red = blue, no green) take keys[0], pixels in shades of pure cyan
// (green = blue, no red) take keys[1], each at the key pixel's brightness (#ff00ff and #00ffff the
// colour itself, darker shades darker), keeping its alpha.
// ---------------------------------------------------------------------------
const variants = new Map();
const KEY_SLACK = 10; // how far a key pixel's channels may stray from pure (export rounding)
const KEY_MIN = 64;   // its darkest shade (darker pixels are ordinary art)

export function frameVariant(sp, frame, { multiply = null, keys = null } = {}) {
  const key = `${sp.file}|${sp.frameW}x${sp.frameH}|${frame}|${multiply}|${keys}`;
  if (variants.has(key)) return variants.get(key);
  const c = Object.assign(document.createElement('canvas'), { width: sp.frameW, height: sp.frameH });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(sp.img, frame * sp.frameW, 0, sp.frameW, sp.frameH, 0, 0, sp.frameW, sp.frameH);
  const img = g.getImageData(0, 0, sp.frameW, sp.frameH);
  const d = img.data;
  const mul = multiply ? rgb(multiply) : null;
  const keyRgb = (keys ?? []).map((k) => (k ? rgb(k) : null));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const gr = d[i + 1];
    const b = d[i + 2];
    let to = null;
    let shade = 0;
    if (keyRgb[0] && gr <= KEY_SLACK && Math.abs(r - b) <= KEY_SLACK && r >= KEY_MIN) {
      to = keyRgb[0];
      shade = Math.max(r, b) / 255;
    } else if (keyRgb[1] && r <= KEY_SLACK && Math.abs(gr - b) <= KEY_SLACK && gr >= KEY_MIN) {
      to = keyRgb[1];
      shade = Math.max(gr, b) / 255;
    }
    if (to) for (let k = 0; k < 3; k++) d[i + k] = Math.round(to[k] * shade);
    if (mul) for (let k = 0; k < 3; k++) d[i + k] = Math.round((d[i + k] * mul[k]) / 255);
  }
  g.putImageData(img, 0, 0);
  variants.set(key, c);
  return c;
}

let colourCanvas = null;
function rgb(colour) {
  colourCanvas ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const g = colourCanvas.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, 1, 1);
  g.fillStyle = colour;
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

// A still sprite drawn as one picture with its top left at (x, y), 1:1 (a full-screen background),
// its tint multiplied in.
export function drawSpriteImage(ctx, sp, x, y, multiply = null) {
  const src = multiply ? frameVariant(sp, 0, { multiply }) : sp.img;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, sp.frameW, sp.frameH, Math.round(x), Math.round(y), sp.frameW, sp.frameH);
  ctx.restore();
}

// An icon from a sprite (item, slot, pattern and potion icons): its first frame, drawn on the icon
// design grid (ICON_GRID px across, its centre on (cx, cy)) at `size` px across. Scaled down
// smoothly, up with crisp pixels. keys / multiply as for frameVariant; alpha: x the current opacity.
const ICON_GRID = 64;
export function drawSpriteIcon(ctx, sp, cx, cy, size, { keys = null, multiply = null, alpha = 1 } = {}) {
  const k = size / ICON_GRID;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = k < 1;
  ctx.drawImage(frameVariant(sp, 0, { keys, multiply }), cx - (sp.frameW * k) / 2, cy - (sp.frameH * k) / 2, sp.frameW * k, sp.frameH * k);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Turning sprites (a turret's head, a spear in flight, a spinning part) and tilting ones (a lean, a
// peck) with the RotSprite method, so the pixels stay crisp: each frame is scaled up 8x with Scale2x
// (EPX) three times, which keeps its edges smooth, then turned with nearest-neighbour sampling and
// scaled back down by taking the pixel under each output pixel's centre. Turning sprites are made at
// ROTATION_STEPS angles round a full turn, tilts at MOTION_TILT_STEPS angles each way up to
// MOTION_TILT_MAX degrees; once per frame (at start-up, or on first use), the nearest one drawn.
// ---------------------------------------------------------------------------
const rotations = new Map();

// The turned copies of a frame about the point (px, py) in frame px: [{ canvas, x, y }] per step
// (step i turned by i / ROTATION_STEPS of a full turn, clockwise), x, y where the point lands.
export function rotatedFrames(sp, frame, px, py, multiply = null) {
  const key = `${sp.file}|${sp.frameW}x${sp.frameH}|${frame}|${px},${py}|${multiply}`;
  if (!rotations.has(key)) {
    const big = upscaled(frameVariant(sp, frame, { multiply }), sp.frameW, sp.frameH);
    rotations.set(key, Array.from({ length: C.ROTATION_STEPS }, (_, step) => turned(big, sp.frameW, sp.frameH, px, py, (step / C.ROTATION_STEPS) * Math.PI * 2)));
  }
  return rotations.get(key);
}

// The tilt step (-MOTION_TILT_STEPS … MOTION_TILT_STEPS, 0 = upright) nearest a tilt of `degrees`.
export function tiltStep(degrees) {
  if (!degrees || reducedMotion()) return 0;
  const { TILT_MAX: max, TILT_STEPS: n } = C.MOTION;
  if (!(max > 0) || !(n >= 1)) return 0;
  return Math.max(-n, Math.min(n, Math.round(degrees / (max / n))));
}

// A frame tilted by tilt step `step` about its anchor, + toward where it is drawn facing:
// { canvas, x, y } (x, y where the anchor lands).
export function tiltedFrame(sp, frame, step, { multiply = null, keys = null } = {}) {
  const key = `${sp.file}|${sp.frameW}x${sp.frameH}|${frame}|tilt${step}|${multiply}|${keys}`;
  if (!rotations.has(key)) {
    const srcKey = `${sp.file}|${sp.frameW}x${sp.frameH}|${frame}|big|${multiply}|${keys}`;
    if (!rotations.has(srcKey)) rotations.set(srcKey, upscaled(frameVariant(sp, frame, { multiply, keys }), sp.frameW, sp.frameH));
    const degrees = step * (C.MOTION.TILT_MAX / C.MOTION.TILT_STEPS) * sp.facing;
    rotations.set(key, turned(rotations.get(srcKey), sp.frameW, sp.frameH, anchorXOf(sp, frame), sp.anchorY, (degrees * Math.PI) / 180));
  }
  return rotations.get(key);
}

// Every tilt of every frame of sp (or of one frame), made now (start-up), so the first lean doesn't stall.
export function prepareTilts(sp, only = null) {
  for (let f = 0; f < sp.frames; f++) {
    if (only !== null && f !== only) continue;
    for (let s = 1; s <= C.MOTION.TILT_STEPS; s++) {
      tiltedFrame(sp, f, s);
      tiltedFrame(sp, f, -s);
    }
  }
}

// A w x h frame canvas scaled up 8x with Scale2x three times: { w, h, p (pixels, Uint32) }.
function upscaled(src, w, h) {
  let big = { w, h, p: new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer.slice(0)) };
  for (let i = 0; i < 3; i++) big = scale2x(big);
  return big;
}

// The w x h frame (upscaled: big) turned by angle a (rad, clockwise) about (px, py) in frame px:
// { canvas, x, y }, a square that holds it turned any way round the point, x, y where the point lands.
function turned(big, w, h, px, py, a) {
  const up = big.w / w; // 8
  const reach = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - px, y - py)));
  const half = Math.ceil(reach) + 1;
  const side = half * 2;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const c = Object.assign(document.createElement('canvas'), { width: side, height: side });
  const g = c.getContext('2d');
  const img = g.createImageData(side, side);
  const dst = new Uint32Array(img.data.buffer);
  for (let oy = 0; oy < side; oy++) {
    for (let ox = 0; ox < side; ox++) {
      // This output pixel's centre, from the point, turned back into the frame.
      const dx = ox + 0.5 - half;
      const dy = oy + 0.5 - half;
      const sx = Math.floor((dx * cos + dy * sin + px) * up);
      const sy = Math.floor((-dx * sin + dy * cos + py) * up);
      if (sx < 0 || sy < 0 || sx >= big.w || sy >= big.h) continue;
      dst[oy * side + ox] = big.p[sy * big.w + sx];
    }
  }
  g.putImageData(img, 0, 0);
  return { canvas: c, x: half, y: half };
}

// Scale2x (EPX): each pixel becomes 2 x 2, taking a neighbour's colour where two edges meet, so
// diagonal edges stay smooth instead of turning into steps.
function scale2x({ w, h, p }) {
  const W = w * 2;
  const q = new Uint32Array(W * h * 2);
  const at = (x, y) => p[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const P = p[y * w + x];
      const A = at(x, y - 1); // above
      const B = at(x + 1, y); // right
      const L = at(x - 1, y); // left
      const D = at(x, y + 1); // below
      const i = y * 2 * W + x * 2;
      q[i] = L === A && L !== D && A !== B ? A : P;
      q[i + 1] = A === B && A !== L && B !== D ? B : P;
      q[i + W] = D === L && D !== B && L !== A ? L : P;
      q[i + W + 1] = B === D && B !== A && D !== L ? D : P;
    }
  }
  return { w: W, h: h * 2, p: q };
}

// Draws frame `frame` of sp turned by `angle` (rad, clockwise) about the point (px, py) in frame px,
// that point on (x, y): the nearest prepared angle.
export function drawRotatedSprite(ctx, sp, frame, x, y, angle, px, py, { multiply = null } = {}) {
  const turns = rotatedFrames(sp, frame, px, py, multiply);
  const n = turns.length;
  const step = ((Math.round((angle / (Math.PI * 2)) * n) % n) + n) % n;
  const r = turns[step];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(r.canvas, Math.round(x) - r.x, Math.round(y) - r.y);
  ctx.restore();
}

// A sprite's turning point (a turret head's, or where a head sits on its base) in frame px: its
// pivotX / pivotY, else its anchor.
export function pivotOf(sp) {
  return { x: sp.pivotX ?? sp.anchorX, y: sp.pivotY ?? sp.anchorY };
}

export function hasSprite(type) {
  return !!spriteFor(C.ENEMY_TYPES[type]?.sprite);
}

// Walking now (else it holds frame 1): on its way, and not rooted.
function isWalking(e) {
  return (e.state === EnemyState.WALKING || e.state === EnemyState.APPROACHING) && e.statuses?.slowed?.mult !== 0;
}

// What an enemy is doing, for its motion profile (render/motion.js spriteMotion). anim: the
// animation clock its event times are on. A wind-up enemy (the Ogre's kind) winds up over its
// windupTime and lands its blow; any other leans back over the last MOTION_ATTACK_WINDUP s before
// each bite and lunges as it lands.
function enemyMotionState(e, t, sp, anim) {
  const s = {
    time: anim, seed: (e.id ?? 0) * 0.37, facing: e.facing ?? 1,
    moving: isWalking(e), distance: e.stride ?? 0, walkFrames: sp.frames > 1 && !!sp.stride,
    heavy: t.role === 'boss' || t.role === 'miniboss',
    hitAge: anim - Math.max(e.lastHitTime ?? -Infinity, e.lastStruckTime ?? -Infinity),
    death: e.deathAge !== undefined ? e.deathAge / C.MOTION.DEATH_TIME : 0,
  };
  if (t.windupTime) {
    s.windup = e.attack === AttackState.WINDUP ? e.windupElapsed / t.windupTime : null;
    s.strikeAge = anim - (e.lastBlowTime ?? -Infinity);
  } else {
    s.strikeAge = anim - (e.lastBiteTime ?? -Infinity);
    if (e.state === EnemyState.BITING || e.blockedBy !== null && e.blockedBy !== undefined) {
      const left = t.attackInterval - (e.blockedBy ? e.vultureBiteTimer : e.biteTimer);
      if (left >= 0 && left < C.MOTION.ATTACK_WINDUP) s.windup = 1 - left / C.MOTION.ATTACK_WINDUP;
    }
  }
  return s;
}

// An enemy from its sprite: on the procedural creature's ground point and shadow (a flyer's anchor
// lies below its drawing, docs/ART_GUIDE.md), at the sprite's own size (a Grim's drawScale is left out, enemyLook.js),
// moved by its motion profile (blank: walker, a flyer's flyer). A Grim drawn from its base type's
// sprite (until it has its own) is darker, with a red glow on the eye (SPRITE_EYES). e.deathAge: s
// into dying (death fades, renderer.js); e.sunk: 0 … 1 still down in the mire as it rises (the risen
// dead pull themselves up out of it, cut off at the ground line).
export function drawSpriteEnemy(ctx, e, hit, lunging, anim = 0) {
  const t = C.ENEMY_TYPES[e.type];
  const sp = spriteFor(t.sprite);
  const r = e.radius;
  const feet = e.y + r * 0.5;
  const dying = e.deathAge !== undefined ? Math.min(1, e.deathAge / C.MOTION.DEATH_TIME) : 0;
  if (e.part !== 'body') {
    ctx.save();
    ctx.globalAlpha *= 1 - dying;
    drawShadow(ctx, e.x, feet, r * 1.1, r * 0.3);
    ctx.restore();
  }
  if (e.part === 'shadow') return;
  const grim = t.variant === 'grim';
  const tints = [];
  if (grim) tints.push(C.SPRITE_GRIM_TINT);
  if (hit) tints.push(hit === 'strike' ? C.SPRITE_STRIKE_FLASH : C.SPRITE_HIT_FLASH); // 'strike': a Druid strike (M1f §4)
  const facing = e.facing ?? 1;
  const size = r / t.radius;
  const y = feet;
  const frame = spriteFrame(sp, { moving: isWalking(e), distance: e.stride ?? 0, time: anim + (e.id ?? 0) * 0.37 }); // a loop (a wingbeat) out of step with its kind
  const state = enemyMotionState(e, t, sp, anim);
  let m;
  if (e.sunk > 0) { // rising out of the mire: below the ground line, cut off there
    const down = Math.round(e.sunk * sp.anchorY * 0.6);
    drawSprite(ctx, sp, frame, e.x, y + down, { facing, size, tints, ground: y });
    m = { dx: 0, dy: down };
  } else {
    m = drawMovingSprite(ctx, sp, frame, e.x, y, t.flying ? 'flyer' : 'walker', state, { facing, size, tints });
  }
  const x = e.x + m.dx;
  const eyes = C.SPRITE_EYES[t.sprite];
  const eye = grim && !dying && (Array.isArray(eyes) ? eyes[frame] : eyes);
  if (!eye) return;
  // The eye's frame px, through the same anchor, flip and scale as the sprite (upright: a tilt
  // moves it a little, the glow is wide enough to cover that).
  const k = sp.scale * size;
  const dir = facing * sp.facing;
  const ex = Math.round(x) + (eye.x + 0.5 - anchorXOf(sp, frame)) * k * dir;
  const ey = Math.round(y + m.dy) + (eye.y + 0.5 - sp.anchorY) * k;
  const rad = 3.2 * k;
  ctx.save();
  const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, rad);
  g.addColorStop(0, 'rgba(255, 210, 160, 1)');
  g.addColorStop(0.35, 'rgba(255, 40, 30, 0.95)');
  g.addColorStop(1, 'rgba(255, 20, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(ex - rad, ey - rad, rad * 2, rad * 2);
  ctx.restore();
}
