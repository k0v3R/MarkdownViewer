import {
  forwardRef,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
  type TextareaHTMLAttributes,
} from "react";
import { attachScrollbarActivity } from "../viewer/scrollbarActivity";

export interface PlainTextEditorProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "onSelect"> {
  value: string;
  wordWrap: boolean;
  onChange(value: string): void;
  onSelectionChanged(event: React.UIEvent<HTMLTextAreaElement>): void;
}

function insertTextNative(text: string): boolean {
  // insertText goes through the native undo stack (Ctrl+Z keeps working).
  return document.execCommand("insertText", false, text);
}

export const PlainTextEditor = forwardRef<HTMLTextAreaElement, PlainTextEditorProps>(
  function PlainTextEditor(
    { value, wordWrap, onChange, onSelectionChanged, ...rest },
    ref,
  ): ReactNode {
    // ZCode's activity scrollbar (the viewer.css `md-scroll` model): the bar is
    // transparent at rest and reveals on scroll or when the pointer nears it.
    const editorRef = useRef<HTMLTextAreaElement | null>(null);
    useEffect(() => {
      const editor = editorRef.current;
      return editor ? attachScrollbarActivity(editor) : undefined;
    }, []);
    return (
      <textarea
        ref={(node) => {
          editorRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) (ref as RefObject<HTMLTextAreaElement | null>).current = node;
        }}
        className={
          wordWrap ? "editor wrap md-scroll" : "editor no-wrap md-scroll"
        }
        value={value}
        wrap={wordWrap ? "soft" : "off"}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onSelect={onSelectionChanged}
        onKeyUp={onSelectionChanged}
        onClick={onSelectionChanged}
        onKeyDown={(event) => {
          if (event.key === "Tab") {
            event.preventDefault();
            const textarea = event.currentTarget;
            if (!insertTextNative("\t")) {
              // Fallback without native undo support.
              const start = textarea.selectionStart;
              const end = textarea.selectionEnd;
              onChange(value.slice(0, start) + "\t" + value.slice(end));
              requestAnimationFrame(() => textarea.setSelectionRange(start + 1, start + 1));
            }
          }
        }}
        {...rest}
      />
    );
  },
);

/** Insert text at the caret through the native undo stack. */
export function insertAtCaret(
  textarea: HTMLTextAreaElement,
  text: string,
  onManualChange: (value: string, caret: number) => void,
): void {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  if (insertTextNative(text)) {
    textarea.setSelectionRange(start + text.length, start + text.length);
    return;
  }
  const next = textarea.value.slice(0, start) + text + textarea.value.slice(end);
  onManualChange(next, start + text.length);
}
