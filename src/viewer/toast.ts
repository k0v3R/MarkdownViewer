/** Minimal viewer toast channel (ZCode's table/image feedback messages). */

export type ToastKind = "info" | "error";

export interface ToastItem {
  id: number;
  text: string;
  kind: ToastKind;
}

type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let listener: Listener | null = null;
let sequence = 0;
const timers = new Map<number, number>();

function emit(): void {
  listener?.([...items]);
}

export function showToast(text: string, kind: ToastKind = "info"): void {
  const id = (sequence += 1);
  items = [...items, { id, text, kind }];
  emit();
  const timer = window.setTimeout(() => {
    timers.delete(id);
    items = items.filter((item) => item.id !== id);
    emit();
  }, kind === "error" ? 4000 : 2500);
  timers.set(id, timer);
}

export function subscribeToasts(next: Listener): () => void {
  listener = next;
  next([...items]);
  return () => {
    if (listener === next) listener = null;
  };
}

/** Test/teardown helper: drop pending messages and timers. */
export function clearToasts(): void {
  for (const timer of timers.values()) window.clearTimeout(timer);
  timers.clear();
  items = [];
  emit();
}
