import { contextBridge, ipcRenderer, webUtils } from "electron";
import type {
  AppApi,
  AppEvent,
  FileReadResult,
  FileStatResult,
  FileWriteResult,
  AppSession,
  SaveImageResult,
  SaveOptions,
} from "@shared/types";

// Annotated with the renderer-facing contract: drift between this object and
// AppApi (missing or extra methods) fails typecheck.
const api: AppApi = {
  getSession: (): Promise<AppSession> => ipcRenderer.invoke("session:get"),
  patchSession: (patch: Partial<AppSession>): Promise<void> =>
    ipcRenderer.invoke("session:patch", patch),

  readFile: (path: string): Promise<FileReadResult> => ipcRenderer.invoke("file:read", path),
  writeFile: (path: string, text: string, options: SaveOptions): Promise<FileWriteResult> =>
    ipcRenderer.invoke("file:write", path, text, options),
  statFile: (path: string): Promise<FileStatResult> => ipcRenderer.invoke("file:stat", path),

  openDialog: (): Promise<string[] | null> => ipcRenderer.invoke("dialog:open"),
  saveDialog: (defaultName: string, defaultDir: string | null): Promise<string | null> =>
    ipcRenderer.invoke("dialog:save", defaultName, defaultDir),
  confirmDirty: (name: string): Promise<"save" | "discard" | "cancel"> =>
    ipcRenderer.invoke("dialog:confirm-dirty", name),
  confirmDirtyMultiple: (count: number): Promise<"save" | "discard" | "cancel"> =>
    ipcRenderer.invoke("dialog:confirm-dirty-multiple", count),
  confirmExternalChange: (name: string): Promise<"overwrite" | "reload" | "cancel"> =>
    ipcRenderer.invoke("dialog:confirm-external", name),
  showError: (title: string, message: string): Promise<void> =>
    ipcRenderer.invoke("dialog:error", title, message),
  clearRecentFiles: (): Promise<void> => ipcRenderer.invoke("app:clear-recent-files"),

  setDirtyCount: (count: number): Promise<void> => ipcRenderer.invoke("doc:dirty-count", count),
  setTitle: (name: string, dirty: boolean): Promise<void> =>
    ipcRenderer.invoke("doc:title", name, dirty),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke("shell:open-external", url),
  saveImage: (source: string, suggestedName: string): Promise<SaveImageResult> =>
    ipcRenderer.invoke("media:save-image", source, suggestedName),
  forceClose: (): Promise<void> => ipcRenderer.invoke("window:force-close"),
  toggleMaximize: (): Promise<void> => ipcRenderer.invoke("window:toggle-maximize"),
  setZoom: (factor: number): Promise<void> => ipcRenderer.invoke("window:zoom", factor),
  closeWindow: (): Promise<void> => ipcRenderer.invoke("window:close"),
  takeInitialPath: (): Promise<string | null> => ipcRenderer.invoke("app:take-initial-path"),
  showAbout: (): Promise<void> => ipcRenderer.invoke("help:about"),

  pathForFile: (file: File): string => webUtils.getPathForFile(file),

  onEvent: (listener: (event: AppEvent) => void): (() => void) => {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: AppEvent): void =>
      listener(payload);
    ipcRenderer.on("app:event", wrapped);
    return () => ipcRenderer.removeListener("app:event", wrapped);
  },
};

export type Api = typeof api;

contextBridge.exposeInMainWorld("api", api);
