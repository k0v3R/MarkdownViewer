<div align="center">

<img src="src/assets/app-icon.svg" width="80" alt="Markdown Viewer icon" />

# Markdown Viewer

**A simple markdown & plain-text viewer for Windows, in the style of the ZCode viewer.**

Markdown Viewer renders `.md`/`.markdown` files exactly like the
[ZCode](https://github.com/zai-org/ZCode) md viewer — same renderer, same
plugins, same design tokens, pixel for pixel — inside a lightweight classic
Notepad-style shell. Any other text file — logs, subtitles, NFO art, files
without an extension (`LICENSE`, `Dockerfile`) — opens as a monospaced
plain-text view in the same ZCode code card; binaries are refused.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/k0v3R/MarkdownViewer)](https://github.com/k0v3R/MarkdownViewer/releases)
[![CI](https://github.com/k0v3R/MarkdownViewer/actions/workflows/ci.yml/badge.svg)](https://github.com/k0v3R/MarkdownViewer/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)]()
[![Electron](https://img.shields.io/badge/Electron-45-47848F.svg)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)]()
[![Tests](https://img.shields.io/badge/tests-124%20passing-brightgreen.svg)]()

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/preview-dark.png">
    <img src="docs/img/preview-light.png" alt="Markdown Viewer — markdown preview of demo.md" width="220" />
  </picture>
  &nbsp;&nbsp;
  <img src="docs/img/edit-light.png" alt="Edit mode — plain text" width="220" />
  &nbsp;&nbsp;
  <img src="docs/img/preview-dark-code.png" alt="Dark preview: code fields, math, Mermaid, table" width="220" />
</p>

</div>

Open a `.md` file → it renders in **Preview** mode, exactly like ZCode's
viewer. Open any text file (`.log`, `.srt`, extension-less `LICENSE`) → a
monospaced text view with wrap and copy. Press **Ctrl+M** (or the
Preview/Edit toggle) → plain-text editing in the classic Notepad tradition.
Multiple documents live in tabs under a custom title bar.

## Download

Grab the installer or the portable exe from
[Releases](https://github.com/k0v3R/MarkdownViewer/releases): every `v*` tag is
built automatically by CI for Windows x64. The installer registers the
`.md`/`.markdown` file association; other text files open via drag & drop,
the Open dialog or Explorer's "Open with".

## Features

**Viewer**

- **Preview by default** for `.md`/`.markdown` files; any other text file
  (log, srt, nfo, txt, extension-less) opens as a monospaced plain-text view;
  classic editing on toggle
- **ZCode-identical rendering**: streamdown (static) + GFM, KaTeX math
  (`$...$` and `$$...$$`), Mermaid diagrams, Shiki `github-light`/`github-dark`
  code highlighting *without* line numbers, zai light/dark design tokens
- **Code fields** exactly like ZCode: language chip with the matching file icon
  (the ZCode material icon chain over the vendored 1146-icon set; only the
  resolver-reachable icons ship in the bundle), wrap + copy actions, 6px
  hover-only scroller
- **Tables**: rounded frame with a Copy Markdown / Download CSV toolbar;
  the hover-only virtual scrollbar appears only when the table overflows and
  sticks to the viewport bottom for tall tables
- **Images**: bordered thumbnails, a gallery for 2+ images in one paragraph, and
  a pan/zoom lightbox whose prev/next stays inside the gallery
- **Mermaid**: rendered in ZCode's borderless code-block shell, with a
  fit-on-open preview that zooms (wheel, `+`/`-`) and pans
- **Local links**: `[x](other.md)` opens that file in the window, image links
  open the lightbox, `mailto:`/`tel:` go to the OS; relative images render
  through the internal `mdimg://` protocol
- **Anchors**: `#heading` links scroll to the heading slug

**Classic Notepad shell**

- **Multi-document tabs**: drag to reorder, `+` for a new blank tab, per-tab
  mode/undo/scroll; closing the last blank tab closes the window
- **Classic menus** File / Edit / View / Help over a hidden native accelerator
  menu; custom title bar, status bar (`Ln x, Col y` in edit, word/char counts
  in preview, plus zoom · EOL · encoding)
- **Find & Replace** (**Ctrl+F** / **Ctrl+H**, F3, direction, match case,
  wrap around) in edit mode
- **Encodings like classic Notepad**: UTF-8 (default), UTF-8 BOM, UTF-16 LE/BE,
  ANSI (Windows-1252) — detected on open, preserved on save
- **Time/Date** (**F5**), Word Wrap, zoom **Ctrl+=** / **Ctrl+-** / **Ctrl+0**
  (document pane only — window chrome stays fixed)
- **Session memory**: window bounds, theme, word wrap, status bar, zoom, recent
  files (startup is always one empty document)
- **Light / Dark / System** theme (zai palettes)
- **Drag & drop** any text file onto the window to open it (binaries are
  refused with a clear message)
- **Single instance**: opening a file from Explorer routes into the running
  window
- **Save conflicts**: disk `mtime`/`size` baseline; Overwrite / Reload / Cancel
  if the file changed outside the app
- **Native context menu** on editable text and viewer selections
- **Action feedback**: ZCode-style toasts for table copy/CSV and image download
  (native Save dialog)

## Shortcuts

| Action | Keys |
| --- | --- |
| Toggle Preview / Edit | `Ctrl+M` |
| New / Open / Save / Save As | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+Shift+S` |
| Find / Find Next / Replace | `Ctrl+F` / `F3` / `Ctrl+H` |
| Time/Date | `F5` |
| Zoom | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |

More viewer shots — math, Mermaid and tables — are in the gallery above
(light and dark, preview and edit; screenshots are 720×1280 portrait).

## Build & run

```bash
npm install          # deps (Node 26); approve the electron postinstall script
npm run dev          # electron-vite dev
npm run dev:renderer # renderer only in a plain browser (ZCode comparison)
npm test             # vitest — 124 tests
npm run typecheck    # tsc --noEmit
```

Distributables (icons are regenerated from `src/assets/app-icon.svg` first;
`build/` is gitignored):

```bash
npm run dist            # unpacked build in release/win-unpacked
npm run dist:portable   # release/MarkdownViewer-Portable-<ver>.exe
npm run dist:installer  # release/Markdown Viewer Setup <ver>.exe
```

The installer registers the `.md`/`.markdown` file association.

> Requires Windows 10/11 x64. `dist:*` writes to `release/` (gitignored).

## Architecture

```
electron/main, electron/preload   window, single instance, hidden native menu
                                  (accelerators), mdimg://, IPC, session store,
                                  file IO, contextBridge API
src/                              React renderer: App state machine (view|edit),
                                  streamdown viewer in src/viewer/, editor, find,
                                  shell chrome
  src/viewer/                     MarkdownView, CodeBlock (Shiki), Streamdown
                                  components (tables, images, links), fileIcons,
                                  scrollbarActivity, Tooltip, ImageLightbox,
                                  MermaidBlock/Preview, ToastHost, icons
  src/lib/                        anchors, links (urlTransform), markdownBlocks
                                  (gallery grouping), tableScrollbar, panZoom,
                                  diagramZoom, download, find
  src/assets/file-icons/          1146 vendored ZCode material file icons
                                  (the resolver-reachable subset is bundled)
shared/                           types + pure logic shared by all processes
tests/                            vitest suites; fixtures in tests/fixtures/
scripts/                          manual diagnostics — see scripts/README.md
```

Process split, IPC channels, build pipeline and protocols:
[docs/architecture.md](docs/architecture.md). Contributing and conventions:
[docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). Viewer-fidelity decisions:
[ADR-0002](docs/adr/0002-zcode-viewer-parity.md). Domain terms:
[GLOSSARY.md](GLOSSARY.md).

The renderer never touches the filesystem — all IO, dialogs and window control
go through IPC (`contextIsolation` + `sandbox: true`).

### Viewer fidelity

Design tokens and element styles are ported from
[zai-org/ZCode](https://github.com/zai-org/ZCode) `packages/ui`
(`message.tsx`, `markdown-table.tsx`, `codePreviewSettings.ts`, `styles.css`):
14px base / leading 1.75 / tracking wide, `space-y-4` block rhythm, heading
ladder `mt-6 mb-4`, `strong` = 500, inline code `rounded-md` on 50%
`#e6e6e6`/`#363636`, tables in `rounded-xl border` frames with `px-3 py-2`
cells, blockquote `border-l-2 pl-3`, `hr` `my-6` in `--border`, links sky-500 /
`#80beff`, code fields `my-4 border bg-background` with language chip + wrap/copy
and a 6px hover-only diffs scroller, images `max-h-90 max-w-1/2 rounded-xl` with
a bordered gallery, ZCode-style tooltips, dialogs and toasts.

Three scrollbar models are kept separate: ZCode activity scrollbars on the pane,
the 6px hover-only bar inside code fields, and the table's overflow-gated
virtual bar. Compare against `npm run dev:renderer` with the `src/lib/sample.ts`
fixture. Details and intentional deviations: [ADR-0002](docs/adr/0002-zcode-viewer-parity.md).

## Contributing

Issues and pull requests are welcome. Please use the
[bug](.github/ISSUE_TEMPLATE/bug_report.yml) and
[feature](.github/ISSUE_TEMPLATE/feature_request.yml) templates, read
[docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) and keep viewer changes consistent
with the ADRs. Security issues: see [SECURITY.md](.github/SECURITY.md) — do not
open a public issue.

## License and notices

First-party code is MIT ([LICENSE](LICENSE)) — Copyright © 2026
[k0v3R](https://github.com/k0v3R).

The viewer is a source-level port of the ZCode markdown viewer (**Apache-2.0**)
and vendors its material file icons (upstream
[Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme),
MIT) — attribution and modification statements:
[NOTICE.md](NOTICE.md). A copy of the Apache License, Version 2.0 is included at
[LICENSE-Apache-2.0.txt](LICENSE-Apache-2.0.txt).

Bundled dependency licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
Electron additionally redistributes Chromium and Node.js under their own
licenses; electron-builder bundles `LICENSE.electron.txt` /
`LICENSES.chromium.txt` into distributables.
