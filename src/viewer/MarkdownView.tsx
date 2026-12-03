import { memo, useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  Streamdown,
  type PluginConfig,
} from "streamdown";
import { createCjkPlugin } from "@streamdown/cjk";
import { createMathPlugin } from "@streamdown/math";
import { createSlugRegistry } from "../lib/anchors";
import { groupStandaloneImages } from "../lib/markdownBlocks";
import { mdComponents, ViewerContext, type ViewerActions } from "./StreamdownComponents";
import { attachScrollbarActivity } from "./scrollbarActivity";
import { makeUrlTransform } from "../lib/links";
import { mermaidPlugin } from "./mermaidPlugin";

const plugins: PluginConfig = {
  cjk: createCjkPlugin(),
  math: createMathPlugin({ singleDollarTextMath: true }),
  mermaid: mermaidPlugin,
};

export interface MarkdownViewProps {
  text: string;
  currentDir: string | null;
  viewerActions: ViewerActions;
}

/**
 * Rendered markdown preview configured to match the ZCode viewer:
 * streamdown in static mode with the same plugin set (cjk, math, mermaid),
 * GFM defaults, KaTeX single-dollar math and ported element styles.
 * Memoized: keystrokes in another tab must not re-render this preview.
 */
export const MarkdownView = memo(function MarkdownView({
  text,
  currentDir,
  viewerActions,
}: MarkdownViewProps): ReactNode {
  const urlTransform = useMemo(() => makeUrlTransform(currentDir), [currentDir]);
  // ZCode joins standalone image lines split by blank lines into one gallery
  // paragraph before parsing.
  const source = useMemo(() => groupStandaloneImages(text), [text]);
  // Duplicate-heading disambiguation is per-document and per-render-pass.
  const slugRegistry = useMemo(() => createSlugRegistry(), [source]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = scrollRef.current;
    return root ? attachScrollbarActivity(root) : undefined;
  }, []);
  const actions = useMemo<ViewerActions>(
    () => ({ ...viewerActions, slugRegistry }),
    [viewerActions, slugRegistry],
  );
  return (
    <div className="md-scroll" ref={scrollRef}>
      <div className="md-inner">
        <ViewerContext.Provider value={actions}>
          <Streamdown
            mode="static"
            animated={false}
            controls={false}
            linkSafety={{ enabled: false }}
            plugins={plugins}
            components={mdComponents}
            urlTransform={urlTransform}
            className="md-root"
          >
            {source}
          </Streamdown>
        </ViewerContext.Provider>
      </div>
    </div>
  );
});
