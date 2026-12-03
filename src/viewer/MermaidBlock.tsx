import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CheckIcon, CopyIcon, Maximize2Icon } from "./icons";
import { MermaidPreview } from "./MermaidPreview";
import { Tooltip } from "./Tooltip";
import { mermaidPlugin } from "./mermaidPlugin";
import { showToast } from "./toast";

const COPY_RESET_MS = 2000;
const MERMAID = mermaidPlugin;
let renderSequence = 0;

export interface MermaidBlockProps {
  /** Raw mermaid source. */
  code: string;
}

function currentTheme(): "dark" | "default" {
  return document.documentElement.classList.contains("theme-dark")
    ? "dark"
    : "default";
}

/**
 * ZCode renders mermaid fences in the same code-block shell as other fences,
 * but with no language chip: the header carries a "preview" (maximize) button
 * and the copy button, and the body holds the diagram.
 *
 * The diagram is rendered directly through the @streamdown/mermaid plugin
 * instance — our `pre`/`code` overrides intentionally bypass streamdown's own
 * diagram branch, so the block owns the render.
 */
export function MermaidBlock({ code }: MermaidBlockProps): ReactNode {
  const [theme, setTheme] = useState<"dark" | "default">(currentTheme);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  // Follow the app theme without re-mounting the preview.
  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(currentTheme()));
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    if (!code.trim()) {
      setSvg(null);
      return;
    }
    const instance = MERMAID.getMermaid({ theme, fontFamily: "monospace" });
    const id = `md-mermaid-${(renderSequence += 1)}`;
    instance.render(id, code).then(
      ({ svg: markup }) => {
        if (!cancelled) setSvg(markup);
      },
      () => {
        if (cancelled) return;
        setError("Mermaid diagram render failed");
        setSvg(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [code, theme]);

  const copy = useCallback(() => {
    void navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), COPY_RESET_MS);
      })
      .catch(() => showToast("Failed to copy code", "error"));
  }, [code]);

  return (
    <div
      className="md-codeblock md-mermaid-block"
      data-language="mermaid"
      aria-label="Mermaid diagram"
    >
      <div className="md-codeblock-header">
        <div className="md-codeblock-actions">
          <Tooltip label="Open preview">
            <button
              type="button"
              className="md-icon-btn"
              aria-label="Open preview"
              disabled={!svg}
              onClick={() => setPreview(true)}
            >
              <Maximize2Icon />
            </button>
          </Tooltip>
          <Tooltip label={copied ? "Copied" : "Copy code"}>
            <button
              type="button"
              className="md-icon-btn"
              aria-label="Copy code"
              onClick={copy}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </button>
          </Tooltip>
        </div>
      </div>
      <div className="md-codeblock-body">
        <div className="md-mermaid-body">
          {!code.trim() ? (
            <div className="md-mermaid-empty">Mermaid source is empty.</div>
          ) : svg ? (
            <div
              className="md-mermaid-svg"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : error ? (
            <div className="md-mermaid-error">{error}</div>
          ) : (
            <div className="md-mermaid-loading">Rendering diagram...</div>
          )}
        </div>
      </div>
      {preview && svg ? (
        <MermaidPreview
          svg={svg}
          title="Mermaid diagram"
          onClose={() => setPreview(false)}
        />
      ) : null}
    </div>
  );
}
