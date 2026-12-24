// Hand-drawn sprites (CLAUDE.md: the art is moving gradually from procedural drawing to hand-drawn
// assets). The sprites tab defines each one (config.js SPRITES): a PNG in assets/sprites/, a
// horizontal strip of `frames` frames, each frameW x frameH px. A thing names one by id in its
// `sprite` column. Images load at start-up (boot.js); a missing file is only a warning, and whatever
// names it keeps its procedural drawing.

import * as C from './config.js';

const SPRITE_DIR = 'assets/sprites';

const images = {}; // file → its loaded image

// The sprite with this id, ready to draw: its sprites tab row plus { img }, or null (none named, or
// its file did not load).
export function spriteFor(id) {
  const def = id ? C.SPRITES?.[id] : null;
  const img = def && images[def.file];
  return img ? { ...def, img } : null;
}

// The hand-drawn art in an art tab slot (config.js ART_SLOTS), in a region (its sprite_<region> /
// tint_<region> cells, else sprite / tint): { sp, tint } (tint: a colour multiplied over it, or null),
// or null when the slot names no sprite or its file did not load (drawn procedurally).
export function artSprite(slot, region = null) {
  const a = C.ART?.[slot];
  if (!a) return null;
  const sp = spriteFor((region && a.sprites[region]) ?? a.sprite);
  return sp ? { sp, tint: (region && a.tints[region]) ?? a.tint } : null;
}

// The image files the sprites tab names (raw rows), each once.
export const spriteImageFiles = (rows) => [...new Set(rows.filter((r) => r.file).map((r) => r.file))];

// Loads the image of every sprites tab row (raw rows, before applyData), each file once. A file that
// is missing or smaller than a row's frames is a warning (problems.warnings). onFile: called as each
// file is done, loaded or not (the loading screen's progress, H3).
export async function loadSpriteImages(rows, problems, onFile = () => {}) {
  const warn = (r, message) => problems.warnings.push({ tab: 'sprites', row: r._row ?? '', column: 'file', message: `${r.id}: ${message}, so it is drawn procedurally` });
  await Promise.all(spriteImageFiles(rows).map(async (file) => {
    const users = rows.filter((r) => r.file === file);
    let img = images[file];
    if (!img) {
      try {
        img = await loadImage(`${SPRITE_DIR}/${file}`);
      } catch {
        for (const r of users) warn(r, `could not load ${SPRITE_DIR}/${file}`);
        onFile();
        return;
      }
    }
    const tooSmall = users.filter((r) => img.width < r.frames * r.frameW || img.height < r.frameH);
    for (const r of tooSmall) warn(r, `${file} is ${img.width} x ${img.height} px, smaller than ${r.frames} frames of ${r.frameW} x ${r.frameH}`);
    if (tooSmall.length < users.length) images[file] = img;
    onFile();
  }));
}

// The anchor's x in frame `frame` (frameAnchorX, else anchorX for every frame).
export function anchorXOf(sp, frame) {
  return sp.frameAnchorX?.[frame] ?? sp.anchorX;
}

// Which frame to show (0-based). moving: it is walking now. distance: px it has walked (a mover's
// frame follows it, `stride` px per full cycle, so the feet don't slide at any game speed; frame 1
// is held while it stands). time: s (a loop at `fps`, forward, or there and back with pingpong:
// 1-2-3-2, each frame lasting 1 / fps s). Otherwise frame 1.
export function spriteFrame(sp, { moving = false, distance = 0, time = 0 } = {}) {
  if (sp.stride) return moving ? Math.floor((distance / sp.stride) * sp.frames) % sp.frames : 0;
  if (sp.fps && sp.pingpong && sp.frames > 2) {
    const i = Math.floor(time * sp.fps) % (2 * sp.frames - 2);
    return i < sp.frames ? i : 2 * sp.frames - 2 - i;
  }
  if (sp.fps) return Math.floor(time * sp.fps) % sp.frames;
  return 0;
}

// ---------------------------------------------------------------------------
// Search spots (features) with a hand-drawn look: the features tab's sprite_<region> cell names the
// sprites for that region, one variant each. Drawing (render/entities.js), clicking (picking.js) and
// the editor all use the same look, so the ring, the click area and the picture always agree.
// ---------------------------------------------------------------------------

// Which variant a spot shows, from where the layout put it: the same layout always gives the same
// variants, and picking one takes nothing from the run's RNG.
function featureVariant(f) {
  const h = Math.imul(Math.round(f.x), 73856093) ^ Math.imul(Math.round(f.y), 19349663) ^ Math.imul(f.candidate ?? 0, 83492791);
  return (h >>> 0) % 9973;
}

// The hand-drawn look of feature f (a game or layout feature: type, x, y, candidate) in a region,
// or null (none named there, or its file did not load: drawn procedurally). The sprite's box is
// centred on the spot, so its anchor (bottom centre by default) is the ground point it stands on
// and its y-sort key. box: the picture's area (clickable, as is its oval: spotOval).
export function featureLook(f, region) {
  const ids = C.FEATURE_TYPES[f.type]?.sprites?.[region];
  if (!ids?.length) return null;
  const sp = spriteFor(ids[featureVariant(f) % ids.length]);
  if (!sp) return null;
  const w = sp.frameW * sp.scale;
  const h = sp.frameH * sp.scale;
  const left = f.x - w / 2;
  const top = f.y - h / 2;
  const base = { x: left + sp.anchorX * sp.scale, y: top + sp.anchorY * sp.scale };
  return { sp, base, box: { left, top, right: left + w, bottom: top + h } };
}

// The flat oval under search spot f in a region (the same for every spot, hand-drawn or
// procedural), centred on the ground point its drawing stands on: { x, y, rx, ry }. Its glow and
// (with the picture and the location footprint) its click area.
export function spotOval(f, region) {
  const { rx, ry } = C.SPOT_BASE_OVAL;
  const look = featureLook(f, region);
  const base = look ? look.base : { x: f.x, y: f.y + C.FEATURE_BASE_OFFSET[f.type] * C.SPOT_SCALE };
  return { x: base.x, y: base.y, rx, ry };
}

// Whether point p is on search spot f's oval.
export function onSpotOval(f, region, p) {
  const o = spotOval(f, region);
  return ((p.x - o.x) / o.rx) ** 2 + ((p.y - o.y) / o.ry) ** 2 <= 1;
}

// Whether point p is on a feature's look: in its picture's box.
export function onFeatureLook(look, p) {
  const { box } = look;
  return p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;
}

// ---------------------------------------------------------------------------
// Scenery (decoration) with a hand-drawn look: the decor tab's sprite_<region> cell names the sprites
// for a kind in that region, one variant each. A map object may name one of them (its `sprite`);
// otherwise its variant comes from where it stands, so it is the same in every run and in the map
// editor. Drawn at the sprite's own scale (an object's scale is left out, so the pixels stay crisp),
// mirrored when the object is flipped, its anchor on the object's base (its y-sort point).
// ---------------------------------------------------------------------------

function decorVariant(d) {
  const h = Math.imul(Math.round(d.x), 73856093) ^ Math.imul(Math.round(d.y), 19349663);
  return (h >>> 0) % 9973;
}

// The sprites a decoration kind can show in a region ([] when it is procedural there).
export const decorSprites = (kind, region) => C.DECOR_SPRITES?.[kind]?.[region] ?? [];

// The hand-drawn look of decoration object d ({ kind, x, y, flip, sprite }) in a region, or null
// (drawn procedurally): { sp, facing, footprint: { x, y, r } }, the footprint a circle round the
// drawing's visible pixels (for the rules that keep decoration off corridors and spots).
export function decorLook(d, region) {
  const ids = decorSprites(d.kind, region);
  if (!ids.length) return null;
  const sp = (d.sprite && spriteFor(d.sprite)) || spriteFor(ids[decorVariant(d) % ids.length]);
  if (!sp) return null;
  const facing = (d.flip ? -1 : 1) * sp.facing;
  const v = visibleBox(sp);
  const k = sp.scale;
  const cx = ((v.left + v.right + 1) / 2 - sp.anchorX) * k * (d.flip ? -1 : 1);
  const cy = ((v.top + v.bottom + 1) / 2 - sp.anchorY) * k;
  const r = (Math.max(v.right - v.left + 1, v.bottom - v.top + 1) / 2) * k;
  return { sp, facing, footprint: { x: d.x + cx, y: d.y + cy, r } };
}

// The box of a sprite's first frame that has visible pixels, in frame px (worked out once).
const boxes = new Map();
function visibleBox(sp) {
  if (!boxes.has(sp.file)) {
    const c = Object.assign(document.createElement('canvas'), { width: sp.frameW, height: sp.frameH });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(sp.img, 0, 0, sp.frameW, sp.frameH, 0, 0, sp.frameW, sp.frameH);
    const { data } = g.getImageData(0, 0, sp.frameW, sp.frameH);
    let left = sp.frameW, top = sp.frameH, right = -1, bottom = -1;
    for (let y = 0; y < sp.frameH; y++) {
      for (let x = 0; x < sp.frameW; x++) {
        if (data[(y * sp.frameW + x) * 4 + 3] === 0) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
      }
    }
    boxes.set(sp.file, right < 0 ? { left: 0, top: 0, right: sp.frameW - 1, bottom: sp.frameH - 1 } : { left, top, right, bottom });
  }
  return boxes.get(sp.file);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
