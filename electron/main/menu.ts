import { app, BrowserWindow, dialog, Menu } from "electron";
import type { AppSession } from "@shared/types";

export interface MenuDeps {
  getSession(): AppSession;
  send(type: string, payload?: unknown): void;
  setSessionSetting<K extends "wordWrap" | "statusBar" | "theme">(
    key: K,
    value: AppSession[K],
  ): void;
  zoomIn(): void;
  zoomOut(): void;
  zoomReset(): void;
  getFocusedWindow(): BrowserWindow | null;
  /** Open a path from the recent-files list. */
  openRecent(path: string): void;
  /** Empty the recent-files list. */
  clearRecentFiles(): void;
}

/**
 * File → Open Recent: the most recent paths (numbered 1–10, mnemonic on the
 * digit) plus a clear action, disabled when the list is empty.
 */
function buildRecentSubmenu(deps: MenuDeps): Electron.MenuItemConstructorOptions[] {
  const recents = deps.getSession().recentFiles;
  const items: Electron.MenuItemConstructorOptions[] = recents.map((path, index) => {
    const number = index + 1;
    return {
      label: number < 10 ? `&${number} ${path}` : `1&0 ${path}`,
      click: () => deps.openRecent(path),
    };
  });
  if (recents.length > 0) items.push({ type: "separator" });
  else items.push({ label: "(empty)", enabled: false });
  items.push({
    label: "Clear Recent Files",
    enabled: recents.length > 0,
    click: () => deps.clearRecentFiles(),
  });
  return items;
}

/**
 * Hidden application menu: exists only so its accelerators (Ctrl+S, Ctrl+M,
 * F5, ...) and role behaviors (Undo/Cut/Paste) work. It is never displayed;
 * the visible menus are the in-window dropdowns in the title bar.
 */
export function buildApplicationMenu(deps: MenuDeps): Menu {
  return Menu.buildFromTemplate([
    {
      label: "&File",
      submenu: [
        { label: "New", accelerator: "CmdOrCtrl+N", click: () => deps.send("menu:new") },
        { label: "Open...", accelerator: "CmdOrCtrl+O", click: () => deps.send("menu:open") },
        {
          id: "recent-files",
          label: "Open Recent",
          submenu: buildRecentSubmenu(deps),
        },
        { type: "separator" },
        { label: "Save", accelerator: "CmdOrCtrl+S", click: () => deps.send("menu:save") },
        {
          label: "Save As...",
          accelerator: "CmdOrCtrl+Shift+S",
          click: () => deps.send("menu:save-as"),
        },
        {
          label: "Exit",
          click: () => {
            const win = deps.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
            if (win) win.close();
            else app.quit();
          },
        },
      ],
    },
    {
      label: "&Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "delete" },
        { role: "selectAll" },
        { type: "separator" },
        { label: "Time/Date", accelerator: "F5", click: () => deps.send("menu:insert-datetime") },
        { type: "separator" },
        { label: "Find", accelerator: "CmdOrCtrl+F", click: () => deps.send("menu:find") },
        { label: "Find Next", accelerator: "F3", click: () => deps.send("menu:find-next") },
        { label: "Replace", accelerator: "CmdOrCtrl+H", click: () => deps.send("menu:replace") },
      ],
    },
    {
      label: "&View",
      submenu: [
        {
          label: "Preview / Source",
          accelerator: "CmdOrCtrl+M",
          click: () => deps.send("menu:toggle-mode"),
        },
        { type: "separator" },
        {
          id: "word-wrap",
          label: "Word Wrap",
          type: "checkbox",
          checked: deps.getSession().wordWrap,
          click: (item) => deps.setSessionSetting("wordWrap", item.checked),
        },
        {
          id: "status-bar",
          label: "Status Bar",
          type: "checkbox",
          checked: deps.getSession().statusBar,
          click: (item) => deps.setSessionSetting("statusBar", item.checked),
        },
        { type: "separator" },
        { label: "Zoom In", accelerator: "CmdOrCtrl+Plus", click: () => deps.zoomIn() },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => deps.zoomOut() },
        { label: "Restore Default Zoom", accelerator: "CmdOrCtrl+0", click: () => deps.zoomReset() },
        { type: "separator" },
        {
          label: "Theme",
          submenu: [
            {
              id: "theme-system",
              label: "System Default",
              type: "radio",
              checked: deps.getSession().theme === "system",
              click: () => deps.setSessionSetting("theme", "system"),
            },
            {
              id: "theme-light",
              label: "Light",
              type: "radio",
              checked: deps.getSession().theme === "light",
              click: () => deps.setSessionSetting("theme", "light"),
            },
            {
              id: "theme-dark",
              label: "Dark",
              type: "radio",
              checked: deps.getSession().theme === "dark",
              click: () => deps.setSessionSetting("theme", "dark"),
            },
          ],
        },
      ],
    },
    {
      label: "&Help",
      submenu: [
        {
          label: "About Markdown Viewer",
          click: () => {
            dialog.showMessageBox({
              type: "info",
              title: "About Markdown Viewer",
              message: "Markdown Viewer",
              detail:
                `Version ${app.getVersion()}\n\n` +
                "A simple markdown and plain-text viewer.\n" +
                "Opens markdown files as a rendered preview and any text file as plain text (Ctrl+M toggles editing).\n" +
                "Copyright © 2026 k0v3R (github.com/k0v3R)",
            });
          },
        },
      ],
    },
  ]);
}

/** Refresh checkbox/radio states of the (hidden) application menu. */
export function syncMenuState(menu: Menu, session: AppSession): void {
  const wordWrap = menu.getMenuItemById("word-wrap");
  if (wordWrap) wordWrap.checked = session.wordWrap;
  const statusBar = menu.getMenuItemById("status-bar");
  if (statusBar) statusBar.checked = session.statusBar;
  for (const theme of ["system", "light", "dark"] as const) {
    const item = menu.getMenuItemById(`theme-${theme}`);
    if (item) item.checked = session.theme === theme;
  }
}
