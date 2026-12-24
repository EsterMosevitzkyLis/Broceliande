// Hand-painted ground textures (the groundTextures tab): seamless tiles in assets/textures/, drawn
// 1:1 with world px. A region's row names its ground, two patch textures and the lane texture, with
// the settings that blend them (render/groundTextures.js), and the mire's body (render/environment.js
// drawMire); a level's own row overrides its region's
// cells. Images load at start-up (boot.js, the editor's boot.js); a missing file is only a warning,
// and that part of the ground stays procedural.

import * as C from './config.js';

const TEXTURE_DIR = 'assets/textures';
const LAYERS = ['ground', 'patchA', 'patchB', 'lane', 'mire'];

const images = {}; // file → its loaded image

// Every file the tab names (raw rows): file → the first row and layer naming it.
function textureFiles(rows) {
  const files = new Map();
  for (const r of rows) for (const layer of LAYERS) if (r[layer] && !files.has(r[layer])) files.set(r[layer], { r, layer });
  return files;
}
export const groundTextureFiles = (rows) => [...textureFiles(rows).keys()];

// Loads every file the tab names (raw rows, before applyData). onFile: called as each one is done
// (the loading screen's progress, H3).
export async function loadGroundTextures(rows, problems, onFile = () => {}) {
  await Promise.all([...textureFiles(rows)].map(async ([file, { r, layer }]) => {
    try {
      images[file] = await loadImage(`${TEXTURE_DIR}/${file}`);
    } catch {
      problems.warnings.push({ tab: 'groundTextures', row: r._row ?? '', column: layer, message: `${r.id}: could not load ${TEXTURE_DIR}/${file}, so that part of the ground is drawn procedurally` });
    }
    onFile();
  }));
}

// The ground textures of a level: { style, ground, patchA, patchB, lane, patchScale, patchTransition,
// laneFadeWidth, laneEdgeNoise }, each layer { img, tint, opacity } or null (blank or not loaded).
// Without a ground texture the patches are dropped (they are blended into it). null: nothing
// textured, the procedural ground as before.
export function groundTexturesFor(levelId, region) {
  const s = { ...C.GROUND_TEXTURES?.[region], ...C.GROUND_TEXTURES?.[levelId] };
  const layer = (name) => {
    const img = s[name] && images[s[name]];
    return img ? { img, tint: s[`${name}Tint`] ?? null, opacity: s[`${name}Opacity`] ?? 1 } : null;
  };
  const ground = layer('ground');
  const t = {
    style: s.transitionStyle, ground, patchA: ground && layer('patchA'), patchB: ground && layer('patchB'), lane: layer('lane'),
    patchScale: s.patchScale, patchTransition: s.patchTransition, patchACoverage: s.patchACoverage, patchBCoverage: s.patchBCoverage,
    laneFadeWidth: s.laneFadeWidth, laneEdgeNoise: s.laneEdgeNoise,
  };
  return ground || t.lane ? t : null;
}

// The mire's texture in a level: { img, tint, opacity }, or null (blank or not loaded: drawn).
export function mireTextureFor(levelId, region) {
  const s = { ...C.GROUND_TEXTURES?.[region], ...C.GROUND_TEXTURES?.[levelId] };
  const img = s.mire && images[s.mire];
  return img ? { img, tint: s.mireTint ?? null, opacity: s.mireOpacity ?? 1 } : null;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
