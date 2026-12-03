# Rebrand to Markdown Viewer and put viewing first

The project shipped internally as "Notepad.md" — a markdown notepad that
happened to render like ZCode. For the public release the framing inverts: the
product is a **simple `.md` viewer** whose rendering matches the ZCode viewer;
the classic Notepad shell (tabs, encodings, find & replace) remains the chassis
around it, not the headline. Decision (2026-12-04): identity moves to
**Markdown Viewer** — npm name `markdown-viewer`, `productName: Markdown
Viewer`, `appId: com.k0v3r.markdownviewer`, NSIS shortcut "Markdown Viewer",
artifacts `MarkdownViewer-Portable-<version>.exe` and `Markdown Viewer Setup
<version>.exe`, MIT copyright `k0v3R (https://github.com/k0v3R)`, GitHub
repository `k0v3R/MarkdownViewer`. Versioning restarts at 0.2.0 and git
history restarts with a single initial commit tagged `v0.2.0`.

Consequences: Electron's `userData` moves from `%APPDATA%/Notepad.md` to
`%APPDATA%/Markdown Viewer`, so pre-rebrand installs start with a fresh session
(window bounds, theme, recents reset) and the new `appId` makes NSIS treat it
as a separate program rather than an upgrade of "Notepad.md". Internal
identifiers follow the identity where they were branded — `NotepadSession` →
`AppSession`, `NotepadApi` → `AppApi` (matching the existing `AppEvent`), tab
drag MIME type `application/x-notepad-tab` → `application/x-markdown-viewer-tab`
— while references to *Microsoft's* Notepad ("classic Notepad" encodings,
F5 Time/Date) stay: they describe behaviour the shell deliberately mimics, not
the product's name.

## Considered Options

- **Keep "Notepad.md"** — rejected: the name promised an editor first, while
  the product's point is the ZCode-faithful viewer.
- **Space-free display name ("MarkdownViewer")** — rejected for UI/installer
  display ("Markdown Viewer" reads naturally); the npm name stays machine-safe
  (`markdown-viewer`) and the CLI-facing portable artifact stays space-free
  (`MarkdownViewer-Portable-*.exe`), so only the NSIS default name carries
  spaces ("Markdown Viewer Setup <version>.exe").
