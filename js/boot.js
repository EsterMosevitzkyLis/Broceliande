// Start-up (M2j §4): load the data tabs from data/*.csv behind a "Loading…" screen, check them,
// apply them to config.js, and only then start the game (main.js and everything it imports, so
// every module sees the loaded values). Problems are shown in the page, not just the console:
// errors stop the game from starting and show the error screen (H4, js/crash.js), with what failed
// in its Details; warnings go to a small list that can be dismissed. The existing start-up checks
// that run as main.js starts (levels, candidates, corridors, items…) report through the console as
// before; what they report is shown too. Missing art (sprites, ground textures, portraits, map
// backgrounds) is only a warning: it is drawn procedurally.

import { showCrash, setCrashPhase, setCrashContext } from './crash.js'; // first: catches anything failing below
import * as C from './config.js';
import { loadTables } from './data/loader.js';
import { validateTables } from './data/validate.js';
import { loadLevelMaps } from './mapFile.js';
import { NARRATIVE_TABS } from './data/schema.js';
import { validateNarrative } from './data/validateNarrative.js';
import { applyNarrative, loadPortraits } from './narrative.js';
import { loadSpriteImages } from './sprites.js';
import { loadGroundTextures } from './groundTextures.js';

const loadingScreen = document.getElementById('loading-screen');

// "spawns · row 42 · type: unknown enemy "stirg"" (parts that don't apply are left out).
function problemLine(p) {
  const where = [p.tab, p.row !== '' && p.row !== undefined ? `row ${p.row}` : '', p.column].filter(Boolean).join(' · ');
  return where ? `${where}: ${p.message}` : p.message;
}

// The warnings list (errors go to the error screen).
function showWarnings(problems) {
  const panel = document.getElementById('data-warnings');
  const list = panel.querySelector('ul');
  list.replaceChildren(...problems.map((p) => {
    const li = document.createElement('li');
    li.textContent = problemLine(p);
    return li;
  }));
  panel.hidden = false;
}

document.querySelector('#data-warnings button').addEventListener('click', () => {
  document.getElementById('data-warnings').hidden = true;
});

// The warnings panel shows only with the debug overlay on (D, main.js sets body.debug-on) or with
// ?debug in the URL (styles.css); warnings always go to the console. Errors always show.
if (new URLSearchParams(location.search).has('debug')) document.body.classList.add('debug-param');

// Data warnings found before the game starts (the start-up checks' own warnings are console
// output already, captured below).
function logWarnings(warnings) {
  for (const p of warnings) if (p.tab !== 'start-up check') console.warn(`Data warning: ${problemLine(p)}`);
}

// Console errors and warnings from main.js's start-up checks, as problems.
function captureConsole(problems) {
  const original = { error: console.error, warn: console.warn };
  console.error = (...args) => { problems.errors.push({ tab: 'start-up check', message: args.join(' ') }); original.error(...args); };
  console.warn = (...args) => { problems.warnings.push({ tab: 'start-up check', message: args.join(' ') }); original.warn(...args); };
  return () => Object.assign(console, original);
}

// Live mode (§4.3): with ?live in the URL, every tab comes straight from the published Google
// Sheets named in data/sheet_sources.json (M5a §1.1: the main one and the Narrative one), and a
// LIVE DATA badge shows. Otherwise from data/*.csv and data/narrative/*.csv.
const LIVE_URL = 'https://docs.google.com/spreadsheets/d/e/{id}/pub?gid={gid}&single=true&output=csv';
const LIVE_HINT = ' — check that the Google Sheet is published (File › Share › Publish to web) and that the tab\'s gid in data/sheet_sources.json is right';
const live = new URLSearchParams(location.search).has('live');

async function liveSources() {
  const res = await fetch('data/sheet_sources.json', { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// The live URL of each tab of one sheet: { publishedId, tabs: { tab: gid } }.
const liveUrlFor = (sheet) => (tab) => (sheet.tabs?.[tab] === undefined || sheet.tabs[tab] === null)
  ? `(no gid for "${tab}" in data/sheet_sources.json)`
  : LIVE_URL.replace('{id}', sheet.publishedId).replace('{gid}', sheet.tabs[tab]);
// The Narrative sheet's: a tab not in data/sheet_sources.json yet (a new tab, e.g. tips, until its
// gid is added) comes from the project's copy instead.
const liveNarrativeUrlFor = (sheet) => (tab) => (sheet.tabs?.[tab] === undefined || sheet.tabs[tab] === null)
  ? `data/narrative/${tab}.csv`
  : liveUrlFor(sheet)(tab);

// M5a §1.1: the Narrative sheet is set up once its publishedId and every gid are filled in.
const isSheetSetUp = (sheet) => !!sheet?.publishedId && !sheet.publishedId.startsWith('PASTE')
  && Object.values(sheet.tabs ?? {}).every(Number.isInteger);

async function load() {
  const local = (folder) => (tab) => `data/${folder}${tab}.csv`;
  if (!live) {
    const main = await loadTables(local(''));
    return { ...main, narrative: await loadTables(local('narrative/'), '', NARRATIVE_TABS) };
  }
  document.getElementById('live-badge').hidden = false;
  let sources;
  try {
    sources = await liveSources();
  } catch (err) {
    return { tables: {}, narrative: { tables: {}, problems: { errors: [], warnings: [] } }, problems: { errors: [{ tab: 'sheet_sources.json', message: `could not read data/sheet_sources.json (${err.message})` }], warnings: [] } };
  }
  const main = await loadTables(liveUrlFor(sources), LIVE_HINT);
  if (isSheetSetUp(sources.narrative)) return { ...main, narrative: await loadTables(liveNarrativeUrlFor(sources.narrative), LIVE_HINT, NARRATIVE_TABS) };
  // Not set up yet: the project's copy, with a warning.
  const narrative = await loadTables(local('narrative/'), '', NARRATIVE_TABS);
  narrative.problems.warnings.push({ tab: 'sheet_sources.json', message: 'the Narrative sheet\'s publishedId or gids are not filled in yet, so the dialogues come from data/narrative/*.csv' });
  return { ...main, narrative };
}

// The error screen's version and itch link before applyData: straight from the globals rows, if loaded.
let rawGlobals = [];
const rawGlobal = (key) => rawGlobals.find((r) => r.key === key)?.value || null;
setCrashContext(() => ({ version: C.GAME_VERSION ?? rawGlobal('GAME_VERSION'), itchUrl: C.ITCH_URL ?? rawGlobal('ITCH_URL'), fullStack: C.CRASH_FULL_STACK }));

const { tables, problems, narrative } = await load();
rawGlobals = tables.globals ?? [];
// M5a §1.5: the Narrative sheet's problems join the main sheet's, its tabs named narrative/<tab>.
for (const kind of ['errors', 'warnings']) {
  for (const p of narrative.problems[kind]) problems[kind].push(p.tab in NARRATIVE_TABS ? { ...p, tab: `narrative/${p.tab}` } : p);
}
// M4a §1.3: every battle level's map file, always from the project (in ?live mode too).
const { maps, backgrounds } = await loadLevelMaps(tables.levels ?? [], problems);
if (problems.errors.length === 0) validateTables(tables, problems, maps);
if (problems.errors.length === 0) validateNarrative(narrative.tables, problems, tables);
// M5a §1.2: portrait images, always from the project (in ?live mode too).
const portraits = problems.errors.length === 0 ? await loadPortraits(narrative.tables.characters, problems) : {};
// Hand-drawn sprites (sprites tab), always from the project (in ?live mode too). A missing file is a
// warning: whatever names it is drawn procedurally.
if (problems.errors.length === 0) await loadSpriteImages(tables.sprites ?? [], problems);
// Hand-painted ground textures, the same way: a missing file keeps that part of the ground procedural.
if (problems.errors.length === 0) await loadGroundTextures(tables.groundTextures ?? [], problems);
if (problems.errors.length === 0) {
  try {
    C.applyData(tables, maps, backgrounds);
    applyNarrative(narrative.tables, portraits);
    // The turned copies of turret heads, spinning parts and the spear, and the tilted copies of the
    // creatures, the Druid and the Vulture (RotSprite), once the data names them; imported only now,
    // as render modules read config values when they load.
    (await import('./render/turretSprites.js')).prepareRotations();
    (await import('./render/motion.js')).prepareMotion();
  } catch (err) {
    problems.errors.push({ tab: '', message: `the data could not be applied: ${err.message}` });
    console.error(err);
  }
}

logWarnings(problems.warnings);
// H4: a fatal problem shows the error screen, listing every one in its Details.
const crashOn = (list, error = null) => showCrash({ failed: list.map(problemLine), error });
if (problems.errors.length > 0) {
  crashOn(problems.errors);
} else {
  const restore = captureConsole(problems);
  let startError = null;
  try {
    await import('./main.js');
  } catch (err) {
    startError = err;
    problems.errors.push({ tab: '', message: `the game failed to start: ${err.message}` });
    console.error(err);
  } finally {
    restore();
  }
  loadingScreen.hidden = true;
  if (problems.errors.length) crashOn(problems.errors, startError);
  else setCrashPhase('play'); // from now on an error is a play error
  if (problems.warnings.length) showWarnings(problems.warnings);
}
