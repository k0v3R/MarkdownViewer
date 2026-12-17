import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  AppEvent,
  EncodingKind,
  EolKind,
  LoadedFile,
  AppSession,
  ThemeSetting,
  ViewMode,
} from "@shared/types";
import { api } from "./lib/api";
import { SAMPLE_MARKDOWN } from "./lib/sample";
import { countWords, lineColAt } from "@shared/text";
import { resolveOpenConflict, resolveSaveConflict } from "@shared/policy";
import { isMarkdownPath } from "@shared/extensions";
import { sameWindowsPath } from "@shared/paths";
import { findNextMatch, formatDateTime, replaceAllMatches, type FindOptions } from "./lib/find";
import { nextUntitledName } from "./lib/untitled";
import { MarkdownView } from "./viewer/MarkdownView";
import { PlainTextView } from "./viewer/PlainTextView";
import { ToastHost } from "./viewer/ToastHost";
import type { ViewerActions } from "./viewer/StreamdownComponents";
import { PlainTextEditor, insertAtCaret } from "./editor/PlainTextEditor";
import { TitleBar } from "./shell/TitleBar";
import { Tabs, TAB_DRAG_TYPE } from "./shell/Tabs";
import { StatusBar } from "./shell/StatusBar";
import {
  ContextMenu,
  separator,
  type ContextMenuEntry,
  type ContextMenuState,
} from "./shell/ContextMenu";
import { FindReplace, type FindState } from "./find/FindReplace";

interface Doc {
  id: string;
  path: string | null;
  name: string;
  text: string;
  encoding: EncodingKind;
  eol: EolKind;
  dirty: boolean;
  mode: ViewMode;
  caret: { line: number; column: number };
  /** Disk mtime recorded at load/last save; null when the document has no disk state. */
  diskMtime: number | null;
  /** Disk size recorded alongside the mtime (external-change detection). */
  diskSize: number | null;
}

function newDoc(id: string, name: string): Doc {
  return {
    id,
    path: null,
    name,
    text: "",
    encoding: "utf8",
    eol: "crlf",
    dirty: false,
    mode: "edit",
    caret: { line: 1, column: 1 },
    diskMtime: null,
    diskSize: null,
  };
}

/** A pristine untitled document: no file behind it, no edits, empty text. */
function isBlankDoc(doc: Doc): boolean {
  return !doc.path && !doc.dirty && doc.text === "";
}

/** Fresh tab name: lowest "Untitled N" no open untitled tab carries. */
function nextUntitledTabName(docs: Doc[]): string {
  return nextUntitledName(docs.filter((doc) => !doc.path).map((doc) => doc.name));
}

const DEFAULT_FIND: FindState = {
  open: false,
  replace: false,
  query: "",
  replacement: "",
  matchCase: false,
  wrap: true,
  direction: "down",
  status: "",
};

function basename(path: string): string {
  const index = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return index === -1 ? path : path.slice(index + 1);
}

function dirName(path: string): string | null {
  const index = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
  return index === -1 ? null : path.slice(0, index);
}

function ensureMarkdownExtension(path: string): string {
  return /\.(md|markdown)$/i.test(path) ? path : `${path}.md`;
}

/** The buffer fields a loaded file writes into a Doc (load/blank-tab/new-tab). */
function loadedToDocPatch(loaded: LoadedFile & { size: number }): {
  text: string;
  encoding: EncodingKind;
  eol: EolKind;
  dirty: false;
  mode: ViewMode;
  diskMtime: number;
  diskSize: number;
} {
  return {
    text: loaded.text,
    encoding: loaded.encoding,
    eol: loaded.eol,
    dirty: false,
    mode: "view",
    diskMtime: loaded.mtimeMs,
    diskSize: loaded.size,
  };
}

interface DocPaneProps {
  doc: Doc;
  active: boolean;
  wordWrap: boolean;
  viewerActions: ViewerActions;
  onTextChange(id: string, value: string): void;
  onCaret(id: string, event: React.UIEvent<HTMLTextAreaElement>): void;
  onEditorRef(id: string, element: HTMLTextAreaElement | null): void;
}

/**
 * One tab's body. Memoized so typing in one tab re-renders only that pane:
 * hidden tabs stay mounted (display:none keeps their scroll position) but
 * their streamdown preview is skipped while props are unchanged.
 */
const DocPane = memo(function DocPane({
  doc,
  active,
  wordWrap,
  viewerActions,
  onTextChange,
  onCaret,
  onEditorRef,
}: DocPaneProps): ReactNode {
  return (
    <div className="doc-pane" style={{ display: active ? "flex" : "none" }}>
      {doc.mode === "view" ? (
        isMarkdownPath(doc.path) ? (
          <MarkdownView
            text={doc.text}
            currentDir={doc.path ? dirName(doc.path) : null}
            viewerActions={viewerActions}
          />
        ) : (
          <PlainTextView text={doc.text} fileName={doc.name} wrap={wordWrap} />
        )
      ) : (
        <PlainTextEditor
          ref={(element) => onEditorRef(doc.id, element)}
          value={doc.text}
          wordWrap={wordWrap}
          onChange={(value) => onTextChange(doc.id, value)}
          onSelectionChanged={(event) => onCaret(doc.id, event)}
          aria-label="Text editor"
        />
      )}
    </div>
  );
});

let docSeq = 0;
const nextDocId = (): string => `doc-${++docSeq}`;

export default function App(): ReactNode {
  const browserPreview = !api;

  const [docs, setDocs] = useState<Doc[]>(() => [
    browserPreview
      ? { ...newDoc(nextDocId(), "Sample.md"), text: SAMPLE_MARKDOWN, mode: "view" }
      : newDoc(nextDocId(), "Untitled"),
  ]);
  const [activeId, setActiveId] = useState<string>(() => "");
  const [wordWrap, setWordWrap] = useState(true);
  const [statusBarVisible, setStatusBarVisible] = useState(true);
  const [themeSetting, setThemeSetting] = useState<ThemeSetting>("system");
  const [zoomFactor, setZoomFactor] = useState(1);
  /** Mirror of the main-owned recent-files list (pushed via ui:recent-files). */
  const [recentFiles, setRecentFiles] = useState<string[]>([]);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [find, setFind] = useState<FindState>(DEFAULT_FIND);
  const [dragOver, setDragOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const docsRef = useRef(docs);
  docsRef.current = docs;
  const activeRef = useRef<string>(activeId);
  activeRef.current = activeId;
  const zoomRef = useRef(zoomFactor);
  zoomRef.current = zoomFactor;
  const textareaRefs = useRef(new Map<string, HTMLTextAreaElement>());
  /** Paths with an open-in-progress request; guards against duplicate tabs. */
  const inFlightOpen = useRef(new Set<string>());

  if (!activeId && docs.length > 0) {
    setActiveId(docs[0].id);
  }

  const activeDoc = docs.find((doc) => doc.id === activeId) ?? docs[0];
  const resolvedDark = themeSetting === "dark" || (themeSetting === "system" && systemDark);

  /* ----------------------------- doc helpers ----------------------------- */

  const patchDoc = useCallback((id: string, patch: Partial<Doc>): void => {
    setDocs((current) =>
      current.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc)),
    );
  }, []);

  const patchActive = useCallback(
    (patch: Partial<Doc>): void => patchDoc(activeRef.current, patch),
    [patchDoc],
  );

  const addDoc = useCallback((doc: Doc): void => {
    setDocs((current) => [...current, doc]);
    setActiveId(doc.id);
  }, []);

  const showError = useCallback(async (title: string, detail: string): Promise<void> => {
    if (api) await api.showError(title, detail);
    else window.alert(`${title}\n\n${detail}`);
  }, []);

  const reloadDoc = useCallback(
    async (id: string, path: string): Promise<boolean> => {
      if (!api) return false;
      const result = await api.readFile(path);
      if (!result.ok) {
        await showError("Cannot open file", `${path}\n\n${result.error}`);
        return false;
      }
      const loaded = result.data;
      patchDoc(id, loadedToDocPatch(loaded));
      setActiveId(id);
      void api.patchSession({ lastFile: path });
      return true;
    },
    [patchDoc, showError],
  );

  const writeDoc = useCallback(
    async (id: string, targetPath: string): Promise<boolean> => {
      if (!api) return false;
      const current = docsRef.current.find((doc) => doc.id === id);
      if (!current) return false;
      if (current.path !== null && sameWindowsPath(targetPath, current.path)) {
        // The file may have been edited by another program since it was opened.
        const stat = await api.statFile(targetPath);
        const conflict = resolveSaveConflict({
          hasPath: true,
          savedMtimeMs: current.diskMtime,
          savedSize: current.diskSize,
          diskMtimeMs: stat ? stat.mtimeMs : null,
          diskSize: stat ? stat.size : null,
        });
        if (conflict.action === "confirm-overwrite") {
          const answer = await api.confirmExternalChange(current.name);
          if (answer === "cancel") return false;
          if (answer === "reload") return await reloadDoc(id, targetPath);
        }
      }
      const result = await api.writeFile(targetPath, current.text, {
        encoding: current.encoding,
        eol: current.eol,
        // The directory may have been renamed/deleted while the tab was open.
        createParents: true,
      });
      if (!result.ok) {
        await showError("Cannot save file", `${targetPath}\n\n${result.error}`);
        return false;
      }
      const after = await api.statFile(targetPath);
      patchDoc(id, {
        path: targetPath,
        name: basename(targetPath),
        dirty: false,
        diskMtime: after ? after.mtimeMs : null,
        diskSize: after ? after.size : null,
      });
      void api.patchSession({ lastFile: targetPath });
      return true;
    },
    [patchDoc, reloadDoc, showError],
  );

  const readFileIntoTab = useCallback(
    async (path: string): Promise<boolean> => {
      if (!api) return false;
      const existing = docsRef.current.find(
        (doc) => doc.path !== null && sameWindowsPath(doc.path, path),
      );
      const decision = resolveOpenConflict({
        tabFound: existing !== undefined,
        tabDirty: existing?.dirty === true,
        inFlight: inFlightOpen.current.has(path),
      });
      if (decision.action === "ignored") return false;
      inFlightOpen.current.add(path);
      try {
        if (existing) {
          if (decision.action === "confirm-reload") {
            // Never silently discard unsaved edits when the same path reopens.
            const answer = await api.confirmDirty(existing.name);
            if (answer === "cancel") return false;
            if (answer === "save") {
              // "Save" writes first, then reload-checks: the tab ends up showing
              // exactly what is on disk, in preview mode like any open.
              const saved = await writeDoc(existing.id, path);
              if (!saved) return false;
              return await reloadDoc(existing.id, path);
            }
          }
          return await reloadDoc(existing.id, path);
        }
        const result = await api.readFile(path);
        if (!result.ok) {
          await showError("Cannot open file", `${path}\n\n${result.error}`);
          return false;
        }
        const loaded = result.data;
        // A pristine empty untitled tab is replaced by the opened document.
        const blank = docsRef.current.find(isBlankDoc);
        if (blank) {
          patchDoc(blank.id, {
            path,
            name: basename(path),
            caret: { line: 1, column: 1 },
            ...loadedToDocPatch(loaded),
          });
          setActiveId(blank.id);
          void api.patchSession({ lastFile: path });
          return true;
        }
        addDoc({
          id: nextDocId(),
          path,
          name: basename(path),
          caret: { line: 1, column: 1 },
          ...loadedToDocPatch(loaded),
        });
        void api.patchSession({ lastFile: path });
        return true;
      } finally {
        inFlightOpen.current.delete(path);
      }
    },
    [addDoc, patchDoc, reloadDoc, showError, writeDoc],
  );

  const saveAsDoc = useCallback(
    async (id: string): Promise<boolean> => {
      const bridge = api;
      if (!bridge) return false;
      const current = docsRef.current.find((doc) => doc.id === id);
      if (!current) return false;
      const suggestedPath = await bridge.saveDialog(
        current.path ? current.name : `${current.name}.md`,
        current.path ? dirName(current.path) : null,
      );
      if (!suggestedPath) return false;
      // Markdown documents always carry an md extension; plain documents
      // (LICENSE, notes.log) save under exactly the name the user picked.
      return writeDoc(
        id,
        isMarkdownPath(current.path) ? ensureMarkdownExtension(suggestedPath) : suggestedPath,
      );
    },
    [writeDoc],
  );

  const saveDoc = useCallback(
    async (id: string): Promise<boolean> => {
      const current = docsRef.current.find((doc) => doc.id === id);
      if (!current) return false;
      return current.path ? writeDoc(id, current.path) : saveAsDoc(id);
    },
    [saveAsDoc, writeDoc],
  );

  /** Close a tab; prompts to save when dirty. Returns true when closed. */
  const closeDoc = useCallback(
    async (id: string): Promise<boolean> => {
      const current = docsRef.current.find((doc) => doc.id === id);
      if (!current) return false;
      if (current.dirty && api) {
        const decision = await api.confirmDirty(current.name);
        if (decision === "cancel") return false;
        if (decision === "save") {
          const saved = await saveDoc(id);
          if (!saved) return false;
        }
      }
      // Closing the last blank tab (no file, no edits, empty) closes the app
      // through the normal window-close flow - no replacement tab is spawned.
      // A tab that just got saved above now has a path and spawns a fresh one.
      const afterDecision = docsRef.current.find((doc) => doc.id === id);
      if (api && afterDecision && docsRef.current.length === 1 && isBlankDoc(afterDecision)) {
        void api.closeWindow();
        return true;
      }
      setDocs((docsList) => {
        const index = docsList.findIndex((doc) => doc.id === id);
        const next = docsList.filter((doc) => doc.id !== id);
        if (next.length === 0) {
          const fresh = newDoc(nextDocId(), "Untitled");
          setActiveId(fresh.id);
          return [fresh];
        }
        if (id === activeRef.current) {
          setActiveId(next[Math.min(index, next.length - 1)].id);
        }
        return next;
      });
      return true;
    },
    [saveDoc],
  );

  /* ----------------------------- actions ----------------------------- */

  const newTab = useCallback((): void => {
    addDoc(newDoc(nextDocId(), nextUntitledTabName(docsRef.current)));
  }, [addDoc]);

  const openDialogFlow = useCallback(async (): Promise<void> => {
    const bridge = api;
    if (!bridge) return;
    const paths = await bridge.openDialog();
    if (!paths || paths.length === 0) return;
    for (const path of paths) {
      await readFileIntoTab(path);
    }
  }, [readFileIntoTab]);

  const saveActive = useCallback(async (): Promise<void> => {
    await saveDoc(activeRef.current);
  }, [saveDoc]);

  const saveActiveAs = useCallback(async (): Promise<void> => {
    await saveAsDoc(activeRef.current);
  }, [saveAsDoc]);

  const toggleMode = useCallback((): void => {
    const current = docsRef.current.find((doc) => doc.id === activeRef.current);
    if (current) patchDoc(current.id, { mode: current.mode === "view" ? "edit" : "view" });
  }, [patchDoc]);

  /** Move a tab so it sits at the position of another tab. */
  const reorderDocs = useCallback((fromId: string, toId: string): void => {
    setDocs((current) => {
      const from = current.findIndex((doc) => doc.id === fromId);
      const to = current.findIndex((doc) => doc.id === toId);
      if (from === -1 || to === -1 || from === to) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const setWordWrapSetting = useCallback((value: boolean): void => {
    setWordWrap(value);
    void api?.patchSession({ wordWrap: value });
  }, []);

  const setStatusBarSetting = useCallback((value: boolean): void => {
    setStatusBarVisible(value);
    void api?.patchSession({ statusBar: value });
  }, []);

  const handleTheme = useCallback((value: ThemeSetting): void => {
    setThemeSetting(value);
    void api?.patchSession({ theme: value });
  }, []);

  const zoomIn = useCallback((): void => {
    const next = Math.min(3, zoomRef.current * 1.2);
    setZoomFactor(next);
    void api?.setZoom(next);
  }, []);

  const zoomOut = useCallback((): void => {
    const next = Math.max(0.5, zoomRef.current / 1.2);
    setZoomFactor(next);
    void api?.setZoom(next);
  }, []);

  const zoomReset = useCallback((): void => {
    setZoomFactor(1);
    void api?.setZoom(1);
  }, []);

  // Ctrl+wheel must zoom the document pane, not Chromium's whole-webContents
  // page zoom (which would scale the window chrome). Viewers that already
  // consumed the gesture (lightbox, mermaid canvas) are left alone.
  useEffect(() => {
    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey || event.defaultPrevented) return;
      event.preventDefault();
      if (event.deltaY < 0) zoomIn();
      else if (event.deltaY > 0) zoomOut();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [zoomIn, zoomOut]);

  const openFind = useCallback((replace: boolean): void => {
    // Find operates on the plain text - switch the active tab to edit mode.
    const current = docsRef.current.find((doc) => doc.id === activeRef.current);
    if (current && current.mode !== "edit") patchDoc(current.id, { mode: "edit" });
    setFind((state) => ({ ...state, open: true, replace, status: "" }));
  }, [patchDoc]);

  const findOptions = useMemo(
    (): FindOptions => ({
      query: find.query,
      matchCase: find.matchCase,
      wrap: find.wrap,
      direction: find.direction,
    }),
    [find.query, find.matchCase, find.wrap, find.direction],
  );

  const findNext = useCallback(
    (directionOverride?: "down" | "up"): void => {
      const textarea = textareaRefs.current.get(activeRef.current);
      if (!textarea) return;
      const doc = docsRef.current.find((d) => d.id === activeRef.current);
      if (!doc) return;
      const direction = directionOverride ?? findOptions.direction;
      const from = direction === "down" ? textarea.selectionEnd : textarea.selectionStart;
      const match = findNextMatch(doc.text, { ...findOptions, direction }, from);
      if (!match) {
        setFind((state) => ({ ...state, status: `Cannot find "${state.query}"` }));
        return;
      }
      setFind((state) => ({ ...state, status: "" }));
      textarea.focus();
      textarea.setSelectionRange(match[0], match[1]);
      patchDoc(doc.id, { caret: lineColAt(doc.text, match[0]) });
    },
    [findOptions, patchDoc],
  );

  const replaceCurrent = useCallback((): void => {
    const textarea = textareaRefs.current.get(activeRef.current);
    const doc = docsRef.current.find((d) => d.id === activeRef.current);
    if (!textarea || !doc) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = doc.text.slice(start, end);
    const matches =
      find.query.length > 0 &&
      (find.matchCase
        ? selected === find.query
        : selected.toLowerCase() === find.query.toLowerCase());
    if (!matches) {
      findNext();
      return;
    }
    textarea.focus();
    const next = doc.text.slice(0, start) + find.replacement + doc.text.slice(end);
    const caret = start + find.replacement.length;
    // insertText keeps native undo working; React state follows its input event.
    const native = document.execCommand("insertText", false, find.replacement);
    if (native) {
      textarea.setSelectionRange(caret, caret);
    } else {
      patchDoc(doc.id, { text: next, dirty: true });
    }
    // Search and select against the post-replacement text: offsets stay true
    // even when the replacement has a different length than the query.
    const match = findNextMatch(next, findOptions, caret);
    const applySearch = (): void => {
      if (!match) {
        setFind((state) => ({ ...state, status: `Cannot find "${find.query}"` }));
        return;
      }
      setFind((state) => ({ ...state, status: "" }));
      textarea.focus();
      textarea.setSelectionRange(match[0], match[1]);
      patchDoc(doc.id, { caret: lineColAt(next, match[0]) });
    };
    // The fallback only reaches the DOM after React re-renders the textarea.
    if (native) applySearch();
    else requestAnimationFrame(applySearch);
  }, [find.matchCase, find.query, find.replacement, findNext, findOptions, patchDoc]);

  const replaceAll = useCallback((): void => {
    const textarea = textareaRefs.current.get(activeRef.current);
    const doc = docsRef.current.find((d) => d.id === activeRef.current);
    if (!textarea || !doc) return;
    const { text: next, count } = replaceAllMatches(
      doc.text,
      find.query,
      find.replacement,
      find.matchCase,
    );
    if (count === 0) {
      setFind((state) => ({ ...state, status: `Cannot find "${find.query}"` }));
      return;
    }
    textarea.focus();
    textarea.setSelectionRange(0, doc.text.length);
    const native = document.execCommand("insertText", false, next);
    if (!native || textarea.value !== next) {
      // The command path is flaky on large documents - fall back to a direct
      // state update (without native undo) instead of reporting a false success.
      patchDoc(doc.id, { text: next, dirty: true });
    }
    setFind((state) => ({ ...state, status: `${count} replaced` }));
  }, [find.matchCase, find.query, find.replacement, patchDoc]);

  const insertDatetime = useCallback((): void => {
    const textarea = textareaRefs.current.get(activeRef.current);
    if (!textarea) return;
    textarea.focus();
    insertAtCaret(textarea, formatDateTime(new Date()), (value) =>
      patchActive({ text: value, dirty: true }),
    );
  }, [patchActive]);

  /* ------------------------- context menu ------------------------- */

  // Right-click chrome (the native Menu.popup() could not be styled like the
  // title-bar dropdowns). Same trigger rules the main process used: editable
  // fields get the clipboard set, a text selection anywhere gets Copy.
  useEffect(() => {
    const onContextMenu = (event: MouseEvent): void => {
      const target = event.target;
      const editable =
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement;
      const selection = (window.getSelection()?.toString() ?? "").trim();
      if (!editable && selection.length === 0) return;
      event.preventDefault();
      // Right-clicking the open menu closes it (the backdrop handles that);
      // a right-click anywhere else reopens at the pointer.
      if (target instanceof Element && target.closest(".ctx-menu")) return;
      const x = event.clientX;
      const y = event.clientY;
      let entries: ContextMenuEntry[];
      if (editable) {
        const field = target as HTMLTextAreaElement | HTMLInputElement;
        const start = field.selectionStart ?? 0;
        const end = field.selectionEnd ?? 0;
        const selected = field.value.slice(start, end);
        const focusField = (): void => field.focus();
        entries = [
          {
            kind: "item",
            label: "Copy",
            accelerator: "Ctrl+C",
            disabled: selected.length === 0,
            run: () => {
              focusField();
              // execCommand works in Electron and on user gestures in plain
              // browsers; the async clipboard is the fallback.
              if (!document.execCommand("copy"))
                void navigator.clipboard.writeText(selected).catch(() => {});
            },
          },
          {
            kind: "item",
            label: "Cut",
            accelerator: "Ctrl+X",
            disabled: selected.length === 0,
            run: () => {
              focusField();
              if (!document.execCommand("cut")) {
                void navigator.clipboard.writeText(selected).catch(() => {});
                // execCommand delete keeps the native undo stack.
                document.execCommand("delete");
              }
            },
          },
          {
            kind: "item",
            label: "Paste",
            accelerator: "Ctrl+V",
            run: () => {
              focusField();
              // Electron lets execCommand paste through the native undo stack;
              // plain browsers block it, so fall back to the async clipboard.
              if (!document.execCommand("paste")) {
                navigator.clipboard
                  .readText()
                  .then((text) => {
                    if (text) document.execCommand("insertText", false, text);
                  })
                  .catch(() => {});
              }
            },
          },
          {
            kind: "item",
            label: "Delete",
            accelerator: "Del",
            disabled: selected.length === 0,
            run: () => {
              focusField();
              document.execCommand("delete");
            },
          },
          separator(),
          {
            kind: "item",
            label: "Select All",
            accelerator: "Ctrl+A",
            run: () => {
              focusField();
              field.select();
            },
          },
        ];
      } else {
        entries = [
          {
            kind: "item",
            label: "Copy",
            accelerator: "Ctrl+C",
            run: () => {
              void navigator.clipboard.writeText(selection).catch(() => {});
            },
          },
        ];
      }
      setContextMenu({ x, y, entries });
    };
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, []);

  /* ------------------------- viewer actions ------------------------- */

  const viewerActions = useMemo<ViewerActions>(
    () => ({
      openLocalPath: (path: string) => {
        // Content-gated: main rejects binaries and folders with a clear error.
        void readFileIntoTab(path);
      },
    }),
    [readFileIntoTab, showError],
  );

  /* ---------------------------- effects ---------------------------- */

  useEffect(() => {
    void (async () => {
      if (!api) return;
      const session: AppSession = await api.getSession();
      setWordWrap(session.wordWrap);
      setStatusBarVisible(session.statusBar);
      setThemeSetting(session.theme);
      setZoomFactor(session.zoomFactor);
      setRecentFiles(session.recentFiles);
    })();
  }, []);

  // The initial file (argv / file association) is pulled, not pushed, so it
  // can never be broadcast before this component is listening.
  useEffect(() => {
    if (!api) return;
    void (async () => {
      const path = await api.takeInitialPath();
      if (path) await readFileIntoTab(path);
    })();
  }, [readFileIntoTab]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent): void => setSystemDark(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.className = resolvedDark ? "theme-dark" : "theme-light";
  }, [resolvedDark]);

  // Window title and dirty count only cross IPC when their values actually
  // change - a keystroke that alters neither sends nothing.
  const lastTitleSent = useRef<string | null>(null);
  const lastDirtyCountSent = useRef<number | null>(null);

  useEffect(() => {
    if (!api) return;
    const titleKey = `${activeDoc.name}|${activeDoc.dirty ? 1 : 0}`;
    if (lastTitleSent.current !== titleKey) {
      lastTitleSent.current = titleKey;
      void api.setTitle(activeDoc.name, activeDoc.dirty);
    }
    const dirtyCount = docs.reduce((count, doc) => count + (doc.dirty ? 1 : 0), 0);
    if (lastDirtyCountSent.current !== dirtyCount) {
      lastDirtyCountSent.current = dirtyCount;
      void api.setDirtyCount(dirtyCount);
    }
  }, [activeDoc.name, activeDoc.dirty, docs]);

  // Event handlers see the freshest state because they are reassigned each
  // render, while the IPC subscription itself is established once - handler
  // identities (findNext etc.) changing must not resubscribe the listener.
  const appEventHandler = useRef<(event: AppEvent) => void>(() => {});
  appEventHandler.current = (event) => {
    switch (event.type) {
      case "menu:new":
        newTab();
        break;
      case "menu:open":
        void openDialogFlow();
        break;
      case "menu:save":
        void saveActive();
        break;
      case "menu:save-as":
        void saveActiveAs();
        break;
      case "menu:toggle-mode":
        toggleMode();
        break;
      case "menu:find":
        openFind(false);
        break;
      case "menu:replace":
        openFind(true);
        break;
      case "menu:find-next":
        findNext();
        break;
      case "menu:insert-datetime":
        insertDatetime();
        break;
      case "ui:word-wrap":
        setWordWrap(event.value);
        break;
      case "ui:status-bar":
        setStatusBarVisible(event.value);
        break;
      case "ui:theme":
        setThemeSetting(event.value);
        break;
      case "ui:zoom":
        setZoomFactor(event.factor);
        break;
      case "ui:recent-files":
        setRecentFiles(event.value);
        break;
      case "app:open-path":
        void readFileIntoTab(event.path);
        break;
      case "app:close-after-save":
        void (async () => {
          const bridge = api;
          if (!bridge) return;
          const dirtyDocs = docsRef.current.filter((doc) => doc.dirty);
          for (const doc of dirtyDocs) {
            const saved = await saveDoc(doc.id);
            if (!saved) return; // Save As canceled - abort closing.
          }
          await bridge.forceClose();
        })();
        break;
    }
  };

  useEffect(() => {
    if (!api) return;
    return api.onEvent((event) => appEventHandler.current(event));
  }, []);

  // Browser preview fallback for Ctrl+M (Electron handles it through the menu).
  useEffect(() => {
    if (api) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey && (event.key === "m" || event.key === "M")) {
        event.preventDefault();
        toggleMode();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [api, toggleMode]);

  /* --------------------------- drag & drop --------------------------- */

  const onDrop = useCallback(
    (event: React.DragEvent): void => {
      const types = Array.from(event.dataTransfer.types);
      // Ignore internal tab-reorder drops - only file drops open documents.
      if (types.includes(TAB_DRAG_TYPE)) {
        event.preventDefault();
        return;
      }
      if (!types.includes("Files")) return;
      event.preventDefault();
      setDragOver(false);
      if (!api) return;
      for (const file of Array.from(event.dataTransfer.files)) {
        const path = api.pathForFile(file);
        if (!path) {
          void showError("Cannot open file", `Unsupported file type:\n${file.name}`);
          continue;
        }
        // Content-gated: main rejects binaries and folders with a clear error.
        void readFileIntoTab(path);
      }
    },
    [readFileIntoTab, showError],
  );

  /* --------------------------- doc pane handlers --------------------------- */
  // Stable identities keep the memoized DocPane from re-rendering on unrelated
  // state changes; each reads the freshest state through refs/updaters.

  const handleTextChange = useCallback((id: string, value: string): void => {
    setDocs((current) =>
      current.map((doc) =>
        doc.id === id
          ? { ...doc, text: value, dirty: doc.dirty || value !== doc.text }
          : doc,
      ),
    );
  }, []);

  const updateCaret = useCallback(
    (id: string, event: React.UIEvent<HTMLTextAreaElement>): void => {
      const textarea = event.currentTarget;
      patchDoc(id, { caret: lineColAt(textarea.value, textarea.selectionStart) });
    },
    [patchDoc],
  );

  const registerEditor = useCallback((id: string, element: HTMLTextAreaElement | null): void => {
    if (element) textareaRefs.current.set(id, element);
    else textareaRefs.current.delete(id);
  }, []);

  /* ----------------------------- render ----------------------------- */

  // The stats bar shows the word count in view mode only; computing it on
  // every edit keystroke would run a full-buffer regex per input event on
  // multi-megabyte documents.
  const words = useMemo(
    () => (activeDoc.mode === "view" ? countWords(activeDoc.text) : 0),
    [activeDoc.mode, activeDoc.text],
  );

  return (
    <div
      id="app"
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragOver(false);
      }}
      onDragOver={(event) => {
        const types = Array.from(event.dataTransfer.types);
        // Only react to real file drags - internal tab reordering must not
        // trigger the drop overlay, the drop handler or any default drop.
        if (types.includes(TAB_DRAG_TYPE)) {
          event.preventDefault();
          return;
        }
        if (!types.includes("Files")) return;
        event.preventDefault();
        if (api) setDragOver(true);
      }}
      onDrop={onDrop}
    >
      <TitleBar
        mode={activeDoc.mode}
        zoomFactor={zoomFactor}
        wordWrap={wordWrap}
        statusBar={statusBarVisible}
        theme={themeSetting}
        onToggleMode={toggleMode}
        onNew={newTab}
        onOpen={() => void openDialogFlow()}
        recentFiles={recentFiles}
        onOpenRecent={(path) => void readFileIntoTab(path)}
        onClearRecent={() => void api?.clearRecentFiles()}
        onSave={() => void saveActive()}
        onSaveAs={() => void saveActiveAs()}
        onFind={() => openFind(false)}
        onReplace={() => openFind(true)}
        onFindNext={() => findNext()}
        onInsertDatetime={insertDatetime}
        onWordWrap={setWordWrapSetting}
        onStatusBar={setStatusBarSetting}
        onTheme={handleTheme}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onZoomReset={zoomReset}
      />
      <Tabs
        tabs={docs.map((doc) => ({ id: doc.id, name: doc.name, dirty: doc.dirty }))}
        activeId={activeDoc.id}
        onSelect={setActiveId}
        onClose={(id) => void closeDoc(id)}
        onReorder={reorderDocs}
        onNewTab={newTab}
      />
      <div className="content" style={{ zoom: zoomFactor }}>
        {docs.map((doc) => (
          <DocPane
            key={doc.id}
            doc={doc}
            active={doc.id === activeDoc.id}
            wordWrap={wordWrap}
            viewerActions={viewerActions}
            onTextChange={handleTextChange}
            onCaret={updateCaret}
            onEditorRef={registerEditor}
          />
        ))}
        {find.open && activeDoc.mode === "edit" ? (
          <FindReplace
            state={find}
            showReplace={find.replace}
            onPatch={(patch) => setFind((state) => ({ ...state, ...patch }))}
            onClose={() => setFind(DEFAULT_FIND)}
            onFindNext={findNext}
            onReplaceCurrent={replaceCurrent}
            onReplaceAll={replaceAll}
          />
        ) : null}
        {dragOver ? <div className="drop-overlay">Drop a text file to open</div> : null}
      </div>
      <StatusBar
        visible={statusBarVisible}
        mode={activeDoc.mode}
        caret={activeDoc.mode === "edit" ? activeDoc.caret : null}
        stats={activeDoc.mode === "view" ? { words, chars: activeDoc.text.length } : null}
        zoomPercent={Math.round(zoomFactor * 100)}
        encoding={activeDoc.encoding}
        eol={activeDoc.eol}
        browserPreview={browserPreview}
      />
      {contextMenu ? (
        <ContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
        />
      ) : null}
      <ToastHost />
    </div>
  );
}
