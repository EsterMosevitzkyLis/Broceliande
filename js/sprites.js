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

// Loads the image of every sprites tab row (raw rows, before applyData). A file that is missing or
// smaller than its frames is a warning (problems.warnings).
export async function loadSpriteImages(rows, problems) {
  const warn = (r, message) => problems.warnings.push({ tab: 'sprites', row: r._row ?? '', column: 'file', message: `${r.id}: ${message}, so it is drawn procedurally` });
  await Promise.all(rows.filter((r) => r.file).map(async (r) => {
    let img = images[r.file];
    if (!img) {
      try {
        img = await loadImage(`${SPRITE_DIR}/${r.file}`);
      } catch {
        warn(r, `could not load ${SPRITE_DIR}/${r.file}`);
        return;
      }
    }
    if (img.width < r.frames * r.frameW || img.height < r.frameH) {
      warn(r, `${r.file} is ${img.width} x ${img.height} px, smaller than ${r.frames} frames of ${r.frameW} x ${r.frameH}`);
      return;
    }
    images[r.file] = img;
  }));
}

// Which frame to show (0-based). moving: it is walking now. distance: px it has walked (a mover's
// frame follows it, `stride` px per full cycle, so the feet don't slide at any game speed; frame 1
// is held while it stands). time: s (a loop at `fps`). Otherwise frame 1.
export function spriteFrame(sp, { moving = false, distance = 0, time = 0 } = {}) {
  if (sp.stride) return moving ? Math.floor((distance / sp.stride) * sp.frames) % sp.frames : 0;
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
// and its y-sort key. ring: the highlight ellipse round its base; box: the area a click hits.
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
  const rx = w / 2 + FEATURE_RING_PAD;
  const ry = Math.max(h * 0.24, rx * 0.36);
  return { sp, base, box: { left, top, right: left + w, bottom: top + h }, ring: { x: base.x, y: base.y - ry * 0.75, rx, ry } };
}

const FEATURE_RING_PAD = 2; // px the ring reaches beyond the sprite's sides

// Whether point p is on a feature's look: in its picture's box or its ring.
export function onFeatureLook(look, p) {
  const { box, ring } = look;
  if (p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom) return true;
  return ((p.x - ring.x) / ring.rx) ** 2 + ((p.y - ring.y) / ring.ry) ** 2 <= 1;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
