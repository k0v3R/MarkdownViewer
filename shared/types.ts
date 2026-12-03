/** Types shared between the Electron main process, preload and renderer. */

export type EncodingKind = "utf8" | "utf8-bom" | "utf16le" | "utf16be" | "cp1252";
export type EolKind = "crlf" | "lf";
export type ThemeSetting = "system" | "light" | "dark";
export type ViewMode = "view" | "edit";

export interface FileEncoding {
  encoding: EncodingKind;
  eol: EolKind;
}

export interface LoadedFile extends FileEncoding {
  /** File content normalized to LF line endings. */
  text: string;
  /** Absolute path on disk, or null for an unsaved document. */
  path: string | null;
  /** File modification time on disk when read (external-change detection). */
  mtimeMs: number;
}

export interface AppSession {
  window: { x: number; y: number; width: number; height: number } | null;
  maximized: boolean;
  theme: ThemeSetting;
  wordWrap: boolean;
  statusBar: boolean;
  zoomFactor: number;
  lastFile: string | null;
  /** Most-recently-opened absolute paths, newest first, capped at 10. */
  recentFiles: string[];
}

export type FileReadResult =
  | { ok: true; data: LoadedFile & { size: number } }
  | { ok: false; error: string };

export type FileWriteResult = { ok: true } | { ok: false; error: string };

/** Result of saving an image through the native Save dialog. */
export type SaveImageResult =
  | { ok: true; path: string }
  | { ok: false; canceled?: boolean; error?: string };

/** Current disk state of a path; null when the file does not exist. */
export type FileStatResult = { mtimeMs: number; size: number } | null;

export type AppEvent =
  | { type: "menu:new" }
  | { type: "menu:open" }
  | { type: "menu:save" }
  | { type: "menu:save-as" }
  | { type: "menu:toggle-mode" }
  | { type: "menu:find" }
  | { type: "menu:replace" }
  | { type: "menu:find-next" }
  | { type: "menu:insert-datetime" }
  | { type: "ui:word-wrap"; value: boolean }
  | { type: "ui:status-bar"; value: boolean }
  | { type: "ui:theme"; value: ThemeSetting }
  | { type: "ui:zoom"; factor: number }
  | { type: "ui:recent-files"; value: string[] }
  | { type: "app:open-path"; path: string }
  | { type: "app:close-after-save" };

export interface SaveOptions extends FileEncoding {
  createParents?: boolean;
}

/** The renderer-facing API exposed on window.api by the preload script. */
export interface AppApi {
  getSession(): Promise<AppSession>;
  patchSession(patch: Partial<AppSession>): Promise<void>;
  readFile(path: string): Promise<FileReadResult>;
  writeFile(path: string, text: string, options: SaveOptions): Promise<FileWriteResult>;
  statFile(path: string): Promise<FileStatResult>;
  /** Multi-select open dialog; a list of absolute paths or null when canceled. */
  openDialog(): Promise<string[] | null>;
  saveDialog(defaultName: string, defaultDir: string | null): Promise<string | null>;
  confirmDirty(name: string): Promise<"save" | "discard" | "cancel">;
  confirmDirtyMultiple(count: number): Promise<"save" | "discard" | "cancel">;
  /** Ask the user what to do when the file was changed outside the app. */
  confirmExternalChange(name: string): Promise<"overwrite" | "reload" | "cancel">;
  showError(title: string, message: string): Promise<void>;
  /** Empty the recent-files list (main owns it; changes arrive via ui:recent-files). */
  clearRecentFiles(): Promise<void>;
  setDirtyCount(count: number): Promise<void>;
  setTitle(name: string, dirty: boolean): Promise<void>;
  openExternal(url: string): Promise<void>;
  /** Save an image (mdimg/mdfile/http(s)/data URL) through a native Save dialog. */
  saveImage(source: string, suggestedName: string): Promise<SaveImageResult>;
  forceClose(): Promise<void>;
  /** Set the document-pane zoom factor (0.5..3); persisted in the session and
      applied by the renderer as CSS zoom on the content pane only. */
  setZoom(factor: number): Promise<void>;
  /** Close the window through the save-changes flow. */
  closeWindow(): Promise<void>;
  /** Request the file path given via argv / second-instance (delivered once). */
  takeInitialPath(): Promise<string | null>;
  showAbout(): Promise<void>;
  toggleMaximize(): Promise<void>;
  /** Path on disk of a File object dropped onto the window (Electron >= 32). */
  pathForFile(file: File): string;
  onEvent(listener: (event: AppEvent) => void): () => void;
}
