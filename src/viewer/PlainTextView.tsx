import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fileIconForLanguage } from "./fileIcons";
import { CheckIcon, CopyIcon } from "./icons";
import { Tooltip } from "./Tooltip";
import { showToast } from "./toast";
import { attachScrollbarActivity } from "./scrollbarActivity";

export interface PlainTextViewProps {
  text: string;
  fileName: string;
  /** The global Word Wrap setting, passed down like the editor receives it. */
  wrap: boolean;
}

// ZCode's copy button resets its checkmark after 2s (same as CodeBlock).
const COPY_RESET_MS = 2000;

/**
 * Plain-text document view (log/srt/nfo/LICENSE...): the whole file inside
 * ZCode's code card — header chip with the file's material icon, copy action,
 * the 6px hover-only horizontal bar for overflow, and the pane activity bar
 * for vertical scrolling (the card grows, `md-scroll` scrolls).
 * One `<pre>` node per document, so large logs stay cheap to render.
 */
export const PlainTextView = memo(function PlainTextView({
  text,
  fileName,
  wrap,
}: PlainTextViewProps): ReactNode {
  const code = text.replace(/\n$/, "");
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = scrollRef.current;
    return root ? attachScrollbarActivity(root) : undefined;
  }, []);
  // Same as MarkdownView: panes stay mounted across tab switches, so a
  // reopen/reload patches the text in place and must reset the stale offset.
  const lastTextRef = useRef(text);
  useEffect(() => {
    if (lastTextRef.current === text) return;
    lastTextRef.current = text;
    const root = scrollRef.current;
    if (root) root.scrollTop = 0;
  }, [text]);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(copyTimer.current);
    },
    [],
  );
  const copy = useCallback(() => {
    void navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        window.clearTimeout(copyTimer.current);
        copyTimer.current = window.setTimeout(() => setCopied(false), COPY_RESET_MS);
      })
      .catch(() => showToast("Failed to copy text", "error"));
  }, [code]);

  return (
    <div className="md-scroll" ref={scrollRef}>
      <div className="md-inner">
        <div className="md-codeblock md-plaintext-doc">
          <div className="md-codeblock-header">
            <span className="md-codeblock-lang">
              <img
                src={fileIconForLanguage(fileName)}
                width={16}
                height={16}
                alt=""
                aria-hidden="true"
                className="md-codeblock-lang-icon"
              />
              <span className="md-codeblock-lang-text">{fileName.toLowerCase()}</span>
            </span>
            <div className="md-codeblock-actions">
              <Tooltip label={copied ? "Copied" : "Copy text"}>
                <button
                  type="button"
                  className="md-icon-btn"
                  aria-label="Copy text"
                  onClick={copy}
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </button>
              </Tooltip>
            </div>
          </div>
          <div className={wrap ? "md-codeblock-body wrap" : "md-codeblock-body"}>
            <div className="md-codeblock-scroll">
              <pre className="md-code-fallback">{code}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
