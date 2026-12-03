/**
 * File name for an image downloaded from the lightbox. ZCode names the file
 * after the image's alt text (its `filename` field); we keep that but make sure
 * the name carries the source extension so the OS opens it correctly.
 */

export function imageDownloadName(
  alt: string,
  src: string,
  index: number,
): string {
  const sourceName = sourceFileName(src);
  const sourceExt = extensionOf(sourceName);
  const fromAlt = alt.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ");

  if (fromAlt) {
    const altExt = extensionOf(fromAlt);
    if (altExt) return fromAlt;
    return `${fromAlt}${sourceExt || ".png"}`;
  }
  if (sourceName) return sourceName;
  return `image-${index + 1}${sourceExt || ".png"}`;
}

function sourceFileName(src: string): string {
  const withoutQuery = src.split(/[?#]/)[0] ?? "";
  const pseudo = /^md(?:img|file):\/\/local\/(.+)$/i.exec(withoutQuery);
  const decoded = safeDecode(pseudo ? pseudo[1] : withoutQuery);
  const path = decoded.replace(/\\/g, "/");
  const name = path.slice(path.lastIndexOf("/") + 1);
  return name.replace(/[\\/:*?"<>|]+/g, "-");
}

function extensionOf(name: string): string {
  const match = /\.[a-z0-9]{1,8}$/i.exec(name);
  return match ? match[0].toLowerCase() : "";
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
