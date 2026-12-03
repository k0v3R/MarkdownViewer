import type { AppApi } from "@shared/types";

declare global {
  interface Window {
    api?: AppApi;
  }
}

export const api: AppApi | null =
  typeof window !== "undefined" && window.api ? window.api : null;
