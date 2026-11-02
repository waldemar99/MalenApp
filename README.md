# MalenApp

Mobile-first paint-by-numbers prototype in vanilla JavaScript. No build step or dependencies.

## Run locally

```powershell
python -m http.server 5500 --bind 127.0.0.1
```

Open http://127.0.0.1:5500/ . Use the same host and port to recover your saved game.

## Play

- Choose a numbered color, then tap a matching field to fill it.
- Separate connected areas have separate field IDs even when their color matches.
- Selecting a color highlights its remaining fields.
- Preview shows the full palette-colored picture without changing progress.
- Two fingers zoom and pan. Buttons also control zoom and reset the view.
- Progress survives reloads via IndexedDB. Clicking outside the picture does not reset it.
- Reset requires explicit confirmation.
- Upload a picture and choose 8, 12, 24, or 36 colors and a detail level.
- Choose one of ten illustrated presets from the motif gallery. Switching from an unfinished game requires confirmation.
- Creating another template replaces the current game. Only one game is stored.

## Structure

- `main.js`: game state, controls, pointer gestures, persistence coordination.
- `js/features/palette.js`: weighted median-cut palette and pixel classification.
- `js/features/regions.js`: connected fields and small-area cleanup.
- `js/features/template.js`: image sampling and template generation.
- `js/features/gameRenderer.js`: drawing and hit testing with matching geometry.
- `js/features/storage.js`: IndexedDB storage.
- `js/features/motifs.js`: preset catalog and gallery.
- `assets/motifs/`: generated originals, optimized images, thumbnails, and generation prompts.
- `css/styles.css`: responsive layout.

The previous grouping/rendering modules remain as reference; the new entry point does not use them.

## Core checks

With Node 20.16 or later:

```powershell
node --experimental-default-type=module tests/game-core.mjs
```

Checks cover disconnected same-color fields, diagonal separation, small-area cleanup, palette bounds, transparency, zoom hit testing, and contour drawing order.

## Current limits

Contours use exact cell boundaries, not smoothed vector polygons. Tiny remaining regions and label placement need further refinement. There is no undo, multiple-game progress library, export, or offline service worker yet. Restored preset games reload their source motif; uploaded photos must be uploaded again to generate a different template. Local browser storage can be cleared by the browser or user. Real iPhone/Safari multi-touch testing is still required.
