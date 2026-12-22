// Placeholder drawings for gameplay entities. One function per entity so each can
// later be swapped for a sprite without touching gameplay code (spec §5.2).

import * as C from '../config.js';
import { drawShadow } from './environment.js';
import { hiResCanvas, pixelRatio } from './resolution.js';
import { drawSprite, tiltStep } from './sprites.js';
import { drawMovingSprite } from './motion.js';
import { withTurretSprite } from './turretSprites.js';
import { featureLook, spotOval, spriteFor, spriteFrame, artSprite, anchorXOf } from '../sprites.js';
import { resourceBitmap, resourceBitmaps } from './resourceIcons.js';
import { AttackState } from '../entities/enemy.js';

const COLORS = {
  slotFill: 'rgba(170, 160, 130, 0.35)',
  slotRim: 'rgba(230, 220, 180, 0.85)',
  slotFillHover: 'rgba(240, 225, 170, 0.55)',
  featureGlow: 'rgba(255, 236, 170, 0.16)',
  robe: '#3d6b4a',
  robeDark: '#2b4f36',
  hood: '#4c7f58',
  skin: '#d9b48f',
  beard: '#e8e4d8',
  staff: '#7a5530',
  staffGem: '#9fe8a8',
  peachTreeCanopy: '#3f6e2c',
  peach: '#f0a066',
  water: '#3f6f8f',
  waterLight: '#6d9bb8',
  waterRim: '#55704a',
  reed: '#6f8f3a',
  cattail: '#6b4428',
  shrub: '#35602f',
  feather: '#ece6da',
  stone: '#8a877c',
  stoneDark: '#5f5d55',
  moss: '#4f6e34',
  wolf: '#2b2430',
  bear: '#3b2618',
  bearDark: '#24160d',
  bearHit: '#a88a78',
  bearMuzzle: '#5c3d27',
  wolfDark: '#1a151d',
  wolfHit: '#b9a9b8',
  pebbleFlight: '#c9c2b2',
  pebbleEdge: '#4a443a',
  pebbleTrail: 'rgba(255, 250, 230, 0.6)',
  wolfEye: '#ff2a1a',
  wolfEyeGlow: 'rgba(255, 40, 20, 0.35)',
  wolfEyeHot: '#ffb08a', // bright centre of the Fell Wilds icon's eyes (M2c §1.2)
  hpBack: 'rgba(0, 0, 0, 0.7)',
  hpHigh: '#7ccf5a',
  hpMid: '#e0c04a',
  hpLow: '#e0553a',
  hitFlash: 'rgba(255, 60, 40, 0.28)',
  featureGlowHover: 'rgba(255, 236, 170, 0.38)',
  stick: '#5b3d22',
  stickLight: '#8a6236',
  cup: '#4a3a2c',
  pebble: '#b8b2a4',
  upgradeBand: '#e8c547',
  level3Band: '#8fd8ff',
  level4Band: '#d9dee6',           // M2m §2.5: Hailstone's silver ring …
  level5Band: '#ffd23f',           // … and Stormspinner's gold
  spinnerVane: '#c9ced6',
  spinnerShimmer: 'rgba(255, 236, 160, 0.4)',
  rangeFill: 'rgba(255, 245, 200, 0.08)',
  rangeEdge: 'rgba(255, 245, 200, 0.7)',
  nextRangeEdge: 'rgba(255, 245, 200, 0.4)',
  progress: '#f0d878',
  floatText: '#fff1c4',
  floatOutline: 'rgba(30, 20, 10, 0.85)',
  floatMuted: '#b8b4a6',
  floaterBacking: 'rgba(20, 14, 8, 0.45)',
  vulture: '#4a3326',
  vultureDark: '#2f2019',
  vultureHit: '#a8857a',
  vultureRuff: '#e9e2d2',
  vultureHead: '#d98b80',
  vultureBeak: '#e3c15a',
  duration: '#e8c547',
  durationBack: 'rgba(0, 0, 0, 0.45)',
  swipe: 'rgba(255, 252, 235, 1)',
  swipeGlow: 'rgba(255, 236, 170, 0.45)',
  spark: '#fffbe8',
  strikeFlash: '#f4f0ff',
  toaderBody: '#4f8a3c',
  toaderBelly: '#9cc46a',
  toaderSpot: '#8a4fb0',
  toaderEye: '#f2e27a',
  toaderPipe: '#6c3d8c',
  toaderPipeCap: '#a173c4',
  toaderMouth: '#3b1d4f',
  toaderMouthLine: '#2b4a22',
  toaderLevelRing: '#a173c4',      // level ring (M1h §2.4): purple …
  toaderLevelRingInner: '#9cdb6a', // … with a green inner line
  pellet: '#8f4fc4',
  pelletLight: '#d6b3f0',
  cloudCore: 'rgba(150, 90, 190, 0.55)',
  cloudMid: 'rgba(110, 170, 90, 0.40)',
  cloudEdge: 'rgba(120, 180, 100, 0.2)',
  cloudSwirl: 'rgba(210, 180, 240, 0.45)',
  cloudRing: 'rgba(190, 150, 230, 0.75)',
  // Rotmaw (level 5 Toader) clouds, M2m §2.5: sickly yellow-green, so Corroding zones read apart.
  corrodeCloudCore: 'rgba(190, 200, 60, 0.55)',
  corrodeCloudMid: 'rgba(150, 190, 50, 0.42)',
  corrodeCloudEdge: 'rgba(170, 200, 70, 0.2)',
  corrodeCloudSwirl: 'rgba(235, 240, 150, 0.5)',
  corrodeCloudRing: 'rgba(215, 225, 90, 0.8)',
  toaderGlowEye: '#7dff5a',
  toaderBubble: 'rgba(190, 235, 150, 0.8)',
  corrodeDrip: '#c8d84a',
  squirrel: '#8b5530',
  squirrelHit: '#c09070',
  squirrelBelly: '#e6cfa6',
  squirrelTail: '#a0623a',
  squirrelTailTip: '#c58a5a',
  // Potions §5: an Elder Squirrel (Burrowcall), silver-grey with a pale tail and a faint amber glow.
  elderSquirrel: '#8e8a86',
  elderSquirrelBelly: '#efe9dc',
  elderSquirrelTail: '#b4b0aa',
  elderSquirrelTailTip: '#f1ede4',
  elderGlow: 'rgba(255, 196, 96, 0.28)',
};

// M1c §2.1: every feature and turret is drawn inside its location's footprint circle
// (LOCATION_RADIUS around the location centre); features stand on config FEATURE_BASE_OFFSET.

// Wolf drop idle effect (M1d §1.3), visual only: a slow bob and a soft pulsing glow.
const DROP_BOB_PX = 1.5;
const DROP_BOB_PERIOD = 2.4;   // s
const DROP_GLOW_ALPHA = [0.16, 0.34];
const DROP_GLOW_COLOR = '255, 240, 190';

// The drop's glow, made once (at the canvas's pixel ratio) and pasted at each drop's size and
// pulse, rather than a new radial gradient for every drop each frame.
let dropGlow = null; // { canvas, ratio }
function dropGlowImage() {
  const k = pixelRatio();
  if (dropGlow?.ratio === k) return dropGlow.canvas;
  const r = C.RESOURCE_ICON_SIZE * C.DROP_ICON_SCALE * C.DROP_VALUE_SCALE_MAX * 0.6; // the largest drop's
  const c = hiResCanvas(r * 2, r * 2);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, `rgba(${DROP_GLOW_COLOR}, 1)`);
  grad.addColorStop(1, `rgba(${DROP_GLOW_COLOR}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  dropGlow = { canvas: c, ratio: k };
  return c;
}

// A dropped resource item: the shared HUD icon at DROP_ICON_SCALE (M1d §1.3).
// M1g §1: before its launch it is not drawn; in the air it follows a parabola from the death
// point to its resting spot, DROP_POP_HEIGHT above the straight line, with a ground shadow that
// shrinks as it rises; on landing it squashes and settles, then rests with the idle bob and glow.
// t: seconds (wall clock, for the idle effect only); the flight uses the drop's simulation age.
export function drawDrop(ctx, drop, t) {
  // A merged item (a big coin) is drawn a little larger by its value.
  const size = C.RESOURCE_ICON_SIZE * C.DROP_ICON_SCALE * Math.min(C.DROP_VALUE_SCALE_MAX, 1 + C.DROP_VALUE_SCALE * Math.log2(drop.amount ?? 1));
  const bitmaps = resourceBitmaps(drop.resource); // null while the icon is still loading
  const img = bitmaps?.icon;
  const flight = drop.age - drop.delay;
  if (flight < 0) return; // not launched yet

  ctx.save();
  if (flight < C.DROP_POP_TIME) {
    const p = flight / C.DROP_POP_TIME;
    const gx = drop.fromX + (drop.x - drop.fromX) * p;
    const gy = drop.fromY + (drop.y - drop.fromY) * p;
    const h = 4 * C.DROP_POP_HEIGHT * p * (1 - p);
    const shrink = 1 - 0.45 * (h / C.DROP_POP_HEIGHT);
    drawShadow(ctx, gx, gy + size * 0.42, size * 0.32 * shrink, size * 0.1 * shrink);
    if (img) ctx.drawImage(img, gx - size / 2, gy - size / 2 - h, size, size);
    ctx.restore();
    return;
  }

  if (drop.sunk) { // M3b §4: sinking into the mire
    drawSinkingDrop(ctx, drop, bitmaps, size, t);
    ctx.restore();
    return;
  }
  // Squash on touchdown, settling back to shape over DROP_SETTLE_TIME.
  const settle = Math.min(1, (flight - C.DROP_POP_TIME) / C.DROP_SETTLE_TIME);
  const squash = 0.28 * (1 - settle);
  const phase = settle < 1 ? 0 : Math.sin((t / DROP_BOB_PERIOD + drop.id * 0.37) * Math.PI * 2);
  const glow = (DROP_GLOW_ALPHA[0] + (DROP_GLOW_ALPHA[1] - DROP_GLOW_ALPHA[0]) * (phase + 1) / 2) * settle;
  if (glow > 0) {
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * glow;
    ctx.drawImage(dropGlowImage(), drop.x - size * 0.6, drop.y - size * 0.6, size * 1.2, size * 1.2);
    ctx.globalAlpha = alpha;
  }
  drawShadow(ctx, drop.x, drop.y + size * 0.42, size * 0.32, size * 0.1);
  if (img) {
    const w = size * (1 + squash * 0.6);
    const h = size * (1 - squash);
    const bottom = drop.y + size / 2 - phase * DROP_BOB_PX; // squash anchored at the bottom
    ctx.drawImage(img, drop.x - w / 2, bottom - h, w, h);
  }
  ctx.restore();
}

// Ground point a feature's sprite stands on (also its y-sort key), on screen.
export function featureBase(feature) {
  return { x: feature.x, y: feature.y + C.FEATURE_BASE_OFFSET[feature.type] * C.SPOT_SCALE };
}

// Ground point a slot pad and its turret stand on, on screen.
export function slotBase(slot) {
  return { x: slot.x, y: slot.y + C.TURRET_BASE_OFFSET * C.SPOT_SCALE };
}

// Spot art (slot pads, turrets, features) is drawn at its design size, for a footprint of
// SPOT_ART_RADIUS, and scaled round the location centre to the real footprint (SPOT_SCALE).
// Inside it, artBase / featureArtBase give the unscaled ground point.
export function spotDrawn(draw) {
  return (ctx, spot, ...rest) => {
    const s = C.SPOT_SCALE;
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.scale(s, s);
    ctx.translate(-spot.x, -spot.y);
    draw(ctx, spot, ...rest);
    ctx.restore();
  };
}

export function artBase(slot) {
  return { x: slot.x, y: slot.y + C.TURRET_BASE_OFFSET };
}

function featureArtBase(feature) {
  return { x: feature.x, y: feature.y + C.FEATURE_BASE_OFFSET[feature.type] };
}

// Turret slot: flat stone pad on the ground. Faint during Combat (spec §9.1), brighter when hovered.
// muted: its fill and dashed rim at SLOT_FILL_ALPHA / SLOT_OUTLINE_ALPHA of their full look (in a
// battle, unless it is hovered or highlighted).
export const drawTurretSlot = spotDrawn(drawSlotArt);

function drawSlotArt(ctx, slot, faint, hovered, muted = false) {
  const r = C.TURRET_SLOT_RADIUS;
  const { x, y } = artBase(slot);
  const alpha = faint ? 0.35 : 1;
  ctx.save();
  ctx.globalAlpha = alpha * (muted ? C.SLOT_FILL_ALPHA : 1);
  ctx.fillStyle = hovered ? COLORS.slotFillHover : COLORS.slotFill;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * (muted ? C.SLOT_OUTLINE_ALPHA : 1);
  ctx.strokeStyle = COLORS.slotRim;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.restore();
}

// The Druid standing at rest: staff upright, no lunge, facing right.
export const DRUID_REST_POSE = { staffAngle: 0, lungeX: 0, lungeY: 0, facing: 1 };

// The Druid, upright around (x, y) with feet just below. hurt: brief red flash.
// defeat: 0 standing … 1 fallen; a defeated Druid tips over onto his back and greys out (M1e §1.2).
// pose (M1f §4): staffAngle in rad around his hand (+ swings the top toward where he faces),
// lunge offset in px, facing ±1 (mirrors him so the staff side faces his target).
// look (optional, M1i §2.7): { tint, alpha, scale } draws the Druid as a monochrome, translucent
// double of himself (the Bough Double): the same drawing, recoloured to `tint` keeping its light
// and shade, at `alpha`, scaled about his feet by `scale`.
export function drawDruid(ctx, x, y, hurt, defeat = 0, pose = DRUID_REST_POSE, look = null) {
  if (look) {
    drawTintedDruid(ctx, x, y, pose, look);
    return;
  }
  const r = C.DRUID_RADIUS;
  const feet = y + r * 0.6;
  drawShadow(ctx, x, feet, r * 0.9, r * 0.3);
  ctx.save();
  if (defeat > 0) {
    ctx.translate(x, feet);
    ctx.rotate(-defeat * 1.35);
    ctx.translate(-x, -feet);
    ctx.filter = `grayscale(${defeat})`;
    ctx.globalAlpha = 1 - 0.25 * defeat;
  }
  ctx.translate(pose.lungeX, pose.lungeY);
  if (pose.facing < 0) {
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.translate(-x, 0);
  }
  drawDruidBody(ctx, x, y, r, feet, hurt && defeat === 0, pose.staffAngle);
  ctx.restore();
}

// The Druid in battle (Prep and Combat): his hand-drawn sprite when the druid tab names one
// (C.DRUID_SPRITES), else the procedural drawDruid. motion (renderer.js druidMotion): { action:
// 'idle' | 'walk' | 'strike' | 'beckon', facing +/-1, time: s into it (the walk, the strike, the Beckoning;
// any clock for idle), distance: px walked, windup (0 … 1) / strikeAge (s since the swing began) in a
// strike, hitAge: s since he was last hit }. An action's own sprite plays its frames; one without
// uses the base sprite moved by its motion profile (render/motion.js, usually walker). hurt: the hit
// sprite, else the hit flash over him. defeat: the death sprite over the fall, else he sinks and
// dissolves away. look: a tinted Double (drawDruid).
export function drawBattleDruid(ctx, x, y, { hurt = false, defeat = 0, pose = DRUID_REST_POSE, motion = {}, look = null } = {}) {
  const S = C.DRUID_SPRITES ?? {};
  let action = defeat > 0 ? 'death' : hurt && spriteFor(S.hit) ? 'hit' : motion.action ?? 'idle';
  if (action === 'beckon' && beckonStep(motion.time) > 2) action = 'idle'; // step 4: back to his still
  const own = spriteFor(S[action]);
  const sp = own ?? spriteFor(S.base);
  if (!sp) {
    drawDruid(ctx, x, y, hurt, defeat, pose, look);
    return;
  }
  const draw = (g, gx, gy, flash) => drawSpriteDruid(g, gx, gy, sp, !!own, action, flash, defeat, motion);
  if (look) {
    drawTintedDruid(ctx, x, y, pose, look, (m, ox, oy) => draw(m, ox, oy, false));
    return;
  }
  const r = C.DRUID_RADIUS;
  ctx.save();
  if (!own) ctx.globalAlpha *= 1 - defeat; // his shadow goes as he dissolves
  drawShadow(ctx, x, y + r * 0.6, r * 0.9, r * 0.3);
  ctx.restore();
  draw(ctx, x, y, hurt && action !== 'hit');
}

function drawSpriteDruid(ctx, x, y, sp, own, action, flash, defeat, motion) {
  const feet = y + C.DRUID_RADIUS * 0.6;
  const facing = motion.facing ?? 1;
  const t = motion.time ?? 0;
  const tints = flash ? [COLORS.hitFlash] : [];
  if (own) {
    const frame = action === 'death'
      ? Math.min(sp.frames - 1, Math.floor(defeat * sp.frames))
      : action === 'beckon' ? Math.min(sp.frames - 1, BECKON_FRAMES[beckonStep(t)]) // his drawn poses: no code rise, lean or glow
        : spriteFrame(sp, { moving: action === 'walk', distance: motion.distance ?? 0, time: t });
    drawSprite(ctx, sp, frame, x, feet, { facing, tints });
    return;
  }
  const strike = action === 'strike';
  const beckon = action === 'beckon' ? BECKON_POSES[beckonStep(t)] : 0;
  const m = drawMovingSprite(ctx, sp, 0, x, feet, 'walker', {
    time: t, moving: action === 'walk', distance: motion.distance ?? 0,
    windup: strike ? motion.windup : null, strikeAge: strike ? motion.strikeAge : null,
    beckon, hitAge: motion.hitAge, death: defeat,
  }, { facing, tints });
  if (action === 'beckon') drawBeckonGlow(ctx, sp, x + m.dx, feet + m.dy, m.tilt, facing, t);
}

// The Beckoning (A7): 4 steps of MOTION_BECKON_STEP s, arms half up, fully up, half up, then his still.
// With the druid tab's spriteBeckon (frame 0 arms half up, 1 fully up) the steps show its frames;
// without, his still rises and leans back by the pose (0 … 1) and a glow grows at the staff tip in
// step 2 and fades in step 3.
const BECKON_FRAMES = [0, 1, 0];
const BECKON_POSES = [0.5, 1, 0.5, 0];
const beckonStep = (t) => Math.max(0, Math.min(3, Math.floor((t ?? 0) / C.MOTION.BECKON_STEP)));

function drawBeckonGlow(ctx, sp, x, y, tilt, facing, t) {
  const step = beckonStep(t);
  const into = (t - step * C.MOTION.BECKON_STEP) / C.MOTION.BECKON_STEP;
  const k = step === 1 ? into : step === 2 ? 1 - into : 0;
  if (!(k > 0)) return;
  // The tip through his anchor, flip and (snapped) tilt, as drawSprite turns him.
  const dir = facing * sp.facing;
  const a = ((tiltStep(tilt) * C.MOTION.TILT_MAX) / C.MOTION.TILT_STEPS) * (Math.PI / 180) * facing;
  const ox = (C.DRUID_STAFF_TIP.x + 0.5 - anchorXOf(sp, 0)) * sp.scale * dir;
  const oy = (C.DRUID_STAFF_TIP.y + 0.5 - sp.anchorY) * sp.scale;
  const gx = Math.round(x) + ox * Math.cos(a) - oy * Math.sin(a);
  const gy = Math.round(y) + ox * Math.sin(a) + oy * Math.cos(a);
  const r = C.MOTION.BECKON_GLOW * k;
  if (r < 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; // a light, brightening what is under it
  const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
  g.addColorStop(0, `rgba(255, 255, 240, ${Math.min(1, 0.6 + 0.4 * k)})`);
  g.addColorStop(0.35, `rgba(${C.BECKON_GLOW_COLOR}, ${0.4 + 0.5 * k})`);
  g.addColorStop(1, `rgba(${C.BECKON_GLOW_COLOR}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(gx, gy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The tinted Druid is drawn on scratch canvases: his normal drawing (also kept as the outline
// mask), then the tint laid over it with the 'color' blend (tint hue, the drawing's brightness),
// then cut back to his outline in one step.
const TINT_CANVAS_SIZE = 220; // px, room for the Druid and his staff at any pose
let tintCanvas = null;
let maskCanvas = null;

// At the canvas's pixel ratio (render/resolution.js), so the Double is as sharp as the Druid.
function scratchCanvas(dev) {
  const c = document.createElement('canvas');
  c.width = dev;
  c.height = dev;
  return c;
}

function drawTintedDruid(ctx, x, y, pose, look, body = (m, ox, oy) => drawDruid(m, ox, oy, false, 0, pose)) {
  const k = pixelRatio();
  const dev = Math.ceil(TINT_CANVAS_SIZE * k);
  if (tintCanvas?.width !== dev) {
    tintCanvas = scratchCanvas(dev);
    maskCanvas = scratchCanvas(dev);
  }
  const ox = TINT_CANVAS_SIZE / 2;
  const oy = TINT_CANVAS_SIZE * 0.6;
  const m = maskCanvas.getContext('2d');
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, dev, dev);
  m.setTransform(k, 0, 0, k, 0, 0);
  body(m, ox, oy);
  const t = tintCanvas.getContext('2d');
  t.globalCompositeOperation = 'source-over';
  t.clearRect(0, 0, dev, dev);
  t.drawImage(maskCanvas, 0, 0);
  t.globalCompositeOperation = 'color';
  t.fillStyle = look.tint;
  t.fillRect(0, 0, dev, dev);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(maskCanvas, 0, 0);
  t.globalCompositeOperation = 'source-over';

  const s = look.scale ?? 1;
  const feet = C.DRUID_RADIUS * 0.6;
  ctx.save();
  ctx.globalAlpha *= look.alpha;
  ctx.translate(x, y + feet);
  ctx.scale(s, s);
  ctx.drawImage(tintCanvas, -ox, -oy - feet, dev / k, dev / k);
  ctx.restore();
}

// Bough Double effects (M1i §2.4, §2.7), all visual only.
const DOUBLE_COLORS = {
  wispCore: 'rgba(214, 232, 150, 0.95)',
  wispGlow: 'rgba(122, 150, 64, 0.0)',
  puff: 'rgba(150, 160, 90, ALPHA)',
  chip: '#a0703c',
  chipDark: '#6e4a2a',
  leaf: ['#6fa13a', '#8a6a3a', '#7fb446'],
  targetRing: 'rgba(214, 232, 150, ALPHA)',
  dim: 'rgba(6, 10, 4, 0.42)',
};
const withAlpha = (c, a) => c.replace('ALPHA', a.toFixed(3));

// The wisp flying from the Druid to the target: a glowing green-brown orb with a short trail.
// t: 0 … 1 of its flight.
export function drawDoubleWisp(ctx, from, to, t) {
  ctx.save();
  for (let i = 4; i >= 0; i--) {
    const k = Math.max(0, t - i * 0.06);
    const e = k * k * (3 - 2 * k);
    const x = from.x + (to.x - from.x) * e;
    const y = from.y + (to.y - from.y) * e - Math.sin(k * Math.PI) * 30; // a slight arc
    const r = (i === 0 ? 9 : 7 - i) ;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, DOUBLE_COLORS.wispCore);
    g.addColorStop(1, DOUBLE_COLORS.wispGlow);
    ctx.globalAlpha = i === 0 ? 1 : 0.5 - i * 0.08;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Small green-brown puff where a Double appears. t: 0 … 1.
export function drawDoublePuff(ctx, x, y, t) {
  ctx.save();
  ctx.strokeStyle = withAlpha(DOUBLE_COLORS.puff, 0.8 * (1 - t));
  ctx.fillStyle = withAlpha(DOUBLE_COLORS.puff, 0.35 * (1 - t));
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, 14 + 24 * t, (14 + 24 * t) * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// A wood chip from a crafting swing, flying in a short arc and spinning. t: 0 … 1.
export function drawChip(ctx, c, age) {
  const x = c.x + c.vx * age;
  const y = c.y + c.vy * age + 0.5 * 420 * age * age;
  ctx.save();
  ctx.globalAlpha = 1 - (age / C.DOUBLE_CHIP_TIME) ** 2;
  ctx.translate(x, y);
  ctx.rotate(age * 14 + c.vx * 0.05);
  ctx.fillStyle = DOUBLE_COLORS.chip;
  ctx.fillRect(-4.5, -2, 9, 4);
  ctx.fillStyle = DOUBLE_COLORS.chipDark;
  ctx.fillRect(-4.5, 1, 9, 1);
  ctx.restore();
}

// A Double fading out after its job, shedding a few leaf / moss particles. t: 0 … 1.
export function drawDoubleFade(ctx, f, t) {
  drawBattleDruid(ctx, f.x, f.y, { look: { tint: C.DOUBLE_TINT, alpha: C.DOUBLE_ALPHA * (1 - t), scale: 1 + 0.08 * t } });
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    const d = 10 + 34 * t;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = DOUBLE_COLORS.leaf[i % 3];
    ctx.beginPath();
    ctx.ellipse(f.x + Math.cos(a) * d, f.y - C.DRUID_RADIUS * 0.8 + Math.sin(a) * d * 0.8 + 20 * t * t, 3.5, 2, a + t * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Targeting mode (M1i §2.4 step 2): everything dimmed except the valid targets' footprints, which
// get a pulsing ring (brighter on the hovered one). targets: slot positions. t: s, for the pulse.
export function drawDoubleTargeting(ctx, targets, hovered, t) {
  const R = C.LOCATION_RADIUS + 6;
  ctx.save();
  ctx.fillStyle = DOUBLE_COLORS.dim;
  ctx.beginPath();
  ctx.rect(0, C.HUD_STRIP_HEIGHT, C.STAGE_WIDTH, C.STAGE_HEIGHT - C.HUD_STRIP_HEIGHT);
  for (const p of targets) {
    ctx.moveTo(p.x + R, p.y);
    ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
  }
  ctx.fill('evenodd');
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  for (const p of targets) {
    const hot = p === hovered;
    ctx.strokeStyle = withAlpha(DOUBLE_COLORS.targetRing, hot ? 1 : 0.45 + 0.35 * pulse);
    ctx.lineWidth = hot ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, R - 2 + (hot ? 0 : pulse * 2), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Wolf's head silhouette, front-on (M2a §4.2): pointed ears, broad cheeks, a narrowing muzzle,
// with slanted eyes and a nose cut out in `cutColor`. Shared draw function, reusable anywhere.
// (x, y): centre of the head; size: half its height in px. redEyes (Fell Wilds, M2c §1.2): the
// eyes bright red with a very faint red glow instead of cut out; nothing else changes.
export function drawWolfHead(ctx, x, y, size, color, cutColor, { redEyes = false } = {}) {
  const s = size;
  const half = [
    [0, 0.82], [0.2, 0.62], [0.36, 0.38], [0.62, 0.16], [0.78, -0.02], [0.6, -0.22],
    [0.66, -0.98], [0.24, -0.5], [0, -0.44],
  ];
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  half.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * s, y + py * s) : ctx.moveTo(x + px * s, y + py * s)));
  for (let i = half.length - 2; i > 0; i--) ctx.lineTo(x - half[i][0] * s, y + half[i][1] * s);
  ctx.closePath();
  ctx.fill();
  const eye = (side, grow) => {
    ctx.beginPath();
    ctx.ellipse(x + side * 0.27 * s, y - 0.06 * s, 0.13 * s * grow, 0.06 * s * grow, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
  };
  if (redEyes) {
    // Large and bright so they read at map size: a wide faint glow, a big red eye, a hot centre.
    ctx.fillStyle = COLORS.wolfEyeGlow;
    for (const side of [-1, 1]) eye(side, 3.2);
    ctx.fillStyle = COLORS.wolfEye;
    for (const side of [-1, 1]) eye(side, 1.9);
    ctx.fillStyle = COLORS.wolfEyeHot;
    for (const side of [-1, 1]) eye(side, 0.8);
  } else {
    ctx.fillStyle = cutColor;
    for (const side of [-1, 1]) eye(side, 1);
  }
  ctx.fillStyle = cutColor;
  ctx.beginPath();
  ctx.ellipse(x, y + 0.6 * s, 0.11 * s, 0.07 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Druid strike swoosh (M1e §2.4, M1f §4): a bright, broad crescent sweeping across the
// target's direction, with a soft glow, fading out. t: 0 … 1 over DRUID_SWIPE_TIME.
export function drawSwipe(ctx, s, t) {
  const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  const reach = Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * 0.9;
  const sweep = -0.5 + t * 1.0; // the arc sweeps across the target direction
  // s.small: a Squirrel's counter-attack (M1h §3.2), a thinner swipe from a smaller body.
  const cy = s.y1 - (s.small ? C.SQUIRREL_RADIUS : C.DRUID_RADIUS) * 0.4;
  const strokes = s.small ? [[7, COLORS.swipeGlow], [3, COLORS.swipe]] : [[16, COLORS.swipeGlow], [8, COLORS.swipe]];
  ctx.save();
  ctx.globalAlpha = 1 - t * t;
  ctx.lineCap = 'round';
  for (const [width, color] of strokes) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(s.x1, cy, reach, angle + sweep - 0.6, angle + sweep + 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

// Impact spark on the target (M1f §4): a white burst of rays, growing and fading. t: 0 … 1.
export function drawSpark(ctx, s, t) {
  const inner = 4 + t * 6;
  const outer = 10 + t * 14;
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = COLORS.spark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    ctx.moveTo(s.x + Math.cos(a) * inner, s.y + Math.sin(a) * inner);
    ctx.lineTo(s.x + Math.cos(a) * outer, s.y + Math.sin(a) * outer);
  }
  ctx.stroke();
  ctx.fillStyle = COLORS.spark;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 5 * (1 - t) + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Body drawn facing right. The staff turns around his hand by staffAngle and is drawn in
// front of the robe so a strike reads clearly.
function drawDruidBody(ctx, x, y, r, feet, hurt, staffAngle) {
  // Robe.
  ctx.fillStyle = COLORS.robe;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, feet);
  ctx.lineTo(x + r * 0.7, feet);
  ctx.lineTo(x + r * 0.35, y - r * 0.9);
  ctx.lineTo(x - r * 0.35, y - r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.robeDark;
  ctx.fillRect(x - 2, y - r * 0.8, 4, r * 1.35);

  // Head, beard, hood.
  ctx.fillStyle = COLORS.hood;
  ctx.beginPath();
  ctx.arc(x, y - r * 1.2, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.skin;
  ctx.beginPath();
  ctx.arc(x, y - r * 1.12, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.beard;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.25, y - r * 1.02);
  ctx.lineTo(x + r * 0.25, y - r * 1.02);
  ctx.lineTo(x, y - r * 0.55);
  ctx.closePath();
  ctx.fill();

  // Staff, turning around his hand (M1f §4). At rest it stands upright from his feet to above
  // his head, as before; the gem marks its top.
  const handX = x + r * 0.68;
  const handY = y - r * 0.45;
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(staffAngle);
  ctx.strokeStyle = COLORS.staff;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.05);
  ctx.lineTo(0, -r * 1.45);
  ctx.stroke();
  ctx.fillStyle = COLORS.staffGem;
  ctx.beginPath();
  ctx.arc(0, -r * 1.55, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.skin; // hand gripping the staff
  ctx.beginPath();
  ctx.arc(handX, handY, 4, 0, Math.PI * 2);
  ctx.fill();

  if (hurt) {
    ctx.fillStyle = COLORS.hitFlash;
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.55, r * 0.6, r * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// M3b §4: a landed drop sinking into the mire: it settles lower (its bottom hidden under the mire
// line), darkens (DROP_SINK_DARKEN) and shrinks, with a few bubbles; in its last DROP_SINK_BLINK_TIME s it blinks.
// It darkens by its black silhouette laid over it (not a canvas filter, which on the battlefield
// canvas costs a pass over the whole screen for every drop).
function drawSinkingDrop(ctx, drop, bitmaps, size, t) {
  const f = Math.min(1, drop.sunk / drop.sinkLimit);
  const left = drop.sinkLimit - drop.sunk;
  const scale = 1 - C.DROP_SINK_SHRINK * f;
  const w = size * scale;
  const line = drop.y + size * 0.42; // the mire's surface: the drop's resting bottom
  const bottom = line + size * C.DROP_SINK_DEPTH * f;
  ctx.fillStyle = `rgba(20, 30, 22, ${0.35 + 0.3 * f})`; // a dark ring of mire round it
  ctx.beginPath();
  ctx.ellipse(drop.x, line, w * 0.5, w * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  if (left < C.DROP_SINK_BLINK_TIME) ctx.globalAlpha *= 0.55 + 0.45 * Math.cos(t * Math.PI * 4 + drop.id);
  if (bitmaps) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(drop.x - size, line - size * 2, size * 2, size * 2); // nothing below the surface
    ctx.clip();
    ctx.drawImage(bitmaps.icon, drop.x - w / 2, bottom - w, w, w);
    ctx.globalAlpha *= C.DROP_SINK_DARKEN * f;
    ctx.drawImage(bitmaps.dark, drop.x - w / 2, bottom - w, w, w);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(190, 220, 200, 0.55)'; // bubbles
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.8 + i / 3 + drop.id * 0.13) % 1;
    ctx.beginPath();
    ctx.arc(drop.x + (i - 1) * w * 0.3, line - k * size * 0.5, 1.2 + (1 - k) * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Grim variants (M2l §2.1, reworked): base colours, plus glowing ember cracks across the body, one
// silhouette feature per type (mane, back spikes, barbed wings, horns and spiked club) and ember
// eyes. The pulsing ember outline and the smoke are added around the drawing by enemyLook.js.
export function isGrim(enemy) {
  return C.ENEMY_TYPES[enemy.type].variant === 'grim';
}

const WOLF_LOOK = { body: COLORS.wolf, dark: COLORS.wolfDark, hit: COLORS.wolfHit };
const GRIM_BONE = '#ddd2b8';      // spikes and horns
const GRIM_BONE_EDGE = '#7d705a';

// Glowing ember crack lines, each a polyline [[x, y], …] in the draw function's own units
// (M3b: the undead's in cold green, color UNDEAD_CRACK_COLOR).
export function drawCracks(ctx, lines, width, color = C.GRIM_CRACK_COLOR) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 4;
  ctx.beginPath();
  for (const line of lines) {
    line.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  }
  ctx.stroke();
  ctx.restore();
}

// A filled polygon from [[x, y], …].
export function fillPoly(ctx, points, fill, edge = null, edgeWidth = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = edgeWidth;
    ctx.stroke();
  }
}

// An enemy's eye at (x, y), size its radius: the usual red eye with a faint glow, or a Grim's
// brighter ember eye with a soft halo and a hot centre. cold (M3b §2, the undead): pale, cold green.
const EYES = {
  warm: { glow: null, eye: null, halo: ['255, 110, 30', '255, 70, 20', '255, 60, 20'], ring: '#ff5a1a', core: '#ffd890' },
  cold: { glow: 'rgba(150, 255, 190, 0.35)', eye: '#b8ffd2', halo: ['150, 255, 190', '90, 230, 150', '80, 220, 140'], ring: '#5ae894', core: '#e8fff0' },
};
export function drawEyes(ctx, x, y, size, grim, cold = false) {
  const E = cold ? EYES.cold : EYES.warm;
  if (!grim) {
    ctx.fillStyle = E.glow ?? COLORS.wolfEyeGlow;
    ctx.beginPath();
    ctx.arc(x, y, size * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = E.eye ?? COLORS.wolfEye;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const halo = ctx.createRadialGradient(x, y, 0, x, y, size * 3.6);
  halo.addColorStop(0, `rgba(${E.halo[0]}, 0.75)`);
  halo.addColorStop(0.45, `rgba(${E.halo[1]}, 0.3)`);
  halo.addColorStop(1, `rgba(${E.halo[2]}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, size * 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = E.ring;
  ctx.beginPath();
  ctx.arc(x, y, size * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = E.core;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

// Pale ash smoke rising off a Grim's body (M2l §2.1, reworked): dense, fairly opaque puffs, each
// rising and fading over its cycle, with a few tiny ember sparks rising faster through them.
// Drawn from the animation clock alone (no particles to update). top: y of the top of its body;
// width: how far apart the puffs start; r: puff scale.
export function drawGrimSmoke(ctx, x, top, width, r, anim, seed, mist = false) {
  ctx.save();
  const rgb = mist ? C.UNDEAD_MIST_RGB : C.GRIM_SMOKE_RGB; // M3b §2: the undead's pale mist, no sparks
  for (let i = 0; i < C.GRIM_SMOKE_PUFFS; i++) {
    const k = (anim * C.GRIM_SMOKE_RATE + i / C.GRIM_SMOKE_PUFFS + seed * 0.37) % 1;
    const px = x + (((i * 0.618 + seed * 0.29) % 1) - 0.5) * width + Math.sin(k * 5 + i) * r * 0.15;
    const py = top - k * r * C.GRIM_SMOKE_RISE;
    ctx.fillStyle = `rgba(${rgb}, ${C.GRIM_SMOKE_ALPHA * (mist ? 0.7 : 1) * Math.sin(k * Math.PI)})`;
    ctx.beginPath();
    ctx.arc(px, py, r * (0.2 + 0.26 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (mist ? 0 : C.GRIM_SPARKS); i++) {
    const k = (anim * C.GRIM_SPARK_RATE + i / C.GRIM_SPARKS + seed * 0.53) % 1;
    const px = x + (((i * 0.41 + seed * 0.17) % 1) - 0.5) * width * 0.8 + Math.sin(k * 9 + i * 2) * r * 0.12;
    const py = top + r * 0.2 - k * r * C.GRIM_SMOKE_RISE * 1.1;
    ctx.fillStyle = `rgba(255, ${150 + Math.round(70 * (1 - k))}, 60, ${1 - k})`;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.8, r * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Where armor reduced a hit (M2l §2.2, Thick hide): a tiny grey spark. progress 0 → 1.
export function drawArmorSpark(ctx, s, progress) {
  const a = 1 - progress;
  ctx.save();
  ctx.strokeStyle = `rgba(215, 215, 210, ${a})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const ang = i * (Math.PI / 2) + 0.4;
    const r0 = 2 + progress * 3;
    ctx.moveTo(s.x + Math.cos(ang) * r0, s.y + Math.sin(ang) * r0);
    ctx.lineTo(s.x + Math.cos(ang) * (r0 + 4), s.y + Math.sin(ang) * (r0 + 4));
  }
  ctx.stroke();
  ctx.restore();
}

// A biter that just healed (M2l §2.2, Bloodsucker): a tiny red sparkle on it. progress 0 → 1.
export function drawHealSparkle(ctx, x, y, progress) {
  const a = 1 - progress;
  const s = 2.5 + progress * 2;
  ctx.save();
  ctx.translate(x, y - progress * 6);
  ctx.fillStyle = `rgba(255, 60, 70, ${a})`;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.6);
  ctx.lineTo(s * 0.45, -s * 0.45);
  ctx.lineTo(s * 1.6, 0);
  ctx.lineTo(s * 0.45, s * 0.45);
  ctx.lineTo(0, s * 1.6);
  ctx.lineTo(-s * 0.45, s * 0.45);
  ctx.lineTo(-s * 1.6, 0);
  ctx.lineTo(-s * 0.45, -s * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Demonic Wolf: side-view quadruped with red eyes, standing on its collision centre.
// hit: brief pale flash when a pebble lands; lunging: just bit something.
export function drawWolf(ctx, wolf, hit, lunging, anim = 0) { // (enemy of type wolf, or its Grim)
  const r = wolf.radius;
  const feet = wolf.y + r * 0.5;
  const grim = isGrim(wolf);
  const look = WOLF_LOOK;
  if (wolf.part !== 'body') drawShadow(ctx, wolf.x, feet, r * 1.1, r * 0.3); // part: see enemyLook.js
  if (wolf.part === 'shadow') return;

  ctx.save();
  ctx.translate(wolf.x, feet);
  ctx.scale(wolf.facing * (r / 16), r / 16); // drawn at radius 16, facing right
  if (lunging) ctx.translate(5, 0); // lunge on a bite (Druid or Vulture)

  // Legs, swinging with distance walked.
  const swing = Math.sin(wolf.stride * 0.3) * 4;
  ctx.strokeStyle = look.dark;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [x, dir] of [[-10, 1], [-6, -1], [7, -1], [11, 1]]) {
    ctx.moveTo(x, -10);
    ctx.lineTo(x + swing * dir, 0);
  }
  ctx.stroke();

  // Tail and body.
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-14, -17);
  ctx.quadraticCurveTo(-22, -18, -25, -26);
  ctx.stroke();
  const body = hit === 'strike' ? COLORS.strikeFlash : hit ? look.hit : look.body; // 'strike': white flash from a Druid strike (M1f §4)
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -16, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (grim) { // M2l §2.1: a spiky, bristling mane over the neck and shoulders, and ember cracks
    fillPoly(ctx, [[-6, -21], [-9, -29], [-3, -24], [-1, -33], [2, -26], [5, -36], [7, -28], [11, -36], [12, -27], [16, -31], [14, -21]], look.dark);
    drawCracks(ctx, [[[-11, -17], [-7, -13], [-3, -17], [-1, -14]], [[3, -12], [6, -17], [10, -14]]], 1.3);
    ctx.fillStyle = body;
  }

  // Head, snout and ears.
  ctx.beginPath();
  ctx.arc(14, -23, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -27);
  ctx.lineTo(28, -21);
  ctx.lineTo(18, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = look.dark;
  ctx.beginPath();
  ctx.moveTo(9, -28);
  ctx.lineTo(11, -37);
  ctx.lineTo(15, -29);
  ctx.closePath();
  ctx.fill();

  drawEyes(ctx, 17.5, -25, 2, grim); // glowing red eyes
  ctx.restore();
}

// Small world-space HP bar centred on x with its top at y.
// fill: a colour in place of the usual high / mid / low one (the Druid's while poisoned).
export function drawHpBar(ctx, x, y, width, fraction, fill = null) {
  const h = 6;
  const f = Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = COLORS.hpBack;
  ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, h + 2);
  ctx.fillStyle = fill ?? (f > 0.5 ? COLORS.hpHigh : f > 0.25 ? COLORS.hpMid : COLORS.hpLow);
  ctx.fillRect(x - width / 2, y, width * f, h);
}

// Druid HP bar, always shown above his head; acid green while venom is on him. With his
// hand-drawn sprite, 8 px above the top of its frame (his staff tip), whatever its size and scale.
export function drawDruidHpBar(ctx, x, y, hp, maxHp = C.DRUID_HP, poisoned = false) {
  drawHpBar(ctx, x, druidHpBarY(y), 56, hp / maxHp, poisoned ? C.VENOM_COLOR : null);
}

// The top of the Druid's HP bar, for a Druid at y.
export function druidHpBarY(y) {
  const sp = spriteFor(C.DRUID_SPRITES?.base);
  return sp ? Math.round(y + C.DRUID_RADIUS * 0.6 - sp.anchorY * sp.scale) - 14 : y - C.DRUID_RADIUS * 2.55;
}

// Enemy HP bars (§13, M1e §3.4): hidden until first damage; sized to the sprite.
// lift: bar height above the collision centre, × radius; width in px.
const HP_BAR = {
  wolf: { lift: 2.9, width: 30 }, bear: { lift: 1.75, width: 48 }, ogre: { lift: 2.15, width: 90 }, stirge: { lift: 3.1, width: 22 }, // stirge: above its flying body
  thrall: { lift: 3.3, width: 30 }, brute: { lift: 2.2, width: 48 }, knight: { lift: 2.35, width: 90 }, bogKing: { lift: 2.65, width: 120 }, // M3b §2, §5
  spider: { lift: 2.2, width: 26 }, lizardman: { lift: 3, width: 30 }, hunter: { lift: 3.2, width: 28 }, giantLizard: { lift: 1.25, width: 52 }, shaman: { lift: 3.2, width: 30 }, // M6b §4
  broodmother: { lift: 1.55, width: 90 }, highShaman: { lift: 2.45, width: 90 }, broodEgg: { lift: 2.1, width: 24 }, // M6b §5
  ironOracle: { lift: 2.35, width: 120 }, // M6b §6
};

// Mini-bosses (M2c §2.7) keep theirs visible all the time. M6b §3: a shield shows (and shows the
// bar) as a thin cyan-green segment after the HP, its length the shield's share of max HP.
export function drawEnemyHpBar(ctx, enemy) {
  const t = C.ENEMY_TYPES[enemy.type];
  const maxHp = enemy.maxHp; // scaled by the level's enemyHpMult (M2f §3.1)
  const shield = enemy.statuses.shielded?.amount ?? 0;
  if (enemy.hp >= maxHp && !t.boss && shield <= 0) return;
  const bar = HP_BAR[t.baseType]; // a Grim uses its base type's (M2l §1.1)
  const y = enemy.y - enemy.radius * bar.lift;
  drawHpBar(ctx, enemy.x, y, bar.width, enemy.hp / maxHp);
  if (shield <= 0) return;
  const f = Math.max(0, Math.min(1, enemy.hp / maxHp));
  const w = Math.min(bar.width * (1 - f) + bar.width * 0.25, bar.width * (shield / maxHp)); // may overhang a full bar a little
  ctx.fillStyle = C.SHIELD_BAR_COLOR;
  ctx.fillRect(enemy.x - bar.width / 2 + bar.width * f, y + 1, Math.max(2, w), 4);
}

const BEAR_LOOK = { body: COLORS.bear, dark: COLORS.bearDark, hit: COLORS.bearHit, muzzle: COLORS.bearMuzzle, nose: COLORS.wolfDark };

// Demonic Bear (M1e §3.7): bulky side-view quadruped, dark brown with hunched shoulders and
// the wolves' glowing red eyes. Drawn at radius 26 facing right, feet below its centre.
// hit: brief pale flash; lunging: just struck something.
export function drawBear(ctx, bear, hit, lunging, anim = 0) {
  const r = bear.radius;
  const feet = bear.y + r * 0.5;
  const grim = isGrim(bear);
  const look = BEAR_LOOK;
  if (bear.part !== 'body') drawShadow(ctx, bear.x, feet, r * 1.25, r * 0.32); // part: see enemyLook.js
  if (bear.part === 'shadow') return;

  ctx.save();
  ctx.translate(bear.x, feet);
  ctx.scale(bear.facing * (r / 26), r / 26);
  if (lunging) ctx.translate(6, 0);

  // Heavy legs with a slow lumbering swing.
  const swing = Math.sin(bear.stride * 0.18) * 3;
  ctx.fillStyle = look.dark;
  for (const [x, dir] of [[-17, 1], [-8, -1], [9, -1], [18, 1]]) {
    ctx.beginPath();
    ctx.roundRect(x - 4 + swing * dir * 0.5, -16, 8, 16, 3);
    ctx.fill();
  }
  // M2l §2.1: a ridge of bony spikes along its back, rooted inside the body drawn over them.
  if (grim) {
    for (const [x, h] of [[-19, 7], [-12, 9], [-5, 10], [2, 11], [8, 12], [14, 10]]) {
      const top = Math.min(-24 - 14 * Math.sqrt(Math.max(0, 1 - (x / 26) ** 2)), -31 - 12 * Math.sqrt(Math.max(0, 1 - ((x - 9) / 15) ** 2)));
      fillPoly(ctx, [[x - 3.5, top + 4], [x - 2, top - h], [x + 3.5, top + 4]], GRIM_BONE, GRIM_BONE_EDGE, 0.8);
    }
  }

  const body = hit === 'strike' ? COLORS.strikeFlash : hit ? look.hit : look.body;
  ctx.fillStyle = body;
  ctx.beginPath(); // stubby tail
  ctx.arc(-26, -26, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // body
  ctx.ellipse(0, -24, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // hunched shoulders
  ctx.ellipse(9, -31, 15, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // head and ears
  ctx.ellipse(25, -27, 10.5, 9, 0.1, 0, Math.PI * 2);
  ctx.arc(19, -35, 4, 0, Math.PI * 2);
  ctx.arc(26, -36, 4, 0, Math.PI * 2);
  ctx.fill();
  if (grim) drawCracks(ctx, [[[-18, -27], [-12, -21], [-6, -26], [-2, -22]], [[1, -16], [5, -22], [11, -19]], [[5, -38], [9, -33], [14, -35]]], 1.6);
  ctx.fillStyle = look.muzzle;
  ctx.beginPath();
  ctx.ellipse(33, -24, 6.5, 4.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = look.nose;
  ctx.beginPath(); // nose
  ctx.arc(38.5, -25, 2, 0, Math.PI * 2);
  ctx.fill();

  drawEyes(ctx, 28, -30, 2.2, grim); // glowing red eyes, like the wolf's
  ctx.restore();
}

// The Stirge (M2h §5): a small bat-like flyer with leathery wings flapping fast, a long thin
// proboscis and red eyes, drawn its flyHeight above its ground point, where a small soft
// shadow shows its place on the lane. Hovers with a slight bob. hit / lunging as for the others.
export function drawStirge(ctx, s, hit, lunging, anim) {
  const r = s.radius;
  if (s.part !== 'body') drawShadow(ctx, s.x, s.y, r * 0.8, r * 0.28); // part: see enemyLook.js
  if (s.part === 'shadow') return;
  const grim = isGrim(s);
  const look = STIRGE;
  const bob = Math.sin(anim * 9 + s.id) * 1.5;
  const flap = Math.sin(anim * 38 + s.id * 1.7); // fast wingbeat
  ctx.save();
  ctx.translate(s.x, s.y - C.ENEMY_TYPES[s.type].flyHeight + bob);
  ctx.scale(s.facing * (r / 12), r / 12);
  if (lunging) ctx.translate(3, 2);
  const body = hit === 'strike' ? COLORS.strikeFlash : hit ? look.hit : look.body;
  // Wings: two leathery fans hinged at the shoulders, swinging up and down. A Grim's have jagged,
  // barbed trailing edges (M2l §2.1).
  for (const side of [-1, 1]) {
    const tip = -10 * flap * side;
    const p = [[-1, -2], [-15, -6 + tip - 6 * side], [-10, 1 + tip * 0.4], [-5, 2]];
    fillPoly(ctx, grim ? barbed(p) : p, look.wing);
  }
  // Body and head.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(7, -2, 4.2, 0, Math.PI * 2);
  ctx.fill();
  if (grim) drawCracks(ctx, [[[-6, -1], [-3, 2], [0, -1], [3, 1]]], 0.9);
  // Long thin proboscis.
  ctx.strokeStyle = look.proboscis;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(10.5, -1);
  ctx.lineTo(19, 2.5);
  ctx.stroke();
  drawEyes(ctx, 8.5, -3.5, 1.3, grim); // red eye, like the other enemies
  ctx.restore();
}

const STIRGE = {
  body: '#4a2e38',
  hit: '#b8a0aa',
  wing: 'rgba(58, 34, 44, 0.9)',
  proboscis: '#c8a090',
};

// A wing polygon [shoulder, tip, mid, root] with small barbs along its trailing edges (tip → mid
// → root), each pointing outwards and back (M2l §2.1, the Grim Stirge).
function barbed(p) {
  const cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4;
  const cy = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
  const out = [p[0], p[1]];
  for (let e = 1; e <= 2; e++) {
    const [ax, ay] = p[e];
    const [bx, by] = p[e + 1];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let nx = (by - ay) / len;
    let ny = -(bx - ax) / len;
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) { nx = -nx; ny = -ny; } // away from the wing's middle
    for (const t of [0.3, 0.65]) {
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      out.push([ax + (bx - ax) * (t + 0.08) + nx * 3, ay + (by - ay) * (t + 0.08) + ny * 3]);
      out.push([ax + (bx - ax) * (t + 0.16), ay + (by - ay) * (t + 0.16)]);
    }
    out.push(p[e + 1]);
  }
  return out;
}

// Club angles (rad; 0 = straight ahead, positive = downward) for the Ogre's poses (M2c §2.8).
const OGRE_CLUB_WALK = 0.95;   // carried low in front
const OGRE_CLUB_RAISED = -2.4; // wind-up: lifted overhead and back
const OGRE_CLUB_DOWN = 1.35;   // blow: slammed down to the ground in front

// The Ogre (M2c §2.8): a hulking, hunched side-view humanoid, twice the Bear's size, grey-green
// skin, small head with the enemies' red eyes and a huge wooden club. Its body sways with each
// heavy step. Pose from its attack: walk, wind-up (club rising overhead), blow (club down for
// OGRE_BLOW_POSE_TIME). Drawn at radius 52 facing right, feet below its centre.
export function drawOgre(ctx, ogre, hit, lunging, anim) {
  const t = C.ENEMY_TYPES[ogre.type]; // its own type: the Grim Ogre's wind-up is inherited (M2l §1.1)
  const r = ogre.radius;
  const grim = isGrim(ogre);
  const look = OGRE;
  const feet = ogre.y + r * 0.5;
  if (ogre.part !== 'body') drawShadow(ctx, ogre.x, feet, r * 1.05, r * 0.26); // part: see enemyLook.js
  if (ogre.part === 'shadow') return;

  let club = OGRE_CLUB_WALK;
  if (ogre.attack === AttackState.WINDUP) {
    const k = Math.min(1, ogre.windupElapsed / t.windupTime);
    club = OGRE_CLUB_WALK + (OGRE_CLUB_RAISED - OGRE_CLUB_WALK) * (1 - (1 - k) * (1 - k));
  } else if (anim - ogre.lastBlowTime < C.OGRE_BLOW_POSE_TIME) {
    club = OGRE_CLUB_DOWN;
  }
  const step = Math.sin(ogre.stride * 0.07);

  ctx.save();
  ctx.translate(ogre.x, feet);
  ctx.scale(ogre.facing * (r / 52), r / 52);
  if (lunging) ctx.translate(4, 0);
  ctx.rotate(step * 0.045); // heavy side-to-side sway

  // Legs: thick, stepping in turn.
  ctx.fillStyle = look.skinDark;
  for (const [x, dir] of [[-15, 1], [13, -1]]) {
    ctx.beginPath();
    ctx.roundRect(x - 10 + step * dir * 5, -46, 20, 46, 7);
    ctx.fill();
  }
  // Loincloth.
  ctx.fillStyle = look.cloth;
  ctx.beginPath();
  ctx.moveTo(-28, -50);
  ctx.lineTo(26, -50);
  ctx.lineTo(18, -30);
  ctx.lineTo(-22, -30);
  ctx.closePath();
  ctx.fill();

  const skin = hit === 'strike' ? COLORS.strikeFlash : hit ? look.skinHit : look.skin;
  // Back arm behind the body.
  ctx.strokeStyle = look.skinDark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-8, -84);
  ctx.lineTo(-20 - step * 4, -52);
  ctx.stroke();
  // Body: big torso and belly, hunched back hump.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, -72, 34, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-12, -92, 24, 18, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = look.belly;
  ctx.beginPath();
  ctx.ellipse(12, -64, 18, 20, 0.1, 0, Math.PI * 2);
  ctx.fill();
  if (grim) drawCracks(ctx, [[[-24, -84], [-14, -74], [-20, -62], [-12, -54]], [[2, -90], [10, -80], [6, -70]], [[-26, -98], [-16, -92], [-8, -100]], [[16, -56], [22, -64]]], 2.4);
  // Small head, jutting forward from the hump, with tusks and red eyes.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(24, -98, 13, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = look.tusk;
  ctx.beginPath();
  ctx.moveTo(31, -91);
  ctx.lineTo(34, -98);
  ctx.lineTo(36, -90);
  ctx.closePath();
  ctx.fill();
  if (grim) { // M2l §2.1: two curved horns
    fillPoly(ctx, [[15, -104], [8, -116], [6, -128], [14, -118], [21, -107]], GRIM_BONE, GRIM_BONE_EDGE, 1);
    fillPoly(ctx, [[25, -109], [26, -122], [32, -133], [33, -120], [31, -108]], GRIM_BONE, GRIM_BONE_EDGE, 1);
  }
  drawEyes(ctx, 29, -102, 2.6, grim);

  // Club arm and the club along one line from the shoulder: arm, fist, handle, knotted head.
  const shoulder = { x: 10, y: -86 };
  const dx = Math.cos(club);
  const dy = Math.sin(club);
  const hand = { x: shoulder.x + dx * 30, y: shoulder.y + dy * 30 };
  ctx.strokeStyle = skin;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(club);
  ctx.fillStyle = look.club;
  ctx.fillRect(-6, -4.5, 34, 9); // handle
  ctx.beginPath();               // head, widening to the end
  ctx.moveTo(24, -6);
  ctx.lineTo(62, -14);
  ctx.quadraticCurveTo(74, 0, 62, 14);
  ctx.lineTo(24, 6);
  ctx.closePath();
  ctx.fill();
  if (grim) { // M2l §2.1: iron spikes along the club head and at its end
    for (const x of [32, 44, 56]) {
      const w = 6 + ((x - 24) / 38) * 8; // half-width of the head at x
      fillPoly(ctx, [[x - 3, -w + 1], [x, -w - 8], [x + 3, -w + 1]], C.GRIM_SPIKE_COLOR);
      fillPoly(ctx, [[x - 3, w - 1], [x, w + 8], [x + 3, w - 1]], C.GRIM_SPIKE_COLOR);
    }
    fillPoly(ctx, [[68, -5], [80, 0], [68, 5]], C.GRIM_SPIKE_COLOR);
  }
  ctx.fillStyle = look.clubDark;
  for (const [x, y] of [[40, -6], [52, 5], [60, -8]]) {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = skin; // fist over the handle
  ctx.beginPath();
  ctx.arc(hand.x, hand.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const OGRE = {
  skin: '#6f7f55',
  skinDark: '#4d5a3a',
  skinHit: '#b9c4a6',
  belly: '#859468',
  cloth: '#5a4430',
  tusk: '#efe6cf',
  club: '#6e4a2a',
  clubDark: '#4a3019',
};


// Dust ring where an Ogre blow lands (M2c §2.5): a flattened ring spreading to OGRE_DUST_RADIUS
// and fading, with a few puffs. progress 0 → 1.
export function drawDustRing(ctx, d, progress) {
  const r = (d.radius ?? C.OGRE_DUST_RADIUS) * (0.35 + 0.65 * progress); // wider for a splash blow (M2l §2.2)
  const a = 1 - progress;
  ctx.save();
  ctx.strokeStyle = d.wet ? `rgba(60, 90, 84, ${0.75 * a})` : `rgba(190, 170, 130, ${0.7 * a})`; // M3b §5.3: the Bog King's splash is dark water
  ctx.lineWidth = 6 * a + 1;
  ctx.beginPath();
  ctx.ellipse(d.x, d.y, r, r * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = d.wet ? `rgba(110, 140, 130, ${0.5 * a})` : `rgba(200, 182, 145, ${0.45 * a})`;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(d.x + Math.cos(ang) * r, d.y + Math.sin(ang) * r * 0.4 - progress * 8, 7 * (1 - progress * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// A mini-boss's lane entrance pulsing red as it arrives (M2c §2.6). progress 0 → 1.
export function drawLanePulse(ctx, p, progress) {
  const pulse = 0.5 + 0.5 * Math.sin(progress * Math.PI * 2 * 3);
  const a = (1 - progress) * (0.35 + 0.45 * pulse);
  const R = C.BOSS_LANE_PULSE_RADIUS;
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
  g.addColorStop(0, `rgba(255, 40, 25, ${a})`);
  g.addColorStop(1, 'rgba(255, 40, 25, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
  ctx.fill();
}

// Searchable feature, centred on its location (M1c §2.1); exhausted: dimmed (§8.4). Its glow is
// drawn by drawSearchSpot.
const drawFeature = spotDrawn(drawFeatureArt);

// A search spot as it looks in its region: its hand-drawn sprite when the features tab names one
// there (sprites.js featureLook), else the procedural drawing. The same states either way: the glow
// (a ring round the sprite's base) brighter when hovered, none and dimmed once searched.
// muted: the glow at SPOT_BASE_ALPHA of its full look (in a battle, unless hovered).
// Every spot's glow is the same flat oval at its foot (sprites.js spotOval).
export function drawSearchSpot(ctx, feature, hovered, region, muted = false) {
  const look = featureLook(feature, region);
  ctx.save();
  if (!feature.exhausted) {
    const { x, y, rx, ry } = spotOval(feature, region);
    ctx.fillStyle = hovered ? COLORS.featureGlowHover : COLORS.featureGlow;
    ctx.globalAlpha = muted ? C.SPOT_BASE_ALPHA : 1;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (look) {
    if (feature.exhausted) ctx.globalAlpha = 0.4;
    drawSprite(ctx, look.sp, 0, look.base.x, look.base.y);
  } else {
    drawFeature(ctx, feature);
  }
  ctx.restore();
}

// The ground point a search spot stands on (its y-sort key), as drawn in its region.
export function searchSpotBase(feature, region) {
  return featureLook(feature, region)?.base ?? featureBase(feature);
}

// The top of a search spot's drawing (progress bars sit above it).
export function searchSpotTop(feature, region) {
  const look = featureLook(feature, region);
  return Math.min(feature.y - C.LOCATION_RADIUS, look ? look.box.top : Infinity);
}

function drawFeatureArt(ctx, feature) {
  const { x, y } = featureArtBase(feature);
  const R = C.FEATURE_RADIUS;
  ctx.save();
  if (feature.exhausted) ctx.globalAlpha = 0.4;

  switch (feature.type) {
    case 'tree': drawPeachTree(ctx, x, y, R); break;
    case 'reedPatch': drawReedPatch(ctx, x, y, R); break;
    case 'shrub': drawFeatherShrub(ctx, x, y, R); break;
    case 'ruins': drawRuins(ctx, x, y, R); break;
    case 'pond': drawPond(ctx, x, y, R); break;
    case 'peatBog': drawPeatBog(ctx, x, y, R); break; // M3c §2
    case 'saurianDen': drawSaurianDen(ctx, x, y, R); break; // M6d §1.1
    default: break;
  }
  ctx.restore();
}

// M6d §1.1: a Saurian Den: a low burrow under roots, lined with shed skins and scraps of woven grass.
function drawSaurianDen(ctx, x, y, R) {
  const s = R / 30;
  ctx.fillStyle = '#4a3b26'; // the heaped earth round the burrow
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * s, 29 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5e4b30';
  ctx.beginPath();
  ctx.ellipse(x - 3 * s, y - 9 * s, 24 * s, 12 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#16110a'; // the burrow mouth
  ctx.beginPath();
  ctx.ellipse(x, y - 3 * s, 13 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6e5232'; // roots arching over it
  ctx.lineCap = 'round';
  for (const [ax, w] of [[-12, 3.2], [8, 2.6], [-2, 2]]) {
    ctx.lineWidth = w * s;
    ctx.beginPath();
    ctx.moveTo(x + (ax - 10) * s, y + 2 * s);
    ctx.quadraticCurveTo(x + ax * s, y - 24 * s, x + (ax + 14) * s, y - 2 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#b8b088'; // shed skins at the mouth, pale and papery
  for (const [sx, sy, r] of [[-16, 4, 0.4], [14, 5, -0.3], [4, 7, 0.1]]) {
    ctx.beginPath();
    ctx.ellipse(x + sx * s, y + sy * s, 6 * s, 2.4 * s, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#8a8a60';
  ctx.lineWidth = 0.8 * s;
  for (const [sx, sy] of [[-16, 4], [14, 5], [4, 7]]) {
    ctx.beginPath();
    ctx.moveTo(x + (sx - 4) * s, y + sy * s);
    ctx.lineTo(x + (sx + 4) * s, y + sy * s);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a8a04a'; // a scrap of woven grass
  ctx.lineWidth = 1.4 * s;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 18 * s, y + (-6 + i * 3) * s);
    ctx.lineTo(x + 27 * s, y + (-8 + i * 3) * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#6f8a3c'; // a few green-bronze scales in the earth
  for (const [sx, sy] of [[-24, -6], [-8, -16], [20, -12]]) {
    ctx.beginPath();
    ctx.ellipse(x + sx * s, y + sy * s, 2.4 * s, 1.8 * s, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// M3c §2: a Peat Bog: a dark, wet patch of cut peat, a few stacked blocks, a cutting spade stuck in
// the ground and a puddle with a sheen. Fits the spot footprint like the other spots.
function drawPeatBog(ctx, x, y, R) {
  const s = R / 30;
  ctx.fillStyle = '#2e2419'; // the wet, cut ground
  ctx.beginPath();
  ctx.ellipse(x, y, 30 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2a2a'; // the puddle and its sheen
  ctx.beginPath();
  ctx.ellipse(x + 12 * s, y + 5 * s, 10 * s, 5 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 210, 200, 0.55)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.ellipse(x + 10 * s, y + 4 * s, 5 * s, 1.8 * s, 0.1, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  for (const [bx, by] of [[-16, 2], [-8, 3], [-12, -4]]) { // stacked cut blocks
    ctx.fillStyle = '#3e2c1c';
    ctx.fillRect(x + bx * s - 5 * s, y + by * s - 7 * s, 10 * s, 7 * s);
    ctx.fillStyle = '#5a4230';
    ctx.fillRect(x + bx * s - 5 * s, y + by * s - 7 * s, 10 * s, 2.2 * s);
  }
  ctx.strokeStyle = '#6e4e30'; // the spade's handle and blade
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y - 2 * s);
  ctx.lineTo(x + 10 * s, y - 26 * s);
  ctx.stroke();
  ctx.fillStyle = '#9a9a92';
  ctx.beginPath();
  ctx.moveTo(x + 1 * s, y - 4 * s);
  ctx.lineTo(x + 8 * s, y - 2 * s);
  ctx.lineTo(x + 7 * s, y + 4 * s);
  ctx.lineTo(x + 1 * s, y + 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6fa13a'; // a tuft of moss
  ctx.beginPath();
  ctx.arc(x - 20 * s, y - 6 * s, 3 * s, 0, Math.PI * 2);
  ctx.arc(x - 17 * s, y - 8 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
}

// Pebble Sprinkler: a stick post with rotating stick arms and a pebble cup on the
// arm that points along turret.angle (§10.1). Stands on its slot pad, with its pebble cup
// hub at the muzzle (turretMuzzle). upgrading: drawn faded (it is not firing).
// Level 2: gold ring and bands (§11.2). Level 3 (M1e §4.4): a double ring and bands in sky
// blue, and slightly longer arms with a bigger cup. Level 4, Hailstone (M2m §2.5): a third ring
// in silver and a vaned spinner on the hub. Level 5, Stormspinner: the third ring and the bands
// in gold, the spinner fastest with a faint shimmer trail. anim: animation time, s (the spinner).
const SPRINKLER_SPIN_RATE = { 4: 7, 5: 13 }; // rad/s of the hub spinner, by level (visual only)

export const drawTurret = withTurretSprite('sprinkler', spotDrawn(drawSprinklerArt), 0);

function drawSprinklerArt(ctx, turret, upgrading, anim = 0) {
  const { x, y } = artBase(turret);
  const top = y - C.TURRET_TYPES[turret.type ?? 'sprinkler'].muzzleHeight;
  const band = turret.level >= 5 ? COLORS.level5Band : turret.level >= 3 ? COLORS.level3Band : COLORS.upgradeBand;
  const armLength = turret.level >= 3 ? 29 : 27;
  const cupRadius = turret.level >= 3 ? 7 : 6.5;
  ctx.save();
  if (turret.level >= 2) {
    ctx.lineWidth = 3.5;
    const third = turret.level >= 5 ? COLORS.level5Band : COLORS.level4Band;
    levelRingRadii(turret.level).forEach((r, i) => {
      ctx.strokeStyle = i === 2 ? third : turret.level === 2 ? band : COLORS.level3Band;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  if (upgrading) ctx.globalAlpha = 0.5;
  drawShadow(ctx, x, y, 20, 7);

  // Tripod legs and post.
  ctx.strokeStyle = COLORS.stick;
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 2);
  ctx.lineTo(x, top + 10);
  ctx.moveTo(x + 14, y + 2);
  ctx.lineTo(x, top + 10);
  ctx.moveTo(x, y - 2);
  ctx.lineTo(x, top);
  ctx.stroke();

  // Arms, seen from slightly above (y squashed). Back arms first, front arm last.
  const arms = [0, 1, 2].map((i) => ({ a: turret.angle + (i * 2 * Math.PI) / 3, cup: i === 0 }));
  arms.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
  for (const { a, cup } of arms) {
    const ex = x + Math.cos(a) * armLength;
    const ey = top + Math.sin(a) * 11;
    ctx.strokeStyle = COLORS.stickLight;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    if (cup) {
      ctx.fillStyle = COLORS.cup;
      ctx.beginPath();
      ctx.arc(ex, ey, cupRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.pebble;
      ctx.beginPath();
      ctx.arc(ex, ey - 1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = COLORS.stick;
  ctx.beginPath();
  ctx.arc(x, top, 4.5, 0, Math.PI * 2);
  ctx.fill();
  if (turret.level >= 2) {
    // Bands on the post and hub, in the level colour.
    ctx.strokeStyle = band;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, top + 14);
    ctx.lineTo(x + 6, top + 14);
    ctx.moveTo(x - 6, top + 22);
    ctx.lineTo(x + 6, top + 22);
    ctx.stroke();
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.arc(x, top, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (turret.level >= 4) drawSpinner(ctx, x, top, turret.level, upgrading ? 0 : anim);
  ctx.restore();
}

// Level rings round a turret's pad: one at level 2, two at 3, three from level 4 (M2m §2.5).
// The outermost stays inside SPOT_ART_RADIUS (scaled with the rest of the spot art).
export function levelRingRadii(level) {
  return [C.TURRET_SLOT_RADIUS - 2, C.TURRET_SLOT_RADIUS + 3, C.TURRET_SLOT_RADIUS + 8].slice(0, Math.min(3, level - 1));
}

// The Hailstone / Stormspinner hub spinner (M2m §2.5): three small vanes turning over the hub,
// seen from slightly above; at level 5 faster, with a faint gold shimmer trailing each vane.
function drawSpinner(ctx, x, top, level, anim) {
  const a0 = anim * SPRINKLER_SPIN_RATE[Math.min(level, 5)];
  const vane = 10;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = a0 + (i * 2 * Math.PI) / 3;
    if (level >= 5) {
      ctx.strokeStyle = COLORS.spinnerShimmer;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, top - 3, vane, vane * 0.4, 0, a - 1.1, a);
      ctx.stroke();
    }
    ctx.strokeStyle = COLORS.spinnerVane;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, top - 3);
    ctx.lineTo(x + Math.cos(a) * vane, top - 3 + Math.sin(a) * vane * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = level >= 5 ? COLORS.level5Band : COLORS.level4Band;
  ctx.beginPath();
  ctx.arc(x, top - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Pebble in flight (§10.3).
// Poison Toader (M1f §6.5): a squat green-and-purple toad contraption on its slot pad, with
// pipes on its back and a wide mouth that opens briefly when it fires. Drawn front-on; it fits
// inside LOCATION_RADIUS. mouthOpen: 0 … 1. upgrading: faded (not firing).
const TOADER_MOUTH_TIME = 0.25; // s the mouth stays open after a shot (visual only)

export function toaderMouthOpen(turret, t) {
  const age = t - turret.lastFireTime;
  return age >= 0 && age < TOADER_MOUTH_TIME ? 1 - age / TOADER_MOUTH_TIME : 0;
}

// Levels (M1h §2.4), like the Sprinkler's: level 2 a single ring round the pad, level 3 a double
// ring, a slightly larger toad and a third pipe. The rings are purple with a green inner line.
// Level 4, Bog Belcher (M2m §2.5): a third ring, larger still, a fourth pipe and bubbles at the
// mouth. Level 5, Rotmaw: glowing green eyes and slow drips from the mouth. anim: animation time, s.
const TOADER_SCALE = { 3: 1.1, 4: 1.18, 5: 1.2 };

export const drawToader = withTurretSprite('toader', spotDrawn(drawToaderArt), 1);

function drawToaderArt(ctx, turret, upgrading, mouthOpen = 0, anim = 0) {
  const { x, y } = artBase(turret);
  ctx.save();
  if (turret.level >= 2) {
    for (const r of levelRingRadii(turret.level)) {
      for (const [width, color] of [[3.5, COLORS.toaderLevelRing], [1.5, COLORS.toaderLevelRingInner]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  if (upgrading) ctx.globalAlpha = 0.5;
  drawShadow(ctx, x, y, 24, 8);
  ctx.translate(x, y);
  const scale = TOADER_SCALE[Math.min(turret.level, 5)] ?? 1;
  ctx.scale(scale, scale);

  // Pipes on its back, behind the body (a third, central one at level 3; a fourth at level 4).
  const pipes = [[-12, -20, -19, -34], [11, -22, 16, -33]];
  if (turret.level >= 3) pipes.push([0, -24, -1, -39]);
  if (turret.level >= 4) pipes.push([18, -15, 26, -27]);
  ctx.strokeStyle = COLORS.toaderPipe;
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of pipes) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.fillStyle = COLORS.toaderPipeCap;
  for (const [, , px, py] of pipes) {
    ctx.beginPath();
    ctx.ellipse(px, py, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Body, belly and purple spots.
  ctx.fillStyle = COLORS.toaderBody;
  ctx.beginPath();
  ctx.ellipse(0, -13, 23, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.toaderBelly;
  ctx.beginPath();
  ctx.ellipse(0, -7, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.toaderSpot;
  for (const [sx, sy, sr] of [[-14, -17, 3.5], [13, -18, 3], [-5, -23, 2.5], [6, -24, 2]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bulging eyes.
  for (const ex of [-9, 9]) {
    ctx.fillStyle = COLORS.toaderBody;
    ctx.beginPath();
    ctx.arc(ex, -26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (turret.level >= 5) { // Rotmaw: glowing green eyes
      ctx.shadowColor = COLORS.toaderGlowEye;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = turret.level >= 5 ? COLORS.toaderGlowEye : COLORS.toaderEye;
    ctx.beginPath();
    ctx.arc(ex, -26.5, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#1a1410';
    ctx.beginPath();
    ctx.ellipse(ex, -26.5, 1.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wide mouth: a line at rest, an open purple maw when it fires.
  if (mouthOpen > 0) {
    ctx.fillStyle = COLORS.toaderMouth;
    ctx.beginPath();
    ctx.ellipse(0, -11, 15, 2 + 6 * mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = COLORS.toaderMouthLine;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-15, -12);
    ctx.quadraticCurveTo(0, -7, 15, -12);
    ctx.stroke();
  }
  if (turret.level >= 4) drawMouthBubbles(ctx, upgrading ? 0 : anim);
  if (turret.level >= 5) drawMouthDrips(ctx, upgrading ? 0 : anim);
  ctx.restore();
}

// Bog Belcher (M2m §2.5): small bubbles swelling and rising at the mouth corners, in the toad's
// local frame. Each bubble loops on its own period.
function drawMouthBubbles(ctx, anim) {
  for (const [bx, period, offset] of [[-13, 1.3, 0], [12, 1.7, 0.6], [-4, 2.1, 1.1]]) {
    const k = ((anim + offset) % period) / period; // 0 … 1 through one bubble's life
    ctx.save();
    ctx.globalAlpha *= 1 - k;
    ctx.strokeStyle = COLORS.toaderBubble;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(k * 6) * 1.5, -10 - k * 9, 1 + k * 2.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Rotmaw (M2m §2.5): slow sickly drips swelling under the mouth, then falling to the pad.
function drawMouthDrips(ctx, anim) {
  ctx.save();
  const baseAlpha = ctx.globalAlpha; // faded while upgrading
  ctx.fillStyle = COLORS.corrodeDrip;
  for (const [dx, period, offset] of [[-6, 2.4, 0], [7, 2.9, 1.3]]) {
    const k = ((anim + offset) % period) / period;
    const swell = Math.min(1, k / 0.7);              // the drop grows under the lip …
    const fall = Math.max(0, (k - 0.7) / 0.3);       // … then falls
    ctx.globalAlpha = baseAlpha * 0.9 * (1 - fall);
    ctx.beginPath();
    ctx.ellipse(dx, -8 + fall * 9, 1 + swell, 1.3 + swell * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Toader pellet in flight (M1f §6.5): a small purple ball with a highlight.
export function drawPellet(ctx, p) {
  const art = artSprite('pellet'); // hand-drawn: its anchor (its centre) on the pellet
  if (art) {
    drawSprite(ctx, art.sp, 0, p.x, p.y, { multiply: art.tint });
    return;
  }
  ctx.save();
  ctx.fillStyle = COLORS.pellet;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pelletLight;
  ctx.beginPath();
  ctx.arc(p.x - 1.5, p.y - 1.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Poison cloud (M1f §6.5): grows from pellet size to its full radius over CLOUD_GROW_TIME,
// swirls slowly, and fades out over its last CLOUD_FADE_TIME. Its outer ring is drawn at the
// damage radius, so the visible edge matches what it hits. radius: full damage radius.
// A Rotmaw cloud (one that Corrodes, M2m §2.5) is tinted sickly yellow-green.
export function drawCloud(ctx, cloud, radius, duration) {
  const k = cloud.spec?.corrode
    ? { core: COLORS.corrodeCloudCore, mid: COLORS.corrodeCloudMid, edge: COLORS.corrodeCloudEdge, swirl: COLORS.corrodeCloudSwirl, ring: COLORS.corrodeCloudRing }
    : { core: COLORS.cloudCore, mid: COLORS.cloudMid, edge: COLORS.cloudEdge, swirl: COLORS.cloudSwirl, ring: COLORS.cloudRing };
  const grow = Math.min(1, cloud.age / C.CLOUD_GROW_TIME);
  const r = 5 + (radius - 5) * grow;
  const fade = Math.min(1, Math.max(0, (duration - cloud.age) / C.CLOUD_FADE_TIME));
  const pulse = 1 + 0.06 * Math.sin(cloud.age * 4);
  ctx.save();
  ctx.globalAlpha = fade;
  const g = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, r);
  g.addColorStop(0, k.core);
  g.addColorStop(0.7, k.mid);
  g.addColorStop(1, k.edge);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cloud.x, cloud.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Slow swirl: two arcs turning inside.
  ctx.strokeStyle = k.swirl;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a = cloud.age * 1.6 + i * Math.PI;
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, r * 0.55 * pulse, a, a + 1.6);
    ctx.stroke();
  }
  // Edge ring at the damage radius.
  ctx.strokeStyle = k.ring;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cloud.x, cloud.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawPebble(ctx, p) {
  const art = artSprite('pebble'); // hand-drawn: its anchor (its centre) on the pebble, the trail still drawn
  // Short fading trail behind it so fast pebbles read as motion.
  const trail = ctx.createLinearGradient(p.x, p.y, p.x - p.dirX * 22, p.y - p.dirY * 22);
  trail.addColorStop(0, COLORS.pebbleTrail);
  trail.addColorStop(1, 'rgba(255, 250, 230, 0)');
  ctx.strokeStyle = trail;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x - p.dirX * 22, p.y - p.dirY * 22);
  ctx.stroke();
  if (art) {
    drawSprite(ctx, art.sp, 0, p.x, p.y, { multiply: art.tint });
    return;
  }

  ctx.fillStyle = COLORS.pebbleEdge;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.pebbleFlight;
  ctx.beginPath();
  ctx.arc(p.x - 0.5, p.y - 0.5, 4.8, 0, Math.PI * 2);
  ctx.fill();
}

// Range circle centred on (x, y).
// The next level's range while the upgrade menu is open (M1e §4.3): faint, dashed, no fill.
export function drawNextRange(ctx, x, y, radius) {
  ctx.save();
  ctx.strokeStyle = COLORS.nextRangeEdge;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawRange(ctx, x, y, radius) {
  ctx.save();
  ctx.fillStyle = COLORS.rangeFill;
  ctx.strokeStyle = COLORS.rangeEdge;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Timed-action progress bar centred on x with its top at y (§16.3).
export function drawProgressBar(ctx, x, y, fraction) {
  const w = 60;
  const h = 8;
  const f = Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = COLORS.hpBack;
  ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = COLORS.progress;
  ctx.fillRect(x - w / 2, y, w * f, h);
}

// Rising, fading text such as "+2 Pits". t: 0 → 1 over its lifetime.
// small: Squirrel pickups (M1d §1.4), which come in quick bursts and must not drown each other out.
// muted: grey ("Nothing found", M2d §1.2).
export function drawFloatingText(ctx, text, x, y, t, small = false, muted = false, color = null) {
  ctx.save();
  ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
  ctx.font = small ? 'bold 15px Georgia, serif' : 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = small ? 3 : 4;
  ctx.strokeStyle = COLORS.floatOutline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color ?? (muted ? COLORS.floatMuted : COLORS.floatText);
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Resource floater (M2d §1.1): the resource's shared icon with "×N" beside it, rising
// FLOATER_RISE_PX with an ease-out and fading over the last 40%. t: 0 → 1 over FLOATER_TIME.
export function drawFloater(ctx, f, t) {
  const img = resourceBitmap(f.resource);
  const size = C.FLOATER_ICON_SIZE;
  const rise = C.FLOATER_RISE_PX * (1 - (1 - t) * (1 - t));
  const y = f.y - rise;
  const text = `×${f.amount}`;
  ctx.save();
  ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
  ctx.font = 'bold 20px Georgia, serif';
  const w = size + 4 + ctx.measureText(text).width;
  const left = f.x - w / 2;
  // Soft dark backing behind icon and text, so it reads on every palette.
  ctx.fillStyle = COLORS.floaterBacking;
  ctx.beginPath();
  ctx.roundRect(left - 5, y - size / 2 - 3, w + 10, size + 6, 9);
  ctx.fill();
  if (img) ctx.drawImage(img, left, y - size / 2, size, size);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.floatOutline;
  ctx.strokeText(text, left + size + 4, y + 1);
  ctx.fillStyle = COLORS.floatText;
  ctx.fillText(text, left + size + 4, y + 1);
  ctx.restore();
}

// A swept drop (M2d §2.2) at (x, y), at `scale` of its size on the ground.
export function drawSweepItem(ctx, resource, x, y, scale) {
  const img = resourceBitmap(resource);
  const size = C.RESOURCE_ICON_SIZE * C.DROP_ICON_SCALE * scale;
  if (img) ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
}

function drawPeachTree(ctx, x, y, R) {
  drawShadow(ctx, x, y, R * 0.65, R * 0.25);
  ctx.fillStyle = '#5a3d26';
  ctx.fillRect(x - 5, y - R * 1.1, 10, R * 1.1);
  const cy = y - R * 1.6;
  ctx.fillStyle = COLORS.peachTreeCanopy;
  ctx.beginPath();
  ctx.arc(x, cy, R * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.peach;
  for (const [dx, dy] of [[-14, -6], [10, -14], [16, 8], [-4, 12], [-20, 12], [2, -24]]) {
    ctx.beginPath();
    ctx.arc(x + dx, cy + dy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawReedPatch(ctx, x, y, R) {
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(x, y, R, R * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const rx = x - R * 0.75 + (i * R * 1.5) / 8;
    const h = R * (0.9 + ((i * 7) % 5) * 0.12);
    const lean = ((i % 3) - 1) * 4;
    ctx.strokeStyle = COLORS.reed;
    ctx.beginPath();
    ctx.moveTo(rx, y + ((i % 2) * 6 - 3));
    ctx.lineTo(rx + lean, y - h);
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillStyle = COLORS.cattail;
      ctx.fillRect(rx + lean - 3, y - h - 2, 6, 12);
    }
  }
}

function drawFeatherShrub(ctx, x, y, R) {
  drawShadow(ctx, x, y, R * 0.9, R * 0.28);
  ctx.fillStyle = COLORS.shrub;
  for (const [dx, dy, r] of [[-16, -14, 18], [16, -14, 18], [0, -28, 20], [0, -12, 18]]) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Feathers caught in the branches.
  ctx.fillStyle = COLORS.feather;
  for (const [dx, dy, a] of [[-18, -30, -0.6], [14, -36, 0.5], [22, -16, 1.1], [-6, -18, -0.2]]) {
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRuins(ctx, x, y, R) {
  drawShadow(ctx, x, y, R, R * 0.3);
  // Fallen blocks.
  ctx.fillStyle = COLORS.stoneDark;
  ctx.fillRect(x - R, y - 14, 26, 14);
  ctx.fillRect(x + R * 0.3, y - 10, 22, 10);
  // Broken column and arch stub.
  ctx.fillStyle = COLORS.stone;
  ctx.fillRect(x - 12, y - R * 1.5, 18, R * 1.5);
  ctx.fillRect(x + 10, y - R * 0.9, 14, R * 0.9);
  ctx.fillStyle = COLORS.stoneDark;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - R * 1.5);
  ctx.lineTo(x + 6, y - R * 1.5);
  ctx.lineTo(x + 6, y - R * 1.3);
  ctx.lineTo(x - 4, y - R * 1.65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.moss;
  ctx.fillRect(x - 12, y - 10, 18, 4);
}

function drawPond(ctx, x, y, R) {
  ctx.fillStyle = COLORS.waterRim;
  ctx.beginPath();
  ctx.ellipse(x, y, R + 4, R * 0.6 + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(x, y, R, R * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.waterLight;
  ctx.beginPath();
  ctx.ellipse(x - R * 0.3, y - R * 0.15, R * 0.35, R * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.moss;
  ctx.beginPath();
  ctx.arc(x + R * 0.4, y + R * 0.1, 6, 0, Math.PI * 2);
  ctx.fill();
}

// Visual size of the Vulture sprite relative to VULTURE_RADIUS (drawing only; collision is unchanged).
const VULTURE_DRAW_SCALE = 1.35;

// Vulture (§15.2): side-view bird with a bald pink head. Flying/hovering: drawn above its
// ground shadow with flapping wings. Landed: on the ground, wings folded, pecking.
// t: time in seconds (wing flap); hit: bitten flash; pecking: head down.
export function drawVulture(ctx, v, t, hit, pecking, ghost = false) {
  const r = C.VULTURE_RADIUS;
  const airborne = v.state !== 'LANDED';
  const lift = airborne ? C.VULTURE_FLIGHT_HEIGHT : 0;
  const k = (r / 14) * VULTURE_DRAW_SCALE; // drawn at radius 14, facing right
  drawShadow(ctx, v.x, v.y + r * 0.4, r * (airborne ? 0.9 : 1.1) * VULTURE_DRAW_SCALE, r * 0.3 * VULTURE_DRAW_SCALE);
  // Hand-drawn (the summons tab's sprite landed, spriteFlying in flight): its anchor on the ground
  // point under it (in flight the drawing floats above its anchor), looping at its fps.
  // Moved by its motion profile (render/motion.js): flyer while it hovers, pecker landed; the swoop
  // to its target (FLYING) as it is.
  const sp = spriteFor(C.SUMMON_TYPES.vulture[airborne ? 'spriteFlying' : 'sprite']);
  if (sp) {
    ctx.save();
    if (ghost) ctx.globalAlpha *= 0.5;
    const frame = spriteFrame(sp, { time: t });
    const opts = { facing: v.facing, tints: hit ? [C.SPRITE_HIT_FLASH] : [] };
    if (v.state === 'FLYING') drawSprite(ctx, sp, frame, v.x, v.y + r * 0.4, opts);
    else drawMovingSprite(ctx, sp, frame, v.x, v.y + r * 0.4, airborne ? 'flyer' : 'pecker', { time: t, seed: (v.id ?? 0) * 0.37, strikeAge: t - (v.lastPeckTime ?? -Infinity), hitAge: t - (v.lastHitTime ?? -Infinity) }, opts);
    ctx.restore();
    return;
  }

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.5;
  ctx.translate(v.x, v.y + r * 0.4 - lift);
  ctx.scale(v.facing * k, k);

  if (!airborne) {
    ctx.strokeStyle = COLORS.vultureBeak;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.lineTo(-4, 0);
    ctx.moveTo(4, -6);
    ctx.lineTo(5, 0);
    ctx.stroke();
  }

  const body = hit ? COLORS.vultureHit : COLORS.vulture;
  // Far wing (flying only), body, near wing.
  const flap = airborne ? Math.sin(t * 14 + v.id) : 0;
  if (airborne) drawWing(ctx, -flap, COLORS.vultureDark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(-2, -14, 14, 9, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // tail
  ctx.moveTo(-14, -16);
  ctx.lineTo(-24, -10);
  ctx.lineTo(-13, -9);
  ctx.closePath();
  ctx.fill();
  if (airborne) {
    drawWing(ctx, flap, body);
  } else {
    ctx.fillStyle = COLORS.vultureDark;
    ctx.beginPath();
    ctx.ellipse(-4, -14, 10, 6, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // White ruff, neck and bald head; head drops forward when pecking.
  const hx = pecking ? 17 : 13;
  const hy = pecking ? -12 : -25;
  ctx.fillStyle = COLORS.vultureRuff;
  ctx.beginPath();
  ctx.arc(8, -19, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.vultureHead;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(9, -20);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = COLORS.vultureHead;
  ctx.beginPath();
  ctx.arc(hx, hy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.vultureBeak;
  ctx.beginPath();
  ctx.moveTo(hx + 3, hy - 2);
  ctx.lineTo(hx + 10, hy + 1);
  ctx.lineTo(hx + 4, hy + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1410';
  ctx.beginPath();
  ctx.arc(hx + 1.5, hy - 1.5, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One wing seen from the side; flap −1 … 1 swings it up and down.
function drawWing(ctx, flap, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-8, -16);
  ctx.lineTo(6, -16);
  ctx.lineTo(-6 + flap * 4, -16 - 22 * flap - 4);
  ctx.lineTo(-20, -16 - 16 * flap - 2);
  ctx.closePath();
  ctx.fill();
}

// Vulture HP bar and its duration indicator: a ring that shrinks as time runs out (§15.2).
// Summon status (§15.2, M1d §2.5): duration ring on the ground and an HP bar at hpY.
function drawSummonStatus(ctx, x, y, r, hpY, durationFrac, hpFrac) {
  const frac = Math.max(0, durationFrac);
  ctx.save();
  ctx.strokeStyle = COLORS.durationBack;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.4, r + 8, (r + 8) * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLORS.duration;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.4, r + 8, (r + 8) * 0.55, 0, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  drawHpBar(ctx, x, hpY, 28, hpFrac);
}

export function drawVultureStatus(ctx, v) {
  const r = C.VULTURE_RADIUS;
  const lift = v.state !== 'LANDED' ? C.VULTURE_FLIGHT_HEIGHT : 0;
  drawSummonStatus(ctx, v.x, v.y, r, v.y - lift - r * 3.6, v.remaining / v.duration, v.hp / C.VULTURE_HP);
}

// Visual size of the Squirrel sprite relative to SQUIRREL_RADIUS (drawing only).
const SQUIRREL_DRAW_SCALE = 1.35;

// Squirrel (M1d §2.5): small side-view placeholder, brown body and a large bushy tail.
// Running: hops (driven by distance run). Waiting: tail sways. t: seconds; hit: bitten flash.
export function drawSquirrel(ctx, s, t, hit, ghost = false) {
  const r = C.SQUIRREL_RADIUS;
  const elder = !!s.elder; // Potions §5: larger, silver-grey, glowing
  const k = (r / 12) * SQUIRREL_DRAW_SCALE * (elder ? C.ELDER_SQUIRREL_SCALE : 1); // drawn at radius 12, facing right
  const moving = s.state === 'MOVING';
  const hop = moving ? Math.abs(Math.sin(s.stride * 0.12)) * 5 : 0;
  const sway = moving ? -0.15 : Math.sin(t * 3 + s.id) * 0.12;
  drawShadow(ctx, s.x, s.y + r * 0.4, r * 1.1 * SQUIRREL_DRAW_SCALE, r * 0.3 * SQUIRREL_DRAW_SCALE);
  if (drawSquirrelSprite(ctx, s, t, hit, ghost, elder, moving)) return;

  ctx.save();
  if (ghost) ctx.globalAlpha = 0.5;
  ctx.translate(s.x, s.y + r * 0.4 - hop);
  ctx.scale(s.facing * k, k);
  if (elder) {
    ctx.fillStyle = COLORS.elderGlow;
    ctx.beginPath();
    ctx.ellipse(0, -14, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail behind the body: two overlapping puffs, curling up and over the back.
  ctx.save();
  ctx.translate(-8, -6);
  ctx.rotate(sway);
  ctx.fillStyle = elder ? COLORS.elderSquirrelTail : COLORS.squirrelTail;
  ctx.beginPath();
  ctx.ellipse(-6, -12, 8, 14, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = elder ? COLORS.elderSquirrelTailTip : COLORS.squirrelTailTip;
  ctx.beginPath();
  ctx.ellipse(-1, -27, 7.5, 6.5, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const body = hit ? COLORS.squirrelHit : elder ? COLORS.elderSquirrel : COLORS.squirrel;
  ctx.fillStyle = body;
  ctx.beginPath(); // feet
  ctx.ellipse(-4, -1, 4, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(6, -1, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // body
  ctx.ellipse(0, -9, 10, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // head and ear
  ctx.arc(9, -17, 6, 0, Math.PI * 2);
  ctx.moveTo(6, -21);
  ctx.lineTo(8, -28);
  ctx.lineTo(11, -21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = elder ? COLORS.elderSquirrelBelly : COLORS.squirrelBelly;
  ctx.beginPath();
  ctx.ellipse(4, -7, 4.5, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1410';
  ctx.beginPath();
  ctx.arc(11, -18, 1.4, 0, Math.PI * 2);
  ctx.arc(15, -16, 1, 0, Math.PI * 2); // nose
  ctx.fill();
  ctx.restore();
}

// A Squirrel from its sprite (the summons tab's sprite), its anchor on the ground point: a walk
// cycle by `stride` while it runs, else moved by its motion profile (render/motion.js, usually
// hopper: a hop as it runs). An Elder Squirrel draws its own (the art tab's elderSquirrel), else the
// Squirrel's at the same size (never enlarged) in silver with the faint glow behind. Returns whether
// it drew (false: procedural).
function drawSquirrelSprite(ctx, s, t, hit, ghost, elder, moving) {
  const own = elder ? artSprite('elderSquirrel') : null;
  const sp = own?.sp ?? spriteFor(C.SUMMON_TYPES.squirrel.sprite);
  if (!sp) return false;
  const y = s.y + C.SQUIRREL_RADIUS * 0.4;
  ctx.save();
  if (ghost) ctx.globalAlpha *= 0.5;
  if (elder && !own) {
    ctx.fillStyle = COLORS.elderGlow;
    ctx.beginPath();
    ctx.ellipse(s.x, y - sp.anchorY + sp.frameH / 2, sp.frameW * 0.55, sp.frameH * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tints = [];
  if (elder && !own) tints.push(C.SPRITE_ELDER_TINT);
  if (hit) tints.push(C.SPRITE_HIT_FLASH);
  const frame = spriteFrame(sp, { moving, distance: s.stride ?? 0, time: t });
  drawMovingSprite(ctx, sp, frame, s.x, y, 'hopper', {
    time: t, seed: (s.id ?? 0) * 0.37, moving, distance: s.stride ?? 0, walkFrames: sp.frames > 1 && !!sp.stride, hitAge: t - (s.lastHitTime ?? -Infinity),
  }, { facing: s.facing, tints, multiply: own?.tint });
  ctx.restore();
  return true;
}

export function drawSquirrelStatus(ctx, s) {
  const r = C.SQUIRREL_RADIUS;
  const lift = s.elder ? 4.2 * C.ELDER_SQUIRREL_SCALE : 4.2; // an Elder Squirrel is drawn larger (Potions §5)
  drawSummonStatus(ctx, s.x, s.y, r, s.y - r * lift, s.remaining / s.duration, s.hp / (s.maxHp ?? C.SQUIRREL_HP));
}

// Placement ghost (M1d §2.1): the same shape, translucent; with SQUIRREL_BLOCKS_WOLVES it also
// shows the block radius, like the Vulture's ghost.
export function drawSquirrelGhost(ctx, p, t) {
  if (C.SQUIRREL_BLOCKS_WOLVES) {
    ctx.save();
    ctx.strokeStyle = COLORS.duration;
    ctx.fillStyle = 'rgba(232, 197, 71, 0.12)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, C.SQUIRREL_BLOCK_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  drawSquirrel(ctx, { x: p.x, y: p.y, state: 'WAITING', facing: 1, id: 0, stride: 0 }, t, false, true);
}

// Placement ghost under the cursor (§15.1): translucent Vulture plus its block radius.
export function drawVultureGhost(ctx, p, t) {
  ctx.save();
  ctx.strokeStyle = COLORS.duration;
  ctx.fillStyle = 'rgba(232, 197, 71, 0.12)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, C.VULTURE_BLOCK_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawVulture(ctx, { x: p.x, y: p.y, state: 'HOVERING', facing: 1, id: 0 }, t, false, false, true);
}

// Where an enemy's HP bar sits (its top), so marks above the head clear it (M2k §3.5).
export function enemyBarY(enemy) {
  return enemy.y - enemy.radius * HP_BAR[C.ENEMY_TYPES[enemy.type].baseType].lift;
}

// Corroded (M2m §2.5): small yellow-green drips falling from the enemy's body while the status
// lasts, staggered by its id. Drawn over the enemy; its tint is a canvas filter (renderer.js).
export function drawCorrodeDrips(ctx, x, y, radius, anim, seed) {
  ctx.save();
  ctx.fillStyle = COLORS.corrodeDrip;
  for (let i = 0; i < 3; i++) {
    const period = 0.9 + 0.2 * i;
    const k = ((anim + seed * 0.37 + i * 0.31) % period) / period; // 0 … 1 through one drip's fall
    const dx = (i - 1) * radius * 0.45;
    ctx.globalAlpha = 0.85 * (1 - k);
    ctx.beginPath();
    ctx.ellipse(x + dx, y + k * radius * 0.9, 1.4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
