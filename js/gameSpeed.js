// Player game speed (M2k §1, M2m §1): ×1 / ×2 / ×4, chosen with the HUD button, Tab (cycles) or
// Shift+1 / 2 / 4 in Combat. The choice holds through a battle's waves and gaps; every battle's Combat starts at
// the Settings' default speed (×1 unless the player changed it); the choice itself isn't remembered. Outside Combat (Prep, ENDING,
// overlays, the map) the game runs at ×1; main.js applies that. UI-only state: the simulation
// never reads it.

import * as C from './config.js';
import { getSettings } from './settings.js';

let chosen = 1;

export function chosenSpeed() {
  return chosen;
}

export function setChosenSpeed(speed) {
  if (C.SIM_SPEEDS.includes(speed)) chosen = speed;
}

// Back to the default speed: whenever the game is outside Combat, and when an encounter (re)starts (M2m §1).
export function resetChosenSpeed() {
  chosen = getSettings().defaultSpeed;
}
