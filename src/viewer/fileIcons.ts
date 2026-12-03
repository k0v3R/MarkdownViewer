/**
 * Colored file icons for the code-block language chip, ported 1:1 from ZCode:
 * language → default filename → extension → Material icon SVG. A missing SVG
 * falls back to `document.svg` (ZCode's <img onError> handler), and only a
 * missing `document.svg` reaches the inline gray outline.
 */

const iconUrls = import.meta.glob("../assets/file-icons/*.svg", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

const ICON_URL: Record<string, string> = {};
for (const [path, url] of Object.entries(iconUrls)) {
  const name = path.slice(path.lastIndexOf("/") + 1, -4);
  ICON_URL[name] = url;
}

/** ZCode's inline fallback: gray outline document (stroke #94A3B8, 1.2px). */
const FILE_ICON_FALLBACK =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%3E" +
  "%3Cpath%20d%3D%22M4.5%201.5h4.586L12.5%204.914V13a1.5%201.5%200%200%201-1.5%201.5h-6A1.5%201.5%200%200%201%203.5%2013V3A1.5%201.5%200%200%201%205%201.5Z%22%20" +
  "stroke%3D%22%2394A3B8%22%20stroke-width%3D%221.2%22%20stroke-linejoin%3D%22round%22%2F%3E" +
  "%3Cpath%20d%3D%22M9%201.75V5h3.25%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%221.2%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E" +
  "%3C%2Fsvg%3E";

/** Code language → representative filename (ZCode's code-block mapping). */
const LANG_FILE: Record<string, string> = {
  bash: "script.sh",
  cjs: "index.cjs",
  css: "style.css",
  go: "main.go",
  html: "index.html",
  javascript: "index.js",
  js: "index.js",
  jsx: "component.jsx",
  json: "data.json",
  markdown: "README.md",
  md: "README.md",
  mermaid: "diagram.mmd",
  mmd: "diagram.mmd",
  mjs: "index.mjs",
  python: "main.py",
  py: "main.py",
  rs: "main.rs",
  rust: "main.rs",
  sh: "script.sh",
  shell: "script.sh",
  toml: "config.toml",
  ts: "index.ts",
  tsx: "component.tsx",
  typescript: "index.ts",
  yaml: "config.yaml",
  yml: "config.yml",
  zsh: "script.zsh",
};

/** Well-known full filenames → icon. */
const FILE_NAME_ICON: Record<string, string> = {
  ".editorconfig": "editorconfig",
  ".env": "settings",
  ".gitattributes": "git",
  ".gitignore": "git",
  ".npmrc": "npm",
  ".nvmrc": "nodejs_alt",
  ".prettierrc": "prettier",
  ".yarnrc": "yarn",
  "babel.config": "babel",
  bun: "lock",
  "bun.lock": "lock",
  cargo: "rust",
  "cargo.lock": "lock",
  dockerfile: "docker",
  eslint: "eslint",
  "eslint.config": "eslint",
  gemfile: "gemfile",
  jest: "jest",
  "jest.config": "jest",
  makefile: "makefile",
  "package-lock": "lock",
  "pnpm-lock": "lock",
  readme: "readme",
  tsconfig: "tsconfig",
  vitest: "vitest",
  "vitest.config": "vitest",
  yarn: "yarn",
};

/** File extension → icon. */
const EXT_ICON: Record<string, string> = {
  backup: "document",
  bash: "console",
  cjs: "javascript",
  cts: "typescript",
  css: "css",
  doc: "word",
  docx: "word",
  go: "go",
  html: "html",
  java: "java",
  jpeg: "image",
  jpg: "image",
  js: "javascript",
  jsx: "react",
  json: "json",
  jsonl: "json",
  mjs: "javascript",
  md: "markdown",
  m4a: "audio",
  m4v: "video",
  flac: "audio",
  mov: "video",
  mp3: "audio",
  mp4: "video",
  ogg: "audio",
  opus: "audio",
  mts: "typescript",
  pdf: "pdf",
  php: "php",
  png: "image",
  pptx: "powerpoint",
  py: "python",
  responses: "json",
  rs: "rust",
  sb: "storybook",
  sql: "database",
  sh: "console",
  snap: "snapcraft",
  svg: "svg",
  toml: "toml",
  ts: "typescript",
  tsx: "react_ts",
  txt: "document",
  wav: "audio",
  weba: "audio",
  webm: "video",
  xlsx: "table",
  yaml: "yaml",
  yml: "yaml",
  zsh: "console",
};

/**
 * Resolve the language to an icon *name*, mirroring ZCode's resolver exactly:
 * map the language to a representative filename, walk the filename's candidate
 * stems (full name, stem, stem without inner dots) against the well-known
 * names, then fall back to the extension name (`Oae[ext] ?? ext`). Extensionless
 * names use `document`.
 */
export function fileIconNameForLanguage(language: string): string {
  const lang = language.trim().toLowerCase();
  const fileName = LANG_FILE[lang] ?? `code.${lang || "txt"}`;
  const lower = fileName.slice(fileName.lastIndexOf("/") + 1).toLowerCase();
  const dot = lower.lastIndexOf(".");
  const stem = dot === -1 ? lower : lower.slice(0, dot);
  const candidates = new Set([lower, stem]);
  let part = stem;
  while (part.includes(".")) {
    part = part.slice(0, part.lastIndexOf("."));
    if (part) candidates.add(part);
  }
  for (const candidate of candidates) {
    const icon = FILE_NAME_ICON[candidate];
    if (icon) return icon;
  }
  if (dot === -1) return "document";
  const ext = lower.slice(dot + 1);
  return EXT_ICON[ext] ?? ext;
}

/**
 * Resolve the language's file icon the way ZCode's <img> does: request
 * `<name>.svg`, and on a miss fall back to `document.svg`; only when the
 * document icon itself is unavailable use the inline gray outline.
 */
export function fileIconForLanguage(language: string): string {
  const name = fileIconNameForLanguage(language);
  return ICON_URL[name] ?? ICON_URL["document"] ?? FILE_ICON_FALLBACK;
}
