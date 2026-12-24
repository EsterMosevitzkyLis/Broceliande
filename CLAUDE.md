# Broceliande — Project Instructions

Browser prototype of a survival tower-defence roguelite. Current goal: **Milestone 2**, a run made of several encounters on a level map.

## Source of truth
- The full specification is `docs/M1_SPEC.md`. Read the sections relevant to the current task before writing code.
- The addenda in `docs/` extend and override it. Read them in order: M1, then M1B–M1J, then M2A–M2J. A later document overrides an earlier one where they differ.
- If the spec and a prompt conflict, ask before proceeding.
- If the spec is silent and no reasonable judgement call is possible, ask rather than guess. If you do make a judgement call, mention it in your summary.

## Hard rules
- HTML, CSS and vanilla JavaScript ES modules only. No frameworks, libraries, bundlers or build step.
- The game's art is moving gradually from procedural drawing to hand-drawn assets in `assets/`. Any thing (enemy, turret, summon, Druid, decor, feature, portrait, icon) may name hand-drawn art in the data; when it does, use it, and when it doesn't, or the file is missing, keep the procedural drawing. Never create or generate image assets yourself; I draw them. Sprites are defined in the `sprites` tab and named by id from a thing's `sprite` column; sizes to draw at are in `docs/ART_GUIDE.md`.
- **Pixel scale policy:** all world art is drawn 1:1, one art pixel = one world pixel of the 1920 x 1080 stage (creatures, the Druid, summons, turrets, spots, decor, landmarks, ground textures); full-screen art (region maps, scenes, title) is drawn at 1920 x 1080. Every sprite's `scale` is 1 (the start-up checks warn otherwise); a thing that should look bigger or smaller is redrawn, never scaled. The canvas renders at devicePixelRatio (capped at 2) and sprites are drawn with smoothing off.
- **Balancing data lives in `data/*.csv`** (one file per tab of the designer's Google Sheet, where it is edited; see `docs/M2J_DATA_SHEET_ADDENDUM.md`). The game loads it at start-up (`js/boot.js`, `js/data/`), and `js/config.js` fills its data values from it in `applyData()`. A value lives in exactly one place: never copy a CSV value into code.
- **`data/*.csv` text is plain ASCII only** (notes, descriptions, names, labels): `-` not an em dash, `x` not `×`, `->` not `→`, `+/-` not `±`, `>=` / `<=` not `≥` / `≤`, `...` not `…`, and `sec.` not `§`.
- **`data/*.csv` text cells must never start with `+`, `-`, `=` or `@`**, because Google Sheets reads them as formulas (e.g. `Adds 20 max HP.` not `+20 max HP.`). **Avoid semicolons in CSV text too**: use commas (with the cell quoted) or "and" instead.
- **Each battle level's ground lives in its map file, `data/maps/<id>.json`** (see `docs/M4A_MAP_EDITOR_ADDENDUM.md`): lanes, Druid position, sectors, corridor width, candidate spots and zones, zone quota overrides, every decoration object, mire, palette, presentation settings, background image. The game loads them at start-up (`js/mapFile.js`). Never put level geometry back in code or the sheet.
- **`js/config.js` holds only code-side settings**: stage and loop, UI and drawing sizes, visual-only timings, decoration sizes, debug settings. Never hard-code tuning values in systems; label starting guesses with `// TUNING` (in config.js) or in the CSV `notes` column.
- Keep simulation, rendering and UI separate: config → simulation → rendering → UI.
- **One-way rule:** the map editor (`editor.html`, `editor/*.js`) may import the game's modules; **the game never imports anything from `editor/`.** Code both need (map loading and checks, candidate rules, step cost, route check, layout and draft generation) lives in game modules under `js/`.
- Simulation uses a fixed timestep and simulation time only (never wall-clock).
- All randomness goes through the seeded RNG in `js/rng.js`.
- Game state and Druid action state are explicit state machines.
- Do not implement anything listed as out of scope in the spec, and do not add systems the spec doesn't require.
- Prefer readable, simple code over clever or production-scale architecture. Don't optimise prematurely.

## Saves and versions
- `GAME_VERSION` (globals) is what players see. `SAVE_FORMAT` (globals, a whole number) is written into every save; a saved run with another format is cleared with a notice instead of loaded (`js/save.js`).
- **Raise `SAVE_FORMAT` whenever a change alters what a save holds or how it's read** (a field of the run added, renamed, removed or read differently), and say so in the report. Changing only data values or `GAME_VERSION` needs no raise.
- Permanent progress (learned patterns, seen dialogues and tips) and settings survive updates; only entries the data no longer has are dropped.

## Release mode
- `RELEASE` in `js/release.js` decides it: false in the repo and local play, true in the itch build (H5 sets it in its copy).
- In release mode there's no debug panel, overlay, debug key or console hook (`window.broceliande`), URL test options are ignored (read them only through `devParam` / `hasDevParam`), the dev-only start-up checks are skipped, the error screen shows a short stack, and the console keeps only warnings and errors.
- **Every new debug feature must be dev-only**: check `RELEASE` (or go through the existing gates: `debugAllowed`, `isPlayerKey`, `hasDevParam` in `js/main.js`). A new player key goes in `isPlayerKey`.

## Running
ES modules need a server. From the project root:
```
python tools/serve.py
```
Open http://localhost:8000 in Chrome. The map editor is at http://localhost:8000/editor.html (saving needs this server).

## Working style
- This is a throwaway prototype. I test by playing it myself. Speed matters more than test coverage.
- Do NOT write automated test suites or headless-browser tests, and don't re-run or maintain existing ones. Old test files can be ignored.
- After implementing a phase, do one quick smoke check only: the page loads, there are no console errors, and one battle starts and runs at ×4 speed for a few seconds. Spend no more than a few minutes on checking.
- When a prompt asks you to "check every item" in an acceptance list, do it by reading through the code, not by running tests. Mark anything you're unsure of as "for you to check" instead of testing it.
- At the end of each phase, stop and give me: what was built, any judgement calls, anything that might be broken, and how to try it in the browser. Then commit and push.
- Don't start the next phase until I say so.
