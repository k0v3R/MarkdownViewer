/** Image extensions servable through the mdimg:// protocol (one shared list). */

export const IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".bmp",
  ".ico",
  ".avif",
] as const;

const IMAGE_EXTENSION_SET = new Set<string>(IMAGE_EXTENSIONS);

/** True when the path's final extension is an image type (case-insensitive). */
export function hasImageExtension(path: string): boolean {
  const dot = path.lastIndexOf(".");
  if (dot < 0) return false;
  return IMAGE_EXTENSION_SET.has(path.slice(dot).toLowerCase());
}
