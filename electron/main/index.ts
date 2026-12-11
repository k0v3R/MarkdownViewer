import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  net,
  protocol,
  shell,
} from "electron";
import type { AppEvent, FileStatResult, AppSession, SaveOptions } from "@shared/types";
import { TEXT_EXTENSIONS } from "@shared/extensions";
import { hasImageExtension } from "@shared/images";
import { isProbablyTextFileSync, readTextFileSync, writeTextFileSync } from "./files";
import {
  loadSessionSync,
  mergeSessionPatch,
  RECENT_FILES_MAX,
  saveSessionSync,
} from "./session";
import {
  buildApplicationMenu,
  syncMenuState,
  type MenuDeps,
} from "./menu";

const MAX_IMAGE_BYTES = 64 * 1024 * 1024;

interface ImageBytes {
  bytes: Buffer;
  extension: string;
}

/** Read the bytes behind an image URL the viewer can display. */
async function readImageBytes(source: string): Promise<ImageBytes> {
  const pseudo = /^md(img|file):\/\/local\/(.+)$/i.exec(source);
  if (pseudo) {
    let path: string;
    try {
      path = decodeURIComponent(pseudo[2]);
    } catch {
      throw new Error("Invalid image path");
    }
    if (!/^[A-Za-z]:[\\/]/.test(path) || !hasImageExtension(path)) {
      throw new Error("Unsupported image path");
    }
    if (!existsSync(path) || !statSync(path).isFile()) throw new Error("Image not found");
    const bytes = readFileSync(path);
    return { bytes, extension: extname(path) };
  }

  const dataUrl = /^data:([^;,]+)?(;base64)?,(.*)$/is.exec(source);
  if (dataUrl) {
    if (!dataUrl[1]?.startsWith("image/")) throw new Error("Unsupported data URL");
    const bytes = dataUrl[2]
      ? Buffer.from(dataUrl[3] ?? "", "base64")
      : Buffer.from(decodeURIComponent(dataUrl[3] ?? ""), "utf8");
    return { bytes, extension: "" };
  }

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new Error("Unsupported image source");
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error("Unsupported image source");
  const response = await net.fetch(url.toString());
  if (!response.ok) throw new Error(`Image request failed (${response.status})`);
  const size = Number(response.headers.get("content-length") ?? 0);
  if (size > MAX_IMAGE_BYTES) throw new Error("Image is too large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error("Image is too large");
  return { bytes, extension: extname(url.pathname) };
}

/** Strip characters that cannot appear in a Windows file name. */
function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
}
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 1.2;
// Native window control buttons are sized by the overlay strip height:
// 30px = 25% smaller than the default 40px strip.
const WINDOW_CONTROLS_HEIGHT = 30;

// Custom protocol for loading images referenced by markdown files on disk.
protocol.registerSchemesAsPrivileged([
  { scheme: "mdimg", privileges: { standard: true, secure: true, stream: true } },
]);

const isDev = !!process.env.ELECTRON_RENDERER_URL;
let mainWindow: BrowserWindow | null = null;
let forceClose = false;
let dirtyCount = 0;
let menu: Electron.Menu | null = null;
/** File requested via argv/second-instance before the renderer was ready to receive it. */
let pendingInitialPath: string | null = null;
let rendererReady = false;
let closePromptOpen = false;

const sessionFile = () => join(app.getPath("userData"), "session.json");
let session: AppSession = loadSessionSync(sessionFile());

let saveTimer: NodeJS.Timeout | null = null;
function persistSession(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveSessionSync(sessionFile(), session), 300);
}

function broadcast(type: AppEvent["type"], payload?: object): void {
  mainWindow?.webContents.send("app:event", { type, ...(payload ?? {}) });
}

function titlebarColors() {
  const dark = session.theme === "dark" || (session.theme === "system" && nativeTheme.shouldUseDarkColors);
  return dark
    ? { color: "#161616", symbolColor: "#f5f5f5" }
    : { color: "#f8f8f8", symbolColor: "#171717" };
}

function applyTheme(): void {
  nativeTheme.themeSource = session.theme;
  mainWindow?.setTitleBarOverlay({ ...titlebarColors(), height: WINDOW_CONTROLS_HEIGHT });
}

function clampZoom(factor: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, factor));
}

function setZoom(factor: number, broadcastChange: boolean): void {
  const clamped = clampZoom(factor);
  session.zoomFactor = clamped;
  // The renderer applies the factor as CSS zoom on the document pane only —
  // webContents zoom would scale the window chrome (title bar, tabs, status
  // bar) along with the file, which must stay fixed.
  if (broadcastChange) broadcast("ui:zoom", { factor: clamped });
  persistSession();
}

function extractArgvPath(argv: string[]): string | null {
  // Packaged: argv = [exe, file]; dev: argv = [electron, projectDir, file?]
  const candidates = isDev ? argv.slice(2) : argv.slice(1);
  for (const arg of candidates) {
    if (arg.startsWith("-")) continue;
    try {
      // A directory is not a file to open.
      if (!statSync(arg).isFile()) continue;
      // Any file whose bytes look like text - extension or its absence
      // (LICENSE) does not matter; binary installs stay closed.
      if (isProbablyTextFileSync(arg)) return arg;
    } catch {
      // Missing or inaccessible - not an openable path.
    }
  }
  return null;
}

function openPathInWindow(path: string): void {
  broadcast("app:open-path", { path });
  session.lastFile = path;
  pushRecentFile(path);
  persistSession();
}

/** MRU update: move `path` to the front, dedupe, cap at 10, rebuild the menu. */
function pushRecentFile(path: string): void {
  const next = [path, ...session.recentFiles.filter((p) => p !== path)].slice(0, RECENT_FILES_MAX);
  if (next.join("\n") === session.recentFiles.join("\n")) return;
  session.recentFiles = next;
  // Menu items are immutable once built - rebuild so Open Recent reflects the list.
  if (menu) setupMenu();
  broadcast("ui:recent-files", { value: session.recentFiles });
  persistSession();
}

/** Empty the recent list everywhere: hidden menu, renderer mirror, session. */
function clearRecentFiles(): void {
  session.recentFiles = [];
  if (menu) setupMenu();
  broadcast("ui:recent-files", { value: session.recentFiles });
  persistSession();
}

function createWindow(): void {
  const bounds = session.window ?? { width: 1100, height: 760, x: 0, y: 0 };
  const devIconPath = join(app.getAppPath(), "build", "icon.ico");
  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    minWidth: 560,
    minHeight: 320,
    show: false,
    icon: existsSync(devIconPath) ? devIconPath : undefined,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#161616" : "#f8f8f8",
    title: "Untitled - Markdown Viewer",
    titleBarStyle: "hidden",
    titleBarOverlay: { ...titlebarColors(), height: WINDOW_CONTROLS_HEIGHT },
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once("ready-to-show", () => {
    if (session.maximized) mainWindow?.maximize();
    mainWindow?.show();
  });

  mainWindow.on("maximize", () => {
    session.maximized = true;
    persistSession();
  });
  mainWindow.on("unmaximize", () => {
    session.maximized = false;
    persistSession();
  });

  const saveBounds = (): void => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isMaximized() && !mainWindow.isMinimized()) {
      session.window = mainWindow.getBounds();
    }
    persistSession();
  };
  mainWindow.on("resize", saveBounds);
  mainWindow.on("move", saveBounds);

  // Save-changes prompt for all dirty documents, resolved by the renderer.
  mainWindow.on("close", (event) => {
    if (forceClose || dirtyCount === 0 || !mainWindow || closePromptOpen) return;
    event.preventDefault();
    closePromptOpen = true;
    dialog
      .showMessageBox(mainWindow, {
        type: "warning",
        title: "Markdown Viewer",
        message:
          dirtyCount === 1
            ? "Do you want to save changes to 1 document?"
            : `Do you want to save changes to ${dirtyCount} documents?`,
        detail: "Your changes will be lost if you don't save them.",
        buttons: ["Save All", "Don't Save", "Cancel"],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      })
      .then(({ response }) => {
        if (response === 0) broadcast("app:close-after-save");
        else if (response === 1) {
          forceClose = true;
          mainWindow?.destroy();
        }
      })
      .finally(() => {
        closePromptOpen = false;
      });
  });

  mainWindow.on("closed", () => {
    // Never keep a handle to a destroyed window: broadcasts and theming target
    // it otherwise and throw "Object has been destroyed".
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event) => event.preventDefault());

  // The text context menu is drawn in the renderer (ContextMenu.tsx) with the
  // title-bar dropdown chrome; no native popup here.

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }
}

/** Serve images next to markdown files through mdimg://local/<encoded path>. */
function registerImageProtocol(): void {
  protocol.handle("mdimg", (request) => {
    try {
      const url = new URL(request.url);
      const rawPath = decodeURIComponent(url.pathname.replace(/^\//, ""));
      if (!/^[A-Za-z]:[\\/]/.test(rawPath)) {
        return new Response("Bad path", { status: 400 });
      }
      if (!hasImageExtension(rawPath) || !existsSync(rawPath) || !statSync(rawPath).isFile()) {
        return new Response("Not found", { status: 404 });
      }
      return net.fetch(pathToFileURL(rawPath).toString());
    } catch {
      return new Response("Bad request", { status: 400 });
    }
  });
}

const menuDeps: MenuDeps = {
  getSession: () => session,
  send: (type) => broadcast(type as AppEvent["type"]),
  setSessionSetting: (key, value) => {
    session[key] = value;
    if (menu) syncMenuState(menu, session);
    if (key === "wordWrap") broadcast("ui:word-wrap", { value });
    if (key === "statusBar") broadcast("ui:status-bar", { value });
    if (key === "theme") broadcast("ui:theme", { value });
    applyTheme();
    persistSession();
  },
  zoomIn: () => setZoom(session.zoomFactor * ZOOM_STEP, true),
  zoomOut: () => setZoom(session.zoomFactor / ZOOM_STEP, true),
  zoomReset: () => setZoom(1, true),
  getFocusedWindow: () => BrowserWindow.getFocusedWindow(),
  openRecent: (path) => openPathInWindow(path),
  clearRecentFiles: clearRecentFiles,
};

function registerIpc(): void {
  ipcMain.handle("session:get", () => session);
  ipcMain.handle("app:take-initial-path", (): string | null => {
    rendererReady = true;
    const path = pendingInitialPath;
    pendingInitialPath = null;
    if (path) console.log(`INITIAL_PATH_DELIVERED ${path}`);
    return path;
  });
  ipcMain.handle("session:patch", (_event, patch: Partial<AppSession>) => {
    const previous = session;
    // Allowlist + validation: the renderer cannot write arbitrary session fields.
    session = mergeSessionPatch(session, patch);
    applyTheme();
    if (menu) syncMenuState(menu, session);
    // The renderer sends lastFile only when a file was successfully opened or
    // saved - that is exactly what enters the recent list. Keyed on the patch
    // carrying the key, not on the value changing: reopening the same file
    // (or the argv path, which main already stored) must still hit the MRU.
    if (typeof (patch as { lastFile?: unknown }).lastFile === "string") {
      pushRecentFile(session.lastFile as string);
    }
    // Mirror setting changes back so the UI stays in sync.
    if (session.wordWrap !== previous.wordWrap) {
      broadcast("ui:word-wrap", { value: session.wordWrap });
    }
    if (session.statusBar !== previous.statusBar) {
      broadcast("ui:status-bar", { value: session.statusBar });
    }
    if (session.theme !== previous.theme) {
      broadcast("ui:theme", { value: session.theme });
    }
    persistSession();
  });

  ipcMain.handle("file:read", (_event, path: string) => {
    try {
      return { ok: true, data: readTextFileSync(path) };
    } catch (error) {
      return { ok: false, error: String((error as Error).message ?? error) };
    }
  });

  ipcMain.handle(
    "file:write",
    (_event, path: string, text: string, options: SaveOptions) => {
      try {
        writeTextFileSync(path, text, options);
        return { ok: true as const };
      } catch (error) {
        return { ok: false as const, error: String((error as Error).message ?? error) };
      }
    },
  );

  ipcMain.handle("file:stat", (_event, path: string): FileStatResult => {
    try {
      const stats = statSync(path);
      return stats.isFile() ? { mtimeMs: stats.mtimeMs, size: stats.size } : null;
    } catch {
      // Missing or inaccessible paths count as "no file on disk".
      return null;
    }
  });

  ipcMain.handle("dialog:open", async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Open",
      defaultPath: session.lastFile ? dirname(session.lastFile) : undefined,
      filters: [
        { name: "Text Files", extensions: [...TEXT_EXTENSIONS] },
        { name: "All Files", extensions: ["*"] },
      ],
      properties: ["openFile", "multiSelections"],
    });
    return result.canceled ? null : result.filePaths;
  });

  ipcMain.handle("dialog:save", async (_event, defaultName: string, defaultDir: string | null) => {
    if (!mainWindow) return null;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "Save As",
      defaultPath: join(defaultDir ?? app.getPath("documents"), defaultName),
      // Markdown documents keep the Markdown filter; plain documents save
      // under the name they carry (a bare "LICENSE" must not grow an
      // extension), so All Files is the only useful filter there.
      filters: /\.(md|markdown)$/i.test(defaultName)
        ? [
            { name: "Markdown", extensions: ["md"] },
            { name: "All Files", extensions: ["*"] },
          ]
        : [{ name: "All Files", extensions: ["*"] }],
    });
    return result.canceled || !result.filePath ? null : result.filePath;
  });

  ipcMain.handle(
    "dialog:confirm-dirty",
    async (_event, name: string): Promise<"save" | "discard" | "cancel"> => {
      if (!mainWindow) return "cancel";
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "Markdown Viewer",
        message: `Do you want to save changes to ${name}?`,
        detail: "Your changes will be lost if you don't save them.",
        buttons: ["Save", "Don't Save", "Cancel"],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      });
      return response === 0 ? "save" : response === 1 ? "discard" : "cancel";
    },
  );

  ipcMain.handle(
    "dialog:confirm-external",
    async (_event, name: string): Promise<"overwrite" | "reload" | "cancel"> => {
      if (!mainWindow) return "cancel";
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "Markdown Viewer",
        message: `The file ${name} has been changed by another program since it was opened.`,
        detail:
          "Overwrite saves your version over the other changes.\nReload discards your changes and loads the other version.",
        buttons: ["Overwrite", "Reload", "Cancel"],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      });
      return response === 0 ? "overwrite" : response === 1 ? "reload" : "cancel";
    },
  );

  ipcMain.handle(
    "dialog:confirm-dirty-multiple",
    async (_event, count: number): Promise<"save" | "discard" | "cancel"> => {
      if (!mainWindow) return "cancel";
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: "warning",
        title: "Markdown Viewer",
        message:
          count === 1
            ? "Do you want to save changes to 1 document?"
            : `Do you want to save changes to ${count} documents?`,
        detail: "Your changes will be lost if you don't save them.",
        buttons: ["Save All", "Don't Save", "Cancel"],
        defaultId: 0,
        cancelId: 2,
        noLink: true,
      });
      return response === 0 ? "save" : response === 1 ? "discard" : "cancel";
    },
  );

  ipcMain.handle("dialog:error", async (_event, title: string, message: string) => {
    const options = { type: "error" as const, title: "Markdown Viewer", message: title, detail: message };
    if (mainWindow) await dialog.showMessageBox(mainWindow, options);
    else await dialog.showMessageBox(options);
  });

  ipcMain.handle("app:clear-recent-files", () => {
    clearRecentFiles();
  });

  ipcMain.handle("doc:dirty-count", (_event, value: number) => {
    dirtyCount = value;
  });

  ipcMain.handle("doc:title", (_event, name: string, isDirty: boolean) => {
    mainWindow?.setTitle(`${isDirty ? "*" : ""}${name} - Markdown Viewer`);
  });

  ipcMain.handle("shell:open-external", (_event, url: string) => {
    if (/^(https?:|mailto:|tel:)/i.test(url)) void shell.openExternal(url);
  });

  ipcMain.handle(
    "media:save-image",
    async (_event, source: string, suggestedName: string) => {
      try {
        const image = await readImageBytes(source);
        let fallback = "image";
        try {
          fallback =
            basename(decodeURIComponent(new URL(source).pathname)) || "image";
        } catch {
          // data: URLs and odd sources keep the generic name.
        }
        let name = safeFileName(suggestedName) || safeFileName(fallback) || "image";
        if (!/\.[a-z0-9]{1,8}$/i.test(name) && image.extension) {
          name += image.extension;
        }
        const options = {
          defaultPath: join(app.getPath("downloads"), name),
          filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif"] }],
        };
        const result = mainWindow
          ? await dialog.showSaveDialog(mainWindow, options)
          : await dialog.showSaveDialog(options);
        if (result.canceled || !result.filePath) return { ok: false, canceled: true };
        writeFileSync(result.filePath, image.bytes);
        return { ok: true, path: result.filePath };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  );

  ipcMain.handle("window:force-close", () => {
    forceClose = true;
    mainWindow?.destroy();
  });

  ipcMain.handle("window:toggle-maximize", () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });

  ipcMain.handle("window:zoom", (_event, factor: number) => {
    setZoom(clampZoom(factor), true);
  });

  ipcMain.handle("window:close", () => {
    mainWindow?.close();
  });

  ipcMain.handle("help:about", async () => {
    const options = {
      type: "info" as const,
      title: "About Markdown Viewer",
      message: "Markdown Viewer",
      detail:
        `Version ${app.getVersion()}\n\n` +
        "A simple markdown and plain-text viewer.\n" +
        "Opens markdown files as a rendered preview and any text file as plain text (Ctrl+M toggles editing).\n" +
        "Copyright © 2026 k0v3R (github.com/k0v3R)",
    };
    if (mainWindow) await dialog.showMessageBox(mainWindow, options);
    else await dialog.showMessageBox(options);
  });
}

function setupMenu(): void {
  menu = buildApplicationMenu(menuDeps);
  Menu.setApplicationMenu(menu);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    const path = extractArgvPath(argv);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (path) {
        if (rendererReady) {
          openPathInWindow(path);
        } else {
          // The renderer pulls the pending path when it mounts.
          pendingInitialPath = path;
        }
      }
    }
  });

  app.whenReady().then(() => {
    applyTheme();
    // A "System" theme must follow live OS light/dark flips, including the
    // native window controls overlay.
    nativeTheme.on("updated", () => {
      if (session.theme === "system") applyTheme();
    });
    registerImageProtocol();
    registerIpc();
    setupMenu();
    createWindow();

    const initialPath = extractArgvPath(process.argv);
    if (initialPath) {
      session.lastFile = initialPath;
      persistSession();
      // Delivery is a pull: the renderer requests this path after it has
      // subscribed, so no broadcast can race with the mount.
      pendingInitialPath = initialPath;
    }

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    app.quit();
  });

  app.on("before-quit", () => {
    // A window move or theme toggle within the debounce window must still land
    // in session.json before exit.
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveSessionSync(sessionFile(), session);
  });
}
