// Tutorial tips (G4): the Narrative sheet's tips tab, each shown once ever (the seen-tips list in
// js/settings.js) the first time its moment happens on any path. A tip's hook (and hookArg) names
// the moment: an event on the bus, or (mapChoice, unequippedItem, traderVisit, tinkerVisit) the game
// arriving in a state. A line's {item} names the item that made it fire (js/narrative.js fillText). Tips that come up wait in a queue, in their order, and show one at a time, at least
// TIP_GAP s of play apart (a new run's first, and those shown on arriving on the region map, needn't
// wait), never over a dialogue (they wait for it to end). A tip tied to a place (PLACED: Prep's tip
// in that Prep, not in the Combat after it), or a Combat tip whose moment happened in
// Combat, shows only in the state its moment happened in; once that has passed it is dropped, unseen,
// and comes again next time. Every other tip is held until it can show: in its hook's states or at
// the next calm moment (CALM: the map or the next Prep), e.g. an item gained on Victory, a moment
// during the sweep, a potion bought in a scene left too soon.
// In Combat an open tip pauses the game (main.js). Settings: Tutorial tips off shows none; Reset
// tips forgets the seen list. Map-editor test plays (?level=) show none. Listens on the event bus;
// never changes the simulation. The box itself is js/tipBox.js.

import * as C from './config.js';
import { events } from './events.js';
import { GameState } from './states.js';
import { TIPS, TIP_HOOKS, fillText } from './narrative.js';
import { shouldShowTip, markTipSeen, tipsSeenCount, getSettings, onSettingsChange } from './settings.js';
import { availableNodeIds } from './run.js';

const S = GameState;
const BATTLE = [S.PREP, S.COMBAT];
const PLACES = [S.MAP, S.TRADER, S.TINKER, S.VILLAGE];
const CALM = [S.MAP, S.PREP]; // where a held tip shows if its own states have passed

// Where each hook's tip may show. Hooks not listed happen in Combat and show there.
const SHOW = {
  prepStart: [S.PREP],
  searchStarted: BATTLE,
  mapChoice: [S.MAP],
  unequippedItem: [S.MAP],
  traderVisit: [S.TRADER],
  tinkerVisit: [S.TINKER],
  potionGained: PLACES,
  itemAcquired: PLACES,
  regionEntered: [S.MAP],
  defeatSurvived: [S.MAP], // back at the region's start after a defeat that didn't end the run
};
const showOf = (hook) => SHOW[hook] ?? [S.COMBAT];

// Hooks that are a state the game arrives in, not a bus event.
const STATE_HOOKS = ['mapChoice', 'unequippedItem', 'traderVisit', 'tinkerVisit'];
// Tips tied to a place or a moment that comes again: shown only where their moment happened.
const PLACED = ['prepStart', 'searchStarted', 'defeatSurvived', ...STATE_HOOKS];

// Where the box may sit (tipBox.js corners), below the HUD strip: in battle any corner, elsewhere
// the right-hand ones (the equipment and potion panels are on the left of the map).
const CORNERS = {
  tl: { x: 334, y: 196 }, tr: { x: 1586, y: 196 }, bl: { x: 334, y: 880 }, br: { x: 1586, y: 950 },
};

export function createTips(game, box, { enabled }) {
  const queue = [];   // { tip, about, itemId ({item}), firedIn (the state then), held, arrival, run, preview }
  let current = null; // the open tip's queue entry
  let sinceLast = Infinity; // s of play since the last tip closed (the first one needn't wait)
  let lastState = null;
  let lastRun = null; // a new run's first tip needn't wait for the gap

  // A hook fired: every unseen tip on it whose hookArg fits joins the queue, in order.
  function fire(hook, e = {}) {
    if (!enabled || !game.run || !getSettings().tips) return;
    for (const tip of TIPS) {
      if (tip.hook !== hook || !argFits(tip, e) || !shouldShowTip(tip.id)) continue;
      if (current?.tip === tip || queue.some((q) => q.tip === tip)) continue;
      const held = !PLACED.includes(hook) && !(!SHOW[hook] && game.state === S.COMBAT);
      queue.push({ tip, about: aboutOf(e), itemId: e.itemId, firedIn: game.state, held, arrival: false, run: game.run, preview: false });
    }
    queue.sort((a, b) => (b.preview - a.preview) || (a.tip.order - b.tip.order));
  }

  function argFits(tip, e) {
    const arg = tip.hookArg;
    if (arg === undefined || !TIP_HOOKS[tip.hook]) return true;
    switch (tip.hook) {
      case 'enemySpawned': return e.type === arg || C.ENEMY_TYPES[e.type]?.baseType === arg;
      case 'prepStart': return C.LEVELS[e.levelId]?.region === arg;
      case 'regionEntered': return e.regionId === arg;
      default: return true;
    }
  }

  // What the tip is about, as far as the event says: a point, or an enemy type to find when it shows.
  function aboutOf(e) {
    if (Number.isFinite(e.x) && Number.isFinite(e.y)) return { x: e.x, y: e.y };
    if (e.slotIndex !== undefined && game.slots?.[e.slotIndex]) return { x: game.slots[e.slotIndex].x, y: game.slots[e.slotIndex].y };
    if (e.featureIndex !== undefined && game.features?.[e.featureIndex]) return { x: game.features[e.featureIndex].x, y: game.features[e.featureIndex].y };
    if (e.type) return { enemyType: e.type };
    return null;
  }

  // The corner farthest from what the tip is about (in battle, the Druid if nothing else).
  function cornerFor(entry) {
    const battle = BATTLE.includes(game.state);
    let p = entry.about;
    if (p?.enemyType) {
      const enemy = game.enemies?.find((en) => en.type === p.enemyType);
      p = enemy ? { x: enemy.x, y: enemy.y } : null;
    }
    if (!p && battle) p = game.druidPos;
    const names = battle ? ['tl', 'tr', 'bl', 'br'] : ['tr', 'br'];
    if (!p) return names[0];
    return names.reduce((best, n) => (Math.hypot(CORNERS[n].x - p.x, CORNERS[n].y - p.y) > Math.hypot(CORNERS[best].x - p.x, CORNERS[best].y - p.y) ? n : best));
  }

  for (const hook of Object.keys(TIP_HOOKS)) {
    if (STATE_HOOKS.includes(hook) || hook === 'grimSpawned') continue;
    events.on(hook, (e) => fire(hook, e));
  }
  events.on('enemySpawned', (e) => { if (C.ENEMY_TYPES[e.type]?.variant === 'grim') fire('grimSpawned', e); });

  // Tips off: none show, and any waiting are forgotten.
  onSettingsChange((s) => {
    if (s.tips) return;
    queue.length = 0;
    if (current && !current.preview) close();
  });

  function open(entry) {
    current = entry;
    if (!entry.preview) markTipSeen(entry.tip.id); // seen as soon as it opens (as dialogues)
    const tip = { ...entry.tip, line: fillText(entry.tip.line, entry), hint: fillText(entry.tip.hint, entry) };
    box.open(tip, cornerFor(entry), druidOnScreen());
  }

  // G7: where a thought's trail points: the Druid, on the battlefield only (not on the map or in a scene).
  const druidOnScreen = () => (BATTLE.includes(game.state) && game.druidPos ? game.druidPos : null);

  function close() {
    if (!current) return;
    current = null;
    sinceLast = 0;
    box.close();
  }
  box.onClose(() => { if (current) close(); });

  const fits = (entry, state) => {
    if (entry.preview) return true;
    const show = showOf(entry.tip.hook);
    if (entry.held) return show.includes(state) || CALM.includes(state);
    return show.includes(state) && (!show.includes(entry.firedIn) || state === entry.firedIn);
  };
  // A queued tip is dropped once its moment has passed: a placed one out of its state, any of another run.
  const stale = (entry, state) => !entry.preview && (entry.run !== game.run || (!entry.held && !fits(entry, state)));
  // The pack's newest item that isn't equipped (unequippedItem's {item}), or undefined.
  const unequipped = (run) => run.items.findLast((id) => !Object.values(run.equipped).includes(id));

  // Each frame. dt: real s since the last frame; blocked: a dialogue is open, or the title, a menu
  // or the pause menu (no tip opens then, and the time doesn't count); paused: the game is paused.
  function update(dt, { blocked, paused }) {
    const state = game.state;
    if (game.run && game.run !== lastRun) {
      lastRun = game.run;
      sinceLast = Infinity;
    }
    if (state !== lastState) {
      lastState = state;
      if (state === S.MAP && game.run) {
        if (availableNodeIds(game.run).length > 1) fire('mapChoice');
        const itemId = unequipped(game.run);
        if (itemId) fire('unequippedItem', { itemId });
      } else if (state === S.TRADER) fire('traderVisit');
      else if (state === S.TINKER) fire('tinkerVisit');
      // Tips waiting as the map opens, or come up on arriving there, show without the gap.
      for (const q of queue) q.arrival = state === S.MAP && fits(q, state);
    }
    // An open tip closes once its moment is over (Prep's tip as Combat starts).
    if (current && !fits(current, state)) close();
    if (current) box.follow(druidOnScreen()); // a thought's trail keeps pointing at him as he walks
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (stale(q, state)) queue.splice(i, 1);
    }
    const inPlay = game.run && state !== S.START;
    if (inPlay && !current && !blocked && !paused) sinceLast += dt;
    if (current || blocked) return;
    const i = queue.findIndex((q) => fits(q, state) && (q.preview || ((q.arrival || sinceLast >= C.TIP_GAP) && shouldShowTip(q.tip.id))));
    if (i >= 0) open(queue.splice(i, 1)[0]);
  }

  return {
    update,
    isOpen: () => current !== null,
    // Debug panel: Show tip…: that tip next, wherever the game is (nothing marked seen, no gap).
    preview(id) {
      const tip = TIPS.find((t) => t.id === id);
      if (!tip) return;
      if (current) close();
      queue.unshift({ tip, about: null, preview: true });
    },
    debugLine() {
      const next = Math.max(0, C.TIP_GAP - sinceLast);
      return `Tips: ${getSettings().tips ? 'on' : 'off'}${enabled ? '' : ' (not in test plays)'}, seen ${tipsSeenCount()}/${TIPS.length}, `
        + `${current ? `showing ${current.tip.id}` : 'none showing'}, queued ${queue.map((q) => q.tip.id).join(' ') || '-'}`
        + `${Number.isFinite(next) && next > 0 ? `, next in ${next.toFixed(0)}s` : ''}`;
    },
  };
}

// Every tip, for the debug panel's Show tip… list: [{ id, label }].
export function tipChoices() {
  return TIPS.map((t) => ({ id: t.id, label: `${t.order}. ${t.id} (${t.hook}${t.hookArg ? ` ${t.hookArg}` : ''})${t.style === 'thought' ? ', thought' : ''}` }));
}
