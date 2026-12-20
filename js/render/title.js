// The title screen's backdrop (the START state; js/frontEnd.js puts the title and menu over it):
// the art tab's titleArt painting, or until it exists the first region's map background, dimmed
// (its lettered name is HTML, frontEnd.js). Visual only.

import * as C from '../config.js';
import { artSprite } from '../sprites.js';
import { drawSpriteImage } from './sprites.js';
import { drawMapBackground } from './map.js';
import { generateMap } from '../mapGen.js';

let backdropMap = null; // a map of the first region, only for its background (its shapes keep clear of its nodes)

// t: s (real time), for the backdrop's drifting ash and embers.
export function drawTitleScreen(ctx, t) {
  const art = artSprite('titleArt');
  if (art) {
    drawSpriteImage(ctx, art.sp, 0, 0, art.tint);
    return;
  }
  backdropMap ??= generateMap(C.TITLE_BACKDROP_SEED, C.REGION_ORDER[0]);
  drawMapBackground(ctx, backdropMap, t);
  ctx.fillStyle = `rgba(0, 0, 0, ${C.TITLE_DIM})`;
  ctx.fillRect(0, 0, C.STAGE_WIDTH, C.STAGE_HEIGHT);
}

// Whether the title art exists (then its painting carries the name, not the HTML lettering).
export function hasTitleArt() {
  return !!artSprite('titleArt');
}
