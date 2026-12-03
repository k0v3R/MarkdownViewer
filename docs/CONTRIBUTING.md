# Contributing

## Dev loop

```bash
npm install          # Node 26; approve the electron postinstall script
npm run dev          # electron-vite dev
npm run dev:renderer # renderer only, plain browser at http://127.0.0.1:5173
npm test             # vitest, tests/**/*.test.ts
npm run typecheck    # tsc --noEmit over shared/, electron/, src/, tests/, electron.vite.config.ts
```

## Tests

- Vitest only; suites in `tests/`, helpers in `tests/helpers/` (`fake-fs` injects `ENOSPC`/`EPERM` into the real `node:fs`).
- Test fixtures live in `tests/fixtures/` (`sample.md`, `test-image.png`) and are shared with the diagnostic scripts — see `scripts/README.md`.
- IO tests write real temp files via `mkdtempSync(tmpdir())`; never write into the repo tree.
- Viewer logic is unit-tested where it is pure: `tests/fileIcons.test.ts` (language → icon chain), `tests/tableScrollbar.test.ts` (virtual-scrollbar geometry), `tests/links.test.ts` (relative/absolute URL transform, encoded paths, unsafe schemes), `tests/markdownBlocks.test.ts` (gallery grouping), `tests/download.test.ts` (download file names) and `tests/diagramZoom.test.ts` (mermaid fit/zoom math), plus anchor link resolution in `tests/anchors.test.ts` and code-field behaviour in `tests/codeblock.test.ts`. DOM-heavy viewer behaviour is verified in `npm run dev:renderer` (the project has no jsdom setup).

## Icons

Two separate icon systems:

- **App icon**: `src/assets/app-icon.svg` is the single source. `npm run icons` regenerates `build/icon.ico` (gitignored) and `src/assets/app-icon-32.png`; `npm run dist:*` runs it automatically.
- **Viewer file icons**: `src/assets/file-icons/` holds 1146 material file icons vendored from ZCode's `out/renderer/material-icons/` (material-icon-theme, MIT). Do not hand-edit them; the resolution chain in `src/viewer/fileIcons.ts` (language → filename → stem → extension → `document.svg`) is what picks one. If ZCode's set is ever refreshed, re-extract that directory from `app.asar` and re-run the icon tests.

## Viewer fidelity

- Reference implementation: ZCode's markdown viewer. `npm run dev:renderer` serves `src/lib/sample.ts` — the fixture used for side-by-side comparison.
- Before changing viewer CSS, read [architecture.md#viewer-rendering](architecture.md#viewer-rendering) and [ADR-0002](adr/0002-zcode-viewer-parity.md); the exact ZCode values are recorded there and in the CSS comments.
- Keep the three scrollbar models distinct: activity scrollbars on the pane, the 6px hover-only bar inside code fields, and the overflow-gated virtual bar under tables.

## Release builds

`npm run dist` builds the unpacked app in `release/win-unpacked` (what the project owner tests); `npm run dist:portable` and `npm run dist:installer` produce installers in `release/` (gitignored). The installer registers the `.md`/`.markdown` file association.

## Conventions

- Repo layout is deliberate: [adr/0001-repository-layout.md](adr/0001-repository-layout.md).
- Decisions worth remembering get an ADR in `docs/adr/`.
- Domain vocabulary lives in `GLOSSARY.md` at the repo root — use its terms.
- Process, IPC and protocol details: [architecture.md](architecture.md).
- Work items run through the local tracker under `.scratch/<feature-slug>/`: [agents/issue-tracker.md](agents/issue-tracker.md).
- GitHub issues: use the bug / feature templates (`.github/ISSUE_TEMPLATE/`); blank issues are disabled.
- Security issues never go to the public tracker — see `.github/SECURITY.md`.
- Pull requests: fill the PR template; CI runs typecheck + tests on Windows.
