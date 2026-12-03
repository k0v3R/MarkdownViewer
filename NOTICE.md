# NOTICE

This file contains attribution and modification statements required by the
licenses of third-party material incorporated into Markdown Viewer. It applies to
the source code in this repository and to any built distributables.

## 1. ZCode (Apache-2.0) — ported viewer behaviour and design tokens

The markdown preview is a source-level port of the ZCode markdown viewer,
[ZCode](https://github.com/zai-org/ZCode) (© ZCode contributors), licensed
under the Apache License, Version 2.0 (see
<https://github.com/zai-org/ZCode/blob/main/LICENSE>).

**Derived material** (ported, not copied verbatim as whole files):

- Design tokens, typography values and element styles from ZCode's
  `packages/ui` (`message.tsx`, `markdown-table.tsx`,
  `codePreviewSettings.ts`, `styles.css`), re-expressed in
  `src/styles/viewer.css` and `src/viewer/` components (see
  [ADR-0002](docs/adr/0002-zcode-viewer-parity.md)).
- The file-icon resolution chain (`language → representative filename →
  stem/name map → extension map → <name>.svg`) reimplemented in
  `src/viewer/fileIcons.ts`.
- 1146 material file icons in `src/assets/file-icons/`, vendored from ZCode's
  `out/renderer/material-icons/` build output (see §2 for their upstream
  license).

**Modifications** relative to ZCode, per Apache-2.0 §4(b): the ported
behaviour was re-implemented as standalone React components without ZCode's
stores/RPC/diffs runtime; the table "expand scroll area" toggle and the
fullscreen "preview table" dialog were intentionally not ported; viewer icon
buttons render at 85% opacity instead of full foreground; code-field and
editor bottom padding was reduced (see ADR-0002 "Consequences"). The vendored
icon set is unmodified.

The Apache-2.0 notice and license text apply to this derived material; a copy
of the Apache License, Version 2.0 is included at
[LICENSE-Apache-2.0.txt](LICENSE-Apache-2.0.txt). They do not relicense the
rest of Markdown Viewer, which remains MIT (see [LICENSE](LICENSE)).

## 2. Material Icon Theme (MIT) — vendored file icons

The 1146 SVGs in `src/assets/file-icons/` originate from
[Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme)
(© Material Icon Theme contributors), licensed under the MIT License
(see the
[license text](https://marketplace.visualstudio.com/items/PKief.material-icon-theme/license)).
They were extracted from ZCode's build output and are redistributed unmodified
(no hand edits — `src/viewer/fileIcons.ts` decides which icon is used).

MIT requires the copyright and permission notice to accompany redistributions:

> Copyright (c) Material Icon Theme contributors
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.

Keep this file in source archives and built distributables.

## 3. Other third-party components

Bundled npm dependencies (React, Streamdown, Shiki, KaTeX, Mermaid, Electron,
…) are listed with their licenses in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Electron additionally
redistributes Chromium and Node.js under their own licenses; electron-builder
bundles `LICENSE.electron.txt`/`LICENSES.chromium.txt` into distributables.
