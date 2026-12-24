// The front end: the title screen, the main menu, Settings, Credits and the pause menu, as HTML over
// the canvas (the title's backdrop is render/title.js). UI only: it never changes the simulation; what
// the buttons do (start, continue, leave) is main.js's, through the callbacks.
//
// Screen state machine (FrontScreen): TITLE → MENU, and from MENU to SETTINGS, CREDITS or
// CONFIRM_NEW_RUN (New run over a saved run) and back; NONE while playing. In play, Esc opens PAUSE
// (Prep, Combat and the map), from which SETTINGS and back, or CONFIRM_LEAVE (Return to menu during a
// stage). Settings remember where they were opened from (settingsFrom) for Back.

import * as C from './config.js';
import { readSave } from './save.js';
import { getSettings, setSetting, onSettingsChange, resetTips } from './settings.js';
import { hasTitleArt } from './render/title.js';
import { isSmallOrTouch } from './embed.js';

const INCOMPATIBLE_NOTICE = "This update changed how runs are saved, so your run couldn't be kept. Sorry! Your learned patterns and settings are still here.";

export const FrontScreen = Object.freeze({
  NONE: 'NONE',
  TITLE: 'TITLE',
  MENU: 'MENU',
  SETTINGS: 'SETTINGS',
  CREDITS: 'CREDITS',
  CONFIRM_NEW_RUN: 'CONFIRM_NEW_RUN',
  PAUSE: 'PAUSE',
  CONFIRM_LEAVE: 'CONFIRM_LEAVE',
});

// Where each screen's Back (and Esc) goes.
const BACK = {
  [FrontScreen.SETTINGS]: null, // settingsFrom
  [FrontScreen.CREDITS]: FrontScreen.MENU,
  [FrontScreen.CONFIRM_NEW_RUN]: FrontScreen.MENU,
  [FrontScreen.CONFIRM_LEAVE]: FrontScreen.PAUSE,
  [FrontScreen.PAUSE]: FrontScreen.NONE,
};

// callbacks: { onContinue() → { ended } , onNewRun(), onReturnToMenu() }
export function createFrontEnd(callbacks) {
  const root = document.getElementById('front');
  const title = document.getElementById('front-title');
  const press = document.getElementById('front-press');
  document.getElementById('front-desktop').hidden = !isSmallOrTouch(); // H6: made for desktop (it still runs)
  const version = document.getElementById('front-version'); // H2: small, in a corner of the title and menu
  const panel = document.getElementById('front-panel');
  const pauseRoot = document.getElementById('pause');
  const pausePanel = document.getElementById('pause-panel');
  const hud = document.getElementById('hud');

  let screen = FrontScreen.NONE;
  let settingsFrom = FrontScreen.MENU;
  let pauseWhere = 'stage'; // 'stage' (Prep, Combat) or 'map': the pause menu's choices
  let note = null;          // a line on the menu (a fled battle that ended the run, a save that couldn't be kept)
  let notice = null;        // a line in Settings (the browser refused fullscreen)
  let confirmTips = false;  // Settings: Reset tips is asking first

  root.addEventListener('mousedown', () => { if (screen === FrontScreen.TITLE) leaveTitle(); });

  // The title's first click or key: on to the menu, and to fullscreen if the Settings ask for it and
  // the page allows it (it needs this user gesture).
  function leaveTitle() {
    if (getSettings().fullscreen && document.fullscreenEnabled) setFullscreen(true);
    go(FrontScreen.MENU);
  }
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    if (getSettings().fullscreen !== on) setSetting('fullscreen', on); // left fullscreen another way (holding Esc, F11)
  });
  onSettingsChange(() => { if (screen === FrontScreen.SETTINGS) render(); });

  function go(next) {
    screen = next;
    if (next !== FrontScreen.SETTINGS) { notice = null; confirmTips = false; }
    render();
  }

  // ---------------------------------------------------------------------------
  // Building the panels
  // ---------------------------------------------------------------------------
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const button = (text, onClick, cls = '') => {
    const b = el('button', `front-button ${cls}`.trim(), text);
    b.type = 'button';
    b.addEventListener('click', (e) => { e.currentTarget.blur(); onClick(); });
    return b;
  };

  function menuPanel() {
    const out = [];
    const save = readSave();
    if (save.status === 'ok') {
      const b = button('Continue', () => {
        const result = callbacks.onContinue(save);
        if (result?.ended) {
          note = 'You fled the battle: it counts as a defeat. Your run has ended.';
          go(FrontScreen.MENU);
        } else if (result?.ok) go(FrontScreen.NONE);
      }, 'front-primary');
      b.append(el('span', 'front-sub', saveLine(save)));
      out.push(b);
    }
    out.push(button('New run', () => (save.status === 'ok' ? go(FrontScreen.CONFIRM_NEW_RUN) : startNewRun()), save.status === 'ok' ? '' : 'front-primary'));
    out.push(button('Settings', () => { settingsFrom = FrontScreen.MENU; go(FrontScreen.SETTINGS); }));
    out.push(button('Credits', () => go(FrontScreen.CREDITS)));
    // H2: a saved run this version can't load was cleared by readSave; its notice stays until a run starts.
    if (save.status === 'incompatible') note = INCOMPATIBLE_NOTICE;
    if (note) out.push(el('div', 'front-note', note));
    return out;
  }

  function startNewRun() {
    note = null;
    callbacks.onNewRun();
    go(FrontScreen.NONE);
  }

  function confirmPanel(text, yes, yesLabel, noLabel, back) {
    const row = el('div', 'front-row');
    row.append(button(yesLabel, yes, 'front-primary'), button(noLabel, () => go(back)));
    return [el('div', 'front-heading', text), row];
  }

  function settingsPanel() {
    const s = getSettings();
    const out = [el('div', 'front-heading', 'Settings')];
    const row = (label, ...controls) => {
      const r = el('div', 'front-setting');
      const controlsEl = el('div', 'front-controls');
      controlsEl.append(...controls);
      r.append(el('span', 'front-label', label), controlsEl);
      out.push(r);
    };
    const slider = (key) => {
      const input = el('input', 'front-slider');
      input.type = 'range';
      input.min = '0';
      input.max = '100';
      input.value = String(Math.round(s[key] * 100));
      const value = el('span', 'front-value', `${input.value}%`);
      input.addEventListener('input', () => { value.textContent = `${input.value}%`; });
      input.addEventListener('change', () => setSetting(key, Number(input.value) / 100));
      return [input, value];
    };
    const toggle = (key, onChange = (v) => setSetting(key, v)) => {
      const b = button(s[key] ? 'On' : 'Off', () => onChange(!s[key]), `front-toggle${s[key] ? ' on' : ''}`);
      return b;
    };
    row('Master volume', ...slider('masterVolume'));
    row('Effects volume', ...slider('effectsVolume'));
    row('Default game speed', ...C.SIM_SPEEDS.map((n) => button(`×${n}`, () => setSetting('defaultSpeed', n), `front-toggle${s.defaultSpeed === n ? ' on' : ''}`)));
    row('Tutorial tips', toggle('tips'), button('Reset tips', () => { confirmTips = true; notice = null; render(); }));
    if (confirmTips) {
      row('Show every tip again?', button('Reset', () => { resetTips(); confirmTips = false; notice = 'Tips reset.'; render(); }, 'front-primary'),
        button('Cancel', () => { confirmTips = false; render(); }));
    }
    row('Play the intro on new runs', toggle('introOnNewRuns'));
    row('Fullscreen', toggle('fullscreen', (v) => setFullscreen(v)));
    if (notice) out.push(el('div', 'front-note', notice));
    out.push(button('Back', back));
    return out;
  }

  function creditsPanel() {
    const out = [el('div', 'front-heading front-credits-title', C.GAME_TITLE)];
    out.push(el('div', 'front-credit', C.CREDITS_BYLINE));
    out.push(el('div', 'front-version', `Version ${C.GAME_VERSION}`));
    if (C.ITCH_URL) {
      const a = el('a', 'front-link', C.ITCH_URL.replace(/^https?:\/\//, ''));
      a.href = C.ITCH_URL;
      a.target = '_blank';
      a.rel = 'noopener';
      out.push(a);
    }
    out.push(el('div', 'front-credit-line', C.ITCH_FEEDBACK_LINE));
    out.push(button('Back', back));
    return out;
  }

  function pausePanelContent() {
    const out = [el('div', 'front-heading', pauseWhere === 'stage' ? 'Paused' : 'Menu')];
    out.push(button('Resume', () => go(FrontScreen.NONE), 'front-primary'));
    out.push(button('Settings', () => { settingsFrom = FrontScreen.PAUSE; go(FrontScreen.SETTINGS); }));
    out.push(button('Return to menu', () => (pauseWhere === 'stage' ? go(FrontScreen.CONFIRM_LEAVE) : leave())));
    return out;
  }

  function leave() {
    callbacks.onReturnToMenu();
    go(FrontScreen.MENU);
  }

  function render() {
    const inMenu = [FrontScreen.TITLE, FrontScreen.MENU, FrontScreen.CREDITS, FrontScreen.CONFIRM_NEW_RUN].includes(screen)
      || (screen === FrontScreen.SETTINGS && settingsFrom === FrontScreen.MENU);
    const inPause = [FrontScreen.PAUSE, FrontScreen.CONFIRM_LEAVE].includes(screen)
      || (screen === FrontScreen.SETTINGS && settingsFrom === FrontScreen.PAUSE);
    root.hidden = !inMenu;
    pauseRoot.hidden = !inPause;
    title.textContent = C.GAME_TITLE;
    version.textContent = `v${C.GAME_VERSION}`;
    title.hidden = hasTitleArt(); // the painting carries the name
    press.hidden = screen !== FrontScreen.TITLE;
    let content = [];
    if (screen === FrontScreen.MENU) content = menuPanel();
    else if (screen === FrontScreen.SETTINGS) content = settingsPanel();
    else if (screen === FrontScreen.CREDITS) content = creditsPanel();
    else if (screen === FrontScreen.CONFIRM_NEW_RUN) content = confirmPanel('This replaces your current run.', startNewRun, 'Start a new run', 'Cancel', FrontScreen.MENU);
    else if (screen === FrontScreen.PAUSE) content = pausePanelContent();
    else if (screen === FrontScreen.CONFIRM_LEAVE) content = confirmPanel('Leaving now counts as a defeat.', leave, 'Leave', 'Stay', FrontScreen.PAUSE);
    const target = inPause ? pausePanel : panel;
    (inPause ? panel : pausePanel).replaceChildren();
    target.replaceChildren(...content);
    panel.hidden = !inMenu || screen === FrontScreen.TITLE;
  }

  function back() {
    const to = screen === FrontScreen.SETTINGS ? settingsFrom : BACK[screen];
    if (to !== undefined && to !== null) go(to);
  }

  // ---------------------------------------------------------------------------
  // Fullscreen (Settings): the browser may refuse (no user gesture, an iframe, a policy).
  // In fullscreen, Esc is kept for the game where the browser allows it (Keyboard Lock); holding
  // Esc still leaves fullscreen.
  // ---------------------------------------------------------------------------
  async function setFullscreen(on) {
    notice = null;
    // H6: inside a page that doesn't allow it (an itch embed without its fullscreen option), say so.
    const refused = window.self !== window.top
      ? "This page doesn't let the game go fullscreen. Use the page's own fullscreen button instead."
      : "Your browser didn't allow fullscreen.";
    if (on && !document.fullscreenEnabled) {
      notice = refused;
      setSetting('fullscreen', false);
      render();
      return;
    }
    try {
      if (on && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        navigator.keyboard?.lock?.(['Escape']).catch(() => {});
      } else if (!on && document.fullscreenElement) {
        await document.exitFullscreen();
      }
      setSetting('fullscreen', on);
    } catch {
      notice = on ? refused : null;
      setSetting('fullscreen', !!document.fullscreenElement);
    }
    render();
  }

  return {
    // The title screen (on load). Its first click or key goes on to the menu, and to fullscreen
    // if the Settings ask for it (a user gesture, which the browser needs).
    showTitle() { go(FrontScreen.TITLE); },
    showMenu(line = null) { note = line; go(FrontScreen.MENU); },
    // Esc in play: the pause menu ('stage' during Prep and Combat, 'map' on the region map).
    openPause(where) { pauseWhere = where; go(FrontScreen.PAUSE); },
    // Whether the front end takes the input now (and, in play, pauses the game).
    isOpen() { return screen !== FrontScreen.NONE; },
    // A key while the front end is open: Esc goes back; any key leaves the title.
    onKey(key) {
      if (screen === FrontScreen.TITLE) leaveTitle();
      else if (key === 'Escape') back();
    },
    // Each frame: the HUD hides on the title and menu (the run isn't in play).
    update(game) {
      hud.hidden = game.state === 'START';
    },
  };
}

// "Hag's Causeway · Stage 4/8", the run's place on its region's map: the stage being played or
// next to play (a battle left unfinished says so; after a boss, the region is won).
function saveLine({ resume, run }) {
  const region = C.REGIONS[run.regionId];
  const rows = Math.max(...C.MAP_NODES.filter((n) => n.region === run.regionId).map((n) => n.row));
  const node = (id) => run.map.nodes.find((n) => n.id === id);
  if (resume === 'crossing') return `${region.name} · Won`;
  if (resume === 'return') return `${region.name} · Stage 1/${rows}`;
  if (resume === 'stage') return `${region.name} · Stage ${node(run.currentNodeId)?.row ?? 1}/${rows} · battle unfinished`;
  const last = run.completedNodeIds.length ? node(run.completedNodeIds[run.completedNodeIds.length - 1]) : null;
  return `${region.name} · Stage ${Math.min(rows, (last?.row ?? 0) + 1)}/${rows}`;
}
