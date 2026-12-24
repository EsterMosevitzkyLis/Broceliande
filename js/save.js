// The saved run: one slot in the browser (localStorage, SAVE_KEY).
// { format, gameVersion, savedAt, resume, run }: format is the globals' SAVE_FORMAT (H2: a save of
// another format is cleared, not loaded; one from before H2 has `version` 1 instead, format 1),
// gameVersion the GAME_VERSION it was written by (a different one still loads); run is the whole run (run.js: region, its generated map and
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
    localStorage.setItem(C.SAVE_KEY, JSON.stringify({ format: C.SAVE_FORMAT, gameVersion: C.GAME_VERSION, savedAt: Date.now(), resume, run }, replacer));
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

// The saved run: { status: 'none' } (no save), { status: 'ok', resume, run }, or
// { status: 'incompatible' }: another SAVE_FORMAT, a save that can't be read, or one naming things the
// data no longer has (a removed level, item, potion, trader...). An incompatible save is cleared
// here, so the menu shows its notice once (js/frontEnd.js) and the game never tries to load it.
export function readSave() {
  let save;
  try {
    const text = localStorage.getItem(C.SAVE_KEY);
    if (!text) return { status: 'none' };
    save = JSON.parse(text, reviver);
  } catch {
    return incompatible();
  }
  const format = save?.format ?? save?.version; // before H2 the format was written as `version`
  if (format !== C.SAVE_FORMAT || !RESUME_KINDS.includes(save.resume) || !fitsData(save.run)) return incompatible();
  return { status: 'ok', resume: save.resume, run: save.run, gameVersion: save.gameVersion ?? null };
}

function incompatible() {
  clearSave();
  return { status: 'incompatible' };
}

// Whether a saved run only names things the loaded data still has. Any surprise in its shape counts
// as not fitting (never a crash).
function fitsData(run) {
  try {
    const item = (id) => !!C.ITEMS[id];
    const potion = (key) => !!C.POTIONS[key];
    const pattern = (id) => !!(C.ITEMS[id] && C.RECIPES[id]);
    if (!run || !C.REGIONS[run.regionId] || !run.map?.nodes || run.map.regionId !== run.regionId) return false;
    if (!run.map.nodes.every((n) => (n.levelId === null || C.LEVELS[n.levelId]) && C.NODE_TYPES[n.type])) return false;
    const ids = new Set(run.map.nodes.map((n) => n.id));
    if (!run.map.nodes.every((n) => n.next.every((id) => ids.has(id)))) return false;
    if (![...run.completedNodeIds, run.currentNodeId].every((id) => id === null || ids.has(id))) return false;
    if (!run.items.every(item) || !run.seenItems.every(item) || !Object.keys(run.beltSlots ?? {}).every(item)) return false;
    if (!Object.entries(run.equipped).every(([slot, id]) => C.SLOT_TYPES[slot] && (id === null || item(id)))) return false;
    if (!Object.keys(run.potions).every(potion) || !run.belt.every((key) => key === null || potion(key))) return false;
    if (!Object.keys(run.inventory).every((k) => C.RESOURCES[k])) return false;
    for (const [nodeId, t] of Object.entries(run.traders)) {
      if (!ids.has(nodeId) || !C.TRADER_PROFILES[t.profileId]) return false;
      if (!t.items.every((g) => item(g.id)) || !t.patterns.every((g) => pattern(g.id))) return false;
      if (!t.potions.every((g) => potion(g.id)) || !t.recipes.every((g) => potion(g.id))) return false;
      if (!Object.keys(t.stock).every((k) => C.RESOURCES[k])) return false;
    }
    return run.traderProfilesUsed.every((id) => C.TRADER_PROFILES[id]);
  } catch {
    return false;
  }
}
