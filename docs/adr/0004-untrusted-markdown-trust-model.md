# Trust untrusted markdown at the renderer sanitizer, not at the IPC layer

Markdown is hostile input: a downloaded `.md` file may contain crafted raw
HTML, links, image references and fenced code. The viewer renders that content
in the same origin as its own UI and exposes a file-capable API to the renderer
(`file:read`, `file:write`, `file:stat`, `shell:open-external`, `media:save-image`).
Decision (2026-12-17): the single defense line against malicious markdown is the
renderer-side sanitizer chain — `rehype-raw` → `rehype-sanitize` (GitHub-style
schema) followed by the app's `urlTransform` ([`src/lib/links.ts`](../../src/lib/links.ts))
— with main-process re-validation only on the external-open boundary
(`shell:open-external` http/mailto/tel regex, `setWindowOpenHandler` denying
everything but https?, `will-navigate` prevented). The IPC layer deliberately
does **not** restrict `file:read/write/stat` to an allowlist of the open
document or dialog-picked directories, and `mdimg://` deliberately answers any
drive-absolute (or UNC) image path.

Accepted residual risks, both inherent to a local file viewer:

- **Renderer compromise = file system access.** Any XSS that survives the
  sanitizer could call `window.api` and read or overwrite arbitrary files.
  There is no second line of defense in the IPC layer. Mitigations in place:
  `contextIsolation` + `sandbox` on, no `nodeIntegration`, links and
  `javascript:`/`data:`/`file:` targets stripped before render, external opens
  re-validated in main.
- **Disk and intranet probing.** Markdown images can be pointed at
  drive-absolute paths (`mdimg` load-vs-error oracle reports file existence)
  and at `http(s)` URLs (CSP allows `img-src https: http:`), so a crafted
  document can detect images on disk and probe localhost/intranet endpoints.

Why accepted: a path allowlist would block legitimate uses this viewer is
built for — opening any text file, following relative links between files,
saving to any user-chosen location — while markdown-sanitizer bypasses are the
only realistic attack vector (the attack surface is the sanitize chain, not the
IPC). Closing the probing oracle would require breaking remote-image rendering
or an image-path allowlist, which breaks relative images in any document.

Consequences: any change that widens what the renderer can ask main to do must
go through the sanitizer first in the threat review; sanitizer/schema upgrades
of `streamdown`/`hast-util-sanitize` are security-relevant dependency bumps,
not routine updates; `docs/architecture.md` remains the contract for what the
`AppApi` surface may grow. If a sanitizer escape is ever published against the
pipeline, the follow-up is IPC hardening (document-scoped default allowlist
with dialog-granted path grants), not rate-limiting or obfuscation.

## Considered Options

- **Path allowlist in IPC handlers** — rejected for now: blocks legitimate
  whole-disk viewing workflows (the app's purpose is opening arbitrary text
  files), and defends a layer that is only reachable after a sanitizer bypass.
  Documented as the designated follow-up if that bypass ever happens.
- **Disable remote images / drop `img-src http(s)`** — rejected: breaks
  remote-image markdown, a normal part of the format; the probing risk is
  disclosed here instead.
- **Move file I/O behind a dialog-only broker** — rejected: relative links
  between files (a core markdown navigation pattern) and argv/MRU opens need
  non-dialog reads.
