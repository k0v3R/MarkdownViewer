import { createMermaidPlugin } from "@streamdown/mermaid";

/**
 * One mermaid plugin instance for the whole viewer. The plugin's
 * `getMermaid(config)` calls the global `mermaid.initialize`, so creating a
 * second instance (as the diagram block used to) doubles the global state.
 */
export const mermaidPlugin = createMermaidPlugin();
