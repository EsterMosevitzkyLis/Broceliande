// The error screen (H4): instead of a blank page or a silent freeze. At start-up (a data file that
// won't load or parse, a fatal start-up check, the game failing to start) and during play (any
// uncaught error or unhandled promise rejection). A short plain message, Reload, Details folded by
// default (the version, what failed, the error text; the full stack while CRASH_FULL_STACK is on),
// Copy details, and a line asking players to paste them on the itch page.
// Once it has shown, nothing is saved any more (js/save.js asks hasCrashed()), so a broken state
// can never overwrite the last good autosave, and the game loop stops (main.js).
// This module imports nothing from the game, so it works whatever failed.

// The message: at start-up; on the title or menu (no run in play); during a run. The saved run is
// mentioned only when one exists (ctx.hasSave).
function messageFor(ctx) {
  if (phase === 'start') return "Broceliande couldn't start. Reloading usually fixes it.";
  if (ctx.state === 'START') return `Something went wrong. Reload to try again.${ctx.hasSave ? ' Your saved run is safe: Continue picks it up.' : ''}`;
  return ctx.hasSave
    ? 'Something went wrong. Your run was saved when you last reached the map. Reload, then Continue to pick up from there.'
    : 'Something went wrong. Reload to try again.';
}

let crashed = false;
let phase = 'start';            // 'start' until the game is running (boot.js), then 'play'
let context = () => ({});       // { version, itchUrl, fullStack, state, hasSave }: what the game knows now (main.js)

export const hasCrashed = () => crashed;

// Called once as the screen shows (js/save.js: a crash mid-stage isn't a flight).
const crashListeners = [];
export function onCrash(f) {
  crashListeners.push(f);
}

// boot.js: the game is running; later errors are play errors.
export function setCrashPhase(p) {
  phase = p;
}

// Who knows the version, the itch page and the game state now (boot.js, then main.js).
export function setCrashContext(f) {
  context = f;
}

// Uncaught errors and unhandled rejections, from the very start: installed as this module loads,
// and boot.js imports it before anything else, so even a module failing to load is caught.
let installed = false;
export function installCrashHandlers() {
  if (installed) return;
  installed = true;
  window.addEventListener('error', (e) => {
    if (!e.error && e.message === 'Script error.') return; // another origin's script (an extension): nothing to show
    showCrash({ error: e.error ?? new Error(e.message), where: e.filename ? `${e.filename}:${e.lineno}` : '' });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    showCrash({ error: r instanceof Error ? r : new Error(String(r)), where: 'an unhandled promise rejection' });
  });
}

// Shows the screen (once: the first failure is the one that matters). failed: lines naming what
// failed (start-up problems), error: an Error, where: where it was thrown.
export function showCrash({ failed = [], error = null, where = '' } = {}) {
  if (crashed) return;
  crashed = true;
  for (const f of crashListeners) {
    try {
      f();
    } catch {
      // the screen matters more
    }
  }
  let ctx = {};
  try {
    ctx = context() ?? {};
  } catch {
    ctx = {};
  }
  const screen = document.getElementById('crash-screen');
  if (!screen) return;
  screen.querySelector('#crash-message').textContent = messageFor(ctx);
  const details = detailsText({ ctx, failed, error, where });
  screen.querySelector('#crash-details-text').textContent = details;
  const itch = screen.querySelector('#crash-itch');
  const link = screen.querySelector('#crash-itch-link');
  link.hidden = !ctx.itchUrl;
  if (ctx.itchUrl) link.href = ctx.itchUrl;
  itch.firstChild.textContent = ctx.itchUrl ? 'If it keeps happening, copy the details and paste them in a comment on ' : 'If it keeps happening, copy the details and paste them in a comment on the itch page';
  screen.querySelector('#btn-crash-reload').onclick = () => location.reload();
  screen.querySelector('#btn-crash-copy').onclick = () => copyDetails(screen, details);
  for (const id of ['loading-screen', 'data-warnings']) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }
  screen.hidden = false;
}

function detailsText({ ctx, failed, error, where }) {
  const lines = [
    `Broceliande ${ctx.version ?? '(version unknown)'}`,
    `When: ${phase === 'start' ? 'starting up' : ctx.state === 'START' ? 'on the title or menu' : `during play${ctx.state ? ` (${ctx.state})` : ''}`}`,
  ];
  if (failed.length) lines.push('What failed:', ...failed.map((f) => `  ${f}`));
  if (error) {
    lines.push(`Error: ${error.message || String(error)}`);
    if (where) lines.push(`Where: ${where}`);
    const stack = String(error.stack ?? '').split('\n').filter((l) => l.trim().startsWith('at ') || l.includes('@'));
    if (stack.length) lines.push(...(ctx.fullStack === false ? stack.slice(0, 1) : stack).map((l) => `  ${l.trim()}`));
  }
  lines.push(`Browser: ${navigator.userAgent}`);
  return lines.join('\n');
}

// The clipboard, or else the text selected for copying by hand (the browser may refuse both).
async function copyDetails(screen, text) {
  const status = screen.querySelector('#crash-copy-status');
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied.';
    return;
  } catch {
    // the browser refused (no permission, not a secure page): try the old way below
  }
  const box = screen.querySelector('details');
  box.open = true;
  const pre = screen.querySelector('#crash-details-text');
  const range = document.createRange();
  range.selectNodeContents(pre);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  status.textContent = ok ? 'Copied.' : 'Your browser didn\'t allow copying. The details are selected: copy them with Ctrl+C.';
}

installCrashHandlers();
