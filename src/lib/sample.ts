/** Sample document used for the browser preview mode and visual comparison. */
export const SAMPLE_MARKDOWN = `# Markdown Viewer

A simple **markdown viewer** — the classic Windows **Notepad** shell around a
ZCode-style rendered preview. Press \`Ctrl+M\` to switch between *preview* and
*plain text editing*.

A second paragraph follows the first: the space-y rhythm leaves 16px between
them, exactly like ZCode's MessageResponse.

## Text formatting

This paragraph has **bold** (rendered medium-weight, ZCode style), *italic*,
~~strikethrough~~ and a [link](https://github.com/zai-org/ZCode). Inline code
looks like \`const answer = 42\` and math works too: $E = mc^2$.

[Back to formatting](#text-formatting) · [Mail us](mailto:test@example.com)

### Deeper headings

#### Fourth level

##### Fifth level

###### Sixth level

Display math:

$$
\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

## Lists

1. Opens in **preview** mode
2. Toggle with \`Ctrl+M\`
   - Nested bullet with *emphasis*
   - Another item
3. Saves UTF-8 / UTF-16 / ANSI like classic Notepad

- [x] Word wrap
- [x] Find and replace
- [ ] Print (not yet)

## Table

| Feature | Shortcut | State |
| --- | --- | --- |
| Toggle preview | \`Ctrl+M\` | done |
| Find and replace | \`Ctrl+F\` | done |
| Time/Date | \`F5\` | done |

## Wide table

| Component | Props | State | Effect | Default | Since | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| MarkdownView | source, plugins | mode | slugs | static | 1.0 | wraps Streamdown |
| CodeBlock | node, wrap | tokens, copied | highlight | text | 1.0 | shiki dual theme |
| MdTable | children | edge | sync | - | 1.1 | hover scrollbar |
| MdImage | src, alt | status | zoom | - | 1.0 | shimmer lightbox |

## Tall table

| Row | Value | Note |
| --- | --- | --- |
| 01 | alpha | sticky bar appears once this table exceeds 80% of the viewport |
| 02 | bravo |  |
| 03 | charlie |  |
| 04 | delta |  |
| 05 | echo |  |
| 06 | foxtrot |  |
| 07 | golf |  |
| 08 | hotel |  |
| 09 | india |  |
| 10 | juliett |  |
| 11 | kilo |  |
| 12 | lima |  |
| 13 | mike |  |
| 14 | november |  |
| 15 | oscar |  |
| 16 | papa |  |
| 17 | quebec |  |
| 18 | romeo |  |

## Quote

> Minimalism is not about having less.
> It is about holding only what matters.

## Code

\`\`\`bash
npm install          # Node 26; approve the electron postinstall script
npm run dev          # electron-vite dev
npm run dev:renderer # renderer only, plain browser at http://127.0.0.1:5173
npm test             # vitest, tests/**/*.test.ts
npm run typecheck    # tsc --noEmit over shared/, electron/, src/, tests/
\`\`\`

\`\`\`ts
interface Doc {
  path: string | null;
  dirty: boolean;
}

export function title(name: string, dirty: boolean): string {
  return (dirty ? "*" : "") + name + " - Markdown Viewer";
}
\`\`\`

\`\`\`python
def greet(name: str) -> str:
    return f"Hello, {name}!"

print(greet("Markdown Viewer"))
\`\`\`

\`\`\`json
{
  "name": "markdown-viewer",
  "private": true,
  "numbers": [1, 2.5, -42],
  "flag": false,
  "nothing": null
}
\`\`\`

\`\`\`text
Plain text block — ZCode resolves the icon to document.svg (blue Material sheet).
\`\`\`

\`\`\`powershell
Get-ChildItem -Path $env:USERPROFILE -Recurse -File | Where-Object { $_.Length -gt 1MB } | Sort-Object Length -Descending | Select-Object -First 20 FullName, Length
\`\`\`

\`\`\`notes
An unknown language requests notes.svg, misses, and falls back to document.svg.
\`\`\`

## Images

![Single blue sample](./assets/sample-blue.svg)

A sentence with two thumbnails: ![Blue sample](/assets/sample-blue.svg) and
![Green sample](/assets/sample-green.svg).

![Blue sample](/assets/sample-blue.svg) ![Green sample](/assets/sample-green.svg)

![Gallery one](/assets/sample-blue.svg)

![Gallery two](/assets/sample-green.svg)

![Gallery three](/assets/sample-blue.svg)

![Missing image](./assets/missing-image.png)

## Duplicate

First duplicate heading.

## Duplicate

Second duplicate heading ([first one](#duplicate), [second one](#duplicate-1)).

## Mermaid

\`\`\`mermaid
graph LR
  A[Open .md] --> B{Preview}
  B -->|Ctrl+M| C[Edit]
  C -->|Ctrl+S| A
\`\`\`

\`\`\`mermaid
this is not a diagram
\`\`\`

---

Ready. Open a file with \`Ctrl+O\`.
`;
