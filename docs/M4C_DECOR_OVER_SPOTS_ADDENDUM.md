# M4c addendum: decoration may reach into candidate areas

Overrides M4a §5.4 and M1c §5 where they differ.

## 1. The change

Hand-placed decoration may now reach into a candidate's area (its footprint + jitter + `DECOR_MARGIN`).
The designer edits every level by hand and judges those overlaps by eye.

- **Map editor checks:** only decoration reaching into a **corridor** is a warning. Reaching into a
  candidate area is no longer listed or marked.
- **Scatter brush:** "Keep clear" keeps new objects off corridors and the Druid's clearing only, not off spots.
- **Generated drafts keep the old rule:** Generate draft still places decoration clear of every
  candidate, so a fresh draft starts clean.
- **Corridors are unchanged:** decoration must still stay clear of every corridor (`DECOR.corridorGap`).

## 2. What to check by eye

The game never tested the rule, and decoration can't be clicked, so an overlap has no effect on play.
When placing decoration over a spot, check:

- **Every possible occupant:** unless the candidate is pinned, a run may put any turret, any search
  spot, or nothing there. Turrets also carry a health bar and icons above them.
- **The spot's jitter:** a candidate moves by up to its jitter each run (`LOCATION_JITTER`, or the
  candidate's own `jitter`). Use Preview a run to see a few layouts.
- **Drawing order:** scenery whose base is lower on screen than a spot is drawn in front of what
  stands there, including the Druid while building or searching about 58 px left of and 20 px below it.
- **Readability:** the spot ring and the hover highlight are drawn on the ground, under scenery.

## 3. Code

`js/mapDraft.js`: `decorFits(scene, kind, p, size, { spots })` tests candidates only when `spots` is
true (the default, used by the drafts). `decorOverlaps` and the editor's Scatter brush pass
`spots: false`.
