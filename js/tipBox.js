// The tutorial tip box (G4): a compact box in the dialogue style, in a corner of the field below the
// HUD strip (js/tips.js picks the corner away from what the tip is about). The speaker's portrait
// and name, the line in their voice (a telepathic speaker's, Reeva's, italic and paler, as in
// dialogues) and the hint below it in plain, smaller text. Got it, Enter or a click on the box
// closes it. It takes only its own clicks; the rest of the field stays live (in Combat the game is
// paused while it shows, main.js). UI only.
// G7: a thought (a tips row with style thought: the Druid speaking to himself) has no portrait or
// name: a soft, see-through cloud (an SVG of overlapping circles behind the text, TIP_THOUGHT_*
// globals) with the line in italics, and on the battlefield two or three small circles trailing
// from it toward the Druid (follow, each frame). The hint stays as in a spoken tip. Reduced motion:
// the cloud doesn't float or fade in.

import * as C from './config.js';
import { CHARACTERS } from './narrative.js';
import { drawDialoguePortrait } from './render/dialoguePortraits.js';
import { reducedMotion } from './render/motion.js';

const SVG = 'http://www.w3.org/2000/svg';
const CLOUD_R = 24;                  // px, the radius of the cloud's edge puffs (and the inset of its body)
const CLOUD_EDGE = 2.5;              // px of edge colour showing round each puff
const TRAIL = [{ at: 16, r: 11 }, { at: 42, r: 7.5 }, { at: 63, r: 4.5 }]; // px from the cloud's edge toward the Druid, and radius

const RESOLUTION = 2; // portrait canvas pixels per stage px, so it stays sharp when the stage scales
// The tip shows the dialogue portrait's head and shoulders: this part of its DIALOGUE_PORTRAIT_W x
// _H frame (dialogue px), scaled into TIP_PORTRAIT_W x _H.
const CROP = { x: 40, y: 20, w: 300, h: 380 };

// canTakeKeys(): Enter closes the tip only when nothing over it (the pause menu) takes the keys.
export function createTipBox({ canTakeKeys }) {
  const root = document.getElementById('tip');
  const canvas = document.getElementById('tip-portrait');
  const name = document.getElementById('tip-name');
  const line = document.getElementById('tip-line');
  const hint = document.getElementById('tip-hint');
  const cloud = document.getElementById('tip-cloud');
  const trail = document.getElementById('tip-trail');
  const dots = [...trail.children];
  canvas.width = C.TIP_PORTRAIT_W * RESOLUTION;
  canvas.height = C.TIP_PORTRAIT_H * RESOLUTION;
  canvas.style.width = `${C.TIP_PORTRAIT_W}px`;
  canvas.style.height = `${C.TIP_PORTRAIT_H}px`;
  const full = document.createElement('canvas'); // the whole dialogue portrait, cropped from
  full.width = C.DIALOGUE_PORTRAIT_W;
  full.height = C.DIALOGUE_PORTRAIT_H;
  const closeListeners = [];
  let open = false;
  let thought = false;

  // anchor: the Druid's position on the battlefield (a thought's trail points at it), or null.
  function show(tip, corner, anchor = null) {
    const character = CHARACTERS[tip.speaker];
    thought = tip.style === 'thought';
    if (!thought) {
      drawDialoguePortrait(full.getContext('2d'), tip.speaker, C.DIALOGUE_PORTRAIT_W, C.DIALOGUE_PORTRAIT_H);
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(full, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, canvas.width, canvas.height);
    }
    name.textContent = character?.name ?? tip.speaker ?? '';
    line.textContent = tip.line;
    line.classList.toggle('telepathic', !thought && character?.telepathic === true);
    hint.textContent = tip.hint;
    hint.hidden = !tip.hint;
    root.classList.toggle('thought', thought);
    root.classList.toggle('still', reducedMotion());
    root.style.setProperty('--thought-text', C.TIP_THOUGHT_TEXT);
    root.style.setProperty('--thought-edge', C.TIP_THOUGHT_EDGE);
    root.style.setProperty('--thought-trail-opacity', String(C.TIP_THOUGHT_TRAIL_OPACITY));
    root.dataset.corner = corner;
    root.hidden = false;
    open = true;
    if (thought) drawCloud();
    else cloud.replaceChildren();
    follow(anchor);
  }

  // The cloud behind a thought: puffs round the edge of a rounded body, the edge colour showing just
  // outside them; all in one group, so the overlaps stay one even, see-through colour.
  function drawCloud() {
    const w = root.offsetWidth;
    const h = root.offsetHeight;
    cloud.setAttribute('width', w);
    cloud.setAttribute('height', h);
    cloud.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const R = CLOUD_R;
    const puffs = [];
    const side = (x1, y1, x2, y2) => {
      const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / (R * 1.25)));
      for (let i = 0; i < n; i++) puffs.push({ x: x1 + ((x2 - x1) * i) / n, y: y1 + ((y2 - y1) * i) / n });
    };
    side(R, R, w - R, R);
    side(w - R, R, w - R, h - R);
    side(w - R, h - R, R, h - R);
    side(R, h - R, R, R);
    const radius = (i) => R * (0.86 + 0.14 * (((i * 7) % 5) / 4)); // a little uneven, the same every time
    const el = (tag, attrs) => {
      const e = document.createElementNS(SVG, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      return e;
    };
    const group = el('g', { opacity: C.TIP_THOUGHT_OPACITY });
    puffs.forEach((p, i) => group.append(el('circle', { cx: p.x, cy: p.y, r: radius(i) + CLOUD_EDGE, fill: C.TIP_THOUGHT_EDGE })));
    puffs.forEach((p, i) => group.append(el('circle', { cx: p.x, cy: p.y, r: radius(i), fill: C.TIP_THOUGHT_FILL })));
    group.append(el('rect', { x: R, y: R, width: Math.max(0, w - 2 * R), height: Math.max(0, h - 2 * R), fill: C.TIP_THOUGHT_FILL }));
    cloud.replaceChildren(group);
  }

  // The trail of a thought: from the cloud's edge toward p (stage px), shorter if he stands close;
  // none for a spoken tip, off the battlefield (p null), or when he is under the cloud.
  function follow(p) {
    const shown = open && thought && !!p;
    trail.hidden = !shown;
    if (!shown) return;
    const w = root.offsetWidth;
    const h = root.offsetHeight;
    const cx = root.offsetLeft + w / 2;
    const cy = root.offsetTop + h / 2;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const k = Math.min(Math.abs(dx) > 0 ? (w / 2) / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? (h / 2) / Math.abs(dy) : Infinity);
    if (!(k < 1)) {
      trail.hidden = true; // he is under the cloud
      return;
    }
    const len = Math.hypot(dx, dy);
    const room = len * (1 - k) * 0.8; // px from the cloud's edge to him, the last circle well short of him
    const ex = w / 2 + dx * k;
    const ey = h / 2 + dy * k;
    TRAIL.forEach((d, i) => {
      const at = Math.min(d.at, room * ((i + 1) / TRAIL.length));
      const s = dots[i].style;
      s.left = `${ex + (dx / len) * at - d.r}px`;
      s.top = `${ey + (dy / len) * at - d.r}px`;
      s.width = s.height = `${d.r * 2}px`;
    });
  }

  function hide() {
    root.hidden = true;
    open = false;
  }

  function dismiss() {
    if (!open) return;
    hide();
    for (const f of closeListeners) f();
  }

  // Any click on the box (Got it included) closes it, and doesn't reach the field under it.
  root.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    if (e.button === 0) dismiss();
  });
  window.addEventListener('keydown', (e) => {
    if (!open || e.key !== 'Enter' || !canTakeKeys()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    dismiss();
  }, true);

  return {
    open: show,
    close: hide,
    follow,
    onClose: (f) => closeListeners.push(f),
  };
}
