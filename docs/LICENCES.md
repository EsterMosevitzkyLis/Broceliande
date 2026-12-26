# Licences and third-party material (H10)

Checked for the itch release (`tools/build_itch.py`, `dist/broceliande-itch-0.1.0.zip`): every file in the
ZIP (index.html, styles.css, 132 JS modules, 33 CSV tabs, 54 map JSON files, 16 PNGs, one README.txt),
plus every font, image, sound and network address the code, HTML and CSS refer to. The map editor, tools
and docs are left out of the build and aren't covered here.

## Summary

- **No third-party files ship.** There are no libraries, font files, sound files or bought or downloaded images.
- **Nothing needs attribution**, so the Credits screen is unchanged.
- **Everything can be distributed freely.** Nothing is flagged.
- **The release build loads nothing from the internet** at runtime.

## What's in the build

| Thing | Where it comes from | Licence | Free to distribute in a game? | Attribution |
|---|---|---|---|---|
| All game code (`js/`, `index.html`, `styles.css`) | Written for this project | The project's own | Yes | None |
| Hand-drawn art: 12 sprites in `assets/sprites/`, 4 ground textures in `assets/textures/` | Drawn by the designer (committed by Ofir Katz) | The project's own | Yes | None. **For you to confirm** that none of them started from a downloaded texture or photo. |
| Procedural art: every creature, turret, decoration, map and scene without a sprite | Drawn in code (canvas 2D) | The project's own | Yes | None |
| Resource icons, the favicon leaf, the tip box's shapes | SVG paths written by hand in `js/icons.js`, `index.html` and `js/tipBox.js` | The project's own | Yes | None |
| Sounds | Synthesised at runtime with the browser's Web Audio API (`js/audio.js`): oscillators, filtered noise and envelopes. No sound files. | The project's own | Yes | None |
| Data, texts and dialogue (`data/`) | Written by the designer | The project's own | Yes | None |
| The name "Broceliande", Arthurian place names and motifs | Medieval legend | Public domain | Yes | None |

## Algorithms and snippets

All of these are re-implemented from public descriptions in the project's own code; none is copied from a
licensed source file. Algorithms themselves aren't covered by copyright.

| Thing | Where | Origin | Licence | Attribution |
|---|---|---|---|---|
| mulberry32 random number generator (8 lines) | `js/rng.js` | Tommy Ettinger, 2017 | Public domain (released freely by its author). The constants and steps are the published ones. | None required |
| Scale2x / EPX pixel-art upscaling | `js/render/sprites.js` (`scale2x`) | EPX by Eric Johnston (1992). Scale2x by Andrea Mazzoleni, whose reference C code is GPL. | Ours is a short independent implementation of the four published rules, with no GPL code in it. | None required |
| RotSprite-style rotation (upscale 8x with Scale2x, turn nearest-neighbour, reduce) | `js/render/sprites.js` | The method described by Xenowhirl (2007) | A method, implemented here from its description | None required |
| Value noise in octaves, smoothstep, Catmull-Rom lane curves, circumradius from three points | `js/render/groundTextures.js`, `js/lanePath.js`, `js/entities/enemy.js`, `js/systems/actionSystem.js` | Textbook maths | Not copyrightable | None |

If you'd like to credit them anyway as a courtesy, you could add a line such as "Pixel rotation: Scale2x
(A. Mazzoleni) and RotSprite (Xenowhirl)". That line is optional.

## Fonts

No font files ship and none are downloaded: no `@font-face`, Google Fonts or other font server appears
anywhere. The CSS and canvas name only fonts already installed with the player's system:

- Georgia, 'Times New Roman', serif: titles, panels, dialogue, map labels.
- system-ui, 'Segoe UI', Arial, sans-serif: some small UI text.
- Consolas, monospace: the debug panel, which doesn't exist in release.

Using a system font to display text needs no licence. One caveat: Georgia isn't installed on Linux,
Android or ChromeOS, where the browser substitutes another serif, so the game looks slightly different there.

**Suggestion (not done):** for the same look everywhere, ship one free serif inside the build, such as
EB Garamond, Crimson Pro or Gentium. Each is under the SIL Open Font License 1.1, which allows bundling
in a game. Add it as a `.woff2` in `assets/fonts/` with an `@font-face` in styles.css, never a Google
Fonts link, so the game still needs no outside server. The OFL then asks for its licence text to go with
the font (a small `OFL.txt` beside it), but needs no on-screen credit.

## Network at runtime (release build)

The release build loads nothing from the internet; every file comes from the ZIP itself.

- **Live sheet data:** `?live` would fetch the tabs from Google Sheets (`js/boot.js`). It's read through
  `hasDevParam`, so it's ignored in release, and `data/sheet_sources.json` is left out of the ZIP.
- **ITCH_URL:** opened in a new tab only when the player clicks the credits link or the end-of-demo
  screen's Leave feedback button. Nothing is fetched otherwise.
- **`http://www.w3.org/2000/svg`:** the standard SVG namespace name inside inline SVG. It's never fetched.

Nothing to change here.
