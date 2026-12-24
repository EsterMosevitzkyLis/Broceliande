// Code motion for hand-drawn sprites, so the art can be single still frames (docs/ART_GUIDE.md).
// Each sprite has a motion profile (the sprites tab's motion column; blank: the usual one where it
// is used) and the profile turns what the thing is doing into a small change to how its frame is
// drawn: whole-px offsets, a small tilt (RotSprite copies made at start-up, render/sprites.js) and,
// for a death, a sink into the ground with a dither dissolve. Never a scale or a squash. A sprite
// with its own frames for an action (a walk strip) shows them, and the code motion leaves that action
// alone. The amounts are the globals' MOTION_ rows (config.js MOTION); reduced motion (the computer's
// setting, or MOTION_REDUCED) turns the ambient motion and the tilts off and every action cue down to
// 1 px. Visual only.
//
// Profiles:
//   still   nothing (scenery, search spots)
//   walker  creatures and the Druid: breathing at rest, a walk bob and a lean, an attack (lean back,
//           then a lunge; a boss or mini-boss rises and slams), the Druid's Beckoning (rising and leaning back), a hit knock-back, death
//   flyer   the Stirge, the flying Vulture: a hovering bob with a wing-beat flutter; attack, hit, death
//   hopper  the Squirrel, the map token: a hop as it runs, breathing at rest; hit, death
//   pecker  the landed Vulture: breathing, tipping forward on each peck; hit
//   floater the Slow Wisp: floating up and down, drifting from side to side
//   turret  a turret kicking back along its aim on each shot
//   spin, recoil, jaw  turret parts: spinning about the pivot, kicking back, dropping on a shot
//   scene   scene characters: breathing and a slow weight shift

import * as C from '../config.js';
import { spriteFor } from '../sprites.js';
import { drawSprite, prepareTilts } from './sprites.js';

const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => C.MOTION_REDUCED || !!reducedQuery?.matches;

// The profile a sprite moves with: its own, else `usual` (where it is used).
export const profileOf = (sp, usual) => sp.motion ?? usual;

const TAU = Math.PI * 2;
const breath = (t, period) => (1 - Math.cos((t * TAU) / period)) / 2; // 0 … 1 … 0
// An action's pulse over `time` s: a quick move out (the first quarter), then easing home.
const pulse = (age, time) => (age === null || age === undefined || age < 0 || age >= time ? 0 : age < time / 4 ? age / (time / 4) : 1 - (age - time / 4) / (time * 0.75));
const ease = (t) => t * t * (3 - 2 * t);

// The motion of a sprite with profile `profile` in state s, all optional:
//   time (s, any clock), seed (spreads things of one kind out of step), facing (±1),
//   moving, distance (px walked), walkFrames (it has its own walk frames), loopFrames (its own loop,
//   a wingbeat: the code flutter stops),
//   windup (0 … 1 through an attack's wind-up), strikeAge (s since the blow or bite landed), heavy
//   (a boss or mini-boss), beckon (0 … 1: the Druid's arms half or fully up), hitAge (s since hit), death (0 … 1 of dying),
//   aim (rad, a turret's), fireAge (s since it fired)
// → { dx, dy (whole px), tilt (degrees, + leans toward where it faces), dissolve (0 … 1), sink
//   (it is going into the ground: clip at its feet), angle (rad, a spin), kick (px back along aim) }.
export function spriteMotion(profile, s = {}) {
  const M = C.MOTION;
  const f = s.facing ?? 1;
  const t = (s.time ?? 0) + (s.seed ?? 0);
  const amb = { dx: 0, dy: 0, tilt: 0 }; // ambient: off with reduced motion
  const act = { dx: 0, dy: 0, tilt: 0 }; // action cues: down to 1 px with reduced motion
  const out = { dissolve: 0, sink: false, angle: 0, kick: 0 };

  const attack = () => {
    const heavy = !!s.heavy;
    if (s.windup !== null && s.windup !== undefined) {
      const w = ease(Math.min(1, Math.max(0, s.windup)));
      act.dx -= (heavy ? M.BOSS_BACK : M.ATTACK_BACK) * w * f;
      act.tilt -= (heavy ? M.BOSS_TILT : M.ATTACK_TILT) * w;
      if (heavy) act.dy -= M.BOSS_RISE * w;
    }
    const p = pulse(s.strikeAge, heavy ? M.BOSS_SLAM_TIME : M.ATTACK_TIME);
    if (p > 0) {
      act.dx += (heavy ? M.BOSS_SLAM : M.ATTACK_LUNGE) * p * f;
      act.tilt += (heavy ? M.BOSS_TILT : M.ATTACK_TILT) * p;
      if (heavy) act.dy += M.BOSS_SLAM_DROP * p;
    }
    return s.windup > 0 || p > 0;
  };
  const hit = () => {
    if (s.hitAge >= 0 && s.hitAge < M.HIT_TIME) act.dx -= M.HIT_KNOCK * (1 - s.hitAge / M.HIT_TIME) * f;
  };
  const death = (sink) => {
    if (!(s.death > 0)) return;
    out.dissolve = Math.min(1, s.death);
    act.dy += M.DEATH_SINK * Math.min(1, s.death);
    out.sink = sink;
  };
  const rest = (amount, period) => { amb.dy -= amount * breath(t, period); };

  switch (profile) {
    case 'walker': {
      const attacking = attack();
      if (s.moving) {
        if (!s.walkFrames) {
          amb.dy -= M.WALK_BOB * Math.abs(Math.sin((Math.PI * (s.distance ?? 0)) / M.WALK_STEP));
          amb.tilt += M.WALK_LEAN;
        }
      } else if (!attacking && !(s.beckon > 0)) {
        rest(M.IDLE_BREATH, M.IDLE_PERIOD);
      }
      if (s.beckon > 0) { // the Beckoning: whole px up and a lean back, held through each step
        act.dy -= Math.round(M.BECKON_RISE * s.beckon);
        act.tilt -= M.BECKON_TILT * s.beckon;
      }
      hit();
      death(true);
      break;
    }
    case 'flyer':
      amb.dy -= M.HOVER_BOB * Math.sin((t * TAU) / M.HOVER_PERIOD);
      if (!s.loopFrames) amb.dy -= M.FLUTTER * (Math.sin(t * TAU * M.FLUTTER_RATE) > 0 ? 1 : 0);
      attack();
      hit();
      death(false);
      break;
    case 'hopper':
      if (s.moving && !s.walkFrames) amb.dy -= M.HOP * Math.abs(Math.sin((Math.PI * (s.distance ?? 0)) / M.HOP_STEP));
      else if (!s.moving) rest(M.IDLE_BREATH, M.IDLE_PERIOD);
      hit();
      death(true);
      break;
    case 'pecker': {
      const p = s.strikeAge >= 0 && s.strikeAge < M.PECK_TIME ? Math.sin((Math.PI * s.strikeAge) / M.PECK_TIME) : 0;
      act.tilt += M.PECK_TILT * p;
      if (p === 0) rest(M.IDLE_BREATH, M.IDLE_PERIOD);
      hit();
      death(true);
      break;
    }
    case 'floater':
      amb.dy -= M.FLOAT_BOB * Math.sin((t * TAU) / M.FLOAT_PERIOD);
      amb.dx += M.FLOAT_DRIFT * Math.sin((t * TAU) / M.FLOAT_DRIFT_PERIOD);
      break;
    case 'scene':
      rest(M.SCENE_BREATH, M.SCENE_PERIOD);
      amb.dx += M.SCENE_SHIFT * Math.sin((t * TAU) / M.SCENE_SHIFT_PERIOD);
      break;
    case 'turret':
    case 'recoil': {
      const k = s.fireAge >= 0 && s.fireAge < M.RECOIL_TIME ? 1 - s.fireAge / M.RECOIL_TIME : 0;
      const back = (profile === 'turret' ? M.RECOIL : M.HEAD_KICK) * k;
      act.dx -= Math.cos(s.aim ?? -Math.PI / 2) * back;
      act.dy -= Math.sin(s.aim ?? -Math.PI / 2) * back;
      out.kick = M.HEAD_KICK * k;
      break;
    }
    case 'spin':
      out.angle = reducedMotion() ? 0 : (t * M.SPIN_SPEED * TAU) % TAU;
      break;
    case 'jaw':
      if (s.fireAge >= 0 && s.fireAge < M.JAW_TIME) act.dy += M.JAW_DROP * (1 - s.fireAge / M.JAW_TIME);
      break;
    default: // still
      break;
  }

  if (reducedMotion()) {
    const one = (v) => Math.sign(Math.round(v)); // a cue of at most 1 px
    out.kick = Math.min(1, Math.round(out.kick));
    return { ...out, dx: one(act.dx), dy: one(act.dy), tilt: 0 };
  }
  return { ...out, dx: Math.round(amb.dx + act.dx), dy: Math.round(amb.dy + act.dy), tilt: amb.tilt + act.tilt, kick: Math.round(out.kick) };
}

// The profiles that tilt (a lean, a wind-up, a peck).
const TILTING = new Set(['walker', 'flyer', 'pecker']);

// Makes the tilted copies of every creature, Druid and summon sprite that leans when the art loads
// (boot.js), so the first lean doesn't stall. Others are made on first use.
export function prepareMotion() {
  for (const job of motionJobs()) job();
}

// The same as small jobs, one per sprite to tilt (the loading screen counts them and paints between, H3).
export function motionJobs() {
  const jobs = [];
  const uses = [
    ...Object.values(C.ENEMY_TYPES).map((t) => [t.sprite, t.flying ? 'flyer' : 'walker']),
    ...Object.values(C.DRUID_SPRITES ?? {}).map((id) => [id, 'walker']),
    [C.SUMMON_TYPES.vulture?.sprite, 'pecker'], [C.SUMMON_TYPES.vulture?.spriteFlying, 'flyer'],
  ];
  const done = new Set();
  for (const [id, usual] of uses) {
    const sp = spriteFor(id);
    if (!sp || done.has(id) || !TILTING.has(profileOf(sp, usual))) continue;
    done.add(id);
    for (let f = 0; f < sp.frames; f++) jobs.push(() => prepareTilts(sp, f));
  }
  return jobs;
}

// Draws frame `frame` of sp with its anchor at (x, y), moved by its profile (profileOf(sp, usual))
// in state s; opts as for drawSprite (facing, tints, multiply, keys, size). Returns the motion.
export function drawMovingSprite(ctx, sp, frame, x, y, usual, s, opts = {}) {
  const m = spriteMotion(profileOf(sp, usual), { facing: opts.facing, loopFrames: sp.frames > 1 && !!sp.fps, ...s });
  drawSprite(ctx, sp, frame, x + m.dx, y + m.dy, { ...opts, tilt: m.tilt, dissolve: m.dissolve, ground: m.sink ? y : null });
  return m;
}
