import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { codeToTokens, type BundledLanguage, type TokensResult } from "shiki";
import { fileIconForLanguage } from "./fileIcons";
import { CheckIcon, CopyIcon, WrapTextIcon } from "./icons";
import { Tooltip } from "./Tooltip";
import { showToast } from "./toast";

const SHIKI_THEMES = { light: "github-light", dark: "github-dark" } as const;
// ZCode's copy button resets its checkmark after 2s (timeout: i = 2e3).
const COPY_RESET_MS = 2000;
const TOKEN_CACHE_MAX = 100;

const tokenCache = new Map<string, TokensResult | Promise<TokensResult>>();

function cacheKey(code: string, language: string): string {
  return `${language}\u0000${code}`;
}

/** Insert with LRU eviction: re-inserting refreshes the entry's position. */
function remember(key: string, value: TokensResult | Promise<TokensResult>): void {
  tokenCache.delete(key);
  tokenCache.set(key, value);
  while (tokenCache.size > TOKEN_CACHE_MAX) {
    const oldest = tokenCache.keys().next().value;
    if (oldest === undefined) break;
    tokenCache.delete(oldest);
  }
}

export async function highlight(
  code: string,
  language: string,
): Promise<TokensResult> {
  const key = cacheKey(code, language);
  const cached = tokenCache.get(key);
  // Results and in-flight requests are shared, so a second mount of the same
  // fence never starts a duplicate Shiki call.
  if (cached) return cached;
  const request = (async () => {
    try {
      return await codeToTokens(code, {
        lang: language as BundledLanguage,
        themes: SHIKI_THEMES,
        defaultColor: false,
      });
    } catch {
      return await codeToTokens(code, {
        lang: "text",
        themes: SHIKI_THEMES,
        defaultColor: false,
      });
    }
  })();
  remember(key, request);
  try {
    const result = await request;
    remember(key, result);
    return result;
  } catch (error) {
    // A failed highlight must not linger in the cache forever: later mounts
    // of the same block should try again and render the plain fallback.
    tokenCache.delete(key);
    throw error;
  }
}

/**
 * Extract the fenced-code language from a hast element: streamdown puts
 * `language-*` on the inner <code>, but callers may hold the wrapping <pre>.
 */
export function languageFromNode(node: unknown): string {
  const queue: unknown[] = [node];
  while (queue.length > 0) {
    const element = queue.shift() as {
      properties?: { className?: unknown };
      children?: unknown[];
    } | null;
    if (!element) continue;
    const classNames = element.properties?.className;
    if (Array.isArray(classNames)) {
      for (const name of classNames) {
        const match = /language-([\w+#-]+)/.exec(String(name));
        if (match) return match[1];
      }
    }
    if (Array.isArray(element.children))
      queue.push(...element.children.slice(0, 2));
  }
  return "text";
}

/** Collect raw text of a hast subtree. */
export function textFromNode(node: unknown): string {
  const element = node as {
    type?: string;
    value?: string;
    children?: unknown[];
  } | null;
  if (!element) return "";
  if (element.type === "text") return element.value ?? "";
  return (element.children ?? []).map(textFromNode).join("");
}

/** Colored file-type icon for the language chip (ZCode's material-icons img). */
function LanguageChipIcon({ language }: { language: string }): ReactNode {
  return (
    <img
      src={fileIconForLanguage(language)}
      width={16}
      height={16}
      alt=""
      aria-hidden="true"
      className="md-codeblock-lang-icon"
    />
  );
}

export interface CodeBlockProps {
  node?: unknown;
  children?: ReactNode;
  wrapInitial?: boolean;
}

/**
 * ZCode-style code block: header with a language chip (icon + lowercase name),
 * wrap and copy actions, shiki-highlighted lines (github-light / github-dark).
 */
export function CodeBlock({
  node,
  wrapInitial = false,
}: CodeBlockProps): ReactNode {
  const language = languageFromNode(node);
  const code = textFromNode(node).replace(/\n$/, "");
  const key = cacheKey(code, language);

  const [entry, setEntry] = useState<{ key: string; tokens: TokensResult | null }>(
    () => {
      const cached = tokenCache.get(key);
      return {
        key,
        tokens: cached && !(cached instanceof Promise) ? cached : null,
      };
    },
  );
  const tokens = entry.key === key ? entry.tokens : null;
  const [wrap, setWrap] = useState(wrapInitial);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | undefined>(undefined);

  // A fence at the same React position can receive new code/language (file
  // reload while previewing, language edit): drop the previous pass's tokens.
  useEffect(() => {
    if (entry.key === key) return;
    const cached = tokenCache.get(key);
    setEntry({
      key,
      tokens: cached && !(cached instanceof Promise) ? cached : null,
    });
  }, [entry.key, key]);

  useEffect(() => {
    if (tokens) return;
    let cancelled = false;
    highlight(code, language)
      .then((result) => {
        if (!cancelled) setEntry({ key, tokens: result });
      })
      .catch(() => {
        // Highlighter unavailable - keep rendering the plain <pre> fallback.
      });
    return () => {
      cancelled = true;
    };
  }, [key, code, language, tokens]);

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
      .catch(() => showToast("Failed to copy code", "error"));
  }, [code]);

  return (
    <div className="md-codeblock" data-language={language}>
      <div className="md-codeblock-header">
        <span className="md-codeblock-lang">
          <LanguageChipIcon language={language} />
          <span className="md-codeblock-lang-text">
            {language.toLowerCase()}
          </span>
        </span>
        <div className="md-codeblock-actions">
          <Tooltip label="Wrap lines">
            <button
              type="button"
              className={wrap ? "md-icon-btn active" : "md-icon-btn"}
              aria-label="Wrap lines"
              aria-pressed={wrap}
              onClick={() => setWrap((value) => !value)}
            >
              <WrapTextIcon />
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
      <div className={wrap ? "md-codeblock-body wrap" : "md-codeblock-body"}>
        <div className="md-codeblock-scroll">
          {tokens ? (
            <div className="md-code-lines">
              {tokens.tokens.map((line, lineIndex) => (
                <div className="md-code-line" key={lineIndex}>
                  <span className="md-code-text">
                    {line.map((token, tokenIndex) => (
                      <span
                        key={tokenIndex}
                        style={
                          {
                            "--cl": token.htmlStyle?.["--shiki-light"],
                            "--cd": token.htmlStyle?.["--shiki-dark"],
                          } as CSSProperties
                        }
                      >
                        {token.content}
                      </span>
                    ))}
                    {line.length === 0 ? "\u00A0" : null}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <pre className="md-code-fallback">{code}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
