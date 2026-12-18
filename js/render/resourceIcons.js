// Resource icons on the canvas (drops, floaters, swept items): each icon's SVG (icons.js) is
// rasterized once into a bitmap, at the canvas's pixel ratio, and that bitmap is what gets drawn.
// Drawing the SVG image itself rasterizes it again on every draw, which with a field full of drops
// costs as much as the rest of the frame on a slower machine.

import * as C from '../config.js';
import { resourceIconImage } from '../icons.js';
import { pixelRatio } from './resolution.js';

const bitmaps = new Map(); // `${resource}@${ratio}` → { icon, dark }

// The largest an icon is drawn on the battlefield (world px): a big merged drop squashing on
// landing, or a floater's icon.
function largestSize() {
  return Math.max(C.FLOATER_ICON_SIZE, C.RESOURCE_ICON_SIZE * C.DROP_ICON_SCALE * C.DROP_VALUE_SCALE_MAX * 1.2);
}

// { icon, dark } for the resource: its icon as a bitmap, and the same silhouette in black (a
// sinking drop darkens by laying it over the icon), or null while the SVG is still loading.
export function resourceBitmaps(resource) {
  const k = pixelRatio();
  const key = `${resource}@${k}`;
  if (bitmaps.has(key)) return bitmaps.get(key);
  const img = resourceIconImage(resource);
  if (!img.complete) return null;
  const px = Math.ceil(largestSize() * k);
  const icon = Object.assign(document.createElement('canvas'), { width: px, height: px });
  icon.getContext('2d').drawImage(img, 0, 0, px, px);
  const dark = Object.assign(document.createElement('canvas'), { width: px, height: px });
  const g = dark.getContext('2d');
  g.drawImage(icon, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, px, px);
  const out = { icon, dark };
  bitmaps.set(key, out);
  return out;
}

// The resource's icon as a bitmap, or null while it is still loading.
export function resourceBitmap(resource) {
  return resourceBitmaps(resource)?.icon ?? null;
}
