# Architecture

Three Electron processes with one strict rule: **the renderer never touches the filesystem** — all IO, dialogs and window control go through IPC.

## Processes

- **main** (`electron/main/`) — window creation, single-instance lock, the hidden native application menu (`menu.ts`; the right-click text menu is renderer-drawn in `src/shell/ContextMenu.tsx` so it shares the dropdown chrome), file IO over the shared codecs (`files.ts`), session store (`session.ts`), `mdimg://` protocol, all `ipcMain` handlers.
- **preload** (`electron/preload/index.ts`) — `contextBridge` exposes `window.api` under `contextIsolation` + `sandbox: true`. The exposed object is annotated with `AppApi` in `shared/types.ts`, so drift between the two surfaces fails typecheck.
- **renderer** (`src/`) — React app: document state machine in `App.tsx`, markdown viewer in `src/viewer/` (streamdown + Shiki + KaTeX + Mermaid, ZCode-identical styles — see [Viewer rendering](#viewer-rendering)), classic shell chrome in `src/shell/`.
- **shared** (`shared/`) — types and pure logic used by all three sides: `types.ts`, `text.ts` (encodings/EOL codecs + the `looksLikeText` binary sniff), `policy.ts` (conflict decisions), `extensions.ts` (file-type policy: `TEXT_EXTENSIONS` for the Open-dialog filter, `isMarkdownPath` for the markdown-vs-plain preview decision), `images.ts` (image-extension allowlist for `mdimg://` and image saving), `paths.ts` (Windows path identity for MRU/tab dedupe).

## IPC contract

Invoke channels (`ipcMain.handle` ⇄ `window.api`):

| Channels | Purpose |
| --- | --- |
| `session:get` / `session:patch` | read the Session / patch it through the `mergeSessionPatch` allowlist |
| `file:read` / `file:write` / `file:stat` | encoding-aware IO, content-gated: opening is decided by a text sniff of the file head, not by extension (binaries and folders are rejected with a clear error); disk stat for conflict baselines |
| `dialog:open` / `dialog:save` | open (multi-select) and Save As dialogs |
| `dialog:confirm-dirty` / `dialog:confirm-dirty-multiple` / `dialog:confirm-external` / `dialog:error` | save-changes and external-change prompts, error boxes |
| `doc:dirty-count` / `doc:title` | dirty count for the window close flow; native title sync |
| `window:close` / `window:force-close` / `window:toggle-maximize` / `window:zoom` | window control; document-pane zoom factor (0.5–3), applied by the renderer as CSS zoom on the content pane only (window chrome stays fixed) |
| `shell:open-external` | hand http(s), mailto and tel URLs to the OS |
| `media:save-image` | save a viewed image (mdimg/mdfile/http(s)/data source) through a native Save dialog |
| `app:clear-recent-files` | empty the main-owned recent-files list |
| `app:take-initial-path` | one-shot pull of the argv/second-instance path |
| `help:about` | About dialog |

Push channel: main → renderer `app:event`, carrying the discriminated union `AppEvent` (`shared/types.ts`) — menu actions (`menu:*`), UI setting mirrors (`ui:*`, including `ui:recent-files` for the recent-files list), `app:open-path`, `app:close-after-save`. The renderer subscribes once via `api.onEvent`.

## Build pipeline and runtime paths

`electron.vite.config.ts` builds three entry points into `out/`: `electron/main/index.ts` → `out/main/index.js`, `electron/preload/index.ts` → `out/preload/index.js`, `src/index.html` → `out/renderer/`. The main process depends on this compiled sibling layout: `join(__dirname, "../preload/index.js")` and `join(__dirname, "../renderer/index.html")` in `electron/main/index.ts`. `electron-builder.yml` packs `out/**` + `package.json` into an asar; every dependency lives in `devDependencies` (the renderer bundles them all through electron-vite, and main/preload require only Electron and Node builtins), so the production `node_modules` closure stays out of the asar; `electronLanguages` keeps only `en-US.pak` and `compression: maximum` shrinks the artifacts. The installer/exe icon comes from `build/icon.ico` (generated — see `scripts/README.md`).

`npm run dev:renderer` (`config/renderer-preview.config.mts`) runs the same renderer in a plain browser (Vite's default port 5173, falling back to the next free port) with the sample document — for side-by-side comparison against the ZCode viewer.

## Viewer rendering

The preview is Streamdown with `mode="static"` and the cjk/math/mermaid plugins. Our own element overrides replace streamdown's defaults, so every ZCode behaviour lives in one module:

- **`StreamdownComponents.tsx`** — element overrides: headings/paragraphs/blockquote/lists/hr, links (local files open in-app, `#anchors` scroll — headings first, then raw element ids, `mailto`/`tel` go to the OS, image links open the lightbox), tables (`MdTable`: csv/copy toolbar, virtual scrollbar, edge shadows, toasts), images (`MdImage`: thumbnail, gallery grouping/navigation, lightbox), and the `pre` dispatcher: fenced languages → `CodeBlock`, `mermaid` → `MermaidBlock`.
- **`CodeBlock.tsx`** — Shiki `codeToTokens` (github-light/github-dark, `defaultColor: false`, LRU token cache with in-flight dedupe and plain-text fallback) and the ZCode header: language chip + wrap/copy.
- **`PlainTextView.tsx`** — non-markdown documents (log/srt/nfo/extension-less): the whole file in one `<pre>` inside the ZCode code card (chip icon via the `fileIcons.ts` chain, copy action, Word-Wrap-driven `.wrap` body). Only scoped `.md-plaintext-doc` rules were appended to `viewer.css`; the ported ZCode rules stay verbatim (ADR-0002).
- **`fileIcons.ts`** — ZCode's exact icon chain: code language → representative filename → stem/name map → extension map → `<name>.svg`; a missing SVG falls back to `document.svg`, and only a missing document icon to the inline gray outline. All 1146 material file icons stay vendored in `src/assets/file-icons/`, but only the resolver-reachable subset (86 files — every name the maps reference plus common bare language names) is imported and bundled (ADR-0002); anything else falls back to `document.svg` exactly like a missing file.
- **`scrollbarActivity.ts` + `viewer.css`** — ZCode's activity scrollbars: thumbs are transparent at rest and fade in on scroll or when the pointer nears the bar (30% foreground on thumb hover, 45% while dragging, 1s idle hide). Code fields use the diffs-style 6px hover-only bar instead; tables hide their native bar and drive a virtual one gated on overflow (`src/lib/tableScrollbar.ts`), sticky when the table exceeds 80% of the viewport. The plain-text editor (`src/editor/PlainTextEditor.tsx`) reuses the pane model: its textarea carries `md-scroll` and attaches `attachScrollbarActivity`, so edit mode draws the same activity bar as the preview.
- **`Tooltip.tsx`** — portal-based ZCode tooltip that follows scroll/resize, flips to the other side near the preview-pane edges, and clamps horizontally; code cards are `overflow:hidden`, so CSS-only tooltips would be clipped.
- **`ImageLightbox.tsx` / `src/lib/panZoom.ts` / `src/lib/download.ts`** — image viewer (zoom 50–300%, drag-pan, gallery prev/next, native Save-dialog download) and the shared pan/zoom model also used by the mermaid preview.
- **`MermaidBlock.tsx` / `MermaidPreview.tsx` / `src/lib/diagramZoom.ts`** — renders mermaid through the `@streamdown/mermaid` instance (our `pre`/`code` overrides intentionally bypass streamdown's own diagram branch) inside ZCode's borderless code field; the preview fits on open and zooms at the pointer (wheel, `+`/`-`, presets, fit, reset).
- **`ToastHost.tsx`** — bottom-center viewer feedback for table copy/CSV and image downloads.

The sample in `src/lib/sample.ts` (paragraph rhythm, h1–h6, inline and display math, narrow/wide/tall tables, task lists, anchors, mermaid (including an error), image gallery/grouping/error, code fences) is the fixture for visual comparison; `tests/fileIcons.test.ts` and `tests/tableScrollbar.test.ts` pin the icon chain and the virtual-scrollbar geometry.

## mdimg:// protocol

Relative images in a markdown document load through the custom `mdimg://` scheme: the renderer resolves the image to an absolute path and requests `mdimg://local/<percent-encoded path>`. The handler (`registerImageProtocol` in `electron/main/index.ts`) percent-decodes the path and serves it via `net.fetch` only when it is drive-absolute or a UNC path (`\\server\share\…`), has an extension from the image allowlist, and exists as a file. `scripts/test-mdimg.js` exercises exactly this path.

## Session and conflict handling

Session state (`AppSession`) lives at `%APPDATA%/Markdown Viewer/session.json`: loaded synchronously at startup, saved debounced 300 ms, flushed on `before-quit`. The renderer patches it only through the `mergeSessionPatch` allowlist, so arbitrary fields are unreachable. The recent-files list (10 entries, File → Open Recent) is **main-owned**: every successful open — argv, second-instance, dialog, Save As — moves its path to the front (via `openPathInWindow` or the renderer's `lastFile` patch landing in `session:patch`), and the hidden application menu is rebuilt so the submenu reflects the list; only Clear empties it.

External-change detection keeps a baseline: each read records disk `mtimeMs` + `size`; at save, `resolveSaveConflict` (`shared/policy.ts`) compares against it and prompts Overwrite / Reload / Cancel on drift. Opening a path already held by a Tab goes through `resolveOpenConflict` (reload clean tabs, confirm dirty ones, ignore in-flight duplicates).

## Single instance and initial path

`requestSingleInstanceLock`; a second launch hands its argv path to the running window. Delivery is a **pull**: until the renderer has subscribed, the path is parked as `pendingInitialPath`, and the renderer takes it exactly once via `app:take-initial-path` when it mounts — no broadcast can race the mount (ticket 07; `scripts/test-argv-open.js` reproduces it).
