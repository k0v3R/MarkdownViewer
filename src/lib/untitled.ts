/**
 * Names for fresh untitled tabs. Classic pattern: the first untitled tab is
 * plain "Untitled"; further ones take the lowest free "Untitled N" so closing
 * a tab frees its number for reuse instead of leaving gaps or, worse, handing
 * out a name an open tab already carries.
 */

const BASE = "Untitled";

export function nextUntitledName(takenNames: Iterable<string>): string {
  const taken = new Set(takenNames);
  if (!taken.has(BASE)) return BASE;
  let n = 2;
  while (taken.has(`${BASE} ${n}`)) n += 1;
  return `${BASE} ${n}`;
}
