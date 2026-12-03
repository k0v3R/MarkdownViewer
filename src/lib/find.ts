export interface FindOptions {
  query: string;
  matchCase: boolean;
  wrap: boolean;
  direction: "down" | "up";
}

export type MatchRange = readonly [number, number];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function indexOfFrom(haystack: string, needle: string, from: number, matchCase: boolean): number {
  if (!matchCase) {
    haystack = haystack.toLowerCase();
    needle = needle.toLowerCase();
  }
  return haystack.indexOf(needle, from);
}

function lastIndexOfBefore(
  haystack: string,
  needle: string,
  before: number,
  matchCase: boolean,
): number {
  if (!matchCase) {
    haystack = haystack.toLowerCase();
    needle = needle.toLowerCase();
  }
  return haystack.lastIndexOf(needle, Math.max(0, before));
}

/** Find the next match after `from`, optionally wrapping around the document. */
export function findNextMatch(
  text: string,
  options: FindOptions,
  from: number,
): MatchRange | null {
  const { query, matchCase, wrap, direction } = options;
  if (!query) return null;

  if (direction === "down") {
    const index = indexOfFrom(text, query, from, matchCase);
    if (index !== -1) return [index, index + query.length];
    if (wrap) {
      const wrapped = indexOfFrom(text, query, 0, matchCase);
      if (wrapped !== -1) return [wrapped, wrapped + query.length];
    }
    return null;
  }

  const searchEnd = Math.max(0, from - query.length);
  const index = lastIndexOfBefore(text, query, searchEnd, matchCase);
  if (index !== -1) return [index, index + query.length];
  if (wrap) {
    const wrapped = lastIndexOfBefore(text, query, text.length, matchCase);
    if (wrapped !== -1) return [wrapped, wrapped + query.length];
  }
  return null;
}

export function replaceAllMatches(
  text: string,
  query: string,
  replacement: string,
  matchCase: boolean,
): { text: string; count: number } {
  if (!query) return { text, count: 0 };
  const flags = matchCase ? "g" : "gi";
  const regex = new RegExp(escapeRegExp(query), flags);
  const matches = text.match(regex);
  return { text: text.replace(regex, () => replacement), count: matches ? matches.length : 0 };
}

/** Format for the Time/Date command (classic Notepad F5). */
export function formatDateTime(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}.${pad(
    date.getMonth() + 1,
  )}.${date.getFullYear()}`;
}
