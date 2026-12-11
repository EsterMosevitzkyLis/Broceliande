// The battle ground with hand-painted textures (js/groundTextures.js, the groundTextures tab): the
// ground tile over the whole stage, the two patch textures blended into it through seeded noise, and
// the lane texture over the corridors, fading into the ground at their edges. Every blend works on
// the textures' own pixel grid (1 art px = 1 world px): with transitionStyle dither, a pixel shows
// one texture or the other by an 8 x 8 Bayer pattern, so the art stays crisp; with smooth, they fade.
// The layers are worked out once per level (and lane shape) and pasted whole, with smoothing off.
// A part without a texture is drawn procedurally, as before (render/environment.js).

import * as C from '../config.js';
import { createRng } from '../rng.js';
import { corridorWidth } from '../levelSettings.js';
import { groundTexturesFor } from '../groundTextures.js';
import { drawFloor, drawStream, drawCorridors } from './environment.js';

const W = C.STAGE_WIDTH;
const H = C.STAGE_HEIGHT;
const GT = C.GROUND_TEXTURE;

// The floor, the streams and the corridors: textured where the data names textures, else procedural.
export function drawGroundBase(ctx, scene) {
  const layers = texturedLayers(scene);
  if (layers?.ground) paste(ctx, layers.ground);
  else drawFloor(ctx, scene);
  drawStream(ctx, scene); // M2f §4.2: under the corridors, which cross it as fords
  if (layers?.lane) paste(ctx, layers.lane);
  else drawCorridors(ctx, scene);
}

function paste(ctx, canvas) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, 0, 0, W, H);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Caches: by scene, then by what the layer is made from (the map editor builds a new scene on every
// change; the ground only changes with the level, the lanes with their shape). One of each is kept.
// ---------------------------------------------------------------------------

const byScene = new WeakMap();
let groundCache = { key: null, canvas: null };
let laneCache = { key: null, canvas: null };

function texturedLayers(scene) {
  if (byScene.has(scene)) return byScene.get(scene);
  const tex = groundTexturesFor(scene.levelId, scene.level.region);
  let layers = null;
  if (tex) {
    const settings = (names) => JSON.stringify(names.map((n) => (tex[n]?.img ? { ...tex[n], img: tex[n].img.src } : tex[n])));
    layers = {};
    if (tex.ground) {
      const key = scene.levelId + settings(['style', 'ground', 'patchA', 'patchB', 'patchScale', 'patchTransition', 'patchACoverage', 'patchBCoverage']) + scene.level.palette.floor;
      if (groundCache.key !== key) groundCache = { key, canvas: groundLayer(scene, tex) };
      layers.ground = groundCache.canvas;
    }
    if (tex.lane) {
      const shape = JSON.stringify([scene.lanes.map((l) => l.waypoints), corridorWidth(scene.level), scene.level.druidPos]);
      const key = scene.levelId + settings(['style', 'lane', 'laneFadeWidth', 'laneEdgeNoise']) + shape;
      if (laneCache.key !== key) laneCache = { key, canvas: laneLayer(scene, tex) };
      layers.lane = laneCache.canvas;
    }
  }
  byScene.set(scene, layers);
  return layers;
}

// ---------------------------------------------------------------------------
// The layers
// ---------------------------------------------------------------------------

// The ground tile everywhere (over the palette's floor colour where its opacity is below 1), then
// patchA and patchB where their noise fields put them.
function groundLayer(scene, tex) {
  const dither = tex.style === 'dither';
  const base = tilePixels(tex.ground);
  const floor = cssRgb(scene.level.palette.floor);
  const patches = ['patchA', 'patchB'].filter((p) => tex[p] && tex[`${p}Coverage`] > 0).map((p, i) => ({
    px: tilePixels(tex[p]), opacity: tex[p].opacity,
    mask: patchMask(seedOf(scene.levelId, i + 1), tex.patchScale, tex[`${p}Coverage`], tex.patchTransition),
  }));
  const img = new ImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4;
      const bayer = BAYER[((y & 7) << 3) | (x & 7)];
      let j = texel(base, x, y);
      let w = weight(tex.ground.opacity, dither, bayer);
      let r = floor[0] + (base.data[j] - floor[0]) * w;
      let g = floor[1] + (base.data[j + 1] - floor[1]) * w;
      let b = floor[2] + (base.data[j + 2] - floor[2]) * w;
      for (const p of patches) {
        w = weight(p.mask[i] * p.opacity, dither, bayer);
        if (w <= 0) continue;
        j = texel(p.px, x, y);
        r += (p.px.data[j] - r) * w;
        g += (p.px.data[j + 1] - g) * w;
        b += (p.px.data[j + 2] - b) * w;
      }
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
      d[o + 3] = 255;
    }
  }
  return toCanvas(img);
}

// The lane texture over the corridors and the Druid's clearing: full strength in the middle, fading
// out from laneFadeWidth px inside the edge to laneFadeWidth px past it, the edge wobbling by up to
// laneEdgeNoise px. The middle GT.laneCore of the corridor's width always stays at full strength.
// Built from the distance to the corridors' edge, so curves and joins have no seams.
function laneLayer(scene, tex) {
  const dither = tex.style === 'dither';
  const px = tilePixels(tex.lane);
  const half = corridorWidth(scene.level) / 2;
  const fade = tex.laneFadeWidth;
  const wobble = tex.laneEdgeNoise;
  const inner = Math.min(fade, Math.max(0, half * (1 - GT.laneCore) - wobble));
  const grid = corridorEdgeDistance(scene, half, fade + wobble + 1);
  if (wobble > 0) {
    const noise = normalised(noiseGrid(seedOf(scene.levelId, 9), GT.edgeNoiseScale, 2));
    for (let k = 0; k < grid.length; k++) if (grid[k] < FAR) grid[k] += noise[k] * wobble;
  }
  const edge = upsample(grid);
  const img = new ImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const e = edge[i];
      if (e >= fade) continue;
      const a = (1 - smoothstep(-inner, fade, e)) * tex.lane.opacity;
      const w = weight(a, dither, BAYER[((y & 7) << 3) | (x & 7)]);
      if (w <= 0) continue;
      const j = texel(px, x, y);
      const o = i * 4;
      d[o] = px.data[j];
      d[o + 1] = px.data[j + 1];
      d[o + 2] = px.data[j + 2];
      d[o + 3] = w * 255;
    }
  }
  return toCanvas(img);
}

// The distance to the nearest corridor edge at each field grid point, negative inside (FAR beyond
// reach px of any): the lanes' centrelines widened to half the corridor, and the Druid's clearing
// (the procedural corridors' ellipse, render/environment.js).
function corridorEdgeDistance(scene, half, reach) {
  const S = GT.fieldStep;
  const edge = new Float32Array(GW * GH).fill(FAR);
  const box = (x0, y0, x1, y1, f) => {
    const left = Math.max(0, Math.floor(x0 / S)), right = Math.min(GW - 1, Math.ceil(x1 / S));
    const top = Math.max(0, Math.floor(y0 / S)), bottom = Math.min(GH - 1, Math.ceil(y1 / S));
    for (let gy = top; gy <= bottom; gy++) {
      for (let gx = left; gx <= right; gx++) {
        const e = f(gx * S, gy * S);
        const k = gy * GW + gx;
        if (e < edge[k]) edge[k] = e;
      }
    }
  };
  const R = half + reach;
  const PIECE = 32; // px: long segments are split so each box stays small
  for (const lane of scene.lanes) {
    const pts = lane.path.points;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / PIECE));
      for (let s = 0; s < n; s++) {
        const p = { x: a.x + ((b.x - a.x) * s) / n, y: a.y + ((b.y - a.y) * s) / n };
        const q = { x: a.x + ((b.x - a.x) * (s + 1)) / n, y: a.y + ((b.y - a.y) * (s + 1)) / n };
        box(Math.min(p.x, q.x) - R, Math.min(p.y, q.y) - R, Math.max(p.x, q.x) + R, Math.max(p.y, q.y) + R, (x, y) => segmentDistance(x, y, p, q) - half);
      }
    }
  }
  const c = scene.level.druidPos;
  const rx = C.DECOR.clearingRadius * 0.8, ry = C.DECOR.clearingRadius * 0.65;
  box(c.x - rx - reach, c.y - ry - reach, c.x + rx + reach, c.y + ry + reach, (x, y) => {
    const dx = x - c.x, dy = y - c.y;
    const r = Math.hypot(dx / rx, dy / ry);
    return r > 0 ? Math.hypot(dx, dy) * (1 - 1 / r) : -ry; // along the ray from the centre
  });
  return edge;
}

function segmentDistance(x, y, p, q) {
  const vx = q.x - p.x, vy = q.y - p.y;
  const len2 = vx * vx + vy * vy;
  const t = len2 ? Math.max(0, Math.min(1, ((x - p.x) * vx + (y - p.y) * vy) / len2)) : 0;
  return Math.hypot(x - p.x - vx * t, y - p.y - vy * t);
}

// A patch's strength (0 to 1) at every pixel: where the noise field is above the level that leaves
// `coverage` of the stage above it, fading over `transition` px across that line (the distance to it
// is worked out from the field's slope, so the fade is about that wide everywhere).
function patchMask(seed, scale, coverage, transition) {
  const n = noiseGrid(seed, scale, GT.octaves);
  const sample = Array.from(n).sort((a, b) => a - b);
  const level = sample[Math.min(sample.length - 1, Math.floor((1 - coverage) * sample.length))];
  const mask = new Float32Array(GW * GH);
  const h = transition / 2;
  const S = GT.fieldStep;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const k = y * GW + x;
      const gx = (n[y * GW + Math.min(GW - 1, x + 1)] - n[y * GW + Math.max(0, x - 1)]) / (2 * S);
      const gy = (n[Math.min(GH - 1, y + 1) * GW + x] - n[Math.max(0, y - 1) * GW + x]) / (2 * S);
      const dist = (n[k] - level) / Math.max(Math.hypot(gx, gy), 1e-6); // px to the line, + inside
      mask[k] = smoothstep(-h, h, dist);
    }
  }
  return upsample(mask);
}

// ---------------------------------------------------------------------------
// Seeded noise (rng.js): smooth value noise in several octaves (about 0 to 1), worked out on the
// field grid. Seeded from the level, so a level always looks the same and nothing is taken from the
// run's RNG. The smooth fields (noise, patch masks, the distance to the corridors' edge) are worked
// out on a grid every GT.fieldStep px and filled in between for each stage pixel (upsample), which
// keeps building a level's ground quick.
// ---------------------------------------------------------------------------

function seedOf(levelId, layer) {
  let h = 2166136261;
  for (const ch of levelId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h ^ Math.imul(layer, 0x9e3779b1)) >>> 0;
}

function valueNoise(seed) {
  const rng = createRng(seed);
  const values = Float32Array.from({ length: 256 }, () => rng.next());
  const perm = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = rng.int(0, i);
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const at = (i, j) => values[perm[(perm[i & 255] + j) & 255]];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = ease(x - xi), v = ease(y - yi);
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
    const bottom = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
    return top + (bottom - top) * v;
  };
}

const GW = Math.ceil(W / GT.fieldStep) + 2;
const GH = Math.ceil(H / GT.fieldStep) + 2;
const FAR = 1e4; // px: a grid point beyond the corridors' reach

function noiseGrid(seed, scale, octaves) {
  const noise = valueNoise(seed);
  const S = GT.fieldStep;
  const grid = new Float32Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      let sum = 0, amp = 1, total = 0, f = 1 / scale;
      for (let o = 0; o < octaves; o++) {
        sum += amp * noise(gx * S * f + o * 17.31, gy * S * f + o * 9.73);
        total += amp;
        amp /= 2;
        f *= 2;
      }
      grid[gy * GW + gx] = sum / total;
    }
  }
  return grid;
}

// A grid's values at every stage pixel, filled in between its points.
function upsample(grid) {
  const S = GT.fieldStep;
  const field = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const gy = Math.floor(y / S), v = (y % S) / S;
    for (let x = 0; x < W; x++) {
      const gx = Math.floor(x / S), u = (x % S) / S;
      const k = gy * GW + gx;
      const top = grid[k] + (grid[k + 1] - grid[k]) * u;
      const bottom = grid[k + GW] + (grid[k + GW + 1] - grid[k + GW]) * u;
      field[y * W + x] = top + (bottom - top) * v;
    }
  }
  return field;
}

// The values stretched to -1 to 1.
function normalised(field) {
  let lo = Infinity, hi = -Infinity;
  for (const v of field) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const k = hi > lo ? 2 / (hi - lo) : 0;
  for (let i = 0; i < field.length; i++) field[i] = (field[i] - lo) * k - 1;
  return field;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// The 8 x 8 Bayer matrix as thresholds between 0 and 1.
const BAYER = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    const next = Array.from({ length: n * 2 }, () => new Array(n * 2));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    }
    m = next;
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

// How much of the upper texture a pixel shows for strength a: all or nothing by the Bayer pattern
// (dither), or a itself (smooth).
const weight = (a, dither, bayer) => (dither ? (a > bayer ? 1 : 0) : a);

const ease = (t) => t * t * (3 - 2 * t);

function smoothstep(lo, hi, v) {
  if (hi <= lo) return v < lo ? 0 : 1;
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// A layer's tile as pixels ({ w, h, data }), its tint multiplied in. Kept per image and tint.
const tiles = new Map();
function tilePixels(layer) {
  const key = `${layer.img.src}|${layer.tint}`;
  if (!tiles.has(key)) {
    const { naturalWidth: w, naturalHeight: h } = layer.img;
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(layer.img, 0, 0);
    const data = g.getImageData(0, 0, w, h).data;
    if (layer.tint) {
      const t = cssRgb(layer.tint);
      for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) data[i + k] = (data[i + k] * t[k]) / 255;
    }
    tiles.set(key, { w, h, data });
  }
  return tiles.get(key);
}

const texel = (t, x, y) => ((y % t.h) * t.w + (x % t.w)) * 4;

let colourCanvas = null;
function cssRgb(colour) {
  colourCanvas ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
  const g = colourCanvas.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, 1, 1);
  g.fillStyle = colour;
  g.fillRect(0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

function toCanvas(img) {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  c.getContext('2d').putImageData(img, 0, 0);
  return c;
}
