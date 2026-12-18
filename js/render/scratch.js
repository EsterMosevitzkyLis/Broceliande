// Scratch canvases for drawings that are made off-screen and then pasted (a Grim's outline, a risen
// enemy's torn look, a tinted enemy or turret). Each one drawn in a frame gets its own canvas from a
// pool, never one already pasted this frame: redrawing a canvas the screen still has to paste makes
// the browser copy or wait for it, which with many enemies brings the frame rate right down. The
// renderer starts each frame with newScratchFrame(); the canvases are kept and reused next frame.

import { pixelRatio } from './resolution.js';

const POOL_CAP = 64; // canvases kept per size; beyond that a frame reuses them in turn
const pools = new Map(); // `${w}x${h}` (device px) → { canvases, used }

export function newScratchFrame() {
  for (const pool of pools.values()) pool.used = 0;
}

// A cleared w x h device-px canvas, its context's transform reset.
export function scratchCanvas(w, h) {
  const key = `${w}x${h}`;
  if (!pools.has(key)) pools.set(key, { canvases: [], used: 0 });
  const pool = pools.get(key);
  const i = pool.used++ % POOL_CAP;
  if (!pool.canvases[i]) pool.canvases[i] = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = pool.canvases[i];
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.filter = 'none';
  g.clearRect(0, 0, w, h);
  return c;
}

// Draws draw(g) (in world px) through a scratch canvas covering the world box { x, y, w, h }, copies
// that through the canvas filter into a second one and pastes the result: the filter works on that
// one copy, not on every shape of the drawing (slow per shape), and never on the battlefield canvas
// itself (where even one filtered paste costs a pass over the whole screen on a slower machine).
// Whatever falls outside the box is cut off.
export function drawFiltered(ctx, filter, box, draw) {
  const k = pixelRatio();
  const left = Math.floor(box.x * k) / k;
  const top = Math.floor(box.y * k) / k;
  const dw = Math.ceil((box.x + box.w - left) * k);
  const dh = Math.ceil((box.y + box.h - top) * k);
  const c = scratchCanvas(dw, dh);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, -left * k, -top * k);
  draw(g);
  const f = scratchCanvas(dw, dh);
  const fg = f.getContext('2d');
  fg.filter = filter;
  fg.drawImage(c, 0, 0);
  ctx.drawImage(f, left, top, dw / k, dh / k);
}
