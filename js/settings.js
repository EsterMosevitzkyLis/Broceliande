// The player's settings (Settings panel, js/frontEnd.js): kept in the browser (localStorage,
// SETTINGS_KEY) and read again on every load. UI only: the simulation never reads them. If storage
// is unavailable they last for the session.
//   masterVolume, effectsVolume: 0..1 (masterVolume starts at the globals' MASTER_VOLUME)
//   defaultSpeed: the game speed every Combat starts at (one of SIM_SPEEDS)
//   tips: tutorial tips shown; introOnNewRuns: the opening dialogue (INTRO_TRIGGER) plays on every
//   new run, not only the first; fullscreen: the page goes fullscreen (when the browser allows it)

import * as C from './config.js';

function defaults() {
  return { masterVolume: C.MASTER_VOLUME, effectsVolume: 1, defaultSpeed: 1, tips: true, introOnNewRuns: false, fullscreen: false };
}

const clamp01 = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

// Stored values over the defaults, each checked (a bad or missing one takes its default).
function load() {
  const d = defaults();
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(C.SETTINGS_KEY) ?? '{}') ?? {};
  } catch {
    stored = {};
  }
  return {
    masterVolume: clamp01(stored.masterVolume, d.masterVolume),
    effectsVolume: clamp01(stored.effectsVolume, d.effectsVolume),
    defaultSpeed: C.SIM_SPEEDS.includes(stored.defaultSpeed) ? stored.defaultSpeed : d.defaultSpeed,
    tips: typeof stored.tips === 'boolean' ? stored.tips : d.tips,
    introOnNewRuns: typeof stored.introOnNewRuns === 'boolean' ? stored.introOnNewRuns : d.introOnNewRuns,
    fullscreen: typeof stored.fullscreen === 'boolean' ? stored.fullscreen : d.fullscreen,
  };
}

let settings = null; // loaded on first use (config values exist only after applyData)
const listeners = [];

export function getSettings() {
  settings ??= load();
  return settings;
}

// Changes one setting, stores them all and tells the listeners (audio, fullscreen).
export function setSetting(key, value) {
  const s = getSettings();
  s[key] = value;
  try {
    localStorage.setItem(C.SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // No storage (private window, blocked site data): kept for this session only.
  }
  for (const f of listeners) f(s, key);
}

export function onSettingsChange(f) {
  listeners.push(f);
}

// ---------------------------------------------------------------------------
// Tutorial tips seen (permanent, TIPS_SEEN_KEY): js/tips.js shows each tip once ever, and Settings'
// Reset tips clears the list.
// ---------------------------------------------------------------------------
function loadTips() {
  try {
    const list = JSON.parse(localStorage.getItem(C.TIPS_SEEN_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveTips(list) {
  try {
    localStorage.setItem(C.TIPS_SEEN_KEY, JSON.stringify(list));
  } catch {
    // kept for this session only
  }
}

let tipsSeen = null;

// Whether a tip should show: tips are on and this one hasn't been seen.
export function shouldShowTip(id) {
  tipsSeen ??= loadTips();
  return getSettings().tips && !tipsSeen.includes(id);
}

export function markTipSeen(id) {
  tipsSeen ??= loadTips();
  if (!tipsSeen.includes(id)) tipsSeen.push(id);
  saveTips(tipsSeen);
}

export function tipsSeenCount() {
  tipsSeen ??= loadTips();
  return tipsSeen.length;
}

// H2: at start-up, seen tips the tips tab no longer has are dropped, silently. ids: the tips there now.
export function pruneSeenTips(ids) {
  tipsSeen ??= loadTips();
  const kept = tipsSeen.filter((id) => ids.includes(id));
  if (kept.length === tipsSeen.length) return;
  tipsSeen = kept;
  saveTips(tipsSeen);
}

export function resetTips() {
  tipsSeen = [];
  saveTips(tipsSeen);
}
