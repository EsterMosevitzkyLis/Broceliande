// Sound effects (M1g §3): every sound is synthesised here with the Web Audio API (oscillators,
// filtered noise, short envelopes). Gameplay never calls this module; it emits events on the
// bus and the subscriptions below turn them into sounds. Nothing here touches the simulation,
// and pitch variation uses its own RNG stream, so the game's seeded RNG is never consumed.

import * as C from './config.js';
import { events } from './events.js';
import { createRng } from './rng.js';
import { getSettings, onSettingsChange } from './settings.js';

const AUDIO_RNG_SEED = 0x5eed50; // audio-only stream (pitch jitter, noise, rustle timing)
const rng = createRng(AUDIO_RNG_SEED);

let ctx = null;        // AudioContext, created on the first click or key press (§3.3)
let master = null;     // master gain → speakers (Settings: master volume, or 0 when muted)
let effects = null;    // effects gain → master; every sound effect plays through it (Settings: effects volume)
let noiseBuffer = null;
let muted = loadMuted();

const lastPlayed = {}; // sound → ctx time of its last play (minGap)
const voices = {};     // sound → end times of copies still sounding (maxVoices)
const history = [];    // { name, time, result: 'played' | 'gap' | 'cap' } for the debug panel (§5)

// ---------------------------------------------------------------------------
// Setup, unlock and mute
// ---------------------------------------------------------------------------

// Subscribes to gameplay events and waits for the first user gesture to start audio.
export function initAudio() {
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  subscribe();
  onSettingsChange(applyVolumes);
}

// The Settings' volumes (and mute) onto the gains.
function applyVolumes() {
  if (!master) return;
  const s = getSettings();
  master.gain.value = muted ? 0 : s.masterVolume;
  effects.gain.value = s.effectsVolume;
}

// Chrome only lets audio start from a user gesture. Until then plays are skipped silently.
function unlock() {
  try {
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.connect(ctx.destination);
      effects = ctx.createGain();
      effects.connect(master);
      applyVolumes();
      noiseBuffer = makeNoiseBuffer();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {
    ctx = null; // no audio on this browser; the game runs silently
  }
}

function loadMuted() {
  try {
    return localStorage.getItem(C.SOUND_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

// V key and the HUD speaker icon (§3.6). Remembered in localStorage.
export function toggleMute() {
  muted = !muted;
  applyVolumes();
  try {
    localStorage.setItem(C.SOUND_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // storage unavailable: mute still works for this session
  }
}

// ---------------------------------------------------------------------------
// Events → sounds
// ---------------------------------------------------------------------------
// Resources with a chime of their own (and sounds row): Shells (M2k §2.1), Peat (M3c §1).
const OWN_CHIME = { shells: 'shellChime', peat: 'peatChime', gold: 'goldClink', scales: 'scalesChime' }; // and Gold (M3e §2.1), Lizard Scales (M6d §1)
const TURRET_FIRE_SOUND = { sprinkler: 'sprinklerFire', toader: 'toaderFire', cinderjaw: 'cinderjawFires' };
// M3b §2.2: Hag's Causeway's undead: wet groans (Thrall), a deep creaking groan (Brute), a metallic,
// sloshing roar (the Drowned Knight).
// M6b §4: the Vale's: a dry chitter (spiders), hisses and grunts (lizardfolk), a heavy hissing bite
// (Giant Lizard); a hunter in melee stabs with its spear (the Lizardman's sound).
const ENEMY_ATTACK_SOUND = {
  wolf: 'wolfBite', bear: 'bearAttack', ogre: 'ogreBlow', stirge: 'stirgeBite', thrall: 'thrallAttack', brute: 'bruteAttack', knight: 'knightBlow', bogKing: 'bogKingBlow',
  spider: 'spiderBite', lizardman: 'lizardmanAttack', hunter: 'lizardmanAttack', giantLizard: 'giantLizardAttack', shaman: 'shamanAttack',
  broodmother: 'broodmotherBlow', highShaman: 'highShamanBlow', ironOracle: 'ironOracleBlow', // M6b §5–§6
};
const ENEMY_DEATH_SOUND = {
  wolf: 'wolfDie', bear: 'bearDie', ogre: 'ogreDies', stirge: 'stirgeDies', thrall: 'thrallDie', brute: 'bruteDie', knight: 'knightDies', bogKing: 'bogKingDies',
  spider: 'spiderDie', lizardman: 'lizardmanDie', hunter: 'hunterDie', giantLizard: 'giantLizardDie', shaman: 'shamanDie',
  broodmother: 'broodmotherDies', highShaman: 'highShamanDies', broodEgg: 'eggBurst', ironOracle: 'ironOracleDies',
};
const SPEAR_THROW_SOUND = { hunter: 'hunterThrow' }; // M6b §4.2
const SHAMAN_CAST_SOUND = { shaman: 'shamanCast' };  // M6b §4.3
// M2c §2.9: a mini-boss's arrival, footsteps and wind-up (none for wolves and Bears).
const ENEMY_SPAWN_SOUND = { ogre: 'ogreSpawns', stirge: 'stirgeFlockSpawns', knight: 'knightSpawns', bogKing: 'bogKingRoar', broodmother: 'broodmotherSpawns', highShaman: 'highShamanSpawns', ironOracle: 'ironOracleSpawns' }; // M2h: once per flock (its first Stirge)
const ENEMY_STEP_SOUND = { ogre: 'ogreStep', knight: 'knightStep', bogKing: 'bogKingStep', broodmother: 'broodmotherStep', highShaman: 'highShamanStep', ironOracle: 'ironOracleStep' };
const ENEMY_WINDUP_SOUND = { ogre: 'ogreWindup', knight: 'knightWindup', bogKing: 'bogKingWindup', broodmother: 'broodmotherWindup', highShaman: 'highShamanWindup', ironOracle: 'ironOracleWindup' };

function subscribe() {
  // M6d §2.7: the Scale Bulwark's wall: a grinding rise, dry scale-knocks, a brittle crack.
  events.on('wallRisen', (e) => play('wallRise', e));
  events.on('wallHit', (e) => play('wallHit', e));
  events.on('wallBroken', (e) => play('wallBreak', e));
  events.on('turretFired', (e) => play(TURRET_FIRE_SOUND[C.TURRET_TYPES[e.type].baseType], e)); // a variant fires as its base (M3c §4)
  events.on('cloudBurst', (e) => play('cloudBurst', e));
  // M2n §4.6, M3e §5.2: the trader scene; buying a pattern also plays the pattern sound.
  for (const name of ['traderGreet', 'shopSell', 'tradeUndo', 'soldOut']) events.on(name, (e) => play(name, e));
  events.on('shopBuy', (e) => {
    play('shopBuy', e);
    if (e.pattern) play('patternFound', e);
  });
  // M2o §4.3: burning and Wildfire (the breath is turretFired, above).
  for (const name of ['burnTick', 'wildfireSpread']) events.on(name, (e) => play(name, e));
  events.on('enemyAttacked', (e) => playEnemy(ENEMY_ATTACK_SOUND, e));
  events.on('druidSwing', (e) => play('druidWhoosh', e));
  events.on('druidImpact', (e) => play('druidThud', e));
  events.on('vulturePecked', (e) => play('vulturePeck', e));
  events.on('squirrelStrikes', (e) => play('squirrelScratch', e));
  events.on('enemyDied', (e) => playEnemy(ENEMY_DEATH_SOUND, e));
  events.on('enemyRose', (e) => play('riseAgain', e)); // M3b §3.3
  for (const name of ['bogKingSummons', 'bogKingSinks', 'bogKingSurfaces']) events.on(name, (e) => play(name, e)); // M3b §5
  events.on('enemySpawned', (e) => { if (e.first !== false) playEnemy(ENEMY_SPAWN_SOUND, e); });
  events.on('enemyStep', (e) => playEnemy(ENEMY_STEP_SOUND, e));
  events.on('enemyWindup', (e) => playEnemy(ENEMY_WINDUP_SOUND, e));
  // M6b: spears, shields and turret damage.
  events.on('spearThrown', (e) => playEnemy(SPEAR_THROW_SOUND, e));
  events.on('shamanCast', (e) => playEnemy(SHAMAN_CAST_SOUND, e));
  for (const name of ['spearHit', 'shieldBroken', 'turretHit', 'turretWrecked', 'turretRepaired']) events.on(name, (e) => play(name, e));
  for (const name of ['eggLaid', 'relicPulse']) events.on(name, (e) => play(name, e)); // M6b §5
  events.on('eggHatched', (e) => play('eggHatch', e));
  for (const name of ['ironCall', 'pylonHum', 'oracleReleased']) events.on(name, (e) => play(name, e)); // M6b §6
  events.on('pylonBroken', (e) => play('pylonBreaks', e));
  for (const name of ['fernsCleared', 'onlyFerns', 'hunterRevealed']) events.on(name, (e) => play(name === 'fernsCleared' ? 'fernsClear' : name, e)); // M6c
  events.on('fernsParted', (e) => play('fernsPart', e));
  events.on('resourcesGained', (e) => { // M2k §2.1: Shells have their own chime (and sounds row)
    const resources = e.resources ?? [];
    const others = resources.filter((r) => !OWN_CHIME[r]);
    if (others.length) play('resourceChime', { ...e, resources: others });
    resources.forEach((r, i) => { if (OWN_CHIME[r]) play(OWN_CHIME[r], { delay: i * C.SOUND_CHIME_STAGGER }); }); // each keeps its turn in the sequence
  });
  events.on('searchStarted', (e) => play('searchRustle', e));
  events.on('turretBuilt', (e) => play('build', e));
  events.on('mapNodeHover', (e) => play('mapNodeHover', e));
  events.on('mapNodeChosen', (e) => play('mapNodeChosen', e));
  events.on('runComplete', (e) => play('runComplete', e));
  // M3a §6: entering a new region, and each region's quiet map ambience (mapAmbience<Region>).
  events.on('regionCrossing', (e) => play('regionCrossing', e));
  events.on('mapAmbience', (e) => play(`mapAmbience${e.regionId[0].toUpperCase()}${e.regionId.slice(1)}`, e));
  events.on('magicFound', (e) => play(e.pattern ? 'patternFound' : 'magicFound', e)); // M2p §4.4: a pattern has its own sound
  // M2p §4.4: the Tinker's Rest.
  for (const name of ['forgeAmbience', 'craftHammer', 'craftComplete']) events.on(name, (e) => play(name, e));
  events.on('bellToll', (e) => play(e.sound, e)); // M3d §2: bellToll, or the level's own (drownedToll)
  events.on('waveStarts', (e) => play('waveStarts', e));   // M2i §4.3
  events.on('waveCleared', (e) => play('waveCleared', e));
  events.on('summonDenied', (e) => play('summonDenied', e));
  events.on('doubleAppears', (e) => play('doubleAppears', e));
  events.on('doubleCraftHit', (e) => play('doubleCraftHit', e));
  events.on('doubleCancelled', (e) => play('doubleCancelled', e));
  events.on('upgradeCompleted', (e) => {
    play('upgradeDone', e);
    if (e.level >= 5) play('upgradeFlourish', e); // M2m §2.6: maxing a turret earns a flourish
  });
  events.on('summonPlaced', (e) => play(e.kind === 'slowWisp' ? 'wispSummoned' : 'summon', e));
  events.on('wispBursts', (e) => play('wispBursts', e)); // M2k §3.5
  events.on('dialogueOpen', (e) => play('dialogueOpen', e)); // M5a §3.5
  events.on('dialogueAdvance', (e) => play(e.whisper ? 'dialogueWhisper' : 'dialogueAdvance', e)); // a telepathic line whispers
}

// An enemy's sound from a per-type table (M2l §2.3): a variant (a Grim) plays its base type's,
// pitched by its soundPitch (enemies tab), with no sound of its own.
function playEnemy(table, e) {
  const t = C.ENEMY_TYPES[e.type];
  if (!t) return;
  play(table[t.baseType], { ...e, pitchMult: t.soundPitch ?? 1 });
}

// Plays a sound unless audio is not started, muted, disabled, within its minGap of the last
// play, or already at maxVoices (§3.5). Each play is pitched by ±SOUND_PITCH_JITTER, and by
// data.pitchMult if given (a Grim's lower voice, M2l §2.3).
function play(name, data) {
  const def = C.SOUNDS[name];
  if (!def || !def.enabled || muted || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (now - (lastPlayed[name] ?? -Infinity) < def.minGap) {
    record(name, 'gap');
    return;
  }
  const live = (voices[name] ?? []).filter((end) => end > now);
  voices[name] = live;
  if (live.length >= def.maxVoices) {
    record(name, 'cap');
    return;
  }
  const out = ctx.createGain();
  out.gain.value = def.volume;
  out.connect(effects);
  const pitch = def.pitch * (data?.pitchMult ?? 1) * (1 + rng.range(-C.SOUND_PITCH_JITTER, C.SOUND_PITCH_JITTER));
  const duration = RECIPES[name](now, out, pitch, data);
  live.push(now + duration);
  lastPlayed[name] = now;
  record(name, 'played');
  setTimeout(() => out.disconnect(), (duration + 0.2) * 1000);
}

function record(name, result) {
  history.push({ name, time: performance.now() / 1000, result });
  pruneHistory();
}

function pruneHistory() {
  const cutoff = performance.now() / 1000 - C.SOUND_STATS_WINDOW;
  while (history.length && history[0].time < cutoff) history.shift();
}

// Debug panel (§5): per sound, { played, gap, cap } over the last SOUND_STATS_WINDOW s.
export function soundStats() {
  pruneHistory();
  const stats = {};
  for (const h of history) {
    stats[h.name] ??= { played: 0, gap: 0, cap: 0 };
    stats[h.name][h.result]++;
  }
  return stats;
}

export function audioStatus() {
  if (!ctx) return 'waiting for first click / key';
  return ctx.state === 'running' ? (muted ? 'muted' : 'on') : ctx.state;
}

// ---------------------------------------------------------------------------
// Synthesis building blocks
// ---------------------------------------------------------------------------
function makeNoiseBuffer() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); // 1 s of white noise
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rng.range(-1, 1);
  return buffer;
}

// Percussive envelope: quick rise to `gain`, exponential fall to silence at start + dur.
function envelope(start, attack, dur, gain) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  return g;
}

// Oscillator gliding from freq to `to` over dur. Returns when it ends, relative to t.
function tone(t, out, { type = 'sine', freq, to = freq, dur, attack = 0.005, gain = 1, delay = 0 }) {
  const start = t + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  const env = envelope(start, attack, dur, gain);
  osc.connect(env);
  env.connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.02);
  return delay + dur;
}

// White noise through a filter whose frequency glides from freq to `to`.
function noise(t, out, { filter = 'bandpass', freq, to = freq, q = 1, dur, attack = 0.003, gain = 1, delay = 0 }) {
  const start = t + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, start);
  if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, start + dur);
  const env = envelope(start, attack, dur, gain);
  src.connect(f);
  f.connect(env);
  env.connect(out);
  src.start(start, rng.range(0, 0.5));
  src.stop(start + dur + 0.02);
  return delay + dur;
}

// Growl: a sawtooth gliding from freq to `to` through a lowpass at `cutoff` Hz, with a fast
// tremolo at `trem` Hz (the Ogre's voice).
function growl(t, out, { freq, to, dur, attack = 0.04, cutoff, trem, gain = 1, delay = 0 }) {
  const start = t + delay;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = cutoff;
  const tremolo = ctx.createGain();
  tremolo.gain.value = 0.6;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = trem;
  const depth = ctx.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth);
  depth.connect(tremolo.gain);
  const env = envelope(start, attack, dur, gain);
  osc.connect(lowpass);
  lowpass.connect(tremolo);
  tremolo.connect(env);
  env.connect(out);
  osc.start(start);
  lfo.start(start);
  osc.stop(start + dur + 0.02);
  lfo.stop(start + dur + 0.02);
  return delay + dur;
}

// Wood creak: a slow buzz (a train of clicks) gliding from freq to `to`, through a narrow
// mid band so it sounds like stressed wood rather than a tone.
function creak(t, out, freq, to, dur, gain) {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 900;
  band.Q.value = 3;
  const env = envelope(t, 0.03, dur, gain);
  osc.connect(band);
  band.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  return dur;
}

// A small bell: fundamental plus a quieter, quickly fading inharmonic partial.
function bell(t, out, freq, delay, dur, gain) {
  tone(t, out, { freq, dur, gain, delay, attack: 0.004 });
  tone(t, out, { freq: freq * 2.76, dur: dur * 0.4, gain: gain * 0.25, delay, attack: 0.002 });
  return delay + dur;
}

// ---------------------------------------------------------------------------
// Recipes (§3.4): (t, out, pitch, data) → duration in s. pitch scales every frequency.
// ---------------------------------------------------------------------------
const RECIPES = {
  // Very short, quiet high tick.
  sprinklerFire(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 6000 * p, dur: 0.015, gain: 0.4 });
    return tone(t, out, { freq: 3200 * p, to: 2400 * p, dur: 0.03, gain: 0.5, attack: 0.002 });
  },

  // Low wet "blorp": a falling low sine with a small bubble on top.
  toaderFire(t, out, p) {
    tone(t, out, { freq: 520 * p, to: 820 * p, dur: 0.05, gain: 0.25 });
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.08, gain: 0.3 });
    return tone(t, out, { freq: 300 * p, to: 85 * p, dur: 0.19, gain: 1, attack: 0.01 });
  },

  // Soft hiss: noise sweeping down, quick fade.
  cloudBurst(t, out, p) {
    return noise(t, out, { freq: 3200 * p, to: 900 * p, q: 0.7, dur: 0.4, attack: 0.03, gain: 0.8 });
  },

  // Short crunchy burst, mid-low: two noise snaps and a low buzz.
  wolfBite(t, out, p) {
    noise(t, out, { freq: 1100 * p, q: 1.5, dur: 0.05, gain: 1 });
    noise(t, out, { freq: 750 * p, q: 1.5, dur: 0.06, gain: 0.8, delay: 0.04 });
    tone(t, out, { type: 'square', freq: 160 * p, to: 90 * p, dur: 0.06, gain: 0.2 });
    return 0.1;
  },

  // Heavier, lower thump plus crunch.
  bearAttack(t, out, p) {
    tone(t, out, { freq: 110 * p, to: 42 * p, dur: 0.26, gain: 1.2 });
    noise(t, out, { filter: 'lowpass', freq: 900 * p, dur: 0.14, gain: 0.9, delay: 0.02 });
    noise(t, out, { freq: 600 * p, q: 2, dur: 0.08, gain: 0.7, delay: 0.08 });
    return 0.26;
  },

  // Druid strike, swing: rising whoosh. The impact thud is its own event at the impact moment.
  druidWhoosh(t, out, p) {
    return noise(t, out, { freq: 500 * p, to: 2600 * p, q: 1.2, dur: 0.11, attack: 0.07, gain: 0.8 });
  },

  // Druid strike, impact: soft thud.
  druidThud(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.05, gain: 0.5 });
    return tone(t, out, { freq: 160 * p, to: 60 * p, dur: 0.12, gain: 1 });
  },

  // Sharp, dry click.
  vulturePeck(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 2500 * p, q: 0.7, dur: 0.015, gain: 1 });
    tone(t, out, { type: 'square', freq: 1500 * p, to: 1200 * p, dur: 0.012, gain: 0.3, attack: 0.001 });
    return 0.02;
  },

  // Short, light scratch (M1h §3.4): two quick high noise rakes, thinner and higher than the peck.
  squirrelScratch(t, out, p) {
    noise(t, out, { freq: 5500 * p, to: 7500 * p, q: 2.5, dur: 0.025, gain: 0.8 });
    return noise(t, out, { freq: 6000 * p, to: 8500 * p, q: 2.5, dur: 0.03, gain: 0.6, delay: 0.035 });
  },

  // Short descending yelp.
  wolfDie(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 1000 * p, to: 380 * p, dur: 0.22, attack: 0.01, gain: 0.9 });
    tone(t, out, { freq: 2000 * p, to: 760 * p, dur: 0.15, attack: 0.01, gain: 0.2 });
    return 0.22;
  },

  // Low, longer descending growl: a filtered sawtooth with a fast tremolo.
  bearDie(t, out, p) {
    const dur = 0.8;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150 * p, t);
    osc.frequency.exponentialRampToValueAtTime(48 * p, t + dur);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 700 * p;
    const tremolo = ctx.createGain();
    tremolo.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    lfo.connect(depth);
    depth.connect(tremolo.gain);
    const env = envelope(t, 0.04, dur, 1);
    osc.connect(lowpass);
    lowpass.connect(tremolo);
    tremolo.connect(env);
    env.connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
    noise(t, out, { filter: 'lowpass', freq: 300 * p, dur: 0.5, attack: 0.05, gain: 0.4 });
    return dur;
  },

  // Magic find (M2e §3.2): a bright shimmer, a quick rising run of high bell tones over a soft
  // airy sparkle; brighter and longer than the resource chime.
  magicFound(t, out, p) {
    [1318, 1661, 1976, 2637, 3322].forEach((f, i) => {
      tone(t, out, { type: 'sine', freq: f * p, dur: 0.6, gain: 0.5, delay: i * 0.06, attack: 0.004 });
      tone(t, out, { type: 'triangle', freq: f * 2 * p, dur: 0.25, gain: 0.12, delay: i * 0.06, attack: 0.003 });
    });
    noise(t, out, { filter: 'highpass', freq: 6000 * p, dur: 0.9, attack: 0.05, gain: 0.25 });
    return 0.95;
  },

  // A pattern found (M2p §4.4): a paper rustle, then a soft two-note chime.
  patternFound(t, out, p) {
    noise(t, out, { freq: 3000 * p, to: 1800 * p, q: 1.2, dur: 0.18, attack: 0.02, gain: 0.6 });
    noise(t, out, { freq: 2600 * p, to: 1500 * p, q: 1.2, dur: 0.16, attack: 0.02, gain: 0.45, delay: 0.14 });
    bell(t, out, 1046 * p, 0.3, 0.6, 0.35);
    return bell(t, out, 1568 * p, 0.42, 0.8, 0.3);
  },

  // The forge (M2p §4.4): a very quiet crackle, a few soft pops over a low hiss; played every
  // second or so while in the Tinker's Rest (its volume in the sounds tab keeps it in the background).
  forgeAmbience(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 900 * p, dur: 0.5, attack: 0.15, gain: 0.35 });
    [0, 0.11, 0.27].forEach((d, i) => noise(t, out, { filter: 'highpass', freq: (3000 + i * 600) * p, dur: 0.02, gain: 0.8, delay: d }));
    return 0.5;
  },

  // Crafting (M2p §4.4): two metallic clangs, in time with the hammer's strikes (CRAFT_ANIM).
  craftHammer(t, out, p) {
    let end = 0;
    for (const s of C.CRAFT_ANIM.strikes) {
      bell(t, out, 1650 * p, s, 0.35, 0.5);
      bell(t, out, 2470 * p, s, 0.25, 0.3);
      end = noise(t, out, { filter: 'highpass', freq: 2500 * p, dur: 0.05, gain: 0.7, delay: s });
    }
    return Math.max(end, C.CRAFT_ANIM.strikes[C.CRAFT_ANIM.strikes.length - 1] + 0.35);
  },

  // The item appears (M2p §4.4): a bright, rising shimmer.
  craftComplete(t, out, p) {
    [1568, 1976, 2349, 3136].forEach((f, i) => bell(t, out, f * p, i * 0.05, 0.5, 0.35));
    noise(t, out, { filter: 'highpass', freq: 7000 * p, dur: 0.6, attack: 0.05, gain: 0.2 });
    return 0.7;
  },

  // A wave starts (M2i §4.3): a low drum hit under a short, rough horn call.
  waveStarts(t, out, p) {
    tone(t, out, { freq: 70 * p, to: 42 * p, dur: 0.35, gain: 1 });
    noise(t, out, { filter: 'lowpass', freq: 300 * p, dur: 0.12, gain: 0.5 });
    tone(t, out, { type: 'sawtooth', freq: 147 * p, to: 165 * p, dur: 0.55, gain: 0.22, attack: 0.08, delay: 0.05 });
    return tone(t, out, { type: 'triangle', freq: 294 * p, to: 330 * p, dur: 0.55, gain: 0.25, attack: 0.08, delay: 0.05 });
  },

  // A wave cleared: a soft rising chime.
  waveCleared(t, out, p) {
    bell(t, out, 660 * p, 0, 0.5, 0.35);
    bell(t, out, 880 * p, 0.12, 0.5, 0.35);
    return bell(t, out, 1100 * p, 0.24, 0.7, 0.35);
  },

  // Stirges (M2h §5). A flock arriving: a short, thin buzzing whirr (a fast-trembling high buzz).
  stirgeFlockSpawns(t, out, p) {
    const dur = 0.5;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420 * p, t);
    osc.frequency.linearRampToValueAtTime(520 * p, t + dur);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400 * p;
    band.Q.value = 2.5;
    const trem = ctx.createGain();
    trem.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 55;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth);
    depth.connect(trem.gain);
    const env = envelope(t, 0.06, dur, 0.9);
    osc.connect(band);
    band.connect(trem);
    trem.connect(env);
    env.connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
    return dur;
  },

  // A bite: a tiny wet "tsk".
  stirgeBite(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 3500 * p, q: 1, dur: 0.025, gain: 0.7 });
    return tone(t, out, { freq: 900 * p, to: 500 * p, dur: 0.03, gain: 0.25, attack: 0.002 });
  },

  // Death: a short high squeak.
  stirgeDies(t, out, p) {
    return tone(t, out, { type: 'triangle', freq: 2200 * p, to: 1300 * p, dur: 0.12, gain: 0.7, attack: 0.004 });
  },

  // Summon shortcut denied: a soft, short two-note low blip, falling.
  summonDenied(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 330 * p, dur: 0.08, gain: 0.7, attack: 0.005 });
    return tone(t, out, { type: 'triangle', freq: 247 * p, dur: 0.12, gain: 0.7, attack: 0.005, delay: 0.08 });
  },

  // Bell toll (M2f §4.10): a deep bronze bell, its slightly inharmonic partials ringing out long,
  // with a dull strike at the start.
  bellToll(t, out, p) {
    for (const [ratio, gain, dur] of [[1, 1, 3.2], [2.0, 0.5, 2.6], [2.4, 0.35, 2.2], [3.0, 0.25, 1.8], [4.2, 0.15, 1.2]]) {
      tone(t, out, { type: 'sine', freq: 98 * ratio * p, dur, gain, attack: 0.004 });
    }
    noise(t, out, { filter: 'lowpass', freq: 900 * p, dur: 0.08, gain: 0.6 });
    return 3.3;
  },

  // The Drowned Bell Tower's toll (M3d §2): the bell under water, deeper and wetter, its partials
  // muffled and wavering, with a low gulp of water after the strike.
  drownedToll(t, out, p) {
    for (const [ratio, gain, dur] of [[1, 1, 3.6], [2.0, 0.4, 2.6], [2.4, 0.22, 2.0], [3.0, 0.12, 1.4]]) {
      tone(t, out, { type: 'sine', freq: 73 * ratio * p, to: 70 * ratio * p, dur, gain, attack: 0.01 });
    }
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.12, gain: 0.6 });
    tone(t, out, { type: 'sine', freq: 140 * p, to: 60 * p, dur: 0.25, gain: 0.35, delay: 0.18 }); // the gulp
    noise(t, out, { filter: 'lowpass', freq: 380 * p, to: 180 * p, dur: 1.2, attack: 0.3, gain: 0.25, delay: 0.1 });
    return 3.7;
  },

  // The Ogre (M2c §2.9). Deep, long roar: two detuned growls swelling and falling, with breath.
  ogreSpawns(t, out, p) {
    growl(t, out, { freq: 95 * p, to: 52 * p, dur: 1.6, attack: 0.25, cutoff: 600, trem: 14, gain: 1 });
    growl(t, out, { freq: 71 * p, to: 40 * p, dur: 1.5, attack: 0.3, cutoff: 420, trem: 9, gain: 0.8, delay: 0.05 });
    noise(t, out, { filter: 'lowpass', freq: 700 * p, to: 250 * p, dur: 1.4, attack: 0.2, gain: 0.35 });
    return 1.65;
  },

  // Very low, short thud per heavy step.
  ogreStep(t, out, p) {
    tone(t, out, { freq: 62 * p, to: 34 * p, dur: 0.16, gain: 1 });
    return noise(t, out, { filter: 'lowpass', freq: 260 * p, dur: 0.07, gain: 0.5 });
  },

  // Short low creak and groan as the club goes up.
  ogreWindup(t, out, p) {
    creak(t, out, 38 * p, 62 * p, 0.35, 0.9);
    growl(t, out, { freq: 82 * p, to: 110 * p, dur: 0.4, attack: 0.08, cutoff: 500, trem: 18, gain: 0.5 });
    return 0.42;
  },

  // Heavy thump plus crunch: deeper, longer and louder than the Bear's attack.
  ogreBlow(t, out, p) {
    tone(t, out, { freq: 85 * p, to: 28 * p, dur: 0.42, gain: 1.4 });
    noise(t, out, { filter: 'lowpass', freq: 650 * p, dur: 0.22, gain: 1.1 });
    noise(t, out, { freq: 420 * p, q: 1.5, dur: 0.12, gain: 0.9, delay: 0.05 });
    noise(t, out, { freq: 900 * p, q: 2, dur: 0.07, gain: 0.6, delay: 0.1 });
    return 0.45;
  },

  // Long falling groan, then a heavy thud as it hits the ground.
  ogreDies(t, out, p) {
    growl(t, out, { freq: 120 * p, to: 38 * p, dur: 1.5, attack: 0.06, cutoff: 650, trem: 20, gain: 1 });
    tone(t, out, { freq: 70 * p, to: 26 * p, dur: 0.5, gain: 1.5, delay: 1.35 });
    noise(t, out, { filter: 'lowpass', freq: 400 * p, dur: 0.35, gain: 1, delay: 1.35 });
    return 1.9;
  },

  // M6b §4: the Vale's enemies.
  // A spider's bite: a dry, fast chitter.
  spiderBite(t, out, p) {
    for (let i = 0; i < 3; i++) noise(t, out, { freq: (2600 + i * 400) * p, q: 6, dur: 0.025, gain: 0.7, delay: i * 0.03 });
    return 0.11;
  },

  // A spider dies: a crackle and a dry squeal, curling up.
  spiderDie(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 2200 * p, dur: 0.12, gain: 0.6 });
    tone(t, out, { type: 'triangle', freq: 1800 * p, to: 700 * p, dur: 0.16, gain: 0.3, delay: 0.02 });
    return 0.2;
  },

  // A Lizardman's blow: a sharp hiss and a dull thump.
  lizardmanAttack(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 3000 * p, dur: 0.12, attack: 0.01, gain: 0.45 });
    tone(t, out, { freq: 140 * p, to: 70 * p, dur: 0.12, gain: 0.8, delay: 0.06 });
    return 0.2;
  },

  // A lizard falls: a hissing rattle running down.
  lizardmanDie(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 2400 * p, to: 900 * p, q: 2, dur: 0.4, attack: 0.01, gain: 0.5 });
    growl(t, out, { freq: 150 * p, to: 70 * p, dur: 0.35, attack: 0.02, cutoff: 700, trem: 34, gain: 0.35 });
    return 0.42;
  },

  // A spear thrown: a quick airy whoosh.
  hunterThrow(t, out, p) {
    noise(t, out, { freq: 900 * p, to: 2600 * p, q: 2.5, dur: 0.18, attack: 0.04, gain: 0.6 });
    return 0.2;
  },

  // A spear lands: a wooden thock.
  spearHit(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 420 * p, to: 260 * p, dur: 0.06, gain: 0.7 });
    noise(t, out, { freq: 1400 * p, q: 3, dur: 0.04, gain: 0.5 });
    return 0.08;
  },

  // A hunter falls: a short hiss and a yelp.
  hunterDie(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 2600 * p, dur: 0.16, gain: 0.4 });
    tone(t, out, { type: 'triangle', freq: 700 * p, to: 300 * p, dur: 0.2, gain: 0.45, delay: 0.04 });
    return 0.26;
  },

  // A Giant Lizard's bite: a deep hiss and a heavy snap of the jaws.
  giantLizardAttack(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 1500 * p, to: 800 * p, q: 1.2, dur: 0.22, attack: 0.03, gain: 0.6 });
    tone(t, out, { freq: 95 * p, to: 38 * p, dur: 0.24, gain: 1.1, delay: 0.14 });
    noise(t, out, { filter: 'lowpass', freq: 800 * p, dur: 0.1, gain: 0.8, delay: 0.14 });
    return 0.4;
  },

  // A Giant Lizard falls: a long rasping hiss and a heavy thud.
  giantLizardDie(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 1800 * p, to: 500 * p, q: 1.5, dur: 0.8, attack: 0.03, gain: 0.55 });
    tone(t, out, { freq: 70 * p, to: 28 * p, dur: 0.4, gain: 1.2, delay: 0.6 });
    return 1;
  },

  // A shaman's staff strike: a light knock.
  shamanAttack(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 320 * p, to: 200 * p, dur: 0.08, gain: 0.6 });
    noise(t, out, { filter: 'highpass', freq: 2800 * p, dur: 0.08, gain: 0.3 });
    return 0.1;
  },

  // A shield cast: a soft rising shimmer of small bells.
  shamanCast(t, out, p) {
    [660, 830, 990].forEach((f, i) => bell(t, out, f * p, i * 0.07, 0.5, 0.18));
    noise(t, out, { freq: 3000 * p, to: 5000 * p, q: 4, dur: 0.4, attack: 0.1, gain: 0.15 });
    return 0.66;
  },

  // A shaman dies: a hiss with a falling chime.
  shamanDie(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 2400 * p, dur: 0.2, gain: 0.4 });
    bell(t, out, 700 * p, 0.05, 0.5, 0.15);
    bell(t, out, 520 * p, 0.15, 0.5, 0.12);
    return 0.65;
  },

  // A shield shatters: a glassy chime with a tinkle.
  shieldBreak(t, out, p) {
    bell(t, out, 1500 * p, 0, 0.35, 0.25);
    bell(t, out, 2100 * p, 0.03, 0.25, 0.15);
    noise(t, out, { filter: 'highpass', freq: 5000 * p, dur: 0.15, gain: 0.3 });
    return 0.38;
  },

  // A turret hit by a spear: a wooden knock.
  turretHit(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 240 * p, to: 150 * p, dur: 0.07, gain: 0.7 });
    noise(t, out, { filter: 'lowpass', freq: 1200 * p, dur: 0.05, gain: 0.5 });
    return 0.09;
  },

  // A turret collapses: a crunch of splintering wood and falling stones.
  turretWrecked(t, out, p) {
    creak(t, out, 60 * p, 30 * p, 0.25, 0.7);
    noise(t, out, { filter: 'lowpass', freq: 1400 * p, to: 400 * p, dur: 0.35, gain: 1 });
    for (let i = 0; i < 4; i++) tone(t, out, { type: 'triangle', freq: (300 - i * 40) * p, dur: 0.05, gain: 0.4, delay: 0.12 + i * 0.07 });
    return 0.5;
  },

  // A repair done: two light taps and a settling creak.
  turretRepaired(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 520 * p, dur: 0.05, gain: 0.5 });
    tone(t, out, { type: 'triangle', freq: 620 * p, dur: 0.05, gain: 0.5, delay: 0.1 });
    bell(t, out, 880 * p, 0.2, 0.3, 0.15);
    return 0.5;
  },

  // M6b §5.1: the Broodmother: a wet, many-voiced chittering arrival.
  broodmotherSpawns(t, out, p) {
    for (let i = 0; i < 10; i++) noise(t, out, { freq: (1800 + (i % 4) * 500) * p, q: 5, dur: 0.05, gain: 0.5, delay: i * 0.09 });
    growl(t, out, { freq: 70 * p, to: 50 * p, dur: 1.3, attack: 0.3, cutoff: 500, trem: 22, gain: 0.7 });
    return 1.4;
  },

  // Her many legs: a soft, quick patter.
  broodmotherStep(t, out, p) {
    for (let i = 0; i < 3; i++) noise(t, out, { filter: 'lowpass', freq: 900 * p, dur: 0.04, gain: 0.6, delay: i * 0.05 });
    return 0.18;
  },

  // Rearing up: a rising hiss.
  broodmotherWindup(t, out, p) {
    noise(t, out, { freq: 1200 * p, to: 3200 * p, q: 1.5, dur: 0.5, attack: 0.1, gain: 0.6 });
    return 0.5;
  },

  // Her fangs come down: a heavy snap and a crunch.
  broodmotherBlow(t, out, p) {
    tone(t, out, { freq: 90 * p, to: 30 * p, dur: 0.35, gain: 1.2 });
    noise(t, out, { filter: 'highpass', freq: 2400 * p, dur: 0.1, gain: 0.8 });
    noise(t, out, { filter: 'lowpass', freq: 700 * p, dur: 0.18, gain: 0.8, delay: 0.04 });
    return 0.4;
  },

  // She dies: a long shrill keening curling down, then a soft collapse.
  broodmotherDies(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 1600 * p, to: 300 * p, dur: 1.2, attack: 0.05, gain: 0.5 });
    noise(t, out, { freq: 2600 * p, to: 800 * p, q: 3, dur: 1.1, gain: 0.35 });
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.4, gain: 0.9, delay: 1.1 });
    return 1.55;
  },

  // An egg sac laid: a soft wet plop.
  eggLaid(t, out, p) {
    tone(t, out, { freq: 260 * p, to: 120 * p, dur: 0.12, gain: 0.7 });
    noise(t, out, { filter: 'lowpass', freq: 600 * p, dur: 0.08, gain: 0.5 });
    return 0.14;
  },

  // A sac hatches: a tearing squelch and a burst of chittering.
  eggHatch(t, out, p) {
    noise(t, out, { freq: 900 * p, to: 400 * p, q: 2, dur: 0.15, gain: 0.7 });
    for (let i = 0; i < 4; i++) noise(t, out, { freq: (2400 + i * 300) * p, q: 6, dur: 0.03, gain: 0.5, delay: 0.12 + i * 0.04 });
    return 0.32;
  },

  // A sac destroyed: a wet pop.
  eggBurst(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 1100 * p, to: 300 * p, dur: 0.12, gain: 0.8 });
    tone(t, out, { freq: 340 * p, to: 140 * p, dur: 0.08, gain: 0.5 });
    return 0.14;
  },

  // M6b §5.3: the High-Shaman: a deep hissing chant with a ringing relic.
  highShamanSpawns(t, out, p) {
    growl(t, out, { freq: 95 * p, to: 75 * p, dur: 1.4, attack: 0.3, cutoff: 650, trem: 9, gain: 0.8 });
    noise(t, out, { filter: 'highpass', freq: 2600 * p, dur: 1.2, attack: 0.2, gain: 0.25 });
    [440, 554, 659].forEach((f, i) => bell(t, out, f * p, 0.3 + i * 0.2, 1, 0.2));
    return 1.6;
  },

  // His heavy, clawed step with a rattle of bone charms.
  highShamanStep(t, out, p) {
    tone(t, out, { freq: 72 * p, to: 40 * p, dur: 0.14, gain: 0.8 });
    noise(t, out, { freq: 2200 * p, q: 4, dur: 0.06, gain: 0.25, delay: 0.03 });
    return 0.16;
  },

  // Raising the relic pole: a hiss and a hum rising.
  highShamanWindup(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 2400 * p, dur: 0.4, attack: 0.08, gain: 0.4 });
    tone(t, out, { freq: 160 * p, to: 260 * p, dur: 0.45, attack: 0.1, gain: 0.35 });
    return 0.47;
  },

  // The pole comes down: a heavy thump and a ring.
  highShamanBlow(t, out, p) {
    tone(t, out, { freq: 85 * p, to: 30 * p, dur: 0.4, gain: 1.2 });
    noise(t, out, { filter: 'lowpass', freq: 650 * p, dur: 0.2, gain: 0.9 });
    bell(t, out, 520 * p, 0.02, 0.5, 0.25);
    return 0.52;
  },

  // He falls: a long hiss fading, the relic ringing out.
  highShamanDies(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 2000 * p, to: 600 * p, q: 1.5, dur: 1.2, attack: 0.05, gain: 0.5 });
    bell(t, out, 660 * p, 0.2, 1.4, 0.3);
    bell(t, out, 495 * p, 0.5, 1.4, 0.25);
    tone(t, out, { freq: 70 * p, to: 28 * p, dur: 0.4, gain: 1.1, delay: 1 });
    return 1.9;
  },

  // A relic pulse: a deep swell and a shimmering ring spreading out.
  relicPulse(t, out, p) {
    tone(t, out, { freq: 110 * p, to: 165 * p, dur: 0.8, attack: 0.15, gain: 0.6 });
    [523, 659, 784, 1046].forEach((f, i) => bell(t, out, f * p, 0.1 + i * 0.06, 0.8, 0.15));
    noise(t, out, { freq: 3000 * p, to: 6000 * p, q: 3, dur: 0.7, attack: 0.15, gain: 0.15 });
    return 0.9;
  },

  // M6c §1.3: ferns parting: a soft, leafy swish.
  fernsPart(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 2600 * p, to: 1800 * p, q: 0.8, dur: 0.35, attack: 0.08, gain: 0.5 });
    let end = 0.4;
    for (let i = 0; i < 4; i++) end = noise(t, out, { freq: rng.range(3200, 4800) * p, q: 1, dur: rng.range(0.04, 0.07), gain: rng.range(0.2, 0.45), delay: 0.05 + i * 0.07 });
    return Math.max(end, 0.45);
  },

  // M6c §1.4: every clump clearing at Combat start: a longer sweep of leaves.
  fernsClear(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 1800 * p, to: 3400 * p, q: 0.7, dur: 0.8, attack: 0.15, gain: 0.55 });
    noise(t, out, { filter: 'highpass', freq: 4200 * p, dur: 0.6, attack: 0.2, gain: 0.18, delay: 0.1 });
    return 0.9;
  },

  // M6c §1.3: an empty fern clump: a short, soft rustle falling away.
  onlyFerns(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 2200 * p, to: 1200 * p, q: 1, dur: 0.22, attack: 0.03, gain: 0.35 });
    return 0.25;
  },

  // M6c §2.3: a hunter revealed: a quiet rustle with a faint scaly shiver.
  hunterRevealed(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 3000 * p, to: 2000 * p, q: 1.2, dur: 0.2, attack: 0.02, gain: 0.35 });
    noise(t, out, { filter: 'bandpass', freq: 6000 * p, q: 6, dur: 0.12, gain: 0.15, delay: 0.08 });
    return 0.25;
  },

  // M6b §6: the Iron Oracle on his perch: a resonant, voice-like drone and a ring of metal.
  ironOracleSpawns(t, out, p) {
    growl(t, out, { freq: 82 * p, to: 70 * p, dur: 2.2, attack: 0.5, cutoff: 900, trem: 5, gain: 0.8 });
    tone(t, out, { type: 'triangle', freq: 164 * p, dur: 2, attack: 0.6, gain: 0.3 });
    bell(t, out, 330 * p, 0.2, 2, 0.35);
    bell(t, out, 247 * p, 0.6, 2, 0.3);
    return 2.4;
  },

  // His step: a thin, heavy footfall with a scrape of metal.
  ironOracleStep(t, out, p) {
    tone(t, out, { freq: 64 * p, to: 34 * p, dur: 0.16, gain: 0.9 });
    noise(t, out, { filter: 'highpass', freq: 3200 * p, dur: 0.06, gain: 0.25, delay: 0.03 });
    return 0.18;
  },

  // The staff going up: a rising metallic whine.
  ironOracleWindup(t, out, p) {
    tone(t, out, { type: 'sawtooth', freq: 180 * p, to: 360 * p, dur: 0.9, attack: 0.2, gain: 0.18 });
    noise(t, out, { freq: 2400 * p, to: 4200 * p, q: 6, dur: 0.8, attack: 0.2, gain: 0.2 });
    return 0.95;
  },

  // The staff slams down: a heavy thud and a ringing clang.
  ironOracleBlow(t, out, p) {
    tone(t, out, { freq: 72 * p, to: 24 * p, dur: 0.55, gain: 1.5 });
    noise(t, out, { filter: 'lowpass', freq: 600 * p, dur: 0.3, gain: 1 });
    bell(t, out, 420 * p, 0.01, 1.1, 0.4);
    bell(t, out, 610 * p, 0.01, 0.8, 0.25);
    return 1.1;
  },

  // He falls: a ringing crash of metal, the drone dying away under it.
  ironOracleDies(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 1800 * p, to: 500 * p, q: 1, dur: 0.6, gain: 1 });
    [330, 415, 523, 698].forEach((f, i) => bell(t, out, f * p, i * 0.05, 2.2, 0.35));
    growl(t, out, { freq: 80 * p, to: 30 * p, dur: 2.4, attack: 0.05, cutoff: 700, trem: 5, gain: 0.7, delay: 0.2 });
    return 2.7;
  },

  // Iron Call: a resonant drone like a deep chanted voice, swelling and fading.
  ironCall(t, out, p) {
    growl(t, out, { freq: 98 * p, to: 92 * p, dur: 1.6, attack: 0.4, cutoff: 1100, trem: 4, gain: 0.7 });
    tone(t, out, { type: 'triangle', freq: 196 * p, dur: 1.5, attack: 0.4, gain: 0.25 });
    tone(t, out, { type: 'triangle', freq: 294 * p, dur: 1.4, attack: 0.5, gain: 0.15 });
    return 1.7;
  },

  // A relic pylon's deep metallic hum.
  pylonHum(t, out, p) {
    tone(t, out, { freq: 58 * p, dur: 1.4, attack: 0.4, gain: 0.5 });
    tone(t, out, { type: 'triangle', freq: 116 * p, dur: 1.2, attack: 0.4, gain: 0.15 });
    return 1.45;
  },

  // A pylon breaks: a crack of stone, then a falling chime.
  pylonBreaks(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 1600 * p, dur: 0.12, gain: 1 });
    tone(t, out, { freq: 110 * p, to: 40 * p, dur: 0.3, gain: 0.9 });
    [1320, 1046, 880, 660].forEach((f, i) => bell(t, out, f * p, 0.1 + i * 0.12, 0.6, 0.25));
    return 0.9;
  },

  // The last pylon's fall: his ward shatters, a long ringing burst.
  oracleReleased(t, out, p) {
    noise(t, out, { freq: 4000 * p, to: 1200 * p, q: 1.5, dur: 0.7, gain: 0.6 });
    [784, 988, 1175].forEach((f, i) => bell(t, out, f * p, i * 0.04, 1.4, 0.3));
    growl(t, out, { freq: 70 * p, to: 52 * p, dur: 1.4, attack: 0.2, cutoff: 600, trem: 6, gain: 0.7, delay: 0.3 });
    return 1.8;
  },

  // M3b §2.2: the Drowned Thrall's bite: a short wet groan over a soft slap.
  thrallAttack(t, out, p) {
    growl(t, out, { freq: 170 * p, to: 120 * p, dur: 0.22, attack: 0.03, cutoff: 900, trem: 26, gain: 0.55 });
    noise(t, out, { filter: 'lowpass', freq: 700 * p, dur: 0.08, gain: 0.7, delay: 0.04 });
    return 0.24;
  },

  // A Thrall falls: a gurgling, sinking groan.
  thrallDie(t, out, p) {
    growl(t, out, { freq: 190 * p, to: 80 * p, dur: 0.45, attack: 0.02, cutoff: 800, trem: 30, gain: 0.6 });
    noise(t, out, { filter: 'bandpass', freq: 500 * p, to: 250 * p, q: 3, dur: 0.3, gain: 0.4, delay: 0.15 });
    return 0.5;
  },

  // The Mirebound Brute's blow: a deep creaking groan and a heavy, wet thump.
  bruteAttack(t, out, p) {
    creak(t, out, 32 * p, 46 * p, 0.25, 0.7);
    tone(t, out, { freq: 100 * p, to: 40 * p, dur: 0.26, gain: 1.1, delay: 0.08 });
    noise(t, out, { filter: 'lowpass', freq: 700 * p, dur: 0.14, gain: 0.8, delay: 0.1 });
    return 0.36;
  },

  // A Brute falls: a long creaking groan, roots giving way.
  bruteDie(t, out, p) {
    creak(t, out, 44 * p, 26 * p, 0.7, 0.9);
    growl(t, out, { freq: 120 * p, to: 50 * p, dur: 0.75, attack: 0.05, cutoff: 600, trem: 16, gain: 0.6 });
    return 0.8;
  },

  // The Drowned Knight wades out: a metallic, sloshing roar.
  knightSpawns(t, out, p) {
    growl(t, out, { freq: 90 * p, to: 55 * p, dur: 1.5, attack: 0.25, cutoff: 700, trem: 12, gain: 0.9 });
    bell(t, out, 330 * p, 0.1, 1.2, 0.25);
    bell(t, out, 349 * p, 0.14, 1.1, 0.2); // a dissonant, rusty ring
    noise(t, out, { filter: 'bandpass', freq: 600 * p, to: 300 * p, q: 1.5, dur: 1.3, attack: 0.2, gain: 0.45 });
    return 1.55;
  },

  // Its heavy, sloshing step: a clank in a splash.
  knightStep(t, out, p) {
    tone(t, out, { freq: 66 * p, to: 36 * p, dur: 0.15, gain: 0.9 });
    bell(t, out, 520 * p, 0, 0.12, 0.15);
    return noise(t, out, { filter: 'bandpass', freq: 800 * p, to: 400 * p, q: 2, dur: 0.12, gain: 0.45 });
  },

  // The blade scraping up for the wind-up.
  knightWindup(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 1800 * p, to: 3200 * p, q: 6, dur: 0.4, attack: 0.05, gain: 0.5 });
    growl(t, out, { freq: 80 * p, to: 105 * p, dur: 0.4, attack: 0.08, cutoff: 500, trem: 16, gain: 0.45 });
    return 0.42;
  },

  // The blade comes down: a heavy thump, a metallic clang and a splash.
  knightBlow(t, out, p) {
    tone(t, out, { freq: 85 * p, to: 28 * p, dur: 0.42, gain: 1.3 });
    bell(t, out, 410 * p, 0.02, 0.45, 0.4);
    noise(t, out, { filter: 'bandpass', freq: 900 * p, to: 350 * p, q: 1.2, dur: 0.3, gain: 0.8, delay: 0.04 });
    return 0.47;
  },

  // It falls: a long, bubbling roar, then plate crashing into the water.
  knightDies(t, out, p) {
    growl(t, out, { freq: 115 * p, to: 38 * p, dur: 1.4, attack: 0.06, cutoff: 650, trem: 22, gain: 0.9 });
    bell(t, out, 300 * p, 1.25, 0.6, 0.35);
    noise(t, out, { filter: 'bandpass', freq: 700 * p, to: 250 * p, q: 1.2, dur: 0.5, gain: 0.9, delay: 1.25 });
    return 1.8;
  },

  // M3e §2.1: gold gained: a small, dull clink of old coins, two touches of tarnished metal.
  goldClink(t, out, p, data) {
    const d = data?.delay ?? 0;
    for (const [f, dt] of [[1450, 0], [1780, 0.055]]) {
      tone(t, out, { type: 'sine', freq: f * p, dur: 0.09, attack: 0.002, gain: 0.45, delay: d + dt });
      tone(t, out, { type: 'sine', freq: f * 2.7 * p, dur: 0.04, attack: 0.002, gain: 0.12, delay: d + dt });
      noise(t, out, { freq: 3000 * p, q: 2, dur: 0.02, gain: 0.25, delay: d + dt });
    }
    return d + 0.16;
  },

  // M6d §1: Lizard Scales gained: a light, dry clicking tone.
  scalesChime(t, out, p, data) {
    const d = data?.delay ?? 0;
    for (const dt of [0, 0.045, 0.085]) {
      noise(t, out, { freq: 4200 * p, q: 6, dur: 0.018, gain: 0.5, delay: d + dt });
      tone(t, out, { type: 'triangle', freq: C.SOUND_RESOURCE_FREQ.scales * p, dur: 0.05, attack: 0.002, gain: 0.25, delay: d + dt });
    }
    return d + 0.14;
  },

  // M6d §2.7: the wall rising: a low grinding scrape that climbs.
  wallRise(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 420 * p, to: 900 * p, q: 1.5, dur: 0.5, attack: 0.05, gain: 0.55 });
    tone(t, out, { type: 'sawtooth', freq: 70 * p, to: 110 * p, dur: 0.45, attack: 0.04, gain: 0.18 });
    return 0.5;
  },

  // A hit on the wall: a dry knock on hard scale.
  wallHit(t, out, p) {
    noise(t, out, { freq: 1800 * p, q: 3, dur: 0.035, gain: 0.55 });
    tone(t, out, { type: 'square', freq: 340 * p, to: 220 * p, dur: 0.05, attack: 0.002, gain: 0.12 });
    return 0.06;
  },

  // The wall breaking: a brittle crack, then the pieces rattling down.
  wallBreak(t, out, p) {
    noise(t, out, { freq: 2600 * p, q: 1.2, dur: 0.08, gain: 0.8 });
    tone(t, out, { type: 'square', freq: 180 * p, to: 60 * p, dur: 0.18, attack: 0.002, gain: 0.2 });
    for (let i = 0; i < 5; i++) noise(t, out, { freq: (2000 + i * 400) * p, q: 5, dur: 0.02, gain: 0.35, delay: 0.1 + i * 0.05 });
    return 0.4;
  },

  // M3c §1: Peat gained: a soft, low, earthy thud-tone.
  peatChime(t, out, p, data) {
    const d = data?.delay ?? 0;
    tone(t, out, { type: 'triangle', freq: C.SOUND_RESOURCE_FREQ.peat * p, to: C.SOUND_RESOURCE_FREQ.peat * 0.8 * p, dur: 0.22, attack: 0.006, gain: 0.7, delay: d });
    noise(t, out, { filter: 'lowpass', freq: 380 * p, dur: 0.08, gain: 0.45, delay: d });
    return d + 0.24;
  },

  // M3b §5.3: the Bog King rises from the peat: a deep, slow roar under a long, sucking gurgle.
  bogKingRoar(t, out, p) {
    growl(t, out, { freq: 62 * p, to: 38 * p, dur: 2.4, attack: 0.5, cutoff: 420, trem: 7, gain: 1 });
    growl(t, out, { freq: 47 * p, to: 30 * p, dur: 2.2, attack: 0.6, cutoff: 320, trem: 5, gain: 0.8, delay: 0.1 });
    noise(t, out, { filter: 'bandpass', freq: 250 * p, to: 600 * p, q: 2, dur: 1.6, attack: 0.3, gain: 0.5 });
    return 2.6;
  },

  // His heavy, squelching step.
  bogKingStep(t, out, p) {
    tone(t, out, { freq: 52 * p, to: 30 * p, dur: 0.2, gain: 1 });
    return noise(t, out, { filter: 'bandpass', freq: 400 * p, to: 200 * p, q: 2, dur: 0.18, gain: 0.6, delay: 0.02 });
  },

  // Both fists coming up: a rising groan, mud sucking off them.
  bogKingWindup(t, out, p) {
    growl(t, out, { freq: 55 * p, to: 80 * p, dur: 0.9, attack: 0.2, cutoff: 450, trem: 9, gain: 0.7 });
    noise(t, out, { filter: 'bandpass', freq: 300 * p, to: 700 * p, q: 3, dur: 0.6, attack: 0.1, gain: 0.4 });
    return 0.95;
  },

  // The slam: a huge, deep thump and a wet splash.
  bogKingBlow(t, out, p) {
    tone(t, out, { freq: 70 * p, to: 22 * p, dur: 0.6, gain: 1.6 });
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.35, gain: 1.2 });
    noise(t, out, { filter: 'bandpass', freq: 900 * p, to: 300 * p, q: 1, dur: 0.5, gain: 0.9, delay: 0.05 });
    return 0.65;
  },

  // He dies: a long sinking roar, then the bog closing over him.
  bogKingDies(t, out, p) {
    growl(t, out, { freq: 80 * p, to: 25 * p, dur: 2.6, attack: 0.1, cutoff: 500, trem: 8, gain: 1 });
    noise(t, out, { filter: 'bandpass', freq: 600 * p, to: 150 * p, q: 2, dur: 1.4, gain: 0.8, delay: 2.0 });
    return 3.4;
  },

  // He raises the drowned: a low swell and the ground cracking open.
  bogKingSummons(t, out, p) {
    growl(t, out, { freq: 60 * p, to: 90 * p, dur: 1.0, attack: 0.3, cutoff: 500, trem: 6, gain: 0.7 });
    [0.3, 0.45, 0.6].forEach((d) => noise(t, out, { filter: 'lowpass', freq: 800 * p, dur: 0.12, gain: 0.7, delay: d }));
    return 1.05;
  },

  // He sinks into the bog: a falling gurgle.
  bogKingSinks(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 700 * p, to: 180 * p, q: 3, dur: 1.4, attack: 0.1, gain: 0.8 });
    growl(t, out, { freq: 70 * p, to: 40 * p, dur: 1.2, attack: 0.1, cutoff: 400, trem: 6, gain: 0.6 });
    return 1.45;
  },

  // He resurfaces: a rising, bursting gurgle.
  bogKingSurfaces(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 200 * p, to: 800 * p, q: 3, dur: 1.0, attack: 0.3, gain: 0.8 });
    growl(t, out, { freq: 45 * p, to: 70 * p, dur: 1.2, attack: 0.3, cutoff: 420, trem: 7, gain: 0.8 });
    return 1.25;
  },

  // M3b §3.3: a body rises again: a wet, gurgling groan.
  riseAgain(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 300 * p, to: 700 * p, q: 3, dur: 0.5, attack: 0.1, gain: 0.6 });
    growl(t, out, { freq: 95 * p, to: 140 * p, dur: 0.7, attack: 0.15, cutoff: 700, trem: 28, gain: 0.6, delay: 0.15 });
    return 0.85;
  },

  // Bright chime per resource gained, pitched by resource; several resources ring in turn.
  // Boughs (M1i §1.3) are the lowest and woody: a hollow knock rather than a bell.
  resourceChime(t, out, p, data) {
    let end = 0;
    (data.resources ?? []).forEach((res, i) => {
      const freq = C.SOUND_RESOURCE_FREQ[res] * p;
      const delay = i * C.SOUND_CHIME_STAGGER;
      if (res === 'boughs') {
        tone(t, out, { type: 'triangle', freq, to: freq * 0.85, dur: 0.22, gain: 0.9, delay, attack: 0.003 });
        tone(t, out, { freq: freq * 2.4, dur: 0.07, gain: 0.3, delay, attack: 0.002 });
        noise(t, out, { freq: freq * 4, q: 4, dur: 0.04, gain: 0.4, delay });
        end = delay + 0.22;
      } else {
        end = bell(t, out, freq, delay, 0.4, 0.8);
      }
    });
    return end;
  },

  // Snail Shell gained (M2k §2.1): a soft, slightly hollow tone, like blowing across a shell.
  shellChime(t, out, p, data) {
    const freq = C.SOUND_RESOURCE_FREQ.shells * p;
    const delay = data.delay ?? 0;
    tone(t, out, { freq, to: freq * 0.94, dur: 0.38, gain: 0.7, delay, attack: 0.02 });
    tone(t, out, { freq: freq * 1.5, to: freq * 1.42, dur: 0.24, gain: 0.18, delay, attack: 0.02 });
    noise(t, out, { freq: freq * 2, q: 8, dur: 0.18, gain: 0.25, delay, attack: 0.02 });
    return delay + 0.38;
  },

  // Leafy rustle: a handful of short, uneven high noise bursts.
  searchRustle(t, out, p) {
    let end = 0;
    for (let i = 0; i < 6; i++) {
      end = noise(t, out, {
        freq: rng.range(3000, 5000) * p,
        q: 0.9,
        dur: rng.range(0.04, 0.07),
        gain: rng.range(0.4, 0.9),
        delay: i * 0.045 + rng.range(0, 0.02),
      });
    }
    return end;
  },

  // Two quick wooden knocks.
  build(t, out, p) {
    for (const delay of [0, 0.12]) {
      tone(t, out, { type: 'triangle', freq: 520 * p, to: 380 * p, dur: 0.05, gain: 0.8, delay, attack: 0.002 });
      noise(t, out, { freq: 1600 * p, q: 3, dur: 0.03, gain: 0.5, delay });
    }
    return 0.17;
  },

  // Map (M2a §7): hovering an available node — a very soft tick.
  mapNodeHover(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 1400 * p, to: 1150 * p, dur: 0.035, gain: 0.5, attack: 0.002 });
    return 0.04;
  },

  // Choosing a node: a low, warm drum hit and a short rising tone.
  mapNodeChosen(t, out, p) {
    tone(t, out, { freq: 120 * p, to: 55 * p, dur: 0.3, gain: 1.1, attack: 0.004 });
    noise(t, out, { filter: 'lowpass', freq: 400 * p, dur: 0.12, gain: 0.5 });
    return tone(t, out, { type: 'triangle', freq: 330 * p, to: 660 * p, dur: 0.35, gain: 0.35, attack: 0.04, delay: 0.08 });
  },

  // Run complete: a short triumphant three-note phrase (rising major arpeggio, last note held).
  runComplete(t, out, p) {
    bell(t, out, 523 * p, 0, 0.3, 0.7);
    bell(t, out, 659 * p, 0.16, 0.3, 0.7);
    tone(t, out, { type: 'triangle', freq: 784 * p, dur: 0.8, gain: 0.5, delay: 0.32, attack: 0.01 });
    return bell(t, out, 784 * p, 0.32, 0.8, 0.8);
  },

  // Entering Hag's Causeway (M3a §6): a low, wet, rising chord: a slow swell of three low tones
  // gliding up, under a soft, muddy noise like water closing over.
  regionCrossing(t, out, p) {
    [[98, 147], [123, 185], [147, 220]].forEach(([f, to], i) => tone(t, out, { type: 'triangle', freq: f * p, to: to * p, dur: 2.4, attack: 0.9, gain: 0.32, delay: i * 0.12 }));
    tone(t, out, { freq: 49 * p, to: 73 * p, dur: 2.6, attack: 1.0, gain: 0.5 });
    noise(t, out, { filter: 'lowpass', freq: 260 * p, to: 900 * p, q: 2, dur: 1.4, attack: 0.5, gain: 0.35 });
    noise(t, out, { filter: 'bandpass', freq: 700 * p, to: 300 * p, q: 3, dur: 0.5, attack: 0.05, gain: 0.25, delay: 1.2 }); // a wet gulp
    return 2.7;
  },

  // The Cinderwood's map ambience (M3a §6): a faint gust of wind and a crackle or two.
  mapAmbienceCinderwood(t, out, p) {
    noise(t, out, { filter: 'bandpass', freq: 500 * p, to: 800 * p, q: 0.7, dur: 1.6, attack: 0.6, gain: 0.5 });
    [0.5, 0.74].forEach((d) => noise(t, out, { filter: 'highpass', freq: 3200 * p, dur: 0.02, gain: 0.5, delay: d }));
    return 1.6;
  },

  // Hag's Causeway's map ambience (M3a §6): a water drip and, now and then, a low frog croak.
  mapAmbienceHags(t, out, p) {
    tone(t, out, { freq: 1400 * p, to: 700 * p, dur: 0.08, attack: 0.002, gain: 0.5 });
    tone(t, out, { freq: 1100 * p, to: 600 * p, dur: 0.06, attack: 0.002, gain: 0.25, delay: 0.9 });
    if (rng.next() < 0.5) {
      for (let i = 0; i < 3; i++) growl(t, out, { freq: 110 * p, to: 95 * p, dur: 0.09, attack: 0.01, cutoff: 600, trem: 40, gain: 0.35, delay: 0.3 + i * 0.13 });
    }
    return 1.0;
  },

  // The Lost Vale's map ambience (M6a §3): a far-off waterfall's hush, a drip, and now and then a
  // distant bird's two-note call.
  mapAmbienceVale(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 420 * p, to: 380 * p, q: 0.5, dur: 1.8, attack: 0.6, gain: 0.35 });
    tone(t, out, { freq: 1300 * p, to: 650 * p, dur: 0.07, attack: 0.002, gain: 0.35, delay: 0.4 });
    if (rng.next() < 0.6) {
      tone(t, out, { freq: 2400 * p, to: 2900 * p, dur: 0.12, attack: 0.01, gain: 0.22, delay: 0.9 });
      tone(t, out, { freq: 2000 * p, to: 1700 * p, dur: 0.16, attack: 0.01, gain: 0.2, delay: 1.08 });
    }
    return 1.8;
  },

  // Bough Double arrives (M1i §2.8): a soft woody creak with a low shimmer under it.
  doubleAppears(t, out, p) {
    creak(t, out, 40 * p, 58 * p, 0.32, 0.7);
    [1, 1.5].forEach((k, i) => tone(t, out, { freq: 220 * k * p, to: 300 * k * p, dur: 0.4, attack: 0.08, gain: 0.18, delay: 0.05 + i * 0.05 }));
    return 0.5;
  },

  // One crafting swing: a tiny, quiet wooden tap. Replaces the old upgrade ratchet.
  doubleCraftHit(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 720 * p, to: 520 * p, dur: 0.035, gain: 0.7, attack: 0.002 });
    noise(t, out, { freq: 2200 * p, q: 4, dur: 0.02, gain: 0.4 });
    return 0.04;
  },

  // Job cancelled: a short descending creak.
  doubleCancelled(t, out, p) {
    return creak(t, out, 65 * p, 32 * p, 0.3, 0.7);
  },

  // Rising two-note chime.
  upgradeDone(t, out, p) {
    bell(t, out, 660 * p, 0, 0.25, 0.7);
    return bell(t, out, 990 * p, 0.11, 0.35, 0.8);
  },

  // Cinderjaw breathes (M2o §4.3): a short roaring whoosh, noise swelling and falling with a low rumble.
  cinderjawFires(t, out, p) {
    noise(t, out, { freq: 900 * p, to: 2200 * p, q: 0.7, dur: 0.45, attack: 0.06, gain: 0.9 });
    noise(t, out, { filter: 'lowpass', freq: 300 * p, dur: 0.4, attack: 0.04, gain: 0.6 });
    return tone(t, out, { type: 'sawtooth', freq: 70 * p, to: 50 * p, dur: 0.35, attack: 0.05, gain: 0.12 });
  },

  // A burn tick: a very quiet crackle, a couple of tiny high clicks.
  burnTick(t, out, p) {
    noise(t, out, { filter: 'highpass', freq: 3500 * p, dur: 0.03, gain: 0.6 });
    return noise(t, out, { filter: 'highpass', freq: 4200 * p, dur: 0.025, gain: 0.4, delay: 0.05 });
  },

  // Wildfire catches (M2o §2.3): a soft whump.
  wildfireSpread(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 700 * p, to: 200 * p, dur: 0.35, attack: 0.02, gain: 0.9 });
    return tone(t, out, { freq: 110 * p, to: 60 * p, dur: 0.3, attack: 0.01, gain: 0.5 });
  },

  // Trader (M2n §4.6, M3e §5.2): buying, a coin clink, two bright metallic taps.
  shopBuy(t, out, p) {
    bell(t, out, 2400 * p, 0, 0.18, 0.5);
    return bell(t, out, 3150 * p, 0.07, 0.25, 0.45);
  },

  // Selling: coins counted into the Druid's hand, three quick lower clinks.
  shopSell(t, out, p) {
    bell(t, out, 2050 * p, 0, 0.14, 0.4);
    bell(t, out, 2300 * p, 0.06, 0.14, 0.38);
    return bell(t, out, 1900 * p, 0.12, 0.22, 0.42);
  },

  // Undo: the clink reversed and softer, the higher tap first, falling.
  tradeUndo(t, out, p) {
    bell(t, out, 3150 * p, 0, 0.14, 0.3);
    return bell(t, out, 2100 * p, 0.08, 0.2, 0.28);
  },

  // Arriving at the cart: the small bell hanging on it, rung twice.
  traderGreet(t, out, p) {
    bell(t, out, 1180 * p, 0, 0.6, 0.45);
    return bell(t, out, 1180 * p, 0.22, 0.7, 0.35);
  },

  // Sold out: a dull wooden thunk.
  soldOut(t, out, p) {
    noise(t, out, { filter: 'lowpass', freq: 500 * p, dur: 0.1, gain: 0.7 });
    return tone(t, out, { freq: 140 * p, to: 90 * p, dur: 0.18, gain: 0.9, attack: 0.003 });
  },

  // Level 5 reached (M2m §2.6): a quick rising sparkle of bells after the upgrade chime.
  upgradeFlourish(t, out, p) {
    [1320, 1660, 1980, 2640].forEach((f, i) => bell(t, out, f * p, 0.28 + i * 0.06, 0.3, 0.45));
    return 0.28 + 3 * 0.06 + 0.3;
  },

  // Short rising shimmer, pitched by summon (Vulture lower, Squirrel higher).
  // Slow Wisp summoned (M2k §3.5): a soft airy whistle, gently rising and wavering.
  wispSummoned(t, out, p) {
    const f = C.SOUND_WISP_FREQ * p;
    tone(t, out, { freq: f, to: f * 1.35, dur: 0.5, attack: 0.12, gain: 0.35 });
    tone(t, out, { freq: f * 2.01, to: f * 2.6, dur: 0.4, attack: 0.15, gain: 0.08 });
    noise(t, out, { freq: f * 3, to: f * 4, q: 6, dur: 0.5, attack: 0.15, gain: 0.35 });
    return 0.52;
  },

  // Slow Wisp bursts (M2k §3.5): a gentle whoosh with a low, stretched chime.
  wispBursts(t, out, p) {
    noise(t, out, { freq: 1800 * p, to: 500 * p, q: 0.8, dur: 0.5, attack: 0.04, gain: 0.7 });
    tone(t, out, { freq: 330 * p, to: 300 * p, dur: 1.2, attack: 0.03, gain: 0.45, delay: 0.05 });
    tone(t, out, { freq: 330 * 2.76 * p, to: 300 * 2.76 * p, dur: 0.6, attack: 0.02, gain: 0.1, delay: 0.05 });
    return 1.25;
  },

  summon(t, out, p, data) {
    const f = (C.SOUND_SUMMON_FREQ[data.kind] ?? C.SOUND_SUMMON_FREQ.vulture) * p;
    [1, 1.5, 2, 2.5].forEach((k, i) => {
      tone(t, out, { freq: f * k, to: f * k * 1.5, dur: 0.35, attack: 0.05, gain: 0.3, delay: i * 0.04 });
    });
    noise(t, out, { filter: 'highpass', freq: 6000, dur: 0.3, attack: 0.05, gain: 0.12 });
    return 0.47;
  },

  // A dialogue opens (M5a §3.5): a soft, low chime, a warm bell over a gently swelling low fifth.
  dialogueOpen(t, out, p) {
    tone(t, out, { type: 'triangle', freq: 196 * p, dur: 1.3, attack: 0.12, gain: 0.35 });
    tone(t, out, { freq: 294 * p, dur: 1.1, attack: 0.15, gain: 0.2 });
    return bell(t, out, 392 * p, 0.02, 1.4, 0.45);
  },

  // The next dialogue line (M5a §3.5): a quiet page-turn tick, a short papery swish and a soft tap.
  dialogueAdvance(t, out, p) {
    noise(t, out, { freq: 3200 * p, to: 1400 * p, q: 1.2, dur: 0.07, attack: 0.01, gain: 0.5 });
    return tone(t, out, { type: 'triangle', freq: 1100 * p, to: 900 * p, dur: 0.03, attack: 0.002, gain: 0.25, delay: 0.04 });
  },

  // A telepathic line (Reeva): a soft breathy whisper, two airy swells of filtered noise, with a
  // faint high shimmer, instead of the page-turn tick.
  dialogueWhisper(t, out, p) {
    noise(t, out, { freq: 2600 * p, to: 4200 * p, q: 0.7, dur: 0.22, attack: 0.08, gain: 0.35 });
    noise(t, out, { freq: 3800 * p, to: 2400 * p, q: 0.8, dur: 0.26, attack: 0.1, gain: 0.25, delay: 0.14 });
    tone(t, out, { freq: 1760 * p, to: 1980 * p, dur: 0.4, attack: 0.15, gain: 0.04, delay: 0.05 });
    return 0.45;
  },
};
