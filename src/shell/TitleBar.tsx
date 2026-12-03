import { Fragment, useEffect, useState, type ReactNode } from "react";
import type { ThemeSetting, ViewMode } from "@shared/types";
import iconUrl from "../assets/app-icon-32.png";
import { Tooltip } from "../viewer/Tooltip";

type MenuId = "file" | "edit" | "view" | "help";

interface MenuAction {
  kind: "item";
  label: string;
  accelerator?: string;
  checked?: boolean;
  radio?: boolean;
  /** Tooltip for entries whose label is truncated (recent file paths). */
  title?: string;
  run(): void;
}
interface MenuSeparator {
  kind: "separator";
}
/** Flyout entry: hover opens a nested dropdown to the right. */
interface MenuSubmenu {
  kind: "submenu";
  label: string;
  disabled?: boolean;
  entries: MenuEntry[];
}
type MenuEntry = MenuAction | MenuSeparator | MenuSubmenu;

const sep: MenuSeparator = { kind: "separator" };

function item(
  label: string,
  accelerator: string | undefined,
  run: () => void,
): MenuAction {
  return { kind: "item", label, accelerator, run };
}

function check(label: string, checked: boolean, run: () => void): MenuAction {
  return { kind: "item", label, checked, run };
}

function radio(label: string, checked: boolean, run: () => void): MenuAction {
  return { kind: "item", label, checked, radio: true, run };
}

export interface TitleBarProps {
  mode: ViewMode;
  zoomFactor: number;
  wordWrap: boolean;
  statusBar: boolean;
  theme: ThemeSetting;
  recentFiles: string[];
  onToggleMode(): void;
  onNew(): void;
  onOpen(): void;
  /** Open a path from the recent-files list. */
  onOpenRecent(path: string): void;
  onClearRecent(): void;
  onSave(): void;
  onSaveAs(): void;
  onFind(): void;
  onReplace(): void;
  onFindNext(): void;
  onInsertDatetime(): void;
  onWordWrap(value: boolean): void;
  onStatusBar(value: boolean): void;
  onTheme(value: ThemeSetting): void;
  onZoomIn(): void;
  onZoomOut(): void;
  onZoomReset(): void;
}

/**
 * Custom window title bar (frameless window): app icon, compact in-window
 * menus with hover-through, the Preview/Edit toggle and space for the
 * native window controls overlay. The whole bar is a drag region.
 */
export function TitleBar(props: TitleBarProps): ReactNode {
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState(false);

  // Any top-level menu change (switch, close, pick) folds the flyout back in.
  useEffect(() => {
    setOpenSubmenu(false);
  }, [openMenu]);

  useEffect(() => {
    if (!openMenu) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openMenu]);

  // While a menu is open, drag regions must not swallow clicks (the OS handles
  // -webkit-app-region: drag before the DOM), so clicking the empty header or
  // tab strip areas closes the menu instead of silently doing nothing.
  useEffect(() => {
    document.body.classList.toggle("menu-open", openMenu !== null);
    return () => document.body.classList.remove("menu-open");
  }, [openMenu]);

  const editCommand = (command: string) => () => {
    document.execCommand(command);
  };

  const pick = (run: () => void): void => {
    setOpenMenu(null);
    run();
  };

  /** One dropdown level: plain items, separators and hover-open flyouts. */
  const renderEntries = (entries: MenuEntry[]): ReactNode[] =>
    entries.map((entry, index) => {
      if (entry.kind === "separator") {
        return <div className="menu-separator" key={index} />;
      }
      if (entry.kind === "submenu") {
        return (
          <div
            key={index}
            className="menu-sub-wrap"
            onMouseEnter={() => {
              if (!entry.disabled) setOpenSubmenu(true);
            }}
            onMouseLeave={() => setOpenSubmenu(false)}
          >
            <button
              type="button"
              className="menu-item"
              disabled={entry.disabled}
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={openSubmenu}
              onMouseDown={(event) => event.preventDefault()}
            >
              <span className="menu-mark" />
              <span className="menu-label">{entry.label}</span>
              <span className="menu-accel">
                <SubmenuArrow />
              </span>
            </button>
            {openSubmenu ? (
              <div className="menu-dropdown menu-submenu" role="menu">
                {renderEntries(entry.entries)}
              </div>
            ) : null}
          </div>
        );
      }
      const button = (
        <button
          type="button"
          className="menu-item"
          role={entry.radio ? "menuitemradio" : entry.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
          aria-checked={entry.checked}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => pick(entry.run)}
        >
          <span className="menu-mark">
            {entry.checked ? (
              entry.radio ? (
                <span className="menu-radio-dot" />
              ) : (
                <CheckIcon />
              )
            ) : null}
          </span>
          <span className="menu-label">{entry.label}</span>
          {entry.accelerator ? (
            <span className="menu-accel">{entry.accelerator}</span>
          ) : null}
        </button>
      );
      // Truncated labels (recent file paths) get the shared portal tooltip.
      return entry.title ? (
        <Tooltip key={index} label={entry.title}>
          {button}
        </Tooltip>
      ) : (
        <Fragment key={index}>{button}</Fragment>
      );
    });

  // File → Open Recent flyout: numbered 1..9, 0 (ordinal on the right, classic
  // Windows style) plus the clear action; disabled while the list is empty.
  const openRecentSubmenu: MenuSubmenu = {
    kind: "submenu",
    label: "Open Recent",
    disabled: props.recentFiles.length === 0,
    entries: [
      ...props.recentFiles.map(
        (path, index): MenuAction => ({
          kind: "item",
          label: path,
          accelerator: String((index + 1) % 10),
          title: path,
          run: () => props.onOpenRecent(path),
        }),
      ),
      sep,
      item("Clear Recent Files", undefined, props.onClearRecent),
    ],
  };

  const menus: Record<MenuId, { label: string; entries: MenuEntry[] }> = {
    file: {
      label: "File",
      entries: [
        item("New", "Ctrl+N", props.onNew),
        item("Open...", "Ctrl+O", props.onOpen),
        openRecentSubmenu,
        sep,
        item("Save", "Ctrl+S", props.onSave),
        item("Save As...", "Ctrl+Shift+S", props.onSaveAs),
        sep,
        item("Exit", undefined, () => void window.api?.closeWindow()),
      ],
    },
    edit: {
      label: "Edit",
      entries: [
        item("Undo", "Ctrl+Z", editCommand("undo")),
        item("Redo", "Ctrl+Y", editCommand("redo")),
        sep,
        item("Cut", "Ctrl+X", editCommand("cut")),
        item("Copy", "Ctrl+C", editCommand("copy")),
        item("Paste", "Ctrl+V", editCommand("paste")),
        item("Delete", "Del", editCommand("delete")),
        item("Select All", "Ctrl+A", editCommand("selectAll")),
        sep,
        item("Time/Date", "F5", props.onInsertDatetime),
        sep,
        item("Find", "Ctrl+F", props.onFind),
        item("Find Next", "F3", props.onFindNext),
        item("Replace", "Ctrl+H", props.onReplace),
      ],
    },
    view: {
      label: "View",
      entries: [
        item("Preview / Source", "Ctrl+M", props.onToggleMode),
        sep,
        check("Word Wrap", props.wordWrap, () => props.onWordWrap(!props.wordWrap)),
        check("Status Bar", props.statusBar, () => props.onStatusBar(!props.statusBar)),
        sep,
        item("Zoom In", "Ctrl+=", props.onZoomIn),
        item("Zoom Out", "Ctrl+-", props.onZoomOut),
        item("Restore Default Zoom", "Ctrl+0", props.onZoomReset),
        sep,
        radio("System Default", props.theme === "system", () => props.onTheme("system")),
        radio("Light", props.theme === "light", () => props.onTheme("light")),
        radio("Dark", props.theme === "dark", () => props.onTheme("dark")),
      ],
    },
    help: {
      label: "Help",
      entries: [
        item("About Markdown Viewer", undefined, () => void window.api?.showAbout()),
      ],
    },
  };

  return (
    <div className={openMenu ? "titlebar menu-open" : "titlebar"}>
      <div
        className="titlebar-drag"
        onClick={() => setOpenMenu(null)}
        onDoubleClick={() => void window.api?.toggleMaximize()}
      />
      <img className="titlebar-icon" src={iconUrl} alt="" draggable={false} />
      {(Object.keys(menus) as MenuId[]).map((id) => {
        const menu = menus[id];
        return (
          <div key={id} className="titlebar-menu-wrap">
            <button
              type="button"
              className={openMenu === id ? "titlebar-menu-btn open" : "titlebar-menu-btn"}
              onClick={() => setOpenMenu((current) => (current === id ? null : id))}
              onMouseEnter={() => {
                if (openMenu !== null && openMenu !== id) setOpenMenu(id);
              }}
            >
              {menu.label}
            </button>
            {openMenu === id ? (
              <div className="menu-dropdown" role="menu">
                {renderEntries(menu.entries)}
              </div>
            ) : null}
          </div>
        );
      })}
      <div
        className="titlebar-drag titlebar-flex"
        onClick={() => setOpenMenu(null)}
        onDoubleClick={() => void window.api?.toggleMaximize()}
      />
      <div className="titlebar-mode">
        <div className="mode-toggle" role="tablist" aria-label="View mode">
          <Tooltip label="Rendered preview">
            <button
              type="button"
              role="tab"
              aria-selected={props.mode === "view"}
              className={props.mode === "view" ? "active" : ""}
              onClick={() => props.mode !== "view" && props.onToggleMode()}
            >
              <EyeIcon />
              Preview
            </button>
          </Tooltip>
          <Tooltip label="Plain text editing">
            <button
              type="button"
              role="tab"
              aria-selected={props.mode === "edit"}
              className={props.mode === "edit" ? "active" : ""}
              onClick={() => props.mode !== "edit" && props.onToggleMode()}
            >
              <CodeIcon />
              Edit
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="titlebar-separator" />
      {/* Reserved space for the native window controls overlay. */}
      <div className="titlebar-controls-space" />
      {openMenu ? (
        <div className="menu-backdrop" onMouseDown={() => setOpenMenu(null)} />
      ) : null}
    </div>
  );
}

function CheckIcon(): ReactNode {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function SubmenuArrow(): ReactNode {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function EyeIcon(): ReactNode {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function CodeIcon(): ReactNode {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m16 18 6-6-6-6" />
      <path d="m8 6-6 6 6 6" />
    </svg>
  );
}
