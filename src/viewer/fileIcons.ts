/**
 * Colored file icons for the code-block language chip, ported 1:1 from ZCode:
 * language → default filename → extension → Material icon SVG. A missing SVG
 * falls back to `document.svg` (ZCode's <img onError> handler), and only a
 * missing `document.svg` reaches the inline gray outline.
 *
 * The vendored directory holds 1146 icons, but only the names reachable
 * through this module's maps are bundled — every value of LANG_FILE,
 * FILE_NAME_ICON and EXT_ICON below, plus common bare language names
 * resolved by the `EXT_ICON[ext] ?? ext` tail (cpp, ruby, powershell, …).
 * The remaining SVGs stay in src/assets/file-icons/ untouched; they simply
 * are not inlined into the renderer bundle (~820 KB saved).
 */

import audioIconUrl from "../assets/file-icons/audio.svg?url";
import babelIconUrl from "../assets/file-icons/babel.svg?url";
import applescriptIconUrl from "../assets/file-icons/applescript.svg?url";
import assemblyIconUrl from "../assets/file-icons/assembly.svg?url";
import cIconUrl from "../assets/file-icons/c.svg?url";
import clojureIconUrl from "../assets/file-icons/clojure.svg?url";
import cobolIconUrl from "../assets/file-icons/cobol.svg?url";
import consoleIconUrl from "../assets/file-icons/console.svg?url";
import cppIconUrl from "../assets/file-icons/cpp.svg?url";
import crystalIconUrl from "../assets/file-icons/crystal.svg?url";
import cssIconUrl from "../assets/file-icons/css.svg?url";
import csharpIconUrl from "../assets/file-icons/csharp.svg?url";
import cudaIconUrl from "../assets/file-icons/cuda.svg?url";
import dIconUrl from "../assets/file-icons/d.svg?url";
import dartIconUrl from "../assets/file-icons/dart.svg?url";
import databaseIconUrl from "../assets/file-icons/database.svg?url";
import diffIconUrl from "../assets/file-icons/diff.svg?url";
import dllIconUrl from "../assets/file-icons/dll.svg?url";
import dockerIconUrl from "../assets/file-icons/docker.svg?url";
import documentIconUrl from "../assets/file-icons/document.svg?url";
import editorconfigIconUrl from "../assets/file-icons/editorconfig.svg?url";
import elixirIconUrl from "../assets/file-icons/elixir.svg?url";
import elmIconUrl from "../assets/file-icons/elm.svg?url";
import erlangIconUrl from "../assets/file-icons/erlang.svg?url";
import eslintIconUrl from "../assets/file-icons/eslint.svg?url";
import exeIconUrl from "../assets/file-icons/exe.svg?url";
import fsharpIconUrl from "../assets/file-icons/fsharp.svg?url";
import gemfileIconUrl from "../assets/file-icons/gemfile.svg?url";
import gitIconUrl from "../assets/file-icons/git.svg?url";
import goIconUrl from "../assets/file-icons/go.svg?url";
import graphqlIconUrl from "../assets/file-icons/graphql.svg?url";
import groovyIconUrl from "../assets/file-icons/groovy.svg?url";
import haskellIconUrl from "../assets/file-icons/haskell.svg?url";
import htmlIconUrl from "../assets/file-icons/html.svg?url";
import imageIconUrl from "../assets/file-icons/image.svg?url";
import javaIconUrl from "../assets/file-icons/java.svg?url";
import javascriptIconUrl from "../assets/file-icons/javascript.svg?url";
import jestIconUrl from "../assets/file-icons/jest.svg?url";
import jsonIconUrl from "../assets/file-icons/json.svg?url";
import juliaIconUrl from "../assets/file-icons/julia.svg?url";
import kotlinIconUrl from "../assets/file-icons/kotlin.svg?url";
import lockIconUrl from "../assets/file-icons/lock.svg?url";
import luaIconUrl from "../assets/file-icons/lua.svg?url";
import makefileIconUrl from "../assets/file-icons/makefile.svg?url";
import markdownIconUrl from "../assets/file-icons/markdown.svg?url";
import matlabIconUrl from "../assets/file-icons/matlab.svg?url";
import nimIconUrl from "../assets/file-icons/nim.svg?url";
import nodejsAltIconUrl from "../assets/file-icons/nodejs_alt.svg?url";
import npmIconUrl from "../assets/file-icons/npm.svg?url";
import ocamlIconUrl from "../assets/file-icons/ocaml.svg?url";
import pascalIconUrl from "../assets/file-icons/pascal.svg?url";
import pdfIconUrl from "../assets/file-icons/pdf.svg?url";
import perlIconUrl from "../assets/file-icons/perl.svg?url";
import phpIconUrl from "../assets/file-icons/php.svg?url";
import powershellIconUrl from "../assets/file-icons/powershell.svg?url";
import powerpointIconUrl from "../assets/file-icons/powerpoint.svg?url";
import prettierIconUrl from "../assets/file-icons/prettier.svg?url";
import prologIconUrl from "../assets/file-icons/prolog.svg?url";
import pythonIconUrl from "../assets/file-icons/python.svg?url";
import rIconUrl from "../assets/file-icons/r.svg?url";
import reactIconUrl from "../assets/file-icons/react.svg?url";
import reactTsIconUrl from "../assets/file-icons/react_ts.svg?url";
import readmeIconUrl from "../assets/file-icons/readme.svg?url";
import rubyIconUrl from "../assets/file-icons/ruby.svg?url";
import rustIconUrl from "../assets/file-icons/rust.svg?url";
import scalaIconUrl from "../assets/file-icons/scala.svg?url";
import settingsIconUrl from "../assets/file-icons/settings.svg?url";
import snapcraftIconUrl from "../assets/file-icons/snapcraft.svg?url";
import solidityIconUrl from "../assets/file-icons/solidity.svg?url";
import storybookIconUrl from "../assets/file-icons/storybook.svg?url";
import svgIconUrl from "../assets/file-icons/svg.svg?url";
import svelteIconUrl from "../assets/file-icons/svelte.svg?url";
import swiftIconUrl from "../assets/file-icons/swift.svg?url";
import tableIconUrl from "../assets/file-icons/table.svg?url";
import tomlIconUrl from "../assets/file-icons/toml.svg?url";
import tsconfigIconUrl from "../assets/file-icons/tsconfig.svg?url";
import typescriptIconUrl from "../assets/file-icons/typescript.svg?url";
import verilogIconUrl from "../assets/file-icons/verilog.svg?url";
import videoIconUrl from "../assets/file-icons/video.svg?url";
import vueIconUrl from "../assets/file-icons/vue.svg?url";
import vitestIconUrl from "../assets/file-icons/vitest.svg?url";
import wordIconUrl from "../assets/file-icons/word.svg?url";
import xmlIconUrl from "../assets/file-icons/xml.svg?url";
import yamlIconUrl from "../assets/file-icons/yaml.svg?url";
import yarnIconUrl from "../assets/file-icons/yarn.svg?url";
import zigIconUrl from "../assets/file-icons/zig.svg?url";

const ICON_URL: Record<string, string> = {
  applescript: applescriptIconUrl,
  assembly: assemblyIconUrl,
  audio: audioIconUrl,
  babel: babelIconUrl,
  c: cIconUrl,
  clojure: clojureIconUrl,
  cobol: cobolIconUrl,
  console: consoleIconUrl,
  cpp: cppIconUrl,
  crystal: crystalIconUrl,
  css: cssIconUrl,
  csharp: csharpIconUrl,
  cuda: cudaIconUrl,
  d: dIconUrl,
  dart: dartIconUrl,
  database: databaseIconUrl,
  diff: diffIconUrl,
  dll: dllIconUrl,
  docker: dockerIconUrl,
  document: documentIconUrl,
  editorconfig: editorconfigIconUrl,
  elixir: elixirIconUrl,
  elm: elmIconUrl,
  erlang: erlangIconUrl,
  eslint: eslintIconUrl,
  exe: exeIconUrl,
  fsharp: fsharpIconUrl,
  gemfile: gemfileIconUrl,
  git: gitIconUrl,
  go: goIconUrl,
  graphql: graphqlIconUrl,
  groovy: groovyIconUrl,
  haskell: haskellIconUrl,
  html: htmlIconUrl,
  image: imageIconUrl,
  java: javaIconUrl,
  javascript: javascriptIconUrl,
  jest: jestIconUrl,
  json: jsonIconUrl,
  julia: juliaIconUrl,
  kotlin: kotlinIconUrl,
  lock: lockIconUrl,
  lua: luaIconUrl,
  makefile: makefileIconUrl,
  markdown: markdownIconUrl,
  matlab: matlabIconUrl,
  nim: nimIconUrl,
  nodejs_alt: nodejsAltIconUrl,
  npm: npmIconUrl,
  ocaml: ocamlIconUrl,
  pascal: pascalIconUrl,
  pdf: pdfIconUrl,
  perl: perlIconUrl,
  php: phpIconUrl,
  powershell: powershellIconUrl,
  powerpoint: powerpointIconUrl,
  prettier: prettierIconUrl,
  prolog: prologIconUrl,
  python: pythonIconUrl,
  r: rIconUrl,
  react: reactIconUrl,
  react_ts: reactTsIconUrl,
  readme: readmeIconUrl,
  ruby: rubyIconUrl,
  rust: rustIconUrl,
  scala: scalaIconUrl,
  settings: settingsIconUrl,
  snapcraft: snapcraftIconUrl,
  solidity: solidityIconUrl,
  storybook: storybookIconUrl,
  svg: svgIconUrl,
  svelte: svelteIconUrl,
  swift: swiftIconUrl,
  table: tableIconUrl,
  toml: tomlIconUrl,
  tsconfig: tsconfigIconUrl,
  typescript: typescriptIconUrl,
  verilog: verilogIconUrl,
  video: videoIconUrl,
  vue: vueIconUrl,
  vitest: vitestIconUrl,
  word: wordIconUrl,
  xml: xmlIconUrl,
  yaml: yamlIconUrl,
  yarn: yarnIconUrl,
  zig: zigIconUrl,
};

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
