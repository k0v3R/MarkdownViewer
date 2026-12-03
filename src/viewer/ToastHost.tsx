import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { subscribeToasts, type ToastItem } from "./toast";

/** Bottom-center toast stack for viewer feedback (table/image actions). */
export function ToastHost(): ReactNode {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  return createPortal(
    <div className="md-toast-host" role="region" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className={item.kind === "error" ? "md-toast error" : "md-toast"}
          role="status"
        >
          {item.text}
        </div>
      ))}
    </div>,
    document.body,
  );
}
