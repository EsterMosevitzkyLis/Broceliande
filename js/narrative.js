// The Broceliande Narrative sheet's data (M5a §1), filled once at start-up by js/boot.js
// (applyNarrative) from data/narrative/*.csv, before any game module runs. Kept apart from
// config.js because it comes from the second sheet.

import * as C from './config.js';

// Code-side lists the data must match (checked by js/data/validateNarrative.js).
export const DIALOGUE_EVENTS = ['prepStart', 'battleWon', 'death', 'itemAcquired', 'regionEntered']; // §2.1
export const REPEAT_MODES = ['onceEver', 'oncePerRun', 'always']; // §2.2
export const DEFAULT_REPEAT = 'onceEver';
export const PORTRAIT_FOLDER = 'data/narrative/portraits/';
// G4: the tips tab's hooks, each with the kind of hookArg it takes (null: none; 'enemy': an enemy
// type, matching its Grim too; 'region': a region id). js/tips.js says when each one fires.
export const TIP_HOOKS = {
  prepStart: 'region', searchStarted: null, combatStarted: null, waveStarts: null,
  doubleAppears: null, dropSpawned: null, enemySpawned: 'enemy', grimSpawned: null,
  mapChoice: null, unequippedItem: null, itemAcquired: null, traderVisit: null, tinkerVisit: null, potionGained: null, regionEntered: 'region',
  defeatSurvived: null, enemyRose: null, bogKingSinks: null, hunterRevealed: null, turretHit: null, shamanCast: null,
  druidVenomTick: null, eggLaid: null, relicPulse: null, ironCall: null,
};
// Hooks whose hookArg can't be left blank.
export const TIP_HOOKS_NEEDING_ARG = ['enemySpawned'];

// characters: id → { name, image (a loaded Image, or null: the drawn placeholder), telepathic (speaks
// in the Druid's mind: italic, paler lines and a whisper sound) }
export let CHARACTERS = {};
// dialogues: id → [{ speaker, text }] in line order
export let DIALOGUES = {};
// triggers: in row order, [{ id, enabled, event, regionOrder, row, level, item, occurrence, dialogue,
// left, right, repeat, priority }]; a blank condition is undefined (= any)
export let TRIGGERS = [];
// tips (G4): in order, [{ id, order, speaker (a character id), style, line, hint, hook, hookArg }]
// G7: style is spoken (a blank cell) or thought (the Druid speaking to himself: js/tipBox.js). Every
// tip the Druid speaks is a thought, whatever its style cell says.
export const TIP_STYLES = ['spoken', 'thought'];
export let TIPS = [];
const THOUGHT_SPEAKER = 'druid'; // the characters tab's id of the Druid

// Placeholders in a tip's or a dialogue's text: {item}, the item it is about (the one that made it
// fire), as the items tab's phrase or, blank, its name ("pair of " in front for shoes). With no item
// known (a debug preview) it reads "item".
export function itemPhrase(itemId) {
  const it = C.ITEMS?.[itemId];
  if (!it) return 'item';
  return it.phrase ?? (it.slot === 'shoes' ? `pair of ${it.name}` : it.name);
}
export function fillText(text, { itemId } = {}) {
  return String(text ?? '').replaceAll('{item}', () => itemPhrase(itemId));
}

// A tips tab speaker ("Diaena", "Reeva", "the Druid") as a character id: a character's id or name,
// any case, with a leading "the" dropped. null if none fits.
export function tipSpeakerId(speaker, characters) {
  const s = String(speaker ?? '').trim().replace(/^the\s+/i, '').toLowerCase();
  const c = characters.find((r) => r.id?.toLowerCase() === s || r.name?.toLowerCase() === s);
  return c ? c.id : null;
}

// t: the narrative tables (rows as from js/data/loader.js, already checked); images: portrait file
// name → loaded Image (missing files are left out).
export function applyNarrative(t, images = {}) {
  CHARACTERS = Object.fromEntries(t.characters.map((r) => [r.id, { name: r.name, image: (r.portrait && images[r.portrait]) || null, telepathic: r.telepathic === true }]));
  DIALOGUES = {};
  for (const r of [...t.dialogues].sort((a, b) => a.line - b.line)) {
    (DIALOGUES[r.dialogue] ??= []).push({ speaker: r.speaker, text: r.text });
  }
  TRIGGERS = t.triggers.map((r) => ({
    id: r.id, enabled: r.enabled, event: r.event,
    regionOrder: r.regionOrder, row: r.row, level: r.level, item: r.item, occurrence: r.occurrence,
    dialogue: r.dialogue, left: r.left, right: r.right,
    repeat: r.repeat ?? DEFAULT_REPEAT, priority: r.priority ?? 0,
  }));
  TIPS = [...(t.tips ?? [])].sort((a, b) => a.order - b.order).map((r) => {
    const speaker = tipSpeakerId(r.speaker, t.characters);
    return {
      id: r.id, order: r.order, speaker, style: speaker === THOUGHT_SPEAKER ? 'thought' : r.style ?? 'spoken', line: r.line, hint: r.hint ?? '',
      hook: r.hook, hookArg: r.hookArg,
    };
  });
}

// Loads every portrait the characters tab names (§1.2). A named file that can't be loaded is a
// warning; the placeholder is drawn instead. Returns file name → Image. onFile: called as each is
// done (the loading screen's progress, H3).
export const portraitFiles = (characters) => [...new Set(characters.map((r) => r.portrait).filter(Boolean))];
export async function loadPortraits(characters, problems, onFile = () => {}) {
  const images = {};
  const files = portraitFiles(characters);
  await Promise.all(files.map((file) => new Promise((resolve) => {
    const done = () => { onFile(); resolve(); };
    const img = new Image();
    img.onload = () => { images[file] = img; done(); };
    img.onerror = () => {
      for (const r of characters.filter((c) => c.portrait === file)) {
        problems.warnings.push({ tab: 'narrative/characters', row: r._row, column: 'portrait', message: `${PORTRAIT_FOLDER}${file} not found (the placeholder portrait is used)` });
      }
      done();
    };
    img.src = PORTRAIT_FOLDER + encodeURIComponent(file);
  })));
  return images;
}
