# scripts/

Three manual tools outside the default npm loop. All run from the repo root.

| Script | What it does | How to run |
| --- | --- | --- |
| `make-icons.js` | Rasterizes `src/assets/app-icon.svg` through a hidden Chromium window into `build/icon.ico` (installer/exe/window icon) and `src/assets/app-icon-32.png` (title-bar icon) | `npm run icons` — also run automatically by `npm run dist:*` |
| `test-argv-open.js` | Repro loop for the "file given via argv may not open" race (ticket 07): launches the built app N times with `tests/fixtures/sample.md` and checks the renderer received the path | `node scripts/test-argv-open.js [runs]` (default 20); needs `npm run build` first; exit 0 = every run opened |
| `test-mdimg.js` | Diagnostic for the `mdimg://` protocol: loads `tests/fixtures/test-image.png` into a real `BrowserWindow` `<img>`, exactly how the viewer loads it | `npx electron scripts/test-mdimg.js`; success = `LOADED <w>x<h>` |

`build/` is generated and gitignored — `src/assets/app-icon.svg` is the icon source of truth.
