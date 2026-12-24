// The saved run: one slot in the browser (localStorage, SAVE_KEY), versioned (SAVE_VERSION).
// { version, savedAt, resume, run }: run is the whole run (run.js: region, its generated map and
// progress, resources, items and equipment, potions, traders, dialogues seen this run, ...), as
// JSON. resume says where Continue picks it up:
//   map      on the region map (written whenever the player arrives there)
//   stage    a stage was in progress (written when one starts): Continue applies its defeat
//   crossing a region's boss was won: the crossing dialog
//   return   the Druid died in a region that keeps part of the pack (already taken): back to its start
// Permanent progress (patterns, seen dialogues, seen tips) is kept by its own modules under its own
// keys, so a new run or a cleared save never touches it. If storage is unavailable nothing is saved.

import * as C from './config.js';
import { hasCrashed, onCrash } from './crash.js';

const RESUME_KINDS = ['map', 'stage', 'crossing', 'return'];

// JSON has no Infinity (run.druidHp is Infinity for "full" on entering a region).
const replacer = (k, v) => (v === Infinity ? '__Infinity' : v);
const reviver = (k, v) => (v === '__Infinity' ? Infinity : v);

// H4: after an error (js/crash.js) nothing is written or cleared, so a broken state never replaces
// the last good save.
export function writeSave(run, resume) {
  if (hasCrashed() || !run || !RESUME_KINDS.includes(resume)) return;
  try {
    localStorage.setItem(C.SAVE_KEY, JSON.stringify({ version: C.SAVE_VERSION, savedAt: Date.now(), resume, run }, replacer));
  } catch {
    // No storage (private window, blocked site data, full): the run just isn't saved.
  }
}

// A crash during a stage isn't the player fleeing: the save marked "in a stage" holds the run as
// it left the map, so it goes back to being a map save (Continue picks up there, no defeat). Only
// that marker changes; nothing of the crashed game is written.
onCrash(() => {
  try {
    const text = localStorage.getItem(C.SAVE_KEY);
    const save = text ? JSON.parse(text) : null;
    if (save?.resume === 'stage') localStorage.setItem(C.SAVE_KEY, JSON.stringify({ ...save, resume: 'map' }));
  } catch {
    // no storage, or a save that can't be read: left as it is
  }
});

export function clearSave() {
  if (hasCrashed()) return;
  try {
    localStorage.removeItem(C.SAVE_KEY);
  } catch {
    // nothing to clear
  }
}

// The saved run: { status: 'none' } (no save), { status: 'old' } (another version, or it doesn't
// fit the current data: it can't be continued), or { status: 'ok', resume, run }.
export function readSave() {
  let save;
  try {
    const text = localStorage.getItem(C.SAVE_KEY);
    if (!text) return { status: 'none' };
    save = JSON.parse(text, reviver);
  } catch {
    return { status: 'old' };
  }
  if (save?.version !== C.SAVE_VERSION || !RESUME_KINDS.includes(save.resume) || !fitsData(save.run)) return { status: 'old' };
  return { status: 'ok', resume: save.resume, run: save.run };
}

// Whether a saved run still fits the loaded data (a region, level or item renamed or removed since).
function fitsData(run) {
  if (!run || !C.REGIONS[run.regionId] || !run.map?.nodes || run.map.regionId !== run.regionId) return false;
  if (!run.map.nodes.every((n) => (n.levelId === null || C.LEVELS[n.levelId]) && C.NODE_TYPES[n.type])) return false;
  if (!Array.isArray(run.items) || !run.items.every((id) => C.ITEMS[id])) return false;
  if (!Object.values(run.equipped ?? {}).every((id) => id === null || C.ITEMS[id])) return false;
  if (!Object.keys(run.potions ?? {}).every((key) => C.POTIONS[key])) return false;
  if (!(run.belt ?? []).every((key) => key === null || C.POTIONS[key])) return false;
  return Object.keys(run.inventory ?? {}).every((k) => C.RESOURCES[k]);
}
