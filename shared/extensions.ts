/**
 * File-type policy shared by all processes.
 *
 * Opening is content-gated, not extension-gated: any file whose bytes look
 * like text can be opened (main sniffs the head). Extensions matter only for
 * the Open-dialog filter (`TEXT_EXTENSIONS`) and for deciding whether a
 * document previews as markdown (`isMarkdownPath`) — everything else renders
 * as plain text, including files with no extension at all (LICENSE, Dockerfile).
 */

/** Extensions named in the Open dialog filter (the dialog itself has an All Files entry too). */
export const TEXT_EXTENSIONS = ["md", "markdown", "txt", "log", "srt", "nfo"] as const;

/** A path with no markdown extension (or no path at all) renders as plain text. */
export function isMarkdownPath(path: string | null): boolean {
  return path === null || /\.(md|markdown)$/i.test(path);
}
