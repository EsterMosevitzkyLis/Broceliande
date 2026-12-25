// Reference and completeness checks on the loaded tabs (M2j §4.2), before the data is applied.
// Adds { tab, row, column, message } problems to problems.errors / problems.warnings. The existing
// per-level start-up checks (candidates, corridors, zones, Ogre widths…) run later, on the applied
// data, as before.

import { RESOURCE_IDS, SUMMON_KINDS, SLOT_TYPES, NODE_TYPES, PLACE_PALETTES, TRADER_LINE_KINDS, TRADER_TABLES, POTION_TIERS, POTION_USES, POTION_LIQUID, isVillageRow, spriteList, ART_SLOTS, itemMarkSlot } from '../config.js';
import { GLOBAL_TYPES, DRUID_KEYS, MOTION_PROFILES } from './schema.js';

const ENEMY_ROLES = ['swarm', 'brute', 'miniboss', 'flyer', 'boss', 'warrior', 'ranged', 'support', 'egg']; // M3b §1, M6b §4.1, §5.1
import { STAT_KEYS } from '../stats.js';

// maps: each level's map file (M4a §1.3; a missing one is already an error from loadMaps).
export function validateTables(t, problems, maps = {}) {
  const err = (tab, row, column, message) => problems.errors.push({ tab, row: row?._row ?? row ?? '', column, message });
  const warn = (tab, row, column, message) => problems.warnings.push({ tab, row: row?._row ?? row ?? '', column, message });

  // IDs unique within a tab; returns the set.
  const ids = (tab, col = 'id') => {
    const seen = new Set();
    for (const r of t[tab]) {
      if (r[col] === undefined) continue;
      if (seen.has(r[col])) err(tab, r, col, `duplicate ${col} "${r[col]}"`);
      seen.add(r[col]);
    }
    return seen;
  };
  const known = (tab, r, col, set, what) => {
    if (r[col] !== undefined && !set.has(r[col])) err(tab, r, col, `unknown ${what} "${r[col]}"`);
  };

  // globals and druid: every key present.
  for (const [tab, keys] of [['globals', GLOBAL_TYPES], ['druid', DRUID_KEYS]]) {
    const present = ids(tab, 'key');
    for (const k of Object.keys(keys)) if (!present.has(k)) err(tab, '', 'key', `missing setting ${k}`);
  }

  // resources: exactly the ones the game draws (icons, HUD).
  const resources = ids('resources');
  for (const id of RESOURCE_IDS) if (!resources.has(id)) err('resources', '', 'id', `missing resource ${id}`);
  for (const r of t.resources) if (!RESOURCE_IDS.includes(r.id)) err('resources', r, 'id', `unknown resource "${r.id}" (the game only draws ${RESOURCE_IDS.join(', ')})`);
  // M3e §2.1: kind is material or currency; currency (gold) is never part of a cost.
  for (const r of t.resources) if (!['material', 'currency'].includes(r.kind)) err('resources', r, 'kind', 'kind must be material or currency');
  const currencies = new Set(t.resources.filter((r) => r.kind === 'currency').map((r) => r.id));
  const resourceColumns = (tab, r, prefix, suffixes) => {
    for (const col of Object.keys(r)) {
      const m = col.match(new RegExp(`^${prefix}([a-zA-Z0-9]+)${suffixes}$`));
      if (m && !resources.has(m[1])) err(tab, r, col, `unknown resource "${m[1]}" in the column name`);
      else if (m && prefix === 'cost_' && currencies.has(m[1]) && r[col]) err(tab, r, col, `${m[1]} is a currency and can't be part of a cost`);
    }
  };

  // features
  const features = ids('features');
  for (const r of t.features) {
    known('features', r, 'mainResource', resources, 'resource');
    resourceColumns('features', r, '', '_(min|max)');
    for (const res of resources) {
      const lo = r[`${res}_min`];
      const hi = r[`${res}_max`];
      if ((lo === undefined) !== (hi === undefined)) err('features', r, `${res}_min`, `${res}_min and ${res}_max must both be set or both blank`);
      else if (lo > hi) err('features', r, `${res}_min`, `${res}_min is more than ${res}_max`);
    }
    // sprite_<region>: a known region in the column name, known sprite ids in the cell.
    for (const col of Object.keys(r)) {
      const m = col.match(/^sprite_(.+)$/);
      if (!m) continue;
      if (!t.regions.some((g) => g.id === m[1])) err('features', r, col, `unknown region "${m[1]}" in the column name`);
      for (const id of spriteList(r[col])) if (!t.sprites.some((s) => s.id === id)) err('features', r, col, `unknown sprite "${id}"`);
    }
  }

  // enemies and drops
  // Sprites: sizes positive, one way of animating at most, drawn facing left or right.
  const sprites = ids('sprites');
  for (const r of t.sprites) {
    for (const c of ['frames', 'frameW', 'frameH', 'scale', 'stride', 'fps']) if (r[c] !== undefined && !(r[c] > 0)) err('sprites', r, c, 'must be above 0');
    if (r.stride !== undefined && r.fps !== undefined) err('sprites', r, 'fps', 'give stride (a mover) or fps (a loop), not both');
    if (r.loop !== undefined && r.loop !== 'pingpong') err('sprites', r, 'loop', 'loop must be blank (forward) or pingpong');
    if (r.frameAnchorX !== undefined) {
      const xs = String(r.frameAnchorX).split(/[\s,]+/).filter(Boolean).map(Number); // spaces (commas still read for now)
      if (xs.length !== r.frames || xs.some((v) => !Number.isFinite(v))) err('sprites', r, 'frameAnchorX', `give ${r.frames} numbers separated by spaces, one per frame (e.g. 35 31 27)`);
    }
    if (!['left', 'right'].includes(r.facing)) err('sprites', r, 'facing', 'facing must be left or right');
    // Pixel scale policy (docs/ART_GUIDE.md): world art is drawn 1:1, one art pixel per world pixel.
    if (r.scale !== undefined && r.scale !== 1) warn('sprites', r, 'scale', `${r.id}: scale is ${r.scale}, but world art is drawn 1:1 (scale 1); redraw it at the size it should show`);
    if (r.motion !== undefined && !MOTION_PROFILES.includes(r.motion)) err('sprites', r, 'motion', `unknown motion "${r.motion}" (${MOTION_PROFILES.join(', ')})`);
  }
  // druid: his sprite keys name known sprites.
  for (const r of t.druid) {
    if (DRUID_KEYS[r.key] === 'sprite' && r.value !== undefined && !sprites.has(r.value)) err('druid', r, 'value', `${r.key}: unknown sprite "${r.value}"`);
    // The Beckoning's strip (A7): 2 frames, arms half up and fully up, the size of his still.
    if (r.key === 'spriteBeckon' && r.value !== undefined && sprites.has(r.value)) {
      const b = t.sprites.find((s) => s.id === r.value);
      const still = t.sprites.find((s) => s.id === t.druid.find((d) => d.key === 'sprite')?.value);
      if (b.frames !== 2) warn('druid', r, 'value', `spriteBeckon ${r.value} has ${b.frames} frames, expected 2 (arms half up, arms fully up)`);
      if (still && (b.frameW !== still.frameW || b.frameH !== still.frameH)) warn('druid', r, 'value', `spriteBeckon ${r.value} is ${b.frameW} x ${b.frameH}, his still is ${still.frameW} x ${still.frameH}`);
    }
  }
  // decor: sprite_<region> columns name known regions and sprites (the kinds are checked at start-up).
  ids('decor');
  for (const r of t.decor) {
    for (const col of Object.keys(r)) {
      const m = col.match(/^sprite_(.+)$/);
      if (!m) continue;
      if (!t.regions.some((g) => g.id === m[1])) err('decor', r, col, `unknown region "${m[1]}" in the column name`);
      for (const id of spriteList(r[col])) if (!sprites.has(id)) err('decor', r, col, `unknown sprite "${id}"`);
    }
  }
  // Hand-drawn looks named elsewhere: known sprites, tints as colours.
  const colour = (tab, r, col) => { if (r[col] !== undefined && !/^#[0-9a-fA-F]{6}$/.test(r[col])) err(tab, r, col, 'a tint is a colour like #c8a080'); };
  for (const r of t.turrets) {
    for (const c of ['sprite', 'head']) known('turrets', r, c, sprites, 'sprite');
    colour('turrets', r, 'tint');
    if (r.head !== undefined && r.sprite === undefined && !r.baseType) err('turrets', r, 'head', 'a head needs a sprite (its base) too');
    for (const id of spriteList(r.parts)) if (!sprites.has(id)) err('turrets', r, 'parts', `unknown sprite "${id}"`);
    if (r.parts !== undefined && r.sprite === undefined && !r.baseType) err('turrets', r, 'parts', 'parts need a sprite (its base) too');
  }
  for (const r of t.summons) for (const c of ['sprite', 'spriteFlying']) known('summons', r, c, sprites, 'sprite');
  // art: a known slot per row (config.js ART_SLOTS, or an item mark's), known sprites and regions,
  // tints as colours.
  const slots = new Set([...ART_SLOTS, ...t.items.map((r) => itemMarkSlot(r.iconMark))]);
  ids('art');
  for (const r of t.art ?? []) {
    if (!slots.has(r.id)) err('art', r, 'id', `unknown art slot "${r.id}"`);
    for (const col of Object.keys(r)) {
      const m = col.match(/^(sprite|tint)(_(.+))?$/);
      if (!m) continue;
      if (m[3] && !t.regions.some((g) => g.id === m[3])) err('art', r, col, `unknown region "${m[3]}" in the column name`);
      if (m[1] === 'sprite') known('art', r, col, sprites, 'sprite');
      else colour('art', r, col);
    }
  }
  const enemies = ids('enemies');
  for (const r of t.enemies) known('enemies', r, 'sprite', sprites, 'sprite');
  for (const r of t.drops) {
    known('drops', r, 'enemy', enemies, 'enemy');
    known('drops', r, 'resource', resources, 'resource');
    if (r.chance < 0 || r.chance > 1) err('drops', r, 'chance', 'chance must be between 0 and 1');
    if (r.min > r.max) err('drops', r, 'min', 'min is more than max');
  }
  // Variant rows (M2l §1.1) inherit their blank cells from a base row, so the checks below run on
  // the merged row; base rows need every stat themselves.
  const enemyRows = Object.fromEntries(t.enemies.map((r) => [r.id, r]));
  for (const r of t.enemies) {
    if (r.baseType !== undefined) {
      const base = enemyRows[r.baseType];
      if (!base) err('enemies', r, 'baseType', `unknown enemy "${r.baseType}"`);
      else if (base.baseType !== undefined) err('enemies', r, 'baseType', `"${r.baseType}" is itself a variant; name its base row`);
      continue;
    }
    for (const c of ['hp', 'speed', 'radius', 'damage', 'attackInterval', 'meleeSlots', 'hitHeight', 'role']) {
      if (c === 'radius' && r.sprite !== undefined) continue; // blank: half its sprite's frame width
      if (r[c] === undefined) err('enemies', r, c, 'a value is required (only variant rows with a baseType may leave it blank)');
    }
    if (r.role !== undefined && !ENEMY_ROLES.includes(r.role)) err('enemies', r, 'role', `role must be one of ${ENEMY_ROLES.join(', ')}`);
  }
  for (const r of t.enemies) {
    const m = { ...enemyRows[r.baseType], ...r };
    if (m.flying && m.flyHeight === undefined) err('enemies', r, 'flyHeight', 'a flying enemy needs flyHeight');
    if ((m.splashRatio === undefined) !== (m.splashRadius === undefined)) err('enemies', r, 'splashRatio', 'splashRatio and splashRadius must both be set or both blank');
    if (m.role === 'ranged' && !(m.attackRange > 0)) err('enemies', r, 'attackRange', 'a ranged enemy needs an attackRange'); // M6b §4.2
    if ((m.venomDps === undefined) !== (m.venomDuration === undefined)) err('enemies', r, 'venomDps', 'venomDps and venomDuration must both be set or both blank');
    else if (m.venomDps !== undefined && !(m.venomDps > 0 && m.venomDuration > 0)) err('enemies', r, 'venomDps', 'venomDps and venomDuration must be above 0');
  }

  // turrets: levels 1, 2, 3… per turret; cloud attacks need their cloud values; corrosion (M2m §2.4) is a cloud's.
  const turretLevels = {};
  const baseRow = (r) => t.turrets.find((x) => x.turret === r.baseType && x.level === r.level && x.baseType === undefined) ?? {};
  for (const raw of t.turrets) {
    resourceColumns('turrets', raw, 'cost_', '');
    (turretLevels[raw.turret] ??= []).push(raw);
    const r = raw.baseType ? { ...baseRow(raw), ...raw } : raw; // M3c §4.1: a variant as merged with its base
    if (!['projectile', 'cloud', 'cone', 'wall'].includes(r.attack)) err('turrets', r, 'attack', `attack must be projectile, cloud, cone or wall, not "${r.attack}"`);
    if ((r.attack === 'projectile' || r.attack === 'cloud') && r.projectileSpeed === undefined) err('turrets', r, 'projectileSpeed', 'a projectile or cloud turret needs a value');
    // M6d §2.6: a wall turret (the Scale Bulwark) needs its wall values and reach; thornsRatio is optional.
    if (r.attack === 'wall') {
      for (const c of ['wallHp', 'wallRegrow', 'reach']) if (!(r[c] > 0)) err('turrets', r, c, 'a wall turret needs a value above 0');
    } else {
      for (const c of ['damage', 'fireInterval', 'range']) if (r[c] === undefined) err('turrets', r, c, 'a firing turret needs a value');
    }
    if (r.thornsRatio !== undefined && r.attack !== 'wall') err('turrets', r, 'thornsRatio', 'only a wall turret has thorns');
    // M2o §3.1: a cone (Cinderjaw) needs its cone and burn values; spreadRadius (Wildfire) is optional.
    if (r.attack === 'cone') {
      for (const c of ['coneAngle', 'burnDuration', 'burnTick', 'burnTickDamage']) if (r[c] === undefined) err('turrets', r, c, 'a cone turret needs a value');
    }
    if (r.spreadRadius !== undefined && r.attack !== 'cone') err('turrets', r, 'spreadRadius', 'only a cone turret spreads fire');
    if (r.attack === 'cloud') {
      for (const c of ['cloudRadius', 'cloudDuration', 'cloudTick', 'cloudTickDamage']) if (r[c] === undefined) err('turrets', r, c, 'a cloud turret needs a value');
    }
    if (!(r.hp > 0)) err('turrets', r, 'hp', 'every turret level needs its hp (M6b §2.1)');
    if (r.targets !== undefined && r.targets < 1) err('turrets', r, 'targets', 'targets must be 1 or more');
    if ((r.corrodeMult === undefined) !== (r.corrodeLinger === undefined)) err('turrets', r, 'corrodeMult', 'corrodeMult and corrodeLinger go together');
    if (r.corrodeMult !== undefined && r.attack !== 'cloud') err('turrets', r, 'corrodeMult', 'only a cloud turret can corrode');
  }
  for (const [id, rows] of Object.entries(turretLevels)) {
    rows.forEach((r, i) => { if (r.level !== i + 1) err('turrets', r, 'level', `${id}'s levels must be 1, 2, 3… in order`); });
  }
  if (!turretLevels.sprinkler) err('turrets', '', 'turret', 'missing the sprinkler (its range sets lane coverage)');

  // summons: the kinds the game has.
  const summons = ids('summons');
  for (const k of SUMMON_KINDS) if (!summons.has(k)) err('summons', '', 'id', `missing summon ${k}`);
  for (const r of t.summons) {
    if (!SUMMON_KINDS.includes(r.id)) err('summons', r, 'id', `unknown summon "${r.id}" (the game has ${SUMMON_KINDS.join(', ')})`);
    if (r.key !== undefined && r.key.length !== 1) err('summons', r, 'key', 'key must be a single character');
    resourceColumns('summons', r, 'cost_', '');
  }
  // The Slow Wisp's values (M2k §3.6): all needed.
  const wisp = t.summons.find((r) => r.id === 'slowWisp');
  if (wisp) {
    for (const col of ['speed', 'max', 'radius', 'burstRadius', 'slowMult', 'slowDuration']) {
      if (wisp[col] === undefined) err('summons', wisp, col, `the Slow Wisp needs ${col}`);
    }
  }

  // stats and items
  const stats = ids('stats', 'stat');
  for (const r of t.stats) if (!STAT_KEYS.includes(r.stat)) err('stats', r, 'stat', `unknown stat "${r.stat}" (the game has ${STAT_KEYS.join(', ')})`);
  ids('items');
  for (const r of t.items) {
    if (!SLOT_TYPES[r.slot]) err('items', r, 'slot', `unknown slot "${r.slot}"`);
    if (![0, 1, 2, 3].includes(r.rarity)) err('items', r, 'rarity', 'rarity must be 0 (Common), 1 (Uncommon), 2 (Rare) or 3 (Very Rare)');
    if (r.price !== undefined && !(r.price > 0)) err('items', r, 'price', 'price must be above 0 (or blank: its rarity default)');
    for (const col of Object.keys(r)) {
      const m = col.match(/^effect(\d+)_stat$/);
      if (!m) continue;
      const n = m[1];
      if (!stats.has(r[col])) err('items', r, col, `unknown stat "${r[col]}" (see the stats tab)`);
      if (r[`effect${n}_op`] !== 'add' && r[`effect${n}_op`] !== 'mult') err('items', r, `effect${n}_op`, 'op must be add or mult');
      if (r[`effect${n}_value`] === undefined) err('items', r, `effect${n}_value`, 'a value is required');
    }
  }

  // regions (M3a §1.1): unique orders, a loss between 0 and 1, counts of 0 or more.
  const regions = ids('regions');
  const orders = new Set();
  for (const r of t.regions) {
    if (orders.has(r.order)) err('regions', r, 'order', `two regions with order ${r.order}`);
    orders.add(r.order);
    if (!(r.deathLossPct >= 0 && r.deathLossPct <= 1)) err('regions', r, 'deathLossPct', 'deathLossPct must be between 0 and 1');
    for (const col of ['traders', 'tinkers']) if (r[col] < 0) err('regions', r, col, `${col} must be 0 or more`);
  }
  if (!t.regions.length) err('regions', '', 'id', 'no regions');
  for (const r of t.enemies) known('enemies', r, 'region', regions, 'region'); // M3b §1: blank = every region

  // levels: each battle level has its map file (M4a §1.1, checked by loadMaps), waves and a
  // stepBudget; a village row (M6a §2.2) has none of them, only a row and a trader (checked below).
  const levels = ids('levels');
  for (const r of t.levels) {
    known('levels', r, 'region', regions, 'region');
    if (!NODE_TYPES[r.nodeType]) err('levels', r, 'nodeType', `unknown node type "${r.nodeType}" (${Object.keys(NODE_TYPES).join(', ')})`);
    for (const col of Object.keys(r)) {
      const m = col.match(/^mix_(.+)$/);
      if (m && !features.has(m[1])) err('levels', r, col, `unknown feature "${m[1]}" in the column name`);
    }
  }
  for (const reg of regions) if (!t.levels.some((l) => l.region === reg)) err('levels', '', 'region', `region ${reg} has no levels`);

  // groundTextures: a region or a level per row, settings in range, and every setting a named
  // texture needs once a level's row is merged over its region's.
  ids('groundTextures');
  const textureRow = (id) => t.groundTextures.find((r) => r.id === id) ?? {};
  for (const r of t.groundTextures) {
    if (!regions.has(r.id) && !levels.has(r.id)) err('groundTextures', r, 'id', `"${r.id}" is neither a region nor a level`);
    if (r.transitionStyle !== undefined && !['dither', 'smooth'].includes(r.transitionStyle)) err('groundTextures', r, 'transitionStyle', 'transitionStyle must be dither or smooth');
    for (const c of ['groundTint', 'patchATint', 'patchBTint', 'laneTint', 'mireTint']) if (r[c] !== undefined && !/^#[0-9a-fA-F]{6}$/.test(r[c])) err('groundTextures', r, c, 'a tint is a colour like #c8a080');
    for (const c of ['groundOpacity', 'patchAOpacity', 'patchBOpacity', 'laneOpacity', 'mireOpacity', 'patchACoverage', 'patchBCoverage']) if (r[c] !== undefined && !(r[c] >= 0 && r[c] <= 1)) err('groundTextures', r, c, `${c} must be between 0 and 1`);
    for (const c of ['patchScale']) if (r[c] !== undefined && !(r[c] > 0)) err('groundTextures', r, c, `${c} must be above 0`);
    for (const c of ['patchTransition', 'laneFadeWidth', 'laneEdgeNoise']) if (r[c] !== undefined && !(r[c] >= 0)) err('groundTextures', r, c, `${c} must be 0 or more`);
  }
  for (const r of t.levels.filter((l) => !isVillageRow(l))) {
    const s = { ...textureRow(r.region), ...textureRow(r.id) };
    const need = (cols, why) => { for (const c of cols) if (s[c] === undefined) err('groundTextures', textureRow(r.id).id ? textureRow(r.id) : textureRow(r.region), c, `${r.id}: ${c} is needed ${why}`); };
    if (s.ground || s.lane) need(['transitionStyle'], 'with a ground or lane texture');
    if (s.ground && (s.patchA || s.patchB)) need(['patchScale', 'patchTransition'], 'with a patch texture');
    if (s.ground && s.patchA) need(['patchACoverage'], 'with patchA');
    if (s.ground && s.patchB) need(['patchBCoverage'], 'with patchB');
    if (s.lane) need(['laneFadeWidth', 'laneEdgeNoise'], 'with a lane texture');
  }
  const laneIds = (level) => new Set((maps[level]?.lanes ?? []).map((l) => l.id));

  // waves and spawns
  const waveKeys = new Set();
  const waveCounts = {};
  for (const r of t.waves) {
    known('waves', r, 'level', levels, 'level');
    const key = `${r.level}:${r.wave}`;
    if (waveKeys.has(key)) err('waves', r, 'wave', `duplicate wave ${r.wave} of ${r.level}`);
    waveKeys.add(key);
    waveCounts[r.level] = (waveCounts[r.level] ?? 0) + 1;
    if (r.wave !== waveCounts[r.level]) err('waves', r, 'wave', `${r.level}'s waves must be numbered 1, 2, 3… in order`);
  }
  const spawned = new Set();
  for (const r of t.spawns) {
    known('spawns', r, 'level', levels, 'level');
    known('spawns', r, 'type', enemies, 'enemy');
    if (r.level !== undefined && r.wave !== undefined && !waveKeys.has(`${r.level}:${r.wave}`)) err('spawns', r, 'wave', `${r.level} has no wave ${r.wave} in the waves tab`);
    if (r.lane !== undefined && r.lane !== 'random' && levels.has(r.level) && !laneIds(r.level).has(r.lane)) {
      err('spawns', r, 'lane', `unknown lane "${r.lane}" in ${r.level} (${[...laneIds(r.level)].join(', ')} or random)`);
    }
    if (r.count < 1) err('spawns', r, 'count', 'count must be at least 1');
    if (r.t < 0) err('spawns', r, 't', 't must be 0 or more');
    spawned.add(`${r.level}:${r.wave}`);
  }
  for (const r of t.waves) if (!spawned.has(`${r.level}:${r.wave}`)) err('waves', r, 'wave', `wave ${r.wave} of ${r.level} has no spawns`);

  // palettes
  const palettes = ids('palettes', 'level');
  // Rows are non-combat places (M2n §1: the trader scene); a level's palette is in its map file (M4a §0).
  for (const r of t.palettes) known('palettes', r, 'level', new Set(PLACE_PALETTES), 'place (a battle level has its palette in its map file)');
  for (const id of PLACE_PALETTES) if (!palettes.has(id)) err('palettes', '', 'level', `missing the "${id}" palette`);

  // turrets (M3c §4.1): base rows need every stat; a variant names a known base type, at the same levels,
  // and a known region.
  for (const r of t.turrets) {
    if (r.baseType !== undefined) {
      if (!t.turrets.some((x) => x.turret === r.baseType && x.baseType === undefined)) err('turrets', r, 'baseType', `unknown base turret "${r.baseType}"`);
      else if (!t.turrets.some((x) => x.turret === r.baseType && x.level === r.level)) err('turrets', r, 'level', `${r.baseType} has no level ${r.level}`);
      known('turrets', r, 'region', regions, 'region');
      continue;
    }
    // damage, fireInterval and range: a firing turret's (checked above; M6d: a wall turret has none).
    for (const c of ['attack', 'time', 'muzzleHeight']) if (r[c] === undefined) err('turrets', r, c, 'a value is required (only variant rows with a baseType may leave it blank)');
  }
  for (const r of t.trade) for (const reg of (r.regions ?? '').split(',').map((x) => x.trim()).filter(Boolean)) if (!regions.has(reg)) err('trade', r, 'regions', `unknown region "${reg}"`);

  // trade (M2n §3.1): one row per material, stock ranges in order, positive values.
  ids('trade', 'resource');
  for (const r of t.trade) {
    known('trade', r, 'resource', resources, 'resource');
    if (r.baseValue <= 0) err('trade', r, 'baseValue', 'baseValue must be above 0');
    if (r.stockMin < 0 || r.stockMax < r.stockMin) err('trade', r, 'stockMax', 'need 0 ≤ stockMin ≤ stockMax');
  }
  for (const id of RESOURCE_IDS) if (!currencies.has(id) && !t.trade.some((r) => r.resource === id)) err('trade', '', 'resource', `missing resource ${id}`); // M3e: gold isn't bartered

  // traderProfiles (M3e §3.1): unique ids, a `default`, names, known regions, positive multipliers;
  // enough profiles for every region's Traders (else some repeat).
  const profiles = ids('traderProfiles');
  if (!profiles.has('default')) err('traderProfiles', '', 'id', 'missing the "default" profile');
  const profileRegions = (r) => (r.regions ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  for (const r of t.traderProfiles) {
    if (r.id !== 'default' && !r.name) err('traderProfiles', r, 'name', 'a trader needs a name');
    for (const reg of profileRegions(r)) if (!regions.has(reg)) err('traderProfiles', r, 'regions', `unknown region "${reg}"`);
    for (const c of ['itemPriceMult', 'patternPriceMult', 'itemBuyMult']) if (!(r[c] > 0)) err('traderProfiles', r, c, `${c} must be above 0`);
  }
  const villageTraders = t.levels.filter(isVillageRow).map((r) => r.trader); // M6a §2.4: met only in their village
  for (const reg of t.regions) {
    const n = t.traderProfiles.filter((r) => r.id !== 'default' && !villageTraders.includes(r.id) && (!profileRegions(r).length || profileRegions(r).includes(reg.id))).length;
    if (n < (reg.traders ?? 0)) warn('traderProfiles', '', 'regions', `only ${n} profiles for ${reg.id}'s ${reg.traders} Traders: some will repeat`);
  }
  // traderTables (M3e §3.2): known traders and tables, counts 0 or more, item and pattern
  // rarities 0-3, weights 0 or more; `default` has every table.
  for (const r of t.traderTables) {
    known('traderTables', r, 'trader', profiles, 'trader');
    if (!TRADER_TABLES.includes(r.table)) err('traderTables', r, 'table', `table must be one of ${TRADER_TABLES.join(', ')}`);
    if (r.weight < 0) err('traderTables', r, 'weight', 'weight must be 0 or more');
    // Potions §7: potion and recipe tiers are ranks; traders sell Faint and Potent potions only.
    const [lo, hi] = r.table === 'itemRarity' || r.table === 'patternRarity' ? [0, 3]
      : r.table === 'potionTier' ? [1, 2] : r.table === 'recipeTier' ? [1, 4] : [0, Infinity];
    if (r.value < lo || r.value > hi) err('traderTables', r, 'value', `${r.table} values must be ${hi === Infinity ? '0 or more' : `${lo}-${hi}`}`);
  }
  for (const table of TRADER_TABLES) {
    if (!t.traderTables.some((r) => r.trader === 'default' && r.table === table && r.weight > 0)) err('traderTables', '', 'table', `default has no ${table} table`);
  }
  // traderStock (M3e §3.3): known traders and materials, one row per pair, ranges in order.
  const stockPairs = new Set();
  for (const r of t.traderStock) {
    known('traderStock', r, 'trader', profiles, 'trader');
    if (!resources.has(r.resource) || currencies.has(r.resource)) err('traderStock', r, 'resource', `unknown material "${r.resource}"`);
    if (stockPairs.has(`${r.trader}:${r.resource}`)) err('traderStock', r, 'resource', `duplicate ${r.trader} ${r.resource}`);
    stockPairs.add(`${r.trader}:${r.resource}`);
    if (r.stockMin < 0 || r.stockMax < r.stockMin) err('traderStock', r, 'stockMax', 'need 0 ≤ stockMin ≤ stockMax');
    if (!(r.priceMin > 0) || r.priceMax < r.priceMin) err('traderStock', r, 'priceMax', 'need 0 < priceMin ≤ priceMax');
  }
  // debugLoadouts: known regions and resources, one row per pair, amounts of 0 or more.
  const loadoutPairs = new Set();
  for (const r of t.debugLoadouts) {
    known('debugLoadouts', r, 'region', regions, 'region');
    known('debugLoadouts', r, 'resource', resources, 'resource');
    if (loadoutPairs.has(`${r.region}:${r.resource}`)) err('debugLoadouts', r, 'resource', `duplicate ${r.region} ${r.resource}`);
    loadoutPairs.add(`${r.region}:${r.resource}`);
    if (r.amount < 0) err('debugLoadouts', r, 'amount', 'amount must be 0 or more');
  }
  // traders (M2n §4.5, M3e §7): known kinds and traders, and a generic line of each kind.
  for (const r of t.traders) {
    if (!TRADER_LINE_KINDS.includes(r.kind)) err('traders', r, 'kind', `kind must be one of ${TRADER_LINE_KINDS.join(', ')}`);
    known('traders', r, 'trader', profiles, 'trader');
  }
  for (const kind of TRADER_LINE_KINDS) if (!t.traders.some((r) => r.kind === kind && !r.trader)) err('traders', '', 'kind', `no ${kind} rows for any trader (trader blank)`);

  // recipes (M2p §5.1): one per item, known item IDs, known cost resources, a positive pattern weight.
  const itemIds = new Set(t.items.map((r) => r.id));
  ids('recipes', 'item');
  for (const r of t.recipes) {
    known('recipes', r, 'item', itemIds, 'item');
    if (!(r.patternWeight > 0)) err('recipes', r, 'patternWeight', 'patternWeight must be above 0');
    if (r.patternPrice !== undefined && !(r.patternPrice > 0)) err('recipes', r, 'patternPrice', 'patternPrice must be above 0 (or blank: its rarity default)');
    for (const k of Object.keys(r)) if (k.startsWith('cost_') && (!RESOURCE_IDS.includes(k.slice(5)) || currencies.has(k.slice(5)))) err('recipes', r, k, `unknown material "${k.slice(5)}"`);
  }
  for (const id of itemIds) if (!t.recipes.some((r) => r.item === id)) err('recipes', '', 'item', `item ${id} has no recipe`);

  // potions (Potions §1, §9): every potion in all four tiers, once each, with its tier's rank; a known
  // use; positive amounts (0 allowed: a Faint Cleansing Tonic's immunity); known cost materials.
  const potionRows = {};
  for (const r of t.potions) {
    const tier = POTION_TIERS[r.tier];
    if (!tier) err('potions', r, 'tier', `unknown tier "${r.tier}" (${Object.keys(POTION_TIERS).join(', ')})`);
    else if (r.rank !== tier.rank) err('potions', r, 'rank', `the ${r.tier} tier is rank ${tier.rank}`);
    if (!POTION_USES.includes(r.use)) err('potions', r, 'use', `use must be one of ${POTION_USES.join(', ')}`);
    if (!(r.amount >= 0)) err('potions', r, 'amount', 'amount must be 0 or more');
    if (r.duration !== undefined && !(r.duration > 0)) err('potions', r, 'duration', 'duration must be above 0 (or blank)');
    if (r.radius !== undefined && !(r.radius > 0)) err('potions', r, 'radius', 'radius must be above 0 (or blank)');
    if (r.use === 'throw' && r.radius === undefined) err('potions', r, 'radius', 'a thrown potion needs a radius');
    if (r.patternWeight !== undefined && !(r.patternWeight >= 0)) err('potions', r, 'patternWeight', 'patternWeight must be 0 or more');
    for (const k of Object.keys(r)) if (k.startsWith('cost_') && (!RESOURCE_IDS.includes(k.slice(5)) || currencies.has(k.slice(5)))) err('potions', r, k, `unknown material "${k.slice(5)}"`);
    const tiers = (potionRows[r.id] ??= []);
    if (tiers.includes(r.tier)) err('potions', r, 'tier', `${r.id} has two ${r.tier} rows`);
    tiers.push(r.tier);
  }
  for (const [id, tiers] of Object.entries(potionRows)) {
    for (const tier of Object.keys(POTION_TIERS)) if (!tiers.includes(tier)) err('potions', '', 'tier', `${id} has no ${tier} row`);
    if (!POTION_LIQUID[id]) warn('potions', '', 'id', `${id} has no liquid colour in config.js POTION_LIQUID (drawn grey)`);
  }
  // Recipes known from the start (§7): potion keys (potion:tier) of the potions tab.
  const knownAtStart = t.globals.find((x) => x.key === 'POTION_RECIPES_KNOWN');
  for (const k of String(knownAtStart?.value ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [id, tier] = k.split(':');
    if (!t.potions.some((r) => r.id === id && r.tier === tier)) err('globals', knownAtStart, 'value', `POTION_RECIPES_KNOWN: "${k}" is not a potion:tier of the potions tab`);
  }
  // Belt slot odds (§3.1): chances of 2, 3, 4, 5 slots, none negative, not all 0.
  const summonStep = t.globals.find((x) => x.key === 'BECKON_SUMMON_STEP');
  if (summonStep && !(Number(summonStep.value) >= 0 && Number(summonStep.value) <= 4)) err('globals', summonStep, 'value', 'BECKON_SUMMON_STEP: 0 to 4 (the Beckoning has 4 steps)');
  for (const g of t.globals.filter((x) => /^BELT_SLOT_ODDS_R\d$/.test(x.key))) {
    if (!Array.isArray(g.value) || g.value.length !== 4 || g.value.some((n) => n < 0) || !g.value.some((n) => n > 0)) {
      err('globals', g, 'value', `${g.key} must be 4 chances (of 2, 3, 4, 5 slots), 0 or more, not all 0`);
    }
  }

  ids('sounds');

  for (const r of t.levels) {
    if (isVillageRow(r)) {
      if (!Number.isInteger(r.row)) err('levels', r, 'row', 'a village needs its row');
      if (r.trader === undefined) err('levels', r, 'trader', 'a village needs its trader profile (traderProfiles tab)');
      else known('levels', r, 'trader', profiles, 'trader profile');
      continue;
    }
    if (r.trader !== undefined) err('levels', r, 'trader', 'only a village row names a trader');
    if (r.stepBudget === undefined) err('levels', r, 'stepBudget', 'a value is required');
    if (!waveCounts[r.id]) err('levels', r, 'id', `${r.id} has no waves`);
    if (maps[r.id] && !maps[r.id].candidates.length) err('levels', r, 'id', `${r.id} has no candidates in its map file`);
  }
  return problems;
}
