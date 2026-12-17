/**
 * Windows path identity: NTFS is case-insensitive and accepts both
 * separators, so "C:\A.md", "c:/a.md" and "C:\a.md" are the same file.
 * Comparisons that decide "is this file already open / recently opened"
 * must use this instead of exact string equality.
 */
export function sameWindowsPath(a: string, b: string): boolean {
  const normalize = (path: string): string => path.toLowerCase().replace(/\//g, "\\");
  return normalize(a) === normalize(b);
}
