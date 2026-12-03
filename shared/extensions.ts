/** The one allowlist of file types this editor opens (argv, dialogs, drag&drop). */

export const OPENABLE_EXTENSIONS = ["md", "markdown", "txt"] as const;

export function isOpenablePath(path: string): boolean {
  return /\.(md|markdown|txt)$/i.test(path);
}
