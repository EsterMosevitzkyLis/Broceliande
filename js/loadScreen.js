// The loading screen (H3): "Broceliande", a bar and a line ("Loading art... 34 / 120"), in the game's
// look, while boot.js loads the data and the art and prepares the sprites; and the same screen with
// "Preparing the stage..." while a stage's hand-painted ground is built (main.js). Its content only
// appears once loading has taken SHOW_AFTER s, so a quick start goes straight on without a flash
// (the screen's plain dark background is all that shows until then). Imports nothing from the game.

const SHOW_AFTER = 0.5;   // s of loading before the title, bar and line appear
const PAINT_EVERY = 40;   // ms of preparation work between two chances for the screen to paint

const root = document.getElementById('loading-screen');
const label = root.querySelector('.load-label');
const bar = root.querySelector('.load-bar');
const fill = root.querySelector('.load-fill');

let phase = { text: '', total: 0, done: 0 };
let showTimer = setTimeout(() => root.classList.add('shown'), SHOW_AFTER * 1000);

function draw() {
  const counted = phase.total > 0;
  label.textContent = counted ? `${phase.text} ${phase.done} / ${phase.total}` : phase.text;
  bar.hidden = !counted;
  if (counted) fill.style.width = `${(100 * phase.done) / phase.total}%`;
}

// A new step: its line, and how many things it counts (0: no count, no bar).
export function loadPhase(text, total = 0) {
  phase = { text, total, done: 0 };
  fill.style.transition = 'none'; // a new step's bar starts empty at once, not sliding back from full
  draw();
  void fill.offsetWidth;
  fill.style.transition = '';
}

// One more thing done in the current step.
export function loadTick() {
  phase.done = Math.min(phase.total, phase.done + 1);
  draw();
}

// Lets the screen paint between pieces of preparation work: resolves after the next frame, or after
// a moment if no frame comes (a hidden tab doesn't draw frames).
export function paintBreak() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
    setTimeout(resolve, 50);
  });
}

// Runs jobs (functions) in order, counting each, with a paint break every PAINT_EVERY ms of work.
export async function runJobs(jobs) {
  let since = performance.now();
  for (const job of jobs) {
    job();
    loadTick();
    if (performance.now() - since > PAINT_EVERY) {
      await paintBreak();
      since = performance.now();
    }
  }
}

export function hideLoadScreen() {
  clearTimeout(showTimer);
  root.hidden = true;
  root.classList.remove('shown');
}

// "Preparing the stage..." (main.js), shown at once: the caller waits a frame for it to paint, does
// the slow work, then hides it.
export function showPreparing() {
  clearTimeout(showTimer);
  loadPhase('Preparing the stage...');
  root.classList.add('shown');
  root.hidden = false;
}
