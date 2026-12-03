# Third-Party Notices

Dependencies bundled into Markdown Viewer (the Vite build folds `dependencies`
into `out/`; electron-builder packs `out/**` plus `package.json`) and their
licenses, verified against the npm registry on 2026-12-01. Keep this file in
sync when dependencies change.

| Component | License | Source |
| --- | --- | --- |
| electron | MIT | <https://github.com/electron/electron> |
| react / react-dom | MIT | <https://react.dev/> |
| streamdown | Apache-2.0 | <https://streamdown.ai> |
| @streamdown/cjk | Apache-2.0 | <https://github.com/vercel/streamdown> |
| @streamdown/math | Apache-2.0 | <https://github.com/vercel/streamdown> |
| @streamdown/mermaid | Apache-2.0 | <https://github.com/vercel/streamdown> |
| shiki | MIT | <https://github.com/shikijs/shiki> |
| katex | MIT | <https://katex.org> |
| mermaid | MIT | <https://github.com/mermaid-js/mermaid> |
| cytoscape (bundled via mermaid) | MIT | <http://js.cytoscape.org> |

For Apache-2.0 components (streamdown and its plugins), redistribution must
include the Apache-2.0 license text (a copy is included at
[LICENSE-Apache-2.0.txt](LICENSE-Apache-2.0.txt);
<https://www.apache.org/licenses/LICENSE-2.0>) with the distributable. Dev-only dependencies (vitest, typescript,
electron-builder, …, licensed MIT/ISC/…) are not bundled into distributables
and are covered by their upstream packages.

Ported material from ZCode and the vendored material icon set are covered in
[NOTICE.md](NOTICE.md), not here. Electron itself redistributes Chromium and
Node.js under their own licenses; electron-builder emits
`LICENSE.electron.txt` / `LICENSES.chromium.txt` into the packaged app.
