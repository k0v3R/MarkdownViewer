/**
 * ZCode's markdown preprocessing/grouping rules (ported from the bundled
 * message renderer): consecutive image-only lines separated by blank lines are
 * joined into one paragraph so the image element can render them as a gallery.
 */

/** A line that contains nothing but one markdown image. */
const IMAGE_ONLY_LINE = /^\s*!\[[^\]]*]\([^\n]+\)\s*$/;
const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;

export function groupStandaloneImages(markdown: string): string {
  const lines = markdown.split("\n");
  const out: string[] = [];
  let fenceChar: string | null = null;
  let fenceLength = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";

    const fence = FENCE.exec(line);
    if (fence) {
      const char = fence[2][0];
      const info = fence[3] ?? "";
      if (fenceChar === char && fence[2].length >= fenceLength && info.trim() === "") {
        fenceChar = null;
        fenceLength = 0;
      } else if (!fenceChar && (char === "~" || !info.includes("`"))) {
        fenceChar = char;
        fenceLength = fence[2].length;
      }
      out.push(line);
      continue;
    }

    if (!fenceChar && IMAGE_ONLY_LINE.test(line)) {
      out.push(line);
      let next = index + 1;
      while (next < lines.length && (lines[next] ?? "").trim() === "") next += 1;
      if (next > index + 1 && next < lines.length && IMAGE_ONLY_LINE.test(lines[next] ?? "")) {
        // Drop the blank run: the next image line joins this paragraph.
        index = next - 1;
      }
      continue;
    }

    out.push(line);
  }

  return out.join("\n");
}

export interface HastLikeChild {
  type?: string;
  value?: string;
  tagName?: string;
}

/**
 * ZCode renders 2+ images in one paragraph as a gallery. Whitespace-only text
 * nodes are ignored; any real text keeps the paragraph (and its images) normal.
 */
export function isImageGalleryChildren(children: HastLikeChild[]): boolean {
  const meaningful = children.filter(
    (child) => !(child.type === "text" && !(child.value ?? "").trim()),
  );
  return (
    meaningful.length >= 2 &&
    meaningful.every((child) => child.type === "element" && child.tagName === "img")
  );
}
