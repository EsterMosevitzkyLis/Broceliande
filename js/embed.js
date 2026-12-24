// Playing inside a page (H6: the itch.io iframe). While the game has focus, the keys that would
// scroll the page around it or move focus out of the game (Space, Tab, the arrows, Page Up / Down,
// Home, End) have their default prevented; the game's own handlers still get them. Except in a
// text field, a list or a slider (the debug panel's inputs, the Settings sliders), where they keep
// their usual job. Also tracks whether the game has focus: main.js shows "Click to continue" and
// pauses play while it doesn't, until the player clicks back. UI only; imports nothing from the game.

const PAGE_KEYS = new Set([' ', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

function keepsKeys(el) {
  if (!el) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  return el.tagName === 'INPUT' && el.type !== 'button' && el.type !== 'checkbox';
}

let focused = document.hasFocus();

// Installed once, as boot.js starts (capture, so it runs before any other key handler).
export function initEmbed() {
  window.addEventListener('keydown', (e) => {
    if (PAGE_KEYS.has(e.key) && !keepsKeys(e.target)) e.preventDefault();
  }, true);
  window.addEventListener('focus', () => { focused = true; });
  window.addEventListener('blur', () => { focused = false; });
  // A click inside the game always means it has focus (some browsers send no focus event to a frame).
  window.addEventListener('pointerdown', () => { focused = true; }, true);
}

// Whether the game has the keyboard focus (false when the player has clicked elsewhere on the page).
export function gameHasFocus() {
  return focused;
}

// A touch device or a small screen: the title says the game is made for desktop (it still runs).
export function isSmallOrTouch() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(any-pointer: fine)').matches;
  return !!coarse || Math.min(screen.width, screen.height) < 600 || Math.max(screen.width, screen.height) < 900;
}
