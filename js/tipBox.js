// The tutorial tip box (G4): a compact box in the dialogue style, in a corner of the field below the
// HUD strip (js/tips.js picks the corner away from what the tip is about). The speaker's portrait
// and name, the line in their voice (a telepathic speaker's, Reeva's, italic and paler, as in
// dialogues) and the hint below it in plain, smaller text. Got it, Enter or a click on the box
// closes it. It takes only its own clicks; the rest of the field stays live (in Combat the game is
// paused while it shows, main.js). UI only.

import * as C from './config.js';
import { CHARACTERS } from './narrative.js';
import { drawDialoguePortrait } from './render/dialoguePortraits.js';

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
  canvas.width = C.TIP_PORTRAIT_W * RESOLUTION;
  canvas.height = C.TIP_PORTRAIT_H * RESOLUTION;
  canvas.style.width = `${C.TIP_PORTRAIT_W}px`;
  canvas.style.height = `${C.TIP_PORTRAIT_H}px`;
  const full = document.createElement('canvas'); // the whole dialogue portrait, cropped from
  full.width = C.DIALOGUE_PORTRAIT_W;
  full.height = C.DIALOGUE_PORTRAIT_H;
  const closeListeners = [];
  let open = false;

  function show(tip, corner) {
    const character = CHARACTERS[tip.speaker];
    drawDialoguePortrait(full.getContext('2d'), tip.speaker, C.DIALOGUE_PORTRAIT_W, C.DIALOGUE_PORTRAIT_H);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, canvas.width, canvas.height);
    name.textContent = character?.name ?? tip.speaker ?? '';
    line.textContent = tip.line;
    line.classList.toggle('telepathic', character?.telepathic === true);
    hint.textContent = tip.hint;
    hint.hidden = !tip.hint;
    root.dataset.corner = corner;
    root.hidden = false;
    open = true;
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
    onClose: (f) => closeListeners.push(f),
  };
}
