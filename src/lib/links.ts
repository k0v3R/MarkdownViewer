import { hasImageExtension } from "@shared/images";

/** Signature compatible with streamdown's `urlTransform` prop. */
export type SimpleUrlTransform = (url: string) => string | null;

/** Schemes handed to the OS browser / mail client. */
const EXTERNAL_SCHEMES = /^(https?|mailto|tel):/i;
/** Schemes that are already usable in the renderer (or blocked later by sanitize/CSP). */
const PASSTHROUGH_SCHEMES = /^(https?|mailto|tel|mdimg|mdfile|data|blob):/i;

/**
 * Build a streamdown urlTransform for markdown files opened from disk:
 * relative image sources become mdimg:// URLs served by the main process,
 * local file links become openable mdfile:// pseudo URLs, remote URLs pass
 * through, and anything unsafe is blocked.
 */
export function makeUrlTransform(currentDir: string | null): SimpleUrlTransform {
  return (url: string): string | null => {
    if (!url) return "";
    const trimmed = url.trim();
    if (!trimmed) return "";

    // In-document anchors stay untouched.
    if (trimmed.startsWith("#")) return trimmed;

    // Protocol-relative URLs have no meaning in a local file viewer.
    if (/^\/\//.test(trimmed)) return "";

    // Windows drive-absolute paths are files, not schemes ("C:\x").
    if (/^[A-Za-z]:[\\/]/.test(trimmed)) {
      return localTargetUrl(trimmed, currentDir);
    }

    // Any other scheme: keep the ones we support, block the rest
    // (javascript:, vbscript:, file:, ...).
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
    if (scheme) {
      const name = scheme[1].toLowerCase();
      if (name === "file") {
        const filePath = fileUrlToPath(trimmed);
        return filePath ? localTargetUrl(filePath, currentDir) : "";
      }
      return PASSTHROUGH_SCHEMES.test(trimmed) ? trimmed : "";
    }

    // Relative or root-absolute reference.
    if (!currentDir) return trimmed;
    return localTargetUrl(trimmed, currentDir);
  };
}

/** Strip the ?query / #fragment suffix of a URL-ish reference. */
function splitSuffix(value: string): string {
  const match = /^([^?#]*)([?#].*)?$/.exec(value);
  return match?.[1] ?? value;
}

/** Decode percent-encoded path segments exactly once. */
function decodePath(value: string): string {
  return value
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join("/");
}

/** Resolve "." / ".." segments and join with the document directory. */
function joinWindows(base: string, relative: string): string {
  const parts = base.replace(/[\\/]+$/, "").split(/[\\/]/);
  // A UNC base ("\\server\share") is already at its root when it has four
  // parts; popping past it would escape the share into the server level.
  const minParts = parts.length >= 4 && parts[0] === "" && parts[1] === "" ? 4 : 1;
  for (const segment of relative.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (parts.length > minParts) parts.pop();
      continue;
    }
    parts.push(segment);
  }
  return parts.join("\\");
}

function localTargetUrl(
  reference: string,
  currentDir: string | null,
): string {
  const decoded = decodePath(splitSuffix(reference));

  let localPath: string | null = null;
  if (/^[A-Za-z]:\//.test(decoded)) {
    localPath = decoded.replace(/\//g, "\\");
  } else if (decoded.startsWith("/")) {
    // Root-absolute references resolve against the document directory; without
    // one (browser preview) they keep their original form so Vite can serve them.
    localPath = currentDir
      ? joinWindows(currentDir, decoded.replace(/^\/+/, ""))
      : null;
  } else if (currentDir) {
    localPath = joinWindows(currentDir, decoded);
  }

  if (!localPath) return reference;

  if (hasImageExtension(localPath)) {
    // The file system does not understand ?query or #fragment.
    return `mdimg://local/${encodePath(localPath)}`;
  }
  return `mdfile://local/${encodePath(localPath)}`;
}

function fileUrlToPath(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.host && url.host !== "localhost") return null;
    let pathname = decodeURIComponent(url.pathname);
    if (/^\/[A-Za-z]:\//.test(pathname)) pathname = pathname.slice(1);
    return pathname.replace(/\//g, "\\");
  } catch {
    return null;
  }
}

function encodePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Extract the filesystem path behind an mdimg://local/ or mdfile://local/ URL. */
export function pathFromPseudoUrl(url: string): string | null {
  const match = /^md(img|file):\/\/local\/(.+)$/.exec(url);
  if (!match) return null;
  try {
    const decoded = decodeURIComponent(match[2]);
    // URL parsing collapses a UNC root ("\\server\share") to one leading
    // slash; restore it. Drive paths keep their decoded form (forward
    // slashes — Node and the mdimg handler accept either separator).
    if (!/^[A-Za-z]:/.test(decoded) && /^[\\/]/.test(decoded)) {
      const unified = decoded.replace(/\//g, "\\");
      return unified.startsWith("\\\\") ? unified : `\\${unified}`;
    }
    return decoded;
  } catch {
    return null;
  }
}

/** Whether the URL should be handed to the OS instead of the in-app viewer. */
export function isExternalUrl(url: string): boolean {
  return EXTERNAL_SCHEMES.test(url);
}
