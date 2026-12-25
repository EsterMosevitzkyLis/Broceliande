// The data tabs (M2j §3): their columns and how each cell is converted. Code-side, so it lives here
// rather than in the CSVs. Column types:
//   id      lower camelCase identifier (text)       text   any text
//   number  a plain number (decimal point '.')      int    a whole number
//   bool    TRUE / FALSE                            list   numbers separated by commas, e.g. "1.5, 4"
//   value   (globals / druid) converted by the key's type in GLOBAL_TYPES / DRUID_KEYS
// required: the column must exist and every row needs a value. Columns not listed (and not
// matched by a tab's `pattern`) give an "unknown column" warning. `notes` and columns starting
// with '_' are always ignored.

// The sprite motion amounts (render/motion.js), each a globals row MOTION_<key>: config.js MOTION.<key>.
export const MOTION_KEYS = ['TILT_MAX', 'TILT_STEPS', 'IDLE_BREATH', 'IDLE_PERIOD', 'WALK_BOB', 'WALK_STEP', 'WALK_LEAN',
  'ATTACK_WINDUP', 'ATTACK_BACK', 'ATTACK_LUNGE', 'ATTACK_TIME', 'ATTACK_TILT',
  'BOSS_RISE', 'BOSS_BACK', 'BOSS_TILT', 'BOSS_SLAM', 'BOSS_SLAM_DROP', 'BOSS_SLAM_TIME',
  'HIT_KNOCK', 'HIT_TIME', 'DEATH_SINK', 'DEATH_TIME', 'BECKON_STEP', 'BECKON_RISE', 'BECKON_TILT', 'BECKON_GLOW',
  'HOVER_BOB', 'HOVER_PERIOD', 'FLUTTER', 'FLUTTER_RATE', 'HOP', 'HOP_STEP', 'PECK_TILT', 'PECK_TIME',
  'FLOAT_BOB', 'FLOAT_PERIOD', 'FLOAT_DRIFT', 'FLOAT_DRIFT_PERIOD', 'RECOIL', 'HEAD_KICK', 'RECOIL_TIME',
  'SPIN_SPEED', 'JAW_DROP', 'JAW_TIME', 'SCENE_BREATH', 'SCENE_PERIOD', 'SCENE_SHIFT', 'SCENE_SHIFT_PERIOD',
  'TOKEN_TRAVEL_TIME'].map((k) => `MOTION_${k}`);

// Global settings: key → type. Every key must have a row.
export const GLOBAL_TYPES = {
  BECKON_SUMMON_STEP: 'number',
  PREP_DURATION: 'number', END_DELAY: 'number',
  STEP_PX: 'number', TRAVEL_TWEEN_TIME: 'number',
  ENEMY_WANDER_SPEED: 'number', ENEMY_WANDER_INTERVAL: 'list', ENEMY_SIDESTEP_SPEED: 'number',
  ENEMY_SLOT_CLAIM_DISTANCE: 'number', DRUID_APPROACH_RADIUS: 'number', ENEMY_DIRECT_APPROACH_ANGLE: 'number',
  STUCK_TIME: 'number', SIDE_KEEP_MARGIN: 'number',
  ENEMY_SQUEEZE_MIN: 'number', ENEMY_SQUEEZE_RATE: 'number', ENEMY_PUSH_RATE: 'number', ENEMY_BEND_OFFSET: 'number', ENEMY_BEND_EASE: 'number',
  STIRGE_DRUID_RING: 'number', STIRGE_WANDER_SPEED: 'number', STIRGE_WANDER_INTERVAL: 'list',
  STIRGE_SEPARATION: 'number', STIRGE_SEPARATION_SPEED: 'number', CLOUDS_HIT_FLYERS: 'bool',
  BURST_STAGGER: 'number', FIRST_WAVE_DELAY: 'number', WAVE_GAP_AFTER_LAST_SPAWN: 'number',
  RISE_DELAY: 'number', RISE_HP_FRAC: 'number', DROP_SINK_TIME: 'number',
  BOG_KING_SUMMON_INTERVAL: 'number', BOG_KING_SUMMON_COUNT: 'int', BOG_KING_SUMMON_MAX: 'int', BOG_KING_SINK_TIME: 'number',
  MIRE_STEP_MULT: 'number', ITEM_BURN_TICK: 'number', ITEM_BURN_DAMAGE: 'number',
  CORRIDOR_WIDTH: 'number', RANDOMISE_LAYOUT: 'bool', FIXED_LAYOUT_SEED: 'int',
  LOCATION_RADIUS: 'number', LOCATION_JITTER: 'number', LOCATION_GAP: 'number', LANE_MIN_TURRET_SLOTS: 'int',
  FEATURE_ROUTE_MIN_FACTOR: 'number', FEATURE_ROUTE_MAX_FACTOR: 'number', MAX_LAYOUT_ATTEMPTS: 'int',
  ZONE_NEAR_TURRET: 'int', ZONE_NEAR_FEATURE: 'int', ZONE_FAR_TURRET: 'int', ZONE_FAR_FEATURE: 'int',
  DROP_SPACING: 'number', DROP_POP_HEIGHT: 'number', DROP_POP_TIME: 'number', DROP_POP_STAGGER: 'number', DROP_SINGLE_OFFSET: 'list',
  DROP_SCATTER_BASE: 'number', DROP_SCATTER_PER: 'number', DROP_SCATTER_MAX: 'number', DROP_MIN_GAP: 'number',
  DROP_COIN_VALUES: 'list', DROP_GOLD_MAX_ITEMS: 'int', DROP_MERGE_OVER: 'int',
  FLOATER_RISE_PX: 'number', FLOATER_TIME: 'number', FLOATER_STAGGER: 'number', FLOATER_STACK_PX: 'number',
  SWEEP_FLIGHT_TIME: 'number', SWEEP_STAGGER: 'number', SWEEP_END_MARGIN: 'number', SWEEP_END_SCALE: 'number', SWEEP_PULSE_TIME: 'number',
  ITEMS_PER_BATTLE: 'int', RARITY_WEIGHT_0: 'number', RARITY_WEIGHT_1: 'number', RARITY_WEIGHT_2: 'number', RARITY_WEIGHT_3: 'number', FIND_PATTERN_CHANCE: 'number', WORK_SPEED: 'number', SEARCH_MAIN_BONUS: 'number', BOUGH_REFUND_CHANCE: 'number',
  MASTER_VOLUME: 'number', SOUND_PITCH_JITTER: 'number',
  TRADE_TAG_CHEAP: 'number', TRADE_TAG_PRICEY: 'number',
  GOLD_PER_VALUE: 'number', RESOURCE_SELL_FRACTION: 'number', ITEM_SELL_FRACTION: 'number', SHOP_PRICE_JITTER: 'number', // M3e §4
  ITEM_PRICE_R0: 'number', ITEM_PRICE_R1: 'number', ITEM_PRICE_R2: 'number', ITEM_PRICE_R3: 'number',
  PATTERN_PRICE_R0: 'number', PATTERN_PRICE_R1: 'number', PATTERN_PRICE_R2: 'number', PATTERN_PRICE_R3: 'number',
  DIALOGUE_TYPE_SPEED: 'number', DIALOGUE_HOP_HEIGHT: 'number', DIALOGUE_HOP_TIME: 'number', DIALOGUE_DIM_BRIGHTNESS: 'number', // M5a §3.6
  REPAIR_COST: 'int', REPAIR_TIME: 'number', // M6b §2.3
  SHAMAN_SHIELD_INTERVAL: 'number', SHAMAN_SHIELD_TARGETS: 'int', SHAMAN_SHIELD_RANGE: 'number', SHAMAN_SHIELD_AMOUNT: 'number', SHAMAN_SHIELD_DURATION: 'number', // M6b §4.3
  GRIM_SHAMAN_SHIELD_INTERVAL: 'number', GRIM_SHAMAN_SHIELD_AMOUNT: 'number',
  BROOD_EGG_INTERVAL: 'number', BROOD_HATCH_TIME: 'number', BROOD_HATCH_COUNT: 'int', GRIM_BROOD_EGG_INTERVAL: 'number', GRIM_BROOD_HATCH_COUNT: 'int', BROOD_EGG_MIN_DIST: 'number', BROOD_EGG_SPACING: 'number', // M6b §5.1–§5.2
  HIGH_SHAMAN_PULSE_INTERVAL: 'number', HIGH_SHAMAN_RANGE: 'number', HIGH_SHAMAN_PULSE_SHIELD: 'number', HIGH_SHAMAN_SELF_SHIELD: 'number',
  HIGH_SHAMAN_SHIELD_DURATION: 'number', HIGH_SHAMAN_AURA_SPEED: 'number', // M6b §5.3
  ORACLE_CALL_INTERVAL: 'number', ORACLE_CALL_SHIELD: 'number', ORACLE_CALL_SHIELD_DURATION: 'number', ORACLE_CALL_SPAWNS: 'int', PYLON_HP: 'number', PYLON_ARMOR: 'number', // M6b §6
  REVEAL_RADIUS: 'number', REVEAL_LINGER: 'number', THROW_REVEAL: 'number', WISP_REVEAL: 'number', // M6c
  WALL_MIN_GAP: 'number', WALL_DRUID_CLEARANCE: 'number', // M6d §2.4
  HP_BETWEEN_BATTLES_PCT: 'number', POTION_RECIPES_KNOWN: 'string', SOVEREIGN_RECIPE_FIND_CHANCE: 'number', PHOENIX_IMMUNE_TIME: 'number', POTION_TICK_INTERVAL: 'number', ROOTGRIP_INTERVAL: 'number', BEWILDER_REPEAT: 'number', POTION_COOLDOWN: 'number', POTION_SLOTS_BASE: 'int', // Potions §3.1, §4.1
  SLOT_FILL_ALPHA: 'number', SLOT_OUTLINE_ALPHA: 'number', SPOT_BASE_ALPHA: 'number', // spot markings, x the full look
  ENEMY_DAMAGE_NUMBERS: 'bool', // a number over an enemy on each direct hit
  // Title, menu and credits texts (js/frontEnd.js). An optionalString may be left blank.
  GAME_TITLE: 'string', GAME_VERSION: 'string', SAVE_FORMAT: 'int', CREDITS_BYLINE: 'string', ITCH_URL: 'optionalString', ITCH_FEEDBACK_LINE: 'string',
  DEMO_END_TITLE: 'string', DEMO_END_TEXT: 'string', DEMO_END_NEXT: 'string', DEMO_END_FEEDBACK: 'string',
  INTRO_TRIGGER: 'optionalString', // the triggers tab's id of the opening dialogue (Settings: Play the intro on new runs)
  TIP_GAP: 'number', // s of play between two tutorial tips (js/tips.js)
  // G7: a thought tip's look (js/tipBox.js): colours #rrggbb, opacities 0 to 1.
  TIP_THOUGHT_FILL: 'colour', TIP_THOUGHT_EDGE: 'colour', TIP_THOUGHT_TEXT: 'colour', TIP_THOUGHT_OPACITY: 'number', TIP_THOUGHT_TRAIL_OPACITY: 'number',
  BELT_SLOT_ODDS_R0: 'list', BELT_SLOT_ODDS_R1: 'list', BELT_SLOT_ODDS_R2: 'list', BELT_SLOT_ODDS_R3: 'list', // chances of 2, 3, 4, 5 potion slots
  MOTION_REDUCED: 'bool', // sprite motion (render/motion.js): every MOTION_KEYS setting below is a number
  ...Object.fromEntries(MOTION_KEYS.map((k) => [k, 'number'])),
};

// The sprites tab's motion profiles (render/motion.js); blank: the usual one where the sprite is used.
export const MOTION_PROFILES = ['still', 'walker', 'flyer', 'hopper', 'pecker', 'floater', 'turret', 'spin', 'recoil', 'jaw', 'scene'];

// Druid stats: key → type. Every key must have a row.
export const DRUID_KEYS = {
  hp: 'number', radius: 'number', meleeRadius: 'number', meleeSlots: 'int', meleeDamage: 'number',
  meleeInterval: 'number', strikeWindupTime: 'number', strikeSwingTime: 'number',
  regenAmount: 'number', regenInterval: 'number',
  // His hand-drawn look in battle: sprite (sprites tab id) for every action, and one per action
  // (blank: sprite, with a small code motion). Blank sprite: drawn procedurally.
  sprite: 'sprite', spriteIdle: 'sprite', spriteWalk: 'sprite', spriteStrike: 'sprite', spriteBeckon: 'sprite', spriteHit: 'sprite', spriteDeath: 'sprite',
};

const COST = { type: 'int' }; // cost_<resource> columns

// tab → { columns: { name: { type, required } }, pattern?: [regex, column spec] }
export const TABS = {
  globals: { columns: { key: { type: 'text', required: true }, value: { type: 'value' } } },
  druid: { columns: { key: { type: 'id', required: true }, value: { type: 'value' } } },
  resources: { columns: { id: { type: 'id', required: true }, name: { type: 'text', required: true }, singular: { type: 'text', required: true }, plural: { type: 'text', required: true }, order: { type: 'number', required: true }, kind: { type: 'id', required: true } } },
  // sprite_<region>: the feature's hand-drawn look in that region, sprites tab ids separated by
  // commas, one variant each (picked per spot from the layout); blank: drawn procedurally there.
  features: {
    columns: { id: { type: 'id', required: true }, name: { type: 'text', required: true }, mainResource: { type: 'id', required: true }, searchTime: { type: 'number', required: true } },
    pattern: [[/^[a-z][a-zA-Z0-9]*_(min|max)$/, { type: 'int' }], [/^sprite_[a-z][a-zA-Z0-9]*$/, { type: 'text' }]],
  },
  // Variant rows (M2l §1.1, e.g. the Grims) name a baseType and leave blank every cell that matches
  // it, so the stats are only required on base rows (checked in validate.js).
  enemies: {
    columns: {
      id: { type: 'id', required: true }, name: { type: 'text', required: true }, plural: { type: 'text', required: true },
      hp: { type: 'number' }, speed: { type: 'number' }, radius: { type: 'number' },
      collisionRadius: { type: 'number' }, damage: { type: 'number' }, attackInterval: { type: 'number' },
      windup: { type: 'number' }, meleeSlots: { type: 'int' }, flying: { type: 'bool' }, flyHeight: { type: 'number' },
      hitHeight: { type: 'number' }, burstStagger: { type: 'number' }, dropSpacing: { type: 'number' },
      keepSide: { type: 'bool' }, sideWander: { type: 'number' }, boss: { type: 'bool' }, stepSoundInterval: { type: 'number' },
      baseType: { type: 'id' }, variant: { type: 'id' },
      // Traits (M2l §1.3); blank = none.
      slowResist: { type: 'number' }, armor: { type: 'number' }, splashRatio: { type: 'number' }, splashRadius: { type: 'number' },
      lifesteal: { type: 'number' },
      drawScale: { type: 'number' }, soundPitch: { type: 'number' }, // drawing size only; its sounds' pitch multiplier
      // M3b §1–§3: role (swarm, brute, miniboss, flyer, boss), rises again (rising dead), region
      // (blank: every region) and a boss's arrival banner.
      role: { type: 'id' }, rises: { type: 'bool' }, region: { type: 'id' }, banner: { type: 'text' },
      // M6b §2.1, §4.2: it can damage turrets; a ranged enemy's range; camouflage (M6c §2).
      attacksTurrets: { type: 'bool' }, attackRange: { type: 'number' }, camouflage: { type: 'bool' },
      stationary: { type: 'bool' }, // M6b §5.1: a stationary target (an egg sac): never moves, blocks or attacks
      venomDps: { type: 'number' }, venomDuration: { type: 'number' }, // its bite poisons the Druid (venomSystem.js)
      sprite: { type: 'id' }, // its walk sprite (a sprites tab id); blank: drawn procedurally
    },
  },
  drops: { columns: { enemy: { type: 'id', required: true }, resource: { type: 'id', required: true }, chance: { type: 'number', required: true }, min: { type: 'int', required: true }, max: { type: 'int', required: true } } },
  turrets: {
    columns: {
      // M3c §4.1: a variant row (baseType, region) may leave cells blank; base rows need them (validate.js).
      turret: { type: 'id', required: true }, name: { type: 'text', required: true }, level: { type: 'int', required: true },
      baseType: { type: 'id' }, region: { type: 'id' },
      attack: { type: 'id' }, damage: { type: 'number' }, fireInterval: { type: 'number' },
      range: { type: 'number' }, time: { type: 'number' }, projectileSpeed: { type: 'number' },
      muzzleHeight: { type: 'number' }, cloudRadius: { type: 'number' }, cloudDuration: { type: 'number' },
      cloudTick: { type: 'number' }, cloudTickDamage: { type: 'number' },
      levelName: { type: 'text' }, targets: { type: 'int' }, corrodeMult: { type: 'number' }, corrodeLinger: { type: 'number' }, // M2m §2
      coneAngle: { type: 'number' }, burnDuration: { type: 'number' }, burnTick: { type: 'number' }, burnTickDamage: { type: 'number' }, spreadRadius: { type: 'number' }, // M2o §3
      hp: { type: 'number' }, // M6b §2.1: the turret's HP at that level
      // M6d §2.2, §2.6: the first region order it is built in (blank = any); the Scale Bulwark's wall.
      minRegionOrder: { type: 'int' }, wallHp: { type: 'number' }, wallRegrow: { type: 'number' }, reach: { type: 'number' }, thornsRatio: { type: 'number' },
      // Its hand-drawn look at that level (render/turretSprites.js): sprite (sprites tab id; the whole
      // turret, or a turning turret's still base), head (a turning turret's head, drawn facing up,
      // turned to aim) and tint (#rrggbb multiplied over both). Blank sprite: drawn procedurally; a
      // variant row's blank cells take its base type's (the Peatjaw: the Cinderjaw's, tinted).
      // parts: extra part sprites (ids separated by commas), each moved by its sprites tab motion
      // (spin, recoil, jaw), its pivot on the base's pivot (render/turretSprites.js).
      sprite: { type: 'id' }, head: { type: 'id' }, tint: { type: 'text' }, parts: { type: 'text' },
    },
    pattern: [/^cost_[a-z][a-zA-Z0-9]*$/, COST],
  },
  summons: {
    columns: {
      id: { type: 'id', required: true }, name: { type: 'text', required: true }, plural: { type: 'text', required: true }, key: { type: 'text', required: true },
      hp: { type: 'number' }, damage: { type: 'number' }, attackInterval: { type: 'number' }, duration: { type: 'number' },
      speed: { type: 'number' }, max: { type: 'int' }, radius: { type: 'number' }, meleeRange: { type: 'number' },
      blockRadius: { type: 'number' }, pickupRange: { type: 'number' }, blocks: { type: 'bool' }, wispTime: { type: 'number' },
      burstRadius: { type: 'number' }, slowMult: { type: 'number' }, slowDuration: { type: 'number' }, // Slow Wisp (M2k §3.6)
      sprite: { type: 'id' }, spriteFlying: { type: 'id' }, // its hand-drawn look (the Vulture's in flight); blank: procedural
    },
    pattern: [/^cost_[a-z][a-zA-Z0-9]*$/, COST],
  },
  items: {
    columns: {
      id: { type: 'id', required: true }, slot: { type: 'id', required: true }, rarity: { type: 'int', required: true }, crafted: { type: 'bool' }, price: { type: 'number' }, name: { type: 'text', required: true },
      phrase: { type: 'text' }, // how a tip or dialogue line's {item} names it ("this {item}"); blank: its name, "pair of" in front for shoes
      description: { type: 'text', required: true },
      iconColor: { type: 'text', required: true }, iconAccent: { type: 'text', required: true }, iconMark: { type: 'id', required: true },
    },
    pattern: [/^effect\d+_(stat|op|value)$/, { type: 'effect' }],
  },
  stats: { columns: { stat: { type: 'text', required: true }, description: { type: 'text', required: true } } },
  // M2p §5.1: one recipe (pattern) per item: its crafting cost and how likely its pattern is to be found.
  recipes: { columns: { item: { type: 'id', required: true }, patternWeight: { type: 'number', required: true }, patternPrice: { type: 'number' } }, pattern: [/^cost_[a-z][a-zA-Z0-9]*$/, COST] },
  levels: {
    columns: {
      id: { type: 'id', required: true }, name: { type: 'text', required: true }, description: { type: 'text', required: true },
      row: { type: 'int' }, nodeType: { type: 'id', required: true }, region: { type: 'id', required: true }, enemyHpMult: { type: 'number' },
      stepBudget: { type: 'number' }, stuckTime: { type: 'number' }, // stepBudget: every battle level's (validate.js)
      hiddenShareNear: { type: 'number' }, hiddenShareFar: { type: 'number' }, // M6c §1.1: blank = the region's
      trader: { type: 'id' }, // M6a §2.2: a village row's trader profile (blank for battle levels)
    },
    pattern: [/^mix_[a-z][a-zA-Z0-9]*$/, { type: 'int' }],
  },
  // M3a §1.1: one row per region, in `order`; deathLossPct 1 ends the run on death, less keeps part.
  regions: {
    columns: {
      id: { type: 'id', required: true }, name: { type: 'text', required: true }, order: { type: 'int', required: true },
      deathLossPct: { type: 'number', required: true }, traders: { type: 'int', required: true }, tinkers: { type: 'int', required: true },
      tinkerMinRow: { type: 'int', required: true }, risingDead: { type: 'bool' }, sinkingDrops: { type: 'bool' }, mireGround: { type: 'bool' },
      hiddenSpots: { type: 'bool' }, camouflage: { type: 'bool' }, hiddenShareNear: { type: 'number' }, hiddenShareFar: { type: 'number' }, // M6c
      introTitle: { type: 'text' }, introText: { type: 'text' }, finalLine: { type: 'text' },
    },
  },
  waves: { columns: { level: { type: 'id', required: true }, wave: { type: 'int', required: true }, gapAfter: { type: 'number' }, tolls: { type: 'list' } } },
  spawns: { columns: { level: { type: 'id', required: true }, wave: { type: 'int', required: true }, t: { type: 'number', required: true }, lane: { type: 'id', required: true }, type: { type: 'id', required: true }, count: { type: 'int', required: true } } },
  // The palettes of places other than battle levels (M2n §1, M3a; M4a §0: a level's palette is in its
  // map file); `level` names the place. Any other column is a palette colour; nested colours are
  // flattened with '_' (treeDark_canopy_0).
  palettes: { columns: { level: { type: 'id', required: true } }, pattern: [/^[a-z][a-zA-Z0-9]*(_[a-zA-Z0-9]+)*$/, { type: 'text' }] },
  sounds: { columns: { id: { type: 'id', required: true }, volume: { type: 'number', required: true }, pitch: { type: 'number', required: true }, minGap: { type: 'number', required: true }, maxVoices: { type: 'int', required: true }, enabled: { type: 'bool', required: true } } },
  // M2n §3.1: each resource's trade value and a trader's stock range.
  trade: { columns: { resource: { type: 'id', required: true }, baseValue: { type: 'number', required: true }, stockMin: { type: 'int', required: true }, stockMax: { type: 'int', required: true }, regions: { type: 'text' }, minRegionOrder: { type: 'int' } } }, // regions (M3c §1): blank = every region; minRegionOrder (M6d §1.1): blank = any
  // M2n §4.5, M3e §7: the traders' lines (greet, buy, sell, poor, soldout, leave), with an optional
  // {resource}; trader: a profile's own line (blank = any trader).
  traders: { columns: { kind: { type: 'id', required: true }, trader: { type: 'id' }, text: { type: 'text', required: true } } },
  // M3e §3.1: the traders as characters; `default` is the fallback for tables and stock lines.
  traderProfiles: {
    columns: {
      id: { type: 'id', required: true }, name: { type: 'text' }, regions: { type: 'text' },
      itemPriceMult: { type: 'number', required: true }, patternPriceMult: { type: 'number', required: true }, itemBuyMult: { type: 'number', required: true },
    },
  },
  // M3e §3.2: one row per line of a trader's weighted table.
  traderTables: { columns: { trader: { type: 'id', required: true }, table: { type: 'id', required: true }, value: { type: 'int', required: true }, weight: { type: 'number', required: true } } },
  // M3e §3.3: a trader's stock range and price multiplier range per resource.
  traderStock: {
    columns: {
      trader: { type: 'id', required: true }, resource: { type: 'id', required: true }, stockMin: { type: 'int', required: true },
      stockMax: { type: 'int', required: true }, priceMin: { type: 'number', required: true }, priceMax: { type: 'number', required: true },
    },
  },
  // Potions §9: one row per potion per tier (a potion-tier); its effect's numbers, Trader price,
  // recipe cost and pattern weight / price.
  potions: {
    columns: {
      id: { type: 'id', required: true }, potion: { type: 'text', required: true }, tier: { type: 'id', required: true },
      rank: { type: 'int', required: true }, category: { type: 'id', required: true }, use: { type: 'id', required: true },
      amount: { type: 'number', required: true }, unit: { type: 'text' }, duration: { type: 'number' }, radius: { type: 'number' },
      price: { type: 'number' }, patternWeight: { type: 'number' }, patternPrice: { type: 'number' },
    },
    pattern: [/^cost_[a-z][a-zA-Z0-9]*$/, COST],
  },
  // Hand-drawn sprites (sprites.js): a horizontal strip of `frames` frames, each frameW x frameH px,
  // in assets/sprites/<file>. scale (blank = 1); anchor in frame px (blank = bottom centre), the point
  // set on the thing's ground point; stride: px walked per full cycle (movers) or fps (loops); facing:
  // the way it is drawn (left / right). Things name one by id in their sprite column.
  sprites: {
    columns: {
      id: { type: 'id', required: true }, file: { type: 'text', required: true }, frames: { type: 'int', required: true },
      frameW: { type: 'number', required: true }, frameH: { type: 'number', required: true }, scale: { type: 'number' },
      anchorX: { type: 'number' }, anchorY: { type: 'number' },
      frameAnchorX: { type: 'text' }, // one anchorX per frame, separated by spaces (commas still read for now) (a thing that shifts in its frames); blank: anchorX for all
      stride: { type: 'number' }, fps: { type: 'number' },
      loop: { type: 'id' }, // a loop's frame order: blank forward (1-2-3-1), pingpong (1-2-3-2-1)
      facing: { type: 'id', required: true },
      pivotX: { type: 'number' }, pivotY: { type: 'number' }, // a turning part's turning point (a turret head), or where a head sits on a base
      motion: { type: 'id' }, // its code motion profile (MOTION_PROFILES, render/motion.js); blank: the usual one where it is used
    },
  },
  // Hand-drawn scenery (js/sprites.js decorLook): one row per decoration kind (the map files' type,
  // e.g. tree). sprite_<region>: its sprites in that region, sprites tab ids separated by commas, one
  // variant each (picked per object from where it stands, or set per object in the map editor);
  // blank: drawn procedurally there.
  decor: { columns: { id: { type: 'id', required: true } }, pattern: [/^sprite_[a-z][a-zA-Z0-9]*$/, { type: 'text' }] },
  // Hand-drawn art for everything else (js/sprites.js artSprite): one row per art slot (config.js
  // ART_SLOTS: projectiles, props, map icons, scenes, icons). sprite: a sprites tab id; tint: #rrggbb
  // multiplied over it; sprite_<region> / tint_<region>: the same for one region (blank: sprite /
  // tint). Blank: drawn procedurally.
  art: {
    columns: { id: { type: 'id', required: true }, sprite: { type: 'id' }, tint: { type: 'text' } },
    pattern: [[/^sprite_[a-z][a-zA-Z0-9]*$/, { type: 'id' }], [/^tint_[a-z][a-zA-Z0-9]*$/, { type: 'text' }]],
  },
  // Hand-painted ground (js/groundTextures.js): one row per region, and optional level rows that
  // override their region's cells. Files are 512 x 512 seamless tiles in assets/textures/; a blank
  // file (or one that doesn't load) keeps that part procedural. Tints are #rrggbb (multiplied in),
  // opacities 0 to 1 (blank = 1); coverages 0 to 1; patchScale, patchTransition, laneFadeWidth and
  // laneEdgeNoise in px; transitionStyle dither or smooth.
  groundTextures: {
    columns: {
      id: { type: 'id', required: true }, transitionStyle: { type: 'id' },
      ground: { type: 'text' }, groundTint: { type: 'text' }, groundOpacity: { type: 'number' },
      patchA: { type: 'text' }, patchATint: { type: 'text' }, patchAOpacity: { type: 'number' }, patchACoverage: { type: 'number' },
      patchB: { type: 'text' }, patchBTint: { type: 'text' }, patchBOpacity: { type: 'number' }, patchBCoverage: { type: 'number' },
      patchScale: { type: 'number' }, patchTransition: { type: 'number' },
      lane: { type: 'text' }, laneTint: { type: 'text' }, laneOpacity: { type: 'number' },
      laneFadeWidth: { type: 'number' }, laneEdgeNoise: { type: 'number' },
      mire: { type: 'text' }, mireTint: { type: 'text' }, mireOpacity: { type: 'number' }, // the mire's body (Hag's Causeway)
    },
  },
  // Debug only: what Jump to region sets the run's resources to, one row per region and resource.
  debugLoadouts: { columns: { region: { type: 'id', required: true }, resource: { type: 'id', required: true }, amount: { type: 'int', required: true } } },
};

// Exported from code for the sheet's lane dropdown (M2j §3.2); never loaded by the game.
export const REFERENCE_TABS = ['lanes'];

// M5a §1: the Broceliande Narrative sheet's tabs, loaded from data/narrative/<tab>.csv (or, with
// ?live, that sheet). Checked by js/data/validateNarrative.js.
export const NARRATIVE_TABS = {
  characters: { columns: { id: { type: 'id', required: true }, name: { type: 'text', required: true }, portrait: { type: 'text' }, telepathic: { type: 'bool' } } },
  dialogues: { columns: { dialogue: { type: 'id', required: true }, line: { type: 'int', required: true }, speaker: { type: 'id', required: true }, text: { type: 'text', required: true } } },
  triggers: {
    columns: {
      id: { type: 'id', required: true }, enabled: { type: 'bool', required: true }, event: { type: 'id', required: true },
      regionOrder: { type: 'int' }, row: { type: 'int' }, level: { type: 'id' }, item: { type: 'id' }, occurrence: { type: 'int' },
      dialogue: { type: 'id', required: true }, left: { type: 'id', required: true }, right: { type: 'id', required: true },
      repeat: { type: 'id' }, priority: { type: 'number' },
    },
  },
  // G4: tutorial tips. appearsWhen is the designer's note; hook (and hookArg) say when it shows (js/tips.js).
  tips: {
    scratchWithoutId: true, // a row with no id is the designer's draft line, skipped
    columns: {
      id: { type: 'id', required: true }, order: { type: 'number', required: true }, speaker: { type: 'text', required: true },
      style: { type: 'id' }, // G7: spoken (blank) or thought (the Druid speaking to himself)
      line: { type: 'text', required: true }, hint: { type: 'text' }, appearsWhen: { type: 'text' },
      hook: { type: 'id', required: true }, hookArg: { type: 'id' },
    },
  },
};
