/** In-document heading anchors (ticket 09). */

/** GitHub-style slug from heading text: lowercase, letters/digits kept, spaces as dashes. */
export function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

/** Plain text of a hast subtree (heading children may include links/code). */
export function textFromHast(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const element = node as { type?: string; value?: unknown; children?: unknown[] };
  if (
    (element.type === "text" || element.type === "code" || element.type === "inlineCode") &&
    typeof element.value === "string"
  ) {
    return element.value;
  }
  if (Array.isArray(element.children)) {
    return element.children.map(textFromHast).join("");
  }
  return "";
}

/**
 * Per-document slug disambiguation: the first heading keeps its plain slug,
 * duplicates get "-1", "-2" suffixes just like GitHub's anchor ids. Lookups
 * are memoized per heading (position key) so repeated renders of the same
 * document keep stable ids instead of consuming new numbers.
 */
export interface SlugRegistry {
  unique(base: string, key: string): string;
}

export function createSlugRegistry(): SlugRegistry {
  const counts = new Map<string, number>();
  const assigned = new Map<string, string>();
  return {
    unique(base: string, key: string): string {
      if (key) {
        const cached = assigned.get(key);
        if (cached !== undefined) return cached;
      }
      const seen = counts.get(base) ?? 0;
      counts.set(base, seen + 1);
      const slug = seen === 0 ? base : `${base}-${seen}`;
      if (key) assigned.set(key, slug);
      return slug;
    },
  };
}

/**
 * Resolve an anchor href to the heading slug it targets. Handles the raw
 * "#anchor" form and the viewer library's "#user-content-anchor" rewrite.
 */
export function anchorSlugFromHref(href: string): string | null {
  if (!href.startsWith("#")) return null;
  let raw = href.slice(1);
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // Keep the raw form for malformed percent-encoding.
  }
  raw = raw.replace(/^user-content-/, "");
  const slug = headingSlug(raw);
  return slug.length > 0 ? slug : null;
}
