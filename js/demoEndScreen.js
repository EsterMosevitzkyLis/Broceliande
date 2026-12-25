// H7: the end-of-demo screen, over the dimmed map of the last region, after its boss's Victory and
// closing line: a thank-you, what comes next, the run summary, and Leave feedback / Copy my run
// summary / Back to the menu. Its texts are globals rows (DEMO_END_*). UI only: what Back to the
// menu does is main.js's, through onMenu.

import * as C from './config.js';
import { GameState } from './states.js';
import { runStats } from './run.js';

// callbacks: { onMenu() }
export function createDemoEndScreen(callbacks) {
  const root = document.getElementById('demo-end');
  const title = document.getElementById('demo-end-title');
  const text = document.getElementById('demo-end-text');
  const next = document.getElementById('demo-end-next');
  const feedback = document.getElementById('demo-end-feedback');
  const summary = document.getElementById('demo-end-summary');
  const itch = document.getElementById('btn-demo-itch');
  const copy = document.getElementById('btn-demo-copy');
  const status = document.getElementById('demo-end-copy-status');
  const menu = document.getElementById('btn-demo-menu');

  let shownFor = null; // the run the screen was filled for

  itch.addEventListener('click', () => { if (C.ITCH_URL) window.open(C.ITCH_URL, '_blank', 'noopener'); });
  copy.addEventListener('click', () => copySummary(summary, status));
  menu.addEventListener('click', () => callbacks.onMenu());

  function update(game) {
    const shown = game.state === GameState.DEMO_END;
    root.hidden = !shown;
    if (!shown) {
      shownFor = null;
      return;
    }
    if (shownFor === game.run) return;
    shownFor = game.run;
    title.textContent = C.DEMO_END_TITLE;
    text.textContent = C.DEMO_END_TEXT;
    next.textContent = C.DEMO_END_NEXT;
    feedback.textContent = C.DEMO_END_FEEDBACK;
    itch.hidden = !C.ITCH_URL;
    status.textContent = '';
    summary.textContent = summaryLines(game.run).join('\n');
  }

  return { update };
}

// The run summary, as shown and as copied: the version, then one line per tally.
function summaryLines(run) {
  const s = runStats(run);
  return [
    `Broceliande ${C.GAME_VERSION}`,
    `Time played: ${formatPlayTime(s.playTime)}`,
    `Stages won: ${s.stagesWon}`,
    `Deaths: ${run.deaths}`,
    `Enemies defeated: ${s.enemiesDefeated}`,
    `Bosses beaten: ${s.bossesBeaten}`,
    `Items found or crafted: ${s.itemsGained}`,
  ];
}

function formatPlayTime(seconds) {
  const min = Math.floor(seconds / 60);
  const h = Math.floor(min / 60);
  return h > 0 ? `${h} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`;
}

// The clipboard, or else the old way, or else the summary selected for copying by hand (the browser
// may refuse all of them), as on the error screen (crash.js).
async function copySummary(summary, status) {
  try {
    await navigator.clipboard.writeText(summary.textContent);
    status.textContent = 'Copied.';
    return;
  } catch {
    // the browser refused (no permission, not a secure page, inside the itch frame): try the old way
  }
  const range = document.createRange();
  range.selectNodeContents(summary);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  status.textContent = ok ? 'Copied.' : 'Your browser didn\'t allow copying. The summary is selected: copy it with Ctrl+C.';
}
